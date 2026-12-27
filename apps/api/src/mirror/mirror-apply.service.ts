import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AvisoCambioHospitalService } from './aviso-cambio-hospital.service';
import {
  MirrorPatientService,
  type ResultadoAlta,
} from './mirror-patient.service';
import { MirrorExceptionsService } from './mirror-exceptions.service';
import { AppointmentsService } from '../appointments/appointments.service';
import { WaitlistService } from '../waitlist/waitlist.service';
import { CanonicalChangeEvent, ChangesResult } from './dto/mirror.types';
import { AttendanceStatus, Prisma } from '@agenia/database';
import {
  TITULO_EXCEPCION,
  claveExcepcion,
  enmascararDocumento,
} from '@agenia/shared';
import {
  SYNC_AUDIT_DIRECTION,
  NOTA_SIN_APPOINTMENT,
  documentoSinCerosIniciales,
  esDocumentoValido,
  normalizeDocumento,
} from '@agenia/shared';
import { getErrorMessage } from '../common/error-message.util';

/**
 * Aplica al modelo de datos de AgenIA los eventos que un driver reportó desde
 * el HIS de su hospital. Deliberadamente **no sabe de qué driver vinieron**:
 * solo entiende el formato canónico de mirror.types.ts. Reutiliza la lógica
 * de negocio existente (bookAppointment, updateAttendance) en vez de escribir
 * filas a mano, para que las invariantes (slot 1:1 cita, aislamiento de
 * tenant, disponibilidad) se respeten igual que en el flujo de WhatsApp — ver
 * PLAN_ESPEJO_HOSPITAL.md §5.1c.
 */
/**
 * Vocabulario que `Appointment.attendanceStatus` acepta (enum de Prisma).
 * El driver traduce el código de su HIS a esto en su frontera; aquí solo se
 * comprueba, porque un enum inválido revienta el UPDATE.
 */
const ATTENDANCE_VALIDOS = new Set<string>(Object.values(AttendanceStatus));

function esAttendanceStatus(valor: string): valor is AttendanceStatus {
  return ATTENDANCE_VALIDOS.has(valor);
}

/**
 * Clave del cupo tal como la reporta el driver: `<médico del HIS>|<hora UTC>`.
 *
 * Es lo único que identifica una cita nacida en el HIS mientras el paciente no
 * esté homologado (y hoy nunca lo está — ver `applyAppointmentCreate`). NO es un
 * dato de salud: es un código de médico y una hora. Por eso puede vivir en
 * `SyncAudit.detail` y servir de puente con una consulta en vivo al HIS
 * (docs/PLAN_RASTREO_PACIENTE.md §7.3), sin guardar el documento del paciente.
 *
 * La hora se normaliza a ISO para que la búsqueda por texto sea determinista.
 */
export function claveCupo(
  payload: CanonicalChangeEvent['payload'],
): string | null {
  if (!payload.doctorExternalKey || !payload.startTimeIso) return null;
  const hora = new Date(payload.startTimeIso);
  if (Number.isNaN(hora.getTime())) return null;
  return `${payload.doctorExternalKey}|${hora.toISOString()}`;
}

/**
 * Lo que un evento descubre sobre sí mismo mientras se aplica y que la fila de
 * auditoría necesita: el id del cupo o de la cita a los que se resolvió y una
 * nota de qué pasó.
 *
 * Es un parámetro de SALIDA por llamada, no estado de la clase: `applyBatch`
 * puede tener varios lotes en vuelo. Cambiar el tipo de retorno de los tres
 * `applyAppointment*` habría movido también todos sus tests para nada.
 */
interface TrazaAuditoria {
  entityId?: string;
  nota?: string;
  /** Lo que pasó ANTES de la nota final (p. ej. que el cupo se creó a la medida). */
  prefijo?: string;
}

/**
 * Por qué esto no es simplemente `ScheduleSlot | null`.
 *
 * Las tres razones por las que un evento del HIS puede no resolverse a un cupo
 * de AgenIA NO son el mismo suceso, y tratarlas igual tiene un precio concreto
 * en producción:
 *
 *   · `MEDICO_NO_ESPEJADO` — el hospital agendó con un médico que AgenIA no
 *     homologa. **No está roto nada.** Se espeja a propósito un subconjunto de
 *     la agenda (en Anserma, el servicio contratado); el resto de los ~235
 *     eventos diarios del hospital son de médicos que no vendemos y que no nos
 *     corresponde conocer.
 *   · `SIN_CUPO` — el médico SÍ está homologado, pero ningún cupo de AgenIA
 *     empieza a esa hora. Para un alta, AgenIA crea el cupo a la medida de la
 *     cita (`crearCupoALaMedida`): la agenda la define el hospital.
 *   · `EVENTO_INCOMPLETO` — el evento llegó sin médico o sin hora: está mal
 *     formado y no se puede interpretar.
 *
 * Antes las tres devolvían `null` y las tres acababan en `throw` → fila ERROR.
 * Con el hospital trabajando de verdad contra producción eso son ~200 filas
 * ERROR diarias por algo que funciona como se diseñó, y entre ese ruido se
 * pierde el error que sí importa. Es el mismo antipatrón que ya se corrigió en
 * la salida (`skippedSeqs` para los eventos SLOT que el driver no espeja) y en
 * el desenlace de atención, que ya devolvía SKIPPED: faltaba alinear el alta y
 * la cancelación entrantes.
 */
type ResolucionCupo =
  | {
      tipo: 'OK';
      cupo: {
        id: string;
        isAvailable: boolean;
        // Médico y hora: los usa la excepción de documento ambiguo (D3) para que
        // quien la trabaje sepa de qué cupo habla sin abrir la base.
        doctorId: string;
        startTime: Date;
        /** Para cerrar los cupos vecinos que la cita del hospital tapa. */
        endTime?: Date;
        /** Se alinea con el servicio de la cita del hospital. */
        serviceId?: string;
      };
    }
  | { tipo: 'MEDICO_NO_ESPEJADO' }
  | { tipo: 'SIN_CUPO'; doctorId: string }
  | { tipo: 'EVENTO_INCOMPLETO' };

/** Duración por defecto cuando ni el hospital ni la configuración la dicen. */
const DURACION_POR_DEFECTO_MIN = 20;
/** Una cita más larga que esto es un dato raro del HIS, no una duración: se ignora. */
const DURACION_MAXIMA_MIN = 8 * 60;

@Injectable()
export class MirrorApplyService {
  private readonly logger = new Logger(MirrorApplyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly appointmentsService: AppointmentsService,
    private readonly waitlistService: WaitlistService,
    private readonly patients: MirrorPatientService,
    private readonly exceptions: MirrorExceptionsService,
    // 🏥 Aviso al paciente y caso en la Bandeja cuando el hospital cancela una
    // cita del asistente (2026-10-22). Opcional: sin él (pruebas), no se avisa.
    @Optional() private readonly avisoCambio?: AvisoCambioHospitalService,
  ) {}

