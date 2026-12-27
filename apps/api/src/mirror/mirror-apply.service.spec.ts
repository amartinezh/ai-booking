import { Test, TestingModule } from '@nestjs/testing';
import { MirrorApplyService } from './mirror-apply.service';
import { PrismaService } from '../prisma/prisma.service';
import { AppointmentsService } from '../appointments/appointments.service';
import { WaitlistService } from '../waitlist/waitlist.service';
import { MirrorPatientService } from './mirror-patient.service';
import { MirrorExceptionsService } from './mirror-exceptions.service';
import { AvisoCambioHospitalService } from './aviso-cambio-hospital.service';
import { CanonicalChangeEvent } from './dto/mirror.types';
import { NOTA_SIN_APPOINTMENT } from '@agenia/shared';

describe('MirrorApplyService', () => {
  let service: MirrorApplyService;
  let prisma: {
    syncInbox: { findUnique: jest.Mock; create: jest.Mock };
    syncAudit: { create: jest.Mock };
    appointment: { findFirst: jest.Mock; update: jest.Mock };
    scheduleSlot: { update: jest.Mock; findFirst: jest.Mock };
    mirrorEntityMap: { findFirst: jest.Mock };
    $transaction: jest.Mock;
  };
  let appointmentsService: {
    bookAppointment: jest.Mock;
    updateAttendance: jest.Mock;
  };

  const insertEvent = (
    overrides: Partial<CanonicalChangeEvent> = {},
  ): CanonicalChangeEvent => ({
    eventId: 'evt-1',
    entityType: 'APPOINTMENT',
    op: 'INSERT',
    occurredAtIso: new Date().toISOString(),
    payload: {
      agenIAPatientId: 'p1',
      agenIAScheduleSlotId: 's1',
    },
    ...overrides,
  });

  beforeEach(async () => {
    const tx = {
      appointment: { findFirst: jest.fn(), update: jest.fn() },
      scheduleSlot: { update: jest.fn(), findFirst: jest.fn() },
      $executeRawUnsafe: jest.fn(),
    };
    prisma = {
      syncInbox: {
        findUnique: jest.fn(() => Promise.resolve(null)),
        create: jest.fn(),
      },
      syncAudit: { create: jest.fn() },
      appointment: tx.appointment,
      scheduleSlot: tx.scheduleSlot,
      mirrorEntityMap: { findFirst: jest.fn() },
      $transaction: jest.fn((cb: any) => cb(tx)),
    };
    appointmentsService = {
      bookAppointment: jest.fn(() =>
        Promise.resolve({ success: true, appointmentId: 'apt1' }),
      ),
      updateAttendance: jest.fn(() => Promise.resolve({ success: true })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MirrorApplyService,
        { provide: PrismaService, useValue: prisma },
        { provide: AppointmentsService, useValue: appointmentsService },
        {
          provide: WaitlistService,
          useValue: {
            notifyWaitlist: jest.fn(),
            cupoLiberadoPorElHospital: jest.fn(),
          },
        },
        {
          provide: MirrorPatientService,
          useValue: {
            resolverOCrear: jest.fn(async () => ({
              pacienteId: null,
              motivo: 'SIN_NOMBRE',
              candidatos: [],
              nota: 'no se creó el paciente: el HIS no dio el nombre',
            })),
          },
        },
        {
          provide: MirrorExceptionsService,
          useValue: { registrar: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<MirrorApplyService>(MirrorApplyService);
  });

  describe('idempotencia', () => {
    it('event_id ya visto (en SyncInbox) → SKIPPED, nunca vuelve a llamar bookAppointment', async () => {
      prisma.syncInbox.findUnique.mockResolvedValueOnce({
        id: 'x',
        eventId: 'evt-1',
      });

      const result = await service.applyBatch('org1', [insertEvent()]);

      expect(result).toEqual({
        applied: 0,
        skipped: 1,
        conflicts: 0,
        errors: 0,
      });
      expect(appointmentsService.bookAppointment).not.toHaveBeenCalled();
    });

    it('event_id nuevo → se aplica UNA vez y se registra en SyncInbox', async () => {
      const result = await service.applyBatch('org1', [insertEvent()]);

      expect(result).toEqual({
        applied: 1,
        skipped: 0,
        conflicts: 0,
        errors: 0,
      });
      expect(appointmentsService.bookAppointment).toHaveBeenCalledTimes(1);
      expect(prisma.syncInbox.create).toHaveBeenCalledWith({
        data: {
          organizationId: 'org1',
          eventId: 'evt-1',
          entityType: 'APPOINTMENT',
        },
      });
    });
  });

  describe('orden — un evento fallido no bloquea el resto del lote', () => {
    it('procesa TODOS los eventos aunque el primero falle', async () => {
      appointmentsService.bookAppointment
        .mockImplementationOnce(() => Promise.reject(new Error('boom')))
        .mockImplementationOnce(() =>
          Promise.resolve({ success: true, appointmentId: 'apt2' }),
        );

      const result = await service.applyBatch('org1', [
        insertEvent({ eventId: 'evt-1' }),
        insertEvent({ eventId: 'evt-2' }),
      ]);

      expect(appointmentsService.bookAppointment).toHaveBeenCalledTimes(2);
      expect(result.applied).toBe(1);
      // El evento fallido queda auditado como ERROR, no silenciado.
      expect(prisma.syncAudit.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ outcome: 'ERROR', eventId: 'evt-1' }),
        }),
      );
    });
  });

  describe('conflicto de cupo', () => {
    it('bookAppointment success:false → CONFLICT auditado, no se pierde en silencio', async () => {
      appointmentsService.bookAppointment.mockResolvedValueOnce({
        success: false,
        message: 'Lo sentimos, el horario acaba de ser reservado.',
      });

      const result = await service.applyBatch('org1', [insertEvent()]);

      expect(result).toEqual({
        applied: 0,
        skipped: 0,
        conflicts: 1,
        errors: 0,
      });
      expect(prisma.syncAudit.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ outcome: 'CONFLICT' }),
        }),
      );
      // El conflicto SÍ se registra en SyncInbox (ya "vimos" este evento;
      // no se reintenta indefinidamente el mismo conflicto detectado).
      expect(prisma.syncInbox.create).toHaveBeenCalled();
    });
  });

  describe('cancelación', () => {
    it('CANCEL sin agenIAAppointmentId → error auditado, nunca intenta cancelar a ciegas', async () => {
      const event = insertEvent({
        op: 'CANCEL',
        payload: {},
      });

      const result = await service.applyBatch('org1', [event]);

      expect(result.applied).toBe(0);
      expect(prisma.syncAudit.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ outcome: 'ERROR' }),
        }),
      );
    });
  });

  describe('entidades no implementadas en Fase 1 (SLOT/DOCTOR/PATIENT/SERVICE/EPS)', () => {
    it.each(['SLOT', 'DOCTOR', 'PATIENT', 'SERVICE', 'EPS'] as const)(
      '%s → se registra pero NO se aplica todavía (Fase 2+), sin reventar el lote',
      async (entityType) => {
        const result = await service.applyBatch('org1', [
          insertEvent({ entityType, eventId: `evt-${entityType}` }),
        ]);

        expect(result.skipped).toBe(1);
        // No debe haber quedado marcado como idempotente-aplicado: sigue
        // pendiente de una implementación futura, no "ya resuelto".
        expect(prisma.syncInbox.create).not.toHaveBeenCalled();
      },
    );
  });

  // ════════════════════════════════════════════════════════════════════════
  // Desenlace de atención entrante.
  //
  // Esto NUNCA se aplicó. El driver reporta la cita por médico y hora —no
  // conoce los ids de AgenIA— así que `agenIAAppointmentId` venía siempre
  // vacío y el método lanzaba. `applyBatch` se tragaba el error y el agente
  // recibía 200: ~235 eventos al día perdidos en silencio, y
  // `attendanceStatus` en PENDING para siempre.
  // ════════════════════════════════════════════════════════════════════════
  describe('desenlace de atención entrante', () => {
    const attendanceEvent = (
      payload: Record<string, unknown> = {},
    ): CanonicalChangeEvent => ({
      eventId: 'evt-att',
      entityType: 'APPOINTMENT',
      op: 'ATTENDANCE',
      occurredAtIso: new Date().toISOString(),
      payload: {
        doctorExternalKey: '76',
        startTimeIso: '2026-09-03T12:00:00.000Z',
        attendanceStatus: 'ATTENDED',
        ...payload,
      },
    });

    it('sin id de AgenIA, resuelve la cita por el cupo y la aplica', async () => {
      prisma.mirrorEntityMap.findFirst.mockResolvedValue({ agenIAId: 'doc-1' });
      prisma.scheduleSlot.findFirst.mockResolvedValue({ id: 'slot-1' });
      prisma.appointment.findFirst.mockResolvedValue({ id: 'apt-9' });

      const r = await service.applyBatch('org-1', [attendanceEvent()]);

      expect(appointmentsService.updateAttendance).toHaveBeenCalledWith(
        'apt-9',
        'ATTENDED',
        'org-1',
        { origen: 'MIRROR' },
      );
      expect(r).toMatchObject({ applied: 1, errors: 0 });
    });

    it('un desenlace de una cita que AgenIA no tiene se omite, no falla', async () => {
      // La agendó el hospital por ventanilla. No hay nada que actualizar.
      prisma.mirrorEntityMap.findFirst.mockResolvedValue({ agenIAId: 'doc-1' });
      prisma.scheduleSlot.findFirst.mockResolvedValue({ id: 'slot-1' });
      prisma.appointment.findFirst.mockResolvedValue(null);

      const r = await service.applyBatch('org-1', [attendanceEvent()]);

      expect(appointmentsService.updateAttendance).not.toHaveBeenCalled();
      expect(r).toMatchObject({ skipped: 1, errors: 0 });
    });

    it('un desenlace que el modelo no conoce se rechaza, no se escribe', async () => {
      // El código crudo del HIS ('1') es justo lo que el driver mandaba antes.
      // `Appointment.attendanceStatus` es un enum: escribirlo reventaría.
      const r = await service.applyBatch('org-1', [
        attendanceEvent({ attendanceStatus: '1' }),
      ]);

      expect(appointmentsService.updateAttendance).not.toHaveBeenCalled();
      expect(r.errors).toBe(1);
      expect(prisma.syncAudit.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ outcome: 'ERROR' }),
        }),
      );
    });
  });

  // Sin este contador, un lote entero podía fracasar y el agente lo leía como
  // éxito: 200, `applied+skipped+conflicts` y ni rastro del fallo.
  describe('los fallos se cuentan, no solo se auditan', () => {
    it('un evento que revienta suma en `errors`', async () => {
      appointmentsService.bookAppointment.mockRejectedValue(new Error('boom'));

      const r = await service.applyBatch('org-1', [insertEvent()]);

      expect(r.errors).toBe(1);
      expect(r.applied).toBe(0);
    });

    it('un lote sano deja `errors` en cero', async () => {
      const r = await service.applyBatch('org-1', [insertEvent()]);

      expect(r).toMatchObject({ applied: 1, errors: 0 });
    });
  });
});

