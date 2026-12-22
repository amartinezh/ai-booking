import * as sql from 'mssql';
import type {
  CampoHistoriaHis,
  ClaseCampoHis,
  HistoriaClinicaHis,
} from '@agenia/shared';
import { leerResumenesDeAtencion } from './resumen-atencion';

/**
 * Historia clínica completa de un paciente — driver de Anserma
 * (docs/PLAN_ATENCION_MEDICA.md, Fase 1). Mapeo en MAPEO_HIS.md §2.9.
 *
 * A diferencia del resumen: todo tipo de historia (consulta, evolución, nota de
 * enfermería, procedimiento, con o sin ingreso), TODOS los campos de la
 * plantilla y el caso clínico de las remisiones, sin recortar.
 *
 * Mismas defensas sobre la base productiva: solo SELECT, con parámetros, NOLOCK
 * y topes. Usa únicamente columnas que ya concede
 * HISTORIA_CLINICA_PERMISOS_LECTURA_ESEHSVP.sql: no hay que pedir permisos.
 *
 * No trae los medicamentos anulados ni `DE_DOSIS_HMED`, el texto de dosis que
 * arma el HIS y que puede contradecir la indicación del médico (ronda 4).
 */

/** Historias por consulta: cada una agrega parámetros al `IN (…)`. */
const POR_CONSULTA = 40;

interface FilaHistoria {
  n: number;
  tipo: string | null;
  padre: number | null;
  reg: number | null;
}

interface FilaCampo {
  n: number;
  indi: number;
  grupo: string | null;
  campo: string;
  clase: ClaseCampoHis;
  valor: string | null;
}

function numeros(req: sql.Request, valores: number[]): string {
  valores.forEach((v, i) => req.input(`h${i}`, sql.Int, v));
  return valores.map((_v, i) => `@h${i}`).join(', ');
}

/** El HIS guarda «sin fecha» como 1900-01-01. */
function valorDelCampo(f: FilaCampo): string | null {
  const v = f.valor?.trim();
  if (!v) return null;
  return f.clase === 'FECHA' && v <= '1900-01-01' ? null : v;
}

export async function leerHistoriaDelPaciente(
  pool: sql.ConnectionPool,
  timeZone: string,
  p: { documento: string; desde: string | null; limite: number },
): Promise<HistoriaClinicaHis[]> {
  const documento = p.documento.trim();
  if (!documento || p.limite <= 0) return [];

  // Las más recientes. El documento es la llave del paciente en el HIS; hay
  // fichas con y sin ceros a la izquierda.
  const sinCeros = documento.replace(/^0+/, '') || documento;
  const r = await pool
    .request()
    .input('d0', sql.VarChar(20), documento)
    .input('d1', sql.VarChar(20), sinCeros)
    .input(
      'desde',
      sql.Int,
      p.desde !== null && /^\d+$/.test(p.desde) ? Number(p.desde) : 0,
    )
    .input('limite', sql.Int, p.limite)
    .query<FilaHistoria>(
      `/* historia:lista */
       SELECT TOP (@limite) h.NU_NUME_HICL AS n, LTRIM(RTRIM(h.TX_TIPO_HICL)) AS tipo,
              h.NU_NUME_PADR_HICL AS padre, h.NU_NUME_REG_HICL AS reg
         FROM dbo.HISTORIACLINICA h WITH (NOLOCK)
        WHERE h.NU_HIST_PAC_HICL IN (@d0, @d1) AND h.NU_NUME_HICL > @desde
        ORDER BY h.NU_NUME_HICL DESC`,
    );

  const salida: HistoriaClinicaHis[] = [];
  // De la más vieja a la más nueva: si un envío se corta, queda lo anterior.
  const filas = [...r.recordset].reverse();
  for (let i = 0; i < filas.length; i += POR_CONSULTA) {
    const tramo = filas.slice(i, i + POR_CONSULTA);
    const nums = tramo.map((f) => Number(f.n));
    const [resumenes, campos, casos] = [
      await leerResumenesDeAtencion(
        pool,
        timeZone,
        nums.map(String),
        'NINGUNO',
      ),
      await leerCampos(pool, nums),
      await leerCasosClinicos(pool, nums),
    ];
    const porNumero = new Map(tramo.map((f) => [String(f.n), f]));
    const enOrden = resumenes.sort(
      (a, b) => Number(a.historia.numero) - Number(b.historia.numero),
    );
    for (const resumen of enOrden) {
      const f = porNumero.get(resumen.historia.numero);
      if (!f) continue;
      const n = Number(f.n);
      salida.push({
        version: 1,
        tipo: f.tipo?.trim() ?? '',
        padre: f.padre ? String(f.padre) : null,
        conIngreso: !!f.reg,
        resumen,
        campos: campos.get(n) ?? [],
        casosClinicos: casos.get(n) ?? [],
      });
    }
  }
  return salida;
}

