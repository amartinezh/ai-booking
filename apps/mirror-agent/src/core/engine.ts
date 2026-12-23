import type {
  AgentVersionInfo,
  CanonicalChangeEvent,
  HandshakeInput,
  OutboxEventDto,
  ReconcileResult,
  AvailabilityResult,
  ResumenAtencionHis,
  ResumenesAtencionResult,
} from '@agenia/shared';
import {
  LIMITES_CATALOGO,
  LIMITES_HISTORIA_CLINICA,
  LIMITES_RESUMEN_ATENCION,
  lotesDeHistorias,
  validarHistoriaClinica,
  LIMITES_ZONA_RURAL,
  validarConsultaHis,
} from '@agenia/shared';
import type { MirrorApiClient } from './mirror-api-client';
import type { DriverResult, HisDriver } from './driver.interface';
import {
  isAppointmentImportCapable,
  isAttentionSummaryCapable,
  isClinicalCatalogCapable,
  isChronicFollowupCapable,
  isPatientHistoryCapable,
  isNoticeRosterCapable,
  isPatientLookupCapable,
  isRuralZoneCapable,
} from './driver.interface';
import type { AgentStateStore } from './agent-state-store';

/** Lo que pasó con las citas que la reconciliación pidió traer. */
export interface CitasTraidas {
  pedidas: number;
  /** Las que seguían vigentes en el HIS y se subieron como altas. */
  enviadas: number;
  aplicadas: number;
  errores: number;
  /** Si no se pudieron leer o subir. */
  fallo?: string;
}

/**
 * Por qué un evento no se pudo aplicar. Se devuelve en vez de loguearse aquí
 * dentro: `core/` no decide cómo se reporta un error (consola, archivo,
 * heartbeat) — eso es del proceso que lo envuelve, y así los tests pueden
 * afirmar sobre el motivo sin espiar la consola.
 */
export interface EventFailure {
  seq: string;
  eventId: string;
  message: string;
  /** true si el driver lanzó una excepción en vez de devolver {success:false}. */
  threw?: boolean;
  /** El HIS rechazó la cita de forma definitiva (ver DriverResult.rechazoDelHis). */
  rechazoDelHis?: boolean;
}

/**
 * Motor genérico del agente — el mismo para cualquier driver. Orquesta las
 * dos direcciones del espejo llamando SIEMPRE a través del contrato
 * `HisDriver` y del `MirrorApiClient`; nunca conoce el esquema de un HIS
 * específico. Ver docs/PLAN_ESPEJO_HOSPITAL.md §5.1d/§5.2.
 *
 * Los métodos están deliberadamente separados (en vez de un único `run()`
 * monolítico) para poder probar cada dirección del espejo sin red real ni
 * temporizadores — `run()` es solo el wiring que los llama en bucle.
 */
export class MirrorEngine {
  constructor(
    private readonly api: MirrorApiClient,
    private readonly driver: HisDriver,
    private readonly state: AgentStateStore,
    private readonly driverVersion: string,
    // 🏷️ Con qué archivo corre (version-agente.ts). Opcional: sin él no se reporta.
    private readonly agentVersion?: AgentVersionInfo,
  ) {}

  /**
   * Contrasta lo que el HIS tiene HOY contra lo que AgenIA cree tener.
   *
   * Es la capa 5 de las seis defensas del plan (§6) y la única que detecta
   * deriva silenciosa. Las otras cinco protegen cada evento por separado y no
   * ven el caso en que todo pareció ir bien y aun así los dos sistemas no
   * coinciden: un cambio ocurrido mientras el agente estaba caído, una fila
   * que alguien tocó a mano en el HIS, un trigger que no estaba puesto.
   *
   * El servidor no puede hacerlo solo: el HIS no es alcanzable desde la nube
   * por diseño, así que la instantánea la sube el agente.
   */
  async reconcile(window: {
    from: Date;
    to: Date;
  }): Promise<ReconcileResult & { traidas?: CitasTraidas }> {
    const appointments = await this.driver.snapshotAppointments(window);
    const result = await this.api.reconcile({
      fromIso: window.from.toISOString(),
      toIso: window.to.toISOString(),
      appointments,
    });
    const pedidas = result.toImport ?? [];
    if (pedidas.length === 0 || !isAppointmentImportCapable(this.driver)) {
      return result;
    }
    // 🩺 Las citas que el servidor quiere y no tiene (las que el hospital agendó
    // antes de homologar a su médico): se suben como altas. Un fallo aquí no
    // invalida la reconciliación, que ya quedó registrada en el servidor.
    try {
      const events = await this.driver.importAppointments(pedidas);
      const r =
        events.length > 0 ? await this.api.pushChanges({ events }) : undefined;
      return {
        ...result,
        traidas: {
          pedidas: pedidas.length,
          enviadas: events.length,
          aplicadas: r?.applied ?? 0,
          errores: r?.errors ?? 0,
        },
      };
    } catch (error: unknown) {
      return {
        ...result,
        traidas: {
          pedidas: pedidas.length,
          enviadas: 0,
          aplicadas: 0,
          errores: 0,
          fallo: error instanceof Error ? error.message : String(error),
        },
      };
    }
  }

