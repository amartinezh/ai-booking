/**
 * Catálogos del hospital para la atención médica (docs/PLAN_ATENCION_MEDICA.md,
 * Fase 2): diagnósticos, medicamentos, servicios y especialidades. Los lee el
 * agente una vez al día y se buscan en AgenIA. No tienen datos de pacientes.
 */
import { CATALOGOS_CLINICOS, type CatalogoClinico, type RenglonCatalogo } from './tipos';

export const LIMITES_CATALOGO = {
  /** Se vuelve a leer a las 24 horas. */
  refrescoHoras: 24,
  porEnvio: 2_000,
  /** Más que esto no es un catálogo: algo se leyó mal. */
  maximo: 60_000,
  resultados: 25,
  minimoParaBuscar: 2,
} as const;

/** GET /mirror/clinical-catalogs/state: los que toca leer ahora. */
export interface EstadoCatalogosAgente {
  leer: CatalogoClinico[];
}

/** POST /mirror/clinical-catalogs */
export interface CatalogoClinicoInput {
  catalogo: CatalogoClinico;
  /** Cuándo empezó esta lectura: los que no traiga quedan inactivos al terminar. */
  corridaIso: string;
  renglones: RenglonCatalogo[];
  completo: boolean;
}

export const esCatalogoClinico = (x: unknown): x is CatalogoClinico =>
  typeof x === 'string' && (CATALOGOS_CLINICOS as readonly string[]).includes(x);

export function validarCatalogoClinico(x: unknown): string | null {
  const o = x as Partial<CatalogoClinicoInput> | null;
  if (typeof o !== 'object' || o === null) return 'no es un objeto';
  if (!esCatalogoClinico(o.catalogo)) return 'catálogo desconocido';
  if (typeof o.corridaIso !== 'string' || Number.isNaN(Date.parse(o.corridaIso))) return 'corrida inválida';
  if (typeof o.completo !== 'boolean') return 'falta decir si terminó';
  if (!Array.isArray(o.renglones) || o.renglones.length > LIMITES_CATALOGO.porEnvio) return 'renglones inválidos';
  const bien = o.renglones.every(
    (r) =>
      typeof r === 'object' && r !== null &&
      typeof r.codigo === 'string' && r.codigo.length > 0 && r.codigo.length <= 20 &&
      typeof r.nombre === 'string' && r.nombre.length > 0 && r.nombre.length <= 300,
  );
  return bien ? null : 'renglón inválido';
}
