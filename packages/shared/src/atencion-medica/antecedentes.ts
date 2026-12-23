/**
 * Alergias y exámenes que ya están escritos en la historia del hospital
 * (docs/PLAN_ATENCION_MEDICA.md §7.3), y el cruce de las alergias con lo que se
 * formula.
 *
 * CNT no tiene un dato de alergias: es texto libre de la plantilla. Por eso el
 * cruce AVISA y no impide, y ante la duda avisa: callar una alergia es peor que
 * un aviso de más. Tampoco dice nunca «no hay alergias»: dice qué encontró.
 */
import type { CampoHistoriaHis } from '../historia-clinica';
import type { ContenidoAtencion, PlantillaAtencion, ProblemaAtencion } from './tipos';

export interface AlergiaRegistrada {
  texto: string;
  /** El texto solo dice que no tiene. */
  niega: boolean;
  /** La atención más reciente que lo dice. */
  fechaIso: string;
  medico: string | null;
  /** En cuántas atenciones está igual. */
  veces: number;
}

export interface ResultadoExamen {
  examen: string;
  valor: string;
}

export interface ExamenesRegistrados {
  /** La primera atención en la que quedaron escritos así. */
  fechaIso: string;
  /** La fecha de los exámenes, tal como la escribió el médico. */
  fechaExamenes: string | null;
  medico: string | null;
  veces: number;
  resultados: ResultadoExamen[];
}

export interface AntecedentesDelPaciente {
  alergias: AlergiaRegistrada[];
  examenes: ExamenesRegistrados[];
  /** Atenciones que se miraron. */
  revisadas: number;
}

/** Una atención de la historia, ya descifrada. */
export interface AtencionLeida {
  fechaIso: string;
  medico: string | null;
  campos: CampoHistoriaHis[];
}

export const LIMITES_ANTECEDENTES = {
  /** Atenciones más recientes que se miran. */
  atenciones: 150,
  /** Grupos de exámenes distintos que se muestran. */
  examenes: 20,
} as const;

const normal = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[ \t]+/g, ' ').trim();

/** «-», «.», «0»: el médico no escribió nada. */
const vacio = (v: string) => !/[\p{L}\p{N}]/u.test(v) || /^0+([.,]0+)?$/.test(v.trim());
const nombreLimpio = (s: string) => s.replace(/[\s.:*]+$/g, '').trim();

// ── Alergias: leer el texto ─────────────────────────────────

const NIEGA =
  /\b(NIEGA\w*|NINGUN\w*|SIN (ALERG|ANTECEDENT)\w*|NO (SE )?(ALERG|REFIERE|REPORTA|PRESENTA|TIENE|ES ALERG|CONOC|DESCRIBE|HAY|REGISTRA)\w*)/;
/** Aunque antes diga «niega», esto cuenta una reacción. */
const REACCION = /\b((ES|SI|REFIERE) ALERGIC|RASH|REACCION|URTICARIA|ANAFILA|ANGIOEDEMA|BRONCOESPASMO|PRURITO|INTOLERA|TOLERA)/;

/** La coma separa: «NIEGA, PENICILINA» no se da por negada. */
const frases = (texto: string): string[] =>
  normal(texto)
    .split(/[.,;:()*?\n\r]+|\b(?:PERO|EXCEPTO|SALVO|AUNQUE|SOLO)\b/)
    // «- NIEGA», «NO-»: así se escribe la mayoría.
    .map((f) => f.replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, ''))
    .filter((f) => /[A-Z]/.test(f));

/** Lo que queda de una frase después de quitar lo que niega. `null` = todo negado. */
function afirmado(frase: string): string | null {
  const m = NIEGA.exec(frase);
  if (!m) return frase;
  if (REACCION.test(frase.slice(m.index + m[0].length))) return frase;
  return frase.slice(0, m.index).trim() || null;
}

const SOLO_NO = /^(NO|NA|N\/A|N A|NEGATIVO|NEGATIVOS|NEG|NINGUNA|NINGUNO)$/;
/** Quién lo dice o de qué habla: no es una alergia. */
const RELLENO = /^((LA|EL|SU) )?(MADRE|PADRE|PACIENTE|ACUDIENTE|FAMILIAR|ALERGIAS?|ALERGICOS?|MEDICAMENTOS|MEDICAMENTOSAS|ALIMENTOS)$/;

/** El texto solo dice que no tiene alergias. */
export function niegaAlergias(texto: string): boolean {
  const f = frases(texto);
  return (
    f.length > 0 &&
    f.some((x) => SOLO_NO.test(x) || NIEGA.test(x)) &&
    f.every((x) => {
      const a = afirmado(x);
      return a === null || SOLO_NO.test(a) || RELLENO.test(a);
    })
  );
}