  /**
   * Sube la agenda del hospital para una sub-ventana (Fase 2).
   *
   * Va por sub-ventanas —normalmente un día— y no de una sola vez porque cada
   * envío es la foto COMPLETA de su franja: el servidor borra lo que ya no
   * esté. Trocear por día mantiene esa semántica sin que el servidor tenga que
   * guardar estado entre páginas, y hace que una franja vacía siga siendo
   * información legítima ("ese día no hay turnos").
   */
  async syncAvailability(window: {
    from: Date;
    to: Date;
  }): Promise<AvailabilityResult> {
    const slots = await this.driver.fetchAvailability(window);
    return this.api.uploadAvailability({
      fromIso: window.from.toISOString(),
      toIso: window.to.toISOString(),
      slots: slots.map((s) => ({
        doctorExternalKey: s.doctorExternalKey,
        startTimeIso: s.startTimeIso,
        endTimeIso: s.endTimeIso,
        occupied: s.occupied === true,
      })),
    });
  }

  /**
   * Sube el catálogo del HIS para que alguien pueda homologarlo.
   *
   * Es lo que destraba `MirrorEntityMap`: sin esas equivalencias no se genera
   * un solo cupo ni sale ni entra una sola cita, y hasta ahora nadie las
   * escribía. El servidor no puede leer el catálogo por su cuenta — la API no
   * alcanza el HIS (plan §4.1) — así que lo trae el agente.
   *
   * No hace falta que corra seguido: un médico nuevo del hospital no aparece
   * cada minuto. Pero sí periódicamente, porque el conjunto se mueve.
   */
  async syncCatalog(): Promise<
    { kind: string; created: number; homologated: number; total: number }[]
  > {
    const resultados = [];
    for (const kind of ['DOCTOR', 'SERVICE'] as const) {
      const entries = await this.driver.fetchCatalog(kind);
      const r = await this.api.uploadCatalog({ kind, entries });
      resultados.push({
        kind,
        created: r.created,
        homologated: r.homologated,
        total: entries.length,
      });
    }
    return resultados;
  }

  /**
   * 🌾 Sábados solo para la zona rural (2026-11-19): manda la lista de
   * documentos de pacientes con zona de residencia rural.
   *
   * Pregunta primero: si la clínica no encendió la regla, no lee el HIS ni
   * manda nada (`apagado`); si la última lista completa llegó hace menos de
   * `LIMITES_ZONA_RURAL.CADA_MS`, tampoco (`reciente`). Si no, la lee una vez y
   * la manda en lotes con el mismo inicio; el último lote le dice al servidor
   * que reemplace la lista. Un fallo a la mitad deja la lista anterior en pie.
   */
  async syncRuralZone(ahora: Date = new Date()): Promise<{
    skipped: boolean;
    apagado?: boolean;
    reciente?: boolean;
    enviados?: number;
    total?: number;
    conservada?: boolean;
  }> {
    if (!isRuralZoneCapable(this.driver)) return { skipped: true };
    const estado = await this.api.getRuralZoneState();
    if (!estado.pedir) return { skipped: false, apagado: true };
    if (
      estado.ultimaIso &&
      ahora.getTime() - new Date(estado.ultimaIso).getTime() <
        LIMITES_ZONA_RURAL.CADA_MS
    ) {
      return { skipped: false, reciente: true };
    }

    const documentos = await this.driver.fetchRuralPatientDocuments();
    const inicioIso = ahora.toISOString();
    const lotes: string[][] = [];
    for (let i = 0; i < documentos.length; i += LIMITES_ZONA_RURAL.LOTE) {
      lotes.push(documentos.slice(i, i + LIMITES_ZONA_RURAL.LOTE));
    }
    // Aun sin documentos se manda un lote final vacío: el servidor decide (y
    // conserva la lista anterior, porque eso huele a una lectura rota).
    if (lotes.length === 0) lotes.push([]);

    let enviados = 0;
    let ultimo: Awaited<ReturnType<MirrorApiClient['pushRuralZoneBatch']>> = {
      aceptados: 0,
    };
    for (let i = 0; i < lotes.length; i++) {
      ultimo = await this.api.pushRuralZoneBatch({
        inicioIso,
        documentos: lotes[i],
        ultimo: i === lotes.length - 1,
      });
      if (ultimo.ignorado) return { skipped: false, apagado: true };
      enviados += lotes[i].length;
    }
    return {
      skipped: false,
      enviados,
      total: ultimo.total,
      ...(ultimo.conservada ? { conservada: true } : {}),
    };
  }

