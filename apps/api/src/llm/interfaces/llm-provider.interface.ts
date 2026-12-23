/**
 * Contrato común para todos los proveedores de LLM soportados por la plataforma.
 *
 * El `LlmFactoryService` resuelve la implementación correcta por `organizationId`
 * (Gemini, ChatGPT, Claude) y devuelve una instancia que respeta este contrato.
 *
 * Cada método es el mínimo necesario para los flujos de AgenIA:
 *  - `generateClinicalRecord` — usado por ClinicalAiService (dictado médico).
 *  - `extractSchedulingIntent` — usado por ChatbotService (NLU sobre WhatsApp).
 *  - `answerFAQ` — usado por ChatbotService (RAG con base de conocimiento).
 *  - `getAvailableServices` — usado por el panel de "Integración de IA" para
 *    listar los modelos válidos por proveedor.
 */

export interface AudioInput {
  base64: string;
  mimeType: string;
}

/** Opción de catálogo (servicio o EPS) que se ofrece al LLM para mapear. */
export interface CatalogOption {
  id: string;
  name: string;
}

/**
 * Vocabulario válido de la clínica para anclar la transcripción/extracción
 * del LLM. Equivalente a "phrase hints" en STTs tradicionales: cuando el
 * paciente habla y dice algo fonéticamente similar a una EPS/servicio del
 * catálogo (p.ej. "Assura"≈"Sura", "9 PS"≈"Nueva EPS"), el modelo prefiere
 * la opción del catálogo en vez de transcribir lo que oyó literal. Solo
 * lista los NOMBRES; los ids se resuelven contra BD aguas abajo.
 *
 * `letterOptions` cubre los pasos de SELECCIÓN POR LETRA (elegir un horario
 * o cita de un listado A/B/C...). El audio de una sola letra suele ser muy
 * corto y Gemini lo marca `ininteligible`; el hint de letras visibles le
 * dice "esto es selección de menú: si oyes A/Be/Ce, transcríbelo como esa
 * letra mayúscula". Resuelve el caso "no funciona con letras" del log.
 */
export interface VocabularyHints {
  eps?: string[];
  services?: string[];
  letterOptions?: string[];
  /**
   * El menú de letras también acepta el NOMBRE de la opción (menús de
   * servicio y de EPS: «A» o «Medicina General», «B» o «Sura»). Cambia la
   * instrucción al LLM: una letra suelta se transcribe como letra, pero un
   * nombre se transcribe literal, sin convertirlo en letra. En horarios y
   * citas (solo letra) queda en falso y la instrucción es la de siempre.
   */
  menuAcceptsNames?: boolean;
}

/**
 * Intención principal detectada por el LLM en un turno conversacional.
 * - `agendar_cita`   → el paciente quiere reservar/gestionar una cita.
 * - `consulta_faq`   → duda general (horarios, servicios, ubicación, etc.).
 * - `insulto_abuso`  → lenguaje ofensivo/abusivo → guardrail.
 * - `otro`           → no clasificable / fallback (se trata como agendamiento).
 */
export type SchedulingIntent =
  | 'agendar_cita'
  | 'consulta_faq'
  | 'insulto_abuso'
  | 'otro';

/**
 * Normaliza el valor `intent` recibido del LLM a uno de los valores válidos.
 * Fail-open: cualquier valor desconocido/ausente cae en `'otro'`, que el
 * orquestador trata como agendamiento (no bloquea al paciente).
 */
export function normalizeIntent(value: unknown): SchedulingIntent {
  // El LLM puede devolver cualquier cosa en `intent`; solo un string o número
  // se puede comparar con sentido. `String(objeto)` daría '[object Object]'
  // en vez de caer limpio al 'otro' de más abajo.
  const v = (
    typeof value === 'string' || typeof value === 'number' ? String(value) : ''
  )
    .trim()
    .toLowerCase();
  if (v === 'agendar_cita' || v === 'consulta_faq' || v === 'insulto_abuso') {
    return v;
  }
  return 'otro';
}

