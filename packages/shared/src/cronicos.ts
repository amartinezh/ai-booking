/**
 * Seguimiento de pacientes crónicos (docs/PLAN_CRONICOS.md): a quién se le pasó
 * el control y a quién le faltan exámenes.
 *
 * Parte del listado que manda la EPS (el «Anexo 5» de Nueva EPS u otro con
 * cédula), lo cruza con lo que dice el sistema del hospital y calcula, para HOY,
 * el estado de cada persona. Nada de esto decide una conducta clínica: ordena
 * una lista para que una persona llame.
 *
 * Sin dependencias de Node: el panel también lo importa.
 */
import { documentoSinCerosIniciales } from './documento';

export const LIMITES_CRONICOS = {
  /** «Un paciente crónico no debería pasar más de tres meses sin un control». */
  mesesControl: 3,
  /** «Se les deben repetir esos exámenes máximo cada seis meses». */
  mesesExamenes: 6,
  /** Personas por listado. La API recibe hasta 1 MB por petición. */
  maxPacientes: 2000,
  /** Personas por vuelta del agente. */
  pacientesPorVuelta: 40,
  /** Una persona ya leída se vuelve a leer a las 20 horas: una vez al día. */
  refrescoHoras: 20,
  /** Hasta dónde se mira hacia atrás en el sistema del hospital. */
  mesesHaciaAtras: 24,
} as const;

export const EXAMENES_CRONICOS = [
  { clave: 'CREATININA', nombre: 'Creatinina' },
  { clave: 'GLICEMIA', nombre: 'Glicemia' },
  { clave: 'HBA1C', nombre: 'Hemoglobina glicosilada' },
  { clave: 'COLESTEROL_TOTAL', nombre: 'Colesterol total' },
  { clave: 'HDL', nombre: 'Colesterol HDL' },
  { clave: 'LDL', nombre: 'Colesterol LDL' },
  { clave: 'TRIGLICERIDOS', nombre: 'Triglicéridos' },
  { clave: 'MICROALBUMINURIA', nombre: 'Microalbuminuria' },
] as const;
export type ExamenCronico = (typeof EXAMENES_CRONICOS)[number]['clave'];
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
        ['', 'AD', 'HD'].map((suf) => [`${pre}${c}${suf}`, clave as ExamenCronico] as const),
      ),
    ),
  ),
  ...Object.entries(PROPIOS),
]);

const CLAVES: readonly string[] = EXAMENES_CRONICOS.map((e) => e.clave);

/** Deja solo exámenes conocidos y sin repetir; vacío o inválido = todos. */
export function leerExamenesExigidos(valor: unknown): ExamenCronico[] {
  const pedidos = Array.isArray(valor) ? valor : [];
  const buenos = CLAVES.filter((c) => pedidos.includes(c)) as ExamenCronico[];
  return buenos.length > 0 ? buenos : ([...CLAVES] as ExamenCronico[]);
}

// ── Lo que trae el listado de la EPS ─────────────────────────

export interface DatoConFecha {
  fecha: string;
  valor: number | null;
}

/** Una persona del listado, solo con lo que usa el seguimiento. Fechas `AAAA-MM-DD`. */
export interface PacienteDelListado {
  documento: string;
  nombre: string;
  celular: string | null;
  hipertension: boolean;
  diabetes: boolean;
  enfermedadRenal: boolean;
  ultimoControl: string | null;
  proximoControl: string | null;
  presion: { sistolica: number; diastolica: number } | null;
  filtracion: number | null;
  examenes: Partial<Record<ExamenCronico, DatoConFecha>>;
}

export interface LecturaDelListado {
  pacientes: PacienteDelListado[];
  /** Filas que no entran, contadas por motivo. */
  descartadas: { inactivos: number; sinDocumento: number; repetidos: number };
  /** Lo que no se encontró en los encabezados: la pantalla lo dice. */
  sinColumna: string[];
  /** Impide cargar. */
  error: string | null;
}

const limpiarEncabezado = (h: string): string =>
  h
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const esReal = (a: number, m: number, d: number): boolean => {
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
};

/**
 * `2026-11-05`, `2026/11/05` o `05/11/2026` (día primero) → `AAAA-MM-DD`. Lo
 * demás es «sin fecha», también los comodines de las EPS (1900, 2999): una fecha
 * mal leída pondría al día a quien no lo está.
 */