  /**
   * Avisos masivos, Fase 2 (fuente espejo) — EXCLUSIVO del driver
   * cnt-sanvicente-anserma. Ver
   * docs/drivers/cnt-sanvicente-anserma/PLAN_AVISOS_MASIVOS.md §5.
   *
   * Bajo demanda, no réplica continua: solo pregunta si hay peticiones
   * ("tráeme las citas del Dr. X entre el 25 y el 26") y, si las hay, las
   * resuelve UNA POR UNA — un fallo con un médico no debe impedir que las
   * demás peticiones de esta vuelta se resuelvan igual (mismo criterio que
   * `recorrerAgenda`: un día malo no tumba el barrido completo).
   *
   * `skipped: true` cuando el driver activo NO implementa avisos masivos —
   * no es un error, es "este driver no hace esto" (ver
   * `isNoticeRosterCapable`). El motor genérico sigue sin saber que esta
   * función existe salvo por esta comprobación estructural.
   */
  async syncNoticeRequests(): Promise<{
    skipped: boolean;
    processed: number;
    errores: number;
    primerError?: string;
  }> {
    if (!isNoticeRosterCapable(this.driver)) {
      return { skipped: true, processed: 0, errores: 0 };
    }

    const requests = await this.api.getPendingNoticeRequests();
    let processed = 0;
    let errores = 0;
    let primerError: string | undefined;

    for (const req of requests) {
      try {
        const candidates = await this.driver.fetchNoticeRoster({
          doctorExternalKey: req.doctorExternalKey,
          fromIso: req.fromIso,
          toIso: req.toIso,
        });
        await this.api.pushNoticeRoster({
          requestId: req.requestId,
          candidates,
        });
        processed++;
      } catch (error) {
        errores++;
        if (!primerError) {
          primerError = error instanceof Error ? error.message : String(error);
        }
      }
    }

    return { skipped: false, processed, errores, primerError };
  }

  /**
   * Consulta en vivo al HIS (rastreo de paciente, Fase 2; plan §7). Un
   * funcionario está mirando la pantalla mientras esto corre.
   *
   * A diferencia de los avisos, AQUÍ SE REPORTA EL FALLO AL SERVIDOR: quien pidió
   * la consulta está esperando y la pantalla se rinde a los 30 s; un error que
   * solo queda en el log del agente la deja esperando lo mismo que si el agente
   * estuviera caído. Con el error, la pantalla lo dice en segundos.
   *
   * Cada petición se valida ANTES de tocar el HIS, aunque el servidor ya lo haya
   * hecho: un agente que ejecuta sin mirar lo que le mandan es un agente que se
   * puede usar para consultar cualquier cosa.
   *
   * `skipped: true` si el driver activo no implementa la consulta (no es un
   * error: "este hospital no hace esto") — y ni siquiera se le pregunta a la API.
   */
  async syncLookupRequests(): Promise<{
    skipped: boolean;
    processed: number;
    errores: number;
    primerError?: string;
  }> {
    if (!isPatientLookupCapable(this.driver)) {
      return { skipped: true, processed: 0, errores: 0 };
    }

    const requests = await this.api.getPendingLookupRequests();
    let processed = 0;
    let errores = 0;
    let primerError: string | undefined;

    for (const req of requests) {
      try {
        const invalida = validarConsultaHis(req);
        if (invalida) throw new Error(`Petición inválida: ${invalida}`);

        const { appointments, truncated, unreadableSlots } =
          await this.driver.lookupAppointments(req);
        await this.api.pushLookupResult({
          requestId: req.requestId,
          appointments,
          truncated,
          unreadableSlots,
        });
        processed++;
      } catch (error) {
        errores++;
        const mensaje = error instanceof Error ? error.message : String(error);
        primerError ??= mensaje;
        // Que el aviso del error falle tampoco puede tumbar la vuelta: la
        // petición simplemente expirará en el servidor.
        await this.api
          .pushLookupResult({
            requestId: req.requestId,
            appointments: [],
            error: mensaje,
          })
          .catch(() => undefined);
      }
    }

    return { skipped: false, processed, errores, primerError };
  }

