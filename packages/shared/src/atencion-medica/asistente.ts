/**
 * El asistente de IA de la atención (docs/PLAN_ATENCION_MEDICA.md §7.4): pasar
 * lo dictado a los campos de la plantilla y darle al médico un análisis para
 * apoyarse.
 *
 * Aquí está lo que no depende del proveedor de IA: qué campos se le ofrecen, qué
 * se le acepta y cómo entra al formulario. La IA PROPONE: lo que no cabe en la
 * plantilla se descarta, nunca pisa lo que el médico ya escribió, y lo que llenó
 * queda marcado (`porRevisar`) hasta que el médico lo mire.
 *
 * Sin dependencias de Node: el panel también lo importa.
 */
import {
  ORIGENES_INCAPACIDAD,
  TIPOS_INCAPACIDAD,
  UNIDADES_FRECUENCIA,
  VIAS_ADMINISTRACION,
  type OpcionCnt,
} from './listas-cnt';
import {
  LIMITES_ATENCION,
  campoAplica,
  edadEnAnios,
  cantidadCalculada,
  esAutomatico,
  esFechaReal,
  listaRips,
  nombreDelCampo,
  normalizarBusqueda,
  puedeNoTomarse,
  valoresCompletos,
} from './motor';
import type { AntecedentesDelPaciente } from './antecedentes';
import { cronicoEnTexto } from './paciente-cronico';
import type { AlertaCronica } from './paciente-cronico';
import type {
  CampoPlantilla,
  ContenidoAtencion,
  DiagnosticoAtencion,
  ExamenAtencion,
  IncapacidadAtencion,
  InterconsultaAtencion,
  MedicamentoAtencion,
  PlantillaAtencion,
  RemisionAtencion,
} from './tipos';

export const LIMITES_ASISTENTE = {
  /** Caracteres de un mensaje del médico o de un dictado. */
  texto: 12_000,
  /** Mensajes de la conversación que se le mandan a la IA. */
  mensajes: 12,
  /** Bytes de un audio: en base64 tiene que caber en el 1 MB que recibe la API. */
  audioBytes: 650_000,
  /** Lo que dura una grabación. Se pueden hacer varias seguidas. */
  audioSegundos: 180,
} as const;

/** Nace apagado: lo dictado y lo escrito salen hacia el proveedor de IA de la clínica. */
export function asistenteIaEncendido(valor: unknown): boolean {
  return typeof valor === 'object' && valor !== null && (valor as Record<string, unknown>).asistenteIa === true;
}

// ── Lo que se le ofrece a la IA ─────────────────────────────

const PLANIFICA_SI = 92;
const CON_SECCION = new Set([4, 5, 9, 99]);
/** «Otros», «Otros hallazgos», «Comentarios»: hay varios en la misma plantilla. */
const SIN_SECCION_NO_DICE_CUAL = /^(otros|comentarios)\b/i;

/** Los campos que un dictado puede llenar. «Cuál método» se ofrece aunque todavía no se sepa si planifica. */
function camposDictables(plantilla: PlantillaAtencion, contenido: ContenidoAtencion, hoy: string): CampoPlantilla[] {
  const valores = { ...contenido.valores };
  for (const c of plantilla.campos) if (c.concepto === PLANIFICA_SI) valores[c.indice] = '1';
  const supuesto = { ...contenido, valores };
  return plantilla.campos.filter(
    (c) => c.tipo !== 6 && c.tipo !== 98 && !esAutomatico(plantilla, c) && campoAplica(plantilla, c, supuesto, hoy),
  );
}

const nombreCompleto = (c: CampoPlantilla): string =>
  [c.grupo.trim(), c.tipo === 4 ? c.campo.trim() : nombreDelCampo(c)].filter((x, i, t) => x && t.indexOf(x) === i).join(' › ');

const renglonesDeLista = (lista: readonly OpcionCnt[]) => lista.map((o) => `${o.codigo}=${o.texto}`).join('; ');