export function leerFechaDelListado(texto: string): string | null {
  const t = texto.trim();
  let p = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T].*)?$/.exec(t);
  let amd = p ? [p[1], p[2], p[3]] : null;
  if (!amd) {
    p = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[ T].*)?$/.exec(t);
    amd = p ? [p[3], p[2], p[1]] : null;
  }
  if (!amd) return null;
  const [a, m, d] = amd.map(Number);
  if (a < 2000 || a > 2100 || !esReal(a, m, d)) return null;
  return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** `7,4`, `7.4` o `1.234,5` → número; lo que no es un número mayor que cero, `null`. */
export function leerNumeroDelListado(texto: string): number | null {
  let t = texto.trim();
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

function leerCelular(texto: string): string | null {
  const d = texto.replace(/\D/g, '').replace(/^57(?=3\d{9}$)/, '');
  return /^3\d{9}$/.test(d) ? d : null;
}

/** El documento sin puntos ni espacios; conserva letras (pasaportes, permisos). */
function leerDocumento(texto: string): string | null {
  const d = texto.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return d.length >= 4 && d.length <= 20 && /\d/.test(d) ? d : null;
}

const EXAMEN_EN_ENCABEZADO: ReadonlyArray<[ExamenCronico, RegExp]> = [
  ['CREATININA', /^CREATININA/],
  ['GLICEMIA', /^GLICEMIA/],
  // La hemoglobina sola es otro examen. «HEMOBLOBINA» viene así, mal escrita, en el Anexo 5.
  ['HBA1C', /^(HEMOGLOBINA_GLI|HEMOBLOBINA|HBA1C)/],
  ['MICROALBUMINURIA', /^(MICRO_?ALBU|RELACION_MICROALBU|RAC$)/],
  ['HDL', /^(COLESTEROL_.*HDL|HDL)/],
  ['LDL', /^(COLESTEROL_.*LDL|LDL)/],
  ['COLESTEROL_TOTAL', /^COLESTEROL(_TOTAL\d*)?$/],
  ['TRIGLICERIDOS', /^TRIGLICERIDO/],
];

/** Qué examen es, por su nombre en una plantilla o en una orden. Los de orina son otros. */
export function examenPorNombre(nombre: string): ExamenCronico | null {
  const n = limpiarEncabezado(nombre).replace(/^RES(ULTADO)?_(DE_)?/, '');
  if (/ORINA|DEPURACION/.test(n) && !/ALBU/.test(n)) return null;
  return EXAMEN_EN_ENCABEZADO.find(([, re]) => re.test(n))?.[0] ?? null;
}

/** Las primeras filas pueden ser un título: el encabezado es la primera con la cédula. */
const FILAS_DE_ENCABEZADO = 15;
const RE_DOCUMENTO =
  /^(CEDULA|DOCUMENTO|IDENTIFICACION|N(UMERO|RO|UM|O)?_(DE_)?(DOCUMENTO|IDENTIFICACION|CEDULA|IDENTIDAD)|DOCUMENTO_(DE_)?IDENTIDAD)/;

/**
 * Lee el listado de la EPS ya convertido en filas de texto. Busca las columnas
 * por su encabezado, no por su posición: el Anexo 5 trae más de 250 y repite
 * bloques (al ingreso y el último). De un examen repetido se queda con la fecha
 * más nueva de cada persona.
 */
export function leerListadoCronicos(filas: string[][]): LecturaDelListado {
  const vacia: LecturaDelListado = {
    pacientes: [],
    descartadas: { inactivos: 0, sinDocumento: 0, repetidos: 0 },
    sinColumna: [],
    error: null,
  };
  const inicio = filas
    .slice(0, FILAS_DE_ENCABEZADO)
    .findIndex((f) => f.some((c) => RE_DOCUMENTO.test(limpiarEncabezado(c ?? ''))));
  if (inicio === -1)
    return {
      ...vacia,
      error:
        'No se encontró la columna del documento. Debe llamarse, por ejemplo, «NUMERO_DE_IDENTIFICACION», «DOCUMENTO» o «CEDULA».',
    };

  const enc = filas[inicio].map((c) => limpiarEncabezado(c ?? ''));
  const cuerpo = filas.slice(inicio + 1).filter((f) => f.some((c) => c?.trim()));
  const columnas = (re: RegExp): number[] => enc.flatMap((h, i) => (re.test(h) ? [i] : []));
  /** De varias columnas con el mismo nombre, la que viene más llena. */
  const laMasLlena = (re: RegExp): number => {
    let mejor = -1;
    let llenas = 0;
    for (const i of columnas(re)) {
      const n = cuerpo.reduce((s, f) => s + (f[i]?.trim() ? 1 : 0), 0);
      if (n > llenas) [mejor, llenas] = [i, n];
    }
    return mejor;
  };
  const de = (f: string[], i: number): string => (i === -1 ? '' : (f[i] ?? '').trim());

  const cDoc = laMasLlena(RE_DOCUMENTO);
  if (cDoc === -1) return { ...vacia, error: 'El listado no trae personas.' };
  const cNombres = [
    laMasLlena(/^(PRIMER_)?NOMBRES?$|^PRIMER_NOMBRE|^NOMBRES?_(Y_)?(APELLIDOS?|COMPLETO|(DEL_)?(PACIENTE|USUARIO|AFILIADO))/),
    laMasLlena(/^SEGUNDO_NOMBRE/),
    laMasLlena(/^(PRIMER_APELLIDO|APELLIDOS?$|APELLIDO_1)/),
    laMasLlena(/^(SEGUNDO_APELLIDO|APELLIDO_2)/),
  ];
  const cCel = laMasLlena(/^(CELULAR|MOVIL)(?!_ACO)/);
  const cTel = laMasLlena(/^TELEFONO(?!_ACO)/);
  const cHta = laMasLlena(/^(HTA|HIPERTENSION(_ARTERIAL)?)$/);
  const cDm = laMasLlena(/^(DIABETES(_MELLITUS)?|DM)$/);
  const cErc = laMasLlena(/^(ENFERMEDAD_RENAL|ERC)/);
  const cEstado = laMasLlena(/^ESTADO$/);
  const cUltimo = laMasLlena(
    /^FECHA_(DE_)?(LA_)?ULTIM[OA]_(CONTROL|CONSULTA|ATENCION|CITA)|^ULTIMO_CONTROL/,
  );
  const cProximo = laMasLlena(
    /^FECHA_(DE_)?(LA_)?PROXIM[OA]_(CONTROL|CONSULTA|ATENCION|CITA)|^PROXIMO_CONTROL/,
  );
  const cSis = laMasLlena(/^(TENSION|PRESION)_ARTERIAL_?SIS/);
  const cDia = laMasLlena(/^(TENSION|PRESION)_ARTERIAL_?DIA/);
  const cTfg = laMasLlena(/^TFG_(DEL_)?ULTIM/);
  // Cada examen es una columna de valor con su fecha en la de al lado.
  const cExamen = EXAMEN_EN_ENCABEZADO.map(([clave, re]) => ({
    clave,
    valores: columnas(re).filter((i) => /^FECHA/.test(enc[i + 1] ?? '')),
  }));

  const sinColumna = [
    ...(cNombres.every((c) => c === -1) ? ['nombre'] : []),
    ...(cCel === -1 && cTel === -1 ? ['celular'] : []),
    ...(cUltimo === -1 ? ['fecha del último control'] : []),
    ...cExamen
      .filter((e) => e.valores.length === 0)
      .map((e) => EXAMENES_CRONICOS.find((x) => x.clave === e.clave)!.nombre.toLowerCase()),
  ];

  const marcado = (v: string): boolean => /^(X|SI|S|1)$/i.test(v);
  const descartadas = { ...vacia.descartadas };
  const porDocumento = new Map<string, PacienteDelListado>();
  for (const f of cuerpo) {
    const documento = leerDocumento(de(f, cDoc));
    if (!documento) {
      descartadas.sinDocumento++;
      continue;
    }
    const estado = de(f, cEstado).toUpperCase();
    if (estado && estado !== 'ACTIVO') {
      descartadas.inactivos++;
      continue;
    }
    const llave = documentoSinCerosIniciales(documento);
    if (porDocumento.has(llave)) {
      descartadas.repetidos++;
      continue;
    }
    const examenes: PacienteDelListado['examenes'] = {};
    for (const { clave, valores } of cExamen)
      for (const i of valores) {
        const fecha = leerFechaDelListado(de(f, i + 1));
        if (fecha && fecha > (examenes[clave]?.fecha ?? ''))
          examenes[clave] = { fecha, valor: leerNumeroDelListado(de(f, i)) };
      }
    const sistolica = leerNumeroDelListado(de(f, cSis));
    const diastolica = leerNumeroDelListado(de(f, cDia));
    porDocumento.set(llave, {
      documento,
      nombre: cNombres.map((c) => de(f, c)).filter(Boolean).join(' ').slice(0, 120),
      celular: leerCelular(de(f, cCel)) ?? leerCelular(de(f, cTel)),
      hipertension: marcado(de(f, cHta)),
      diabetes: marcado(de(f, cDm)),
      enfermedadRenal: marcado(de(f, cErc)),
      ultimoControl: leerFechaDelListado(de(f, cUltimo)),
      proximoControl: leerFechaDelListado(de(f, cProximo)),
      presion: sistolica && diastolica ? { sistolica, diastolica } : null,
      filtracion: leerNumeroDelListado(de(f, cTfg)),
      examenes,
    });
  }
  const pacientes = [...porDocumento.values()];
  return {
    pacientes,
    descartadas,
    sinColumna,
    error:
      pacientes.length === 0
        ? 'El listado no trae personas activas.'
        : pacientes.length > LIMITES_CRONICOS.maxPacientes
          ? `El listado trae ${pacientes.length} personas y el máximo es ${LIMITES_CRONICOS.maxPacientes}.`
          : null,
  };
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const fechaONada = (v: unknown): boolean =>
  v === null || (typeof v === 'string' && FECHA.test(v));
const numeroONada = (v: unknown): boolean =>
  v === null || (typeof v === 'number' && Number.isFinite(v) && v > 0);

/**
 * Una persona del listado tal como llega al servidor: la reconstruye campo por
 * campo, así que nada de más se guarda. `null` = no tiene la forma esperada.
 */
export function validarPacienteDelListado(x: unknown): PacienteDelListado | null {
  if (typeof x !== 'object' || x === null) return null;
  const p = x as Record<string, unknown>;
  const pres = p.presion as { sistolica?: unknown; diastolica?: unknown } | null;
  const ex = p.examenes;
  if (
    typeof p.documento !== 'string' ||
    leerDocumento(p.documento) !== p.documento ||
    typeof p.nombre !== 'string' ||
    p.nombre.length > 120 ||
    !(p.celular === null || (typeof p.celular === 'string' && /^3\d{9}$/.test(p.celular))) ||
    !fechaONada(p.ultimoControl) ||
    !fechaONada(p.proximoControl) ||
    !numeroONada(p.filtracion) ||
    pres === undefined ||
    (pres !== null && !(typeof pres.sistolica === 'number' && typeof pres.diastolica === 'number')) ||
    typeof ex !== 'object' ||
    ex === null
  )
    return null;
  const examenes: PacienteDelListado['examenes'] = {};
  for (const [clave, d] of Object.entries(ex as Record<string, DatoConFecha | undefined>)) {
    if (!CLAVES.includes(clave) || !d || !FECHA.test(String(d.fecha)) || !numeroONada(d.valor))
      return null;
    examenes[clave as ExamenCronico] = { fecha: d.fecha, valor: d.valor };
  }
  return {
    documento: p.documento,
    nombre: p.nombre,
    celular: p.celular as string | null,
    hipertension: p.hipertension === true,
    diabetes: p.diabetes === true,
    enfermedadRenal: p.enfermedadRenal === true,
    ultimoControl: p.ultimoControl as string | null,
    proximoControl: p.proximoControl as string | null,
    presion: pres
      ? { sistolica: pres.sistolica as number, diastolica: pres.diastolica as number }
      : null,
    filtracion: p.filtracion as number | null,
    examenes,
  };
}

// ── Lo que dice el sistema del hospital (el agente) ──────────

/** GET /mirror/chronic-followup/state */
export interface EstadoCronicosAgente {
  leer: boolean;
  documentos: string[];
  /** `AAAA-MM-DD`: antes de esto no se mira. */
  desde: string;
}

export interface FechasDeExamen {
  ordenado: string | null;
  /** El laboratorio lo validó. */
  realizado: string | null;
  /** El laboratorio lo registró y no lo validó. Un agente anterior no lo manda. */
  recibido?: string | null;
}

export interface CronicoEnElHospital {
  /** El documento tal como se pidió. */
  documento: string;
  /** Fecha del último control de crónicos escrito por un médico. */
  ultimoControl: string | null;
  examenes: Partial<
    Record<ExamenCronico, FechasDeExamen>
  >;
}

/** POST /mirror/chronic-followup */
export interface CronicosInput {
  /** `false` = sin permiso sobre el laboratorio: «realizado» no se pudo leer. */
  laboratorioLeido: boolean;
  pacientes: CronicoEnElHospital[];
}

export function validarCronicoDelHospital(x: unknown): CronicoEnElHospital | null {
  if (typeof x !== 'object' || x === null) return null;
  const p = x as Record<string, unknown>;
  if (
    typeof p.documento !== 'string' ||
    p.documento.length === 0 ||
    p.documento.length > 20 ||
    !fechaONada(p.ultimoControl) ||
    typeof p.examenes !== 'object' ||
    p.examenes === null
  )
    return null;
  const examenes: CronicoEnElHospital['examenes'] = {};
  for (const [clave, d] of Object.entries(
    p.examenes as Record<string, { ordenado: unknown; realizado: unknown; recibido?: unknown } | undefined>,
  )) {
    if (!CLAVES.includes(clave) || !d) return null;
    const recibido = d.recibido ?? null;
    if (!fechaONada(d.ordenado) || !fechaONada(d.realizado) || !fechaONada(recibido)) return null;
    examenes[clave as ExamenCronico] = {
      ordenado: d.ordenado as string | null,
      realizado: d.realizado as string | null,
      recibido: recibido as string | null,
    };
  }
  return {
    documento: p.documento,
    ultimoControl: p.ultimoControl as string | null,
    examenes,
  };
}

/** Lo del hospital como queda guardado: con si el laboratorio se pudo leer. */
export type CronicoGuardado = Omit<CronicoEnElHospital, 'documento'> & {
  laboratorioLeido: boolean;
};

// ── El cálculo ───────────────────────────────────────────────

/** `meses` antes de `hoy` (`AAAA-MM-DD`). El 31 cae al último día del mes. */
export function haceMeses(hoy: string, meses: number): string {
  const [a, m, d] = hoy.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m - meses, 0)).getUTCDate();
  const f = new Date(Date.UTC(a, m - 1 - meses, Math.min(d, ultimo)));
  return f.toISOString().slice(0, 10);
}