  /**
   * Una vuelta del resumen de la atención (docs/PLAN_RESUMEN_ATENCION.md).
   *
   * El servidor decide si se lee (`leer`), desde qué historia y de qué
   * servicios. Con la lectura apagada —el estado al desplegar— esta vuelta no
   * toca el HIS: cuesta una pregunta a AgenIA. Si algo falla, lanza y el cursor
   * del servidor no se mueve, así que la vuelta siguiente reintenta lo mismo.
   */
  async syncAttentionSummaries(ahora: Date = new Date()): Promise<{
    skipped: boolean;
    apagado: boolean;
    leidos: number;
    nuevos: number;
    actualizados: number;
    rechazados: number;
    /** D10: historias que se volvieron a leer en esta vuelta, y cuántas traían cambios. */
    releidos: number;
    releidosConCambios: number;
    primerRechazo?: string;
  }> {
    const vacio = {
      leidos: 0,
      nuevos: 0,
      actualizados: 0,
      rechazados: 0,
      releidos: 0,
      releidosConCambios: 0,
    };
    if (!isAttentionSummaryCapable(this.driver)) {
      return { skipped: true, apagado: false, ...vacio };
    }
    const estado = await this.api.getAttentionSummaryState();
    if (!estado.leer || estado.servicios.length === 0) {
      return { skipped: false, apagado: true, ...vacio };
    }

    // Se mide cada consulta al HIS: cerrar la Fase 1 exige saber cuánto pesa.
    const t0 = performance.now();
    const { numeros, cursor } = await this.driver.detectFinishedAttentions({
      desde: estado.cursor,
      hasta: new Date(ahora.getTime() - estado.calmaMinutos * 60_000),
      inicio: new Date(
        ahora.getTime() -
          LIMITES_RESUMEN_ATENCION.horasHaciaAtrasAlEmpezar * 3_600_000,
      ),
      servicios: estado.servicios,
      limite: estado.maxPorLote,
    });
    const detectarMs = performance.now() - t0;

    // Nada nuevo: el cursor se queda donde está, pero la consulta se midió y
    // se reporta. La primera vez, sin cursor todavía, no hay qué reportar.
    const nextCursor = cursor ?? estado.cursor;
    if (nextCursor === null) {
      return { skipped: false, apagado: false, ...vacio };
    }

    const t1 = performance.now();
    const resumenes =
      numeros.length > 0
        ? await this.driver.fetchAttentionSummaries(
            numeros,
            estado.camposPlantilla,
          )
        : [];
    const leerMs = numeros.length > 0 ? performance.now() - t1 : 0;

    // También sin resúmenes se sube: así el cursor pasa las filas que no eran
    // atenciones y la vuelta siguiente no las vuelve a mirar.
    const r = await this.api.pushAttentionSummaries({
      resumenes,
      nextCursor,
      medicion: {
        detectarMs: Math.round(detectarMs),
        leerMs: Math.round(leerMs),
        historias: resumenes.length,
      },
    });

    // D10, relectura (2026-11-19): las historias que la API pide volver a leer
    // (un día después de la primera lectura) traen lo que el médico agregó o
    // corrigió. Van aparte, después de las nuevas: si fallan, las nuevas ya
    // subieron. Se suben con `releidos` aunque el HIS ya no devuelva alguna,
    // para que no se pidan otra vez.
    const releer = (estado.releer ?? [])
      .filter((n) => /^\d+$/.test(n))
      .slice(0, LIMITES_RESUMEN_ATENCION.maxRelecturaPorVuelta);
    let releidos: ResumenAtencionHis[] = [];
    let r2: ResumenesAtencionResult | null = null;
    if (releer.length > 0) {
      releidos = await this.driver.fetchAttentionSummaries(
        releer,
        estado.camposPlantilla,
      );
      r2 = await this.api.pushAttentionSummaries({
        resumenes: releidos,
        nextCursor,
        releidos: releer,
      });
    }

    const rechazos = [...r.rechazados, ...(r2?.rechazados ?? [])];
    return {
      skipped: false,
      apagado: false,
      leidos: resumenes.length,
      nuevos: r.nuevos,
      actualizados: r.actualizados,
      rechazados: rechazos.length,
      releidos: releidos.length,
      releidosConCambios: r2?.actualizados ?? 0,
      primerRechazo: rechazos[0]
        ? `historia ${rechazos[0].numero ?? '?'}: ${rechazos[0].motivo}`
        : undefined,
    };
  }

