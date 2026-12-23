/**
 * Reglas del formulario de la atención: qué campos aplican, qué se calcula solo
 * y qué falta para terminar. Las usan la pantalla (mientras se escribe) y la API
 * (al terminar): la misma regla en los dos lados.
 *
 * Salen de lo que CNT tiene en su base (MAPEO_HIS.md §2.10). Donde CNT acepta
 * algo peligroso —un peso en 0, una talla en centímetros— aquí se frena.
 *
 * Sin dependencias de Node: el panel también lo importa.
 */
import {
  CAUSAS_EXTERNAS,
  FINALIDADES,
  GRUPOS_SERVICIO,
  MODALIDADES,
  TIPOS_DIAGNOSTICO,
  type OpcionCnt,
} from './listas-cnt';
import { PLANTILLAS_CNT, VERSION_PLANTILLAS_CNT } from './plantillas-cnt';
import type {
  CampoPlantilla,
  ContenidoAtencion,
  MedicamentoAtencion,
  PacienteAtencion,
  PlantillaAtencion,
  ProblemaAtencion,
  RevisionAtencion,
} from './tipos';

export const LIMITES_ATENCION = {
  diagnosticosRelacionados: 3,
  renglones: 50,
  textoLargo: 20_000,
  /** El contenido completo, en JSON. La API recibe hasta 1 MB. */
  caracteres: 400_000,
} as const;

/** Conceptos de CNT que el formulario trata de forma especial. */
const C = {
  peso: 68,
  talla: 1766,
  tension: 74,
  edad: 183,
  planificaSi: 92,
  metodo: 706,
  dxPrincipal: 12,
} as const;

/** Medidas que pueden no haberse tomado. CNT las deja en 0; AgenIA lo pregunta. */
const MEDIDAS = new Set([68, 1766, 70, 72, 75, 496, 497, 137, 802]);

const LISTAS_RIPS: Record<number, readonly OpcionCnt[]> = {
  5: CAUSAS_EXTERNAS,
  6: FINALIDADES,
  7: TIPOS_DIAGNOSTICO,
  3915: MODALIDADES,
  3916: GRUPOS_SERVICIO,
};

type Entrada = (concepto: number) => number | null;

/** `FORMCONC_HIST` de CNT para la 870 y la 844, con los decimales que caben en su largo. */
const FORMULAS: Record<number, { decimales: number; usa: number[]; calcular: (v: Entrada) => number | null }> = {
  // IMC = peso ÷ talla²
  71: { decimales: 2, usa: [68, 1766], calcular: (v) => dividir(v(68), cuadrado(v(1766))) },
  // Cintura ÷ cadera
  136: { decimales: 2, usa: [496, 497], calcular: (v) => dividir(v(496), v(497)) },
  // Depuración de creatinina (Cockcroft-Gault): (140 − edad) × peso ÷ (72 × creatinina)
  1764: { decimales: 1, usa: [68, 802], calcular: (v) => depuracion(v, 1) },
  1765: { decimales: 1, usa: [68, 802], calcular: (v) => depuracion(v, 0.85) },
};
const cuadrado = (x: number | null) => (x === null ? null : x * x);
const dividir = (a: number | null, b: number | null) => (a === null || b === null || a <= 0 || b <= 0 ? null : a / b);
function depuracion(v: Entrada, factor: number): number | null {
  const [edad, peso, creatinina] = [v(C.edad), v(C.peso), v(802)];
  if (edad === null || peso === null || creatinina === null || peso <= 0 || creatinina <= 0) return null;
  return ((140 - edad) * peso * factor) / (72 * creatinina);
}

export function plantillaAtencion(codigo: number): PlantillaAtencion | null {
  return PLANTILLAS_CNT.find((p) => p.codigo === codigo) ?? null;
}

export function contenidoNuevo(paciente: PacienteAtencion): ContenidoAtencion {
  return {
    version: 1,
    versionPlantilla: VERSION_PLANTILLAS_CNT,
    paciente,
    valores: {},
    noTomados: [],
    diagnosticos: [],
    medicamentos: [],
    examenes: [],
    remisiones: [],
    interconsultas: [],
    incapacidad: null,
    indicaciones: '',
  };
}

