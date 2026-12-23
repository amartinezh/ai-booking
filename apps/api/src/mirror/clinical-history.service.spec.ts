import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { HistoriaClinicaHis } from '@agenia/shared';
import { ClinicalHistoryService } from './clinical-history.service';

// Historia clínica del hospital para el médico (docs/PLAN_ATENCION_MEDICA.md,
// Fase 1). Lo que se fija aquí:
//   · apagada (así nace) no se pide a nadie y lo que llegue se rechaza;
//   · una historia de otro paciente nunca entra;
//   · la repetida no se duplica; la corregida guarda la versión anterior;
//   · si algo no se pudo guardar, el paciente NO queda al día;
//   · solo la ve el médico de la cita vigente, y queda anotado sin contenido.

const ORG = 'org-1';
const PAC = 'pac-1';

const historia = (
  numero = '100',
  documento = '900000001',
  valor = 'CEFALEA',
): HistoriaClinicaHis => ({
  version: 1,
  tipo: 'CON',
  padre: null,
  conIngreso: false,
  resumen: {
    version: 1,
    historia: {
      numero,
      guardadaIso: '2026-12-01T14:00:00.000Z',
      servicio: 'S39141',
      nombreServicio: 'MEDICINA GENERAL',
      plantilla: 870,
      codigoPlantilla: null,
      nombrePlantilla: null,
      especialidad: null,
      edad: 40,
    },
    paciente: {
      documento,
      tipoDocumento: 'CC',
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
  campos: [{ indice: 1, grupo: 'G', campo: 'MC:', clase: 'TEXTO', valor }],
  casosClinicos: [],
});

function armar(o: { encendida?: boolean; citas?: any[] } = {}) {
  const guardadas = new Map<string, any>();
  const revisiones: any[] = [];
  const prisma: any = {
    hospitalMirrorConfig: {
      findUnique: jest.fn(async () => ({
        historiaClinica:
          o.encendida === false ? null : { leerDelHospital: true },
      })),
    },
    patientProfile: {
      findFirst: jest.fn(async ({ where }: any) =>
        where.id === PAC && where.organizationId === ORG
          ? { id: PAC, cedula: '00900000001' }
          : null,
      ),
    },
    appointment: {
      findMany: jest.fn(async () => o.citas ?? []),
      findFirst: jest.fn(async (): Promise<any> => null),
    },
    clinicalHistoryRecord: {
      findUnique: jest.fn(
        async ({ where }: any) =>
          guardadas.get(where.organizationId_hisKey.hisKey) ?? null,
      ),
      findFirst: jest.fn(async (): Promise<any> => null),
      findMany: jest.fn(async () => []),
      create: jest.fn(async ({ data }: any) => {
        guardadas.set(data.hisKey, { id: data.hisKey, version: 1, ...data });
      }),
      update: jest.fn(async ({ where, data }: any) => {
        guardadas.set(where.id, {
          ...guardadas.get(where.id),
          ...data,
          version: guardadas.get(where.id).version + 1,
        });
      }),
    },
    clinicalHistoryRevision: {
      create: jest.fn(async ({ data }: any) => revisiones.push(data)),
    },
    clinicalHistorySync: { upsert: jest.fn(async () => ({})) },
    $transaction: jest.fn(async (x: any[]) => Promise.all(x)),
  };
  const crypto: any = {
    encryptCompressed: (t: string) =>
      `cifrado:${Buffer.from(t).toString('base64')}`,
    decryptCompressed: (t: string) =>
      Buffer.from(t.slice(8), 'base64').toString(),
  };
  const bitacora = { event: jest.fn(async (..._a: any[]) => undefined) };
  const servicio = new ClinicalHistoryService(prisma, crypto, bitacora as any);
  return { servicio, prisma, bitacora, guardadas, revisiones };
}

const lote = (...historias: HistoriaClinicaHis[]) => ({
  pacienteId: PAC,
  historias,
  completo: true,
});

describe('ClinicalHistoryService', () => {
  it('apagada: no pide pacientes y rechaza lo que llegue', async () => {
    const { servicio, prisma } = armar({ encendida: false });
    await expect(servicio.estadoParaElAgente(ORG)).resolves.toEqual({
      leer: false,
      pacientes: [],
    });
    expect(prisma.appointment.findMany).not.toHaveBeenCalled();
    await expect(
      servicio.recibir(ORG, lote(historia())),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinicalHistoryRecord.create).not.toHaveBeenCalled();
  });

  it('pide una sola vez a quien tiene dos citas, primero a quien nunca se leyó', async () => {
    const ahora = new Date('2026-12-22T15:00:00Z');
    const cita = (id: string, horas: number, leido: Date | null) => ({
      scheduleSlot: { startTime: new Date(ahora.getTime() + horas * 3.6e6) },
      patient: {
        id,
        cedula: `10${id}`,
        clinicalHistorySync: leido && { syncedAt: leido },
      },
    });
    const viejo = new Date('2026-12-21T00:00:00Z');
    const { servicio } = armar({
      citas: [
        cita('1', 1, viejo),
        cita('2', 2, null),
        cita('2', 3, null),
        cita('3', 4, new Date(ahora.getTime() - 3.6e6)),
      ],
    });
    const r = await servicio.estadoParaElAgente(ORG, ahora);
    expect(r.pacientes).toEqual([
      { pacienteId: '2', documento: '102', desde: null },
      { pacienteId: '1', documento: '101', desde: null },
    ]);
  });

  it('guarda cifrada; la misma no se duplica; la corregida conserva la anterior', async () => {
    const { servicio, guardadas, revisiones, prisma } = armar();
    await expect(
      servicio.recibir(ORG, lote(historia())),
    ).resolves.toMatchObject({ nuevas: 1 });
    const primera = guardadas.get('100').content;
    expect(primera).not.toContain('CEFALEA');
    await expect(
      servicio.recibir(ORG, lote(historia())),
    ).resolves.toMatchObject({ nuevas: 0, sinCambios: 1 });
    await expect(
      servicio.recibir(ORG, lote(historia('100', '900000001', 'OTRO'))),
    ).resolves.toMatchObject({ actualizadas: 1 });
    expect(revisiones).toEqual([
      { recordId: '100', version: 1, content: primera },
    ]);
    expect(guardadas.get('100').version).toBe(2);
    expect(prisma.clinicalHistorySync.upsert).toHaveBeenCalledTimes(3);
  });

  it('🔒 la de otro paciente no entra; la clínica ajena no existe', async () => {
    const { servicio, prisma } = armar();
    const r = await servicio.recibir(ORG, lote(historia('100', '555')));
    expect(r.rechazadas).toEqual([
      { numero: '100', motivo: 'es de otro paciente' },
    ]);
    expect(prisma.clinicalHistoryRecord.create).not.toHaveBeenCalled();
    await expect(
      servicio.recibir('org-2', lote(historia())),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('si una no se pudo guardar, o faltan envíos, el paciente no queda al día', async () => {
    const { servicio, prisma } = armar();
    await servicio.recibir(ORG, { ...lote(historia()), completo: false });
    prisma.clinicalHistoryRecord.create.mockRejectedValueOnce(
      new Error('base caída'),
    );
    const r = await servicio.recibir(ORG, lote(historia('101')));
    expect(r.rechazadas).toEqual([
      { numero: '101', motivo: 'error al guardar' },
    ]);
    expect(prisma.clinicalHistorySync.upsert).not.toHaveBeenCalled();
  });

  it('🔒 el acceso sale de una cita vigente de ESE médico; si no, no existe', async () => {
    const { servicio, prisma, bitacora } = armar();
    await expect(
      servicio.abrir(ORG, 'medico-1', 'cita-1', 'h-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.appointment.findFirst.mock.calls[0]).toMatchObject([
      {
        where: {
          id: 'cita-1',
          organizationId: ORG,
          status: 'SCHEDULED',
          scheduleSlot: { doctor: { userId: 'medico-1' } },
        },
      },
    ]);
    expect(prisma.clinicalHistoryRecord.findFirst).not.toHaveBeenCalled();
    expect(bitacora.event).not.toHaveBeenCalled();
  });

  it('abrirla queda anotado sin contenido clínico, y solo del paciente de la cita', async () => {
    const { servicio, prisma, bitacora, guardadas } = armar();
    await servicio.recibir(ORG, lote(historia()));
    prisma.appointment.findFirst.mockResolvedValue({
      id: 'cita-1',
      patient: { id: PAC, fullName: 'P', cedula: '9' },
    });
    prisma.clinicalHistoryRecord.findFirst.mockResolvedValue(
      guardadas.get('100'),
    );
    const h = await servicio.abrir(ORG, 'medico-1', 'cita-1', 'h-1');
    expect(h.campos[0].valor).toBe('CEFALEA');
    expect(prisma.clinicalHistoryRecord.findFirst.mock.calls[0]).toMatchObject([
      { where: { id: 'h-1', organizationId: ORG, patientProfileId: PAC } },
    ]);
    const evento = bitacora.event.mock.calls[0][0];
    expect(evento).toMatchObject({
      action: 'CLINICAL_HISTORY_VIEWED',
      userId: 'medico-1',
      organizationId: ORG,
    });
    expect(JSON.stringify(evento)).not.toContain('CEFALEA');
  });

  it('saca las alergias y los exámenes del paciente de la cita, y queda anotado sin contenido', async () => {
    const { servicio, prisma, bitacora, guardadas } = armar();
    await expect(
      servicio.antecedentesDeLaCita(ORG, 'medico-1', 'cita-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.clinicalHistoryRecord.findMany).not.toHaveBeenCalled();

    const h = historia('100', '900000001', 'PENICILINA');
    h.campos[0].campo = 'Alergicos';
    await servicio.recibir(ORG, lote(h));
    prisma.appointment.findFirst.mockResolvedValue({
      id: 'cita-1',
      patient: { id: PAC, fullName: 'P', cedula: '9' },
    });
    prisma.clinicalHistoryRecord.findMany.mockResolvedValue([
      guardadas.get('100'),
    ]);
    await expect(
      servicio.antecedentesDeLaCita(ORG, 'medico-1', 'cita-1'),
    ).resolves.toMatchObject({
      alDiaDesde: null,
      revisadas: 1,
      examenes: [],
      alergias: [{ texto: 'PENICILINA', niega: false }],
    });
    expect(prisma.clinicalHistoryRecord.findMany.mock.calls[0]).toMatchObject([
      { where: { organizationId: ORG, patientProfileId: PAC } },
    ]);
    expect(JSON.stringify(bitacora.event.mock.calls)).not.toContain(
      'PENICILINA',
    );
  });

  it('si el aviso de crónico falla, las alergias salen igual', async () => {
    const { prisma, guardadas, servicio: s } = armar();
    const h = historia('100', '900000001', 'PENICILINA');
    h.campos[0].campo = 'Alergicos';
    await s.recibir(ORG, lote(h));
    prisma.appointment.findFirst.mockResolvedValue({
      id: 'cita-1',
      patient: { id: PAC, fullName: 'P', cedula: '9' },
    });
    prisma.clinicalHistoryRecord.findMany.mockResolvedValue([
      guardadas.get('100'),
    ]);
    const ficha = jest.fn(async (..._a: unknown[]) => ({ hoy: 'x' }) as any);
    (s as any).cronicos = { ficha };
    await expect(
      s.antecedentesDeLaCita(ORG, 'medico-1', 'cita-1'),
    ).resolves.toMatchObject({ cronico: { hoy: 'x' } });
    expect(ficha.mock.calls[0].slice(0, 3)).toEqual([
      ORG,
      expect.objectContaining({ id: PAC }),
      [h],
    ]);
    ficha.mockRejectedValueOnce(new Error('no abre'));
    await expect(
      s.antecedentesDeLaCita(ORG, 'medico-1', 'cita-1'),
    ).resolves.toMatchObject({
      cronico: null,
      alergias: [{ texto: 'PENICILINA' }],
    });
  });
});
