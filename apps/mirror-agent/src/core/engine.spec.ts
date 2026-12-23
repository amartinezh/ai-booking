import { MirrorEngine, translateOutboxAppointment } from './engine';
import type { MirrorApiClient } from './mirror-api-client';
import type { HisDriver } from './driver.interface';
import type { AgentStateStore } from './agent-state-store';
import type { OutboxEventDto } from '@agenia/shared';

describe('translateOutboxAppointment', () => {
  it('mapea la fila cruda de Postgres a payload canónico', () => {
    const dto: OutboxEventDto = {
      seq: '5',
      eventId: 'evt-1',
      entityType: 'APPOINTMENT',
      entityId: 'apt1',
      op: 'INSERT',
      payload: {
        id: 'apt1',
        patientId: 'pat1',
        scheduleSlotId: 'slot1',
        status: 'SCHEDULED',
      },
      createdAt: '2026-08-27T10:00:00.000Z',
    };

    const canonical = translateOutboxAppointment(dto);

    expect(canonical).toEqual({
      eventId: 'evt-1',
      entityType: 'APPOINTMENT',
      op: 'INSERT',
      occurredAtIso: '2026-08-27T10:00:00.000Z',
      // `objectContaining` en vez de igualdad exacta: el contexto que el
      // servidor resuelve (hora, médico, servicio, cupo anterior) crece con
      // cada driver nuevo, y fijar la forma completa aquí obliga a tocar este
      // test cada vez sin que aporte nada. Lo que importa es la identidad.
      payload: expect.objectContaining({
        agenIAAppointmentId: 'apt1',
        agenIAPatientId: 'pat1',
        agenIAScheduleSlotId: 'slot1',
        status: 'SCHEDULED',
      }),
    });
  });

  it('si el payload no trae id, cae al entityId del outbox (nunca queda sin identidad)', () => {
    const dto: OutboxEventDto = {
      seq: '1',
      eventId: 'evt-2',
      entityType: 'APPOINTMENT',
      entityId: 'apt-fallback',
      op: 'DELETE',
      payload: {},
      createdAt: new Date().toISOString(),
    };

    const canonical = translateOutboxAppointment(dto);
    expect(canonical.payload.agenIAAppointmentId).toBe('apt-fallback');
  });
});