async function leerCampos(
  pool: sql.ConnectionPool,
  nums: number[],
): Promise<Map<number, CampoHistoriaHis[]>> {
  const req = pool.request();
  const en = numeros(req, nums);
  const tabla = (
    nombre: string,
    sufijo: string,
    clase: string,
    valor: string,
  ) =>
    `SELECT h.NU_NUME_HICL AS n, h.NU_AUTO_DAPL_HICL AS dapl, t.NU_INDI_${sufijo} AS indi, '${clase}' AS clase, ${valor} AS valor
       FROM dbo.HISTORIACLINICA h WITH (NOLOCK)
       JOIN dbo.${nombre} t WITH (NOLOCK) ON t.NU_AUTO_DAPL_${sufijo} = h.NU_AUTO_DAPL_HICL
      WHERE h.NU_NUME_HICL IN (${en})`;
  const r = await req.query<FilaCampo>(
    `/* historia:campos */
     SELECT v.n, v.indi, g.CD_CODI_GRHI AS grupo, c.CD_CODI_COHI AS campo, v.clase, v.valor
       FROM (${[
         tabla(
           'DATOS_PLANTILLA_TEXT',
           'DPTE',
           'TEXTO',
           'CAST(t.TX_DESC_DPTE AS varchar(max))',
         ),
         tabla(
           'DATOS_PLANTILLA_MEMO',
           'DPME',
           'MEMO',
           'CAST(t.TX_DESC_DPME AS varchar(max))',
         ),
         tabla(
           'DATOS_PLANTILLA_NUME',
           'DPNU',
           'NUMERO',
           'CONVERT(varchar(40), CAST(t.NU_DESC_DPNU AS decimal(28, 6)))',
         ),
         tabla(
           'DATOS_PLANTILLA_DATE',
           'DPDA',
           'FECHA',
           'CONVERT(varchar(10), t.FE_DESC_DPDA, 23)',
         ),
       ].join(' UNION ALL ')}) v
       JOIN dbo.DATOS_PLANTILLA dp ON dp.NU_AUTO_DAPL = v.dapl
       JOIN dbo.R_PLAN_ESP_TIAT re ON re.NU_NUME_RPET = dp.NU_NUME_RPET_DAPL
       LEFT JOIN dbo.R_PLAN_CONC rc    ON rc.NU_NUME_PLHI_RPC = re.NU_NUME_PLHI_RPET AND rc.NU_INDI_RPC = v.indi
       LEFT JOIN dbo.CONCEPTO_HIST c   ON c.NU_NUME_COHI = rc.NU_NUME_COHI_RPC
       LEFT JOIN dbo.GRUPO_HIST g      ON g.NU_NUME_GRHI = rc.NU_NUME_GRHI_RPC
      ORDER BY v.n, v.indi`,
  );
  const m = new Map<number, CampoHistoriaHis[]>();
  for (const f of r.recordset) {
    const valor = valorDelCampo(f);
    if (valor === null) continue;
    const lista = m.get(f.n) ?? [];
    lista.push({
      indice: f.indi,
      grupo: f.grupo?.trim() || null,
      // Un campo que el hospital quitó de la plantilla conserva su valor.
      campo: f.campo?.trim() || `Campo ${f.indi}`,
      clase: f.clase,
      valor: f.clase === 'NUMERO' ? String(Number(valor)) : valor,
    });
    m.set(f.n, lista);
  }
  return m;
}

async function leerCasosClinicos(
  pool: sql.ConnectionPool,
  nums: number[],
): Promise<Map<number, { remision: string; texto: string }[]>> {
  const req = pool.request();
  const en = numeros(req, nums);
  const r = await req.query<{ n: number; num: number; texto: string | null }>(
    `/* historia:casos */
     SELECT r.NU_NUME_HICL_HREM AS n, r.NU_NUME_HREM AS num, CAST(r.TX_CASO_HREM AS varchar(max)) AS texto
       FROM dbo.HIST_REMI r WITH (NOLOCK)
      WHERE r.NU_NUME_HICL_HREM IN (${en})
      ORDER BY r.NU_NUME_HREM`,
  );
  const m = new Map<number, { remision: string; texto: string }[]>();
  for (const f of r.recordset) {
    const texto = f.texto?.trim();
    if (!texto) continue;
    m.set(f.n, [...(m.get(f.n) ?? []), { remision: String(f.num), texto }]);
  }
  return m;
}