/** ¿Es un día de calendario que existe? */
export function esFechaReal(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Años cumplidos el día de la atención. */
export function edadEnAnios(fechaNacimiento: string | null, hoy: string): number | null {
  if (!esFechaReal(fechaNacimiento) || !esFechaReal(hoy) || fechaNacimiento > hoy) return null;
  const anios = Number(hoy.slice(0, 4)) - Number(fechaNacimiento.slice(0, 4));
  return hoy.slice(5) < fechaNacimiento.slice(5) ? anios - 1 : anios;
}

/** «EA:» → «EA». En la 844 hay campos que CNT llama «-»: su nombre es el de la sección. */
export function nombreDelCampo(campo: CampoPlantilla): string {
  const nombre = campo.campo.replace(/[:\s]+$/, '').trim();
  return /[\p{L}\d]/u.test(nombre) ? nombre : campo.grupo.trim();
}

export const listaRips = (campo: CampoPlantilla): readonly OpcionCnt[] =>
  campo.tipo === 99 ? (LISTAS_RIPS[campo.concepto] ?? []) : [];

export const puedeNoTomarse = (campo: CampoPlantilla): boolean => campo.tipo === 0 && MEDIDAS.has(campo.concepto);

/** El primer campo con el mismo concepto. En la 844 el peso sale dos veces y es el mismo dato. */
function original(plantilla: PlantillaAtencion, campo: CampoPlantilla): CampoPlantilla {
  if (campo.concepto !== C.peso) return campo;
  return plantilla.campos.find((c) => c.concepto === campo.concepto) ?? campo;
}

/** Lo llena AgenIA: fórmulas, constantes, la edad y el peso repetido. */
export function esAutomatico(plantilla: PlantillaAtencion, campo: CampoPlantilla): boolean {
  return (
    !!campo.calculado ||
    campo.concepto === C.edad ||
    (campo.tipo === 0 && campo.porDefecto !== undefined) ||
    original(plantilla, campo) !== campo
  );
}

/** ¿Aplica por sexo y edad, y por lo que ya se respondió? Sin el dato del paciente, aplica. */
export function campoAplica(
  plantilla: PlantillaAtencion,
  campo: CampoPlantilla,
  contenido: ContenidoAtencion,
  hoy: string,
): boolean {
  const { sexo, fechaNacimiento } = contenido.paciente;
  // CNT solo le puso el sexo a una de las opciones del grupo («Regular» / «Irregular»).
  const pideSexo =
    campo.sexo ??
    (campo.tipo === 4 ? plantilla.campos.find((c) => c.seccion === campo.seccion && c.tipo === 4 && c.sexo)?.sexo : undefined);
  if (pideSexo && sexo && pideSexo !== sexo) return false;
  const edad = edadEnAnios(fechaNacimiento, hoy);
  if (edad !== null && (edad < (campo.edadMin ?? 0) || edad > (campo.edadMax ?? Infinity))) return false;
  // `REDEP_CONCEPTO`: «Cuál método» solo si planifica.
  if (campo.concepto === C.metodo) {
    const si = plantilla.campos.find((c) => c.seccion === campo.seccion && c.concepto === C.planificaSi);
    if (si && contenido.valores[si.indice] !== '1') return false;
  }
  return true;
}

const numero = (s: string | undefined): number | null => (s && /^\d+(\.\d+)?$/.test(s) ? Number(s) : null);

/**
 * Los valores con lo automático puesto y sin lo que no aplica. Es lo que se
 * revisa y lo que algún día se escribiría en CNT.
 */
export function valoresCompletos(
  plantilla: PlantillaAtencion,
  contenido: ContenidoAtencion,
  hoy: string,
): Record<string, string> {
  const v: Record<string, string> = {};
  const noTomado = new Set(contenido.noTomados);
  const aplican = plantilla.campos.filter((c) => campoAplica(plantilla, c, contenido, hoy));
  for (const c of aplican) {
    if (esAutomatico(plantilla, c)) continue;
    const valor = contenido.valores[c.indice]?.trim();
    if (valor && !noTomado.has(c.indice)) v[c.indice] = valor;
  }
  for (const c of aplican) {
    if (c.concepto === C.edad) {
      const edad = edadEnAnios(contenido.paciente.fechaNacimiento, hoy);
      if (edad !== null) v[c.indice] = String(edad);
    } else if (!c.calculado && c.porDefecto !== undefined && esAutomatico(plantilla, c)) {
      v[c.indice] = c.porDefecto;
    } else if (original(plantilla, c) !== c) {
      const peso = v[original(plantilla, c).indice];
      if (peso) v[c.indice] = peso;
    }
  }
  const porConcepto: Entrada = (concepto) => {
    const c = plantilla.campos.find((x) => x.concepto === concepto);
    return c ? numero(v[c.indice]) : null;
  };
  for (const c of aplican) {
    const f = c.calculado ? FORMULAS[c.concepto] : undefined;
    const r = f?.calcular(porConcepto);
    if (f && r !== null && r !== undefined && Number.isFinite(r) && r >= 0) v[c.indice] = r.toFixed(f.decimales);
  }
  return v;
}

// CNT guarda en `varchar` de Windows-1252: lo demás (emojis, flechas) quedaría «?».
const FUERA_DE_CP1252 = /[^\u0000-\u007F\u00A0-\u00FF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/u;

/** Lo que CNT dañaría en silencio al guardar un texto. */
function problemaDelTexto(texto: string, largo: number): string | null {
  const raro = FUERA_DE_CP1252.exec(texto);
  if (raro) return `tiene un símbolo que el hospital no puede guardar («${raro[0]}»)`;
  if (/^\s*NULL/i.test(texto)) return 'no puede empezar por «NULL»: el hospital lo guardaría vacío';
  if (texto.length > largo) return `tiene ${texto.length} caracteres y caben ${largo}`;
  return null;
}

const entero = (s: string, min: number, max: number) => /^\d{1,4}$/.test(s) && Number(s) >= min && Number(s) <= max;

/** Todo lo que falta o está mal. `hoy` es AAAA-MM-DD en la zona de la clínica. */
export function revisarAtencion(
  plantilla: PlantillaAtencion,
  contenido: ContenidoAtencion,
  hoy: string,
): RevisionAtencion {
  const errores: ProblemaAtencion[] = [];
  const avisos: ProblemaAtencion[] = [];
  const mal = (donde: string, texto: string) => errores.push({ donde, texto });
  const ojo = (donde: string, texto: string) => avisos.push({ donde, texto });

  if (!contenido.paciente.sexo) mal('paciente', 'Falta el sexo del paciente.');
  if (edadEnAnios(contenido.paciente.fechaNacimiento, hoy) === null) mal('paciente', 'Falta la fecha de nacimiento del paciente.');

  const v = valoresCompletos(plantilla, contenido, hoy);
  const noTomado = new Set(contenido.noTomados);
  const conceptosNoTomados = new Set(plantilla.campos.filter((c) => noTomado.has(c.indice)).map((c) => c.concepto));

  for (const c of plantilla.campos) {
    if (c.tipo === 6 || c.tipo === 98 || !campoAplica(plantilla, c, contenido, hoy)) continue;
    const donde = `campo-${c.indice}`;
    // «Otros» está tres veces en la 844: sin la sección no se sabe cuál es.
    const nombre = [c.grupo, nombreDelCampo(c)].map((x) => x.trim()).filter((x, i, t) => x && t.indexOf(x) === i).join(' › ');
    const valor = v[c.indice];
    if (!valor) {
      if (noTomado.has(c.indice) || original(plantilla, c) !== c) continue;
      if (c.calculado && FORMULAS[c.concepto]?.usa.some((x) => conceptosNoTomados.has(x))) continue;
      // El calculado sin sus datos ya se reclama en el dato que falta.
      if (c.calculado || c.concepto === C.edad) continue;
      if (c.obligatorio || c.tipo === 99) mal(donde, `${nombre}: es obligatorio.`);
      continue;
    }
    if (c.tipo === 0) {
      const n = numero(valor);
      if (n === null) {
        mal(donde, `${nombre}: escriba solo el número.`);
        continue;
      }
      if (n === 0 && MEDIDAS.has(c.concepto)) mal(donde, `${nombre}: no puede ser 0. Si no se tomó, márquelo.`);
      if (c.concepto === C.talla && n > 2.5) mal(donde, `${nombre}: va en metros (por ejemplo, 1.65).`);
      if (!c.calculado && c.largo && valor.length > c.largo) mal(donde, `${nombre}: caben ${c.largo} caracteres.`);
      if ((c.minimo !== undefined && n < c.minimo) || (c.maximo !== undefined && n > c.maximo))
        ojo(donde, `${nombre}: ${valor} está fuera del rango del hospital (${c.minimo} a ${c.maximo}).`);
    } else if (c.tipo === 2) {
      if (!esFechaReal(valor)) mal(donde, `${nombre}: la fecha no es válida.`);
      else if (valor > hoy) mal(donde, `${nombre}: la fecha es futura.`);
    } else if (c.tipo === 9) {
      if (!c.opciones?.includes(valor)) mal(donde, `${nombre}: elija una opción de la lista.`);
    } else if (c.tipo === 99) {
      if (!listaRips(c).some((o) => o.codigo === valor)) mal(donde, `${nombre}: elija una opción de la lista.`);
    } else if (c.tipo === 1 || c.tipo === 3) {
      const p = problemaDelTexto(valor, c.tipo === 1 ? Math.min(c.largo ?? 255, 255) : LIMITES_ATENCION.textoLargo);
      if (p) mal(donde, `${nombre}: ${p}.`);
      if (c.concepto === C.tension && !/^\d{2,3}\/\d{2,3}$/.test(valor)) ojo(donde, `${nombre}: se espera algo como 120/80.`);
    }
  }

  revisarDiagnosticos(contenido, mal, ojo);
  revisarOrdenes(contenido, mal, ojo);
  const porRevisar = contenido.porRevisar?.length ?? 0;
  if (porRevisar > 0) mal('ia-por-revisar', `Falta que revise lo que llenó la IA (${porRevisar}).`);
  return { errores, avisos };
}

type Anotar = (donde: string, texto: string) => void;

function revisarDiagnosticos(contenido: ContenidoAtencion, mal: Anotar, ojo: Anotar): void {
  const dx = contenido.diagnosticos;
  if (!dx[0]?.nombre.trim()) mal('diagnosticos', 'Falta el diagnóstico principal.');
  if (dx.length > 1 + LIMITES_ATENCION.diagnosticosRelacionados)
    mal('diagnosticos', 'El hospital recibe un diagnóstico principal y hasta tres relacionados.');
  const vistos = new Set<string>();
  dx.forEach((d, i) => {
    if (i > 0 && !d.nombre.trim()) mal('diagnosticos', `El diagnóstico relacionado ${i} está vacío.`);
    if (d.codigo === null && d.nombre.trim()) ojo('diagnosticos', `«${d.nombre}» no tiene código del catálogo del hospital.`);
    if (d.codigo && vistos.has(d.codigo)) mal('diagnosticos', `El diagnóstico ${d.codigo} está repetido.`);
    if (d.codigo) vistos.add(d.codigo);
  });
}

const NUMERO_ESCRITO: Record<string, number> = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, media: 0.5, medio: 0.5 };
const CUANTAS = `\\d+(?:[.,]\\d+)?|${Object.keys(NUMERO_ESCRITO).join('|')}`;
const DOSIS_ESCRITA = new RegExp(`(?<![\\d/.,])\\b(${CUANTAS})\\s+(?:tableta|capsula|comprimido|gragea|pastilla)s?\\b`, 'g');
/** «1 en la mañana y 2 en la noche», «1 o 2»: la dosis cambia y no se puede multiplicar. */
const DOSIS_VARIABLE = new RegExp(`\\b[yoa]\\s+(?:${CUANTAS})\\b`);
/** Las horas de cada unidad de `UNIDADES_FRECUENCIA` que sirve para contar dosis. */
const HORAS_DE: Record<string, number> = { '2': 1, '3': 24, '4': 24 * 7, '5': 24 * 30 };

/**
 * La cantidad total que sale de lo escrito: «1 tableta» cada 12 horas por 30 días
 * son 60. Solo multiplica: sin una dosis en tabletas o con una que cambia da
 * `null`, y la pone el médico.
 */
export function cantidadCalculada(
  m: Pick<MedicamentoAtencion, 'indicacion' | 'cadaCuanto' | 'cadaUnidad' | 'duracionDias'>,
): string | null {
  const indicacion = normalizarBusqueda(m.indicacion);
  const dosis = [...indicacion.matchAll(DOSIS_ESCRITA)];
  if (dosis.length !== 1 || DOSIS_VARIABLE.test(indicacion)) return null;
  const porDosis = NUMERO_ESCRITO[dosis[0][1]] ?? Number(dosis[0][1].replace(',', '.'));
  const cadaHoras = Number(m.cadaCuanto) * (HORAS_DE[m.cadaUnidad] ?? 0);
  const total = Math.ceil((porDosis * Number(m.duracionDias) * 24) / cadaHoras);
  return entero(String(total), 1, 9999) ? String(total) : null;
}

function revisarOrdenes(contenido: ContenidoAtencion, mal: Anotar, ojo: Anotar): void {
  const texto = (donde: string, que: string, valor: string, largo: number = LIMITES_ATENCION.textoLargo) => {
    const p = problemaDelTexto(valor, largo);
    if (p) mal(donde, `${que}: ${p}.`);
  };
  const sinCodigo = (donde: string, codigo: string | null, nombre: string) => {
    if (codigo === null && nombre.trim()) ojo(donde, `«${nombre}» no tiene código del catálogo del hospital.`);
  };

  contenido.medicamentos.forEach((m, i) => {
    const donde = `medicamentos-${i}`;
    const que = m.nombre.trim() || `Medicamento ${i + 1}`;
    if (!m.nombre.trim()) mal(donde, `${que}: falta el nombre.`);
    if (!m.indicacion.trim()) mal(donde, `${que}: falta la indicación.`);
    if (!m.via) mal(donde, `${que}: falta la vía.`);
    if (!entero(m.cadaCuanto, 1, 999) || !m.cadaUnidad) mal(donde, `${que}: falta cada cuánto.`);
    if (!entero(m.duracionDias, 1, 365)) mal(donde, `${que}: la duración va de 1 a 365 días.`);
    if (!entero(m.cantidad, 1, 9999)) mal(donde, `${que}: falta la cantidad.`);
    if (!entero(m.entregas, 1, 6)) mal(donde, `${que}: las entregas van de 1 a 6.`);
    else if (Number(m.entregas) > 1 && Number(m.duracionDias) <= 30 * (Number(m.entregas) - 1))
      ojo(donde, `${que}: ${m.entregas} entregas mensuales para ${m.duracionDias} días.`);
    texto(donde, que, m.indicacion, 1000);
    sinCodigo(donde, m.codigo, m.nombre);
  });
  contenido.examenes.forEach((e, i) => {
    const donde = `examenes-${i}`;
    const que = e.nombre.trim() || `Examen ${i + 1}`;
    if (!e.nombre.trim()) mal(donde, `${que}: falta el nombre.`);
    if (!entero(e.cantidad, 1, 999)) mal(donde, `${que}: falta la cantidad.`);
    texto(donde, que, e.indicacion);
    sinCodigo(donde, e.codigo, e.nombre);
  });
  contenido.remisiones.forEach((r, i) => {
    const donde = `remisiones-${i}`;
    const que = r.nombre.trim() || `Remisión ${i + 1}`;
    if (!r.nombre.trim()) mal(donde, `${que}: falta el servicio.`);
    if (!r.motivo.trim()) mal(donde, `${que}: falta el motivo.`);
    if (!r.prioridad) mal(donde, `${que}: falta la prioridad.`);
    texto(donde, que, r.motivo);
    texto(donde, `${que}, caso clínico`, r.casoClinico);
    sinCodigo(donde, r.codigo, r.nombre);
  });
  contenido.interconsultas.forEach((x, i) => {
    const donde = `interconsultas-${i}`;
    if (!x.nombre.trim()) mal(donde, `Interconsulta ${i + 1}: falta la especialidad.`);
    texto(donde, x.nombre.trim() || `Interconsulta ${i + 1}`, x.observaciones);
    sinCodigo(donde, x.codigo, x.nombre);
  });
  const inc = contenido.incapacidad;
  if (inc) {
    if (!entero(inc.dias, 1, 540)) mal('incapacidad', 'Incapacidad: faltan los días.');
    if (!esFechaReal(inc.inicio)) mal('incapacidad', 'Incapacidad: falta la fecha de inicio.');
    if (!inc.tipo || !inc.origen) mal('incapacidad', 'Incapacidad: faltan el tipo o el origen.');
    if (!inc.descripcion.trim()) mal('incapacidad', 'Incapacidad: falta la descripción.');
    texto('incapacidad', 'Incapacidad', inc.descripcion);
  }
  texto('indicaciones', 'Indicaciones', contenido.indicaciones);
}

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Los renglones de una lista: solo las llaves esperadas, y del tipo esperado. */
function renglonesValidos(x: unknown, textos: string[], extra: (r: Record<string, unknown>) => boolean = () => true): boolean {
  return (
    Array.isArray(x) &&
    x.length <= LIMITES_ATENCION.renglones &&
    x.every(
      (r) =>
        esObjeto(r) &&
        (r.codigo === undefined || r.codigo === null || (typeof r.codigo === 'string' && r.codigo.length <= 20)) &&
        textos.every((t) => typeof r[t] === 'string') &&
        extra(r),
    )
  );
}

/**
 * La FORMA de lo que llega a la API: `null` si es válida. Un borrador puede
 * estar incompleto; eso lo dice `revisarAtencion` al terminar.
 */
export function validarContenidoAtencion(plantilla: PlantillaAtencion, x: unknown): string | null {
  if (!esObjeto(x) || x.version !== 1) return 'contenido desconocido';
  if (typeof x.versionPlantilla !== 'string') return 'plantilla sin versión';
  const p = x.paciente;
  if (!esObjeto(p) || ![null, 'M', 'F'].includes(p.sexo as null) || !(p.fechaNacimiento === null || esFechaReal(p.fechaNacimiento)))
    return 'datos del paciente inválidos';
  const indices = new Set(plantilla.campos.map((c) => String(c.indice)));
  if (!esObjeto(x.valores)) return 'campos inválidos';
  for (const [k, valor] of Object.entries(x.valores)) if (!indices.has(k) || typeof valor !== 'string') return 'campo inválido';
  if (!Array.isArray(x.noTomados) || !x.noTomados.every((i) => indices.has(String(i)))) return 'campos sin tomar inválidos';
  if (!renglonesValidos(x.diagnosticos, ['nombre'])) return 'diagnósticos inválidos';
  if (
    !renglonesValidos(
      x.medicamentos,
      ['nombre', 'indicacion', 'via', 'cadaCuanto', 'cadaUnidad', 'duracionDias', 'cantidad', 'entregas'],
      (r) => r.farmacia === 'AI' || r.farmacia === 'AE',
    )
  )
    return 'medicamentos inválidos';
  if (
    !renglonesValidos(x.examenes, ['nombre', 'cantidad', 'indicacion'], (r) =>
      ['LABORATORIO', 'PROCEDIMIENTO', 'CONSULTA'].includes(r.tipo as string),
    )
  )
    return 'exámenes inválidos';
  if (!renglonesValidos(x.remisiones, ['nombre', 'prioridad', 'motivo', 'casoClinico'])) return 'remisiones inválidas';
  if (!renglonesValidos(x.interconsultas, ['nombre', 'observaciones'])) return 'interconsultas inválidas';
  if (
    x.incapacidad !== null &&
    !renglonesValidos([x.incapacidad], ['dias', 'inicio', 'tipo', 'origen', 'descripcion'], (r) => typeof r.prorroga === 'boolean')
  )
    return 'incapacidad inválida';
  if (typeof x.indicaciones !== 'string') return 'indicaciones inválidas';
  if (
    x.porRevisar !== undefined &&
    !(Array.isArray(x.porRevisar) && x.porRevisar.length <= 400 && x.porRevisar.every((d) => typeof d === 'string' && d.length <= 40))
  )
    return 'marcas de revisión inválidas';
  if (JSON.stringify(x).length > LIMITES_ATENCION.caracteres) return 'la atención es demasiado grande';
  return null;
}

/** Quiénes pueden usarla en ensayo: ids de `DoctorProfile`. Nace vacía, o sea apagada (M8). */
export function leerMedicosEnEnsayo(valor: unknown): string[] {
  const lista = esObjeto(valor) ? valor.medicosEnsayo : null;
  return Array.isArray(lista) ? lista.filter((x): x is string => typeof x === 'string') : [];
}

/** Para buscar sin tildes ni mayúsculas; igual al guardar el catálogo y al buscar. */
export const normalizarBusqueda = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
