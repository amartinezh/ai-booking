import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@agenia/database';
import { contenidoNuevo } from '@agenia/shared';
import { ClinicalAttentionService } from './clinical-attention.service';
import { ClinicalCatalogService } from './clinical-catalog.service';

// La atención en modo ensayo (docs/PLAN_ATENCION_MEDICA.md, Fase 2). Se fija:
//   · solo el médico en ensayo, con el espejo encendido y en su cita;
//   · guardado cifrado, y una pestaña vieja no pisa a la nueva;
//   · terminar lo revisa el servidor sobre lo guardado;
//   · nunca se toca la cita ni la bitácora lleva contenido.

const ORG = 'org-1';
const CITA = 'cita-1';
const contenido = {
  ...contenidoNuevo({ sexo: 'F', fechaNacimiento: '1980-01-01' }),
  indicaciones: 'SECRETO CLINICO',
};

function armar(
  o: { ensayo?: string[]; enabled?: boolean; atencion?: any; cita?: null } = {},
) {
  const cita = {
    id: CITA,
    organization: { timezone: null },
    scheduleSlot: {
      startTime: new Date(),
      service: { name: 'CONTROL HIPERTENSOS' },
      doctor: { service: { name: 'MEDICINA GENERAL' } },
    },
    patient: {
      id: 'pac-1',
      fullName: 'P',
      cedula: '9',
      gender: 'Other',
      dateOfBirth: new Date('1980-01-01T00:00:00Z'),
      address: null,
      whatsappId: null,
      eps: null,
    },
    clinicalAttention: o.atencion ?? null,
  };
  // Sin `update` en appointment: si el servicio tocara la cita, reventaría.
  const prisma: any = {
    hospitalMirrorConfig: {
      findUnique: jest.fn(async () => ({
        enabled: o.enabled ?? true,
        atencionMedica: { medicosEnsayo: o.ensayo ?? ['doc-1'] },
      })),
    },
    doctorProfile: { findFirst: jest.fn(async () => ({ id: 'doc-1' })) },
    appointment: {
      findFirst: jest.fn(async () => (o.cita === null ? null : cita)),
    },
    clinicalCatalogSync: {
      findMany: jest.fn(async () => [{ kind: 'SERVICIO', count: 9800 }]),
    },
    clinicalAttention: {
      create: jest.fn(async () => ({ revision: 1, updatedAt: new Date() })),
      updateMany: jest.fn(async () => ({ count: 1 })),
      deleteMany: jest.fn(async () => ({ count: 1 })),
    },
  };
  const crypto: any = {
    encrypt: (s: string) => `cif:${Buffer.from(s).toString('base64')}`,
    decrypt: (s: string) => Buffer.from(s.slice(4), 'base64').toString(),
  };
  const bitacora: any = { event: jest.fn(async () => undefined) };
  return {
    prisma,
    crypto,
    bitacora,
    s: new ClinicalAttentionService(prisma, crypto, bitacora),
  };
}

const fila = (extra: object = {}, c: object = contenido) => ({
  id: 'at-1',
  doctorUserId: 'u-1',
  templateCode: 870,
  status: 'DRAFT',
  revision: 3,
  content: `cif:${Buffer.from(JSON.stringify(c)).toString('base64')}`,
  updatedAt: new Date(),
  finishedAt: null,
  ...extra,
});

