import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type { MirrorAgentRequest } from './mirror-agent.guard';
import { MirrorAgentGuard } from './mirror-agent.guard';
import { MirrorDispatchService } from './mirror-dispatch.service';
import { MirrorReconciliationService } from './mirror-reconciliation.service';
import { MirrorApplyService } from './mirror-apply.service';
import { MirrorAvailabilityService } from './mirror-availability.service';
import { MirrorCatalogService } from './mirror-catalog.service';
import { MirrorNoticeService } from './mirror-notice.service';
import { MirrorLookupService } from './mirror-lookup.service';
import { MirrorAttentionSummaryService } from './mirror-attention-summary.service';
import { ClinicalHistoryService } from './clinical-history.service';
import { ClinicalCatalogService } from './clinical-catalog.service';
import { ChronicFollowupService } from './chronic-followup.service';
import { MirrorRuralZoneService } from './mirror-rural-zone.service';
import type {
  CatalogoClinicoInput,
  CronicosInput,
  EstadoCatalogosAgente,
  EstadoCronicosAgente,
  EstadoHistoriaAgente,
  EstadoResumenesAgente,
  HistoriaClinicaInput,
  HistoriaClinicaResult,
  ResumenesAtencionInput,
  ResumenesAtencionResult,
} from '@agenia/shared';
import type {
  AckInput,
  AckResult,
  ChangesInput,
  ChangesResult,
  HandshakeInput,
  HandshakeResult,
  HeartbeatInput,
  OutboxEventDto,
  AvailabilityInput,
  AvailabilityResult,
  CatalogInput,
  CatalogResult,
  NoticeRequestDto,
  NoticeRosterInput,
  NoticeRosterResult,
  HisLookupRequestDto,
  HisLookupResultInput,
  HisLookupResultOutput,
  ZonaRuralEstado,
  ZonaRuralLoteInput,
  ZonaRuralLoteResult,
} from './dto/mirror.types';

type AgentRequest = Request & MirrorAgentRequest;

/**
 * Protocolo /mirror/* — el mismo contrato para cualquier driver/hospital.
 * Autenticado por MirrorAgentGuard (token de agente, NO JWT de staff — ver
 * ese archivo). Ningún handler aquí conoce el esquema de un HIS específico.
 */
@Controller('mirror')
@UseGuards(MirrorAgentGuard)
export class MirrorController {
  constructor(
    private readonly dispatch: MirrorDispatchService,
    private readonly reconciliation: MirrorReconciliationService,
    private readonly apply: MirrorApplyService,
    private readonly availability: MirrorAvailabilityService,
    private readonly catalog: MirrorCatalogService,
    private readonly notice: MirrorNoticeService,
    private readonly lookup: MirrorLookupService,
    private readonly resumenes: MirrorAttentionSummaryService,
    private readonly historias: ClinicalHistoryService,
    private readonly cronicos: ChronicFollowupService,
    private readonly catalogosClinicos: ClinicalCatalogService,
    private readonly zonaRural: MirrorRuralZoneService,
  ) {}

  @Post('handshake')
  handshake(
    @Req() req: AgentRequest,
    @Body() body: HandshakeInput,
  ): Promise<HandshakeResult> {
    if (!body?.agentClockIso) {
      throw new BadRequestException('agentClockIso es requerido.');
    }
    const { organizationId, driverKey, driverConfig } = req.mirrorConfig;
    return this.dispatch.handshake(
      organizationId,
      driverKey,
      driverConfig,
      body,
    );
  }

  // GET /mirror/events?cursor=0&limit=100 — long-poll, hasta ~25s de espera.
  @Get('events')
  getEvents(
    @Req() req: AgentRequest,
    @Query('cursor') cursor: string = '0',
    @Query('limit') limit?: string,
  ): Promise<OutboxEventDto[]> {
    const cursorSeq = BigInt(cursor || '0');
    const parsedLimit = limit ? Number(limit) : undefined;
    return this.dispatch.getPendingEvents(
      req.mirrorConfig.organizationId,
      cursorSeq,
      parsedLimit,
    );
  }