// ── Alergias: cruzarlas con un medicamento ──────────────────

interface Familia {
  nombre: string;
  /** Principio de la palabra, en el texto de la alergia o en el nombre del medicamento. */
  palabras: string[];
  /** Principio del código del artículo, que en el hospital es el ATC. */
  atc: string[];
}

/** ⚠️ Lista de AgenIA, no del hospital: la debe revisar un médico o un químico farmacéutico. */
export const FAMILIAS_DE_ALERGIA: readonly Familia[] = [
  {
    nombre: 'penicilinas',
    palabras: ['PENICILIN', 'AMOXICILIN', 'AMPICILIN', 'DICLOXACILIN', 'OXACILIN', 'PIPERACILIN', 'BENZETACIL', 'SULTAMICILIN', 'BETALACTAM'],
    atc: ['J01C'],
  },
  {
    nombre: 'cefalosporinas',
    // Sin «CEFAL»: atraparía «cefalea».
    palabras: ['CEFALOSPOR', 'CEFALEX', 'CEFALOTIN', 'CEFAZOL', 'CEFRAD', 'CEFTR', 'CEFTA', 'CEFUR', 'CEFEP', 'CEFOX', 'CEFOT', 'CEFIX', 'CEFOP', 'CEFADR', 'BETALACTAM'],
    atc: ['J01DB', 'J01DC', 'J01DD', 'J01DE'],
  },
  {
    nombre: 'antiinflamatorios (AINES)',
    palabras: ['AINE', 'ASPIRIN', 'ACETILSALICIL', 'AAS', 'ASA', 'DICLOFENAC', 'IBUPROFEN', 'NAPROXEN', 'KETOROLAC', 'KETOPROFEN', 'MELOXICAM', 'PIROXICAM', 'CELECOXIB', 'ETORICOXIB', 'NIMESULID', 'INDOMETACIN', 'DIPIRON', 'METAMIZOL', 'NOVALGIN'],
    atc: ['M01A', 'N02BA', 'N02BB', 'B01AC06'],
  },
  {
    nombre: 'sulfas',
    // «SULFATO» no es una sulfa.
    palabras: ['SULFAS', 'SULFAME', 'SULFAD', 'SULFAC', 'SULFAN', 'SULFONAMID', 'TRIMETOPRIM', 'COTRIMOX', 'BACTRIM'],
    atc: ['J01E'],
  },
  {
    nombre: 'opioides',
    palabras: ['OPIOID', 'OPIACE', 'TRAMADOL', 'MORFIN', 'CODEIN', 'HIDROMORF', 'OXICODON', 'MEPERIDIN', 'FENTANIL', 'HIDROCODON'],
    atc: ['N02A'],
  },
  { nombre: 'macrólidos', palabras: ['MACROLID', 'ERITROMICIN', 'AZITROMICIN', 'CLARITROMICIN'], atc: ['J01FA'] },
  { nombre: 'quinolonas', palabras: ['QUINOLON', 'CIPROFLOXAC', 'NORFLOXAC', 'LEVOFLOXAC', 'MOXIFLOXAC', 'ACIDO NALIDIXIC'], atc: ['J01M'] },
  { nombre: 'aminoglucósidos', palabras: ['AMINOGLUC', 'GENTAMICIN', 'AMIKACIN', 'TOBRAMICIN', 'NEOMICIN', 'ESTREPTOMICIN'], atc: ['J01G'] },
  { nombre: 'tetraciclinas', palabras: ['TETRACICLIN', 'DOXICICLIN', 'MINOCICLIN'], atc: ['J01A'] },
  { nombre: 'nitroimidazoles', palabras: ['METRONIDAZOL', 'TINIDAZOL', 'SECNIDAZOL'], atc: ['P01AB', 'J01XD'] },
  { nombre: 'anestésicos locales', palabras: ['LIDOCAIN', 'XILOCAIN', 'BUPIVACAIN', 'ROPIVACAIN', 'PRILOCAIN'], atc: ['N01B'] },
  { nombre: 'inhibidores de la ECA', palabras: ['ENALAPRIL', 'CAPTOPRIL', 'LISINOPRIL'], atc: ['C09A', 'C09B'] },
  { nombre: 'acetaminofén', palabras: ['ACETAMINOFEN', 'PARACETAMOL', 'DOLEX'], atc: ['N02BE'] },
  { nombre: 'hioscina', palabras: ['HIOSCIN', 'BUSCAPIN', 'BUTILBROMURO'], atc: ['A03BB'] },
  { nombre: 'metoclopramida', palabras: ['METOCLOPRAMID', 'PLASIL'], atc: ['A03FA01'] },
];
/** Entre estas dos puede haber reacción cruzada. */
const CRUZADAS = [['penicilinas', 'cefalosporinas']];

