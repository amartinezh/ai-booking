/**
 * Historia clínica del hospital dentro de AgenIA (docs/PLAN_ATENCION_MEDICA.md,
 * Fase 1: del HIS a AgenIA, solo lectura).
 *
 * Es otra cosa que el resumen de la atención: aquel lleva una lista corta de
 * campos, es para el paciente y se borra a los 30 días; esta es la historia
 * COMPLETA (toda la plantilla y todo tipo de atención), es para el médico que va
 * a atender al paciente y no se purga.
 *
 * Alcance: los pacientes con cita en AgenIA cerca de hoy, no todo el hospital.
 *
 * Sin dependencias de Node: el panel también lo importa.
 */
import { contenidoClinicoDelResumen, validarResumenAtencion } from './resumen-atencion';
import type { ResumenAtencionHis } from './resumen-atencion';

export const LIMITES_HISTORIA_CLINICA = {
  /** Pacientes por vuelta del agente. */
  pacientesPorVuelta: 10,
  /** Las historias más recientes de un paciente la primera vez. */
  maxPorPaciente: 200,
  /** Historias por envío (y además `maxBytesPorLote`). */
  maxPorLote: 40,
  /** La API recibe hasta 1 MB por petición. */
  maxBytesPorLote: 700_000,
  /** Una sola historia más grande que esto no se sube: se avisa. */
  maxCaracteresHistoria: 600_000,
  /** Citas que se preparan: desde ayer hasta tres días adelante. */
  diasAtras: 1,
  diasAdelante: 3,
  /** Un paciente ya leído se vuelve a leer a las 12 horas. */
  refrescoHoras: 12,
  /** Y otra vez dos horas después de su cita, para traer la atención de ese día. */
  horasDespuesDeLaCita: 2,
  /** Al refrescar se releen las de los últimos días: el médico pudo agregar órdenes. */
  relecturaDias: 7,
  /** El médico ve la historia hasta estos días después de la cita. */
  accesoDiasDespuesDeLaCita: 30,
} as const;

/** Dónde guarda el HIS el valor de un campo de la plantilla. */
export type ClaseCampoHis = 'TEXTO' | 'MEMO' | 'NUMERO' | 'FECHA';
const CLASES: readonly string[] = ['TEXTO', 'MEMO', 'NUMERO', 'FECHA'];

/** Un campo de la plantilla tal como quedó grabado, incluidos los que están en 0. */
export interface CampoHistoriaHis {
  indice: number;
  grupo: string | null;
  campo: string;
  clase: ClaseCampoHis;
  valor: string;
}

export interface HistoriaClinicaHis {
  version: 1;
  /** CON consulta, EVC evolución, NEN nota de enfermería, PRC procedimiento… */
  tipo: string;
  /** La historia de la que cuelga una evolución o nota. */
  padre: string | null;
  /** Viene de un ingreso (urgencias u hospitalización). */
  conIngreso: boolean;
  /** Cabecera, diagnósticos y órdenes: lo mismo que arma el resumen. */
  resumen: ResumenAtencionHis;
  /** TODOS los campos de la plantilla, en su orden. */
  campos: CampoHistoriaHis[];
  /** El caso clínico de cada remisión (el resumen solo lleva su largo). */
  casosClinicos: { remision: string; texto: string }[];
}

export interface PacienteParaLeer {
  pacienteId: string;
  documento: string;
  /** Leer las historias con número MAYOR que este; `null` = la primera vez. */
  desde: string | null;
}

/** GET /mirror/clinical-history/state */
export interface EstadoHistoriaAgente {
  leer: boolean;
  pacientes: PacienteParaLeer[];
}

/** POST /mirror/clinical-history */
export interface HistoriaClinicaInput {
  pacienteId: string;
  historias: HistoriaClinicaHis[];
  /** Último envío de este paciente: queda al día. */
  completo: boolean;
}

export interface HistoriaClinicaResult {
  nuevas: number;
  actualizadas: number;
  sinCambios: number;
  rechazadas: { numero: string | null; motivo: string }[];
}

/** El interruptor. Lo que falte o no se entienda se lee APAGADO. */
export function leerHistoriaEncendida(valor: unknown): boolean {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    !Array.isArray(valor) &&
    (valor as { leerDelHospital?: unknown }).leerDelHospital === true
  );
}

/** Lo que dice si la historia cambió: sin el contacto del paciente ni la entrega de farmacia. */
export function contenidoClinicoDeLaHistoria(h: HistoriaClinicaHis): unknown {
  return {
    tipo: h.tipo,
    padre: h.padre,
    resumen: contenidoClinicoDelResumen(h.resumen),
    campos: h.campos,
    casosClinicos: h.casosClinicos,
  };
}