  /**
   * POST /mirror/reconcile — el agente sube su instantánea del HIS y el
   * servidor la contrasta con las citas de AgenIA.
   *
   * Va por aquí y no por una conexión directa a la base del hospital porque
   * el HIS no es alcanzable desde la nube por diseño (plan §4.1): solo el
   * agente lo ve, y solo habla HTTPS saliente.
   */
  @Post('reconcile')
  async reconcile(
    @Req() req: AgentRequest,
    @Body() body: { fromIso?: string; toIso?: string; appointments?: unknown },
  ) {
    if (!Array.isArray(body?.appointments)) {
      throw new BadRequestException(
        'appointments debe ser un arreglo con la instantánea del HIS.',
      );
    }
    const from = body.fromIso ? new Date(body.fromIso) : new Date();
    const to = body.toIso
      ? new Date(body.toIso)
      : new Date(Date.now() + 90 * 24 * 3600_000);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      throw new BadRequestException('fromIso/toIso deben ser fechas válidas.');
    }

    return this.reconciliation.reconcile(
      req.mirrorConfig.organizationId,
      body.appointments as never,
      { from, to },
    );
  }

  /**
   * POST /mirror/availability — el agente sube la rejilla de agenda del
   * hospital para una sub-ventana (Fase 2).
   *
   * Cada envío es la foto COMPLETA de esa sub-ventana: el servidor crea lo que
   * falta y borra lo que sobra dentro de ella. Por eso la ventana viaja en el
   * cuerpo y no se infiere de los cupos — una franja sin turnos es información
   * legítima ("ese día el médico no atiende") y debe poder llegar vacía.
   */
  @Post('availability')
  availabilityUpload(
    @Req() req: AgentRequest,
    @Body() body: AvailabilityInput,
  ): Promise<AvailabilityResult> {
    if (!Array.isArray(body?.slots)) {
      throw new BadRequestException('slots debe ser un arreglo.');
    }
    const from = new Date(body?.fromIso ?? '');
    const to = new Date(body?.toIso ?? '');
    if (
      Number.isNaN(from.getTime()) ||
      Number.isNaN(to.getTime()) ||
      from >= to
    ) {
      throw new BadRequestException(
        'fromIso/toIso deben ser fechas válidas y fromIso anterior a toIso.',
      );
    }
    return this.availability.apply(req.mirrorConfig.organizationId, body);
  }

  /**
   * POST /mirror/catalog — el agente sube el catálogo del HIS (médicos,
   * servicios) para que alguien pueda homologarlo.
   *
   * Va por aquí y no por una consulta directa porque la API no alcanza el HIS
   * (plan §4.1). Cada envío es el catálogo COMPLETO de ese tipo: un incremento
   * obligaría a adivinar qué desapareció, y el conjunto de médicos con turnos
   * futuros se mueve día a día.
   */
  @Post('catalog')
  catalogUpload(
    @Req() req: AgentRequest,
    @Body() body: CatalogInput,
  ): Promise<CatalogResult> {
    if (body?.kind !== 'DOCTOR' && body?.kind !== 'SERVICE') {
      throw new BadRequestException("kind debe ser 'DOCTOR' o 'SERVICE'.");
    }
    if (!Array.isArray(body?.entries)) {
      throw new BadRequestException('entries debe ser un arreglo.');
    }
    return this.catalog.upload(req.mirrorConfig.organizationId, body);
  }

  /**
   * GET /mirror/rural-zone/state — 🌾 sábados solo para la zona rural: ¿la
   * clínica quiere la lista de pacientes rurales, y cuándo llegó la última?
   */
  @Get('rural-zone/state')
  ruralZoneState(@Req() req: AgentRequest): Promise<ZonaRuralEstado> {
    return this.zonaRural.estado(req.mirrorConfig.organizationId);
  }

  /**
   * POST /mirror/rural-zone — un lote de la lista de documentos de pacientes
   * con zona de residencia rural. El último lote del envío reemplaza la lista
   * (ver MirrorRuralZoneService).
   */
  @Post('rural-zone')
  ruralZoneUpload(
    @Req() req: AgentRequest,
    @Body() body: ZonaRuralLoteInput,
  ): Promise<ZonaRuralLoteResult> {
    return this.zonaRural.recibirLote(req.mirrorConfig.organizationId, body);
  }

  /**
   * GET /mirror/notice-requests — avisos masivos, Fase 2 (fuente espejo).
   * EXCLUSIVO del driver cnt-sanvicente-anserma — ver
   * docs/drivers/cnt-sanvicente-anserma/PLAN_AVISOS_MASIVOS.md §5.
   *
   * El agente pregunta cada ~30 s si hay una petición pendiente ("tráeme
   * las citas del Dr. X entre el 25 y el 26", creada desde la pantalla).
   * Con la función apagada para la clínica responde lista VACÍA (no hay nada
   * que hacer), no 403: el agente la sondea igual cada 30 s y un error en cada
   * vuelta llenaba el journal de la VM. La escritura (`notice-roster`) sí
   * responde 403.
   */
  @Get('notice-requests')
  getNoticeRequests(@Req() req: AgentRequest): Promise<NoticeRequestDto[]> {
    const { organizationId, driverKey } = req.mirrorConfig;
    return this.notice.getPendingRequests(organizationId, driverKey);
  }

  /**
   * POST /mirror/notice-roster — el driver responde con lo que encontró
   * para esa petición. Puebla el lote con la misma semántica idempotente
   * que el CSV/Excel de Fase 1 (§3.3.4).
   */
  @Post('notice-roster')
  applyNoticeRoster(
    @Req() req: AgentRequest,
    @Body() body: NoticeRosterInput,
  ): Promise<NoticeRosterResult> {
    if (!body?.requestId || !Array.isArray(body?.candidates)) {
      throw new BadRequestException(
        'requestId y candidates (arreglo) son obligatorios.',
      );
    }
    const { organizationId, driverKey } = req.mirrorConfig;
    return this.notice.applyRoster(organizationId, driverKey, body);
  }

  /**
   * GET /mirror/lookup-requests — consulta en vivo al HIS (rastreo de paciente,
   * Fase 2; docs/PLAN_RASTREO_PACIENTE.md §7). El agente pregunta cada pocos
   * segundos si alguien pidió "¿qué tiene el HIS de este paciente?". Con el
   * interruptor de la clínica apagado responde `[]`, no un error.
   */
  @Get('lookup-requests')
  getLookupRequests(@Req() req: AgentRequest): Promise<HisLookupRequestDto[]> {
    return this.lookup.getPendingRequests(req.mirrorConfig.organizationId);
  }

  /**
   * POST /mirror/lookup-result — el agente responde una petición: las citas que
   * encontró, o `error` / `unsupported` si no pudo. El servidor decide qué se
   * guarda (enmascara terceros, descarta lo que no se pidió).
   */
  @Post('lookup-result')
  applyLookupResult(
    @Req() req: AgentRequest,
    @Body() body: HisLookupResultInput,
  ): Promise<HisLookupResultOutput> {
    if (typeof body?.requestId !== 'string' || body.requestId === '') {
      throw new BadRequestException('requestId es obligatorio.');
    }
    return this.lookup.applyResult(req.mirrorConfig.organizationId, body);
  }

  /**
   * GET /mirror/attention-summaries/state — resumen de la atención
   * (docs/PLAN_RESUMEN_ATENCION.md §3.11). El agente pregunta en cada vuelta si
   * debe leer la historia clínica, desde qué historia y de qué servicios. Con
   * «Leer del hospital» apagado (el estado al desplegar) responde `leer: false`
   * y el agente no toca el HIS.
   */
  @Get('attention-summaries/state')
  getAttentionSummaryState(
    @Req() req: AgentRequest,
  ): Promise<EstadoResumenesAgente> {
    return this.resumenes.estadoParaElAgente(req.mirrorConfig.organizationId);
  }

  /**
   * POST /mirror/attention-summaries — el agente sube los resúmenes que leyó y
   * hasta dónde llegó. Con la lectura apagada responde 403: nada clínico entra
   * con el interruptor apagado.
   */
  @Post('attention-summaries')
  receiveAttentionSummaries(
    @Req() req: AgentRequest,
    @Body() body: ResumenesAtencionInput,
  ): Promise<ResumenesAtencionResult> {
    return this.resumenes.recibirLote(req.mirrorConfig.organizationId, body);
  }

  /**
   * GET /mirror/clinical-history/state — historia clínica para el médico
   * (docs/PLAN_ATENCION_MEDICA.md, Fase 1). Qué pacientes leer; apagada, ninguno.
   */
  @Get('clinical-history/state')
  getClinicalHistoryState(
    @Req() req: AgentRequest,
  ): Promise<EstadoHistoriaAgente> {
    return this.historias.estadoParaElAgente(req.mirrorConfig.organizationId);
  }

  /** POST /mirror/clinical-history — 403 con la lectura apagada. */
  @Post('clinical-history')
  receiveClinicalHistory(
    @Req() req: AgentRequest,
    @Body() body: HistoriaClinicaInput,
  ): Promise<HistoriaClinicaResult> {
    return this.historias.recibir(req.mirrorConfig.organizationId, body);
  }

  /**
   * GET /mirror/chronic-followup/state — seguimiento de crónicos
   * (docs/PLAN_CRONICOS.md). A quiénes consultar; sin listados, a nadie.
   */
  @Get('chronic-followup/state')
  getChronicFollowupState(
    @Req() req: AgentRequest,
  ): Promise<EstadoCronicosAgente> {
    return this.cronicos.estadoParaElAgente(req.mirrorConfig.organizationId);
  }

  /** POST /mirror/chronic-followup */
  @Post('chronic-followup')
  receiveChronicFollowup(
    @Req() req: AgentRequest,
    @Body() body: CronicosInput,
  ): Promise<{ guardados: number; rechazados: number }> {
    return this.cronicos.recibir(req.mirrorConfig.organizationId, body);
  }

  /**
   * GET /mirror/clinical-catalogs/state — catálogos para la atención médica
   * (docs/PLAN_ATENCION_MEDICA.md, Fase 2). Sin médicos en ensayo, ninguno.
   */
  @Get('clinical-catalogs/state')
  getClinicalCatalogsState(
    @Req() req: AgentRequest,
  ): Promise<EstadoCatalogosAgente> {
    return this.catalogosClinicos.estadoParaElAgente(
      req.mirrorConfig.organizationId,
    );
  }

  /** POST /mirror/clinical-catalogs — 403 sin médicos en ensayo. */
  @Post('clinical-catalogs')
  receiveClinicalCatalog(
    @Req() req: AgentRequest,
    @Body() body: CatalogoClinicoInput,
  ): Promise<{ recibidos: number }> {
    return this.catalogosClinicos.recibir(
      req.mirrorConfig.organizationId,
      body,
    );
  }

  @Post('ack')
  ack(@Req() req: AgentRequest, @Body() body: AckInput): Promise<AckResult> {
    // `seqs` puede venir vacío si TODO el lote falló (ver failedSeqs) o si
    // todo el lote era de un tipo que el driver no espeja (skippedSeqs) — lo
    // único inválido es que ninguno de los tres venga como arreglo.
    const esArreglo = (v: unknown) => v === undefined || Array.isArray(v);
    const hasSeqs = Array.isArray(body?.seqs);
    if (
      !hasSeqs ||
      !esArreglo(body?.failedSeqs) ||
      !esArreglo(body?.skippedSeqs) ||
      !esArreglo(body?.failures)
    ) {
      throw new BadRequestException(
        'seqs, failedSeqs, skippedSeqs y failures (si vienen) deben ser arreglos.',
      );
    }
    // 🚨 Olvidar skippedSeqs aquí bloqueaba el lote entero: un tick en el que
    // lo único pendiente era un evento SLOT mandaba un ack legítimo y recibía
    // un 400, así que el evento nunca se cerraba y el agente entraba en modo
    // seguro. No lo vio ningún test unitario — el cliente HTTP estaba
    // mockeado. Lo encontró el agente corriendo de verdad en la VM.
    if (
      body.seqs.length === 0 &&
      !body.failedSeqs?.length &&
      !body.skippedSeqs?.length &&
      !body.failures?.length
    ) {
      throw new BadRequestException(
        'Debe reportar al menos un seq exitoso, fallido u omitido.',
      );
    }
    return this.dispatch.ack(req.mirrorConfig.organizationId, body);
  }

  @Post('changes')
  applyChanges(
    @Req() req: AgentRequest,
    @Body() body: ChangesInput,
  ): Promise<ChangesResult> {
    if (!Array.isArray(body?.events)) {
      throw new BadRequestException('events debe ser un arreglo.');
    }
    return this.apply.applyBatch(req.mirrorConfig.organizationId, body.events);
  }

  @Post('heartbeat')
  async heartbeat(
    @Req() req: AgentRequest,
    @Body() body: HeartbeatInput,
  ): Promise<{ ok: true }> {
    const { organizationId, driverKey } = req.mirrorConfig;
    await this.dispatch.heartbeat(organizationId, driverKey, body ?? {});
    return { ok: true };
  }
}