function comoSeLlena(c: CampoPlantilla): string {
  switch (c.tipo) {
    case 0:
      return `número${c.largo ? `, hasta ${c.largo} caracteres` : ''}`;
    case 2:
      return 'fecha AAAA-MM-DD';
    case 4:
      return `opción: "1" si es esta (solo una del grupo ${c.seccion})`;
    case 5:
      return 'casilla: "1" si el médico lo afirma';
    case 9:
      return `una de: ${(c.opciones ?? []).join(' | ')}`;
    case 99:
      return `código de la lista: ${renglonesDeLista(listaRips(c))}`;
    default:
      return c.tipo === 1 ? `texto corto, hasta ${c.largo ?? 255} caracteres` : 'texto';
  }
}

/** Los campos de la plantilla, uno por renglón: «índice · sección › campo · cómo se llena». */
export function camposParaIa(plantilla: PlantillaAtencion, contenido: ContenidoAtencion, hoy: string): string {
  return camposDictables(plantilla, contenido, hoy)
    .map((c) => `${c.indice} · ${nombreCompleto(c)} · ${comoSeLlena(c)}`)
    .join('\n');
}

export const listasDeOrdenesParaIa = (): string =>
  [
    `via: ${renglonesDeLista(VIAS_ADMINISTRACION)}`,
    `cadaUnidad: ${renglonesDeLista(UNIDADES_FRECUENCIA)}`,
    `incapacidad.tipo: ${renglonesDeLista(TIPOS_INCAPACIDAD)}`,
    `incapacidad.origen: ${renglonesDeLista(ORIGENES_INCAPACIDAD)}`,
  ].join('\n');

/** La consulta como la leería un colega: solo lo escrito, sin los datos de identificación. */
export function atencionEnTexto(plantilla: PlantillaAtencion, contenido: ContenidoAtencion, hoy: string): string {
  const { sexo, fechaNacimiento } = contenido.paciente;
  const edad = edadEnAnios(fechaNacimiento, hoy);
  const v = valoresCompletos(plantilla, contenido, hoy);
  const renglones = [
    `Consulta: ${plantilla.nombre}.`,
    `Sexo: ${sexo === 'F' ? 'femenino' : sexo === 'M' ? 'masculino' : 'sin dato'}. Edad: ${edad === null ? 'sin dato' : `${edad} años`}.`,
  ];
  for (const c of plantilla.campos) {
    const valor = v[c.indice];
    if (!valor || c.tipo === 6 || c.tipo === 98) continue;
    if (c.tipo === 4 || c.tipo === 5) renglones.push(`- ${nombreCompleto(c)}`);
    else renglones.push(`- ${nombreCompleto(c)}: ${listaRips(c).find((o) => o.codigo === valor)?.texto ?? valor}`);
  }
  const lista = (titulo: string, textos: string[]) => {
    const llenos = textos.map((t) => t.trim()).filter(Boolean);
    if (llenos.length > 0) renglones.push(`${titulo}: ${llenos.join('; ')}.`);
  };
  lista('Diagnósticos escritos', contenido.diagnosticos.map((d) => d.nombre));
  lista('Medicamentos formulados', contenido.medicamentos.map((m) => `${m.nombre} ${m.indicacion}`));
  lista('Exámenes ordenados', contenido.examenes.map((e) => e.nombre));
  lista('Remisiones', contenido.remisiones.map((r) => `${r.nombre} ${r.motivo}`));
  lista('Interconsultas', contenido.interconsultas.map((x) => x.nombre));
  lista('Indicaciones', [contenido.indicaciones]);
  return renglones.join('\n');
}

