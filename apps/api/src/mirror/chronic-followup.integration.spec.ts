import { PrismaClient } from '@agenia/database';
import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { PacienteDelListado } from '@agenia/shared';
import { CryptoService } from '../common/crypto/crypto.service';
import { ChronicFollowupService } from './chronic-followup.service';

/** Necesita PostgreSQL de verdad; solo corre con una base `*_verif`. */
const enBaseDePrueba = /\/[a-z0-9_]*_verif(\?|$)/.test(
  process.env.DATABASE_URL ?? '',
);
const persona = (documento: string): PacienteDelListado => ({
  documento,
  nombre: 'ANA P',
  celular: null,
  hipertension: true,
  diabetes: false,
  enfermedadRenal: false,
  ultimoControl: null,
  proximoControl: null,
  presion: null,
  filtracion: null,
  examenes: {},
});

(enBaseDePrueba ? describe : describe.skip)(
  'ChronicFollowupService (base real)',
  () => {
    const db = new PrismaClient();
    const cripto = new CryptoService();
    const s = new ChronicFollowupService(db as never, cripto);
    const AHORA = new Date('2026-12-23T15:00:00Z');
    const clinica = async () => {
      const { id } = await db.organization.create({
        data: { name: `Crónicos ${randomUUID()}` },
      });
      await db.hospitalMirrorConfig.create({
        data: {
          organizationId: id,
          driverKey: 'cnt-sanvicente-anserma',
          enabled: true,
          agentTokenHash: randomUUID(),
          driverConfig: 'x',
        },
      });
      return id;
    };
    let org = '';
    let otra = '';
    let lista = '';

    beforeAll(async () => {
      cripto.onModuleInit();
      org = await clinica();
      otra = await clinica();
    });
    afterAll(() => db.$disconnect());

    it('carga, y el agente recibe por tandas a quienes faltan', async () => {
      const pacientes = Array.from({ length: 45 }, (_, i) =>
        persona(String(1000 + i)),
      );
      lista = (await s.cargar(org, 'u', { nombre: 'Nueva EPS', pacientes })).id;
      const fila = await db.chronicPatient.findFirstOrThrow({
        where: { listId: lista },
      });
      expect(fila.listData).not.toContain('ANA');

      const vistos = new Set<string>();
      for (const esperados of [40, 5]) {
        const { documentos } = await s.estadoParaElAgente(org, AHORA);
        expect(documentos).toHaveLength(esperados);
        documentos.forEach((d) => vistos.add(d));
        await s.recibir(
          org,
          {
            laboratorioLeido: true,
            pacientes: documentos.map((documento) => ({
              documento,
              ultimoControl: '2026-12-01',
              examenes: {},
            })),
          },
          AHORA,
        );
      }
      expect(vistos.size).toBe(45);
      await expect(s.estadoParaElAgente(org, AHORA)).resolves.toMatchObject({
        leer: false,
      });
      // Al día siguiente se vuelve a preguntar.
      const manana = new Date(AHORA.getTime() + 24 * 3_600_000);
      await expect(s.estadoParaElAgente(org, manana)).resolves.toMatchObject({
        leer: true,
      });
      await expect(s.listados(org)).resolves.toMatchObject([
        { personas: 45, consultadas: 45 },
      ]);
    });

    it('reemplazar conserva los exámenes exigidos y lo que el hospital ya respondió', async () => {
      const antes = (await s.listados(org))[0].cargadoEn;
      await s.cambiarExamenes(org, 'u', lista, ['HDL']);
      expect((await s.listados(org))[0].cargadoEn).toBe(antes);

      const r = await s.cargar(org, 'u', {
        nombre: 'Nueva EPS',
        pacientes: [persona('1000'), persona('9999')],
      });
      expect(r).toEqual({ id: lista, personas: 2 });
      const { filas, exigidos } = await s.seguimiento(org, 'u', lista, AHORA);
      expect(exigidos).toEqual(['HDL']);
      const por = Object.fromEntries(filas.map((f) => [f.documento, f]));
      expect(Object.keys(por).sort()).toEqual(['1000', '9999']);
      expect(por['1000'].control).toMatchObject({
        estado: 'AL_DIA',
        fuente: 'HOSPITAL',
      });
      expect(por['9999']).toMatchObject({
        consultadoEn: null,
        control: { estado: 'SIN_REGISTRO' },
      });
    });

    it('otra clínica no lo ve, no lo cambia, no lo borra ni escribe en él', async () => {
      for (const f of [
        () => s.seguimiento(otra, 'u', lista),
        () => s.cambiarExamenes(otra, 'u', lista, ['LDL']),
        () => s.borrar(otra, 'u', lista),
      ])
        await expect(f()).rejects.toThrow(NotFoundException);
      await expect(s.listados(otra)).resolves.toEqual([]);
      await expect(
        s.recibir(otra, {
          laboratorioLeido: true,
          pacientes: [{ documento: '9999', ultimoControl: null, examenes: {} }],
        }),
      ).resolves.toEqual({ guardados: 0, rechazados: 1 });
    });

    it('borrar se lleva a las personas y apaga la lectura', async () => {
      await s.borrar(org, 'u', lista);
      await expect(
        db.chronicPatient.count({ where: { organizationId: org } }),
      ).resolves.toBe(0);
      const luego = new Date(AHORA.getTime() + 48 * 3_600_000);
      await expect(s.estadoParaElAgente(org, luego)).resolves.toMatchObject({
        leer: false,
      });
    });
  },
);
