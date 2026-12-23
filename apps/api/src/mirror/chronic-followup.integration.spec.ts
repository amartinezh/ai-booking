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

    it('🩺 quien tiene cita cerca se lee una vez, y el médico ve lo del laboratorio', async () => {
      const id = await clinica();
      await db.hospitalMirrorConfig.update({
        where: { organizationId: id },
        data: { historiaClinica: { leerDelHospital: true } },
      });
      const usuario = (role: 'DOCTOR' | 'PATIENT') =>
        db.user.create({
          data: {
            email: `${randomUUID()}@x.test`,
            password: 'x',
            role,
            organizationId: id,
          },
        });
      const servicio = await db.medicalService.create({
        data: { name: 'MG', organizationId: id },
      });
      const eps = await db.eps.create({
        data: { name: 'E', organizationId: id },
      });
      const doctor = await db.doctorProfile.create({
        data: {
          userId: (await usuario('DOCTOR')).id,
          fullName: 'D',
          cedula: '1',
          organizationId: id,
          serviceId: servicio.id,
        },
      });
      const paciente = await db.patientProfile.create({
        data: {
          userId: (await usuario('PATIENT')).id,
          fullName: 'P',
          cedula: '777',
          organizationId: id,
          epsId: eps.id,
        },
      });
      const citaEn = async (dias: number) => {
        const startTime = new Date(AHORA.getTime() + dias * 86_400_000);
        const cupo = await db.scheduleSlot.create({
          data: {
            doctorId: doctor.id,
            serviceId: servicio.id,
            organizationId: id,
            startTime,
            endTime: new Date(startTime.getTime() + 1_200_000),
          },
        });
        await db.appointment.create({
          data: {
            organizationId: id,
            patientId: paciente.id,
            scheduleSlotId: cupo.id,
            epsId: eps.id,
            origin: 'MIRROR',
          },
        });
      };
      await citaEn(10);
      await expect(s.estadoParaElAgente(id, AHORA)).resolves.toMatchObject({
        leer: false,
      });
      await citaEn(1);
      await expect(s.estadoParaElAgente(id, AHORA)).resolves.toMatchObject({
        documentos: ['777'],
      });
      await s.recibir(
        id,
        {
          laboratorioLeido: true,
          pacientes: [
            {
              documento: '777',
              ultimoControl: '2026-12-01',
              examenes: { HDL: { ordenado: null, realizado: '2026-11-01' } },
            },
          ],
        },
        AHORA,
      );
      await expect(s.estadoParaElAgente(id, AHORA)).resolves.toMatchObject({
        leer: false,
      });
      await expect(s.ficha(id, paciente, [], [], AHORA)).resolves.toMatchObject(
        {
          hospital: {
            ultimoControl: '2026-12-01',
            laboratorioLeido: true,
            examenes: { HDL: { realizado: '2026-11-01' } },
          },
        },
      );
      // Se va con el paciente.
      await db.appointment.deleteMany({ where: { organizationId: id } });
      await db.patientProfile.delete({ where: { id: paciente.id } });
      await expect(
        db.patientChronicData.count({ where: { organizationId: id } }),
      ).resolves.toBe(0);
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