describe('MirrorEngine', () => {
  let api: jest.Mocked<MirrorApiClient>;
  let driver: jest.Mocked<HisDriver>;
  let state: AgentStateStore;
  let engine: MirrorEngine;

  const outboxEvent = (
    overrides: Partial<OutboxEventDto> = {},
  ): OutboxEventDto => ({
    seq: '1',
    eventId: 'evt-1',
    entityType: 'APPOINTMENT',
    entityId: 'apt1',
    op: 'INSERT',
    payload: { id: 'apt1', patientId: 'p1', scheduleSlotId: 's1' },
    createdAt: new Date().toISOString(),
    ...overrides,
  });

  beforeEach(() => {
    api = {
      handshake: jest.fn(),
      getPendingEvents: jest.fn(),
      ack: jest.fn(),
      pushChanges: jest.fn(),
      heartbeat: jest.fn(),
      reconcile: jest.fn(),
      uploadAvailability: jest.fn(),
      uploadCatalog: jest.fn(),
      getPendingNoticeRequests: jest.fn(),
      pushNoticeRoster: jest.fn(),
      getPendingLookupRequests: jest.fn(),
      pushLookupResult: jest.fn(),
      getAttentionSummaryState: jest.fn(),
      pushAttentionSummaries: jest.fn(),
      getClinicalHistoryState: jest.fn(),
      pushClinicalHistory: jest.fn(),
      getClinicalCatalogsState: jest.fn(),
      pushClinicalCatalog: jest.fn(),
      getChronicFollowupState: jest.fn(),
      pushChronicFollowup: jest.fn(),
      getRuralZoneState: jest.fn(),
      pushRuralZoneBatch: jest.fn(),
    };
    driver = {
      key: 'test-driver',
      connect: jest.fn(),
      disconnect: jest.fn(),
      healthCheck: jest.fn(),
      fetchAvailability: jest.fn(),
      detectChanges: jest.fn(),
      createAppointment: jest.fn(),
      cancelAppointment: jest.fn(),
      rescheduleAppointment: jest.fn(),
      updateAttendance: jest.fn(),
      snapshotAppointments: jest.fn(),
      fetchCatalog: jest.fn(),
      resolveCatalogMapping: jest.fn(),
    };

    const outboxCursor = { value: '0' };
    const driverCursor = { value: null as unknown };
    const applied = new Set<string>();
    state = {
      getOutboxCursor: () => Promise.resolve(outboxCursor.value),
      setOutboxCursor: (seq) => {
        outboxCursor.value = seq;
        return Promise.resolve();
      },
      getDriverCursor: () => Promise.resolve(driverCursor.value),
      setDriverCursor: (c) => {
        driverCursor.value = c;
        return Promise.resolve();
      },
      hasAppliedLocally: (id) => Promise.resolve(applied.has(id)),
      markAppliedLocally: (id) => {
        applied.add(id);
        return Promise.resolve();
      },
    };

    engine = new MirrorEngine(api, driver, state, '0.1.0-test');
  });

  describe('pullAndApplyOutboxEvents — despacho por op', () => {
    it('op=INSERT → driver.createAppointment', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ op: 'INSERT' }),
      ]);
      driver.createAppointment.mockResolvedValueOnce({ success: true });

      const result = await engine.pullAndApplyOutboxEvents();

      expect(driver.createAppointment).toHaveBeenCalledTimes(1);
      expect(driver.cancelAppointment).not.toHaveBeenCalled();
      expect(result).toEqual({
        applied: 1,
        skippedIdempotent: 0,
        skippedUnsupported: 0,
        failed: 0,
        failures: [],
      });
    });

    it('op=DELETE → driver.cancelAppointment', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ op: 'DELETE' }),
      ]);
      driver.cancelAppointment.mockResolvedValueOnce({ success: true });

      await engine.pullAndApplyOutboxEvents();

      expect(driver.cancelAppointment).toHaveBeenCalledTimes(1);
    });

    it('op=UPDATE sin cancelación ni reagendamiento → se salta, no llama a ningún método de escritura', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ op: 'UPDATE' }),
      ]);

      const result = await engine.pullAndApplyOutboxEvents();

      expect(driver.updateAttendance).not.toHaveBeenCalled();
      expect(driver.cancelAppointment).not.toHaveBeenCalled();
      expect(driver.rescheduleAppointment).not.toHaveBeenCalled();
      expect(result.skippedUnsupported).toBe(1);
      expect(result.failed).toBe(0);
    });
  });

  describe('idempotencia local', () => {
    it('event_id ya aplicado localmente → NO vuelve a llamar al driver, pero sí hace ack', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'evt-dup' }),
      ]);
      driver.createAppointment.mockResolvedValueOnce({ success: true });

      // Primera pasada: se aplica y se marca localmente.
      await engine.pullAndApplyOutboxEvents();
      expect(driver.createAppointment).toHaveBeenCalledTimes(1);

      // Segunda pasada: el servidor reenvía el mismo evento (ack se perdió,
      // por ejemplo) — el agente NO debe volver a tocar el HIS.
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'evt-dup' }),
      ]);
      const result = await engine.pullAndApplyOutboxEvents();

      expect(driver.createAppointment).toHaveBeenCalledTimes(1); // sigue en 1
      expect(result.skippedIdempotent).toBe(1);
    });
  });

  describe('reporte de éxito/fallo al servidor', () => {
    it('éxito → va en seqs; fallo → va en failedSeqs, NUNCA se pierde en silencio', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'ok-1', seq: '10' }),
        outboxEvent({ eventId: 'fail-1', seq: '11' }),
      ]);
      driver.createAppointment
        .mockResolvedValueOnce({ success: true })
        .mockResolvedValueOnce({ success: false, message: 'HIS lo rechazó' });

      await engine.pullAndApplyOutboxEvents();

      expect(api.ack).toHaveBeenCalledWith({
        seqs: ['10'],
        failedSeqs: ['11'],
        skippedSeqs: [],
        failures: [{ seq: '11', error: 'HIS lo rechazó' }],
      });
    });
  });

  // El motivo de cada fallo viaja al servidor. Antes solo existía en el journal
  // de esta VM: saber por qué un evento cayó a dead-letter exigía entrar por SSH
  // (docs/PLAN_RASTREO_PACIENTE.md §8 #4).
  describe('el ack lleva el MOTIVO de cada fallo', () => {
    it('failedSeqs sigue yendo (lo entienden todas las versiones de la API) y failures la completa con el porqué', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'motivo-1', seq: '90' }),
        outboxEvent({ eventId: 'motivo-2', seq: '91' }),
      ]);
      driver.createAppointment
        .mockResolvedValueOnce({
          success: false,
          message: 'violación de PK: cupo ya vendido',
        })
        .mockRejectedValueOnce(new Error('Failed to connect'));

      await engine.pullAndApplyOutboxEvents();

      const ack = api.ack.mock.calls[0][0];
      expect(ack.failedSeqs).toEqual(['90', '91']);
      expect(ack.failures).toEqual([
        { seq: '90', error: 'violación de PK: cupo ya vendido' },
        { seq: '91', error: 'Failed to connect' },
      ]);
    });

    it('un rechazo del driver SIN mensaje igual deja un motivo legible, nunca vacío', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'motivo-3', seq: '92' }),
      ]);
      driver.createAppointment.mockResolvedValueOnce({ success: false });

      await engine.pullAndApplyOutboxEvents();

      const failures = api.ack.mock.calls[0][0].failures ?? [];
      expect(failures).toEqual([
        { seq: '92', error: 'rechazado por el driver, sin detalle' },
      ]);
    });

    it('🏥 un RECHAZO DEFINITIVO del HIS viaja marcado, y sigue contando como fallo para las APIs viejas', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'rechazo-1', seq: '94' }),
      ]);
      driver.createAppointment.mockResolvedValueOnce({
        success: false,
        rechazoDelHis: true,
        message: 'se cruza con otra cita del HIS',
      });

      await engine.pullAndApplyOutboxEvents();

      const ack = api.ack.mock.calls[0][0];
      // Una API que no conoce `rechazoDelHis` lo ignora y lo trata como fallo:
      // sin el seq en failedSeqs, quedaría pendiente y se reintentaría para siempre.
      expect(ack.failedSeqs).toEqual(['94']);
      expect(ack.failures).toEqual([
        {
          seq: '94',
          error: 'se cruza con otra cita del HIS',
          rechazoDelHis: true,
        },
      ]);
    });

    it('un lote sin fallos manda failures vacío', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'motivo-4', seq: '93' }),
      ]);
      driver.createAppointment.mockResolvedValueOnce({ success: true });

      await engine.pullAndApplyOutboxEvents();

      expect(api.ack.mock.calls[0][0].failures).toEqual([]);
    });
  });

  // ⚠️ El bloque que faltaba. TODOS los mocks de driver de este archivo usan
  // `mockResolvedValue`, es decir, drivers que DEVUELVEN un resultado. El
  // único driver real del repo hace lo contrario: LANZA, porque sus métodos
  // de escritura siguen sin implementar. Por eso los 11 tests de este archivo
  // pasaban en verde mientras el camino real fallaba el 100% de las veces.
  describe('el driver LANZA en vez de devolver {success:false}', () => {
    it('no aborta el lote: se hace ack igual y el seq va en failedSeqs', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'boom-1', seq: '20' }),
      ]);
      driver.createAppointment.mockRejectedValueOnce(
        new Error('createAppointment: pendiente de Fase 3'),
      );

      const result = await engine.pullAndApplyOutboxEvents();

      // Lo crítico: el ack SÍ ocurre. Sin él el servidor nunca sube `attempts`,
      // el evento no llega jamás a dead-letter y no se dispara ninguna alerta.
      expect(api.ack).toHaveBeenCalledWith({
        seqs: [],
        failedSeqs: ['20'],
        skippedSeqs: [],
        failures: [
          { seq: '20', error: 'createAppointment: pendiente de Fase 3' },
        ],
      });
      expect(result.failed).toBe(1);
      expect(result.applied).toBe(0);
    });

    it('reporta el motivo y marca que fue una excepción, no un rechazo', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'boom-2', seq: '21' }),
      ]);
      driver.createAppointment.mockRejectedValueOnce(
        new Error('el HIS cerró la conexión'),
      );

      const { failures } = await engine.pullAndApplyOutboxEvents();

      expect(failures).toEqual([
        {
          seq: '21',
          eventId: 'boom-2',
          message: 'el HIS cerró la conexión',
          threw: true,
        },
      ]);
    });

    it('un evento que revienta NO impide que los siguientes se apliquen', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'boom-3', seq: '30' }),
        outboxEvent({ eventId: 'ok-3', seq: '31' }),
      ]);
      driver.createAppointment
        .mockRejectedValueOnce(new Error('revienta'))
        .mockResolvedValueOnce({ success: true });

      const result = await engine.pullAndApplyOutboxEvents();

      // Capa 3 del plan §6: un evento que falla bloquea solo su entidad.
      expect(result.applied).toBe(1);
      expect(result.failed).toBe(1);
      expect(api.ack).toHaveBeenCalledWith({
        seqs: ['31'],
        failedSeqs: ['30'],
        skippedSeqs: [],
        failures: [{ seq: '30', error: expect.any(String) }],
      });
    });

    it('el evento que lanzó NO se marca aplicado localmente: se reintenta', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'boom-4', seq: '40' }),
      ]);
      driver.createAppointment.mockRejectedValueOnce(new Error('revienta'));
      await engine.pullAndApplyOutboxEvents();

      // Segunda pasada: el servidor lo reenvía y el driver ya funciona.
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'boom-4', seq: '40' }),
      ]);
      driver.createAppointment.mockResolvedValueOnce({ success: true });
      const segunda = await engine.pullAndApplyOutboxEvents();

      expect(segunda.applied).toBe(1);
      expect(segunda.skippedIdempotent).toBe(0);
    });

    it('el cursor avanza aunque todo el lote haya reventado', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'b1', seq: '50' }),
        outboxEvent({ eventId: 'b2', seq: '51' }),
      ]);
      driver.createAppointment.mockRejectedValue(new Error('revienta'));

      await engine.pullAndApplyOutboxEvents();

      expect(await state.getOutboxCursor()).toBe('51');
    });

    it('un rechazo normal se distingue de una excepción', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ eventId: 'rechazo', seq: '60' }),
      ]);
      driver.createAppointment.mockResolvedValueOnce({
        success: false,
        message: 'violación de PK: el cupo ya está ocupado',
      });

      const { failures } = await engine.pullAndApplyOutboxEvents();

      expect(failures[0].threw).toBeUndefined();
      expect(failures[0].message).toBe(
        'violación de PK: el cupo ya está ocupado',
      );
    });
  });

  // 🛑 D3: nunca una escritura a medias en el HIS. Si el servidor entrega un
  // evento cuya homologación está incompleta, el motor lo rechaza SIN llamar
  // al driver — una cita sin código de médico en la agenda del hospital es
  // peor que una cita que no llegó.
  describe('homologación incompleta', () => {
    it('NO llama al driver cuando faltan claves del HIS', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({
          seq: '70',
          context: { missingMappings: ['DOCTOR doc-abc'] },
        }),
      ]);

      const result = await engine.pullAndApplyOutboxEvents();

      expect(driver.createAppointment).not.toHaveBeenCalled();
      expect(driver.cancelAppointment).not.toHaveBeenCalled();
      expect(driver.updateAttendance).not.toHaveBeenCalled();
      expect(result.failed).toBe(1);
    });

    it('el motivo dice qué falta y dónde arreglarlo', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({
          seq: '71',
          context: { missingMappings: ['DOCTOR doc-abc', 'SERVICE svc-xyz'] },
        }),
      ]);

      const { failures } = await engine.pullAndApplyOutboxEvents();

      expect(failures[0].message).toContain('DOCTOR doc-abc');
      expect(failures[0].message).toContain('SERVICE svc-xyz');
      expect(failures[0].message).toContain('MirrorEntityMap');
      // No es una excepción: es un rechazo deliberado y ordenado.
      expect(failures[0].threw).toBeUndefined();
    });

    it('se reporta como failedSeq: entra al backoff y acaba en dead-letter', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ seq: '72', context: { missingMappings: ['DOCTOR d1'] } }),
      ]);

      await engine.pullAndApplyOutboxEvents();

      expect(api.ack).toHaveBeenCalledWith({
        seqs: [],
        failedSeqs: ['72'],
        skippedSeqs: [],
        failures: [
          {
            seq: '72',
            error: expect.stringContaining('homologación incompleta'),
          },
        ],
      });
    });

    it('missingMappings vacío no bloquea nada', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ seq: '73', context: { missingMappings: [] } }),
      ]);
      driver.createAppointment.mockResolvedValueOnce({ success: true });

      const result = await engine.pullAndApplyOutboxEvents();

      expect(driver.createAppointment).toHaveBeenCalledTimes(1);
      expect(result.applied).toBe(1);
    });

    it('el driver recibe las claves del HIS ya resueltas', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({
          seq: '74',
          context: {
            doctorExternalKey: '76',
            serviceExternalKey: 'S39141-1',
            startTimeIso: '2026-09-03T12:20:00.000Z',
            patientDocument: '9696544',
          },
        }),
      ]);
      driver.createAppointment.mockResolvedValueOnce({ success: true });

      await engine.pullAndApplyOutboxEvents();

      const recibido = driver.createAppointment.mock.calls[0][0];
      expect(recibido.payload.doctorExternalKey).toBe('76');
      expect(recibido.payload.serviceExternalKey).toBe('S39141-1');
      expect(recibido.payload.startTimeIso).toBe('2026-09-03T12:20:00.000Z');
      expect(recibido.payload.patientDocument).toBe('9696544');
    });
  });

  // ⚠️ DEFECTO 11. AgenIA modela la CANCELACIÓN como un cambio de estado, no
  // como un DELETE de la fila: `status = 'CANCELLED'`. El motor enrutaba todo
  // UPDATE a `updateAttendance`, así que una cancelación por WhatsApp llegaba
  // al hospital como una actualización de asistencia — el hospital nunca se
  // enteraba y el cupo seguía vendido en su agenda.
  describe('UPDATE no es una sola cosa', () => {
    const conPayload = (payload: Record<string, unknown>, ctx = {}) =>
      outboxEvent({
        seq: '90',
        op: 'UPDATE',
        payload,
        context: ctx,
      });

    it('estado CANCELLED → cancelAppointment, NO updateAttendance', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        conPayload({ id: 'apt1', status: 'CANCELLED' }),
      ]);
      driver.cancelAppointment.mockResolvedValueOnce({ success: true });

      await engine.pullAndApplyOutboxEvents();

      expect(driver.cancelAppointment).toHaveBeenCalledTimes(1);
      expect(driver.updateAttendance).not.toHaveBeenCalled();
    });

    it('la cancelación viaja con op CANONICAL "CANCEL"', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        conPayload({ id: 'apt1', status: 'CANCELLED' }),
      ]);
      driver.cancelAppointment.mockResolvedValueOnce({ success: true });

      await engine.pullAndApplyOutboxEvents();

      expect(driver.cancelAppointment.mock.calls[0][0].op).toBe('CANCEL');
    });

    it('el cupo cambió → rescheduleAppointment', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        conPayload(
          { id: 'apt1', status: 'SCHEDULED' },
          {
            startTimeIso: '2026-09-03T13:00:00.000Z',
            previousStartTimeIso: '2026-09-03T12:00:00.000Z',
            previousDoctorExternalKey: '76',
          },
        ),
      ]);
      driver.rescheduleAppointment.mockResolvedValueOnce({ success: true });

      await engine.pullAndApplyOutboxEvents();

      expect(driver.rescheduleAppointment).toHaveBeenCalledTimes(1);
      expect(driver.cancelAppointment).not.toHaveBeenCalled();
      expect(driver.createAppointment).not.toHaveBeenCalled();
    });

    // ⚠️ DEAD-LETTER FANTASMA. `updateAttendance()` está sin implementar a
    // propósito (decisión en contra, no "pendiente" — ver ESTADO.md: la
    // asistencia la marca el hospital en su app, el agente ya la lee).
    // Antes de este fix, CUALQUIER UPDATE que no fuera cancelación ni
    // reagendamiento caía aquí y `updateAttendance()` siempre lanzaba — así
    // que hasta un campo 100% interno de AgenIA como `reminderSentAt` (lo
    // toca el cron de recordatorios en cada cita) quemaba diez intentos y
    // terminaba en dead-letter sin que nada estuviera realmente roto.
    it('el cupo NO cambió (asistencia o cualquier otro campo) → se salta, NO llama a updateAttendance', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        conPayload(
          { id: 'apt1', status: 'SCHEDULED', attendanceStatus: 'ATTENDED' },
          {
            startTimeIso: '2026-09-03T12:00:00.000Z',
            previousStartTimeIso: '2026-09-03T12:00:00.000Z',
          },
        ),
      ]);

      const result = await engine.pullAndApplyOutboxEvents();

      expect(driver.updateAttendance).not.toHaveBeenCalled();
      expect(driver.rescheduleAppointment).not.toHaveBeenCalled();
      expect(result.skippedUnsupported).toBe(1);
      expect(result.failed).toBe(0);
    });

    it('una cancelación gana sobre un cambio de cupo simultáneo', async () => {
      // Estado terminal: si la cita quedó cancelada, da igual a qué cupo
      // apuntara. Reagendar una cita cancelada dejaría un cupo vendido.
      api.getPendingEvents.mockResolvedValueOnce([
        conPayload(
          { id: 'apt1', status: 'CANCELLED' },
          {
            startTimeIso: '2026-09-03T13:00:00.000Z',
            previousStartTimeIso: '2026-09-03T12:00:00.000Z',
          },
        ),
      ]);
      driver.cancelAppointment.mockResolvedValueOnce({ success: true });

      await engine.pullAndApplyOutboxEvents();

      expect(driver.cancelAppointment).toHaveBeenCalledTimes(1);
      expect(driver.rescheduleAppointment).not.toHaveBeenCalled();
    });

    it('un DELETE físico también es una cancelación para el HIS', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ seq: '91', op: 'DELETE' }),
      ]);
      driver.cancelAppointment.mockResolvedValueOnce({ success: true });

      await engine.pullAndApplyOutboxEvents();

      expect(driver.cancelAppointment).toHaveBeenCalledTimes(1);
    });
  });

  describe('cursor', () => {
    it('avanza el cursor local al último seq recibido, incluso si algo falló', async () => {
      api.getPendingEvents.mockResolvedValueOnce([
        outboxEvent({ seq: '7' }),
        outboxEvent({ eventId: 'e2', seq: '8' }),
      ]);
      driver.createAppointment.mockResolvedValue({ success: true });

      await engine.pullAndApplyOutboxEvents();

      const cursor = await state.getOutboxCursor();
      expect(cursor).toBe('8');
    });
  });

  // ════════════════════════════════════════════════════════════════════════
  // Descubierto corriendo el agente en la VM simulada: cada reserva de cita
  // genera TAMBIÉN un evento SLOT (el cupo pasa a ocupado) y este driver no
  // espeja SLOT. Como fallo, cada uno quemaba sus diez intentos hasta
  // dead-letter: a la décima cita el monitor quedaba en DOWN permanente por
  // una decisión de diseño. Una alerta siempre en rojo no es una alerta.
  // ════════════════════════════════════════════════════════════════════════
  describe('entidades no soportadas todavía (Fase 2+)', () => {
    const eventoSlot = () =>
      outboxEvent({ entityType: 'SLOT', eventId: 'slot-evt', seq: '7' });

    it('SLOT/DOCTOR/... no llega a los métodos de cita del driver', async () => {
      api.getPendingEvents.mockResolvedValueOnce([eventoSlot()]);

      await engine.pullAndApplyOutboxEvents();

      expect(driver.createAppointment).not.toHaveBeenCalled();
    });

    it('NO cuenta como fallo: reintentarlo daría siempre lo mismo', async () => {
      api.getPendingEvents.mockResolvedValueOnce([eventoSlot()]);

      const result = await engine.pullAndApplyOutboxEvents();

      expect(result.failed).toBe(0);
      expect(result.skippedUnsupported).toBe(1);
    });

    it('se reporta como skippedSeq, no como failedSeq', async () => {
      api.getPendingEvents.mockResolvedValueOnce([eventoSlot()]);

      await engine.pullAndApplyOutboxEvents();

      expect(api.ack).toHaveBeenCalledWith({
        seqs: [],
        failedSeqs: [],
        skippedSeqs: ['7'],
        // Un evento saltado no es un fallo: no lleva motivo.
        failures: [],
      });
    });

    it('un fallo de verdad sigue yendo por failedSeqs', async () => {
      // El riesgo del cambio anterior es tapar errores reales como "saltados".
      driver.createAppointment.mockResolvedValueOnce({
        success: false,
        message: 'el HIS rechazó la fila',
      });
      api.getPendingEvents.mockResolvedValueOnce([outboxEvent({ seq: '8' })]);

      const result = await engine.pullAndApplyOutboxEvents();

      expect(result.failed).toBe(1);
      expect(result.skippedUnsupported).toBe(0);
      expect(api.ack).toHaveBeenCalledWith(
        expect.objectContaining({ failedSeqs: ['8'], skippedSeqs: [] }),
      );
    });

    it('una cita entre eventos SLOT sí se aplica', async () => {
      // Un tipo saltado no puede frenar la cola de los que sí importan.
      driver.createAppointment.mockResolvedValue({ success: true });
      api.getPendingEvents.mockResolvedValueOnce([
        eventoSlot(),
        outboxEvent({ seq: '9', eventId: 'cita-evt' }),
      ]);

      const result = await engine.pullAndApplyOutboxEvents();

      expect(driver.createAppointment).toHaveBeenCalledTimes(1);
      expect(result.applied).toBe(1);
      expect(result.skippedUnsupported).toBe(1);
    });
  });

  // ════════════════════════════════════════════════════════════════════════
  // La capa 5 del plan §6 existía a medias: el endpoint estaba en el servidor
  // y NADIE lo llamaba. La única defensa contra la deriva silenciosa no corría
  // nunca. Se vio en la VM simulada: una cita agendada por ventanilla mientras
  // el agente estaba caído quedó fuera de AgenIA y ningún mecanismo la
  // encontraba.
  // ════════════════════════════════════════════════════════════════════════
  describe('reconcile', () => {
    const ventana = {
      from: new Date('2026-09-01T00:00:00.000Z'),
      to: new Date('2026-12-01T00:00:00.000Z'),
    };

    it('sube al servidor la instantánea que da el driver', async () => {
      driver.snapshotAppointments.mockResolvedValue([
        { doctorExternalKey: '76', startTimeIso: '2026-09-03T13:20:00.000Z' },
      ]);
      api.reconcile.mockResolvedValue({
        inAgenIA: 1,
        inHis: 1,
        missingInHis: [],
        missingInAgenIA: [],
        inSync: true,
      });

      await engine.reconcile(ventana);

      expect(api.reconcile).toHaveBeenCalledWith({
        fromIso: '2026-09-01T00:00:00.000Z',
        toIso: '2026-12-01T00:00:00.000Z',
        appointments: [
          { doctorExternalKey: '76', startTimeIso: '2026-09-03T13:20:00.000Z' },
        ],
      });
    });

    it('le pasa al driver la misma ventana que reporta al servidor', async () => {
      driver.snapshotAppointments.mockResolvedValue([]);
      api.reconcile.mockResolvedValue({
        inAgenIA: 0,
        inHis: 0,
        missingInHis: [],
        missingInAgenIA: [],
        inSync: true,
      });

      await engine.reconcile(ventana);

      expect(driver.snapshotAppointments).toHaveBeenCalledWith(ventana);
    });

    it('devuelve el veredicto del servidor tal cual', async () => {
      driver.snapshotAppointments.mockResolvedValue([]);
      api.reconcile.mockResolvedValue({
        inAgenIA: 3,
        inHis: 2,
        missingInHis: ['76|x'],
        missingInAgenIA: [],
        inSync: false,
      });

      const r = await engine.reconcile(ventana);

      expect(r.inSync).toBe(false);
      expect(r.missingInHis).toEqual(['76|x']);
    });

    it('un HIS inalcanzable propaga el error: no se reporta un falso "todo bien"', async () => {
      driver.snapshotAppointments.mockRejectedValue(new Error('SQL caído'));

      await expect(engine.reconcile(ventana)).rejects.toThrow('SQL caído');
      expect(api.reconcile).not.toHaveBeenCalled();
    });

    describe('🩺 citas que el servidor pide traer', () => {
      const pedida = {
        doctorExternalKey: 'MD09',
        startTimeIso: '2026-10-20T13:00:00.000Z',
      };
      const alta = {
        eventId: 'cnt:IMPORT:MD09|2026/10/20 08:00:0:x',
        entityType: 'APPOINTMENT' as const,
        op: 'INSERT' as const,
        occurredAtIso: '2026-10-15T00:00:00.000Z',
        payload: {
          doctorExternalKey: 'MD09',
          startTimeIso: pedida.startTimeIso,
        },
      };
      const conPedidas = (toImport: (typeof pedida)[]) => {
        driver.snapshotAppointments.mockResolvedValue([]);
        api.reconcile.mockResolvedValue({
          inAgenIA: 0,
          inHis: 1,
          missingInHis: [],
          missingInAgenIA: [],
          inSync: false,
          toImport,
        });
      };

      it('el driver las vuelve a leer y se suben como altas', async () => {
        conPedidas([pedida]);
        const importAppointments = jest.fn(async () => [alta]);
        (driver as any).importAppointments = importAppointments;
        api.pushChanges.mockResolvedValue({
          applied: 1,
          skipped: 0,
          conflicts: 0,
          errors: 0,
        });

        const r = await engine.reconcile(ventana);

        expect(importAppointments).toHaveBeenCalledWith([pedida]);
        expect(api.pushChanges).toHaveBeenCalledWith({ events: [alta] });
        expect(r.traidas).toEqual({
          pedidas: 1,
          enviadas: 1,
          aplicadas: 1,
          errores: 0,
        });
      });

      it('si ya no estaban vigentes en el HIS, no se sube nada', async () => {
        conPedidas([pedida]);
        (driver as any).importAppointments = jest.fn(async () => []);

        const r = await engine.reconcile(ventana);

        expect(api.pushChanges).not.toHaveBeenCalled();
        expect(r.traidas).toMatchObject({ pedidas: 1, enviadas: 0 });
      });

      it('un driver sin la capacidad no trae nada (y la reconciliación sigue igual)', async () => {
        conPedidas([pedida]);

        const r = await engine.reconcile(ventana);

        expect(api.pushChanges).not.toHaveBeenCalled();
        expect(r.traidas).toBeUndefined();
        expect(r.inHis).toBe(1);
      });

      it('si falla la lectura, la reconciliación no se cae: lo dice en `fallo`', async () => {
        conPedidas([pedida]);
        (driver as any).importAppointments = jest.fn(async () => {
          throw new Error('timeout');
        });

        const r = await engine.reconcile(ventana);

        expect(r.inHis).toBe(1);
        expect(r.traidas?.fallo).toBe('timeout');
        expect(api.pushChanges).not.toHaveBeenCalled();
      });

      it('un servidor anterior (sin toImport) no dispara nada', async () => {
        driver.snapshotAppointments.mockResolvedValue([]);
        api.reconcile.mockResolvedValue({
          inAgenIA: 0,
          inHis: 0,
          missingInHis: [],
          missingInAgenIA: [],
          inSync: true,
        });
        const importAppointments = jest.fn();
        (driver as any).importAppointments = importAppointments;

        await engine.reconcile(ventana);

        expect(importAppointments).not.toHaveBeenCalled();
      });
    });
  });

  describe('syncAvailability — Fase 2', () => {
    const ventana = {
      from: new Date('2026-09-03T00:00:00.000Z'),
      to: new Date('2026-09-04T00:00:00.000Z'),
    };
    const respuesta = {
      mode: 'ON' as const,
      created: 1,
      updated: 0,
      removed: 0,
      retired: 0,
      skipped: [],
      conflicts: [],
    };

    it('sube la rejilla que calculó el driver, con la ventana', async () => {
      driver.fetchAvailability.mockResolvedValue([
        {
          doctorExternalKey: '91-1',
          startTimeIso: '2026-09-03T12:00:00.000Z',
          endTimeIso: '2026-09-03T12:20:00.000Z',
          occupied: false,
        },
      ]);
      api.uploadAvailability.mockResolvedValue(respuesta);

      await engine.syncAvailability(ventana);

      expect(api.uploadAvailability).toHaveBeenCalledWith({
        fromIso: '2026-09-03T00:00:00.000Z',
        toIso: '2026-09-04T00:00:00.000Z',
        slots: [
          {
            doctorExternalKey: '91-1',
            startTimeIso: '2026-09-03T12:00:00.000Z',
            endTimeIso: '2026-09-03T12:20:00.000Z',
            occupied: false,
          },
        ],
      });
    });

    it('un día sin turnos se sube VACÍO, no se omite', async () => {
      // "Ese día el médico no atiende" es información: si no se envía, el
      // servidor no puede borrar los cupos que sobraron de antes.
      driver.fetchAvailability.mockResolvedValue([]);
      api.uploadAvailability.mockResolvedValue({ ...respuesta, created: 0 });

      await engine.syncAvailability(ventana);

      expect(api.uploadAvailability).toHaveBeenCalledWith(
        expect.objectContaining({ slots: [] }),
      );
    });

    it('`occupied` ausente cuenta como libre, nunca como indefinido', async () => {
      driver.fetchAvailability.mockResolvedValue([
        {
          doctorExternalKey: '91-1',
          startTimeIso: '2026-09-03T12:00:00.000Z',
          endTimeIso: '2026-09-03T12:20:00.000Z',
        },
      ]);
      api.uploadAvailability.mockResolvedValue(respuesta);

      await engine.syncAvailability(ventana);

      expect(api.uploadAvailability.mock.calls[0][0].slots[0].occupied).toBe(
        false,
      );
    });

    it('si el HIS no responde, no se sube una agenda vacía', async () => {
      // Subir [] tras un fallo borraría la agenda entera de ese día.
      driver.fetchAvailability.mockRejectedValue(new Error('SQL caído'));

      await expect(engine.syncAvailability(ventana)).rejects.toThrow(
        'SQL caído',
      );
      expect(api.uploadAvailability).not.toHaveBeenCalled();
    });
  });

  describe('detectAndPushChanges', () => {
    it('sin cambios detectados → no llama pushChanges, sí actualiza el cursor', async () => {
      driver.detectChanges.mockResolvedValueOnce({
        events: [],
        nextCursor: 'c1',
      });

      const result = await engine.detectAndPushChanges();

      expect(api.pushChanges).not.toHaveBeenCalled();
      expect(result.pushed).toBe(0);
      expect(await state.getDriverCursor()).toBe('c1');
    });

    it('con cambios → los sube todos juntos en un solo POST', async () => {
      const events = [
        {
          eventId: 'e1',
          entityType: 'APPOINTMENT' as const,
          op: 'CANCEL' as const,
          occurredAtIso: new Date().toISOString(),
          payload: {},
        },
      ];
      driver.detectChanges.mockResolvedValueOnce({ events, nextCursor: 'c2' });

      await engine.detectAndPushChanges();

      expect(api.pushChanges).toHaveBeenCalledWith({ events });
    });
  });
});

