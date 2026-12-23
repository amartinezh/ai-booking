import { Logger } from '@nestjs/common';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { getErrorStatus } from '../../common/error-message.util';
import {
  AudioInput,
  ClinicalRecordDraft,
  DecryptedAiConfig,
  LLMProvider,
  SchedulingExtraction,
  RawSchedulingExtraction,
  CatalogOption,
  VocabularyHints,
  normalizeIntent,
  asNullableString,
  PeticionConversacion,
  RespuestaConversacion,
} from '../interfaces/llm-provider.interface';
import {
  CLINICAL_RECORD_PROMPT,
  SCHEDULING_EXTRACTION_PROMPT,
  TRANSCRIPCION_MEDICA_PROMPT,
  buildCatalogMappingPrompt,
  buildVocabularyAnchor,
  parseCatalogMappingResponse,
} from '../prompts/shared-prompts';

// Ficha del modelo: gratis, no consume tokens (sonda de salud).
const MODELS_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

// Modelos de respaldo, ordenados por disponibilidad: cuando el modelo
// configurado por la organización devuelve 503 (saturado) o 404 (retirado),
// se reintenta con el siguiente. Se priorizan los más livianos/disponibles.
const FALLBACK_MODELS = [
  'gemini-2.0-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
];

export class GeminiProvider implements LLMProvider {
  readonly name = 'GEMINI' as const;
  private readonly logger = new Logger(GeminiProvider.name);
  private readonly client: GoogleGenerativeAI;
  private readonly apiKey: string;
  private readonly model: string;
  // Cadena de modelos a intentar: el configurado primero, luego los de respaldo.
  private readonly modelCandidates: string[];

  constructor(config: DecryptedAiConfig) {
    if (!config.apiKey) {
      throw new Error('Gemini: apiKey vacío en AiProviderConfig.');
    }
    this.apiKey = config.apiKey;
    this.client = new GoogleGenerativeAI(config.apiKey);
    this.model = config.model || 'gemini-2.0-flash';
    this.modelCandidates = [
      this.model,
      ...FALLBACK_MODELS.filter((m) => m !== this.model),
    ];
  }

  // Ejecuta `fn` con el modelo configurado y, si el modelo no está disponible
  // (503 saturado / 404 retirado), reintenta con los modelos de respaldo. Otros
  // errores (429 cuota, 400, red...) se propagan tal cual para que el llamador
  // los maneje. Si TODOS los modelos fallan por indisponibilidad, lanza el último.
  private async withModelFallback<T>(
    fn: (model: string) => Promise<T>,
  ): Promise<T> {
    let lastErr: unknown;
    for (const model of this.modelCandidates) {
      try {
        return await fn(model);
      } catch (e: unknown) {
        const status = getErrorStatus(e);
        if (status === 503 || status === 404) {
          this.logger.warn(
            `Modelo ${model} no disponible (${status}) — probando siguiente`,
          );
          lastErr = e;
          continue;
        }
        throw e;
      }
    }
    throw lastErr;
  }

  async generateClinicalRecord(
    audio: AudioInput,
  ): Promise<ClinicalRecordDraft> {
    const result = await this.withModelFallback((modelName) => {
      const model = this.client.getGenerativeModel({
        model: modelName,
        generationConfig: { responseMimeType: 'application/json' },
      });
      return model.generateContent([
        CLINICAL_RECORD_PROMPT,
        { inlineData: { data: audio.base64, mimeType: audio.mimeType } },
      ]);
    });
    return JSON.parse(result.response.text()) as ClinicalRecordDraft;
  }

  async transcribir(audio: AudioInput): Promise<string> {
    const result = await this.withModelFallback((modelName) =>
      this.client
        .getGenerativeModel({ model: modelName }, { timeout: 75_000 })
        .generateContent([
          TRANSCRIPCION_MEDICA_PROMPT,
          { inlineData: { data: audio.base64, mimeType: audio.mimeType } },
        ]),
    );
    const texto = result.response.text().trim();
    return texto.startsWith('SIN_VOZ') ? '' : texto;
  }