export type EstadoControl = 'AL_DIA' | 'VENCIDO' | 'SIN_REGISTRO';
/**
 * RECIBIDO: el laboratorio lo registró hace menos de 6 meses y no lo ha validado.
 * No cuenta como pendiente: de junio a septiembre de 2026 el laboratorio del
 * hospital validó solo 1 de cada 4, y decirle al paciente que le falta sería falso.
 * ORDENADO: el médico lo pidió hace menos de 6 meses y no figura en el laboratorio.
 */
export type EstadoExamen = 'AL_DIA' | 'RECIBIDO' | 'ORDENADO' | 'VENCIDO' | 'SIN_REGISTRO';
export type FuenteDato = 'HOSPITAL' | 'LISTADO';

export interface ExamenEnSeguimiento {
  clave: ExamenCronico;
  estado: EstadoExamen;
  realizado: string | null;
  recibido: string | null;
  ordenado: string | null;
  fuente: FuenteDato | null;
}

export interface SeguimientoCronico {
  control: { estado: EstadoControl; fecha: string | null; fuente: FuenteDato | null };
  examenes: ExamenEnSeguimiento[];
  /** Cuántos de los exigidos faltan: ni al día ni recibidos por el laboratorio. */
  examenesPendientes: number;
  /** Valores del listado que conviene que un médico mire primero. */
  avisos: string[];
}