// ══════════════════════════════════════════════════════════════════════════
// syncCatalog — lo que destraba MirrorEntityMap.
//
// Cinco piezas del motor leen esa tabla y ninguna la escribía: sin ella no se
// genera un solo cupo ni sale ni entra una cita. El servidor no puede leer el
// catálogo del hospital —la API no alcanza el HIS— así que lo trae el agente.
// ══════════════════════════════════════════════════════════════════════════
describe('syncCatalog', () => {
  const nuevoMotor = () => {
    const api: any = { uploadCatalog: jest.fn() };
    const driver: any = { fetchCatalog: jest.fn() };
    const state: any = {};
    return {
      api,
      driver,
      engine: new MirrorEngine(api, driver, state, '0.0.0-test'),
    };
  };

  it('sube los DOS catálogos: médicos y servicios', async () => {
    const { api, driver, engine } = nuevoMotor();
    driver.fetchCatalog.mockResolvedValue([
      {
        externalKey: '76',
        label: 'MEDICO ATENCION HTA',
        extra: { cedula: '123' },
      },
    ]);
    api.uploadCatalog.mockResolvedValue({
      kind: 'DOCTOR',
      created: 1,
      updated: 0,
      vanished: 0,
      homologated: 0,
    });

    const r = await engine.syncCatalog();

    expect(driver.fetchCatalog).toHaveBeenCalledWith('DOCTOR');
    expect(driver.fetchCatalog).toHaveBeenCalledWith('SERVICE');
    expect(r).toHaveLength(2);
  });

  it('el motor NO interpreta el `extra` del driver: lo pasa tal cual', async () => {
    // Es conocimiento del HIS (cédula, cargo, servicio dominante). `core/` no
    // puede saber qué significa — solo transportarlo a quien decide.
    const { api, driver, engine } = nuevoMotor();
    const extra = {
      cedula: '9696544',
      servicioDominante: 'S39141',
      loQueSea: 'x',
    };
    driver.fetchCatalog.mockResolvedValue([
      { externalKey: '76', label: 'X', extra },
    ]);
    api.uploadCatalog.mockResolvedValue({
      kind: 'DOCTOR',
      created: 0,
      updated: 1,
      vanished: 0,
      homologated: 1,
    });

    await engine.syncCatalog();

    expect(api.uploadCatalog).toHaveBeenCalledWith(
      expect.objectContaining({
        entries: [expect.objectContaining({ extra })],
      }),
    );
  });

  it('reporta cuántas quedan SIN homologar, que es lo que hay que mirar', async () => {
    const { api, driver, engine } = nuevoMotor();
    driver.fetchCatalog.mockResolvedValue(
      Array.from({ length: 30 }, (_, i) => ({
        externalKey: `m${i}`,
        label: `M${i}`,
      })),
    );
    api.uploadCatalog.mockResolvedValue({
      kind: 'DOCTOR',
      created: 0,
      updated: 30,
      vanished: 0,
      homologated: 12,
    });

    const r = await engine.syncCatalog();

    expect(r[0]).toMatchObject({ total: 30, homologated: 12 });
  });

  it('si el catálogo del hospital viene vacío, se sube vacío en vez de callar', async () => {
    // Un catálogo vacío es información: significa que ningún médico tiene
    // turnos futuros. Saltarse el envío dejaría el del día anterior como si
    // siguiera vigente.
    const { api, driver, engine } = nuevoMotor();
    driver.fetchCatalog.mockResolvedValue([]);
    api.uploadCatalog.mockResolvedValue({
      kind: 'DOCTOR',
      created: 0,
      updated: 0,
      vanished: 30,
      homologated: 0,
    });

    await engine.syncCatalog();

    expect(api.uploadCatalog).toHaveBeenCalledTimes(2);
    expect(api.uploadCatalog).toHaveBeenCalledWith(
      expect.objectContaining({ entries: [] }),
    );
  });
});

