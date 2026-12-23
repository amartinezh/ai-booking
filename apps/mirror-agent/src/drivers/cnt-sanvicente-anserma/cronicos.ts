import * as sql from 'mssql';
import type {
  CronicoEnElHospital,
  CronicosInput,
  ExamenCronico,
} from '@agenia/shared';

/**
 * Seguimiento de crónicos — driver de Anserma (docs/PLAN_CRONICOS.md).
 *
 * De cada documento, solo fechas: el último control de crónicos y, de cada
 * examen, cuándo lo ordenaron, lo recibió el laboratorio y lo validó. Ningún valor de laboratorio ni
 * texto de la historia.
 *
 * Mismas defensas sobre la base productiva: solo SELECT, con parámetros y
 * NOLOCK. Los controles y las órdenes usan columnas que ya concede
 * HISTORIA_CLINICA_PERMISOS_LECTURA_ESEHSVP.sql. Los exámenes hechos necesitan
 * CRONICOS_LABORATORIO_PERMISOS_ESEHSVP.sql: sin él, lo demás se trae igual.
 */

/** «CONTROL CRÓNICOS» (`PLANTILLA_HIST.NU_NUME_PLHI`; MAPEO_HIS.md §2.9). */
const PLANTILLA_CONTROL_CRONICOS = 844;

/** SQL Server: «The SELECT permission was denied» sobre el objeto y sobre una columna. */
const SIN_PERMISO = new Set([229, 230]);

/**
 * Los códigos con que el hospital ordena cada examen. El mismo código CUPS vive
 * con prefijo «I» y sufijos «AD» (atención del adulto) y «HD» (programa HTA-DM);
 * los «S…» son los propios de CNT. Sacados del catálogo del hospital el
 * 2026-12-23. No entran los de orina (creatinina, glucosa) ni las curvas.
 */
const CUPS: Record<ExamenCronico, string[]> = {
  CREATININA: ['903895', '903825', '903822'],
  GLICEMIA: ['903841'],
  HBA1C: ['903426', '903427'],
  COLESTEROL_TOTAL: ['903818'],
  HDL: ['903815'],
  LDL: ['903816', '903817'],
  TRIGLICERIDOS: ['903868'],
  MICROALBUMINURIA: ['903026', '903027', '903028'],
};
const PROPIOS: Record<string, ExamenCronico> = {
  S19290: 'CREATININA',
  S19490: 'GLICEMIA',
  S19522: 'HBA1C',
  S19242: 'COLESTEROL_TOTAL',
  S19237: 'HDL',
  S19241: 'LDL',
  S19940: 'TRIGLICERIDOS',
  S19722: 'MICROALBUMINURIA',
};

export const EXAMEN_POR_CODIGO: ReadonlyMap<string, ExamenCronico> = new Map([
  ...Object.entries(CUPS).flatMap(([clave, codigos]) =>
    codigos.flatMap((c) =>
      ['', 'I'].flatMap((pre) =>
        ['', 'AD', 'HD'].map(
          (suf) => [`${pre}${c}${suf}`, clave as ExamenCronico] as const,
        ),
      ),
    ),
  ),
  ...Object.entries(PROPIOS),
]);

/** Constantes de este archivo, no datos: por eso van escritas y no como parámetro. */
const CODIGOS_SQL = [...EXAMEN_POR_CODIGO.keys()]
  .map((c) => `'${c}'`)
  .join(', ');

interface FilaExamen {
  doc: string;
  codigo: string;
  fecha: string | null;
}
/** `fecha` = la más nueva validada; `recibido` = la más nueva sin validar. */
interface FilaLaboratorio extends FilaExamen {
  recibido: string | null;
}

const sinCeros = (d: string): string => d.trim().replace(/^0+/, '') || d.trim();

