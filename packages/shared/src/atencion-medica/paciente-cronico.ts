/**
 * El aviso de paciente crónico para el médico que lo está atendiendo
 * (docs/PLAN_CRONICOS.md §6): por qué se considera crónico, cómo va su control,
 * qué exámenes tiene o le faltan y qué tratamiento trae.
 *
 * Avisa y no impide. Solo sabe lo que AgenIA pudo leer, así que nunca dice «no
 * es crónico» ni «no se lo ha hecho»: dice qué encontró, de cuándo es y, si no
 * se ha leído el laboratorio, que no lo sabe.
 *
 * Sin dependencias de Node: la pantalla lo recalcula mientras el médico escribe.
 */
import {
  EXAMENES_CRONICOS,
  EXAMEN_POR_CODIGO,
  LIMITES_CRONICOS,
  examenPorNombre,
  haceMeses,
  leerFechaDelListado,
  seguimientoCronico,
} from '../cronicos';
import type {
  CronicoGuardado,
  EstadoControl,
  EstadoExamen,
  ExamenCronico,
  FechasDeExamen,
  FuenteDato,
  PacienteDelListado,
} from '../cronicos';
import { diaLocal } from '../consulta-citas';
import type { HistoriaClinicaHis } from '../historia-clinica';
import type { AntecedentesDelPaciente } from './antecedentes';
import type { ContenidoAtencion, ExamenAtencion } from './tipos';

/**
 * `programa`: las que siguen la regla del hospital (control cada 3 meses y
 * exámenes cada 6). Las demás se muestran, pero no reclaman nada.
 */
export const ENFERMEDADES_CRONICAS = [
  { clave: 'HIPERTENSION', nombre: 'Hipertensión', cie10: /^I1[0-5]/, programa: true },
  { clave: 'DIABETES', nombre: 'Diabetes', cie10: /^E1[0-4]/, programa: true },
  { clave: 'RENAL', nombre: 'Enfermedad renal crónica', cie10: /^N18/, programa: true },
  { clave: 'LIPIDOS', nombre: 'Colesterol o triglicéridos altos', cie10: /^E78/, programa: false },
  { clave: 'CORAZON', nombre: 'Enfermedad coronaria o falla cardiaca', cie10: /^I(2[0-5]|50)/, programa: false },
  { clave: 'EPOC', nombre: 'EPOC', cie10: /^J44/, programa: false },
  { clave: 'TIROIDES', nombre: 'Hipotiroidismo', cie10: /^E03/, programa: false },
] as const;
export type EnfermedadCronica = (typeof ENFERMEDADES_CRONICAS)[number]['clave'];

const enfermedadDe = (cie10: string | null) =>
  cie10 ? ENFERMEDADES_CRONICAS.find((e) => e.cie10.test(cie10.trim().toUpperCase())) : undefined;

const PLANTILLA_CONTROL = 844;
/** Un tratamiento más corto no es de una enfermedad crónica. */
const DIAS_CRONICO = 28;
/** Se avisa de lo que se acaba dentro de estos días. */
const DIAS_POR_ACABARSE = 30;
/** Lo que terminó hace más de esto ya no se muestra. */
const DIAS_TERMINADO = 90;
const MAX_MEDICAMENTOS = 30;

// ── Lo que arma el servidor ─────────────────────────────────

export interface EnfermedadRegistrada {
  clave: EnfermedadCronica;
  /** En cuántas atenciones la escribió un médico, y la última. */
  veces: number;
  fechaIso: string;
}

export interface MedicamentoProgramado {
  codigo: string;
  nombre: string;
  indicacion: string | null;
  /** `AAAA-MM-DD`. */
  formulado: string;
  /** Hasta cuándo alcanza lo formulado; `null` = la fórmula no dice cuántos días. */
  hasta: string | null;
  duracionDias: number | null;
  /** Fechas de las entregas mensuales. */
  entregas: string[];
}

export interface ResultadoEscrito {
  valor: string;
  /** La fecha del examen tal como la escribió el médico. */
  fechaExamenes: string | null;
  /** Cuándo lo escribió. */
  fechaIso: string;
}