  /**
   * Una vuelta de la historia clínica para el médico (docs/PLAN_ATENCION_MEDICA.md,
   * Fase 1). El servidor dice de qué pacientes; apagada (así nace), no toca el HIS.
   *
   * Un paciente que falla no frena a los demás: queda sin marcar como «al día»
   * y se reintenta en la vuelta siguiente.
   */
  async syncClinicalHistory(): Promise<{
    skipped: boolean;
    pacientes: number;
    nuevas: number;
    actualizadas: number;
    rechazadas: number;
    fallidos: number;
    /** Sin documento ni contenido: va a la consola del agente. */
    primerProblema?: string;
  }> {
    const r = {
      skipped: false,
      pacientes: 0,
      nuevas: 0,
      actualizadas: 0,
      rechazadas: 0,
      fallidos: 0,
      primerProblema: undefined as string | undefined,
    };
    if (!isPatientHistoryCapable(this.driver)) return { ...r, skipped: true };
    const estado = await this.api.getClinicalHistoryState();
    if (!estado.leer) return r;

    for (const p of estado.pacientes) {
      try {
        const leidas = await this.driver.fetchPatientHistory({
          documento: p.documento,
          desde: p.desde,
          limite: LIMITES_HISTORIA_CLINICA.maxPorPaciente,
        });
        // Una inválida (p. ej. enorme) no puede tumbar el envío entero.
        const buenas = leidas.filter((h) => {
          const motivo = validarHistoriaClinica(h);
          if (motivo) {
            r.rechazadas++;
            r.primerProblema ??= `historia ${h.resumen.historia.numero}: ${motivo}`;
          }
          return !motivo;
        });
        const lotes = lotesDeHistorias(buenas);
        // Sin historias también se avisa: el paciente queda «al día, sin historias».
        if (lotes.length === 0) lotes.push([]);
        for (const [i, historias] of lotes.entries()) {
          const x = await this.api.pushClinicalHistory({
            pacienteId: p.pacienteId,
            historias,
            completo: i === lotes.length - 1,
          });
          r.nuevas += x.nuevas;
          r.actualizadas += x.actualizadas;
          r.rechazadas += x.rechazadas.length;
          if (x.rechazadas[0])
            r.primerProblema ??= `historia ${x.rechazadas[0].numero ?? '?'}: ${x.rechazadas[0].motivo}`;
        }
        r.pacientes++;
      } catch (error) {
        r.fallidos++;
        r.primerProblema ??=
          error instanceof Error ? error.message : String(error);
      }
    }
    return r;
  }

  /**
   * Una vuelta del seguimiento de crónicos (docs/PLAN_CRONICOS.md). El servidor
   * dice por quiénes preguntar; sin listados cargados, por nadie y no se toca el
   * HIS.
   */
  async syncChronicFollowup(): Promise<{
    consultados: number;
    laboratorioLeido: boolean;
  }> {
    const nada = { consultados: 0, laboratorioLeido: true };
    if (!isChronicFollowupCapable(this.driver)) return nada;
    const estado = await this.api.getChronicFollowupState();
    if (!estado.leer || estado.documentos.length === 0) return nada;
    const leido = await this.driver.fetchChronicFollowup({
      documentos: estado.documentos,
      desde: estado.desde,
    });
    await this.api.pushChronicFollowup(leido);
    return {
      consultados: leido.pacientes.length,
      laboratorioLeido: leido.laboratorioLeido,
    };
  }

  /**
   * Una vuelta de los catálogos para la atención médica
   * (docs/PLAN_ATENCION_MEDICA.md, Fase 2). El servidor dice cuáles toca leer:
   * sin médicos en ensayo, ninguno, y no se toca el HIS. Uno que falla (p. ej.
   * sin permiso) no frena a los demás.
   */
  async syncClinicalCatalogs(ahora: Date = new Date()): Promise<{
    leidos: string[];
    fallidos: string[];
    primerProblema?: string;
  }> {
    const r = {
      leidos: [] as string[],
      fallidos: [] as string[],
      primerProblema: undefined as string | undefined,
    };
    if (!isClinicalCatalogCapable(this.driver)) return r;
    const { leer } = await this.api.getClinicalCatalogsState();
    for (const catalogo of leer) {
      try {
        const renglones = await this.driver.fetchClinicalCatalog(catalogo);
        if (renglones.length === 0) throw new Error('llegó vacío');
        const paso = LIMITES_CATALOGO.porEnvio;
        for (let i = 0; i < renglones.length; i += paso) {
          await this.api.pushClinicalCatalog({
            catalogo,
            corridaIso: ahora.toISOString(),
            renglones: renglones.slice(i, i + paso),
            completo: i + paso >= renglones.length,
          });
        }
        r.leidos.push(`${catalogo} (${renglones.length})`);
      } catch (error) {
        r.fallidos.push(catalogo);
        r.primerProblema ??= `${catalogo}: ${error instanceof Error ? error.message : String(error)}`;
      }
    }
    return r;
  }

  /**
   * El último error del bucle del resumen de la atención (`null` = la última
   * vuelta salió bien). Va en cada latido: sin esto quedaba solo en la consola
   * del agente, en la máquina del hospital.
   */
  private errorDelResumen: string | null = null;

  anotarResultadoDelResumen(error: string | null): void {
    this.errorDelResumen = error ? error.slice(0, 500) : null;
  }

  async handshake(): Promise<void> {
    const input: HandshakeInput = {
      driverVersion: this.driverVersion,
      agentClockIso: new Date().toISOString(),
      ...(this.agentVersion ? { agentVersion: this.agentVersion } : {}),
    };
    const result = await this.api.handshake(input);
    await this.driver.connect(
      result.driverConfig as Record<string, unknown>,
      result.mappingJson,
    );
  }

