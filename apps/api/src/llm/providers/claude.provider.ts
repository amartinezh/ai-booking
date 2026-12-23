import { Logger } from '@nestjs/common';
import {
  AudioInput,
  ClinicalRecordDraft,
  DecryptedAiConfig,
  LLMProvider,
  SchedulingExtraction,
  RawSchedulingExtraction,
  PeticionConversacion,
  RespuestaConversacion,
  CatalogOption,
  VocabularyHints,
  normalizeIntent,
  asNullableString,
} from '../interfaces/llm-provider.interface';
import {
  SCHEDULING_EXTRACTION_PROMPT,
  buildCatalogMappingPrompt,
  buildVocabularyAnchor,
  parseCatalogMappingResponse,
} from '../prompts/shared-prompts';

const MESSAGES_URL = 'https://api.anthropic.com/v1/messages';
// Ficha del modelo: gratis, no consume tokens (sonda de salud).
const MODELS_URL = 'https://api.anthropic.com/v1/models';
const ANTHROPIC_VERSION = '2023-06-01';
/** Tiempo máximo de `conversar` si quien llama no da otro. */
const DEFAULT_TIMEOUT_MS = 30_000;

export class ClaudeProvider implements LLMProvider {
  readonly name = 'CLAUDE' as const;
  private readonly logger = new Logger(ClaudeProvider.name);
  private readonly apiKey: string;
  private readonly model: string;

  constructor(config: DecryptedAiConfig) {
    if (!config.apiKey) {
      throw new Error('Claude: apiKey vacío en AiProviderConfig.');
    }
    this.apiKey = config.apiKey;
    this.model = config.model || 'claude-sonnet-4-6';
  }

  generateClinicalRecord(audio: AudioInput): Promise<ClinicalRecordDraft> {
    // La Messages API de Anthropic no acepta audio nativo. Se documenta como
    // limitación del proveedor: para dictado se recomienda Gemini o ChatGPT.
    // Mantenemos el contrato y devolvemos una estructura vacía con un log claro.
    this.logger.warn(
      'Claude no soporta entrada de audio nativa para dictado clínico. ' +
        'Usa Gemini o ChatGPT para esta función. Devolviendo borrador vacío.',
    );
    void audio;
    return Promise.resolve({
      vitalSigns: null,
      chiefComplaint: null,
      currentIllness: null,
      physicalExam: null,
      evolutionNotes: null,
      diagnoses: [],
      prescriptions: [],
    });
  }

  transcribir(audio: AudioInput): Promise<string> {
    void audio;
    return Promise.reject(new Error('Claude no recibe audio.'));
  }

  async extractSchedulingIntent(input: {
    text: string | null;
    audio?: AudioInput | null;
    vocabularyHints?: VocabularyHints;
  }): Promise<SchedulingExtraction> {
    // Audio no soportado en Claude vía Messages API; ignoramos audio.
    const userText = input.text
      ? `Texto del usuario: "${input.text}"`
      : '(sin texto)';

    // Anclaje de vocabulario (Capa 1): aún sin audio, ayuda a Claude a mapear
    // typos/variantes del texto a los nombres reales del catálogo del tenant.
    const vocabAnchor = buildVocabularyAnchor(input.vocabularyHints);
    const systemPrompt = vocabAnchor
      ? `${SCHEDULING_EXTRACTION_PROMPT}\n\n${vocabAnchor}`
      : SCHEDULING_EXTRACTION_PROMPT;

    const raw = await this.message({
      system: systemPrompt,
      messages: [{ role: 'user', content: userText }],
      max_tokens: 512,
    });
    const cleaned = raw
      .trim()
      .replace(/```json/g, '')
      .replace(/```/g, '');
    const parsed = JSON.parse(cleaned) as RawSchedulingExtraction;
    return {
      transcript: input.text ?? asNullableString(parsed.transcript),
      cedula: asNullableString(parsed.cedula),
      nombre: asNullableString(parsed.nombre),
      eps: asNullableString(parsed.eps),
      especialidad: asNullableString(parsed.especialidad),
      doctor: asNullableString(parsed.doctor),
      fechaSolicitada: asNullableString(parsed.fechaSolicitada),
      intent: normalizeIntent(parsed.intent),
      isEscape: Boolean(parsed.isEscape),
      outOfContext: Boolean(parsed.outOfContext),
      ininteligible: Boolean(parsed.ininteligible),
      isFallback: false,
      isCancellation: Boolean(parsed.isCancellation),
      isModification: Boolean(parsed.isModification),
      isLookup: Boolean(parsed.isLookup),
      isEmergency: Boolean(parsed.isEmergency),
      isRateLimited: false,
    };
  }