const masNueva = (
  hospital: string | null,
  listado: string | null,
  hoy: string,
): { fecha: string | null; fuente: FuenteDato | null } => {
  // Una fecha futura es un error de digitación: no pone a nadie al día.
  const h = hospital && hospital <= hoy ? hospital : null;
  const l = listado && listado <= hoy ? listado : null;
  if (h && (!l || h >= l)) return { fecha: h, fuente: 'HOSPITAL' };
  return l ? { fecha: l, fuente: 'LISTADO' } : { fecha: null, fuente: null };
};

/** El estado de una persona a la fecha `hoy` (`AAAA-MM-DD`, hora de la clínica). */
export function seguimientoCronico(
  p: PacienteDelListado,
  his: CronicoGuardado | null,
  exigidos: readonly ExamenCronico[],
  hoy: string,
): SeguimientoCronico {
  const corteControl = haceMeses(hoy, LIMITES_CRONICOS.mesesControl);
  const corteExamen = haceMeses(hoy, LIMITES_CRONICOS.mesesExamenes);
  const control = masNueva(his?.ultimoControl ?? null, p.ultimoControl, hoy);

  const examenes = exigidos.map((clave): ExamenEnSeguimiento => {
    const h = his?.examenes[clave];
    const { fecha, fuente } = masNueva(h?.realizado ?? null, p.examenes[clave]?.fecha ?? null, hoy);
    const ordenado = h?.ordenado && h.ordenado <= hoy ? h.ordenado : null;
    const recibido = h?.recibido && h.recibido <= hoy ? h.recibido : null;
    const estado: EstadoExamen =
      fecha && fecha >= corteExamen
        ? 'AL_DIA'
        : recibido && recibido >= corteExamen
          ? 'RECIBIDO'
          : ordenado && ordenado >= corteExamen
            ? 'ORDENADO'
            : fecha
              ? 'VENCIDO'
              : 'SIN_REGISTRO';
    return { clave, estado, realizado: fecha, recibido, ordenado, fuente };
  });

  const hba1c = p.examenes.HBA1C?.valor ?? null;
  const avisos: string[] = [];
  if (p.presion && (p.presion.sistolica >= 180 || p.presion.diastolica >= 110))
    avisos.push(`Presión ${p.presion.sistolica}/${p.presion.diastolica}`);
  if (p.diabetes && hba1c !== null && hba1c >= 9) avisos.push(`Glicosilada ${hba1c}`);
  if (p.filtracion !== null && p.filtracion < 60 && !p.enfermedadRenal)
    avisos.push(`Filtración renal ${p.filtracion}, sin enfermedad renal en el listado`);

  return {
    control: {
      ...control,
      estado: !control.fecha ? 'SIN_REGISTRO' : control.fecha >= corteControl ? 'AL_DIA' : 'VENCIDO',
    },
    examenes,
    examenesPendientes: examenes.filter((e) => e.estado !== 'AL_DIA' && e.estado !== 'RECIBIDO').length,
    avisos,
  };
}