export interface SchedulingExtraction {
  /**
   * Transcripción LITERAL de lo que dijo el paciente en el audio (o eco exacto
   * del texto recibido). Permite que la voz recorra el MISMO camino determinista
   * que el texto: alimenta el match por nombre contra el catálogo en los pasos
   * de menú (servicio/EPS), donde valores como "consulta externa" no se
   * extraen como `especialidad` pero sí coinciden por substring con el catálogo.
   * `null` cuando no hubo audio/texto o no se pudo transcribir.
   */
  transcript: string | null;
  cedula: string | null;
  nombre: string | null;
  eps: string | null;
  especialidad: string | null;
  doctor: string | null;
  /**
   * Fecha/franja solicitada en lenguaje natural (ej: "mañana", "el lunes",
   * "2026-05-25"). Es una PISTA: el agendamiento sigue ofreciendo cupos reales.
   * `null` si el paciente no menciona ninguna preferencia temporal.
   */
  fechaSolicitada: string | null;
  /** Clasificación de intención principal del turno (Tarea C). */
  intent: SchedulingIntent;
  isEscape: boolean;
  outOfContext: boolean;
  ininteligible: boolean;
  isFallback: boolean;
  isCancellation: boolean;
  /**
   * El paciente quiere MODIFICAR/REPROGRAMAR la fecha de una cita existente
   * (ej: "cambiar mi cita", "pasar la cita para otro día", "reasignar la cita").
   * Distinto de `isCancellation`: aquí la cita se conserva, solo cambia el horario.
   * Si no hay cupos alternativos, el flujo ofrece cancelarla.
   */
  isModification: boolean;
  /**
   * El paciente PREGUNTA por sus citas ya agendadas ("¿qué citas tengo?",
   * "¿cuándo es mi cita?"). No quiere agendar ni cambiar nada: el bot le
   * muestra sus citas. Opcional: un proveedor o un fallback que no lo pone
   * equivale a `false`.
   */
  isLookup?: boolean;
  /**
   * 🚑 El mensaje describe una POSIBLE emergencia médica en curso (Tarea D:
   * dolor torácico, dificultad respiratoria, ideación suicida, sobredosis...).
   * Es ORTOGONAL a `intent`: "necesito una cita urgente porque llevo tres días
   * con dolor en el pecho" es `agendar_cita` E `isEmergency` a la vez, y la
   * emergencia SIEMPRE gana (derivación a 123/urgencias, sin agendar).
   * OJO: `Boolean(parsed.isEmergency)` es fail-open hacia `false`; la red de
   * seguridad determinista es el regex de [emergency] en chatbot-patterns.txt.
   */
  isEmergency: boolean;
  isRateLimited: boolean;
}

/**
 * Forma cruda del JSON que el LLM devuelve para `extractSchedulingIntent`,
 * antes de normalizar — los tres proveedores (Claude, ChatGPT, Gemini) hacen
 * el mismo `JSON.parse(...)` seguido de defaults y `Boolean(...)`. Todo
 * opcional porque viene de un modelo de lenguaje: no hay contrato que
 * garantice que el campo exista o tenga el tipo esperado.
 */
export interface RawSchedulingExtraction {
  transcript?: unknown;
  cedula?: unknown;
  nombre?: unknown;
  eps?: unknown;
  especialidad?: unknown;
  doctor?: unknown;
  fechaSolicitada?: unknown;
  intent?: unknown;
  isEscape?: unknown;
  outOfContext?: unknown;
  ininteligible?: unknown;
  isCancellation?: unknown;
  isModification?: unknown;
  isLookup?: unknown;
  isEmergency?: unknown;
}

/**
 * Un campo de texto del JSON del LLM: úsalo antes de asignarlo a un
 * `string | null` de `SchedulingExtraction` — el modelo puede devolver
 * cualquier cosa (número, objeto, veces ni el campo).
 */