// ══════════════════════════════════════════════════════════════════════════
// `syncNoticeRequests` — avisos masivos, Fase 2 (fuente espejo). Ver
// docs/drivers/cnt-sanvicente-anserma/PLAN_AVISOS_MASIVOS.md §5.
//
// La garantía que importa: un driver que NO implementa avisos masivos (todo
// driver futuro, por defecto) nunca llama a la API de avisos — el motor
// genérico detecta la capacidad y se queda callado, en vez de forzar a ese
// driver a stub-ear un método que no le sirve de nada.
// ══════════════════════════════════════════════════════════════════════════
describe('syncNoticeRequests', () => {
  const nuevoMotor = (driverConCapacidad: boolean) => {
    const api: any = {
      getPendingNoticeRequests: jest.fn(async () => []),
      pushNoticeRoster: jest.fn(async () => ({
        requestId: 'x',
        applied: 0,
        truncated: false,
      })),
    };
    const driver: any = driverConCapacidad
      ? { fetchNoticeRoster: jest.fn(async () => []) }
      : {};
    const state: any = {};
    return {
      api,
      driver,
      engine: new MirrorEngine(api, driver, state, '0.0.0-test'),
    };
  };

  it('un driver SIN fetchNoticeRoster se salta por completo: ni pregunta a la API', async () => {
    const { api, engine } = nuevoMotor(false);

    const r = await engine.syncNoticeRequests();

    expect(r).toEqual({ skipped: true, processed: 0, errores: 0 });
    expect(api.getPendingNoticeRequests).not.toHaveBeenCalled();
  });

  it('sin peticiones pendientes, no hace nada más — no es un error', async () => {
    const { engine } = nuevoMotor(true);

    const r = await engine.syncNoticeRequests();

    expect(r).toEqual({ skipped: false, processed: 0, errores: 0 });
  });

  it('resuelve cada petición: pregunta al driver y sube el roster', async () => {
    const { api, driver, engine } = nuevoMotor(true);
    api.getPendingNoticeRequests.mockResolvedValue([
      { requestId: 'req-1', doctorExternalKey: '76', fromIso: 'a', toIso: 'b' },
    ]);
    const candidatos = [
      { doctorExternalKey: '76', startTimeIso: 'x', patientDocument: '111' },
    ];
    driver.fetchNoticeRoster.mockResolvedValue(candidatos);

    const r = await engine.syncNoticeRequests();

    expect(driver.fetchNoticeRoster).toHaveBeenCalledWith({
      doctorExternalKey: '76',
      fromIso: 'a',
      toIso: 'b',
    });
    expect(api.pushNoticeRoster).toHaveBeenCalledWith({
      requestId: 'req-1',
      candidates: candidatos,
    });
    expect(r).toEqual({ skipped: false, processed: 1, errores: 0 });
  });

  it('un fallo en UNA petición no detiene las demás de la misma vuelta', async () => {
    const { api, driver, engine } = nuevoMotor(true);
    api.getPendingNoticeRequests.mockResolvedValue([
      {
        requestId: 'req-malo',
        doctorExternalKey: '76',
        fromIso: 'a',
        toIso: 'b',
      },
      {
        requestId: 'req-bueno',
        doctorExternalKey: '91-1',
        fromIso: 'a',
        toIso: 'b',
      },
    ]);
    driver.fetchNoticeRoster
      .mockRejectedValueOnce(new Error('el HIS no respondió'))
      .mockResolvedValueOnce([]);

    const r = await engine.syncNoticeRequests();

    expect(driver.fetchNoticeRoster).toHaveBeenCalledTimes(2);
    expect(api.pushNoticeRoster).toHaveBeenCalledTimes(1);
    expect(r).toEqual({
      skipped: false,
      processed: 1,
      errores: 1,
      primerError: 'el HIS no respondió',
    });
  });
});

