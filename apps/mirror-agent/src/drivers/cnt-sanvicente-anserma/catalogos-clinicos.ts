import type * as sql from 'mssql';
import { LIMITES_CATALOGO } from '@agenia/shared';
import type { CatalogoClinico, RenglonCatalogo } from '@agenia/shared';

/**
 * Catálogos del HIS para la atención médica — driver de Anserma
 * (docs/PLAN_ATENCION_MEDICA.md, Fase 2). Solo SELECT, NOLOCK y con tope; no
 * tienen datos de pacientes.
 *
 * Permisos: diagnósticos, especialidades y servicios ya están concedidos. El
 * NOMBRE de los medicamentos lo da ATENCION_CATALOGOS_PERMISOS_ESEHSVP.sql
 * (corrido en Anserma el 2026-12-22); sin él, solo falla MEDICAMENTO.
 *
 * No se filtra por «activo»: no está confirmado qué significa cada valor de
 * NU_ESTA_SER, TX_ESTA_ARTI ni TX_ACTDIA_DIAG, y filtrar mal escondería cosas
 * que el médico sí puede ordenar.
 */
const CONSULTAS: Record<CatalogoClinico, string> = {
  DIAGNOSTICO: `SELECT TOP (@tope) CD_CODI_DIAG AS codigo, DE_DESC_DIAG AS nombre
                  FROM dbo.DIAGNOSTICO WITH (NOLOCK)`,
  MEDICAMENTO: `SELECT TOP (@tope) CD_CODI_ARTI AS codigo, NO_NOMB_ARTI AS nombre,
                       DE_CTRA_ARTI AS concentracion, DE_FOFA_ARTI AS forma
                  FROM dbo.ARTICULO WITH (NOLOCK)`,
  SERVICIO: `SELECT TOP (@tope) CD_CODI_SER AS codigo, NO_NOMB_SER AS nombre
               FROM dbo.SERVICIOS WITH (NOLOCK)`,
  ESPECIALIDAD: `SELECT TOP (@tope) CD_CODI_ESP AS codigo, NO_NOMB_ESP AS nombre
                   FROM dbo.ESPECIALIDADES WITH (NOLOCK)`,
};

interface Fila {
  codigo: string | null;
  nombre: string | null;
  concentracion?: string | null;
  forma?: string | null;
}

const limpio = (s: string | null | undefined) =>
  (s ?? '').replace(/\s+/g, ' ').trim();

/**
 * «LOSARTAN 50 MG TABLETA» ya lo dice todo; «LOSARTAN» a secas no distingue la
 * concentración, y elegir la que no es sería un error de fórmula.
 */
function nombreCompleto(f: Fila): string {
  let nombre = limpio(f.nombre);
  if (!nombre) return '';
  for (const parte of [limpio(f.concentracion), limpio(f.forma)]) {
    if (parte && !nombre.toLowerCase().includes(parte.toLowerCase()))
      nombre += ` · ${parte}`;
  }
  return nombre;
}

/**
 * `ARTICULO` es el almacén entero: medicamentos, pero también repuestos,
 * alimentos, papelería y equipos. El almacén numera por grupos (101 a 115) y,
 * dentro del 103, solo el 10301 es de farmacia (sueros, vacunas, anestésicos).
 *
 * Se quita lo que se sabe que es almacén, no se deja solo lo que tiene código
 * ATC: LOSARTAN 50 MG es «M0001881» y ATORVASTATINA 40 MG «041002». Un código
 * que no se reconozca se muestra. Medido el 2026-12-22 (MAPEO_HIS.md §2.10).
 */
const DEL_ALMACEN = /^1(0[1-9]|1[0-5])\d{5,}$/;
const DE_FARMACIA = /^10301/;

/** Del almacén, pero los médicos los formulan o son de uso en el paciente. */
const FORMULABLES_DEL_ALMACEN = new Set([
  '103020419', // Violeta de genciana
  '103020802', // Carbón activado
  '103020243', // Preservativo masculino
  '103030121', // Glucómetro
  '115030042', // Tiras para glucómetro con lancetas
  '115030043', // Lancetas estériles
]);

export function esFormulable(codigo: string): boolean {
  return (
    !DEL_ALMACEN.test(codigo) ||
    DE_FARMACIA.test(codigo) ||
    FORMULABLES_DEL_ALMACEN.has(codigo)
  );
}

/** Hay artículos que se llaman «0» o «.»: nadie sabría qué está formulando. */
const tieneNombre = (f: Fila) => /\p{L}/u.test(f.nombre ?? '');

export async function leerCatalogoClinico(
  pool: sql.ConnectionPool,
  catalogo: CatalogoClinico,
): Promise<RenglonCatalogo[]> {
  const r = await pool
    .request()
    .input('tope', LIMITES_CATALOGO.maximo + 1)
    .query<Fila>(CONSULTAS[catalogo]);
  if (r.recordset.length > LIMITES_CATALOGO.maximo)
    throw new Error(
      `más de ${LIMITES_CATALOGO.maximo} renglones: no parece el catálogo`,
    );
  const filas =
    catalogo === 'MEDICAMENTO'
      ? r.recordset.filter(
          (f) => esFormulable(limpio(f.codigo)) && tieneNombre(f),
        )
      : r.recordset;
  // Sin código o sin nombre no sirve para buscar ni para ordenar.
  return filas
    .map((f) => ({ codigo: limpio(f.codigo), nombre: nombreCompleto(f) }))
    .filter((x) => x.codigo && x.nombre);
}