export function asNullableString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

export interface ClinicalRecordDraft {
  vitalSigns: {
    bloodPressure: string | null;
    heartRate: number | null;
    temperature: number | null;
    oxygenSat: number | null;
    weight: number | null;
    height: number | null;
  } | null;
  chiefComplaint: string | null;
  currentIllness: string | null;
  physicalExam: string | null;
  evolutionNotes: string | null;
  diagnoses: Array<{ description: string; isMain: boolean }>;
  prescriptions: Array<{
    medication: string;
    dose: string;
    frequency: string;
    duration: string;
    notes: string;
  }>;
}

/** Un turno de una conversación (asistente de soporte, docs/PLAN_BOT_SOPORTE.md). */
export interface TurnoConversacion {
  rol: 'usuario' | 'asistente';
  texto: string;
  /**
   * Una imagen que acompaña el turno del usuario (revisión de la imagen de los
   * mensajes masivos, docs/PLAN_MENSAJES_MASIVOS.md §7). Va antes del texto.
   */
  imagen?: { base64: string; mimeType: string };
}

export interface PeticionConversacion {
  /**
   * Las instrucciones del sistema en dos piezas: `fijo` es igual para todos (va
   * primero, y Claude lo marca para la caché de prompt; Gemini y OpenAI cachean
   * solos un prefijo repetido) y `variable` cambia en cada turno.
   */
  sistema: { fijo: string; variable: string };
  /** Empieza por el usuario y termina en el usuario. */
  turnos: TurnoConversacion[];
  /** Pedir la respuesta en JSON (el llamador la valida igual). */
  json: boolean;
  /** Tope de tokens de salida (Gemini lo ignora: en 2.5 el razonamiento cuenta y vaciaría la respuesta). */
  maxTokens?: number;
  /** Tiempo máximo de la llamada. */
  timeoutMs?: number;
}

export interface RespuestaConversacion {
  texto: string;
  /** El modelo que respondió (con el respaldo de Gemini puede no ser el configurado). */
  modelo: string;
  /** Tokens de entrada, contando los que salieron de la caché. */
  tokensEntrada: number | null;
  tokensSalida: number | null;
  /** Tokens de entrada que salieron de la caché del proveedor. */
  tokensCache: number | null;
}

export interface LLMProvider {
  /** Identifica al proveedor — útil para logs y telemetría. */
  readonly name: 'GEMINI' | 'CHATGPT' | 'CLAUDE';

  /**
   * Procesa audio médico dictado y devuelve la estructura completa de la HCE.
   */
  generateClinicalRecord(audio: AudioInput): Promise<ClinicalRecordDraft>;

  /**
   * Un dictado médico, palabra por palabra. Texto vacío si no se oye a nadie.
   * Lanza si el proveedor no recibe audio (Claude) o si falla.
   */
  transcribir(audio: AudioInput): Promise<string>;

  /**
   * Extrae intent + entidades de un mensaje de WhatsApp (texto y/o audio).
   * Devuelve la estructura que el ChatbotService usa para enrutar la conversación.
   */
  extractSchedulingIntent(input: {
    text: string | null;
    audio?: AudioInput | null;
    /**
     * Anclaje de vocabulario para sesgar al modelo hacia los nombres reales
     * del catálogo del tenant. Opcional: si se omite, el comportamiento es el
     * mismo que antes de Capa 1.
     */
    vocabularyHints?: VocabularyHints;
  }): Promise<SchedulingExtraction>;

  /**
   * Responde una pregunta FAQ usando un system prompt + base de conocimiento.
   * El llamador arma el prompt; el provider solo lo ejecuta.
   */
  answerFAQ(systemPrompt: string, question: string): Promise<string>;