/** Una fila de la pantalla: lo del listado, su estado y lo que sabe AgenIA. */
export interface FilaCronico extends SeguimientoCronico {
  id: string;
  documento: string;
  nombre: string;
  celular: string | null;
  hipertension: boolean;
  diabetes: boolean;
  enfermedadRenal: boolean;
  proximoControl: string | null;
  /** Su próxima cita vigente en AgenIA (ISO). */
  proximaCita: { fechaIso: string; servicio: string } | null;
  /** Cuándo se consultó al hospital (ISO); `null` = todavía no. */
  consultadoEn: string | null;
  laboratorioLeido: boolean;
}

/**
 * Orden de la lista de llamadas: primero quien trae un valor de aviso y está
 * atrasado; luego quien lleva más tiempo sin control. No usa el «riesgo» de la
 * EPS: en el Anexo 5 sale ALTO a casi todo el que no tiene control registrado.
 */
export function ordenarPorPrioridad<T extends SeguimientoCronico & { nombre: string }>(
  filas: readonly T[],
): T[] {
  const atrasado = (f: T): boolean => f.control.estado !== 'AL_DIA';
  const grupo = (f: T): number =>
    atrasado(f) ? (f.avisos.length > 0 ? 0 : 1) : f.examenesPendientes > 0 ? 2 : 3;
  return [...filas].sort(
    (a, b) =>
      grupo(a) - grupo(b) ||
      (a.control.fecha ?? '').localeCompare(b.control.fecha ?? '') ||
      b.examenesPendientes - a.examenesPendientes ||
      a.nombre.localeCompare(b.nombre, 'es'),
  );
}