// ══════════════════════════════════════════════════════════════════════════
// CITAS QUE NACEN EN EL HIS (dirección HIS → AgenIA).
//
// El driver no conoce los ids de AgenIA: reporta "el médico 76 a las 07:00".
// Toda la traducción ocurre en `resolverCupo`, y de ella depende que AgenIA
// deje de ofrecer por WhatsApp una hora que el hospital ya vendió — la
// sobreventa que encontró la prueba de punta a punta.
// ══════════════════════════════════════════════════════════════════════════
describe('MirrorApplyService — la cita la agendó el hospital', () => {
  let service: MirrorApplyService;
  let prisma: any;
  let tx: any;
  let appointments: { bookAppointment: jest.Mock; updateAttendance: jest.Mock };
  let waitlist: {
    notifyWaitlist: jest.Mock;
    cupoLiberadoPorElHospital: jest.Mock;
  };
  /** El alta en caliente: por defecto NO consigue paciente (el caso de antes). */
  let pacientes: { resolverOCrear: jest.Mock };
  let excepciones: { registrar: jest.Mock };
  /** 🏥 El aviso al paciente cuando el hospital cancela una cita del asistente. */
  let avisoCambio: { alCancelarElHospital: jest.Mock };
  const sinPaciente = (motivo = 'SIN_NOMBRE', candidatos: string[] = []) => ({
    pacienteId: null,
    motivo,
    candidatos,
    nota: 'no se creó el paciente: el HIS no dio el nombre',
  });

  const ORG = 'org1';
  const CUPO = {
    id: 'slot-1',
    organizationId: ORG,
    doctorId: 'doc-1',
    isAvailable: true,
    startTime: new Date('2026-09-10T12:00:00.000Z'),
    // Lo que `avisarListaDeEspera` necesita para armar el aviso. `include:
    // { doctor: true }` en producción trae la relación; aquí se simula.
    serviceId: 'srv-1',
    allowedEpsId: null,
    doctor: { fullName: 'MEDICO DISPONIBLE HSVP 02' },
  };

  const evento = (
    over: Partial<CanonicalChangeEvent> = {},
  ): CanonicalChangeEvent => ({
    eventId: 'evt-his-1',
    entityType: 'APPOINTMENT',
    op: 'INSERT',
    occurredAtIso: '2026-09-02T10:00:00.000Z',
    payload: {
      doctorExternalKey: '76',
      startTimeIso: '2026-09-10T12:00:00.000Z',
      patientDocument: '9696544',
    },
    ...over,
  });

  const aplicar = (e: CanonicalChangeEvent) => service.applyBatch(ORG, [e]);

  beforeEach(async () => {
    tx = {
      appointment: { findFirst: jest.fn(), update: jest.fn() },
      // Un cupo que se libera vuelve al servicio de su médico.
      doctorProfile: {
        findUnique: jest.fn(async () => ({ serviceId: 'srv-1' })),
      },
      // Servicio del hospital sin homologar: se homologa inactivo.
      medicalService: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async () => ({ id: 'srv-nuevo' })),
      },
      mirrorEntityMap: { create: jest.fn() },
      scheduleSlot: {
        update: jest.fn(),
        findUnique: jest.fn(async () => ({ doctorId: 'doc-1' })),
        // Cupo a la medida: se busca (por si el barrido lo acaba de crear), se
        // crea y se cierran los vecinos que se cruzan.
        findFirst: jest.fn(async () => null),
        create: jest.fn(async ({ data }: any) => ({
          id: 'slot-nuevo',
          isAvailable: true,
          ...data,
        })),
        updateMany: jest.fn(async () => ({ count: 0 })),
      },
      $executeRawUnsafe: jest.fn(),
    };
    prisma = {
      syncInbox: { findUnique: jest.fn(async () => null), create: jest.fn() },
      syncAudit: { create: jest.fn() },
      appointment: { findFirst: jest.fn(async () => null), update: jest.fn() },
      scheduleSlot: { findFirst: jest.fn(async () => CUPO), update: jest.fn() },
      mirrorEntityMap: {
        findFirst: jest.fn(async () => ({ agenIAId: 'doc-1' })),
      },
      hospitalMirrorConfig: { findUnique: jest.fn(async () => null) },
      mirrorCatalogEntry: {
        findFirst: jest.fn(async () => ({ label: 'Servicio de prueba' })),
      },
      doctorProfile: {
        findUnique: jest.fn(async () => ({ serviceId: 'srv-1' })),
      },
      $transaction: jest.fn((cb: any) => cb(tx)),
    };
    appointments = {
      bookAppointment: jest.fn(async () => ({
        success: true,
        appointmentId: 'apt-1',
      })),
      updateAttendance: jest.fn(async () => ({ success: true })),
    };
    waitlist = {
      notifyWaitlist: jest.fn(async () => undefined),
      // El cupo que libera el hospital se aparta unos minutos antes de ofrecerse.
      cupoLiberadoPorElHospital: jest.fn(async () => undefined),
    };
    pacientes = { resolverOCrear: jest.fn(async () => sinPaciente()) };
    excepciones = { registrar: jest.fn(async () => 'CREADA') };
    avisoCambio = { alCancelarElHospital: jest.fn(async () => undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MirrorApplyService,
        { provide: PrismaService, useValue: prisma },
        { provide: AppointmentsService, useValue: appointments },
        { provide: WaitlistService, useValue: waitlist },
        { provide: MirrorPatientService, useValue: pacientes },
        { provide: MirrorExceptionsService, useValue: excepciones },
        { provide: AvisoCambioHospitalService, useValue: avisoCambio },
      ],
    }).compile();
    service = module.get(MirrorApplyService);
    jest.spyOn((service as any).logger, 'log').mockImplementation(() => {});
    jest.spyOn((service as any).logger, 'warn').mockImplementation(() => {});
    jest.spyOn((service as any).logger, 'error').mockImplementation(() => {});
  });

  describe('alta entrante que no consigue paciente', () => {
    it('OCUPA el cupo igual: lo que importa es no volver a venderlo', async () => {
      const r = await aplicar(evento());

      expect(r.applied).toBe(1);
      expect(tx.scheduleSlot.update).toHaveBeenCalledWith({
        where: { id: 'slot-1' },
        data: { isAvailable: false },
      });
      expect(appointments.bookAppointment).not.toHaveBeenCalled();
    });

    it('🪞 marca la transacción como MIRROR: el evento no rebota al HIS que lo originó', async () => {
      await aplicar(evento());

      expect(tx.$executeRawUnsafe).toHaveBeenCalledWith(
        `SET LOCAL agenia.sync_origin = 'MIRROR'`,
      );
    });

    it('el cupo se busca por médico homologado + hora exacta, dentro de la org', async () => {
      await aplicar(evento());

      expect(prisma.mirrorEntityMap.findFirst).toHaveBeenCalledWith({
        where: {
          organizationId: ORG,
          entityType: 'DOCTOR',
          externalKey: '76',
        },
        select: { agenIAId: true },
      });
      expect(prisma.scheduleSlot.findFirst).toHaveBeenCalledWith({
        where: {
          organizationId: ORG,
          doctorId: 'doc-1',
          startTime: new Date('2026-09-10T12:00:00.000Z'),
        },
      });
    });

    it('un cupo que YA tiene su cita vigente no se vuelve a tocar', async () => {
      prisma.scheduleSlot.findFirst.mockResolvedValue({
        ...CUPO,
        isAvailable: false,
      });
      prisma.appointment.findFirst.mockResolvedValue({ id: 'apt-vigente' });

      const r = await aplicar(evento());

      expect(r.applied).toBe(1);
      expect(tx.scheduleSlot.update).not.toHaveBeenCalled();
      expect(pacientes.resolverOCrear).not.toHaveBeenCalled();
      expect(prisma.appointment.findFirst).toHaveBeenCalledWith({
        where: {
          scheduleSlotId: 'slot-1',
          organizationId: ORG,
          status: { not: 'CANCELLED' },
        },
        select: { id: true },
      });
    });

    it('cupo ya cerrado SIN cita y sin paciente: no se reescribe, queda constancia', async () => {
      prisma.scheduleSlot.findFirst.mockResolvedValue({
        ...CUPO,
        isAvailable: false,
      });

      const r = await aplicar(evento());

      expect(r.applied).toBe(1);
      expect(tx.scheduleSlot.update).not.toHaveBeenCalled();
      expect(prisma.syncAudit.create.mock.calls[0][0].data.detail).toContain(
        'solo se ocupó el cupo',
      );
    });

    it('con el paciente ya homologado se agenda de verdad, con origen MIRROR', async () => {
      const r = await aplicar(
        evento({
          payload: {
            doctorExternalKey: '76',
            startTimeIso: '2026-09-10T12:00:00.000Z',
            agenIAPatientId: 'pac-1',
          },
        }),
      );

      expect(r.applied).toBe(1);
      expect(appointments.bookAppointment).toHaveBeenCalledWith(
        'pac-1',
        'slot-1',
        null,
        'MIRROR',
        ORG,
        { cupoCerradoPorElHis: false },
      );
    });
  });

  // ══════════════════════════════════════════════════════════════════════
  // Alta en caliente (docs/PLAN_ALTA_EN_CALIENTE.md): con paciente, la cita del
  // hospital se crea de verdad — y desde ahí el bot la muestra y el cron le manda
  // el recordatorio. Sin paciente, se hace lo de antes: ocupar el cupo.
  // ══════════════════════════════════════════════════════════════════════
  // 🗓️ 2026-10-29: el hospital crea citas «temporales» fuera de los turnos (a
  // nombre de personas al azar) para guardar cupos de Nueva EPS que maneja a mano.
  // El agente dice si el alta nació dentro del turno; si no, AgenIA la marca y el
  // recordatorio no le escribe a esa persona.
  describe('🗓️ cita del hospital que nació fuera del turno', () => {
    const conPaciente = () =>
      pacientes.resolverOCrear.mockResolvedValueOnce({
        pacienteId: 'pac-1',
        creado: false,
        nota: 'paciente ya conocido',
      });

    it('`dentroDelTurno: false` → la cita se crea y queda marcada, con origen MIRROR', async () => {
      conPaciente();
      tx.appointment.findFirst.mockResolvedValueOnce({ metaLog: { otra: 1 } });

      const r = await aplicar(
        evento({
          payload: { ...evento().payload, dentroDelTurno: false },
        }),
      );

      expect(r.applied).toBe(1);
      expect(appointments.bookAppointment).toHaveBeenCalled();
      expect(tx.$executeRawUnsafe).toHaveBeenCalledWith(
        `SET LOCAL agenia.sync_origin = 'MIRROR'`,
      );
      expect(tx.appointment.update).toHaveBeenCalledWith({
        where: { id: 'apt-1' },
        data: { metaLog: { otra: 1, fueraDeTurno: true } },
      });
      expect(prisma.syncAudit.create.mock.calls[0][0].data.detail).toContain(
        'nació fuera del turno del médico: sin recordatorio',
      );
    });

    it.each([
      ['dentro del turno', true],
      ['sin la marca (agente anterior)', undefined],
    ])('%s → no se marca', async (_c, dentro) => {
      conPaciente();
      await aplicar(
        evento({ payload: { ...evento().payload, dentroDelTurno: dentro } }),
      );
      expect(appointments.bookAppointment).toHaveBeenCalled();
      expect(tx.appointment.update).not.toHaveBeenCalled();
    });

    it('si marcarla falla, la cita igual queda creada', async () => {
      conPaciente();
      tx.appointment.findFirst.mockRejectedValueOnce(new Error('base caída'));
      const r = await aplicar(
        evento({ payload: { ...evento().payload, dentroDelTurno: false } }),
      );
      expect(r.applied).toBe(1);
    });
  });

  describe('alta en caliente del paciente del hospital', () => {
    it('✅ el alta consigue paciente → se AGENDA de verdad, con origen MIRROR', async () => {
      pacientes.resolverOCrear.mockResolvedValueOnce({
        pacienteId: 'pac-nuevo',
        creado: true,
        nota: 'paciente creado desde el HIS, con WhatsApp',
      });

      const r = await aplicar(evento());

      expect(r.applied).toBe(1);
      expect(appointments.bookAppointment).toHaveBeenCalledWith(
        'pac-nuevo',
        'slot-1',
        null,
        'MIRROR',
        ORG,
        { cupoCerradoPorElHis: false },
      );
      // No se ocupa el cupo a mano: lo hace la reserva, en su transacción.
      expect(tx.scheduleSlot.update).not.toHaveBeenCalled();
      // La nota del alta queda en la auditoría.
      expect(prisma.syncAudit.create.mock.calls[0][0].data.detail).toContain(
        'paciente creado desde el HIS',
      );
    });

    it('🚨 cupo que el barrido cerró segundos antes (sin cita): la cita del hospital SÍ entra', async () => {
      // Caso real 2026-10-08: la reconciliación cerró MDD2 16:50 a las 15:36:35 y
      // el INSERT llegó a las 15:36:43. Antes se descartaba como «ya ocupado» y el
      // paciente quedaba sin cita en AgenIA (sin bot ni recordatorio).
      prisma.scheduleSlot.findFirst.mockResolvedValue({
        ...CUPO,
        isAvailable: false,
      });
      pacientes.resolverOCrear.mockResolvedValueOnce({
        pacienteId: 'pac-nuevo',
        creado: true,
        nota: 'paciente creado desde el HIS, con WhatsApp',
      });

      const r = await aplicar(evento());

      expect(r.applied).toBe(1);
      expect(appointments.bookAppointment).toHaveBeenCalledWith(
        'pac-nuevo',
        'slot-1',
        null,
        'MIRROR',
        ORG,
        { cupoCerradoPorElHis: true },
      );
    });

    it('el alta recibe lo que manda el hospital (documento, nombre, teléfono)', async () => {
      await aplicar(
        evento({
          payload: {
            doctorExternalKey: '76',
            startTimeIso: '2026-09-10T12:00:00.000Z',
            patientDocument: '9696544',
            patientFullName: 'MARIA LOPEZ',
            patientPhone: '3001112233',
          },
        }),
      );

      expect(pacientes.resolverOCrear).toHaveBeenCalledWith(
        ORG,
        expect.objectContaining({
          patientDocument: '9696544',
          patientFullName: 'MARIA LOPEZ',
          patientPhone: '3001112233',
        }),
      );
    });

    it('un paciente que YA venía homologado no pasa por el alta', async () => {
      await aplicar(
        evento({
          payload: {
            doctorExternalKey: '76',
            startTimeIso: '2026-09-10T12:00:00.000Z',
            agenIAPatientId: 'pac-1',
          },
        }),
      );
      expect(pacientes.resolverOCrear).not.toHaveBeenCalled();
    });

    it('🚨 D3 documento ambiguo → NO se crea la cita, se ocupa el cupo y se abre la excepción', async () => {
      pacientes.resolverOCrear.mockResolvedValueOnce(
        sinPaciente('DOCUMENTO_AMBIGUO', ['pac-1', 'pac-2']),
      );

      const r = await aplicar(evento());

      expect(r.applied).toBe(1);
      expect(appointments.bookAppointment).not.toHaveBeenCalled();
      expect(tx.scheduleSlot.update).toHaveBeenCalled();
      const arg = excepciones.registrar.mock.calls[0][1];
      expect(arg).toMatchObject({
        kind: 'IDENTIDAD_AMBIGUA',
        severity: 'MEDIA',
        entityId: 'slot-1',
        doctorId: 'doc-1',
        meta: { candidatos: 2 },
      });
      // 🔒 El detalle lleva el documento ENMASCARADO y los perfiles, nunca el número.
      expect(arg.detail).toContain('•••6544');
      expect(arg.detail).not.toContain('9696544');
      expect(arg.detail).toContain('pac-1, pac-2');
      // La misma clave para el mismo caso: no una fila por vuelta del agente.
      expect(arg.dedupeKey).toBe(
        'identidad:•••6544:76|2026-09-10T12:00:00.000Z',
      );
    });

    it('los demás motivos NO abren excepción: no hay nada que una persona pueda arreglar', async () => {
      for (const motivo of [
        'SIN_NOMBRE',
        'BAJA_SOLICITADA',
        'DOCUMENTO_INVALIDO',
      ]) {
        excepciones.registrar.mockClear();
        pacientes.resolverOCrear.mockResolvedValueOnce(sinPaciente(motivo));
        await aplicar(evento({ eventId: `evt-${motivo}` }));
        expect(excepciones.registrar).not.toHaveBeenCalled();
      }
    });

    it('🛡️ si la bandeja falla, la cita del hospital NO se pierde: el cupo queda ocupado', async () => {
      pacientes.resolverOCrear.mockResolvedValueOnce(
        sinPaciente('DOCUMENTO_AMBIGUO', ['pac-1', 'pac-2']),
      );
      excepciones.registrar.mockRejectedValueOnce(new Error('base caída'));

      const r = await aplicar(evento());

      expect(r.applied).toBe(1);
      expect(tx.scheduleSlot.update).toHaveBeenCalled();
    });
  });

  // ══════════════════════════════════════════════════════════════════════
  // Rastro en SyncAudit de los eventos nacidos en el HIS (rastreo de paciente,
  // docs/PLAN_RASTREO_PACIENTE.md §8 #5). Antes la fila decía "OK" con
  // entityId y detail nulos y el documento solo aparecía en el log del
  // contenedor: desde la base era imposible saber si el evento había llegado.
  // La clave `cupo=<médico>|<hora UTC>` no es un dato de salud.
  // ══════════════════════════════════════════════════════════════════════
  describe('auditoría de eventos del HIS: cupo=médico|hora', () => {
    const CLAVE = 'cupo=76|2026-09-10T12:00:00.000Z';
    const fila = () =>
      (prisma.syncAudit.create.mock.calls[0] as [{ data: any }])[0].data;

    it('alta sin paciente homologado: deja el cupo, el id del cupo y la nota de que NO se creó Appointment', async () => {
      await aplicar(evento());

      expect(fila()).toMatchObject({
        outcome: 'OK',
        direction: 'INBOUND',
        entityId: 'slot-1',
        detail: expect.stringContaining(CLAVE),
      });
      // La MARCA de @agenia/shared, no un texto parecido: es lo que el veredicto del
      // rastreo B busca para explicar por qué el bot no le muestra la cita. Probarlo
      // con la constante es lo que impide que los dos lados vuelvan a separarse.
      expect(fila().detail).toContain(NOTA_SIN_APPOINTMENT);
    });

    it('🔒 NO escribe el documento del paciente en la auditoría', async () => {
      await aplicar(evento());

      expect(JSON.stringify(fila())).not.toContain('9696544');
    });

    it('la hora se normaliza a ISO UTC aunque el driver la mande con otro formato', async () => {
      await aplicar(
        evento({
          payload: {
            doctorExternalKey: '76',
            startTimeIso: '2026-09-10T07:00:00-05:00',
            patientDocument: '9696544',
          },
        }),
      );

      expect(fila().detail).toContain(CLAVE);
    });

    it('médico no espejado → SKIPPED con la clave del cupo, para poder responder "por qué no está"', async () => {
      prisma.mirrorEntityMap.findFirst.mockResolvedValue(null);

      await aplicar(evento());

      expect(fila()).toMatchObject({
        outcome: 'SKIPPED',
        detail: expect.stringContaining(CLAVE),
      });
      expect(fila().detail).toContain('médico no espejado');
    });

    it('sin cupo → el cupo se crea a la medida y queda constancia, con la clave DELANTE', async () => {
      prisma.scheduleSlot.findFirst.mockResolvedValue(null);

      await aplicar(evento());

      expect(fila().outcome).toBe('OK');
      expect(fila().detail.startsWith(CLAVE)).toBe(true);
      expect(fila().detail).toContain('cupo creado a la medida');
    });

    it('un cupo que ya estaba ocupado también deja rastro', async () => {
      prisma.scheduleSlot.findFirst.mockResolvedValue({
        ...CUPO,
        isAvailable: false,
      });
      prisma.appointment.findFirst.mockResolvedValue({ id: 'apt-vigente' });

      await aplicar(evento());

      expect(fila().detail).toContain(CLAVE);
      expect(fila().detail).toContain('ya estaba ocupado');
    });

    it('cancelación del hospital resuelta a una cita de AgenIA: entityId es LA CITA', async () => {
      prisma.appointment.findFirst.mockResolvedValue({
        id: 'apt-9',
        scheduleSlotId: 'slot-1',
      });
      tx.appointment.findFirst.mockResolvedValue({
        id: 'apt-9',
        scheduleSlotId: 'slot-1',
      });

      await aplicar(evento({ op: 'CANCEL' }));

      expect(fila()).toMatchObject({ outcome: 'OK', entityId: 'apt-9' });
      expect(fila().detail).toContain(CLAVE);
      expect(fila().detail).toContain('cancelación aplicada');
    });

    it('cancelación de una cita que AgenIA nunca tuvo: deja el cupo y dice que se liberó', async () => {
      prisma.scheduleSlot.findFirst.mockResolvedValue({
        ...CUPO,
        isAvailable: false,
      });

      await aplicar(evento({ op: 'CANCEL' }));

      expect(fila().entityId).toBe('slot-1');
      expect(fila().detail).toContain('cupo liberado');
    });

    it('un evento que YA trae sus ids de AgenIA conserva el suyo (no lo pisa el resuelto)', async () => {
      await aplicar(
        evento({
          payload: {
            doctorExternalKey: '76',
            startTimeIso: '2026-09-10T12:00:00.000Z',
            agenIAPatientId: 'pac-1',
            agenIAScheduleSlotId: 'slot-explicito',
          },
        }),
      );

      expect(fila().entityId).toBe('slot-explicito');
    });

    it('un evento que no es de una cita no lleva clave de cupo', async () => {
      await aplicar(evento({ entityType: 'SLOT' }));

      expect(fila().detail).not.toContain('cupo=');
    });
  });

  describe('🚨 lo que NO se puede resolver falla explícito, nunca a medias', () => {
    // ⚠️ Este caso cambió de ERROR a SKIPPED a propósito (2026-09-18).
    //
    // Espejamos A PROPÓSITO un subconjunto de la agenda del hospital: en
    // Anserma, solo el servicio contratado. El hospital crea ~235 citas
    // diarias, la mayoría con médicos que no vendemos. Tratar cada una como
    // error llenaba SyncAudit de ~200 filas ERROR diarias por algo que
    // funciona como se diseñó, y ahí dentro se perdía el error de verdad.
    //
    // Lo que NO cambió: si el médico SÍ está homologado y falta el cupo, eso
    // sigue siendo un error —es una laguna real del espejo— y lo cubre el
    // test siguiente.
    it('médico que no espejamos → SKIPPED, no error: no está roto nada', async () => {
      prisma.mirrorEntityMap.findFirst.mockResolvedValue(null);

      const r = await aplicar(evento());

      expect(r.errors).toBe(0);
      expect(r.applied).toBe(0);
      expect(r.skipped).toBe(1);
      expect(appointments.bookAppointment).not.toHaveBeenCalled();
    });

    it('y queda auditado como SKIPPED, no como OK', async () => {
      prisma.mirrorEntityMap.findFirst.mockResolvedValue(null);

      await aplicar(evento());

      expect(prisma.syncAudit.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          outcome: 'SKIPPED',
          direction: 'INBOUND',
        }),
      });
    });

    it('médico homologado pero sin servicio en ningún lado → error explícito, sin crear nada', async () => {
      prisma.scheduleSlot.findFirst.mockResolvedValue(null);
      prisma.doctorProfile.findUnique.mockResolvedValue({ serviceId: null });

      const r = await aplicar(evento());

      expect(r.errors).toBe(1);
      expect(tx.scheduleSlot.create).not.toHaveBeenCalled();
      expect(prisma.syncAudit.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          outcome: 'ERROR',
          detail: expect.stringContaining('no se pudo crear uno'),
        }),
      });
    });

    it('una cancelación de un médico que no espejamos también se omite', async () => {
      prisma.mirrorEntityMap.findFirst.mockResolvedValue(null);

      const r = await aplicar(
        evento({
          eventId: 'evt-cancel-ajeno',
          op: 'CANCEL',
          payload: {
            doctorExternalKey: 'RU65',
            startTimeIso: '2026-09-10T12:00:00.000Z',
          },
        }),
      );

      expect(r.skipped).toBe(1);
      expect(r.errors).toBe(0);
      expect(tx.scheduleSlot.update).not.toHaveBeenCalled();
    });

    it('un evento sin médico ni hora tampoco resuelve nada', async () => {
      const r = await aplicar(evento({ payload: {} }));

      expect(r.errors).toBe(1);
      expect(prisma.mirrorEntityMap.findFirst).not.toHaveBeenCalled();
    });

    it('una op que APPOINTMENT no soporta se rechaza', async () => {
      const r = await aplicar(evento({ op: 'DELETE' }));

      expect(r.errors).toBe(1);
      expect(prisma.syncAudit.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          detail: expect.stringContaining('op no soportada'),
        }),
      });
    });

    it('un entityType que no existe se rechaza en vez de aplicarse a ciegas', async () => {
      const r = await aplicar(evento({ entityType: 'GALLETA' as never }));
      expect(r.errors).toBe(1);
    });
  });

  describe('cancelación hecha en el HIS', () => {
    const cancelacion = (payload: Record<string, unknown> = {}) =>
      evento({
        eventId: 'evt-cancel',
        op: 'CANCEL',
        payload: {
          doctorExternalKey: '76',
          startTimeIso: '2026-09-10T12:00:00.000Z',
          cancelReason: 'PACIENTE NO CONFIRMA',
          cancelObservations: 'llamó a las 8am',
          ...payload,
        },
      });

    it('la cita de AgenIA queda CANCELLED y su cupo vuelve a estar libre', async () => {
      prisma.appointment.findFirst.mockResolvedValue({
        id: 'apt-1',
        scheduleSlotId: 'slot-1',
      });
      tx.appointment.findFirst.mockResolvedValue({
        id: 'apt-1',
        scheduleSlotId: 'slot-1',
      });

      const r = await aplicar(cancelacion());

      expect(r.applied).toBe(1);
      expect(tx.appointment.update).toHaveBeenCalledWith({
        where: { id: 'apt-1' },
        data: {
          status: 'CANCELLED',
          metaLog: {
            cancelledBy: 'MIRROR',
            reason: 'PACIENTE NO CONFIRMA',
            observations: 'llamó a las 8am',
            eventId: 'evt-cancel',
          },
        },
      });
      expect(tx.scheduleSlot.update).toHaveBeenCalledWith({
        where: { id: 'slot-1' },
        data: { isAvailable: true, serviceId: 'srv-1' },
      });
    });

    it('si AgenIA nunca tuvo esa cita, solo libera el cupo', async () => {
      prisma.appointment.findFirst.mockResolvedValue(null);
      prisma.scheduleSlot.findFirst.mockResolvedValue({
        ...CUPO,
        isAvailable: false,
      });

      const r = await aplicar(cancelacion());

      expect(r.applied).toBe(1);
      expect(tx.scheduleSlot.update).toHaveBeenCalledWith({
        where: { id: 'slot-1' },
        data: { isAvailable: true, serviceId: 'srv-1' },
      });
      expect(tx.appointment.update).not.toHaveBeenCalled();
    });

    it('cupo ya libre y sin cita: no hay nada que hacer y no es un fallo', async () => {
      prisma.appointment.findFirst.mockResolvedValue(null);

      const r = await aplicar(cancelacion());

      expect(r.applied).toBe(1);
      expect(r.errors).toBe(0);
      expect(tx.scheduleSlot.update).not.toHaveBeenCalled();
    });

    it('con el id de AgenIA ya resuelto no hace falta el cupo', async () => {
      tx.appointment.findFirst.mockResolvedValue({
        id: 'apt-7',
        scheduleSlotId: 'slot-7',
      });

      const r = await aplicar(cancelacion({ agenIAAppointmentId: 'apt-7' }));

      expect(r.applied).toBe(1);
      expect(prisma.mirrorEntityMap.findFirst).not.toHaveBeenCalled();
    });

    it('🏢 una cita de OTRA clínica no se puede cancelar desde este agente', async () => {
      tx.appointment.findFirst.mockResolvedValue(null); // el where lleva la org

      const r = await aplicar(
        cancelacion({ agenIAAppointmentId: 'apt-ajena' }),
      );

      expect(r.errors).toBe(1);
      expect(tx.appointment.update).not.toHaveBeenCalled();
      expect(tx.appointment.findFirst).toHaveBeenCalledWith({
        where: { id: 'apt-ajena', organizationId: ORG },
      });
    });

    it('sin motivo ni observaciones se guardan como null, no como undefined', async () => {
      tx.appointment.findFirst.mockResolvedValue({
        id: 'apt-1',
        scheduleSlotId: 'slot-1',
      });

      await aplicar(
        evento({
          op: 'CANCEL',
          payload: { agenIAAppointmentId: 'apt-1' },
        }),
      );

      expect(tx.appointment.update.mock.calls[0][0].data.metaLog).toMatchObject(
        { reason: null, observations: null },
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // 🔔 Lo que cancela el HOSPITAL también tiene que llegarle a quien espera.
  //
  // Hasta aquí solo avisaba el chatbot, en la cancelación por WhatsApp. La
  // rama del espejo liberaba el cupo en silencio — y es la rama por la que
  // entra la mayoría de las cancelaciones reales.
  // ═══════════════════════════════════════════════════════════════════════
  describe('🏥 cancelación del HIS → aviso al paciente y caso en la Bandeja (2026-10-22)', () => {
    const cancelacion = (payload: Record<string, unknown> = {}) =>
      evento({
        eventId: 'evt-cancel-aviso',
        op: 'CANCEL',
        payload: {
          doctorExternalKey: '76',
          startTimeIso: '2026-09-10T12:00:00.000Z',
          ...payload,
        },
      });
    const citaViva = { id: 'apt-1', scheduleSlotId: 'slot-1' };

    it('el hospital canceló una cita que AgenIA tenía: se pide el aviso con esa cita', async () => {
      prisma.appointment.findFirst.mockResolvedValue(citaViva);
      tx.appointment.findFirst.mockResolvedValue(citaViva);

      const r = await aplicar(cancelacion());

      expect(r.applied).toBe(1);
      expect(avisoCambio.alCancelarElHospital).toHaveBeenCalledWith(
        ORG,
        'apt-1',
      );
    });

    it('si AgenIA nunca tuvo la cita, no hay a quién avisar', async () => {
      prisma.appointment.findFirst.mockResolvedValue(null);
      prisma.scheduleSlot.findFirst
        .mockResolvedValueOnce({ ...CUPO, isAvailable: false })
        .mockResolvedValueOnce(CUPO);

      await aplicar(cancelacion());

      expect(avisoCambio.alCancelarElHospital).not.toHaveBeenCalled();
    });

    it('una cancelación que trae el id de AgenIA (no la hizo el hospital) no avisa', async () => {
      tx.appointment.findFirst.mockResolvedValue({
        id: 'apt-7',
        scheduleSlotId: 'slot-7',
      });

      await aplicar(cancelacion({ agenIAAppointmentId: 'apt-7' }));

      expect(avisoCambio.alCancelarElHospital).not.toHaveBeenCalled();
    });

    it('va después de la cancelación y de la lista de espera', async () => {
      prisma.appointment.findFirst.mockResolvedValue(citaViva);
      tx.appointment.findFirst.mockResolvedValue(citaViva);

      await aplicar(cancelacion());

      const orden = (m: jest.Mock) => m.mock.invocationCallOrder[0];
      expect(orden(avisoCambio.alCancelarElHospital)).toBeGreaterThan(
        orden(tx.appointment.update),
      );
      expect(orden(avisoCambio.alCancelarElHospital)).toBeGreaterThan(
        orden(waitlist.cupoLiberadoPorElHospital),
      );
    });
  });

  describe('cancelación del HIS → aviso a la lista de espera', () => {
    const cancelacion = (payload: Record<string, unknown> = {}) =>
      evento({
        eventId: 'evt-cancel-wl',
        op: 'CANCEL',
        payload: {
          doctorExternalKey: '76',
          startTimeIso: '2026-09-10T12:00:00.000Z',
          ...payload,
        },
      });

    const citaViva = { id: 'apt-1', scheduleSlotId: 'slot-1' };

    // 2026-11-03: no se ofrece enseguida; se aparta unos minutos (el hospital a
    // veces anula para quitarle el día al médico o para volver a crear la cita).
    it('cancelada una cita de AgenIA, el cupo pasa a la lista después de la espera (no enseguida)', async () => {
      prisma.appointment.findFirst.mockResolvedValue(citaViva);
      tx.appointment.findFirst.mockResolvedValue(citaViva);

      const r = await aplicar(cancelacion());

      expect(r.applied).toBe(1);
      expect(waitlist.cupoLiberadoPorElHospital).toHaveBeenCalledWith({
        organizationId: ORG,
        slotId: 'slot-1',
      });
      expect(waitlist.notifyWaitlist).not.toHaveBeenCalled();
    });

    it('también cuando la cita era del hospital y AgenIA nunca la tuvo', async () => {
      prisma.appointment.findFirst.mockResolvedValue(null);
      prisma.scheduleSlot.findFirst
        .mockResolvedValueOnce({ ...CUPO, isAvailable: false }) // resolverCupo
        .mockResolvedValueOnce(CUPO); // relectura ya liberado

      const r = await aplicar(cancelacion());

      expect(r.applied).toBe(1);
      expect(waitlist.cupoLiberadoPorElHospital).toHaveBeenCalledTimes(1);
    });

    it('🛡️ si alguien tomó el cupo entre medias, no se ofrece una hora que ya no está', async () => {
      prisma.appointment.findFirst.mockResolvedValue(citaViva);
      tx.appointment.findFirst.mockResolvedValue(citaViva);
      prisma.scheduleSlot.findFirst.mockResolvedValue({
        ...CUPO,
        isAvailable: false,
      });

      await aplicar(cancelacion());

      expect(waitlist.cupoLiberadoPorElHospital).not.toHaveBeenCalled();
    });

    it('🛡️ si el aviso falla, la cancelación NO se deshace ni se cuenta como error', async () => {
      prisma.appointment.findFirst.mockResolvedValue(citaViva);
      tx.appointment.findFirst.mockResolvedValue(citaViva);
      waitlist.cupoLiberadoPorElHospital.mockRejectedValue(
        new Error('Redis caído'),
      );

      const r = await aplicar(cancelacion());

      expect(r.applied).toBe(1);
      expect(r.errors).toBe(0);
      expect(tx.appointment.update).toHaveBeenCalled();
      expect(tx.scheduleSlot.update).toHaveBeenCalledWith({
        where: { id: 'slot-1' },
        data: { isAvailable: true, serviceId: 'srv-1' },
      });
    });

    it('🚨 la cita que se busca en el cupo tiene que ser la VIGENTE, no una ya cancelada', async () => {
      // Un cupo puede arrastrar citas canceladas como historia y tener encima
      // una viva de OTRO paciente. Sin el filtro de estado, `findFirst` podía
      // devolver cualquiera de las dos — y cancelarle la cita a quien no era.
      prisma.appointment.findFirst.mockResolvedValue(null);
      prisma.scheduleSlot.findFirst.mockResolvedValue({
        ...CUPO,
        isAvailable: false,
      });

      await aplicar(cancelacion());

      expect(prisma.appointment.findFirst).toHaveBeenCalledWith({
        where: {
          scheduleSlotId: 'slot-1',
          organizationId: ORG,
          status: { not: 'CANCELLED' },
        },
      });
    });
  });

  // ════════════════════════════════════════════════════════════════════════
  // 🏥 Una cita del hospital que cae en un cupo que AgenIA YA tenía también
  // tapa a sus vecinos. Caso real 2026-10-13: PS06 13-nov 07:50-08:30 (cupo a
  // la medida reutilizado) con el cupo de 08:00 libre durante horas, porque el
  // barrido de 5 min solo cubre 7 días.
  // ════════════════════════════════════════════════════════════════════════
  // ═══════════════════════════════════════════════════════════════════════
  // 🔄 El hospital le dio la hora a OTRO paciente (2026-12-27). El agente manda
  // la cancelación de la cita vieja con `otroPacienteEnLaHora` y detrás el alta
  // de la nueva. El 23-dic dos citas del asistente quedaron vivas en AgenIA
  // aunque esa hora ya era de otras personas en el hospital.
  // ═══════════════════════════════════════════════════════════════════════
  describe('🔄 la hora pasó a otro paciente en el hospital', () => {
    const cancelacion = (payload: Record<string, unknown> = {}) =>
      evento({
        eventId: 'evt-otro-paciente',
        op: 'CANCEL',
        payload: {
          doctorExternalKey: '76',
          startTimeIso: '2026-09-10T12:00:00.000Z',
          patientDocument: '1054928310',
          cancelReason: 'El hospital dio esa hora a otro paciente',
          otroPacienteEnLaHora: true,
          ...payload,
        },
      });
    const citaViva = {
      id: 'apt-chat',
      scheduleSlotId: 'slot-1',
      patientId: 'pac-chat',
    };
    const detalle = () =>
      (prisma.syncAudit.create.mock.calls[0] as [{ data: any }])[0].data;

    beforeEach(() => {
      prisma.patientProfile = {
        // Con puntos y un cero delante: es el mismo documento.
        findUnique: jest.fn(async () => ({ cedula: '0.1054.928.310' })),
      };
    });

    it('la cita de AgenIA es de ese paciente: se cancela, el cupo sigue ocupado, no va a la lista y se le avisa', async () => {
      prisma.appointment.findFirst.mockResolvedValue(citaViva);
      tx.appointment.findFirst.mockResolvedValue(citaViva);

      const r = await aplicar(cancelacion());

      expect(r.applied).toBe(1);
      expect(prisma.patientProfile.findUnique).toHaveBeenCalledWith({
        where: { id: 'pac-chat' },
        select: { cedula: true },
      });
      expect(tx.appointment.update).toHaveBeenCalledWith({
        where: { id: 'apt-chat' },
        data: {
          status: 'CANCELLED',
          metaLog: {
            cancelledBy: 'MIRROR',
            reason: 'El hospital dio esa hora a otro paciente',
            observations: null,
            eventId: 'evt-otro-paciente',
            otroPacienteEnLaHora: true,
          },
        },
      });
      expect(tx.scheduleSlot.update).not.toHaveBeenCalled();
      expect(waitlist.cupoLiberadoPorElHospital).not.toHaveBeenCalled();
      expect(avisoCambio.alCancelarElHospital).toHaveBeenCalledWith(
        ORG,
        'apt-chat',
      );
      expect(detalle()).toMatchObject({ outcome: 'OK', entityId: 'apt-chat' });
      expect(detalle().detail).toContain('se canceló la cita de AgenIA');
    });

    it('la cita de AgenIA en esa hora es de un tercero: no se toca', async () => {
      prisma.appointment.findFirst.mockResolvedValue(citaViva);
      prisma.patientProfile.findUnique.mockResolvedValue({
        cedula: '24387319',
      });

      const r = await aplicar(cancelacion());

      expect(r.skipped).toBe(1);
      expect(tx.appointment.update).not.toHaveBeenCalled();
      expect(tx.scheduleSlot.update).not.toHaveBeenCalled();
      expect(avisoCambio.alCancelarElHospital).not.toHaveBeenCalled();
      expect(detalle().detail).toContain('es de un tercero');
    });

    it.each([[undefined], ['0'], ['abc']])(
      'sin un documento de verdad en el evento (%p) no se puede afirmar que sea suya: no se toca',
      async (patientDocument) => {
        prisma.appointment.findFirst.mockResolvedValue(citaViva);

        const r = await aplicar(cancelacion({ patientDocument }));

        expect(r.skipped).toBe(1);
        expect(tx.appointment.update).not.toHaveBeenCalled();
      },
    );

    it('AgenIA no tenía cita viva en esa hora: el cupo NO se libera (sigue ocupado en el hospital)', async () => {
      prisma.appointment.findFirst.mockResolvedValue(null);
      prisma.scheduleSlot.findFirst.mockResolvedValue({
        ...CUPO,
        isAvailable: false,
      });

      const r = await aplicar(cancelacion());

      expect(r.skipped).toBe(1);
      expect(r.errors).toBe(0);
      expect(tx.scheduleSlot.update).not.toHaveBeenCalled();
      expect(waitlist.cupoLiberadoPorElHospital).not.toHaveBeenCalled();
    });

    it('en el mismo lote, el alta que sigue monta la cita nueva sobre el cupo que quedó cerrado', async () => {
      prisma.appointment.findFirst
        .mockResolvedValueOnce(citaViva) // la cancelación encuentra la del chat
        .mockResolvedValueOnce(null); // el alta: ya no hay cita vigente
      tx.appointment.findFirst.mockResolvedValue(citaViva);
      prisma.scheduleSlot.findFirst
        .mockResolvedValueOnce(CUPO) // cancelación
        .mockResolvedValueOnce({ ...CUPO, isAvailable: false }); // alta
      pacientes.resolverOCrear.mockResolvedValueOnce({
        pacienteId: 'pac-ventanilla',
        creado: true,
        nota: 'paciente creado con los datos del HIS',
      });

      const r = await service.applyBatch(ORG, [
        cancelacion(),
        evento({
          eventId: 'evt-alta-nueva',
          payload: {
            doctorExternalKey: '76',
            startTimeIso: '2026-09-10T12:00:00.000Z',
            patientDocument: '24387319',
          },
        }),
      ]);

      expect(r).toMatchObject({ applied: 2, errors: 0 });
      expect(appointments.bookAppointment).toHaveBeenCalledWith(
        'pac-ventanilla',
        'slot-1',
        null,
        'MIRROR',
        ORG,
        { cupoCerradoPorElHis: true },
      );
    });

    it('una cancelación SIN la marca sigue como siempre: no pregunta de quién es y libera el cupo', async () => {
      prisma.appointment.findFirst.mockResolvedValue(citaViva);
      tx.appointment.findFirst.mockResolvedValue(citaViva);

      await aplicar(cancelacion({ otroPacienteEnLaHora: undefined }));

      expect(prisma.patientProfile.findUnique).not.toHaveBeenCalled();
      expect(tx.scheduleSlot.update).toHaveBeenCalledWith({
        where: { id: 'slot-1' },
        data: { isAvailable: true, serviceId: 'srv-1' },
      });
    });

    describe('asistencia con la marca', () => {
      const asistencia = (patientDocument: string) =>
        evento({
          eventId: 'evt-asistencia-otro',
          op: 'ATTENDANCE',
          payload: {
            doctorExternalKey: '76',
            startTimeIso: '2026-09-10T12:00:00.000Z',
            attendanceStatus: 'ATTENDED',
            patientDocument,
            otroPacienteEnLaHora: true,
          },
        });

      it('de otra persona que la de la cita de AgenIA: no se le anota', async () => {
        prisma.appointment.findFirst.mockResolvedValue(citaViva);

        const r = await aplicar(asistencia('24387319'));

        expect(r.skipped).toBe(1);
        expect(appointments.updateAttendance).not.toHaveBeenCalled();
      });

      it('del mismo paciente: se anota', async () => {
        prisma.appointment.findFirst.mockResolvedValue(citaViva);

        const r = await aplicar(asistencia('1054928310'));

        expect(r.applied).toBe(1);
        expect(appointments.updateAttendance).toHaveBeenCalledWith(
          'apt-chat',
          'ATTENDED',
          ORG,
          { origen: 'MIRROR' },
        );
      });
    });
  });

  describe('cita del hospital en un cupo que ya existía', () => {
    const CUPO_740 = {
      ...CUPO,
      id: 'slot-750',
      startTime: new Date('2026-11-13T12:50:00.000Z'),
      endTime: new Date('2026-11-13T13:30:00.000Z'),
    };
    const enCupo = (payload: Record<string, unknown> = {}) =>
      evento({
        payload: {
          doctorExternalKey: 'PS06',
          startTimeIso: '2026-11-13T12:50:00.000Z',
          patientDocument: '9696544',
          ...payload,
        },
      });

    beforeEach(() => {
      prisma.scheduleSlot.findFirst.mockResolvedValue(CUPO_740);
    });

    it('🚨 cierra los cupos LIBRES del médico que se cruzan con el cupo (el de 08:00)', async () => {
      tx.scheduleSlot.updateMany.mockResolvedValue({ count: 1 });

      await aplicar(enCupo());

      expect(tx.scheduleSlot.updateMany).toHaveBeenCalledWith({
        where: {
          organizationId: ORG,
          doctorId: 'doc-1',
          id: { not: 'slot-750' },
          isAvailable: true,
          startTime: { lt: new Date('2026-11-13T13:30:00.000Z') },
          endTime: { gt: new Date('2026-11-13T12:50:00.000Z') },
        },
        data: { isAvailable: false },
      });
      expect(prisma.syncAudit.create.mock.calls[0][0].data.detail).toContain(
        'se cerraron 1 cupo(s) libre(s)',
      );
    });

    it('si la cita dura MÁS que el cupo (rejilla de 20, cita de 40), cierra hasta el fin de la cita', async () => {
      await aplicar(enCupo({ endTimeIso: '2026-11-13T13:50:00.000Z' }));

      expect(
        tx.scheduleSlot.updateMany.mock.calls[0][0].where.startTime,
      ).toEqual({ lt: new Date('2026-11-13T13:50:00.000Z') });
    });

    it('🪞 el cierre va con origen MIRROR: nace en el HIS y no vuelve a él', async () => {
      await aplicar(enCupo());

      expect(tx.$executeRawUnsafe).toHaveBeenCalledWith(
        `SET LOCAL agenia.sync_origin = 'MIRROR'`,
      );
      expect(tx.$executeRawUnsafe.mock.invocationCallOrder[0]).toBeLessThan(
        tx.scheduleSlot.updateMany.mock.invocationCallOrder[0],
      );
    });

    it('sin vecinos que cerrar, la auditoría no dice nada de más', async () => {
      await aplicar(enCupo());

      expect(
        prisma.syncAudit.create.mock.calls[0][0].data.detail,
      ).not.toContain('se cerraron');
    });

    describe('🩺 el cupo toma el servicio de la cita del hospital', () => {
      // El barrido crea los cupos con el servicio del médico (medicina general),
      // pero el mismo médico atiende hipertensos en el mismo turno.
      const conServicio = (agenIAId: string | null) =>
        prisma.mirrorEntityMap.findFirst.mockImplementation(
          async ({ where }: any) =>
            where.entityType === 'SERVICE'
              ? agenIAId && { agenIAId }
              : { agenIAId: 'doc-1' },
        );

      const cambiosDeServicio = () =>
        tx.scheduleSlot.update.mock.calls.filter(
          ([arg]: any) => arg.data.serviceId !== undefined,
        );

      it('cita de hipertensos en un cupo de medicina general → el cupo pasa a hipertensos (MIRROR)', async () => {
        conServicio('srv-hta');

        await aplicar(enCupo({ serviceExternalKey: 'S39141-1' }));

        expect(tx.scheduleSlot.update).toHaveBeenCalledWith({
          where: { id: 'slot-750' },
          data: { serviceId: 'srv-hta' },
        });
        const i = tx.scheduleSlot.update.mock.calls.findIndex(
          ([arg]: any) => arg.data.serviceId,
        );
        expect(
          tx.$executeRawUnsafe.mock.invocationCallOrder.some(
            (o: number) =>
              o < tx.scheduleSlot.update.mock.invocationCallOrder[i],
          ),
        ).toBe(true);
        expect(prisma.syncAudit.create.mock.calls[0][0].data.detail).toContain(
          'cupo con el servicio de la cita (S39141-1)',
        );
      });

      it('mismo servicio → no se escribe nada', async () => {
        conServicio('srv-1');

        await aplicar(enCupo({ serviceExternalKey: 'S39141' }));

        expect(cambiosDeServicio()).toEqual([]);
      });

      it('sin servicio en el evento → el cupo queda como estaba', async () => {
        await aplicar(enCupo());

        expect(cambiosDeServicio()).toEqual([]);
      });

      it('también cuando el cupo ya tenía su cita (la alinea igual, no crea nada)', async () => {
        conServicio('srv-hta');
        prisma.scheduleSlot.findFirst.mockResolvedValue({
          ...CUPO_740,
          isAvailable: false,
        });
        prisma.appointment.findFirst.mockResolvedValue({ id: 'apt-viva' });

        const r = await aplicar(enCupo({ serviceExternalKey: 'S39141-1' }));

        expect(r.applied).toBe(1);
        expect(tx.scheduleSlot.update).toHaveBeenCalledWith({
          where: { id: 'slot-750' },
          data: { serviceId: 'srv-hta' },
        });
        expect(appointments.bookAppointment).not.toHaveBeenCalled();
      });
    });
  });

  // ════════════════════════════════════════════════════════════════════════
  // 🏥 La agenda la define el hospital. Una cita suya que no cae en ningún cupo
  // de AgenIA (otra duración, otro desfase, o un turno que aún no se importó)
  // ya no se rechaza: AgenIA crea el cupo a la medida. Antes quedaba en ERROR y
  // el agente no la reintentaba nunca (21 citas reales el 2026-10-06).
  // ════════════════════════════════════════════════════════════════════════
  describe('cita del hospital que no cae en ningún cupo de AgenIA', () => {
    const INICIO = '2026-11-06T20:00:00.000Z'; // 15:00 en Bogotá
    const sinCupo = (payload: Record<string, unknown> = {}) =>
      evento({
        payload: {
          doctorExternalKey: 'PS08',
          startTimeIso: INICIO,
          patientDocument: '9696544',
          ...payload,
        },
      });

    beforeEach(() => {
      prisma.scheduleSlot.findFirst.mockResolvedValue(null);
    });

    it('crea el cupo con la hora y la duración REAL de la cita del hospital', async () => {
      const r = await aplicar(
        sinCupo({ endTimeIso: '2026-11-06T20:30:00.000Z' }),
      );

      expect(r.applied).toBe(1);
      expect(r.errors).toBe(0);
      expect(tx.scheduleSlot.create).toHaveBeenCalledWith({
        data: {
          organizationId: ORG,
          doctorId: 'doc-1',
          serviceId: 'srv-1',
          startTime: new Date(INICIO),
          endTime: new Date('2026-11-06T20:30:00.000Z'),
          isAvailable: true,
        },
      });
    });

    it('🪞 todo con origen MIRROR: el cupo nace del HIS y no vuelve a él', async () => {
      await aplicar(sinCupo());

      expect(tx.$executeRawUnsafe).toHaveBeenCalledWith(
        `SET LOCAL agenia.sync_origin = 'MIRROR'`,
      );
      expect(tx.$executeRawUnsafe.mock.invocationCallOrder[0]).toBeLessThan(
        tx.scheduleSlot.create.mock.invocationCallOrder[0],
      );
    });

    it('cierra los cupos LIBRES del médico que se cruzan con la cita (no se puede vender 14:50 ni 15:10)', async () => {
      await aplicar(sinCupo({ endTimeIso: '2026-11-06T20:30:00.000Z' }));

      expect(tx.scheduleSlot.updateMany).toHaveBeenCalledWith({
        where: {
          organizationId: ORG,
          doctorId: 'doc-1',
          id: { not: 'slot-nuevo' },
          isAvailable: true,
          startTime: { lt: new Date('2026-11-06T20:30:00.000Z') },
          endTime: { gt: new Date(INICIO) },
        },
        data: { isAvailable: false },
      });
    });

    it('sin paciente que dar de alta, ocupa el cupo nuevo igual (no se vuelve a vender esa hora)', async () => {
      await aplicar(sinCupo());

      expect(tx.scheduleSlot.update).toHaveBeenCalledWith({
        where: { id: 'slot-nuevo' },
        data: { isAvailable: false },
      });
    });

    it('con paciente, la cita se reserva en el cupo nuevo (bot y recordatorio la ven)', async () => {
      pacientes.resolverOCrear.mockResolvedValue({
        pacienteId: 'pac-1',
        motivo: 'CREADO',
        candidatos: [],
        nota: 'paciente creado',
      });

      await aplicar(sinCupo());

      expect(appointments.bookAppointment).toHaveBeenCalledWith(
        'pac-1',
        'slot-nuevo',
        null,
        'MIRROR',
        ORG,
        { cupoCerradoPorElHis: false },
      );
    });

    it('si el barrido acaba de crear ese mismo cupo, lo usa en vez de duplicarlo', async () => {
      tx.scheduleSlot.findFirst.mockResolvedValue({
        id: 'slot-del-barrido',
        isAvailable: true,
        doctorId: 'doc-1',
        startTime: new Date(INICIO),
      });

      await aplicar(sinCupo());

      expect(tx.scheduleSlot.create).not.toHaveBeenCalled();
      expect(tx.scheduleSlot.update).toHaveBeenCalledWith({
        where: { id: 'slot-del-barrido' },
        data: { isAvailable: false },
      });
    });

    describe('duración cuando el hospital no la manda', () => {
      const finCreado = () =>
        tx.scheduleSlot.create.mock.calls[0][0].data.endTime as Date;
      const minutos = () =>
        (finCreado().getTime() - new Date(INICIO).getTime()) / 60_000;

      it('usa la del médico en el mapeo', async () => {
        prisma.hospitalMirrorConfig.findUnique.mockResolvedValue({
          mappingJson: { duracionMinutos: 20, duracionPorMedico: { PS08: 30 } },
        });
        await aplicar(sinCupo());
        expect(minutos()).toBe(30);
      });

      it('si el médico no tiene, la general del mapeo', async () => {
        prisma.hospitalMirrorConfig.findUnique.mockResolvedValue({
          mappingJson: { duracionMinutos: 15 },
        });
        await aplicar(sinCupo());
        expect(minutos()).toBe(15);
      });

      it('sin mapeo, 20 minutos', async () => {
        await aplicar(sinCupo());
        expect(minutos()).toBe(20);
      });

      it('una duración absurda del HIS (fin antes del inicio) se ignora', async () => {
        await aplicar(sinCupo({ endTimeIso: '2026-11-06T19:00:00.000Z' }));
        expect(minutos()).toBe(20);
      });

      it('una duración de más de 8 horas se ignora', async () => {
        await aplicar(sinCupo({ endTimeIso: '2026-11-07T20:00:00.000Z' }));
        expect(minutos()).toBe(20);
      });
    });

    it('el servicio de la cita, si está homologado, manda sobre el del médico', async () => {
      prisma.mirrorEntityMap.findFirst.mockImplementation(
        async ({ where }: any) =>
          where.entityType === 'SERVICE'
            ? { agenIAId: 'srv-de-la-cita' }
            : { agenIAId: 'doc-1' },
      );

      await aplicar(sinCupo({ serviceExternalKey: '890208' }));

      expect(tx.scheduleSlot.create.mock.calls[0][0].data.serviceId).toBe(
        'srv-de-la-cita',
      );
    });

    it('🩺 servicio de la cita sin homologar → se homologa INACTIVO, nunca el del médico', async () => {
      // Con el del médico (medicina general), una cita de un servicio que no
      // conocemos entraría al bot por la puerta de atrás.
      prisma.mirrorEntityMap.findFirst.mockImplementation(
        async ({ where }: any) =>
          where.entityType === 'SERVICE' ? null : { agenIAId: 'doc-1' },
      );

      await aplicar(sinCupo({ serviceExternalKey: '999999' }));

      expect(tx.medicalService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            organizationId: ORG,
            name: 'Servicio de prueba',
            isActive: false,
          },
        }),
      );
      expect(tx.mirrorEntityMap.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          entityType: 'SERVICE',
          externalKey: '999999',
          agenIAId: 'srv-nuevo',
        }),
      });
      expect(tx.scheduleSlot.create.mock.calls[0][0].data.serviceId).toBe(
        'srv-nuevo',
      );
    });

    it('servicio sin homologar con el mismo nombre que uno de AgenIA → se enlaza a ese', async () => {
      prisma.mirrorEntityMap.findFirst.mockImplementation(
        async ({ where }: any) =>
          where.entityType === 'SERVICE' ? null : { agenIAId: 'doc-1' },
      );
      tx.medicalService.findFirst.mockResolvedValueOnce({
        id: 'srv-existente',
      });

      await aplicar(sinCupo({ serviceExternalKey: '999999' }));

      expect(tx.medicalService.create).not.toHaveBeenCalled();
      expect(tx.scheduleSlot.create.mock.calls[0][0].data.serviceId).toBe(
        'srv-existente',
      );
    });

    it('una CANCELACIÓN sin cupo se omite (la cita nunca estuvo en AgenIA), no es error', async () => {
      const r = await aplicar(
        evento({
          eventId: 'evt-cancel-sin-cupo',
          op: 'CANCEL',
          payload: { doctorExternalKey: 'PS08', startTimeIso: INICIO },
        }),
      );

      expect(r).toMatchObject({ skipped: 1, errors: 0 });
      expect(tx.scheduleSlot.create).not.toHaveBeenCalled();
    });

    it('un médico que no espejamos sigue omitiéndose: no se le crean cupos', async () => {
      prisma.mirrorEntityMap.findFirst.mockResolvedValue(null);

      const r = await aplicar(sinCupo());

      expect(r.skipped).toBe(1);
      expect(tx.scheduleSlot.create).not.toHaveBeenCalled();
    });
  });

  describe('desenlace de atención', () => {
    it('sin desenlace se rechaza', async () => {
      const r = await aplicar(
        evento({ op: 'ATTENDANCE', payload: { agenIAAppointmentId: 'apt-1' } }),
      );
      expect(r.errors).toBe(1);
    });

    it('un valor fuera del vocabulario se rechaza con la lista de válidos', async () => {
      const r = await aplicar(
        evento({
          op: 'ATTENDANCE',
          payload: { agenIAAppointmentId: 'apt-1', attendanceStatus: 'VINO' },
        }),
      );

      expect(r.errors).toBe(1);
      expect(prisma.syncAudit.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          detail: expect.stringContaining('PENDING, ATTENDED, NO_SHOW'),
        }),
      });
    });

    it.each(['PENDING', 'ATTENDED', 'NO_SHOW'])('%s se aplica', async (v) => {
      const r = await aplicar(
        evento({
          op: 'ATTENDANCE',
          payload: { agenIAAppointmentId: 'apt-1', attendanceStatus: v },
        }),
      );

      expect(r.applied).toBe(1);
      expect(appointments.updateAttendance).toHaveBeenCalledWith(
        'apt-1',
        v,
        ORG,
        { origen: 'MIRROR' },
      );
    });

    it('🚨 resuelto por médico+hora, la cita buscada en el cupo tiene que ser la VIGENTE, no una ya cancelada', async () => {
      // Mismo defecto que ya se corrigió en la cancelación entrante y por la
      // misma razón: un cupo puede tener una cita CANCELLED como historia y
      // una vigente encima (la campaña de certificación dejó tres así). Sin
      // el filtro, el desenlace de atención podía escribirse sobre la cita
      // equivocada.
      prisma.appointment.findFirst.mockResolvedValue({
        id: 'apt-vigente',
        scheduleSlotId: 'slot-1',
      });

      await aplicar(
        evento({
          op: 'ATTENDANCE',
          payload: {
            doctorExternalKey: '76',
            startTimeIso: '2026-09-10T12:00:00.000Z',
            attendanceStatus: 'ATTENDED',
          },
        }),
      );

      expect(prisma.appointment.findFirst).toHaveBeenCalledWith({
        where: {
          scheduleSlotId: 'slot-1',
          organizationId: ORG,
          status: { not: 'CANCELLED' },
        },
      });
      expect(appointments.updateAttendance).toHaveBeenCalledWith(
        'apt-vigente',
        'ATTENDED',
        ORG,
        { origen: 'MIRROR' },
      );
    });
  });

  describe('auditoría e idempotencia del lote', () => {
    it('un lote mixto reporta cada categoría por separado', async () => {
      prisma.syncInbox.findUnique
        .mockResolvedValueOnce({ id: 'x' }) // ya visto
        .mockResolvedValue(null);
      appointments.bookAppointment
        .mockResolvedValueOnce({ success: false }) // conflicto
        .mockResolvedValue({ success: true, appointmentId: 'a' });

      const r = await service.applyBatch(ORG, [
        evento({ eventId: 'ya-visto' }),
        evento({
          eventId: 'conflicto',
          payload: { agenIAPatientId: 'p', agenIAScheduleSlotId: 's' },
        }),
        evento({
          eventId: 'bueno',
          payload: { agenIAPatientId: 'p', agenIAScheduleSlotId: 's' },
        }),
        evento({ eventId: 'roto', op: 'DELETE' }),
      ]);

      expect(r).toEqual({ applied: 1, skipped: 1, conflicts: 1, errors: 1 });
    });

    it('la fila de idempotencia se escribe DESPUÉS de aplicar, nunca antes', async () => {
      const orden: string[] = [];
      appointments.bookAppointment.mockImplementation(async () => {
        orden.push('aplicar');
        return { success: true, appointmentId: 'a' };
      });
      prisma.syncInbox.create.mockImplementation(async () => {
        orden.push('inbox');
      });

      await aplicar(
        evento({
          payload: { agenIAPatientId: 'p', agenIAScheduleSlotId: 's' },
        }),
      );

      expect(orden).toEqual(['aplicar', 'inbox']);
    });

    it('la auditoría de un conflicto se marca CONFLICT, no OK', async () => {
      appointments.bookAppointment.mockResolvedValue({ success: false });

      await aplicar(
        evento({
          payload: { agenIAPatientId: 'p', agenIAScheduleSlotId: 's' },
        }),
      );

      expect(prisma.syncAudit.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ outcome: 'CONFLICT' }),
      });
    });
  });
});