  async applyBatch(
    organizationId: string,
    events: CanonicalChangeEvent[],
  ): Promise<ChangesResult> {
    const result: ChangesResult = {
      applied: 0,
      skipped: 0,
      conflicts: 0,
      errors: 0,
    };

    // Eventos procesados en orden de llegada: si uno falla, los siguientes
    // igual se intentan — un evento malo no debe bloquear el resto del lote
    // (plan §6, capa 3: "un evento que falla bloquea solo su entidad").
    for (const event of events) {
      try {
        const outcome = await this.applyOne(organizationId, event);
        if (outcome === 'SKIPPED') result.skipped++;
        else if (outcome === 'CONFLICT') result.conflicts++;
        else result.applied++;
      } catch (error: unknown) {
        // Se cuenta, además de auditarse. Sin el contador, el agente recibía
        // 200 y no tenía forma de saber que la mitad del lote se había caído.
        result.errors++;
        const message = getErrorMessage(error);
        this.logger.error(
          `Error aplicando evento ${event.eventId} (org ${organizationId}, ${event.entityType}/${event.op}): ${message}`,
        );
        await this.audit(organizationId, event, 'ERROR', message);
      }
    }

    return result;
  }

  private async applyOne(
    organizationId: string,
    event: CanonicalChangeEvent,
  ): Promise<'APPLIED' | 'SKIPPED' | 'CONFLICT'> {
    // 1. Idempotencia: si ya vimos este event_id, no se vuelve a aplicar.
    //    Al-menos-una-vez en la entrega + esto = exactamente-una-vez en efecto.
    const already = await this.prisma.syncInbox.findUnique({
      where: { eventId: event.eventId },
    });
    if (already) {
      return 'SKIPPED';
    }

    let outcome: 'APPLIED' | 'CONFLICT' | 'SKIPPED' = 'APPLIED';
    const traza: TrazaAuditoria = {};

    switch (event.entityType) {
      case 'APPOINTMENT':
        outcome = await this.applyAppointmentEvent(
          organizationId,
          event,
          traza,
        );
        break;

      case 'SLOT':
      case 'DOCTOR':
      case 'PATIENT':
      case 'SERVICE':
      case 'EPS':
        // 🚧 Fase 2+: la carga/homologación de estas entidades depende del
        // modelo de disponibilidad y de los catálogos propios de cada driver
        // (ver PLAN_ESPEJO_HOSPITAL.md §5.3/§5.4). El motor genérico ya sabe
        // RECIBIR estos eventos (idempotencia + auditoría abajo cubren
        // cualquier entityType), pero aplicarlos de verdad se implementa
        // cuando el primer driver llegue a esa fase — no antes, para no
        // adivinar reglas de negocio sin el driver real enfrente.
        this.logger.warn(
          `Evento ${event.entityType}/${event.op} recibido pero su aplicación aún no está implementada (Fase 2+). event_id=${event.eventId}`,
        );
        await this.audit(
          organizationId,
          event,
          'ERROR',
          `Aplicación de ${event.entityType} pendiente de Fase 2+`,
        );
        return 'SKIPPED';

      default: {
        // El switch ya es exhaustivo sobre CanonicalEntityType (TS lo tipa
        // como `never` aquí) — este guard es contra payloads mal formados
        // que lleguen por HTTP sin haber pasado por el type-checker.
        const unexpected: unknown = event.entityType;
        throw new Error(`entityType desconocido: ${String(unexpected)}`);
      }
    }

    // Idempotencia + auditoría se registran juntas, DESPUÉS de aplicar — si
    // el proceso se cae a mitad de camino, el agente reintentará el mismo
    // event_id y lo volveremos a aplicar (nunca queda "a medias y olvidado").
    await this.prisma.syncInbox.create({
      data: {
        organizationId,
        eventId: event.eventId,
        entityType: event.entityType,
      },
    });
    // SKIPPED se audita como SKIPPED. Antes un evento omitido se registraba
    // como 'OK', que es mentira por omisión: quien mañana pregunte "¿por qué
    // esta cita del hospital no está en AgenIA?" necesita leer SKIPPED, no un
    // OK que promete lo contrario. Mismo criterio que ya usa la salida en
    // `markSkipped`.
    //
    // APPLIED se sigue escribiendo como 'OK' a propósito: es el valor que
    // lleva toda la auditoría histórica y el que consultan los tableros.
    // Renombrarlo ahora partiría en dos la serie por un matiz de vocabulario.
    await this.audit(
      organizationId,
      event,
      outcome === 'APPLIED' ? 'OK' : outcome,
      undefined,
      traza,
    );

    return outcome;
  }

  private async applyAppointmentEvent(
    organizationId: string,
    event: CanonicalChangeEvent,
    traza: TrazaAuditoria,
  ): Promise<'APPLIED' | 'CONFLICT' | 'SKIPPED'> {
    switch (event.op) {
      case 'INSERT':
        return this.applyAppointmentCreate(organizationId, event, traza);
      case 'CANCEL':
        return this.applyAppointmentCancel(organizationId, event, traza);
      case 'ATTENDANCE':
        return this.applyAttendanceUpdate(organizationId, event, traza);
      default:
        throw new Error(
          `op no soportada para APPOINTMENT: ${event.op} (event_id=${event.eventId})`,
        );
    }
  }

  /**
   * Encuentra el cupo de AgenIA que corresponde a una cita del HIS.
   *
   * El driver no conoce los ids de AgenIA: reporta "el médico 76 a las 07:00".
   * La traducción se hace aquí, con la misma homologación que usa la salida
   * (`MirrorEntityMap`), para que la equivalencia viva en un solo sitio.
   */
  private async resolverCupo(
    organizationId: string,
    payload: CanonicalChangeEvent['payload'],
  ): Promise<ResolucionCupo> {
    if (!payload.doctorExternalKey || !payload.startTimeIso) {
      return { tipo: 'EVENTO_INCOMPLETO' };
    }

    const mapa = await this.prisma.mirrorEntityMap.findFirst({
      where: {
        organizationId,
        entityType: 'DOCTOR',
        externalKey: payload.doctorExternalKey,
      },
      select: { agenIAId: true },
    });
    if (!mapa) return { tipo: 'MEDICO_NO_ESPEJADO' };

    const cupo = await this.prisma.scheduleSlot.findFirst({
      where: {
        organizationId,
        doctorId: mapa.agenIAId,
        startTime: new Date(payload.startTimeIso),
      },
    });

    return cupo
      ? { tipo: 'OK', cupo }
      : { tipo: 'SIN_CUPO', doctorId: mapa.agenIAId };
  }

