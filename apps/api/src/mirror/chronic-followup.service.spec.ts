import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { PacienteDelListado } from '@agenia/shared';
import { ChronicFollowupService } from './chronic-followup.service';

// Seguimiento de crónicos (docs/PLAN_CRONICOS.md). Lo que se fija aquí: sin
// listados no se pregunta por nadie, lo de salud va cifrado, y solo la clínica
// con el espejo de Anserma lo usa. Las consultas reales las prueba
// chronic-followup.integration.spec.ts.

const ORG = 'org-1';
const AHORA = new Date('2026-12-23T15:00:00Z');

const persona = (x: Partial<PacienteDelListado> = {}): PacienteDelListado => ({
  documento: '900000001',
  nombre: 'ANA P',
  celular: '3101112233',
  hipertension: true,
  diabetes: false,
  enfermedadRenal: false,
  ultimoControl: '2026-05-01',
  proximoControl: null,
  presion: null,
  filtracion: null,
  examenes: {},
  ...x,
});

function armar(
  o: {
    espejo?: unknown;
    personas?: any[];
    citas?: any[];
    fichas?: any[];
    leido?: any;
    catalogo?: any[];
  } = {},
) {
  const creadas: any[] = [];
  const prisma: any = {
    organization: { findUnique: jest.fn(async () => ({ timezone: null })) },
    hospitalMirrorConfig: {
      findUnique: jest.fn(async () =>
        'espejo' in o
          ? o.espejo
          : { enabled: true, driverKey: 'cnt-sanvicente-anserma' },
      ),
    },
    chronicList: {
      upsert: jest.fn(async () => ({ id: 'l1' })),
      findFirst: jest.fn(async () => ({
        id: 'l1',
        name: 'Nueva EPS',
        requiredExams: ['HDL'],
        updatedAt: AHORA,
      })),
      updateMany: jest.fn(async () => ({ count: 1 })),
      deleteMany: jest.fn(async () => ({ count: 1 })),
    },
    chronicPatient: {
      findMany: jest.fn(async () => o.personas ?? []),
      deleteMany: jest.fn(),
      createMany: jest.fn(async ({ data }: any) => creadas.push(...data)),
      updateMany: jest.fn(async ({ where }: any) => ({
        count: where.document === '900000001' ? 1 : 0,
      })),
    },
    patientProfile: { findMany: jest.fn(async () => o.fichas ?? []) },
    patientChronicData: {
      upsert: jest.fn(),
      findUnique: jest.fn(async () => o.leido ?? null),
    },
    clinicalCatalogItem: { findMany: jest.fn(async () => o.catalogo ?? []) },
    appointment: { findMany: jest.fn(async () => o.citas ?? []) },
    $transaction: jest.fn(async (f: any) => f(prisma)),
  };
  const crypto: any = {
    encrypt: (t: string) => `c:${Buffer.from(t).toString('base64')}`,
    decrypt: (t: string) => Buffer.from(t.slice(2), 'base64').toString(),
  };
  const bitacora: any = { event: jest.fn(async () => undefined) };
  return {
    s: new ChronicFollowupService(prisma, crypto, bitacora),
    prisma,
    crypto,
    creadas,
    bitacora,
  };
}

describe('el agente', () => {
  it('sin nadie por consultar no se lee el hospital', async () => {
    const { s } = armar();
    await expect(s.estadoParaElAgente(ORG, AHORA)).resolves.toEqual({
      leer: false,
      documentos: [],
      desde: '2024-12-23',
    });
  });

  it('un documento que está en dos listados se pide una vez', async () => {
    const { s } = armar({ personas: [{ document: '1' }, { document: '1' }] });
    await expect(s.estadoParaElAgente(ORG, AHORA)).resolves.toMatchObject({
      leer: true,
      documentos: ['1'],
    });
  });

  it('guarda cifrado; lo inválido y quien no está en un listado se rechazan', async () => {
    const { s, prisma } = armar();
    const r = await s.recibir(
      ORG,
      {
        laboratorioLeido: true,
        pacientes: [
          { documento: '900000001', ultimoControl: '2026-11-24', examenes: {} },
          { documento: 'otro', ultimoControl: null, examenes: {} },
          { documento: '900000001', ultimoControl: 'ayer', examenes: {} },
        ],
      },
      AHORA,
    );
    expect(r).toEqual({ guardados: 1, rechazados: 2 });
    const { where, data } = prisma.chronicPatient.updateMany.mock.calls[0][0];
    expect(where).toEqual({ organizationId: ORG, document: '900000001' });
    expect(data.hisData).not.toContain('2026-11-24');
    await expect(s.recibir(ORG, {} as any)).rejects.toThrow(
      BadRequestException,
    );
  });
});