/** Todo lo que AgenIA sabe del paciente, sin interpretar. */
export interface FichaCronica {
  /** `AAAA-MM-DD`, en la hora de la clínica. */
  hoy: string;
  enfermedades: EnfermedadRegistrada[];
  /** Nombres de los listados de EPS en los que está. */
  listados: string[];
  delListado: Pick<
    PacienteDelListado,
    | 'hipertension'
    | 'diabetes'
    | 'enfermedadRenal'
    | 'ultimoControl'
    | 'proximoControl'
    | 'presion'
    | 'filtracion'
    | 'examenes'
  > | null;
  /** Lo que exige su listado; `null` = no está en ninguno. */
  exigidos: ExamenCronico[] | null;
  hospital: CronicoGuardado;
  /** Cuándo se leyó el laboratorio (ISO); `null` = todavía no. */
  laboratorioIso: string | null;
  resultados: Partial<Record<ExamenCronico, ResultadoEscrito>>;
  tratamiento: MedicamentoProgramado[];
  /** Con qué código del catálogo del hospital se ordena cada examen. */
  ordenables: Partial<Record<ExamenCronico, { codigo: string; nombre: string }>>;
}

const mayor = (a: string | null | undefined, b: string | null | undefined): string | null =>
  !a ? (b ?? null) : !b || a >= b ? a : b;