  /**
   * AgenIA → HIS: trae eventos pendientes del outbox, los traduce y se los
   * pasa al driver. Idempotente por partida doble: el `event_id` ya visto
   * localmente NO se reintenta (aunque el servidor lo reenvíe), y cada
   * resultado se reporta explícitamente (ack o failedSeq) — nunca se deja
   * un evento en el limbo. Ver plan §6.
   */
  async pullAndApplyOutboxEvents(limit?: number): Promise<{
    applied: number;
    skippedIdempotent: number;
    skippedUnsupported: number;
    failed: number;
    failures: EventFailure[];
  }> {
    const cursor = await this.state.getOutboxCursor();
    const events = await this.api.getPendingEvents(cursor, limit);
    if (events.length === 0) {
      return {
        applied: 0,
        skippedIdempotent: 0,
        skippedUnsupported: 0,
        failed: 0,
        failures: [],
      };
    }

    const acked: string[] = [];
    const failed: string[] = [];
    const skipped: string[] = [];
    const failures: EventFailure[] = [];
    let applied = 0;
    let skippedIdempotent = 0;

    for (const dto of events) {
      // ⚠️ TODO el cuerpo va dentro del try. Un driver puede LANZAR en vez de
      // devolver {success:false} — es exactamente lo que hace hoy el único
      // driver real con sus métodos de escritura aún sin implementar. Sin
      // este catch la excepción salía de este método entero y se llevaba por
      // delante el `api.ack()` de más abajo: ningún seq se reportaba, el
      // contador de intentos del servidor no subía NUNCA, y el evento se
      // reintentaba para siempre sin llegar jamás a dead-letter ni a una
      // alerta. Es la capa 3 del plan §6: un evento que falla bloquea solo su
      // entidad, nunca la cola completa.
      try {
        if (await this.state.hasAppliedLocally(dto.eventId)) {
          skippedIdempotent++;
          acked.push(dto.seq);
          continue;
        }

        const result = await this.applyOutboxEvent(dto);
        if (result.success) {
          await this.state.markAppliedLocally(dto.eventId);
          acked.push(dto.seq);
          applied++;
        } else if (result.unsupported) {
          // Este driver no espeja ese tipo de entidad y no lo hará por
          // reintentarlo. Se resuelve como "saltado", no como fallo: si
          // entrara por failedSeqs quemaría sus diez intentos y acabaría en
          // dead-letter, dejando el monitor en rojo permanente por una
          // decisión de diseño.
          skipped.push(dto.seq);
        } else {
          // No se marca aplicado ni se hace ack — el evento sigue pendiente
          // en el servidor y se reintentará en el próximo pull. El servidor
          // lleva la cuenta de intentos vía failedSeqs (plan §6, capa 4).
          failed.push(dto.seq);
          failures.push({
            seq: dto.seq,
            eventId: dto.eventId,
            message: result.message ?? 'rechazado por el driver, sin detalle',
            ...(result.rechazoDelHis ? { rechazoDelHis: true } : {}),
          });
        }
      } catch (error) {
        failed.push(dto.seq);
        failures.push({
          seq: dto.seq,
          eventId: dto.eventId,
          message: error instanceof Error ? error.message : String(error),
          threw: true,
        });
      }
    }

    if (acked.length > 0 || failed.length > 0 || skipped.length > 0) {
      await this.api.ack({
        seqs: acked,
        // Se manda la lista de siempre Y la misma con el motivo. `failedSeqs`
        // es la que entienden todas las versiones de la API; `failures` la
        // completa con el porqué (el rechazo del HIS, el dato que faltaba), que
        // antes solo quedaba en el journal de esta VM: saber por qué un evento
        // cayó a dead-letter exigía entrar por SSH. Un servidor que aún no
        // conoce `failures` simplemente lo ignora.
        failedSeqs: failed,
        skippedSeqs: skipped,
        failures: failures.map((f) => ({
          seq: f.seq,
          error: f.message,
          ...(f.rechazoDelHis ? { rechazoDelHis: true } : {}),
        })),
      });
    }

    const maxSeq = events[events.length - 1].seq;
    await this.state.setOutboxCursor(maxSeq);

    return {
      applied,
      skippedIdempotent,
      skippedUnsupported: skipped.length,
      failed: failed.length,
      failures,
    };
  }