  /**
   * Una conversación de varios turnos (el asistente de soporte del personal). Lanza
   * si el proveedor falla: quien llama decide el respaldo.
   */
  conversar(p: PeticionConversacion): Promise<RespuestaConversacion>;

  /**
   * Mapeo semántico: dada la frase del paciente y el catálogo real de la
   * clínica (servicios o EPS), devuelve el `id` de la opción que coincide
   * semánticamente, o `null` si es ambiguo / no coincide (evita falsos
   * positivos). El llamador DEBE validar que el `id` pertenezca al catálogo.
   */
  mapEntityToCatalog(input: {
    text: string;
    options: CatalogOption[];
    /** Etiqueta para el prompt, p.ej. "servicio médico" o "EPS o aseguradora". */
    entityKind: string;
  }): Promise<{ id: string | null }>;

  /**
   * Sonda de salud SIN costo: consulta la ficha del modelo configurado
   * (endpoint de metadatos del proveedor), nunca genera texto. Valida API key
   * y que el modelo exista sin gastar un solo token. Es lo que usan el monitor
   * de servicios y el botón «Verificar» — pagar tokens por un reporte
   * informativo no tiene sentido. Devuelve el id del modelo confirmado.
   */
  ping(): Promise<string>;
}

/**
 * Catálogo público de modelos válidos por proveedor.
 * Usado por la UI para poblar el `<select>` de modelo.
 */
export const PROVIDER_MODELS = {
  GEMINI: [
    'gemini-2.0-flash',
    'gemini-2.5-flash',
    'gemini-2.5-pro',
    'gemini-2.5-flash-lite',
  ],
  CHATGPT: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'],
  CLAUDE: ['claude-sonnet-4-6', 'claude-opus-4-7', 'claude-haiku-4-5-20251001'],
} as const;

/** Forma decodificada (en claro) de la entrada de UN proveedor. */
export interface DecryptedAiConfig {
  apiKey: string;
  model: string;
  // Específico de OpenAI; opcional para los demás.
  organizationId?: string;
}

/**
 * Forma actual del blob desencriptado de `AiProviderConfig.encryptedApiConfig`:
 * mapa por proveedor con las credenciales de CADA uno (no solo el activo).
 * Esto habilita el failover desde BD: si el activo cae, el código puede leer
 * la entrada de OpenAI o Claude SIN volver a pedirle la key al usuario.
 *
 * La forma vieja (un solo `{apiKey, model, organizationId?}` para el activo)
 * sigue desencriptándose: ver `decodeMultiProviderBlob` más abajo.
 */
export interface MultiProviderBlob {
  byProvider: Partial<
    Record<'GEMINI' | 'CHATGPT' | 'CLAUDE', DecryptedAiConfig>
  >;
}

/**
 * Decodifica el blob desencriptado y normaliza a la forma multi-proveedor.
 * - Si el blob ya trae `byProvider`, se devuelve tal cual.
 * - Si trae la forma vieja (single-provider), se interpreta como las
 *   credenciales del proveedor activo y se ubica en el mapa.
 * - Cualquier otra forma devuelve un mapa vacío (defensa).
 */
export function decodeMultiProviderBlob(
  decoded: unknown,
  activeProvider: 'GEMINI' | 'CHATGPT' | 'CLAUDE' | 'NONE',
): MultiProviderBlob['byProvider'] {
  if (
    decoded &&
    typeof decoded === 'object' &&
    'byProvider' in (decoded as Record<string, unknown>) &&
    typeof (decoded as MultiProviderBlob).byProvider === 'object'
  ) {
    return (decoded as MultiProviderBlob).byProvider ?? {};
  }
  // Compat hacia atrás: forma vieja single-provider.
  if (
    decoded &&
    typeof decoded === 'object' &&
    'apiKey' in (decoded as Record<string, unknown>) &&
    activeProvider !== 'NONE'
  ) {
    return { [activeProvider]: decoded as DecryptedAiConfig };
  }
  return {};
}