const esObjeto = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

/** `null` si es válida; si no, el motivo (sin contenido clínico). */
export function validarHistoriaClinica(x: unknown): string | null {
  if (!esObjeto(x)) return 'no es un objeto';
  if (x.version !== 1) return 'versión desconocida';
  if (typeof x.tipo !== 'string' || !/^[A-Z0-9]{1,3}$/.test(x.tipo)) return 'tipo de historia inválido';
  if (x.padre !== null && (typeof x.padre !== 'string' || !/^\d{1,18}$/.test(x.padre))) return 'historia padre inválida';
  if (typeof x.conIngreso !== 'boolean') return 'ingreso inválido';
  const r = validarResumenAtencion(x.resumen);
  if (r) return r;
  if (!Array.isArray(x.campos) || x.campos.length > 3000) return 'campos inválidos';
  for (const c of x.campos as unknown[]) {
    if (
      !esObjeto(c) ||
      !Number.isInteger(c.indice) ||
      typeof c.campo !== 'string' ||
      typeof c.valor !== 'string' ||
      (c.grupo !== null && typeof c.grupo !== 'string') ||
      !CLASES.includes(c.clase as string)
    )
      return 'campo inválido';
  }
  if (!Array.isArray(x.casosClinicos)) return 'casos clínicos inválidos';
  for (const c of x.casosClinicos as unknown[]) {
    if (!esObjeto(c) || typeof c.remision !== 'string' || typeof c.texto !== 'string') return 'caso clínico inválido';
  }
  if (JSON.stringify(x).length > LIMITES_HISTORIA_CLINICA.maxCaracteresHistoria) return 'historia demasiado grande';
  return null;
}

/** Parte las historias en envíos que caben en una petición. Una sola nunca se parte. */
export function lotesDeHistorias(historias: HistoriaClinicaHis[]): HistoriaClinicaHis[][] {
  const L = LIMITES_HISTORIA_CLINICA;
  const lotes: HistoriaClinicaHis[][] = [];
  let actual: HistoriaClinicaHis[] = [];
  let bytes = 0;
  for (const h of historias) {
    // En UTF-8 una tilde pesa 2 bytes.
    const pesa = new TextEncoder().encode(JSON.stringify(h)).length + 1;
    if (actual.length > 0 && (actual.length >= L.maxPorLote || bytes + pesa > L.maxBytesPorLote)) {
      lotes.push(actual);
      actual = [];
      bytes = 0;
    }
    actual.push(h);
    bytes += pesa;
  }
  if (actual.length > 0) lotes.push(actual);
  return lotes;
}

const MS_HORA = 3_600_000;

/**
 * ¿Hay que leer al paciente ahora? Nunca leído; o hace más de 12 horas; o su
 * cita ya pasó hace dos horas y la última lectura fue antes de eso.
 */
export function tocaLeerPaciente(citas: Date[], leidoEn: Date | null, ahora: Date): boolean {
  if (!leidoEn) return true;
  const L = LIMITES_HISTORIA_CLINICA;
  if (ahora.getTime() - leidoEn.getTime() >= L.refrescoHoras * MS_HORA) return true;
  return citas.some((c) => {
    const lista = c.getTime() + L.horasDespuesDeLaCita * MS_HORA;
    return lista <= ahora.getTime() && leidoEn.getTime() < lista;
  });
}

/**
 * Desde qué número releer: justo antes de la primera historia de los últimos
 * días; si no hay ninguna reciente, desde la última guardada.
 */
export function desdeDondeLeer(guardadas: { numero: string; fecha: Date }[], ahora: Date): string | null {
  if (guardadas.length === 0) return null;
  const limite = ahora.getTime() - LIMITES_HISTORIA_CLINICA.relecturaDias * 24 * MS_HORA;
  let menorReciente: number | null = null;
  let mayor = 0;
  for (const g of guardadas) {
    const n = Number(g.numero);
    if (n > mayor) mayor = n;
    if (g.fecha.getTime() >= limite && (menorReciente === null || n < menorReciente)) menorReciente = n;
  }
  return String(menorReciente === null ? mayor : menorReciente - 1);
}

const NOMBRE_TIPO: Record<string, string> = {
  CON: 'Consulta',
  EVC: 'Evolución o nota médica',
  NEN: 'Nota de enfermería',
  PRC: 'Procedimiento',
  CPN: 'Control prenatal',
  HPN: 'Primera consulta de la gestante',
  EVP: 'Evolución de procedimiento',
};
export const nombreTipoHistoria = (tipo: string): string => NOMBRE_TIPO[tipo] ?? `Registro ${tipo}`;