  private async applyOutboxEvent(dto: OutboxEventDto): Promise<DriverResult> {
    // 🛑 Homologación incompleta: se rechaza ANTES de llamar al driver.
    //
    // Sin esto, un evento cuyo médico no está homologado llegaría al driver
    // con `doctorExternalKey` vacío y produciría una cita a medias en el HIS
    // — sin médico, o con una cadena vacía donde va su código. Es el riesgo
    // número uno de la tabla del plan (§12): una fila "cruda" que la
    // aplicación del hospital no sabe mostrar. Un fallo explícito, que sube
    // el contador de intentos y acaba en dead-letter con su motivo, es
    // infinitamente preferible a una cita rota en la agenda de un médico.
    //
    // La comprobación vive aquí, en el motor genérico, y no en el driver: es
    // el mismo criterio para cualquier HIS.
    const missing = dto.context?.missingMappings;
    if (missing && missing.length > 0) {
      return {
        success: false,
        message:
          `homologación incompleta, no se toca el HIS: falta ${missing.join(', ')}. ` +
          `Revisa MirrorEntityMap para esta organización.`,
      };
    }

    if (dto.entityType !== 'APPOINTMENT') {
      // 🚧 Fase 2+: espejar SLOT/DOCTOR/PATIENT/SERVICE/EPS hacia el HIS
      // depende del modelo de disponibilidad de cada driver (ver plan
      // §5.3/§5.4) — no se adivina aquí. La cita SÍ se implementa porque es
      // el flujo central que valida el motor de punta a punta en Fase 1.
      return {
        success: false,
        unsupported: true,
        message: `${dto.entityType} aún no soportado (Fase 2+)`,
      };
    }

    const canonical = translateOutboxAppointment(dto);

    switch (dto.op) {
      case 'INSERT':
        return this.driver.createAppointment(canonical);

      // Borrado físico de la fila. Hoy AgenIA no borra citas (cancelar es
      // cambiar el estado), pero si algún día lo hiciera, para el HIS sigue
      // siendo una cancelación.
      case 'DELETE':
        return this.driver.cancelAppointment(canonical);

      // ⚠️ UPDATE no es una sola cosa, y tratarlo como si lo fuera era un
      // defecto grave: AgenIA modela la CANCELACIÓN como un cambio de estado,
      // no como un DELETE, así que toda cancelación llegaba aquí y se enviaba
      // al HIS como una actualización de asistencia. El hospital nunca se
      // enteraba y el cupo seguía vendido en su agenda.
      case 'UPDATE': {
        if (canonical.payload.status === 'CANCELLED') {
          return this.driver.cancelAppointment({ ...canonical, op: 'CANCEL' });
        }
        // El cupo cambió: es un reagendamiento. Cada HIS decide cómo lo hace.
        if (
          canonical.payload.previousStartTimeIso &&
          canonical.payload.previousStartTimeIso !==
            canonical.payload.startTimeIso
        ) {
          return this.driver.rescheduleAppointment(canonical);
        }
        // Ni cancelación ni reagendamiento: lo único que queda es un cambio
        // de asistencia. Escribir asistencia hacia el HIS está DECIDIDO EN
        // CONTRA, no "pendiente" — la marca el hospital en su propia
        // aplicación y el agente ya la lee por detectChanges (ver
        // docs/drivers/cnt-sanvicente-anserma/ESTADO.md, "la decisión...
        // sigue en contra"). Enrutar aquí a updateAttendance() —que siempre
        // lanza, sea cual sea el evento— solo quemaba diez intentos y
        // terminaba en dead-letter. Mismo tratamiento que una entidad que
        // este driver no espeja: "saltado", no "fallo" (ver el bloque de
        // `entityType !== 'APPOINTMENT'` arriba).
        return {
          success: false,
          unsupported: true,
          message:
            'UPDATE de cita sin cancelación ni reagendamiento (asistencia u otro campo): este driver no escribe asistencia hacia el HIS por decisión de producto.',
        };
      }

      default:
        return { success: false, message: `op desconocida: ${String(dto.op)}` };
    }
  }

  /**
   * HIS → AgenIA: le pregunta al driver qué cambió desde el último cursor
   * (CT, CDC o polling — decisión interna del driver) y sube el lote
   * canonicalizado. El driver ya tradujo TODO antes de este punto — el
   * motor no interpreta nada específico del HIS.
   */
  async detectAndPushChanges(): Promise<{ pushed: number; errores: number }> {
    const cursor = await this.state.getDriverCursor();
    const { events, nextCursor } = await this.driver.detectChanges(cursor);

    let errores = 0;
    if (events.length > 0) {
      const r = await this.api.pushChanges({ events });
      errores = r?.errors ?? 0;
    }

    // ⚠️ El cursor avanza aunque el servidor no haya podido aplicar todo.
    //
    // No es un descuido: el cursor es una FOTO del HIS, no una marca de
    // tiempo. No existe "volver a pedir el evento 7" — la vuelta siguiente
    // compara el estado nuevo contra este, y el cambio que ya se vio no
    // reaparece. Retroceder el cursor tampoco serviría: volvería a comparar
    // contra una foto vieja y reportaría de nuevo TODO lo ocurrido desde
    // entonces, no solo lo que falló.
    //
    // Así que la entrada es, por diseño, "a lo sumo una vez", y la red de
    // seguridad es la reconciliación diaria. Lo que NO puede pasar es que
    // además sea invisible: por eso se devuelve el número de errores, para
    // que el bucle lo diga en el log en vez de tratar un lote fracasado como
    // una vuelta normal.
    await this.state.setDriverCursor(nextCursor);
    return { pushed: events.length, errores };
  }