/** Palabras del nombre de un artículo, o de una alergia, que no dicen qué sustancia es. */
const NO_ES_SUSTANCIA =
  /^(CEFALEA|ACID|POLVO|TABLET|CAPSUL|COMPRIM|SUSPENS|SOLUC|INYECT|JARABE|CREMA|UNGUENT|FRASCO|AMPOLL|GOTAS|GRANUL|ORAL|TOPIC|OFTALM|NASAL|VAGINAL|RECTAL|PARA|RECONST|ESTERIL|SODIC|POTASIC|CALCIC|SULFATO|CLORHIDR|CLORUR|FOSFAT|DIFOSF|BROMUR|MALEAT|ACETAT|TARTRAT|CITRAT|GLUCON|TRIHIDR|ANHIDR|SEGUN|ALERG|MEDICAM|REFIER|PACIENT|DESDE|LUEGO|DESPUES|HACE|CON|CUANDO|APLIC|TOMA|DOSIS|LIQUID|AGUA|LECHE|ACEITE|JABON|ADULT|INFANT|PEDIAT|ANTIB|OTRO|OTRA|LIBERAC|RETARD|EXTERN|INTERN)/;

/** Una letra de diferencia, para lo mal escrito («PENCILINA»). */
function casiIgual(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
}

/** ¿`palabra` empieza como `raiz`? Las largas toleran una letra mal escrita. */
function empieza(palabra: string, raiz: string): boolean {
  if (raiz.length <= 4) return palabra === raiz || palabra === `${raiz}S`;
  if (palabra.startsWith(raiz)) return true;
  if (raiz.length < 8 || palabra.length < 7) return false;
  return [raiz.length - 1, raiz.length, raiz.length + 1].some((n) => casiIgual(palabra.slice(0, n), raiz));
}

const palabrasDe = (s: string): string[] => normal(s).split(/[^A-Z]+/).filter((p) => p.length > 2);

function familiasDelTexto(s: string): string[] {
  const p = palabrasDe(s);
  return FAMILIAS_DE_ALERGIA.filter((f) =>
    f.palabras.some((r) => (r.includes(' ') ? normal(s).includes(r) : p.some((x) => empieza(x, r)))),
  ).map((f) => f.nombre);
}

/** Por qué una alergia escrita toca a un medicamento; `null` = no se encontró relación. */
export function motivoDeAlergia(texto: string, medicamento: { codigo: string | null; nombre: string }): string | null {
  if (!medicamento.nombre.trim()) return null;
  const codigo = medicamento.codigo?.toUpperCase() ?? '';
  const delMedicamento = new Set([
    ...familiasDelTexto(medicamento.nombre),
    ...FAMILIAS_DE_ALERGIA.filter((f) => f.atc.some((a) => codigo.startsWith(a))).map((f) => f.nombre),
  ]);
  const enElNombre = palabrasDe(medicamento.nombre).filter((p) => !NO_ES_SUSTANCIA.test(p));

  let cruzada: string | null = null;
  for (const frase of frases(texto)) {
    const dice = afirmado(frase);
    if (!dice) continue;
    const directa = palabrasDe(dice).some((p) => {
      const raiz = p.replace(/[AEIOS]{1,2}$/, '');
      return raiz.length >= 5 && !NO_ES_SUSTANCIA.test(p) && enElNombre.some((n) => empieza(n, raiz));
    });
    if (directa) return 'el mismo medicamento';
    for (const f of familiasDelTexto(dice)) {
      if (delMedicamento.has(f)) return `misma familia: ${f}`;
      const otra = CRUZADAS.find((c) => c.includes(f) && c.some((x) => x !== f && delMedicamento.has(x)));
      if (otra) cruzada = `puede haber reacción cruzada con ${f}`;
    }
  }
  return cruzada;
}

const esDeAlergia = (c: { grupo: string | null; campo: string }) => /ALERGI/.test(normal(`${c.grupo ?? ''} ${c.campo}`));