  async answerFAQ(systemPrompt: string, question: string): Promise<string> {
    const text = await this.message({
      system: systemPrompt,
      messages: [{ role: 'user', content: `Pregunta: "${question}"` }],
      max_tokens: 1024,
    });
    return text.trim();
  }

  async conversar(p: PeticionConversacion): Promise<RespuestaConversacion> {
    const res = await fetch(MESSAGES_URL, {
      method: 'POST',
      headers: {
        'x-api-key': this.apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(p.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      body: JSON.stringify({
        model: this.model,
        max_tokens: p.maxTokens ?? 1024,
        // El manual (fijo) se marca para la caché de prompt: se lee de ella en cada
        // pregunta siguiente en vez de pagarse completo.
        system: [
          {
            type: 'text',
            text: p.sistema.fijo,
            cache_control: { type: 'ephemeral' },
          },
          { type: 'text', text: p.sistema.variable },
        ],
        messages: p.turnos.map((t) => ({
          role: t.rol === 'usuario' ? 'user' : 'assistant',
          content: t.imagen
            ? [
                {
                  type: 'image',
                  source: {
                    type: 'base64',
                    media_type: t.imagen.mimeType,
                    data: t.imagen.base64,
                  },
                },
                { type: 'text', text: t.texto },
              ]
            : t.texto,
        })),
      }),
    });
    if (!res.ok) {
      const err = new Error(
        `Anthropic ${res.status}: ${await res.text()}`,
      ) as Error & { status: number };
      err.status = res.status;
      throw err;
    }
    const json = (await res.json()) as {
      model?: string;
      content?: Array<{ type: string; text?: string }>;
      usage?: {
        input_tokens?: number;
        output_tokens?: number;
        cache_creation_input_tokens?: number;
        cache_read_input_tokens?: number;
      };
    };
    const u = json.usage;
    return {
      texto: (Array.isArray(json.content) ? json.content : [])
        .filter((b) => b.type === 'text')
        .map((b) => b.text ?? '')
        .join(''),
      modelo: json.model ?? this.model,
      tokensEntrada: u
        ? (u.input_tokens ?? 0) +
          (u.cache_creation_input_tokens ?? 0) +
          (u.cache_read_input_tokens ?? 0)
        : null,
      tokensSalida: u?.output_tokens ?? null,
      tokensCache: u?.cache_read_input_tokens ?? null,
    };
  }

  async mapEntityToCatalog(input: {
    text: string;
    options: CatalogOption[];
    entityKind: string;
  }): Promise<{ id: string | null }> {
    if (!input.options?.length || !input.text?.trim()) return { id: null };
    const raw = await this.message({
      system: buildCatalogMappingPrompt(input.entityKind, input.options),
      messages: [
        { role: 'user', content: `Texto del paciente: "${input.text}"` },
      ],
      max_tokens: 128,
    });
    return parseCatalogMappingResponse(raw);
  }

  async ping(): Promise<string> {
    const res = await fetch(`${MODELS_URL}/${encodeURIComponent(this.model)}`, {
      headers: {
        'x-api-key': this.apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
      },
    });
    if (!res.ok) {
      const err = new Error(
        `Anthropic ${res.status}: ${await res.text()}`,
      ) as Error & { status: number };
      err.status = res.status;
      throw err;
    }
    const json = (await res.json()) as { id?: string };
    return json.id || this.model;
  }

  // ── HTTP helper ───────────────────────────────────────────────────────────

  private async message(body: {
    system: string;
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
    max_tokens: number;
  }): Promise<string> {
    const res = await fetch(MESSAGES_URL, {
      method: 'POST',
      headers: {
        'x-api-key': this.apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ model: this.model, ...body }),
    });
    if (!res.ok) {
      const errText = await res.text();
      const err = new Error(`Anthropic ${res.status}: ${errText}`) as Error & {
        status: number;
      };
      err.status = res.status;
      throw err;
    }
    const json = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    // content es un array de bloques { type: "text", text: "..." }
    const parts = Array.isArray(json.content) ? json.content : [];
    return parts
      .filter((p) => p.type === 'text')
      .map((p) => p.text ?? '')
      .join('');
  }
}