  /**
   * Latido con el estado REAL de la conexión al HIS.
   *
   * `driver.healthCheck()` existía desde la Fase 1 y no lo llamaba nadie: el
   * servidor solo sabía que el proceso seguía vivo. Ahora cada latido lleva si
   * el HIS responde, que es lo que de verdad determina si el espejo sirve.
   */
  async sendHeartbeat(recentErrors: number): Promise<void> {
    let hisReachable: boolean | undefined;
    let hisDetail: string | undefined;
    try {
      const salud = await this.driver.healthCheck();
      hisReachable = salud.ok;
      hisDetail = salud.detail;
    } catch (error) {
      // Que el chequeo falle no puede impedir el latido: un agente que deja de
      // latir se ve igual que un agente muerto, y aquí sí está vivo.
      hisReachable = false;
      hisDetail = error instanceof Error ? error.message : String(error);
    }

    await this.api.heartbeat({
      recentErrors,
      hisReachable,
      hisDetail,
      // Sin esto el servidor no distingue "el agente está ocupado" de "este
      // agente nunca va a contestar una consulta en vivo".
      lookupCapable: isPatientLookupCapable(this.driver),
      // En cada latido, no solo al arrancar: si el servidor reinicia, igual la sabe.
      ...(this.agentVersion ? { agentVersion: this.agentVersion } : {}),
      // Solo un driver con el resumen lo informa (null = su última vuelta salió bien).
      ...(isAttentionSummaryCapable(this.driver)
        ? { attentionSummaryError: this.errorDelResumen }
        : {}),
    });
  }
}

/**
 * Traduce la fila cruda de Postgres (serializada por el trigger, ver
 * fn_sync_outbox en la migración) al formato canónico que usa el contrato
 * HisDriver — igual para cualquier driver, por eso vive en core/ y no en un
 * driver específico.
 */
export function translateOutboxAppointment(
  dto: OutboxEventDto,
): CanonicalChangeEvent {
  const row = (dto.payload ?? {}) as Record<string, unknown>;
  // `context` lo resuelve el servidor al entregar el evento (joins con el cupo,
  // el paciente y la EPS, más la homologación de médico y servicio). La fila
  // cruda del trigger NO tiene hora, médico ni servicio: sin esto el driver
  // recibía cuatro UUIDs de AgenIA y nada con qué escribir en el HIS.
  const ctx = dto.context ?? {};
  return {
    eventId: dto.eventId,
    entityType: 'APPOINTMENT',
    op: dto.op,
    occurredAtIso: dto.createdAt,
    payload: {
      agenIAAppointmentId: typeof row.id === 'string' ? row.id : dto.entityId,
      agenIAPatientId:
        typeof row.patientId === 'string' ? row.patientId : undefined,
      agenIAScheduleSlotId:
        typeof row.scheduleSlotId === 'string' ? row.scheduleSlotId : undefined,
      attendanceStatus:
        typeof row.attendanceStatus === 'string'
          ? row.attendanceStatus
          : undefined,
      // El estado distingue una cancelación de una actualización de asistencia:
      // las dos llegan como UPDATE desde Postgres.
      status: typeof row.status === 'string' ? row.status : undefined,
      // El canal sale de la fila cruda: el trigger la serializa completa.
      origin: typeof row.origin === 'string' ? row.origin : undefined,
      previousStartTimeIso: ctx.previousStartTimeIso,
      previousDoctorExternalKey: ctx.previousDoctorExternalKey,
      // Todo lo que el driver necesita para construir la escritura.
      startTimeIso: ctx.startTimeIso,
      endTimeIso: ctx.endTimeIso,
      patientDocument: ctx.patientDocument,
      patientFullName: ctx.patientFullName,
      patientNombres: ctx.patientNombres,
      patientApellidos: ctx.patientApellidos,
      patientBirthDateIso: ctx.patientBirthDateIso,
      patientGender: ctx.patientGender,
      patientRegime: ctx.patientRegime,
      epsNit: ctx.epsNit,
      epsName: ctx.epsName,
      doctorExternalKey: ctx.doctorExternalKey,
      serviceExternalKey: ctx.serviceExternalKey,
    },
  };
}