// ══════════════════════════════════════════════════════════════════════════
// Las tres operaciones del motor que no tenían prueba y que deciden si el
// espejo arranca (`handshake`), si el hospital ve lo que pasa en AgenIA
// (`detectAndPushChanges`) y si alguien se entera cuando deja de verlo
// (`sendHeartbeat`).
// ══════════════════════════════════════════════════════════════════════════
describe('MirrorEngine — arranque, detección de cambios y latido', () => {
  let api: jest.Mocked<MirrorApiClient>;
  let driver: jest.Mocked<HisDriver>;
  let state: AgentStateStore;
  let engine: MirrorEngine;
  let driverCursor: { value: unknown };

  beforeEach(() => {
    api = {
      handshake: jest.fn(),
      getPendingEvents: jest.fn(),
      ack: jest.fn(),
      pushChanges: jest.fn(),
      heartbeat: jest.fn(),
      reconcile: jest.fn(),
      uploadAvailability: jest.fn(),
      uploadCatalog: jest.fn(),
      getPendingNoticeRequests: jest.fn(),
      pushNoticeRoster: jest.fn(),
      getPendingLookupRequests: jest.fn(),
      pushLookupResult: jest.fn(),
      getAttentionSummaryState: jest.fn(),
      pushAttentionSummaries: jest.fn(),
      getClinicalHistoryState: jest.fn(),
      pushClinicalHistory: jest.fn(),
      getClinicalCatalogsState: jest.fn(),
      pushClinicalCatalog: jest.fn(),
      getChronicFollowupState: jest.fn(),
      pushChronicFollowup: jest.fn(),
      getRuralZoneState: jest.fn(),
      pushRuralZoneBatch: jest.fn(),
    };
    driver = {
      key: 'test-driver',
      connect: jest.fn(),
      disconnect: jest.fn(),
      healthCheck: jest.fn(),
      fetchAvailability: jest.fn(),
      detectChanges: jest.fn(),
      createAppointment: jest.fn(),
      cancelAppointment: jest.fn(),
      rescheduleAppointment: jest.fn(),
      updateAttendance: jest.fn(),
      snapshotAppointments: jest.fn(),
      fetchCatalog: jest.fn(),
      resolveCatalogMapping: jest.fn(),
    };

    driverCursor = { value: null };
    state = {
      getOutboxCursor: () => Promise.resolve('0'),
      setOutboxCursor: () => Promise.resolve(),
      getDriverCursor: () => Promise.resolve(driverCursor.value),
      setDriverCursor: (c) => {
        driverCursor.value = c;
        return Promise.resolve();
      },
      hasAppliedLocally: () => Promise.resolve(false),
      markAppliedLocally: () => Promise.resolve(),
    };

    engine = new MirrorEngine(api, driver, state, '1.2.3');
  });

  describe('handshake', () => {
    beforeEach(() => {
      api.handshake.mockResolvedValue({
        ok: true,
        serverTimeIso: '2026-09-02T10:00:00.000Z',
        clockSkewMs: 12,
        driverKey: 'test-driver',
        driverConfig: { server: '192.168.1.16', database: 'PRUEBAS' },
        mappingVersion: 3,
        mappingJson: { convenios: {} },
        pushEnabled: true,
        pullEnabled: true,
      });
    });

    it('anuncia su versión y su reloj: el servidor mide el desfase con eso', async () => {
      await engine.handshake();

      const input = api.handshake.mock.calls[0][0];
      expect(input.driverVersion).toBe('1.2.3');
      expect(new Date(input.agentClockIso).toISOString()).toBe(
        input.agentClockIso,
      );
    });

    it('🔌 la configuración y el mapeo que devuelve el servidor van AL DRIVER', async () => {
      // Es lo único que le da al driver las credenciales del HIS: sin esto no
      // hay conexión, y el agente late sin poder escribir una sola cita.
      await engine.handshake();

      expect(driver.connect).toHaveBeenCalledWith(
        { server: '192.168.1.16', database: 'PRUEBAS' },
        { convenios: {} },
      );
    });

    it('🏷️ con versión, el handshake dice con qué archivo corre; sin ella, no manda el campo', async () => {
      const version = {
        sha256: 'b1142c02c319',
        commit: 'eed01b9',
        dirty: true,
        builtAtIso: '2026-10-29T16:05:00.000Z',
      };
      const conVersion = new MirrorEngine(api, driver, state, '1.2.3', version);
      await conVersion.handshake();
      expect(api.handshake.mock.calls[0][0].agentVersion).toEqual(version);

      await engine.handshake();
      expect('agentVersion' in api.handshake.mock.calls[1][0]).toBe(false);
    });

    it('si el servidor no responde, el error sube: no se arranca a ciegas', async () => {
      api.handshake.mockRejectedValue(new Error('503'));

      await expect(engine.handshake()).rejects.toThrow('503');
      expect(driver.connect).not.toHaveBeenCalled();
    });

    it('si el driver no puede conectar al HIS, tampoco se sigue', async () => {
      driver.connect.mockRejectedValue(new Error('login failed'));
      await expect(engine.handshake()).rejects.toThrow('login failed');
    });
  });

  describe('detectAndPushChanges (HIS → AgenIA)', () => {
    const cambio = { eventId: 'e1', entityType: 'APPOINTMENT', op: 'CANCEL' };

    it('sin cambios no se llama al servidor, pero el cursor SÍ avanza', async () => {
      driver.detectChanges.mockResolvedValue({
        events: [],
        nextCursor: { ventana: 'v2' },
      });

      const r = await engine.detectAndPushChanges();

      expect(r).toEqual({ pushed: 0, errores: 0 });
      expect(api.pushChanges).not.toHaveBeenCalled();
      expect(driverCursor.value).toEqual({ ventana: 'v2' });
    });

    it('los cambios se suben ya canonicalizados por el driver', async () => {
      driver.detectChanges.mockResolvedValue({
        events: [cambio as never],
        nextCursor: { ventana: 'v2' },
      });
      api.pushChanges.mockResolvedValue({
        applied: 1,
        skipped: 0,
        conflicts: 0,
        errors: 0,
      });

      const r = await engine.detectAndPushChanges();

      expect(api.pushChanges).toHaveBeenCalledWith({ events: [cambio] });
      expect(r).toEqual({ pushed: 1, errores: 0 });
    });

    it('el cursor anterior se le pasa al driver: la detección es diferencial', async () => {
      driverCursor.value = { ventana: 'v1' };
      driver.detectChanges.mockResolvedValue({ events: [], nextCursor: {} });

      await engine.detectAndPushChanges();
      expect(driver.detectChanges).toHaveBeenCalledWith({ ventana: 'v1' });
    });

    it('🚨 un lote que el servidor no pudo aplicar se REPORTA, no se disimula', async () => {
      // El cursor avanza igual (es una foto, no una marca de tiempo), así que
      // lo único que evita que el fallo sea invisible es este contador.
      driver.detectChanges.mockResolvedValue({
        events: [cambio as never, cambio as never],
        nextCursor: { ventana: 'v2' },
      });
      api.pushChanges.mockResolvedValue({
        applied: 0,
        skipped: 0,
        conflicts: 0,
        errors: 2,
      });

      const r = await engine.detectAndPushChanges();

      expect(r).toEqual({ pushed: 2, errores: 2 });
      expect(driverCursor.value).toEqual({ ventana: 'v2' });
    });

    it('una respuesta vieja del servidor (sin `errors`) cuenta como cero, no como NaN', async () => {
      driver.detectChanges.mockResolvedValue({
        events: [cambio as never],
        nextCursor: {},
      });
      api.pushChanges.mockResolvedValue({} as never);

      await expect(engine.detectAndPushChanges()).resolves.toEqual({
        pushed: 1,
        errores: 0,
      });
    });

    it('si la subida falla, el cursor NO avanza: la vuelta siguiente lo reintenta', async () => {
      driverCursor.value = { ventana: 'v1' };
      driver.detectChanges.mockResolvedValue({
        events: [cambio as never],
        nextCursor: { ventana: 'v2' },
      });
      api.pushChanges.mockRejectedValue(new Error('red caída'));

      await expect(engine.detectAndPushChanges()).rejects.toThrow('red caída');
      expect(driverCursor.value).toEqual({ ventana: 'v1' });
    });
  });

  describe('sendHeartbeat', () => {
    it('el latido lleva si el HIS responde, no solo si el agente vive', async () => {
      driver.healthCheck.mockResolvedValue({ ok: true, detail: 'SQL 14.0' });

      await engine.sendHeartbeat(0);

      expect(api.heartbeat).toHaveBeenCalledWith({
        recentErrors: 0,
        hisReachable: true,
        hisDetail: 'SQL 14.0',
        lookupCapable: false,
      });
    });

    it('con el resumen de la atención, el latido lleva su último error (o null si salió bien)', async () => {
      driver.healthCheck.mockResolvedValue({ ok: true });
      const d = driver as unknown as Record<string, unknown>;
      d.detectFinishedAttentions = jest.fn();
      d.fetchAttentionSummaries = jest.fn();
      engine.anotarResultadoDelResumen('permiso denegado en HIST_REMI');
      await engine.sendHeartbeat(0);
      expect(api.heartbeat.mock.calls[0][0].attentionSummaryError).toBe(
        'permiso denegado en HIST_REMI',
      );
      engine.anotarResultadoDelResumen(null);
      await engine.sendHeartbeat(0);
      expect(api.heartbeat.mock.calls[1][0].attentionSummaryError).toBeNull();
      delete d.detectFinishedAttentions;
      delete d.fetchAttentionSummaries;
    });

    it('un HIS que responde «no» viaja tal cual', async () => {
      driver.healthCheck.mockResolvedValue({
        ok: false,
        detail: 'login failed',
      });

      await engine.sendHeartbeat(3);

      expect(api.heartbeat).toHaveBeenCalledWith({
        recentErrors: 3,
        hisReachable: false,
        hisDetail: 'login failed',
        lookupCapable: false,
      });
    });

    it('🫀 si el chequeo del HIS REVIENTA, el latido sale igual marcado en rojo', async () => {
      // Un agente que deja de latir se ve exactamente igual que uno muerto.
      // Aquí está vivo, así que tiene que latir — diciendo qué le pasa.
      driver.healthCheck.mockRejectedValue(new Error('ECONNREFUSED'));

      await engine.sendHeartbeat(1);

      expect(api.heartbeat).toHaveBeenCalledWith({
        recentErrors: 1,
        hisReachable: false,
        hisDetail: 'ECONNREFUSED',
        lookupCapable: false,
      });
    });

    it('🏷️ cada latido lleva la versión (si el servidor reinició, igual la sabe)', async () => {
      driver.healthCheck.mockResolvedValue({ ok: true });
      const version = { sha256: 'b1142c02c319', commit: null };
      const conVersion = new MirrorEngine(api, driver, state, '1.2.3', version);

      await conVersion.sendHeartbeat(0);
      expect(api.heartbeat).toHaveBeenCalledWith(
        expect.objectContaining({ agentVersion: version }),
      );

      await engine.sendHeartbeat(0);
      expect('agentVersion' in api.heartbeat.mock.calls[1][0]).toBe(false);
    });

    it('un fallo que no es un Error tampoco impide el latido', async () => {
      driver.healthCheck.mockRejectedValue('algo raro');

      await engine.sendHeartbeat(0);

      expect(api.heartbeat).toHaveBeenCalledWith(
        expect.objectContaining({
          hisReachable: false,
          hisDetail: 'algo raro',
        }),
      );
    });
  });

  describe('sendHeartbeat — consulta en vivo', () => {
    it('un driver CON la capacidad lo declara en el latido', async () => {
      driver.healthCheck.mockResolvedValue({ ok: true });
      (driver as unknown as Record<string, unknown>).lookupAppointments =
        jest.fn();

      await engine.sendHeartbeat(0);

      expect(api.heartbeat).toHaveBeenCalledWith(
        expect.objectContaining({ lookupCapable: true }),
      );
    });

    it('un driver SIN la capacidad declara false (no lo omite: false es una respuesta)', async () => {
      driver.healthCheck.mockResolvedValue({ ok: true });

      await engine.sendHeartbeat(0);

      expect(api.heartbeat).toHaveBeenCalledWith(
        expect.objectContaining({ lookupCapable: false }),
      );
    });
  });

  // ══════════════════════════════════════════════════════════════════════
  // `syncLookupRequests` — consulta en vivo al HIS (rastreo de paciente,
  // Fase 2). Hay una persona mirando la pantalla: lo que se prueba es que un
  // driver sin la capacidad ni pregunta, que una petición inválida NO llega al
  // HIS, y que un fallo se le AVISA al servidor (si no, la pantalla espera 30 s
  // igual que si el agente estuviera caído).
  // ══════════════════════════════════════════════════════════════════════
  // ══════════════════════════════════════════════════════════════════════
  // `syncClinicalHistory` — historia para el médico (docs/PLAN_ATENCION_MEDICA.md).
  // Apagada no toca el HIS; un paciente que falla no frena a los demás; solo el
  // último envío marca al paciente «al día».
  // ══════════════════════════════════════════════════════════════════════
  describe('syncClinicalHistory', () => {
    const historia = (numero: string, tipo = 'CON') => ({
      version: 1,
      tipo,
      padre: null,
      conIngreso: false,
      resumen: {
        version: 1,
        historia: {
          numero,
          guardadaIso: '2026-12-01T14:00:00.000Z',
          servicio: null,
          nombreServicio: null,
          plantilla: null,
          codigoPlantilla: null,
          nombrePlantilla: null,
          especialidad: null,
          edad: null,
        },
        paciente: {
          documento: '9',
          tipoDocumento: null,
          nombre: 'P',
          fechaNacimientoIso: null,
          celular: null,
          correo: null,
          celularAcompanante: null,
          correoAcompanante: null,
        },
        medico: { codigo: null, nombre: null, documento: null, registro: null },
        afiliacion: {
          convenio: null,
          administradora: null,
          tipoUsuario: null,
        },
        diagnosticos: [],
        ordenes: [],
        remisiones: [],
        incapacidades: [],
        interconsultas: [],
        indicaciones: [],
        campos: [],
      },
      campos: [],
      casosClinicos: [],
    });
    let fetchPatientHistory: jest.Mock;
    const pacientes = [
      { pacienteId: 'a', documento: '1', desde: null },
      { pacienteId: 'b', documento: '2', desde: '50' },
    ];

    beforeEach(() => {
      fetchPatientHistory = jest.fn(async () => []);
      (driver as unknown as Record<string, unknown>).fetchPatientHistory =
        fetchPatientHistory;
      api.getClinicalHistoryState.mockResolvedValue({ leer: true, pacientes });
      api.pushClinicalHistory.mockResolvedValue({
        nuevas: 1,
        actualizadas: 0,
        sinCambios: 0,
        rechazadas: [],
      });
    });

    it('un driver SIN la capacidad ni pregunta; apagada no toca el HIS', async () => {
      api.getClinicalHistoryState.mockResolvedValue({
        leer: false,
        pacientes: [],
      });
      await engine.syncClinicalHistory();
      expect(fetchPatientHistory).not.toHaveBeenCalled();

      api.getClinicalHistoryState.mockClear();
      delete (driver as unknown as Record<string, unknown>).fetchPatientHistory;
      const r = await engine.syncClinicalHistory();
      expect(r.skipped).toBe(true);
      expect(api.getClinicalHistoryState).not.toHaveBeenCalled();
    });

    it('un paciente que falla no frena al siguiente ni queda al día', async () => {
      fetchPatientHistory.mockRejectedValueOnce(new Error('HIS ocupado'));
      const r = await engine.syncClinicalHistory();
      expect(r).toMatchObject({
        pacientes: 1,
        fallidos: 1,
        primerProblema: 'HIS ocupado',
      });
      expect(api.pushClinicalHistory.mock.calls).toEqual([
        [{ pacienteId: 'b', historias: [], completo: true }],
      ]);
    });

    it('parte en envíos, solo el último marca completo, y una inválida no tumba las demás', async () => {
      api.getClinicalHistoryState.mockResolvedValue({
        leer: true,
        pacientes: [pacientes[0]],
      });
      fetchPatientHistory.mockResolvedValue([
        historia('1', 'mal'),
        ...Array.from({ length: 45 }, (_, i) => historia(String(i + 2))),
      ]);
      const r = await engine.syncClinicalHistory();
      expect(
        api.pushClinicalHistory.mock.calls.map(
          ([b]: [{ historias: unknown[]; completo: boolean }]) => [
            b.historias.length,
            b.completo,
          ],
        ),
      ).toEqual([
        [40, false],
        [5, true],
      ]);
      expect(r).toMatchObject({
        rechazadas: 1,
        primerProblema: 'historia 1: tipo de historia inválido',
      });
    });
  });

  // `syncChronicFollowup` — seguimiento de crónicos (docs/PLAN_CRONICOS.md).
  describe('syncChronicFollowup', () => {
    const leido = {
      laboratorioLeido: false,
      pacientes: [{ documento: '1', ultimoControl: null, examenes: {} }],
    };
    let leer: jest.Mock;
    beforeEach(() => {
      leer = jest.fn(async () => leido);
      (driver as unknown as Record<string, unknown>).fetchChronicFollowup =
        leer;
    });

    it('sin nadie por consultar no toca el HIS; un driver sin la capacidad ni pregunta', async () => {
      api.getChronicFollowupState.mockResolvedValue({
        leer: false,
        documentos: [],
        desde: '2024-12-23',
      });
      await engine.syncChronicFollowup();
      expect(leer).not.toHaveBeenCalled();
      api.getChronicFollowupState.mockClear();
      delete (driver as unknown as Record<string, unknown>)
        .fetchChronicFollowup;
      await engine.syncChronicFollowup();
      expect(api.getChronicFollowupState).not.toHaveBeenCalled();
    });

    it('lee lo que le piden y lo entrega tal cual', async () => {
      api.getChronicFollowupState.mockResolvedValue({
        leer: true,
        documentos: ['1'],
        desde: '2024-12-23',
      });
      await expect(engine.syncChronicFollowup()).resolves.toEqual({
        consultados: 1,
        laboratorioLeido: false,
      });
      expect(leer).toHaveBeenCalledWith({
        documentos: ['1'],
        desde: '2024-12-23',
      });
      expect(api.pushChronicFollowup).toHaveBeenCalledWith(leido);
    });

    it('si el HIS falla no se entrega nada: se reintenta en la siguiente vuelta', async () => {
      api.getChronicFollowupState.mockResolvedValue({
        leer: true,
        documentos: ['1'],
        desde: '2024-12-23',
      });
      leer.mockRejectedValue(new Error('timeout'));
      await expect(engine.syncChronicFollowup()).rejects.toThrow('timeout');
      expect(api.pushChronicFollowup).not.toHaveBeenCalled();
    });
  });

  // `syncClinicalCatalogs` — catálogos para la atención médica (Fase 2).
  describe('syncClinicalCatalogs', () => {
    const AHORA = new Date('2026-12-22T12:00:00.000Z');
    let leer: jest.Mock;
    beforeEach(() => {
      leer = jest.fn();
      (driver as unknown as Record<string, unknown>).fetchClinicalCatalog =
        leer;
    });

    it('si el servidor no pide ninguno, no toca el HIS', async () => {
      api.getClinicalCatalogsState.mockResolvedValue({ leer: [] });
      await engine.syncClinicalCatalogs(AHORA);
      expect(leer).not.toHaveBeenCalled();
    });

    it('parte los envíos, cierra solo el último, y uno sin permiso no frena al otro', async () => {
      api.getClinicalCatalogsState.mockResolvedValue({
        leer: ['MEDICAMENTO', 'SERVICIO', 'ESPECIALIDAD'],
      });
      leer
        .mockRejectedValueOnce(new Error('SELECT permission was denied'))
        .mockResolvedValueOnce(
          Array.from({ length: 4000 }, (_, i) => ({
            codigo: String(i),
            nombre: 'X',
          })),
        )
        .mockResolvedValueOnce([]);
      const r = await engine.syncClinicalCatalogs(AHORA);
      expect(
        api.pushClinicalCatalog.mock.calls.map(([b]) => [
          b.catalogo,
          b.renglones.length,
          b.completo,
          b.corridaIso,
        ]),
      ).toEqual([
        ['SERVICIO', 2000, false, AHORA.toISOString()],
        ['SERVICIO', 2000, true, AHORA.toISOString()],
      ]);
      expect(r).toEqual({
        leidos: ['SERVICIO (4000)'],
        fallidos: ['MEDICAMENTO', 'ESPECIALIDAD'],
        primerProblema: 'MEDICAMENTO: SELECT permission was denied',
      });
    });
  });

  // ══════════════════════════════════════════════════════════════════════
  // `syncAttentionSummaries` — resumen de la atención (docs/PLAN_RESUMEN_ATENCION.md).
  // Lo que se fija: nace apagado y apagado no toca el HIS; encendido detecta con
  // la calma, arma solo lo detectado y sube también los lotes vacíos para que el
  // cursor avance; si algo falla, lanza y el cursor del servidor no se mueve.
  // ══════════════════════════════════════════════════════════════════════
  describe('syncAttentionSummaries', () => {
    const AHORA = new Date('2026-11-01T17:00:00.000Z');
    const encendido = {
      leer: true,
      cursor: '2441000',
      calmaMinutos: 120,
      maxPorLote: 50,
      servicios: ['S39141', 'S39141-1'],
      camposPlantilla: null,
    };
    const capacidad = () =>
      driver as unknown as {
        detectFinishedAttentions: jest.Mock;
        fetchAttentionSummaries: jest.Mock;
      };

    beforeEach(() => {
      const d = driver as unknown as Record<string, unknown>;
      d.detectFinishedAttentions = jest.fn(async () => ({
        numeros: [],
        cursor: null,
      }));
      d.fetchAttentionSummaries = jest.fn(async () => []);
      api.pushAttentionSummaries.mockResolvedValue({
        recibidos: 0,
        nuevos: 0,
        actualizados: 0,
        sinCambios: 0,
        rechazados: [],
      });
    });

    it('un driver SIN la capacidad se salta por completo: ni pregunta a la API', async () => {
      const d = driver as unknown as Record<string, unknown>;
      delete d.detectFinishedAttentions;
      const r = await engine.syncAttentionSummaries(AHORA);
      expect(r.skipped).toBe(true);
      expect(api.getAttentionSummaryState).not.toHaveBeenCalled();
    });

    it('con la lectura apagada (el estado al desplegar) no toca el HIS', async () => {
      api.getAttentionSummaryState.mockResolvedValue({
        ...encendido,
        leer: false,
        servicios: [],
      });
      const r = await engine.syncAttentionSummaries(AHORA);
      expect(r).toMatchObject({ skipped: false, apagado: true, leidos: 0 });
      expect(capacidad().detectFinishedAttentions).not.toHaveBeenCalled();
      expect(api.pushAttentionSummaries).not.toHaveBeenCalled();
    });

    it('encendida pero sin servicios en la matriz tampoco lee', async () => {
      api.getAttentionSummaryState.mockResolvedValue({
        ...encendido,
        servicios: [],
      });
      const r = await engine.syncAttentionSummaries(AHORA);
      expect(r.apagado).toBe(true);
      expect(capacidad().detectFinishedAttentions).not.toHaveBeenCalled();
    });

    it('detecta con la calma, el cursor del servidor y los servicios de la matriz', async () => {
      api.getAttentionSummaryState.mockResolvedValue(encendido);
      await engine.syncAttentionSummaries(AHORA);
      expect(capacidad().detectFinishedAttentions).toHaveBeenCalledWith({
        desde: '2441000',
        hasta: new Date('2026-11-01T15:00:00.000Z'),
        inicio: new Date('2026-11-01T11:00:00.000Z'),
        servicios: ['S39141', 'S39141-1'],
        limite: 50,
      });
    });

    it('sin nada nuevo: el cursor se queda donde está, pero la consulta se mide y se reporta', async () => {
      api.getAttentionSummaryState.mockResolvedValue(encendido);
      const r = await engine.syncAttentionSummaries(AHORA);
      expect(r).toMatchObject({ apagado: false, leidos: 0 });
      expect(capacidad().fetchAttentionSummaries).not.toHaveBeenCalled();
      expect(api.pushAttentionSummaries).toHaveBeenCalledWith({
        resumenes: [],
        nextCursor: '2441000',
        medicion: { detectarMs: expect.any(Number), leerMs: 0, historias: 0 },
      });
    });

    it('la primera vez, sin cursor y sin nada nuevo, no sube nada', async () => {
      api.getAttentionSummaryState.mockResolvedValue({
        ...encendido,
        cursor: null,
      });
      await engine.syncAttentionSummaries(AHORA);
      expect(api.pushAttentionSummaries).not.toHaveBeenCalled();
    });

    it('si miró filas pero ninguna era atención, sube un lote vacío para que el cursor avance', async () => {
      api.getAttentionSummaryState.mockResolvedValue(encendido);
      capacidad().detectFinishedAttentions.mockResolvedValue({
        numeros: [],
        cursor: '2441090',
      });
      await engine.syncAttentionSummaries(AHORA);
      expect(capacidad().fetchAttentionSummaries).not.toHaveBeenCalled();
      expect(api.pushAttentionSummaries).toHaveBeenCalledWith({
        resumenes: [],
        nextCursor: '2441090',
        medicion: { detectarMs: expect.any(Number), leerMs: 0, historias: 0 },
      });
    });

    it('mide cuánto tardan la detección y la lectura en el HIS', async () => {
      let reloj = 1000;
      const ahoraReal = jest
        .spyOn(performance, 'now')
        .mockImplementation(() => reloj);
      try {
        api.getAttentionSummaryState.mockResolvedValue(encendido);
        capacidad().detectFinishedAttentions.mockImplementation(async () => {
          reloj += 180;
          return { numeros: ['2441058'], cursor: '2441058' };
        });
        capacidad().fetchAttentionSummaries.mockImplementation(async () => {
          reloj += 420.4;
          return [{ version: 1 }];
        });
        await engine.syncAttentionSummaries(AHORA);
        expect(api.pushAttentionSummaries.mock.calls[0][0].medicion).toEqual({
          detectarMs: 180,
          leerMs: 420,
          historias: 1,
        });
      } finally {
        ahoraReal.mockRestore();
      }
    });

    it('arma solo lo detectado, con los campos que pidió el servidor, y lo sube con el cursor', async () => {
      const campos = [
        { plantilla: 870, grupo: null, campo: 'MC:', seccion: 'Motivo' },
      ];
      api.getAttentionSummaryState.mockResolvedValue({
        ...encendido,
        camposPlantilla: campos,
      });
      capacidad().detectFinishedAttentions.mockResolvedValue({
        numeros: ['2441058', '2441061'],
        cursor: '2441070',
      });
      const resumenes = [{ version: 1 }, { version: 1 }];
      capacidad().fetchAttentionSummaries.mockResolvedValue(resumenes);
      api.pushAttentionSummaries.mockResolvedValue({
        recibidos: 2,
        nuevos: 1,
        actualizados: 0,
        sinCambios: 0,
        rechazados: [
          { numero: '2441061', motivo: 'servicio fuera de la matriz' },
        ],
      });

      const r = await engine.syncAttentionSummaries(AHORA);

      expect(capacidad().fetchAttentionSummaries).toHaveBeenCalledWith(
        ['2441058', '2441061'],
        campos,
      );
      expect(api.pushAttentionSummaries).toHaveBeenCalledWith({
        resumenes,
        nextCursor: '2441070',
        medicion: {
          detectarMs: expect.any(Number),
          leerMs: expect.any(Number),
          historias: 2,
        },
      });
      expect(r).toEqual({
        skipped: false,
        apagado: false,
        leidos: 2,
        nuevos: 1,
        actualizados: 0,
        rechazados: 1,
        releidos: 0,
        releidosConCambios: 0,
        primerRechazo: 'historia 2441061: servicio fuera de la matriz',
      });
    });

    it('D10: después de las nuevas, relee las que pide la API y las sube con «releidos»', async () => {
      api.getAttentionSummaryState.mockResolvedValue({
        ...encendido,
        releer: ['2440990', '2440995', 'x; DROP'],
      });
      capacidad().detectFinishedAttentions.mockResolvedValue({
        numeros: ['2441058'],
        cursor: '2441060',
      });
      const nueva = { version: 1, historia: { numero: '2441058' } };
      const releida = { version: 1, historia: { numero: '2440990' } };
      capacidad()
        .fetchAttentionSummaries.mockResolvedValueOnce([nueva])
        .mockResolvedValueOnce([releida]);
      api.pushAttentionSummaries
        .mockResolvedValueOnce({
          recibidos: 1,
          nuevos: 1,
          actualizados: 0,
          sinCambios: 0,
          rechazados: [],
        })
        .mockResolvedValueOnce({
          recibidos: 1,
          nuevos: 0,
          actualizados: 1,
          sinCambios: 0,
          rechazados: [],
        });

      const r = await engine.syncAttentionSummaries(AHORA);
      expect(capacidad().fetchAttentionSummaries.mock.calls[1]).toEqual([
        ['2440990', '2440995'],
        null,
      ]);
      expect(api.pushAttentionSummaries.mock.calls[1][0]).toEqual({
        resumenes: [releida],
        nextCursor: '2441060',
        releidos: ['2440990', '2440995'],
      });
      expect(r).toMatchObject({
        leidos: 1,
        nuevos: 1,
        releidos: 1,
        releidosConCambios: 1,
      });
    });

    it('sin nada que releer no hace una segunda subida', async () => {
      api.getAttentionSummaryState.mockResolvedValue({
        ...encendido,
        releer: [],
      });
      await engine.syncAttentionSummaries(AHORA);
      expect(api.pushAttentionSummaries).toHaveBeenCalledTimes(1);
    });

    it('si el HIS falla, lanza y no sube nada (el cursor del servidor no se mueve)', async () => {
      api.getAttentionSummaryState.mockResolvedValue(encendido);
      capacidad().detectFinishedAttentions.mockResolvedValue({
        numeros: ['1'],
        cursor: '1',
      });
      capacidad().fetchAttentionSummaries.mockRejectedValue(
        new Error('timeout del HIS'),
      );
      await expect(engine.syncAttentionSummaries(AHORA)).rejects.toThrow(
        'timeout del HIS',
      );
      expect(api.pushAttentionSummaries).not.toHaveBeenCalled();
    });
  });

  describe('syncLookupRequests', () => {
    const DESDE = '2026-09-01T05:00:00.000Z';
    const HASTA = '2026-12-01T05:00:00.000Z';
    const porDocumento = (over: Record<string, unknown> = {}) => ({
      requestId: 'req-1',
      kind: 'BY_DOCUMENT' as const,
      patientDocuments: ['1088123456'],
      fromIso: DESDE,
      toIso: HASTA,
      ...over,
    });
    const lookup = () =>
      (driver as unknown as { lookupAppointments: jest.Mock })
        .lookupAppointments;

    beforeEach(() => {
      (driver as unknown as Record<string, unknown>).lookupAppointments =
        jest.fn(async () => ({ appointments: [], truncated: false }));
      api.pushLookupResult.mockResolvedValue({
        requestId: 'req-1',
        stored: true,
      });
    });

    it('un driver SIN la capacidad se salta por completo: ni pregunta a la API', async () => {
      delete (driver as unknown as Record<string, unknown>).lookupAppointments;

      const r = await engine.syncLookupRequests();

      expect(r).toEqual({ skipped: true, processed: 0, errores: 0 });
      expect(api.getPendingLookupRequests).not.toHaveBeenCalled();
    });

    it('sin peticiones pendientes no hace nada más — no es un error', async () => {
      api.getPendingLookupRequests.mockResolvedValue([]);

      await expect(engine.syncLookupRequests()).resolves.toEqual({
        skipped: false,
        processed: 0,
        errores: 0,
      });
      expect(lookup()).not.toHaveBeenCalled();
    });

    it('resuelve cada petición: consulta al driver y sube lo que encontró', async () => {
      const peticion = porDocumento();
      const citas = [
        {
          doctorExternalKey: '76',
          startTimeIso: '2026-09-22T15:00:00.000Z',
          patientDocument: '1088123456',
          status: 'SCHEDULED',
        },
      ];
      api.getPendingLookupRequests.mockResolvedValue([peticion]);
      lookup().mockResolvedValue({ appointments: citas, truncated: true });

      const r = await engine.syncLookupRequests();

      expect(lookup()).toHaveBeenCalledWith(peticion);
      expect(api.pushLookupResult).toHaveBeenCalledWith({
        requestId: 'req-1',
        appointments: citas,
        truncated: true,
      });
      expect(r).toEqual({ skipped: false, processed: 1, errores: 0 });
    });

    it('🚨 una lista vacía se sube como lista vacía (significa "el HIS no tiene nada"), sin error', async () => {
      api.getPendingLookupRequests.mockResolvedValue([porDocumento()]);

      await engine.syncLookupRequests();

      expect(api.pushLookupResult).toHaveBeenCalledWith({
        requestId: 'req-1',
        appointments: [],
        truncated: false,
      });
      expect(api.pushLookupResult.mock.calls[0][0]).not.toHaveProperty('error');
    });

    it('🔒 una petición INVÁLIDA no llega al HIS: se responde con error', async () => {
      api.getPendingLookupRequests.mockResolvedValue([
        porDocumento({ patientDocuments: ["1'; DROP TABLE CITAS_MEDICAS;--"] }),
      ]);

      const r = await engine.syncLookupRequests();

      expect(lookup()).not.toHaveBeenCalled();
      expect(api.pushLookupResult).toHaveBeenCalledWith({
        requestId: 'req-1',
        appointments: [],
        error: expect.stringContaining('Petición inválida'),
      });
      expect(r).toMatchObject({ processed: 0, errores: 1 });
    });

    it('si el HIS falla, se le AVISA al servidor con el motivo (la pantalla no espera 30 s)', async () => {
      api.getPendingLookupRequests.mockResolvedValue([porDocumento()]);
      lookup().mockRejectedValue(
        new Error('La consulta al HIS superó el tiempo máximo'),
      );

      const r = await engine.syncLookupRequests();

      expect(api.pushLookupResult).toHaveBeenCalledWith({
        requestId: 'req-1',
        appointments: [],
        error: 'La consulta al HIS superó el tiempo máximo',
      });
      expect(r).toEqual({
        skipped: false,
        processed: 0,
        errores: 1,
        primerError: 'La consulta al HIS superó el tiempo máximo',
      });
    });

    it('un fallo en UNA petición no detiene las demás de la vuelta', async () => {
      api.getPendingLookupRequests.mockResolvedValue([
        porDocumento({ requestId: 'req-malo' }),
        porDocumento({ requestId: 'req-bueno' }),
      ]);
      lookup()
        .mockRejectedValueOnce(new Error('boom'))
        .mockResolvedValueOnce({ appointments: [], truncated: false });

      const r = await engine.syncLookupRequests();

      expect(api.pushLookupResult).toHaveBeenCalledTimes(2);
      expect(api.pushLookupResult).toHaveBeenLastCalledWith({
        requestId: 'req-bueno',
        appointments: [],
        truncated: false,
      });
      expect(r).toMatchObject({
        processed: 1,
        errores: 1,
        primerError: 'boom',
      });
    });

    it('si no se puede ni avisar del error, la vuelta sigue (la petición expirará en el servidor)', async () => {
      api.getPendingLookupRequests.mockResolvedValue([
        porDocumento({ requestId: 'a' }),
        porDocumento({ requestId: 'b' }),
      ]);
      lookup().mockRejectedValue(new Error('HIS caído'));
      api.pushLookupResult.mockRejectedValue(new Error('sin red'));

      await expect(engine.syncLookupRequests()).resolves.toMatchObject({
        errores: 2,
      });
      expect(lookup()).toHaveBeenCalledTimes(2);
    });

    it('un fallo al preguntar por las peticiones se propaga (el lazo lo reporta)', async () => {
      api.getPendingLookupRequests.mockRejectedValue(new Error('API caída'));

      await expect(engine.syncLookupRequests()).rejects.toThrow('API caída');
    });
  });

  describe('syncCatalog', () => {
    it('sube médicos Y servicios, y reporta cuántas quedaron homologadas', async () => {
      driver.fetchCatalog.mockImplementation(async (kind) =>
        kind === 'DOCTOR'
          ? ([{ externalKey: '76', label: 'RUIZ' }] as never)
          : ([{ externalKey: 'S1', label: 'CONSULTA' }] as never),
      );
      api.uploadCatalog.mockResolvedValue({
        kind: 'DOCTOR',
        created: 1,
        updated: 0,
        vanished: 0,
        homologated: 0,
      });

      const r = await engine.syncCatalog();

      expect(driver.fetchCatalog).toHaveBeenCalledTimes(2);
      expect(r).toHaveLength(2);
      expect(r[0]).toMatchObject({ kind: 'DOCTOR', created: 1, total: 1 });
    });
  });
});