  /**
   * Cupo a la medida de una cita del hospital que no cae en ningún cupo de
   * AgenIA. Hora de inicio = la de la cita; fin = su duración real
   * (`endTimeIso`, que el driver saca de la duración que el HIS guarda en cada
   * cita) o, si no viene, la configurada para ese médico.
   *
   * Nace LIBRE para que el flujo de siempre (alta del paciente + reserva, u
   * ocupar sin cita) lo tome justo después. Y en la misma transacción se
   * CIERRAN los cupos libres del médico que se cruzan con esa cita: con una
   * cita de 15:00 a 15:30, los cupos de 14:50 y 15:10 ya no se pueden ofrecer.
   * Todo con origen MIRROR: nace en el HIS y no vuelve a él.
   */
  private async crearCupoALaMedida(
    organizationId: string,
    doctorId: string,
    payload: CanonicalChangeEvent['payload'],
    traza: TrazaAuditoria,
  ): Promise<{
    id: string;
    isAvailable: boolean;
    doctorId: string;
    startTime: Date;
  }> {
    const inicio = new Date(payload.startTimeIso!);
    const minutos = await this.duracionDeLaCita(
      organizationId,
      payload,
      inicio,
    );
    const fin = new Date(inicio.getTime() + minutos * 60_000);

    const serviceId = await this.servicioDelCupo(
      organizationId,
      doctorId,
      payload.serviceExternalKey,
    );
    if (!serviceId) {
      throw new Error(
        `Cita entrante del HIS sin cupo en AgenIA (médico ${payload.doctorExternalKey}, ` +
          `${payload.startTimeIso}) y no se pudo crear uno: ni el servicio de la cita ` +
          'está homologado ni el médico tiene un servicio asignado.',
      );
    }

    const cupo = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL agenia.sync_origin = 'MIRROR'`);
      // Si otra vía (el barrido de agenda) acaba de crear ese mismo cupo, se usa.
      const existente = await tx.scheduleSlot.findFirst({
        where: { organizationId, doctorId, startTime: inicio },
      });
      const elCupo =
        existente ??
        (await tx.scheduleSlot.create({
          data: {
            organizationId,
            doctorId,
            serviceId,
            startTime: inicio,
            endTime: fin,
            isAvailable: true,
          },
        }));
      await this.cerrarCuposQueSeCruzan(
        tx,
        organizationId,
        doctorId,
        elCupo.id,
        inicio,
        fin,
      );
      return elCupo;
    });

    traza.entityId = cupo.id;
    traza.prefijo = `cupo creado a la medida de la cita del hospital (${minutos} min)`;
    this.logger.log(
      `Cupo creado a la medida de una cita del hospital (médico ` +
        `${payload.doctorExternalKey}, ${payload.startTimeIso}, ${minutos} min).`,
    );
    return cupo;
  }

  /**
   * Cierra los cupos LIBRES del médico que se cruzan con [inicio, fin), salvo el
   * de la propia cita. Va dentro de la transacción de quien llama, que ya puso
   * `sync_origin = 'MIRROR'`: el cierre nace en el HIS y no vuelve a él.
   */
  private async cerrarCuposQueSeCruzan(
    tx: Prisma.TransactionClient,
    organizationId: string,
    doctorId: string,
    cupoId: string,
    inicio: Date,
    fin: Date,
  ): Promise<number> {
    const { count } = await tx.scheduleSlot.updateMany({
      where: {
        organizationId,
        doctorId,
        id: { not: cupoId },
        isAvailable: true,
        startTime: { lt: fin },
        endTime: { gt: inicio },
      },
      data: { isAvailable: false },
    });
    return count;
  }

  /**
   * Cita del hospital que cae en un cupo que AgenIA YA tenía: también tapa a
   * sus vecinos. Pasa cuando el cupo es de rejilla (20 min) y la cita dura más
   * (40), o cuando un cupo a la medida se reutiliza tras cancelarse su primera
   * cita y el barrido ya había reabierto el vecino. Caso real 2026-10-13: PS06
   * 13-nov 07:50-08:30 con el cupo de 08:00 libre; el barrido de 5 min solo
   * cubre 7 días, así que a un mes vista quedaba ofrecible hasta el barrido
   * completo de la noche (y el bot ofrece fechas lejanas si el paciente las pide).
   */
  private async cerrarVecinosDeCupoExistente(
    organizationId: string,
    cupo: Extract<ResolucionCupo, { tipo: 'OK' }>['cupo'],
    payload: CanonicalChangeEvent['payload'],
    traza: TrazaAuditoria,
  ): Promise<void> {
    const inicio = new Date(payload.startTimeIso!);
    const minutos = await this.duracionDeLaCita(
      organizationId,
      payload,
      inicio,
    );
    const finCita = inicio.getTime() + minutos * 60_000;
    const fin = new Date(Math.max(finCita, cupo.endTime?.getTime() ?? 0));

    const cerrados = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL agenia.sync_origin = 'MIRROR'`);
      return this.cerrarCuposQueSeCruzan(
        tx,
        organizationId,
        cupo.doctorId,
        cupo.id,
        inicio,
        fin,
      );
    });
    if (cerrados > 0) {
      traza.prefijo = `se cerraron ${cerrados} cupo(s) libre(s) que se cruzaban con la cita`;
    }
  }

  /**
   * Duración de una cita del hospital: la que dice el HIS si viene y es
   * sensata; si no, la configurada para ese médico en el mapeo del driver
   * (`duracionPorMedico`), la general (`duracionMinutos`) o 20.
   */
  private async duracionDeLaCita(
    organizationId: string,
    payload: CanonicalChangeEvent['payload'],
    inicio: Date,
  ): Promise<number> {
    if (payload.endTimeIso) {
      const min = Math.round(
        (new Date(payload.endTimeIso).getTime() - inicio.getTime()) / 60_000,
      );
      if (Number.isFinite(min) && min > 0 && min <= DURACION_MAXIMA_MIN) {
        return min;
      }
    }
    const config = await this.prisma.hospitalMirrorConfig.findUnique({
      where: { organizationId },
      select: { mappingJson: true },
    });
    const mapeo = (config?.mappingJson ?? {}) as {
      duracionMinutos?: unknown;
      duracionPorMedico?: Record<string, unknown>;
    };
    const candidatos = [
      payload.doctorExternalKey
        ? mapeo.duracionPorMedico?.[payload.doctorExternalKey]
        : undefined,
      mapeo.duracionMinutos,
    ];
    for (const c of candidatos) {
      if (typeof c === 'number' && c > 0 && c <= DURACION_MAXIMA_MIN) return c;
    }
    return DURACION_POR_DEFECTO_MIN;
  }

  /**
   * El servicio de la cita (homologado aquí si hacía falta, ver
   * `servicioHomologado`); sin servicio en el evento, el del médico.
   */
  private async servicioDelCupo(
    organizationId: string,
    doctorId: string,
    serviceExternalKey: string | undefined,
  ): Promise<string | null> {
    if (serviceExternalKey) {
      return this.servicioHomologado(organizationId, serviceExternalKey);
    }
    const medico = await this.prisma.doctorProfile.findUnique({
      where: { id: doctorId },
      select: { serviceId: true },
    });
    return medico?.serviceId ?? null;
  }

  /**
   * 🩺 El servicio de AgenIA que corresponde a un servicio del hospital.
   *
   * Si nadie lo homologó todavía, se homologa aquí con un servicio INACTIVO (se
   * enlaza al de AgenIA con el mismo nombre si ya existe): AgenIA solo trabaja
   * con las citas de servicios activos, y una cita de un servicio que no
   * conocemos no puede quedar con el del médico —en Anserma, medicina general—
   * y entrar al bot por la puerta de atrás. Quien quiera trabajar con ese
   * servicio lo activa en Servicios.
   */
  private async servicioHomologado(
    organizationId: string,
    serviceExternalKey: string,
  ): Promise<string> {
    const buscar = () =>
      this.prisma.mirrorEntityMap.findFirst({
        where: {
          organizationId,
          entityType: 'SERVICE',
          externalKey: serviceExternalKey,
        },
        select: { agenIAId: true },
      });
    const mapa = await buscar();
    if (mapa) return mapa.agenIAId;

    const entrada = await this.prisma.mirrorCatalogEntry.findFirst({
      where: {
        organizationId,
        entityType: 'SERVICE',
        externalKey: serviceExternalKey,
      },
      select: { label: true },
    });
    const nombre = (
      entrada?.label?.trim() || `Servicio del hospital ${serviceExternalKey}`
    ).slice(0, 120);
    try {
      const id = await this.prisma.$transaction(async (tx) => {
        const servicio =
          (await tx.medicalService.findFirst({
            where: { organizationId, name: nombre },
            select: { id: true },
          })) ??
          (await tx.medicalService.create({
            data: { organizationId, name: nombre, isActive: false },
            select: { id: true },
          }));
        await tx.mirrorEntityMap.create({
          data: {
            organizationId,
            entityType: 'SERVICE',
            externalKey: serviceExternalKey,
            agenIAId: servicio.id,
            externalLabel: entrada?.label ?? null,
          },
        });
        return servicio.id;
      });
      this.logger.warn(
        `Servicio del hospital ${serviceExternalKey} sin homologar: se homologó ` +
          `con «${nombre}» (inactivo si es nuevo).`,
      );
      return id;
    } catch (error) {
      // Otra cita del mismo servicio lo homologó al mismo tiempo.
      const otra = await buscar();
      if (otra) return otra.agenIAId;
      throw error;
    }
  }

  /**
   * 🩺 Una cita del hospital que cae en un cupo que AgenIA ya tenía le pone su
   * servicio. El barrido de agenda crea los cupos con el servicio del médico,
   * pero el mismo médico atiende varios (en Anserma, medicina general,
   * hipertensos y lectura de exámenes en el mismo turno): sin esto, una cita de
   * hipertensos quedaba como de medicina general y entraba al bot.
   */
  private async alinearServicioDelCupo(
    organizationId: string,
    cupo: { id: string; serviceId?: string },
    serviceExternalKey: string | undefined,
    traza: TrazaAuditoria,
  ): Promise<void> {
    if (!serviceExternalKey) return;
    const serviceId = await this.servicioHomologado(
      organizationId,
      serviceExternalKey,
    );
    if (serviceId === cupo.serviceId) return;
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL agenia.sync_origin = 'MIRROR'`);
      await tx.scheduleSlot.update({
        where: { id: cupo.id },
        data: { serviceId },
      });
    });
    traza.prefijo = [
      traza.prefijo,
      `cupo con el servicio de la cita (${serviceExternalKey})`,
    ]
      .filter(Boolean)
      .join('; ');
  }

  /** Ocupar el cupo sin crear cita: marca la transacción como MIRROR (anti-eco). */
  private async ocuparCupoSinCita(cupoId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL agenia.sync_origin = 'MIRROR'`);
      await tx.scheduleSlot.update({
        where: { id: cupoId },
        data: { isAvailable: false },
      });
    });
  }

  /**
   * Abre (o actualiza) la excepción de documento ambiguo. Sin documento completo ni
   * nombre: el detalle técnico lleva el documento ENMASCARADO y los ids de los
   * perfiles, que es lo que necesita quien lo va a corregir.
   */
  private async abrirIdentidadAmbigua(
    organizationId: string,
    event: CanonicalChangeEvent,
    cupo: { id: string; doctorId: string; startTime: Date },
    alta: Extract<ResultadoAlta, { pacienteId: null }>,
  ): Promise<void> {
    const documento = enmascararDocumento(event.payload.patientDocument) ?? '?';
    const clave = `${event.payload.doctorExternalKey ?? '?'}|${cupo.startTime.toISOString()}`;
    try {
      await this.exceptions.registrar(organizationId, {
        kind: 'IDENTIDAD_AMBIGUA',
        dedupeKey: claveExcepcion.identidadAmbigua(documento, clave),
        severity: 'MEDIA',
        title: TITULO_EXCEPCION.IDENTIDAD_AMBIGUA,
        detail:
          `Cupo ${clave}; documento ${documento} con ${alta.candidatos.length} ` +
          `perfiles posibles (${alta.candidatos.join(', ')}). ` +
          'No se creó la cita: corregir el documento en el sistema donde esté mal escrito.',
        entityType: 'APPOINTMENT',
        entityId: cupo.id,
        doctorId: cupo.doctorId,
        appointmentStartAt: cupo.startTime,
        meta: { candidatos: alta.candidatos.length, cupo: clave },
      });
    } catch (error: unknown) {
      // Que la bandeja falle no debe deshacer la ocupación del cupo.
      this.logger.error(
        `No se pudo abrir la excepción de documento ambiguo (org ${organizationId}): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private async applyAppointmentCreate(
    organizationId: string,
    event: CanonicalChangeEvent,
    traza: TrazaAuditoria,
  ): Promise<'APPLIED' | 'CONFLICT' | 'SKIPPED'> {
    let agenIAPatientId = event.payload.agenIAPatientId;
    let { agenIAScheduleSlotId } = event.payload;
    let cupoYaCerrado = false;

    // 🏥 Cita nacida en el HIS: el driver la reporta por médico y hora, no por
    // id de AgenIA. Sin resolverla, ese cupo seguiría ofreciéndose por
    // WhatsApp aunque el hospital ya lo hubiera vendido — la sobreventa que
    // encontró la prueba de punta a punta.
    if (!agenIAScheduleSlotId) {
      const resuelto = await this.resolverCupo(organizationId, event.payload);

      if (resuelto.tipo === 'MEDICO_NO_ESPEJADO') {
        // Cita del hospital con un médico que no espejamos: correcto que no
        // llegue a AgenIA. Se cierra como SKIPPED, no como error. Ver la nota
        // larga sobre `ResolucionCupo`.
        this.logger.debug(
          `Alta entrante de un médico no espejado ` +
            `(${event.payload.doctorExternalKey}). Se omite.`,
        );
        traza.nota =
          'médico no espejado: el hospital agendó con un médico que AgenIA no homologa';
        return 'SKIPPED';
      }

      if (resuelto.tipo === 'EVENTO_INCOMPLETO') {
        throw new Error(
          `Cita entrante del HIS sin cupo equivalente en AgenIA ` +
            `(médico ${event.payload.doctorExternalKey}, ${event.payload.startTimeIso}). ` +
            'El evento llegó sin médico o sin hora.',
        );
      }

      // 🏥 La cita del hospital MANDA. Si su hora no coincide con un cupo de
      // AgenIA —el hospital agendó fuera de la rejilla (otra duración, otro
      // desfase) o el turno todavía no se ha importado—, AgenIA se acomoda:
      // crea el cupo a la medida de esa cita y la aplica como cualquier otra.
      // Antes se rechazaba con ERROR y, como el cursor del agente es una foto,
      // nunca se reintentaba: la cita quedaba fuera de AgenIA (sin bot ni
      // recordatorio) y los cupos vecinos se seguían ofreciendo (2026-10-06).
      const cupo =
        resuelto.tipo === 'OK'
          ? resuelto.cupo
          : await this.crearCupoALaMedida(
              organizationId,
              resuelto.doctorId,
              event.payload,
              traza,
            );
      traza.entityId = cupo.id;
      if (resuelto.tipo === 'OK') {
        await this.cerrarVecinosDeCupoExistente(
          organizationId,
          resuelto.cupo,
          event.payload,
          traza,
        );
        await this.alinearServicioDelCupo(
          organizationId,
          resuelto.cupo,
          event.payload.serviceExternalKey,
          traza,
        );
      }

      // Ocupar el cupo es lo que evita la sobreventa, y hay que hacerlo
      // aunque el paciente no se pueda homologar: da igual quién tenga la
      // cita, lo que importa es que AgenIA deje de ofrecer esa hora.
      //
      // 🚨 Cupo ocupado NO es lo mismo que cupo con cita. El barrido de agenda
      // (cada 5 min) y la reconciliación leen la MISMA cita del HIS y cierran el
      // cupo segundos antes de que llegue este evento. Antes eso bastaba para
      // descartarlo y la cita no entraba nunca a AgenIA: sin bot ni recordatorio
      // (27 citas del 6 al 8 de octubre de 2026). Solo se descarta si el cupo ya
      // tiene su cita vigente; si no, la cita del hospital se monta sobre él.
      const cupoCerradoSinCita = !cupo.isAvailable;
      if (cupoCerradoSinCita) {
        const vigente = await this.prisma.appointment.findFirst({
          where: {
            scheduleSlotId: cupo.id,
            organizationId,
            status: { not: 'CANCELLED' },
          },
          select: { id: true },
        });
        if (vigente) {
          traza.nota = 'el cupo ya estaba ocupado; nada que hacer';
          return 'APPLIED'; // ya tiene su cita: nada que hacer
        }
      }

      if (!agenIAPatientId) {
        // 🏥 ALTA EN CALIENTE (docs/PLAN_ALTA_EN_CALIENTE.md): se reutiliza el
        // paciente que AgenIA ya tenga, o se crea con lo que manda el hospital.
        // Con paciente, la cita se crea de verdad y a partir de ahí el bot la
        // muestra y el cron le manda el recordatorio. Sin él, se hace lo de
        // antes —ocupar el cupo— para no volver a vender esa hora.
        const alta = await this.patients.resolverOCrear(
          organizationId,
          event.payload,
        );
        if (alta.pacienteId !== null) {
          agenIAPatientId = alta.pacienteId;
          traza.nota = alta.nota;
        } else {
          if (!cupoCerradoSinCita) await this.ocuparCupoSinCita(cupo.id);
          this.logger.log(
            `Cupo ${cupo.id} marcado como ocupado por una cita del HIS sin ` +
              `paciente en AgenIA (${alta.motivo}).`,
          );
          // Deja constancia del hecho que el rastreo de paciente necesita saber:
          // esta cita del HIS NO creó ningún `Appointment`. No se escribe el
          // documento: es un dato personal.
          // `NOTA_SIN_APPOINTMENT` es la marca que busca el veredicto del rastreo B
          // para poder decir POR QUÉ el bot no le muestra la cita: se usa la
          // constante, no el texto, para que no vuelva a desincronizarse.
          traza.nota = `solo se ocupó el cupo, ${NOTA_SIN_APPOINTMENT}: ${alta.nota}`;
          if (alta.motivo === 'DOCUMENTO_AMBIGUO') {
            // Lo tiene que resolver una persona (D3): elegir mal mezcla dos
            // historias. Va a la bandeja, no al teléfono de nadie.
            await this.abrirIdentidadAmbigua(organizationId, event, cupo, alta);
          }
          return 'APPLIED';
        }
      }

      agenIAScheduleSlotId = cupo.id;
      cupoYaCerrado = cupoCerradoSinCita;
    }

    if (!agenIAPatientId || !agenIAScheduleSlotId) {
      // 🚧 Fase 2+: cuando el driver reporta una cita del HIS para un
      // paciente/slot que AgenIA todavía no conoce, hace falta homologar
      // (crear PatientProfile + su User asociado — ver el patrón existente
      // en chatbot.service.ts:1690, y crear/derivar el ScheduleSlot). Se
      // deja explícitamente sin implementar en Fase 1: requiere el driver
      // real y sus reglas de homologación en frente, no una suposición.
      throw new Error(
        'Cita entrante sin patientId/scheduleSlotId ya homologados — ' +
          'alta de paciente/slot en caliente es trabajo de Fase 2+.',
      );
    }

    const result = await this.appointmentsService.bookAppointment(
      agenIAPatientId,
      agenIAScheduleSlotId,
      null,
      'MIRROR',
      organizationId,
      { cupoCerradoPorElHis: cupoYaCerrado },
    );

    if (!result.success) {
      // El slot ya estaba ocupado en AgenIA (ej. lo tomó un paciente por
      // WhatsApp segundos antes de que llegara el evento del HIS). La
      // resolución completa (a quién se le da el cupo, mover al perdedor a
      // WaitlistEntry + MirrorConflictAlert) es la política configurable
      // por organización descrita en PLAN_ESPEJO_HOSPITAL.md §7 — se
      // implementa en Fase 4 (bidireccional completo), con el driver real
      // para validar el comportamiento contra su hospital. Por ahora el
      // conflicto queda **detectado y auditado, nunca perdido en silencio**.
      this.logger.warn(
        `Conflicto de slot al aplicar cita entrante del mirror (org ${organizationId}, slot ${agenIAScheduleSlotId}, event_id=${event.eventId}).`,
      );
      traza.entityId ??= agenIAScheduleSlotId;
      traza.nota = 'el cupo ya estaba ocupado en AgenIA';
      return 'CONFLICT';
    }

    // 🗓️ Nació fuera del turno de su médico (2026-10-29): una cita «temporal» que
    // el hospital usa para guardar un cupo que maneja a mano (Nueva EPS). Se marca
    // para que el recordatorio no le escriba a esa persona. Solo con la marca del
    // agente; sin ella (agente anterior), como siempre.
    if (event.payload.dentroDelTurno === false && result.appointmentId) {
      await this.marcarFueraDeTurno(organizationId, result.appointmentId);
      traza.nota = [
        traza.nota,
        'nació fuera del turno del médico: sin recordatorio',
      ]
        .filter(Boolean)
        .join('; ');
    }

    return 'APPLIED';
  }

  /**
   * Deja en la cita la marca `fueraDeTurno`. Con origen MIRROR: nada de esto
   * vuelve al hospital. Si falla, la cita ya existe y queda como cualquier otra.
   */
  private async marcarFueraDeTurno(
    organizationId: string,
    appointmentId: string,
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SET LOCAL agenia.sync_origin = 'MIRROR'`);
        const cita = await tx.appointment.findFirst({
          where: { id: appointmentId, organizationId },
          select: { metaLog: true },
        });
        if (!cita) return;
        const previo =
          cita.metaLog &&
          typeof cita.metaLog === 'object' &&
          !Array.isArray(cita.metaLog)
            ? (cita.metaLog as Record<string, unknown>)
            : {};
        await tx.appointment.update({
          where: { id: appointmentId },
          data: { metaLog: { ...previo, fueraDeTurno: true } },
        });
      });
    } catch (error: unknown) {
      this.logger.warn(
        `No se pudo marcar fuera de turno la cita ${appointmentId}: ${getErrorMessage(error)}`,
      );
    }
  }

  private async applyAppointmentCancel(
    organizationId: string,
    event: CanonicalChangeEvent,
    traza: TrazaAuditoria,
  ): Promise<'APPLIED' | 'SKIPPED'> {
    const { cancelReason, cancelObservations } = event.payload;
    let { agenIAAppointmentId } = event.payload;
    // Sin el id de AgenIA en el evento, la cancelación la hizo el hospital.
    const delHospital = !agenIAAppointmentId;
    // 🔄 El hospital le dio esa hora a otro paciente (2026-12-27): la hora sigue
    // ocupada allá y el alta de la cita nueva viene detrás en el mismo lote.
    const otroPaciente =
      delHospital && event.payload.otroPacienteEnLaHora === true;

    // 🏥 Cancelación hecha en el HIS: llega identificada por médico y hora.
    // Se resuelve al cupo y de ahí a la cita, si es que AgenIA tenía una.
    if (!agenIAAppointmentId) {
      const resuelto = await this.resolverCupo(organizationId, event.payload);

      if (resuelto.tipo === 'MEDICO_NO_ESPEJADO') {
        // El hospital canceló una cita de un médico que no espejamos. No hay
        // cupo nuestro que liberar ni paciente nuestro al que avisarle.
        this.logger.debug(
          `Cancelación entrante de un médico no espejado ` +
            `(${event.payload.doctorExternalKey}). Se omite.`,
        );
        traza.nota =
          'médico no espejado: no hay cupo ni paciente de AgenIA afectados';
        return 'SKIPPED';
      }

      if (resuelto.tipo === 'SIN_CUPO') {
        // Ningún cupo de AgenIA empieza a esa hora: la cita cancelada nunca
        // estuvo en AgenIA (p. ej. una de antes del corte, fuera de la rejilla).
        // No hay nada que cancelar aquí; los cupos vecinos que esa cita tapaba
        // los vuelve a calcular el barrido de agenda con la ocupación real.
        traza.nota =
          'el hospital canceló una cita que AgenIA no tenía y ningún cupo empieza a esa hora';
        return 'SKIPPED';
      }

      if (resuelto.tipo !== 'OK') {
        throw new Error(
          `Cancelación entrante del HIS sin cupo equivalente en AgenIA ` +
            `(médico ${event.payload.doctorExternalKey}, ${event.payload.startTimeIso}). ` +
            'El evento llegó sin médico o sin hora.',
        );
      }

      const { cupo } = resuelto;
      traza.entityId = cupo.id;

      // ⚠️ `status: { not: 'CANCELLED' }` NO sobra. Un mismo cupo puede tener
      // VARIAS citas: las canceladas se conservan como historia y el índice
      // parcial `uq_appointment_cupo_vigente` solo exige que haya una VIGENTE.
      // Ese estado no es teórico — la campaña de certificación del 2026-09-18
      // dejó tres cupos con una cita cancelada y otra nueva encima.
      //
      // Sin el filtro, `findFirst` elegía entre ellas sin orden ni criterio:
      // podía devolver una cita ya cancelada (y volver a "cancelarla", inocuo)
      // o —el caso que importa— la cita VIVA del paciente que tomó el cupo
      // después, y cancelársela por una cancelación que no era la suya.
      const cita = await this.prisma.appointment.findFirst({
        where: {
          scheduleSlotId: cupo.id,
          organizationId,
          status: { not: 'CANCELLED' },
        },
      });

      if (!cita && otroPaciente) {
        // AgenIA no tenía cita viva en esa hora (era del hospital sin paciente
        // en AgenIA, o ya estaba cancelada aquí). La hora no quedó libre en el
        // hospital: el cupo no se toca y el alta que sigue lo resuelve.
        traza.nota =
          'el hospital dio esa hora a otro paciente; AgenIA no tenía cita viva allí: el cupo sigue ocupado';
        return 'SKIPPED';
      }

      if (
        cita &&
        otroPaciente &&
        !(await this.esDelPaciente(
          cita.patientId,
          event.payload.patientDocument,
        ))
      ) {
        // La cita viva de AgenIA en esa hora no es la del paciente que salió:
        // cancelarla sería quitarle la cita a otra persona.
        traza.entityId = cita.id;
        traza.nota =
          'el hospital dio esa hora a otro paciente, pero la cita de AgenIA en esa hora es de un tercero: no se cancela';
        return 'SKIPPED';
      }

      if (!cita) {
        // O el hospital canceló una cita suya, que AgenIA nunca tuvo, o es la
        // re-entrega de una cancelación ya aplicada. En ambos casos lo único
        // que corresponde es que el cupo quede libre para volver a ofrecerse
        // por WhatsApp.
        if (!cupo.isAvailable) {
          await this.prisma.$transaction(async (tx) => {
            await tx.$executeRawUnsafe(
              `SET LOCAL agenia.sync_origin = 'MIRROR'`,
            );
            await tx.scheduleSlot.update({
              where: { id: cupo.id },
              data: {
                isAvailable: true,
                ...(await this.servicioDelCupoLibre(tx, cupo.doctorId)),
              },
            });
          });
          this.logger.log(
            `Cupo ${cupo.id} liberado: el hospital canceló una cita que AgenIA no tenía.`,
          );
          await this.avisarListaDeEspera(organizationId, cupo.id);
          traza.nota =
            'cupo liberado: el hospital canceló una cita que AgenIA no tenía';
        } else {
          traza.nota = 'el cupo ya estaba libre; nada que hacer';
        }
        return 'APPLIED';
      }

      agenIAAppointmentId = cita.id;
      traza.entityId = cita.id;
      traza.nota = otroPaciente
        ? 'el hospital dio esa hora a otro paciente: se canceló la cita de AgenIA del paciente que la tenía'
        : 'cancelación aplicada a la cita de AgenIA';
    }

    const cupoLiberadoId = await this.prisma.$transaction(async (tx) => {
      // Anti-eco: ver la nota equivalente en AppointmentsService.bookAppointment.
      await tx.$executeRawUnsafe(`SET LOCAL agenia.sync_origin = 'MIRROR'`);

      const appointment = await tx.appointment.findFirst({
        where: { id: agenIAAppointmentId, organizationId },
      });
      if (!appointment) {
        throw new Error(
          `Cita ${agenIAAppointmentId} no encontrada en la organización ${organizationId} (event_id=${event.eventId}).`,
        );
      }

      await tx.appointment.update({
        where: { id: appointment.id },
        data: {
          status: 'CANCELLED',
          metaLog: {
            cancelledBy: 'MIRROR',
            reason: cancelReason ?? null,
            observations: cancelObservations ?? null,
            eventId: event.eventId,
            ...(otroPaciente ? { otroPacienteEnLaHora: true } : {}),
          },
        },
      });

      // 🔄 La hora pasó a otro paciente: sigue ocupada en el hospital. No se
      // libera ni se ofrece a la lista de espera; el alta que viene detrás monta
      // la cita nueva sobre este cupo.
      if (otroPaciente) return null;

      const cupoDeLaCita = await tx.scheduleSlot.findUnique({
        where: { id: appointment.scheduleSlotId },
        select: { doctorId: true },
      });
      await tx.scheduleSlot.update({
        where: { id: appointment.scheduleSlotId },
        data: {
          isAvailable: true,
          ...(cupoDeLaCita
            ? await this.servicioDelCupoLibre(tx, cupoDeLaCita.doctorId)
            : {}),
        },
      });

      return appointment.scheduleSlotId;
    });

    if (cupoLiberadoId) {
      await this.avisarListaDeEspera(organizationId, cupoLiberadoId);
    }

    // 🏥 Si el paciente la había agendado con el asistente, se le avisa y queda el
    // caso en la Bandeja. Después de aplicar, como la lista de espera: no puede
    // deshacer la cancelación (y el servicio nunca lanza).
    if (delHospital && agenIAAppointmentId) {
      await this.avisoCambio?.alCancelarElHospital(
        organizationId,
        agenIAAppointmentId,
      );
    }

    return 'APPLIED';
  }

  /**
   * ¿La cita es del paciente con ese documento del HIS? Con la misma regla del
   * agente al cancelar en el hospital (`mismoDocumento`): solo dígitos y sin
   * ceros a la izquierda, y los dos tienen que ser documentos de verdad. Si
   * alguno no lo es, no se puede afirmar que sea suya: no.
   */
  private async esDelPaciente(
    patientId: string,
    documentoDelHis: string | undefined,
  ): Promise<boolean> {
    const delHis = normalizeDocumento(documentoDelHis);
    if (!esDocumentoValido(delHis)) return false;
    const paciente = await this.prisma.patientProfile.findUnique({
      where: { id: patientId },
      select: { cedula: true },
    });
    const deAgenia = normalizeDocumento(paciente?.cedula);
    return (
      esDocumentoValido(deAgenia) &&
      documentoSinCerosIniciales(deAgenia) ===
        documentoSinCerosIniciales(delHis)
    );
  }

  /**
   * 🩺 Un cupo que vuelve a quedar libre vuelve al servicio del médico: el
   * servicio de la cita que lo ocupaba (ver `alinearServicioDelCupo`) era de esa
   * cita, y el hueco el hospital lo vuelve a vender para cualquiera. Sin servicio
   * en el médico, el cupo queda como estaba.
   */
  private async servicioDelCupoLibre(
    tx: Prisma.TransactionClient,
    doctorId: string,
  ): Promise<{ serviceId?: string }> {
    const medico = await tx.doctorProfile.findUnique({
      where: { id: doctorId },
      select: { serviceId: true },
    });
    return medico?.serviceId ? { serviceId: medico.serviceId } : {};
  }

  /**
   * Avisa al primero de la lista de espera que este cupo volvió a estar libre.
   *
   * 🚨 POR QUÉ EXISTE. Cuando el paciente cancela por WhatsApp, el chatbot ya
   * avisa a la lista de espera. Cuando cancela el HOSPITAL —que es de donde
   * sale la mayoría de las cancelaciones: 2.134 de 2.409 en 90 días son
   * "PACIENTE LLAMA A CANCELAR"— no avisaba nadie. El cupo quedaba libre en
   * silencio, para quien pasara a conversar por casualidad.
   *
   * Con una agenda holgada eso solo es una oportunidad perdida. Con el 30% de
   * la agenda que el hospital destina al canal, donde casi todo el que escribe
   * termina en lista de espera, es la diferencia entre una lista que se drena
   * y una que solo acumula: dentro del pozo MDD hay ~1,1 cancelaciones diarias
   * frente a ~4,4 cupos nuevos, o sea que era un cuarto de la capacidad real
   * del canal el que no llegaba a quien llevaba días esperando.
   *
   * Va FUERA de la transacción y con su propio try/catch a propósito: el aviso
   * es un efecto secundario. No debe poder deshacer una cancelación ya
   * aplicada ni dejarla a medias porque WhatsApp esté caído; y el evento del
   * HIS ya está aplicado y auditado aunque el mensaje no salga.
   */
  private async avisarListaDeEspera(
    organizationId: string,
    slotId: string,
  ): Promise<void> {
    try {
      const cupo = await this.prisma.scheduleSlot.findFirst({
        where: { id: slotId, organizationId },
        include: { doctor: true },
      });

      // Se relee el cupo en vez de fiarse de lo que se acaba de escribir: si
      // entre la cancelación y este punto alguien ya tomó la hora, avisar
      // sería ofrecer un cupo que ya no está.
      if (!cupo || !cupo.isAvailable) return;

      // ⏳ No se ofrece enseguida (2026-11-03): queda apartado unos minutos y
      // después, si sigue libre, va a la lista. El hospital a veces anula las citas
      // de un médico para quitarle el día, o anula y vuelve a crear la misma cita;
      // ofrecerlo de una vez terminaba en «ese cupo ya no está».
      await this.waitlistService.cupoLiberadoPorElHospital({
        organizationId,
        slotId: cupo.id,
      });
    } catch (error: unknown) {
      this.logger.error(
        `Cancelación aplicada, pero no se pudo avisar a la lista de espera ` +
          `del cupo ${slotId}: ${getErrorMessage(error)}`,
      );
    }
  }

  /**
   * Desenlace de atención nacido en el HIS.
   *
   * 🚨 Esto NUNCA se aplicó. El driver reporta la cita por médico y hora —no
   * conoce los ids de AgenIA, no puede—, así que `agenIAAppointmentId` venía
   * siempre vacío y este método lanzaba. `applyBatch` se tragaba el error, lo
   * dejaba como una fila ERROR en `SyncAudit`, y el agente recibía 200 y
   * avanzaba el cursor: el evento no se reintentaba jamás. Eran ~235 al día, y
   * `Appointment.attendanceStatus` se quedaba en PENDING para siempre — nadie
   * sabía quién había asistido.
   *
   * La cancelación entrante ya resolvía esto por el cupo desde hacía tiempo.
   * La asistencia hace ahora lo mismo.
   */
  private async applyAttendanceUpdate(
    organizationId: string,
    event: CanonicalChangeEvent,
    traza: TrazaAuditoria,
  ): Promise<'APPLIED' | 'SKIPPED'> {
    const { attendanceStatus } = event.payload;
    let { agenIAAppointmentId } = event.payload;

    if (!attendanceStatus) {
      throw new Error(
        `Evento de asistencia sin desenlace (event_id=${event.eventId})`,
      );
    }

    // El driver traduce el código del HIS al vocabulario de AgenIA antes de
    // enviarlo. Si aun así llega algo que este modelo no conoce, se rechaza
    // en vez de escribirlo: un valor inventado en la asistencia de un
    // paciente es peor que no tener el dato.
    if (!esAttendanceStatus(attendanceStatus)) {
      throw new Error(
        `Desenlace de atención desconocido "${attendanceStatus}" ` +
          `(event_id=${event.eventId}). Esperados: ${[...ATTENDANCE_VALIDOS].join(', ')}.`,
      );
    }

    if (!agenIAAppointmentId) {
      const resuelto = await this.resolverCupo(organizationId, event.payload);
      if (resuelto.tipo === 'OK') traza.entityId = resuelto.cupo.id;
      const cita =
        resuelto.tipo === 'OK'
          ? // Mismo filtro que en `applyAppointmentCancel`, y por la misma
            // razón: un cupo puede tener una cita CANCELLED como historia y
            // una vigente encima. Sin `status: { not: 'CANCELLED' }`, el
            // desenlace de atención podía escribirse sobre la cita
            // equivocada — una ya cancelada, mientras la vigente del
            // paciente que de verdad asistió se quedaba en PENDING.
            await this.prisma.appointment.findFirst({
              where: {
                scheduleSlotId: resuelto.cupo.id,
                organizationId,
                status: { not: 'CANCELLED' },
              },
            })
          : null;

      if (!cita) {
        // El hospital atendió una cita que AgenIA nunca tuvo: la agendó él
        // por ventanilla. No hay nada que actualizar y no es un fallo — el
        // cupo ya está ocupado, que es lo único que nos importaba de ella.
        this.logger.log(
          `Desenlace de atención de una cita que AgenIA no tiene ` +
            `(médico ${event.payload.doctorExternalKey}, ${event.payload.startTimeIso}). Se omite.`,
        );
        traza.nota =
          'cita de ventanilla: AgenIA no la tiene, no hay asistencia que actualizar';
        return 'SKIPPED';
      }

      // 🔄 En esa hora el hospital cambió de paciente (2026-12-27): el desenlace
      // es de quien dice el evento. Si la cita de AgenIA es de otra persona, no
      // se le anota una asistencia ajena.
      if (
        event.payload.otroPacienteEnLaHora === true &&
        !(await this.esDelPaciente(
          cita.patientId,
          event.payload.patientDocument,
        ))
      ) {
        traza.entityId = cita.id;
        traza.nota =
          'el desenlace es de otro paciente que el de la cita de AgenIA en esa hora: no se anota';
        return 'SKIPPED';
      }

      agenIAAppointmentId = cita.id;
      traza.entityId = cita.id;
    }

    // 🪞 Anti-eco: la asistencia nace en el HIS. Con origen MIRROR el outbox la
    // registra como entregada y no vuelve al hospital que la marcó.
    await this.appointmentsService.updateAttendance(
      agenIAAppointmentId,
      attendanceStatus,
      organizationId,
      { origen: 'MIRROR' },
    );

    return 'APPLIED';
  }

  private async audit(
    organizationId: string,
    event: CanonicalChangeEvent,
    outcome: 'OK' | 'SKIPPED' | 'CONFLICT' | 'ERROR',
    detail?: string,
    traza?: TrazaAuditoria,
  ): Promise<void> {
    await this.prisma.syncAudit.create({
      data: {
        organizationId,
        direction: SYNC_AUDIT_DIRECTION.INBOUND,
        entityType: event.entityType,
        // Los ids que el evento ya traía mandan; si venía por médico y hora
        // (toda cita nacida en el HIS), se usa el que se resolvió al aplicarlo.
        entityId:
          event.payload.agenIAAppointmentId ??
          event.payload.agenIAScheduleSlotId ??
          traza?.entityId ??
          null,
        op: event.op,
        outcome,
        detail: this.armarDetalle(
          event,
          [traza?.prefijo, detail ?? traza?.nota]
            .filter((t): t is string => !!t)
            .join('; ') || undefined,
        ),
        eventId: event.eventId,
      },
    });
  }

  /**
   * `cupo=<médico>|<hora UTC>` al principio, y después lo que haya que decir.
   * Solo en eventos de citas: es la forma de encontrar, desde la base, qué pasó
   * con "el Dr. 76 a las 7:00" sin conocer al paciente.
   */
  private armarDetalle(
    event: CanonicalChangeEvent,
    texto?: string,
  ): string | null {
    const cupo =
      event.entityType === 'APPOINTMENT' ? claveCupo(event.payload) : null;
    const partes = [cupo ? `cupo=${cupo}` : null, texto ?? null].filter(
      (p): p is string => p !== null,
    );
    return partes.length > 0 ? partes.join('; ') : null;
  }
}