describe('ClinicalAttentionService', () => {
  it('fuera del ensayo, o con el espejo apagado, nada funciona', async () => {
    for (const o of [
      { ensayo: [] },
      { ensayo: ['otro'] },
      { enabled: false },
    ]) {
      const { s, prisma } = armar(o);
      await expect(s.ver(ORG, 'u-1', CITA)).rejects.toThrow(ForbiddenException);
      await expect(
        s.guardar(ORG, 'u-1', CITA, { plantilla: 870, revision: 0, contenido }),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        s.buscarEnCatalogo(ORG, 'u-1', 'SERVICIO', 'hemo'),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.appointment.findFirst).not.toHaveBeenCalled();
    }
  });

  it('solo en una cita suya y vigente; la de otro médico no se abre', async () => {
    const { s, prisma } = armar({ cita: null });
    await expect(s.ver(ORG, 'u-1', CITA)).rejects.toThrow(NotFoundException);
    expect(prisma.appointment.findFirst.mock.calls[0][0].where).toMatchObject({
      organizationId: ORG,
      status: 'SCHEDULED',
      scheduleSlot: { doctor: { userId: 'u-1' } },
    });
    const otro = armar({ atencion: fila({ doctorUserId: 'u-2' }) });
    await expect(otro.s.ver(ORG, 'u-1', CITA)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('ver: descifra, y el sexo que CNT no reconoce lo completa el médico', async () => {
    const { s } = armar({ atencion: fila() });
    const r = await s.ver(ORG, 'u-1', CITA);
    expect(r.atencion).toMatchObject({
      plantilla: 870,
      revision: 3,
      contenido,
    });
    expect(r.paciente).toMatchObject({
      sexo: null,
      fechaNacimiento: '1980-01-01',
    });
    expect(r.catalogos).toMatchObject({ SERVICIO: 9800, MEDICAMENTO: 0 });
    // El de la cita, no el del médico: es el que sale en su agenda.
    expect(r.cita.servicio).toBe('CONTROL HIPERTENSOS');
  });

  it('guarda cifrado y la bitácora no lleva contenido', async () => {
    const { s, prisma, bitacora } = armar();
    await s.guardar(ORG, 'u-1', CITA, {
      plantilla: 870,
      revision: 0,
      contenido,
    });
    const { data } = prisma.clinicalAttention.create.mock.calls[0][0];
    expect(data.content).toMatch(/^cif:/);
    expect(JSON.stringify(data)).not.toContain('SECRETO');
    expect(JSON.stringify(bitacora.event.mock.calls)).not.toContain('SECRETO');
  });

  it('rechaza lo que no tiene la forma', async () => {
    const { s } = armar();
    for (const b of [
      {},
      { plantilla: 1, revision: 0, contenido },
      { plantilla: 870, contenido },
      { plantilla: 870, revision: 0, contenido: { version: 1 } },
    ])
      await expect(s.guardar(ORG, 'u-1', CITA, b)).rejects.toThrow(
        BadRequestException,
      );
  });

  it('una pestaña vieja no pisa: revisión distinta, creada a la vez o ya terminada', async () => {
    const vieja = armar({ atencion: fila() });
    vieja.prisma.clinicalAttention.updateMany.mockResolvedValue({ count: 0 });
    const cuerpo = { plantilla: 870, revision: 2, contenido };
    await expect(vieja.s.guardar(ORG, 'u-1', CITA, cuerpo)).rejects.toThrow(
      ConflictException,
    );
    expect(
      vieja.prisma.clinicalAttention.updateMany.mock.calls[0][0].where,
    ).toEqual({ id: 'at-1', revision: 2, status: 'DRAFT', templateCode: 870 });

    const doble = armar();
    doble.prisma.clinicalAttention.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('x', {
        code: 'P2002',
        clientVersion: '5',
      }),
    );
    await expect(
      doble.s.guardar(ORG, 'u-1', CITA, { ...cuerpo, revision: 0 }),
    ).rejects.toThrow(ConflictException);
    // Se borró en otra ventana: no renace sola con un autoguardado.
    await expect(armar().s.guardar(ORG, 'u-1', CITA, cuerpo)).rejects.toThrow(
      ConflictException,
    );
  });

  it('terminar revisa lo guardado: con faltantes responde 422 y no cambia nada', async () => {
    const { s, prisma } = armar({ atencion: fila() });
    const e = await s.terminar(ORG, 'u-1', CITA, 3).catch((x) => x);
    expect(e).toBeInstanceOf(UnprocessableEntityException);
    expect(e.getResponse().errores.length).toBeGreaterThan(5);
    expect(prisma.clinicalAttention.updateMany).not.toHaveBeenCalled();
    await expect(s.terminar(ORG, 'u-1', CITA, 2)).rejects.toThrow(
      ConflictException,
    );
  });

  it('reabrir solo parte de una terminada, y descartar solo borra la suya', async () => {
    const { s, prisma } = armar({ atencion: fila({ status: 'FINISHED' }) });
    expect(await s.reabrir(ORG, 'u-1', CITA, 3)).toEqual({ revision: 4 });
    expect(
      prisma.clinicalAttention.updateMany.mock.calls[0][0].where.status,
    ).toBe('FINISHED');
    await s.descartar(ORG, 'u-1', CITA);
    expect(prisma.clinicalAttention.deleteMany).toHaveBeenCalledWith({
      where: { id: 'at-1', doctorUserId: 'u-1' },
    });
  });
});

describe('ClinicalCatalogService', () => {
  const armarCatalogo = (medicos: string[], vistos = 1, leidos: any[] = []) => {
    const prisma: any = {
      hospitalMirrorConfig: {
        findUnique: jest.fn(async () => ({
          atencionMedica: { medicosEnsayo: medicos },
        })),
      },
      clinicalCatalogSync: {
        findMany: jest.fn(async () => leidos),
        upsert: jest.fn(),
      },
      clinicalCatalogItem: {
        count: jest.fn(async () => vistos),
        updateMany: jest.fn(),
      },
      $executeRaw: jest.fn(async () => 1),
      $transaction: jest.fn(async () => []),
    };
    return { prisma, s: new ClinicalCatalogService(prisma) };
  };
  const lote = (completo: boolean) => ({
    catalogo: 'SERVICIO' as const,
    corridaIso: '2026-12-22T12:00:00.000Z',
    renglones: [{ codigo: 'S1', nombre: 'HEMOGRAMA' }],
    completo,
  });

  it('sin médicos en ensayo no pide ni recibe', async () => {
    const { s, prisma } = armarCatalogo([]);
    expect(await s.estadoParaElAgente(ORG)).toEqual({ leer: [] });
    await expect(s.recibir(ORG, lote(true))).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('pide los que faltan o tienen más de un día', async () => {
    const ahora = new Date('2026-12-22T12:00:00Z');
    const { s } = armarCatalogo(['d'], 1, [
      { kind: 'SERVICIO', syncedAt: new Date('2026-12-22T01:00:00Z') },
      { kind: 'DIAGNOSTICO', syncedAt: new Date('2026-12-21T11:00:00Z') },
    ]);
    expect((await s.estadoParaElAgente(ORG, ahora)).leer).toEqual([
      'DIAGNOSTICO',
      'MEDICAMENTO',
      'ESPECIALIDAD',
    ]);
  });

  it('solo desactiva al completar, y nunca si la corrida no trajo nada', async () => {
    const parcial = armarCatalogo(['d']);
    await parcial.s.recibir(ORG, lote(false));
    expect(parcial.prisma.$transaction).not.toHaveBeenCalled();
    const vacia = armarCatalogo(['d'], 0);
    await vacia.s.recibir(ORG, { ...lote(true), renglones: [] });
    expect(vacia.prisma.$transaction).not.toHaveBeenCalled();
    const entera = armarCatalogo(['d']);
    await entera.s.recibir(ORG, lote(true));
    expect(entera.prisma.$transaction).toHaveBeenCalled();
  });
});