/** Lo que ya está en la historia del hospital. Dice qué se encontró, nunca «no tiene». */
export function antecedentesEnTexto(a: AntecedentesDelPaciente | null, cronico: AlertaCronica | null = null): string {
  if (!a) return 'Historia del hospital: no disponible.';
  const alergias = a.alergias.map((x) => `- ${x.fechaIso.slice(0, 10)}: ${x.texto}`);
  const examenes = a.examenes
    .slice(0, 5)
    .map((x) => `- ${x.fechaExamenes ?? x.fechaIso.slice(0, 10)}: ${x.resultados.map((r) => `${r.examen} ${r.valor}`).join('; ')}`);
  return [
    'Alergias escritas en la historia del hospital:',
    ...(alergias.length > 0 ? alergias : ['- nada escrito en lo revisado']),
    'Exámenes escritos en la historia del hospital:',
    ...(examenes.length > 0 ? examenes : ['- nada escrito en lo revisado']),
    ...(cronico ? [cronicoEnTexto(cronico)] : []),
  ].join('\n');
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/**
 * Quita del texto el nombre, el documento y el teléfono del paciente antes de
 * mandarlo a la IA. Cubre a ESTE paciente: el nombre de otra persona no lo conoce.
 */
export function quitarIdentificacion(
  texto: string,
  paciente: { nombre: string; documento: string; telefono?: string | null },
): string {
  let r = texto;
  for (const numero of [paciente.documento, paciente.telefono ?? '', (paciente.telefono ?? '').replace(/^\+?57/, '')]) {
    const digitos = numero.replace(/\D/g, '');
    // «1.053.812» y «1 053 812» son el mismo número.
    if (digitos.length >= 5) r = r.replace(new RegExp(`(?<!\\d)${[...digitos].join('[ .,-]?')}(?!\\d)`, 'g'), '[dato]');
  }
  const nombres = new Set(
    normalizarBusqueda(paciente.nombre)
      .split(/[^\p{L}]+/u)
      .filter((p) => p.length >= 3 && !['del', 'las', 'los'].includes(p)),
  );
  // Palabra por palabra, para que las tildes no lo escondan.
  return r.replace(/\p{L}+/gu, (p) => (nombres.has(sinTildes(p).toLowerCase()) ? '[paciente]' : p)).replace(/\[paciente\](\s+\[paciente\])+/g, '[paciente]');
}

// ── Lo que se le acepta a la IA ─────────────────────────────

/** Lo que salió de un dictado, ya revisado contra la plantilla. */
export interface PropuestaIa {
  valores: Record<string, string>;
  noTomados: number[];
  diagnosticos: DiagnosticoAtencion[];
  medicamentos: MedicamentoAtencion[];
  examenes: ExamenAtencion[];
  remisiones: RemisionAtencion[];
  interconsultas: InterconsultaAtencion[];
  incapacidad: IncapacidadAtencion | null;
  indicaciones: string;
}

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const objetos = (x: unknown): Record<string, unknown>[] =>
  Array.isArray(x) ? x.filter(esObjeto).slice(0, LIMITES_ATENCION.renglones) : [];

const REEMPLAZOS: Record<string, string> = { '≥': '>=', '≤': '<=', '→': '->', '≈': '~', '−': '-', '₂': '2', 'μ': 'µ' };
/** Texto que el hospital puede guardar (Windows-1252). */
function aTexto(x: unknown): string {
  if (typeof x !== 'string' && typeof x !== 'number') return '';
  return String(x)
    .replace(/[≥≤→≈−₂μ]/g, (s) => REEMPLAZOS[s])
    .replace(/[^\u0009\u000A\u0020-\u007E\u00A1-\u00FF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim()
    .slice(0, LIMITES_ATENCION.textoLargo);
}
const aEntero = (x: unknown): string => (/^\d{1,4}$/.test(aTexto(x)) ? aTexto(x) : '');

const deLista = (lista: readonly OpcionCnt[], x: unknown): string => {
  const t = normalizarBusqueda(aTexto(x));
  if (!t) return '';
  return lista.find((o) => o.codigo.toLowerCase() === t || normalizarBusqueda(o.texto) === t)?.codigo ?? '';
};

const TALLA = 1766;

/** El valor como lo guarda el formulario, o `null` si no sirve para ese campo. */
function valorValido(c: CampoPlantilla, crudo: unknown, hoy: string): string | null {
  const t = aTexto(crudo);
  if (!t) return null;
  switch (c.tipo) {
    case 0: {
      const s = t.replace(',', '.');
      if (!/^\d+(\.\d+)?$/.test(s)) return null;
      // «165» es la talla en centímetros, y CNT la guarda en metros.
      if (c.concepto === TALLA && Number(s) >= 30 && Number(s) <= 250) return (Number(s) / 100).toFixed(2);
      if (Number(s) === 0 && puedeNoTomarse(c)) return null;
      return s;
    }
    case 2:
      return esFechaReal(t) && t <= hoy ? t : null;
    case 4:
    case 5:
      return t === '1' || t.toLowerCase() === 'true' ? '1' : null;
    case 9:
      return c.opciones?.find((o) => normalizarBusqueda(o) === normalizarBusqueda(t)) ?? null;
    case 99:
      return deLista(listaRips(c), t) || null;
    default:
      return t;
  }
}

/** Lee la respuesta de la IA. Lo que no cabe en la plantilla se descarta: nada de lo que diga entra sin pasar por aquí. */
export function leerPropuesta(plantilla: PlantillaAtencion, contenido: ContenidoAtencion, crudo: unknown, hoy: string): PropuestaIa {
  const x = esObjeto(crudo) ? crudo : {};
  const valores: Record<string, string> = {};
  const crudos = esObjeto(x.valores) ? x.valores : {};
  const seccionesElegidas = new Set<number>();
  const campos = camposDictables(plantilla, contenido, hoy);
  for (const c of campos) {
    const v = valorValido(c, crudos[c.indice], hoy);
    if (v === null) continue;
    // De un grupo se elige una: si la IA marcó dos, no se sabe cuál es.
    if (c.tipo === 4) {
      if (seccionesElegidas.has(c.seccion)) {
        for (const o of campos) if (o.tipo === 4 && o.seccion === c.seccion) delete valores[o.indice];
        continue;
      }
      seccionesElegidas.add(c.seccion);
    }
    valores[c.indice] = v;
  }
  // «Cuál método» solo si quedó dicho que planifica.
  const conPropuesta = { ...contenido, valores: { ...contenido.valores, ...valores } };
  for (const c of campos) if (valores[c.indice] && !campoAplica(plantilla, c, conPropuesta, hoy)) delete valores[c.indice];

  const noTomados = (Array.isArray(x.noTomados) ? x.noTomados : [])
    .map(Number)
    .filter((i, n, t) => t.indexOf(i) === n && !valores[i] && campos.some((c) => c.indice === i && puedeNoTomarse(c)));

  const inc = esObjeto(x.incapacidad) ? x.incapacidad : null;
  return {
    valores,
    noTomados,
    diagnosticos: objetos(x.diagnosticos)
      .map((d) => ({ codigo: aTexto(d.codigo).slice(0, 20) || null, nombre: aTexto(d.nombre) }))
      .filter((d) => d.nombre)
      .slice(0, 1 + LIMITES_ATENCION.diagnosticosRelacionados),
    medicamentos: objetos(x.medicamentos)
      .map((m) => ({
        codigo: null,
        nombre: aTexto(m.nombre),
        indicacion: aTexto(m.indicacion),
        via: deLista(VIAS_ADMINISTRACION, m.via),
        cadaCuanto: aEntero(m.cadaCuanto),
        cadaUnidad: deLista(UNIDADES_FRECUENCIA, m.cadaUnidad),
        duracionDias: aEntero(m.duracionDias),
        cantidad: aEntero(m.cantidad),
        farmacia: 'AI' as const,
        entregas: aEntero(m.entregas) || '1',
      }))
      // La cuenta la hace AgenIA, no la IA; queda por revisar con lo demás.
      .map((m) => ({ ...m, cantidad: m.cantidad || cantidadCalculada(m) || '' }))
      .filter((m) => m.nombre),
    examenes: objetos(x.examenes)
      .map((e): ExamenAtencion => ({
        codigo: null,
        nombre: aTexto(e.nombre),
        cantidad: aEntero(e.cantidad) || '1',
        indicacion: aTexto(e.indicacion),
        tipo: e.tipo === 'PROCEDIMIENTO' || e.tipo === 'CONSULTA' ? e.tipo : 'LABORATORIO',
      }))
      .filter((e) => e.nombre),
    remisiones: objetos(x.remisiones)
      .map((r) => ({
        codigo: null,
        nombre: aTexto(r.nombre),
        prioridad: ['Urgente', 'Prioritaria', 'No prioritaria'].find((p) => p === aTexto(r.prioridad)) ?? '',
        motivo: aTexto(r.motivo),
        casoClinico: aTexto(r.casoClinico),
      }))
      .filter((r) => r.nombre),
    interconsultas: objetos(x.interconsultas)
      .map((i) => ({ codigo: null, nombre: aTexto(i.nombre), observaciones: aTexto(i.observaciones) }))
      .filter((i) => i.nombre),
    incapacidad:
      inc && aEntero(inc.dias)
        ? {
            dias: aEntero(inc.dias),
            inicio: esFechaReal(inc.inicio) ? inc.inicio : hoy,
            tipo: deLista(TIPOS_INCAPACIDAD, inc.tipo),
            origen: deLista(ORIGENES_INCAPACIDAD, inc.origen),
            prorroga: inc.prorroga === true,
            descripcion: aTexto(inc.descripcion),
          }
        : null,
    indicaciones: aTexto(x.indicaciones),
  };
}

// ── Cómo entra al formulario ────────────────────────────────

/** Algo que el médico ya había escrito y el dictado dice distinto. Decide él. */
export interface DiferenciaIa {
  /** «campo-<índice>» o «indicaciones». */
  donde: string;
  nombre: string;
  actual: string;
  propuesto: string;
  /** Es texto: también se puede agregar al final. */
  esTexto: boolean;
}

export interface ResultadoDictado {
  contenido: ContenidoAtencion;
  /** Lo que se llenó, con las llaves de `porRevisar`. */
  llenados: string[];
  diferencias: DiferenciaIa[];
}

const LISTAS = ['medicamentos', 'examenes', 'remisiones', 'interconsultas'] as const;
const mismo = (a: string, b: string) => normalizarBusqueda(a) === normalizarBusqueda(b);

/** Llena lo vacío. Lo que ya estaba escrito no se toca: sale en `diferencias`. */
export function aplicarPropuesta(plantilla: PlantillaAtencion, contenido: ContenidoAtencion, p: PropuestaIa): ResultadoDictado {
  const llenados: string[] = [];
  const diferencias: DiferenciaIa[] = [];
  const valores = { ...contenido.valores };
  const noTomados = [...contenido.noTomados];

  for (const c of plantilla.campos) {
    const nuevo = p.valores[c.indice];
    if (nuevo === undefined) continue;
    const donde = `campo-${c.indice}`;
    if (c.tipo === 4) {
      const elegida = plantilla.campos.find((o) => o.tipo === 4 && o.seccion === c.seccion && contenido.valores[o.indice] === '1');
      if (elegida === c) continue;
      if (elegida) {
        diferencias.push({ donde, nombre: c.grupo.trim(), actual: elegida.campo.trim(), propuesto: c.campo.trim(), esTexto: false });
        continue;
      }
    } else if (noTomados.includes(c.indice)) {
      diferencias.push({ donde, nombre: nombreCompleto(c), actual: 'No se tomó', propuesto: nuevo, esTexto: false });
      continue;
    } else if (valores[c.indice]?.trim()) {
      if (!mismo(valores[c.indice], nuevo))
        diferencias.push({ donde, nombre: nombreCompleto(c), actual: valores[c.indice], propuesto: nuevo, esTexto: c.tipo === 1 || c.tipo === 3 });
      continue;
    }
    valores[c.indice] = nuevo;
    llenados.push(donde);
  }
  for (const i of p.noTomados)
    if (!valores[i] && !noTomados.includes(i)) {
      noTomados.push(i);
      llenados.push(`campo-${i}`);
    }

  const r: ContenidoAtencion = { ...contenido, valores, noTomados };
  const escritos = contenido.diagnosticos.filter((d) => d.nombre.trim());
  const igualDx = (a: DiagnosticoAtencion, b: DiagnosticoAtencion) => (!!a.codigo && a.codigo === b.codigo) || mismo(a.nombre, b.nombre);
  const dx = p.diagnosticos.reduce(
    (t, d) => (t.length > LIMITES_ATENCION.diagnosticosRelacionados || t.some((e) => igualDx(e, d)) ? t : [...t, d]),
    escritos,
  );
  if (dx.length > escritos.length) {
    r.diagnosticos = dx;
    llenados.push('diagnosticos');
  }
  for (const lista of LISTAS) {
    const actuales = contenido[lista] as { nombre: string }[];
    const nuevos = (p[lista] as { nombre: string }[]).filter((n) => !actuales.some((a) => mismo(a.nombre, n.nombre)));
    if (nuevos.length === 0) continue;
    Object.assign(r, { [lista]: [...actuales, ...nuevos].slice(0, LIMITES_ATENCION.renglones) });
    llenados.push(lista);
  }
  if (p.incapacidad && !contenido.incapacidad) {
    r.incapacidad = p.incapacidad;
    llenados.push('incapacidad');
  }
  if (p.indicaciones) {
    if (!contenido.indicaciones.trim()) {
      r.indicaciones = p.indicaciones;
      llenados.push('indicaciones');
    } else if (!mismo(contenido.indicaciones, p.indicaciones))
      diferencias.push({
        donde: 'indicaciones',
        nombre: 'Indicaciones para el paciente',
        actual: contenido.indicaciones,
        propuesto: p.indicaciones,
        esTexto: true,
      });
  }
  if (llenados.length > 0) r.porRevisar = [...new Set([...(contenido.porRevisar ?? []), ...llenados])];
  return { contenido: r, llenados, diferencias };
}

/** El médico acepta lo que dijo el dictado en un campo que ya tenía algo. */
export function resolverDiferencia(
  plantilla: PlantillaAtencion,
  contenido: ContenidoAtencion,
  d: DiferenciaIa,
  como: 'reemplazar' | 'agregar',
): ContenidoAtencion {
  const unir = (actual: string) => (como === 'agregar' && d.esTexto && actual.trim() ? `${actual.trim()}\n${d.propuesto}` : d.propuesto);
  if (d.donde === 'indicaciones') return { ...contenido, indicaciones: unir(contenido.indicaciones) };
  const campo = plantilla.campos.find((c) => `campo-${c.indice}` === d.donde);
  if (!campo) return contenido;
  const valores = { ...contenido.valores };
  if (campo.tipo === 4) {
    for (const o of plantilla.campos) if (o.tipo === 4 && o.seccion === campo.seccion) delete valores[o.indice];
    valores[campo.indice] = '1';
  } else valores[campo.indice] = unir(valores[campo.indice] ?? '');
  return { ...contenido, valores, noTomados: contenido.noTomados.filter((i) => i !== campo.indice) };
}

/** Cómo se llama en pantalla una llave de `porRevisar`. */
export function nombreDeLoLlenado(plantilla: PlantillaAtencion, donde: string): string {
  const campo = plantilla.campos.find((c) => `campo-${c.indice}` === donde);
  if (campo) {
    const nombre = nombreDelCampo(campo);
    return CON_SECCION.has(campo.tipo) || campo.tipo === 1 || SIN_SECCION_NO_DICE_CUAL.test(nombre.trim()) ? nombreCompleto(campo) : nombre;
  }
  const NOMBRES: Record<string, string> = {
    diagnosticos: 'Diagnósticos',
    medicamentos: 'Medicamentos',
    examenes: 'Exámenes',
    remisiones: 'Remisiones',
    interconsultas: 'Interconsultas',
    incapacidad: 'Incapacidad',
    indicaciones: 'Indicaciones',
  };
  return NOMBRES[donde] ?? donde;
}

// ── El análisis ─────────────────────────────────────────────

export const PROBABILIDADES = ['ALTA', 'MEDIA', 'BAJA'] as const;

export interface DiagnosticoPosible extends DiagnosticoAtencion {
  probabilidad: (typeof PROBABILIDADES)[number];
  aFavor: string;
  enContra: string;
}

export interface AnalisisIa {
  /** Lo que responde, en prosa corta. */
  respuesta: string;
  posibles: DiagnosticoPosible[];
  alarmas: string[];
  /** Preguntas, hallazgos o exámenes que ayudarían a decidir. */
  faltan: string[];
  conducta: string[];
}

export interface MensajeAsistente {
  rol: 'medico' | 'asistente';
  texto: string;
}

/** `null` = la respuesta no se entendió. */
export function leerAnalisis(crudo: unknown): AnalisisIa | null {
  if (!esObjeto(crudo)) return null;
  const textos = (x: unknown) => (Array.isArray(x) ? x.map(aTexto).filter(Boolean).slice(0, 8) : []);
  const r: AnalisisIa = {
    respuesta: aTexto(crudo.respuesta),
    posibles: objetos(crudo.posibles)
      .map((d) => ({
        codigo: aTexto(d.codigo).slice(0, 20) || null,
        nombre: aTexto(d.nombre),
        // Sin probabilidad clara no se le inventa una alta.
        probabilidad: PROBABILIDADES.find((p) => p === aTexto(d.probabilidad).toUpperCase()) ?? ('BAJA' as const),
        aFavor: aTexto(d.aFavor),
        enContra: aTexto(d.enContra),
      }))
      .filter((d) => d.nombre)
      .slice(0, 6),
    alarmas: textos(crudo.alarmas),
    faltan: textos(crudo.faltan),
    conducta: textos(crudo.conducta),
  };
  return r.respuesta || r.posibles.length + r.alarmas.length + r.faltan.length + r.conducta.length > 0 ? r : null;
}

/** El análisis en un solo texto: es lo que se le recuerda a la IA en el turno siguiente. */
export function analisisEnTexto(a: AnalisisIa): string {
  const parte = (titulo: string, x: string[]) => (x.length > 0 ? `${titulo}: ${x.join('; ')}.` : '');
  return [
    a.respuesta,
    parte('Diagnósticos posibles', a.posibles.map((d) => `${d.nombre} (${d.probabilidad.toLowerCase()})`)),
    parte('Señales de alarma', a.alarmas),
    parte('Falta', a.faltan),
    parte('Conducta', a.conducta),
  ]
    .filter(Boolean)
    .join('\n');
}

const VACIAS = new Set(['para', 'sin', 'con', 'otra', 'otro', 'otras', 'otros', 'especificada', 'especificado', 'aguda', 'agudo', 'cronica', 'cronico', 'enfermedad', 'sindrome', 'trastorno', 'dolor']);

/**
 * ¿El nombre del catálogo habla de lo mismo? Un código que la IA recordó mal
 * traería otra enfermedad: sin una palabra propia en común, no se usa.
 */
export function mismoDiagnostico(dicho: string, delCatalogo: string): boolean {
  const palabras = (s: string) => normalizarBusqueda(s).split(/[^\p{L}]+/u).filter((p) => p.length >= 4 && !VACIAS.has(p));
  const otras = palabras(delCatalogo);
  return palabras(dicho).some((p) => otras.some((o) => o === p || (p.length >= 7 && o.length >= 7 && o.slice(0, 7) === p.slice(0, 7))));
}