const masDias = (dia: string, dias: number): string =>
  new Date(Date.parse(`${dia}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

/** Une dos lecturas del hospital: de cada fecha, la más nueva. */
export function unirDelHospital(a: CronicoGuardado, b: CronicoGuardado): CronicoGuardado {
  const examenes: CronicoGuardado['examenes'] = {};
  for (const { clave } of EXAMENES_CRONICOS) {
    const [x, y] = [a.examenes[clave], b.examenes[clave]];
    if (!x && !y) continue;
    examenes[clave] = {
      ordenado: mayor(x?.ordenado, y?.ordenado),
      realizado: mayor(x?.realizado, y?.realizado),
      recibido: mayor(x?.recibido, y?.recibido),
    };
  }
  return {
    ultimoControl: mayor(a.ultimoControl, b.ultimoControl),
    examenes,
    laboratorioLeido: a.laboratorioLeido || b.laboratorioLeido,
  };
}

/** Lo que sale de las historias del hospital, de la más reciente a la más vieja. */
export function cronicoDeLasHistorias(
  historias: Iterable<HistoriaClinicaHis>,
  timeZone = 'America/Bogota',
): Pick<FichaCronica, 'enfermedades' | 'hospital' | 'tratamiento'> {
  const dia = (iso: string) => diaLocal(new Date(iso), timeZone);

  const enfermedades = new Map<EnfermedadCronica, EnfermedadRegistrada>();
  const examenes: Partial<Record<ExamenCronico, FechasDeExamen>> = {};
  const medicamentos = new Map<string, MedicamentoProgramado>();
  let ultimoControl: string | null = null;

  for (const { resumen, conIngreso } of historias) {
    const fechaIso = resumen.historia.guardadaIso;
    const fecha = dia(fechaIso);
    if (resumen.historia.plantilla === PLANTILLA_CONTROL) ultimoControl = mayor(ultimoControl, fecha);

    for (const clave of new Set(resumen.diagnosticos.map((d) => enfermedadDe(d.cie10)?.clave))) {
      if (!clave) continue;
      const ya = enfermedades.get(clave);
      if (ya) ya.veces++;
      else enfermedades.set(clave, { clave, veces: 1, fechaIso });
    }

    const deEsta = new Map<string, MedicamentoProgramado>();
    for (const o of resumen.ordenes) {
      const escrita = o.escritaIso ? dia(o.escritaIso) : fecha;
      for (const e of o.examenes) {
        const clave = EXAMEN_POR_CODIGO.get(e.codigo.trim().toUpperCase());
        if (!clave) continue;
        const x = (examenes[clave] ??= { ordenado: null, realizado: null, recibido: null });
        x.ordenado = mayor(x.ordenado, escrita);
      }
      // Lo formulado en urgencias u hospitalización se aplicó allá.
      if (conIngreso) continue;
      for (const m of o.medicamentos) {
        const llave = m.codigo.trim() || m.nombre.trim().toUpperCase();
        if (!llave || medicamentos.has(llave)) continue;
        const entrega = o.desdeIso ? dia(o.desdeIso) : escrita;
        // La duración es la del tratamiento completo y cada orden de la serie es
        // la entrega de un mes: alcanza hasta lo que termine más tarde.
        const hasta = m.duracionDias
          ? mayor(masDias(escrita, m.duracionDias), masDias(entrega, Math.min(30, m.duracionDias)))
          : null;
        const ya = deEsta.get(llave);
        deEsta.set(llave, {
          codigo: m.codigo.trim(),
          nombre: m.nombre.trim(),
          indicacion: ya?.indicacion ?? (m.indicacion?.trim() || m.frecuencia),
          formulado: ya && ya.formulado < escrita ? ya.formulado : escrita,
          hasta: mayor(ya?.hasta, hasta),
          duracionDias: Math.max(ya?.duracionDias ?? 0, m.duracionDias ?? 0) || null,
          entregas: [...new Set([...(ya?.entregas ?? []), entrega])].sort(),
        });
      }
    }
    // De cada medicamento manda la fórmula más reciente.
    for (const [llave, m] of deEsta) medicamentos.set(llave, m);
  }
  return {
    enfermedades: [...enfermedades.values()],
    hospital: { ultimoControl, examenes, laboratorioLeido: false },
    tratamiento: [...medicamentos.values()],
  };
}

/** El último valor que un médico copió de cada examen. */
export function resultadosDeCronicos(
  registrados: AntecedentesDelPaciente['examenes'],
): FichaCronica['resultados'] {
  const r: FichaCronica['resultados'] = {};
  for (const grupo of registrados)
    for (const { examen, valor } of grupo.resultados) {
      const clave = examenPorNombre(examen);
      if (clave && !r[clave]) r[clave] = { valor, fechaExamenes: grupo.fechaExamenes, fechaIso: grupo.fechaIso };
    }
  return r;
}

// ── Lo que se le muestra al médico ──────────────────────────

/**
 * ANOTADO: el laboratorio no lo muestra al día, pero un médico copió el
 * resultado con una fecha de hace menos de 6 meses. No se reclama.
 * SIN_CONFIRMAR: no se ha leído el laboratorio, así que no se sabe.
 */
export type EstadoExamenCronico = EstadoExamen | 'ANOTADO' | 'SIN_CONFIRMAR';

export interface ExamenDelCronico {
  clave: ExamenCronico;
  nombre: string;
  estado: EstadoExamenCronico;
  /** El último hecho del que hay fecha (`AAAA-MM-DD`). */
  fecha: string | null;
  /** Cuándo lo ordenaron por última vez. */
  ordenado: string | null;
  fuente: FuenteDato | null;
  resultado: ResultadoEscrito | null;
  /** Está en las órdenes que el médico escribe hoy. */
  ordenadoHoy: boolean;
  /** Vencido o sin registro, y nadie lo ha ordenado: ni hace poco ni hoy. */
  falta: boolean;
}

export interface MedicamentoDelCronico extends MedicamentoProgramado {
  estado: 'VIGENTE' | 'POR_ACABARSE' | 'TERMINADO' | 'SIN_FECHA';
  proximaEntrega: string | null;
  formuladoHoy: boolean;
}

export interface AlertaCronica {
  /** Hay algo que lo señala como crónico. `false` no quiere decir que no lo sea. */
  esCronico: boolean;
  /** Sigue la regla de 3 y 6 meses. */
  enPrograma: boolean;
  enfermedades: { clave: EnfermedadCronica; nombre: string; veces: number; fechaIso: string | null; dice: ('HISTORIA' | 'LISTADO' | 'HOY')[] }[];
  control: { estado: EstadoControl; fecha: string | null; proximo: string | null };
  laboratorioLeido: boolean;
  examenes: ExamenDelCronico[];
  tratamiento: MedicamentoDelCronico[];
  /** Valores preocupantes del listado de la EPS. */
  valores: string[];
  /** Lo que conviene resolver antes de terminar. */
  pendientes: string[];
}

/** `12/10/26` y `12-10-2026`: solo una fecha entera; «OCT/26» no dice el día. */
function fechaEscrita(texto: string | null): string | null {
  const m = /(?<!\d)(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})(?!\d)/.exec(texto ?? '');
  if (!m) return leerFechaDelListado(texto ?? '');
  return leerFechaDelListado(`${m[1]}/${m[2]}/${m[3].length === 2 ? `20${m[3]}` : m[3]}`);
}

const normal = (s: string) => s.trim().replace(/\s+/g, ' ').toUpperCase();

/** «Colesterol HDL» → «colesterol HDL». */
export const enFrase = (nombre: string) => nombre.charAt(0).toLowerCase() + nombre.slice(1);

const fechaCorta = (dia: string) => dia.split('-').reverse().join('/');

/** `contenido` = lo que el médico lleva escrito; `null` = todavía no empieza. */
export function revisarCronico(f: FichaCronica, contenido: ContenidoAtencion | null): AlertaCronica {
  const { hoy } = f;
  const l = f.delListado;
  const deHoy = new Set((contenido?.diagnosticos ?? []).map((d) => enfermedadDe(d.codigo)?.clave));
  const deLista = new Set<EnfermedadCronica>([
    ...(l?.hipertension ? (['HIPERTENSION'] as const) : []),
    ...(l?.diabetes ? (['DIABETES'] as const) : []),
    ...(l?.enfermedadRenal ? (['RENAL'] as const) : []),
  ]);
  const enfermedades = ENFERMEDADES_CRONICAS.flatMap(({ clave, nombre }) => {
    const h = f.enfermedades.find((e) => e.clave === clave);
    const dice = [
      ...(h ? (['HISTORIA'] as const) : []),
      ...(deLista.has(clave) ? (['LISTADO'] as const) : []),
      ...(deHoy.has(clave) ? (['HOY'] as const) : []),
    ];
    return dice.length === 0 ? [] : [{ clave, nombre, veces: h?.veces ?? 0, fechaIso: h?.fechaIso ?? null, dice }];
  });
  const tiene = (c: EnfermedadCronica) => enfermedades.some((e) => e.clave === c);
  const enPrograma =
    f.listados.length > 0 ||
    f.hospital.ultimoControl !== null ||
    ENFERMEDADES_CRONICAS.some((e) => e.programa && tiene(e.clave));

  // La glicosilada es de diabéticos. En un listado manda lo que marcó el administrador.
  const exigidos =
    f.exigidos ?? EXAMENES_CRONICOS.map((e) => e.clave).filter((c) => c !== 'HBA1C' || tiene('DIABETES'));
  const seguimiento = seguimientoCronico(
    {
      documento: '',
      nombre: '',
      celular: null,
      hipertension: tiene('HIPERTENSION'),
      diabetes: tiene('DIABETES'),
      enfermedadRenal: tiene('RENAL'),
      ultimoControl: l?.ultimoControl ?? null,
      proximoControl: null,
      presion: l?.presion ?? null,
      filtracion: l?.filtracion ?? null,
      examenes: l?.examenes ?? {},
    },
    f.hospital,
    exigidos,
    hoy,
  );

  const pedidosHoy = new Set(
    (contenido?.examenes ?? []).map((e) => (e.codigo && EXAMEN_POR_CODIGO.get(e.codigo.trim().toUpperCase())) || examenPorNombre(e.nombre)),
  );
  const corte = haceMeses(hoy, LIMITES_CRONICOS.mesesExamenes);
  const examenes = !enPrograma
    ? []
    : seguimiento.examenes.map((e): ExamenDelCronico => {
        const resultado = f.resultados[e.clave] ?? null;
        const anotado = fechaEscrita(resultado?.fechaExamenes ?? null);
        const alDia = e.estado === 'AL_DIA' || e.estado === 'RECIBIDO';
        const estado: EstadoExamenCronico = alDia
          ? e.estado
          : anotado && anotado >= corte && anotado <= hoy
            ? 'ANOTADO'
            : !f.hospital.laboratorioLeido
              ? 'SIN_CONFIRMAR'
              : e.estado;
        const ordenadoHoy = pedidosHoy.has(e.clave);
        return {
          clave: e.clave,
          nombre: EXAMENES_CRONICOS.find((x) => x.clave === e.clave)!.nombre,
          estado,
          fecha:
            estado === 'ANOTADO'
              ? anotado
              : estado === 'RECIBIDO'
                ? e.recibido
                : e.realizado,
          fuente: e.fuente,
          ordenado: e.ordenado,
          resultado,
          ordenadoHoy,
          falta: !ordenadoHoy && (estado === 'VENCIDO' || estado === 'SIN_REGISTRO'),
        };
      });

  const recetados = contenido?.medicamentos ?? [];
  const tratamiento = f.tratamiento
    .flatMap((m): MedicamentoDelCronico[] => {
      const cronico = (m.duracionDias ?? 0) >= DIAS_CRONICO;
      const limite = m.hasta ?? m.formulado;
      if (limite < masDias(hoy, m.hasta && !cronico ? 0 : -DIAS_TERMINADO)) return [];
      return [
        {
          ...m,
          estado: !m.hasta
            ? 'SIN_FECHA'
            : m.hasta < hoy
              ? 'TERMINADO'
              : cronico && m.hasta <= masDias(hoy, DIAS_POR_ACABARSE)
                ? 'POR_ACABARSE'
                : 'VIGENTE',
          proximaEntrega: m.entregas.find((e) => e > hoy) ?? null,
          formuladoHoy: recetados.some((r) => (r.codigo && r.codigo === m.codigo) || normal(r.nombre) === normal(m.nombre)),
        },
      ];
    })
    .sort((a, b) => (b.duracionDias ?? 0) - (a.duracionDias ?? 0) || a.nombre.localeCompare(b.nombre, 'es'))
    .slice(0, MAX_MEDICAMENTOS);

  const esCronico = enPrograma || enfermedades.length > 0;
  const faltan = examenes.filter((e) => e.falta);
  const sinFormular = tratamiento.filter((m) => (m.estado === 'TERMINADO' || m.estado === 'POR_ACABARSE') && !m.formuladoHoy);
  return {
    esCronico,
    enPrograma,
    enfermedades,
    control: { estado: seguimiento.control.estado, fecha: seguimiento.control.fecha, proximo: l?.proximoControl ?? null },
    laboratorioLeido: f.hospital.laboratorioLeido,
    examenes,
    tratamiento,
    valores: seguimiento.avisos,
    pendientes: [
      ...(faltan.length > 0 ? [`Exámenes que faltan y no están en las órdenes: ${faltan.map((e) => enFrase(e.nombre)).join(', ')}.`] : []),
      ...(esCronico && sinFormular.length > 0
        ? [
            `Tratamiento que se acabó o está por acabarse y no está en la fórmula: ${sinFormular
              .map((m) => `${m.nombre} (${m.estado === 'TERMINADO' ? 'hasta el' : 'alcanza hasta el'} ${fechaCorta(m.hasta!)})`)
              .join(', ')}.`,
          ]
        : []),
    ],
  };
}

/** Un examen que falta, listo para las órdenes. Sin código, lo busca el médico. */
export function ordenDelExamen(f: FichaCronica, clave: ExamenCronico): ExamenAtencion {
  const c = f.ordenables[clave];
  return {
    codigo: c?.codigo ?? null,
    nombre: c?.nombre ?? EXAMENES_CRONICOS.find((e) => e.clave === clave)!.nombre.toUpperCase(),
    cantidad: '1',
    indicacion: '',
    tipo: 'LABORATORIO',
  };
}

export const TEXTO_ESTADO_EXAMEN: Record<EstadoExamenCronico, string> = {
  AL_DIA: 'Al día',
  RECIBIDO: 'Recibido, sin validar',
  ANOTADO: 'Lo anotó el médico',
  ORDENADO: 'Ordenado, sin resultado',
  VENCIDO: 'Vencido',
  SIN_REGISTRO: 'Sin registro',
  SIN_CONFIRMAR: 'Sin confirmar',
};

/** El mismo aviso en texto, para el asistente de IA. Sin datos que identifiquen al paciente. */
export function cronicoEnTexto(a: AlertaCronica): string {
  if (!a.esCronico) return 'Enfermedades crónicas: nada escrito en lo revisado (no quiere decir que no tenga).';
  return [
    `Paciente crónico: ${a.enfermedades.map((e) => e.nombre).join(', ') || 'está en control de crónicos'}.`,
    ...(a.enPrograma ? [`Último control de crónicos: ${a.control.fecha ?? 'sin registro'}. El hospital pide uno cada 3 meses.`] : []),
    ...(a.examenes.length > 0
      ? [
          'Exámenes de control (el hospital los pide cada 6 meses):',
          ...a.examenes.map(
            (e) =>
              `- ${e.nombre}: ${TEXTO_ESTADO_EXAMEN[e.estado].toLowerCase()}${e.fecha ? ` (${e.fecha})` : ''}${e.resultado ? `; último valor escrito ${e.resultado.valor}` : ''}${e.ordenado && e.estado !== 'AL_DIA' ? `; ordenado ${e.ordenado}` : ''}${e.ordenadoHoy ? '; ordenado hoy' : ''}`,
          ),
        ]
      : []),
    ...(a.tratamiento.length > 0
      ? [
          'Tratamiento formulado antes:',
          ...a.tratamiento.map(
            (m) =>
              `- ${m.nombre}${m.indicacion ? `: ${m.indicacion}` : ''} (${m.hasta ? `hasta ${m.hasta}` : `formulado ${m.formulado}`}${m.formuladoHoy ? '; formulado hoy' : ''})`,
          ),
        ]
      : []),
  ].join('\n');
}