  async extractSchedulingIntent(input: {
    text: string | null;
    audio?: AudioInput | null;
    vocabularyHints?: VocabularyHints;
  }): Promise<SchedulingExtraction> {
    const parts: any[] = [SCHEDULING_EXTRACTION_PROMPT];
    // Anclaje de vocabulario (Capa 1): si el caller pasó el catálogo del
    // tenant, lo agregamos al prompt para sesgar la transcripción/extracción
    // hacia los nombres reales (mitiga "Assura"→"Sura", "9 PS"→"Nueva EPS").
    // String vacío si no hay vocab — no contamina el prompt.
    const vocabAnchor = buildVocabularyAnchor(input.vocabularyHints);
    if (vocabAnchor) parts.push(vocabAnchor);
    if (input.text) parts.push(`Texto del usuario: "${input.text}"`);
    if (input.audio) {
      // Anclaje de idioma: sin esto, Gemini ocasionalmente alucina la
      // transcripción de audios cortos en español a otros idiomas
      // (visto: danés "Det er fantastisk..." en lugar de la frase real).
      parts.push(
        'IDIOMA DEL AUDIO: El audio adjunto está en ESPAÑOL (acento colombiano). ' +
          'Transcribe SIEMPRE en español. NUNCA traduzcas ni interpretes en otro idioma. ' +
          'Si el audio es muy corto o poco claro, marca "ininteligible": true en vez de inventar palabras.',
      );
      parts.push({
        inlineData: {
          data: input.audio.base64,
          mimeType: input.audio.mimeType,
        },
      });
    }

    const result = await this.withModelFallback((modelName) => {
      const model = this.client.getGenerativeModel({ model: modelName });
      return model.generateContent(parts);
    });
    const responseText = result.response
      .text()
      .trim()
      .replace(/```json/g, '')
      .replace(/```/g, '');
    const parsed = JSON.parse(responseText) as RawSchedulingExtraction;
    return {
      transcript: asNullableString(parsed.transcript) ?? input.text ?? null,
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
    const result = await this.withModelFallback((modelName) => {
      const model = this.client.getGenerativeModel({ model: modelName });
      return model.generateContent([systemPrompt, `Pregunta: "${question}"`]);
    });
    return result.response.text().trim();
  }

  async conversar(p: PeticionConversacion): Promise<RespuestaConversacion> {
    let modelo = this.model;
    const result = await this.withModelFallback((modelName) => {
      modelo = modelName;
      // Sin `maxOutputTokens`: en los modelos 2.5 el razonamiento cuenta contra ese
      // tope y una respuesta podría salir vacía. Gemini cachea solo el prefijo
      // repetido de las instrucciones (la parte fija va primero).
      const model = this.client.getGenerativeModel(
        {
          model: modelName,
          systemInstruction: `${p.sistema.fijo}\n\n${p.sistema.variable}`,
          ...(p.json
            ? { generationConfig: { responseMimeType: 'application/json' } }
            : {}),
        },
        { timeout: p.timeoutMs ?? 30_000 },
      );
      return model.generateContent({
        contents: p.turnos.map((t) => ({
          role: t.rol === 'usuario' ? 'user' : 'model',
          parts: t.imagen
            ? [
                {
                  inlineData: {
                    data: t.imagen.base64,
                    mimeType: t.imagen.mimeType,
                  },
                },
                { text: t.texto },
              ]
            : [{ text: t.texto }],
        })),
      });
    });
    const u = result.response.usageMetadata;
    return {
      texto: result.response.text(),
      modelo,
      tokensEntrada: u?.promptTokenCount ?? null,
      tokensSalida: u?.candidatesTokenCount ?? null,
      tokensCache: u?.cachedContentTokenCount ?? null,
    };
  }

  async ping(): Promise<string> {
    const res = await fetch(`${MODELS_URL}/${encodeURIComponent(this.model)}`, {
      headers: { 'x-goog-api-key': this.apiKey },
    });
    if (!res.ok) {
      const err = new Error(
        `Gemini ${res.status}: ${await res.text()}`,
      ) as Error & { status: number };
      err.status = res.status;
      throw err;
    }
    const json = (await res.json()) as { name?: string };
    return json.name?.replace(/^models\//, '') || this.model;
  }

  async mapEntityToCatalog(input: {
    text: string;
    options: CatalogOption[];
    entityKind: string;
  }): Promise<{ id: string | null }> {
    if (!input.options?.length || !input.text?.trim()) return { id: null };
    const result = await this.withModelFallback((modelName) => {
      const model = this.client.getGenerativeModel({ model: modelName });
      return model.generateContent([
        buildCatalogMappingPrompt(input.entityKind, input.options),
        `Texto del paciente: "${input.text}"`,
      ]);
    });
    return parseCatalogMappingResponse(result.response.text());
  }
}