/** Los avisos de alergia de lo formulado: la historia del hospital más lo que el médico escribió hoy. */
export function avisosDeAlergia(
  plantilla: PlantillaAtencion,
  contenido: ContenidoAtencion,
  registradas: readonly AlergiaRegistrada[],
  fecha: (iso: string) => string,
): ProblemaAtencion[] {
  const fuentes = [
    ...plantilla.campos
      .filter((c) => (c.tipo === 1 || c.tipo === 3) && esDeAlergia(c))
      .map((c) => ({ texto: contenido.valores[c.indice] ?? '', donde: 'escrita hoy' })),
    ...registradas.map((a) => ({ texto: a.texto, donde: `historia del ${fecha(a.fechaIso)}` })),
  ];
  return contenido.medicamentos.flatMap((m, i) => {
    for (const f of fuentes) {
      const motivo = motivoDeAlergia(f.texto, m);
      if (!motivo) continue;
      const cita = f.texto.trim().replace(/\s+/g, ' ');
      return [
        {
          donde: `medicamentos-${i}`,
          grave: true,
          texto: `Posible alergia a ${m.nombre.trim()} (${motivo}). Dice «${cita.length > 160 ? `${cita.slice(0, 160)}…` : cita}», ${f.donde}. Confírmelo con el paciente antes de formular.`,
        },
      ];
    }
    return [];
  });
}

// ── Sacarlos de la historia ─────────────────────────────────

function alergiasDe(campos: CampoHistoriaHis[]): { texto: string; niega: boolean }[] {
  return campos.filter(esDeAlergia).flatMap((c) => {
    if (vacio(c.valor)) return [];
    if (c.clase === 'TEXTO' || c.clase === 'MEMO') return [{ texto: c.valor.trim(), niega: niegaAlergias(c.valor) }];
    // Las casillas dicen «1»: lo que vale es el nombre del campo («NO...»).
    if (c.clase !== 'NUMERO') return [];
    const nombre = nombreLimpio(c.campo);
    return /^NO\b/.test(normal(nombre))
      ? [{ texto: 'NO', niega: true }]
      : [{ texto: `Casilla marcada: ${nombre}`, niega: false }];
  });
}

const GRUPO_DE_RESULTADOS = /PARACLINICOS QUE ENTREGA|REPORTE DE EXAMENES|REPORTE DE PARACLINICOS/;
const CAMPO_DE_RESULTADO = /^(REPORTE DE (PARACLINICOS|EXAMENES)|PARACLINICOS$|RESULTADO (DE |ELISA|VDRL|TSH)|RES\. )/;
/** Datos de la fórmula de creatinina y puntajes de cuestionarios: no son exámenes. */
const NO_ES_RESULTADO = /^(CONSTANTE|EDAD|PESO)|APGAR|INSTR|CHAT/;

function examenesDe(campos: CampoHistoriaHis[]): { resultados: ResultadoExamen[]; fechaExamenes: string | null } {
  const resultados: ResultadoExamen[] = [];
  let fechaExamenes: string | null = null;
  for (const c of campos) {
    const campo = normal(c.campo);
    if (vacio(c.valor) || NO_ES_RESULTADO.test(campo)) continue;
    if (!GRUPO_DE_RESULTADOS.test(normal(c.grupo ?? '')) && !CAMPO_DE_RESULTADO.test(campo)) continue;
    if (/^FECHA DE REALIZACION DE EXAMENES/.test(campo)) fechaExamenes = c.valor.trim();
    else resultados.push({ examen: nombreLimpio(c.campo), valor: c.valor.trim() });
  }
  return { resultados, fechaExamenes };
}

/** `atenciones` va de la más reciente a la más vieja. Lo repetido sale una sola vez. */
export function antecedentesDe(atenciones: Iterable<AtencionLeida>): AntecedentesDelPaciente {
  const alergias = new Map<string, AlergiaRegistrada>();
  const examenes = new Map<string, ExamenesRegistrados>();
  let revisadas = 0;
  for (const a of atenciones) {
    revisadas++;
    const deEsta = new Map(alergiasDe(a.campos).map((x) => [normal(x.texto), x]));
    for (const [llave, x] of deEsta) {
      const ya = alergias.get(llave);
      if (ya) ya.veces++;
      else alergias.set(llave, { ...x, fechaIso: a.fechaIso, medico: a.medico, veces: 1 });
    }
    const e = examenesDe(a.campos);
    if (e.resultados.length === 0) continue;
    const llave = JSON.stringify(e);
    const ya = examenes.get(llave);
    // CNT repite en cada control lo del anterior: vale la primera vez que se escribió.
    if (ya) Object.assign(ya, { veces: ya.veces + 1, fechaIso: a.fechaIso, medico: a.medico });
    else examenes.set(llave, { ...e, fechaIso: a.fechaIso, medico: a.medico, veces: 1 });
  }
  return {
    // Primero lo que sí registra una alergia.
    alergias: [...alergias.values()].sort((x, y) => Number(x.niega) - Number(y.niega)),
    examenes: [...examenes.values()].slice(0, LIMITES_ANTECEDENTES.examenes),
    revisadas,
  };
}