describe('el paciente que va a consulta', () => {
  const encendida = { historiaClinica: { leerDelHospital: true } };
  const citas = [' 5 ', '7', '7'].map((cedula) => ({ patient: { cedula } }));

  it('con la historia encendida se lee primero; apagada, no se pregunta por nadie', async () => {
    const { s } = armar({
      espejo: encendida,
      citas,
      personas: [{ document: '1' }, { document: '7' }],
    });
    await expect(s.estadoParaElAgente(ORG, AHORA)).resolves.toMatchObject({
      documentos: ['7', '1'],
    });
    const apagada = armar({ citas });
    await expect(
      apagada.s.estadoParaElAgente(ORG, AHORA),
    ).resolves.toMatchObject({ leer: false });
    expect(apagada.prisma.appointment.findMany).not.toHaveBeenCalled();
  });

  it('lo del hospital queda cifrado en su ficha, y con la historia apagada no', async () => {
    const lote = {
      laboratorioLeido: true,
      pacientes: [
        { documento: '7', ultimoControl: '2026-11-24', examenes: {} },
      ],
    };
    const { s, prisma } = armar({ espejo: encendida, fichas: [{ id: 'p7' }] });
    await expect(s.recibir(ORG, lote, AHORA)).resolves.toEqual({
      guardados: 1,
      rechazados: 0,
    });
    const { where, create } = prisma.patientChronicData.upsert.mock.calls[0][0];
    expect(where).toEqual({ patientProfileId: 'p7' });
    expect(create.hisData).not.toContain('2026-11-24');

    const apagada = armar({ fichas: [{ id: 'p7' }] });
    await expect(apagada.s.recibir(ORG, lote, AHORA)).resolves.toEqual({
      guardados: 0,
      rechazados: 1,
    });
    expect(apagada.prisma.patientChronicData.upsert).not.toHaveBeenCalled();
  });

  it('la ficha une laboratorio, listado y catálogo, sin nombre ni celular', async () => {
    const { crypto } = armar();
    const his = (x: object) => ({
      hisSyncedAt: AHORA,
      hisData: crypto.encrypt(
        JSON.stringify({
          ultimoControl: null,
          examenes: {},
          laboratorioLeido: true,
          ...x,
        }),
      ),
    });
    const { s, prisma } = armar({
      leido: his({ ultimoControl: '2026-11-24' }),
      personas: [
        {
          ...his({ ultimoControl: '2026-05-01' }),
          listData: crypto.encrypt(JSON.stringify(persona())),
          list: { name: 'Nueva EPS', requiredExams: ['HDL'] },
        },
      ],
      catalogo: [
        { code: '903815HD', name: 'HDL PROGRAMA' },
        { code: '903815', name: 'HDL' },
      ],
    });
    const f = await s.ficha(
      ORG,
      { id: 'p', cedula: '0900000001' },
      [],
      [],
      AHORA,
    );
    expect(f).toMatchObject({
      hoy: '2026-12-23',
      hospital: { ultimoControl: '2026-11-24', laboratorioLeido: true },
      laboratorioIso: AHORA.toISOString(),
      listados: ['Nueva EPS'],
      exigidos: ['HDL'],
      delListado: { hipertension: true },
      ordenables: { HDL: { codigo: '903815', nombre: 'HDL' } },
    });
    expect(JSON.stringify(f)).not.toMatch(/ANA P|3101112233|900000001/);
    expect(prisma.chronicPatient.findMany.mock.calls[0][0].where).toMatchObject(
      {
        organizationId: ORG,
        document: { in: ['0900000001', '900000001'] },
      },
    );
  });

  it('sin nada leído no inventa: ni laboratorio ni listado', async () => {
    const { s } = armar();
    await expect(
      s.ficha(ORG, { id: 'p', cedula: '1' }, [], [], AHORA),
    ).resolves.toMatchObject({
      hospital: { laboratorioLeido: false },
      laboratorioIso: null,
      delListado: null,
      exigidos: null,
    });
  });
});

