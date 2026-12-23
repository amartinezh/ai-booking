/**
 * Atención médica escrita en AgenIA (docs/PLAN_ATENCION_MEDICA.md, Fase 2).
 *
 * MODO ENSAYO: lo que se escribe aquí queda solo en AgenIA. No es la historia
 * clínica, no llega al HIS y no cambia la cita.
 */

/**
 * Tipos de campo de CNT (`CONCEPTO_HIST.NU_TIPO_COHI`): 0 número, 1 texto corto,
 * 2 fecha, 3 texto largo, 4 opción de un grupo, 5 casilla, 6 rótulo, 7 hora,
 * 8 gráfico, 9 lista, 98 dato que CNT copia solo, 99 lista de los RIPS.
 */
export type TipoCampoCnt = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 98 | 99;

export interface CampoPlantilla {
  /** Posición en la plantilla: es la llave con la que CNT guarda el valor. */
  indice: number;
  concepto: number;
  tipo: TipoCampoCnt;
  /** Los campos de una misma sección van juntos; en las opciones, solo se elige una por sección. */
  seccion: number;
  grupo: string;
  campo: string;
  obligatorio?: boolean;
  sexo?: SexoPaciente;
  /** En años cumplidos, los dos incluidos. */
  edadMin?: number;
  edadMax?: number;
  calculado?: boolean;
  /** Caracteres que caben. */
  largo?: number;
  minimo?: number;
  maximo?: number;
  porDefecto?: string;
  opciones?: string[];
}

export interface PlantillaAtencion {
  codigo: number;
  nombre: string;
  campos: CampoPlantilla[];
}

export type SexoPaciente = 'M' | 'F';

/** Lo que decide qué campos aplican. Si AgenIA no lo sabe, lo completa el médico. */
export interface PacienteAtencion {
  sexo: SexoPaciente | null;
  /** AAAA-MM-DD */
  fechaNacimiento: string | null;
}

export interface DiagnosticoAtencion {
  /** CIE-10 del catálogo del hospital; `null` = escrito a mano. */
  codigo: string | null;
  nombre: string;
}

export interface MedicamentoAtencion {
  codigo: string | null;
  nombre: string;
  /** La indicación, escrita por el médico (M7). */
  indicacion: string;
  via: string;
  cadaCuanto: string;
  cadaUnidad: string;
  duracionDias: string;
  cantidad: string;
  /** `AI` farmacia del hospital, `AE` otro dispensador. */
  farmacia: 'AI' | 'AE';
  /** En cuántas entregas mensuales se reparte. */
  entregas: string;
}

export interface ExamenAtencion {
  codigo: string | null;
  nombre: string;
  cantidad: string;
  indicacion: string;
  tipo: 'LABORATORIO' | 'PROCEDIMIENTO' | 'CONSULTA';
}

export interface RemisionAtencion {
  codigo: string | null;
  /** El servicio o la consulta a la que se remite. */
  nombre: string;
  prioridad: string;
  motivo: string;
  casoClinico: string;
}

export interface InterconsultaAtencion {
  codigo: string | null;
  nombre: string;
  observaciones: string;
}

export interface IncapacidadAtencion {
  dias: string;
  /** AAAA-MM-DD */
  inicio: string;
  tipo: string;
  origen: string;
  prorroga: boolean;
  descripcion: string;
}

export interface ContenidoAtencion {
  version: 1;
  /** De qué copia de las plantillas del hospital salió el formulario. */
  versionPlantilla: string;
  paciente: PacienteAtencion;
  /** Por índice del campo. Opción y casilla marcadas = «1»; fecha AAAA-MM-DD. */
  valores: Record<string, string>;
  /** Signos que no se tomaron: CNT aceptaría un 0; aquí queda dicho. */
  noTomados: number[];
  /** El principal primero y hasta tres relacionados. */
  diagnosticos: DiagnosticoAtencion[];
  medicamentos: MedicamentoAtencion[];
  examenes: ExamenAtencion[];
  remisiones: RemisionAtencion[];
  interconsultas: InterconsultaAtencion[];
  incapacidad: IncapacidadAtencion | null;
  indicaciones: string;
  /** Lo que llenó la IA y el médico no ha mirado: «campo-<índice>», «medicamentos»… No se termina con algo aquí. */
  porRevisar?: string[];
}

/** Los catálogos del hospital que busca el médico. */
export const CATALOGOS_CLINICOS = ['DIAGNOSTICO', 'MEDICAMENTO', 'SERVICIO', 'ESPECIALIDAD'] as const;
export type CatalogoClinico = (typeof CATALOGOS_CLINICOS)[number];

export interface RenglonCatalogo {
  codigo: string;
  nombre: string;
}

/** Un problema de la atención, y a qué parte del formulario lleva. */
export interface ProblemaAtencion {
  /** «campo-<índice>», «diagnosticos», «medicamentos-0»… */
  donde: string;
  texto: string;
  /** Puede hacerle daño al paciente: se muestra en rojo y de primero, aunque no impide seguir. */
  grave?: true;
}

export interface RevisionAtencion {
  /** Impiden terminar. */
  errores: ProblemaAtencion[];
  /** Se puede terminar, pero hay que mirarlos. */
  avisos: ProblemaAtencion[];
}