export async function leerCronicos(
  pool: sql.ConnectionPool,
  p: { documentos: string[]; desde: string },
): Promise<CronicosInput> {
  const documentos = [
    ...new Set(p.documentos.map((d) => d.trim()).filter(Boolean)),
  ];
  if (documentos.length === 0) return { laboratorioLeido: true, pacientes: [] };
  // En el HIS hay fichas con y sin ceros a la izquierda.
  const variantes = [...new Set(documentos.flatMap((d) => [d, sinCeros(d)]))];
  const pedir = <T>(texto: (en: string) => string) => {
    const req = pool.request().input('desde', sql.VarChar(10), p.desde);
    variantes.forEach((d, i) => req.input(`d${i}`, sql.VarChar(20), d));
    return req.query<T>(texto(variantes.map((_d, i) => `@d${i}`).join(', ')));
  };

  const controles = await pedir<{ doc: string; fecha: string }>(
    (en) => `/* cronicos:controles */
     SELECT h.NU_HIST_PAC_HICL AS doc, CONVERT(varchar(10), MAX(h.FE_FECH_HICL), 23) AS fecha
       FROM dbo.HISTORIACLINICA h WITH (NOLOCK)
       JOIN dbo.DATOS_PLANTILLA dp WITH (NOLOCK) ON dp.NU_AUTO_DAPL = h.NU_AUTO_DAPL_HICL
       JOIN dbo.R_PLAN_ESP_TIAT re WITH (NOLOCK) ON re.NU_NUME_RPET = dp.NU_NUME_RPET_DAPL
      WHERE h.NU_HIST_PAC_HICL IN (${en})
        AND h.FE_FECH_HICL >= CONVERT(datetime, @desde, 120)
        AND re.NU_NUME_PLHI_RPET = ${PLANTILLA_CONTROL_CRONICOS}
      GROUP BY h.NU_HIST_PAC_HICL`,
  );
  const ordenados = await pedir<FilaExamen>(
    (en) => `/* cronicos:ordenados */
     SELECT h.NU_HIST_PAC_HICL AS doc, LTRIM(RTRIM(pr.CD_CODI_SER_HPRO)) AS codigo,
            CONVERT(varchar(10), MAX(o.FE_FECH_HORD), 23) AS fecha
       FROM dbo.HISTORIACLINICA h WITH (NOLOCK)
       JOIN dbo.HIST_ORDEN o WITH (NOLOCK) ON o.NU_NUME_HICL_HORD = h.NU_NUME_HICL
       JOIN dbo.HIST_PROC pr WITH (NOLOCK) ON pr.NU_AUTO_HORD_HPRO = o.NU_AUTO_HORD
      WHERE h.NU_HIST_PAC_HICL IN (${en})
        AND h.FE_FECH_HICL >= CONVERT(datetime, @desde, 120)
        AND pr.CD_CODI_SER_HPRO IN (${CODIGOS_SQL})
      GROUP BY h.NU_HIST_PAC_HICL, pr.CD_CODI_SER_HPRO`,
  );
  let laboratorio: FilaLaboratorio[] = [];
  let laboratorioLeido = true;
  try {
    // Validado y sin validar (NULL o 1900) van por separado: la pantalla no da por
    // hecho uno solo recibido, pero tampoco lo reclama.
    const r = await pedir<FilaLaboratorio>(
      (en) => `/* cronicos:laboratorio */
       SELECT l.NU_HIST_PAC_LADEX AS doc, LTRIM(RTRIM(l.CD_CODI_SER_LADEX)) AS codigo,
              CONVERT(varchar(10), MAX(CASE WHEN l.FE_VALI_LADEX >= CONVERT(datetime, @desde, 120) THEN l.FE_FECHA_LADEX END), 23) AS fecha,
              CONVERT(varchar(10), MAX(CASE WHEN l.FE_VALI_LADEX >= CONVERT(datetime, @desde, 120) THEN NULL ELSE l.FE_FECHA_LADEX END), 23) AS recibido
         FROM dbo.LABO_ADMINEXAMEN l WITH (NOLOCK)
        WHERE l.NU_HIST_PAC_LADEX IN (${en})
          AND l.FE_FECHA_LADEX >= CONVERT(datetime, @desde, 120)
          AND l.CD_CODI_SER_LADEX IN (${CODIGOS_SQL})
        GROUP BY l.NU_HIST_PAC_LADEX, l.CD_CODI_SER_LADEX`,
    );
    laboratorio = r.recordset;
  } catch (error) {
    const numero = (error as { number?: unknown }).number;
    if (typeof numero !== 'number' || !SIN_PERMISO.has(numero)) throw error;
    laboratorioLeido = false;
  }

  const porDoc = new Map<string, Omit<CronicoEnElHospital, 'documento'>>();
  const de = (doc: string) => {
    const k = sinCeros(doc);
    const x = porDoc.get(k) ?? { ultimoControl: null, examenes: {} };
    porDoc.set(k, x);
    return x;
  };
  const mayor = (a: string | null, b: string): string =>
    a !== null && a > b ? a : b;
  for (const f of controles.recordset) {
    const x = de(f.doc);
    x.ultimoControl = mayor(x.ultimoControl, f.fecha);
  }
  const anotar = (
    filas: FilaExamen[],
    campo: 'ordenado' | 'realizado' | 'recibido',
  ) => {
    for (const f of filas) {
      const clave = EXAMEN_POR_CODIGO.get(f.codigo.trim().toUpperCase());
      if (!clave || !f.fecha) continue;
      const x = de(f.doc);
      const e = (x.examenes[clave] ??= {
        ordenado: null,
        realizado: null,
        recibido: null,
      });
      e[campo] = mayor(e[campo] ?? null, f.fecha);
    }
  };
  anotar(ordenados.recordset, 'ordenado');
  anotar(laboratorio, 'realizado');
  anotar(
    laboratorio.map((f) => ({ ...f, fecha: f.recibido })),
    'recibido',
  );

  // Todos los pedidos responden, también quien no tiene nada: si no, se volvería
  // a preguntar por él en cada vuelta.
  return {
    laboratorioLeido,
    pacientes: documentos.map((documento) => ({
      documento,
      ...(porDoc.get(sinCeros(documento)) ?? {
        ultimoControl: null,
        examenes: {},
      }),
    })),
  };
}