describe('el administrador', () => {
  it.each([
    [null],
    [{ enabled: false, driverKey: 'cnt-sanvicente-anserma' }],
    [{ enabled: true, driverKey: 'otro' }],
  ])('sin el espejo de Anserma encendido, nada (%j)', async (espejo) => {
    const { s, prisma } = armar({ espejo });
    await expect(s.listados(ORG)).rejects.toThrow(ForbiddenException);
    await expect(
      s.cargar(ORG, 'u', { nombre: 'Nueva EPS', pacientes: [persona()] }),
    ).rejects.toThrow(ForbiddenException);
    await expect(s.seguimiento(ORG, 'u', 'l1')).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.chronicPatient.createMany).not.toHaveBeenCalled();
  });

  it('carga cifrado y sin campos de más, y queda anotado sin nombres', async () => {
    const { s, creadas, bitacora } = armar();
    await expect(
      s.cargar(ORG, 'u', {
        nombre: ' Nueva   EPS ',
        pacientes: [{ ...persona(), direccion: 'CALLE 1' }],
      }),
    ).resolves.toEqual({ id: 'l1', personas: 1 });
    expect(creadas).toHaveLength(1);
    expect(JSON.stringify(creadas)).not.toContain('ANA');
    expect(
      Buffer.from(creadas[0].listData.slice(2), 'base64').toString(),
    ).not.toContain('CALLE');
    const anotado = JSON.stringify(bitacora.event.mock.calls);
    expect(anotado).toContain('CHRONIC_LIST_UPLOADED');
    expect(anotado).not.toMatch(/ANA|900000001/);
  });

  it('una persona que no se entiende frena toda la carga', async () => {
    const { s, prisma } = armar();
    for (const pacientes of [[], [persona(), { documento: 1 }], 'x'])
      await expect(
        s.cargar(ORG, 'u', { nombre: 'Nueva EPS', pacientes }),
      ).rejects.toThrow(BadRequestException);
    await expect(
      s.cargar(ORG, 'u', { nombre: 'x', pacientes: [persona()] }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('cruza listado, hospital y citas (la cédula con ceros es la misma)', async () => {
    const { crypto } = armar();
    const { s } = armar({
      personas: [
        {
          id: 'p1',
          document: '900000001',
          listData: crypto.encrypt(JSON.stringify(persona())),
          hisData: crypto.encrypt(
            JSON.stringify({
              ultimoControl: '2026-12-01',
              examenes: { HDL: { ordenado: '2026-12-01', realizado: null } },
              laboratorioLeido: true,
            }),
          ),
          hisSyncedAt: AHORA,
        },
      ],
      citas: [
        {
          patient: { cedula: '0900000001' },
          scheduleSlot: {
            startTime: new Date('2027-01-05T13:00:00Z'),
            service: { name: 'Control' },
          },
        },
      ],
    });
    const r = await s.seguimiento(ORG, 'u', 'l1', AHORA);
    expect(r).toMatchObject({ hoy: '2026-12-23', exigidos: ['HDL'] });
    expect(r.filas[0]).toMatchObject({
      control: { estado: 'AL_DIA', fecha: '2026-12-01', fuente: 'HOSPITAL' },
      examenes: [{ clave: 'HDL', estado: 'ORDENADO' }],
      proximaCita: { servicio: 'Control' },
      laboratorioLeido: true,
    });
  });

  it('«hoy» es el de Bogotá: a las 11 p. m. todavía no es mañana', async () => {
    const { s } = armar();
    const r = await s.seguimiento(
      ORG,
      'u',
      'l1',
      new Date('2026-12-24T04:00:00Z'),
    );
    expect(r.hoy).toBe('2026-12-23');
  });

  it('exámenes exigidos: al menos uno y que exista', async () => {
    const { s } = armar();
    await expect(
      s.cambiarExamenes(ORG, 'u', 'l1', ['LDL', 'HDL']),
    ).resolves.toEqual({ exigidos: ['HDL', 'LDL'] });
    for (const malo of [[], ['X'], ['HDL', 'X'], null])
      await expect(s.cambiarExamenes(ORG, 'u', 'l1', malo)).rejects.toThrow(
        BadRequestException,
      );
  });

  it('un listado de otra clínica no existe', async () => {
    const { s, prisma } = armar();
    prisma.chronicList.findFirst.mockResolvedValue(null);
    await expect(s.borrar(ORG, 'u', 'l1')).rejects.toThrow(NotFoundException);
    await expect(s.anotarDescarga(ORG, 'u', 'l1', 3)).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.chronicList.deleteMany).not.toHaveBeenCalled();
  });
});
