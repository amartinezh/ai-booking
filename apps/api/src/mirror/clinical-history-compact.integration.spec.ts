import { PrismaClient } from '@agenia/database';
import { randomUUID } from 'crypto';
import { CryptoService } from '../common/crypto/crypto.service';
import { ClinicalHistoryCompactService } from './clinical-history-compact.service';

/** Necesita PostgreSQL de verdad; solo corre con una base `*_verif`. */
const enBaseDePrueba = /\/[a-z0-9_]*_verif(\?|$)/.test(
  process.env.DATABASE_URL ?? '',
);
(enBaseDePrueba ? describe : describe.skip)(
  'ClinicalHistoryCompactService (base real)',
  () => {
    const db = new PrismaClient();
    const cripto = new CryptoService();
    const texto = (i: number) =>
      JSON.stringify({ i, nota: `Niega dolor ñ🔐 ${i}. `.repeat(200) });
    let org = '';
    let paciente = '';

    beforeAll(async () => {
      cripto.onModuleInit();
      org = (
        await db.organization.create({
          data: { name: `Compacta ${randomUUID()}` },
        })
      ).id;
      paciente = (
        await db.patientProfile.create({
          data: {
            organization: { connect: { id: org } },
            cedula: randomUUID(),
            fullName: 'P',
            user: { create: { email: `${randomUUID()}@x.co`, password: 'x' } },
          },
        })
      ).id;
    });
    afterAll(() => db.$disconnect());

    it('comprime lo viejo sin cambiar nada más, y deja quieto lo que no puede', async () => {
      const N = 1150; // más de una vuelta
      await db.clinicalHistoryRecord.createMany({
        data: Array.from({ length: N }, (_, i) => ({
          organizationId: org,
          patientProfileId: paciente,
          hisKey: String(i),
          kind: 'CON',
          attendedAt: new Date(),
          contentHash: 'h',
          content:
            i === 0
              ? 'aa:bb:cc'
              : i === 1
                ? cripto.encryptCompressed(texto(i))
                : cripto.encrypt(texto(i)),
        })),
      });
      const leer = () =>
        db.clinicalHistoryRecord.findMany({ where: { organizationId: org } });
      const antes = new Map((await leer()).map((r) => [r.hisKey, r]));
      await db.clinicalHistoryRevision.create({
        data: {
          recordId: antes.get('2')!.id,
          version: 1,
          content: cripto.encrypt('revisión'),
        },
      });

      const s = new ClinicalHistoryCompactService(db as never, cripto);
      const avisos = jest.spyOn(s['logger'], 'warn').mockImplementation();
      for (let i = 0; i < 3; i++) await s.cadaMinuto();

      for (const r of await leer()) {
        const a = antes.get(r.hisKey)!;
        expect(r.updatedAt).toEqual(a.updatedAt);
        expect(r.version).toBe(1);
        if (r.hisKey === '0' || r.hisKey === '1')
          expect(r.content).toBe(a.content);
        else {
          expect(r.content.startsWith('z1:')).toBe(true);
          expect(cripto.decryptCompressed(r.content)).toBe(
            texto(Number(r.hisKey)),
          );
        }
      }
      expect(avisos).toHaveBeenCalledTimes(1);
      const [rev] = await db.clinicalHistoryRevision.findMany({
        where: { recordId: antes.get('2')!.id },
      });
      expect(rev.content.startsWith('z1:')).toBe(true);
      expect(cripto.decryptCompressed(rev.content)).toBe('revisión');

      // Terminó: no vuelve a consultar.
      const consulta = jest.spyOn(db, '$queryRaw');
      await s.cadaMinuto();
      expect(consulta).not.toHaveBeenCalled();
    }, 60_000);

    it('si el hospital la corrige mientras tanto, manda la corregida', async () => {
      const r = await db.clinicalHistoryRecord.create({
        data: {
          organizationId: org,
          patientProfileId: paciente,
          hisKey: 'carrera',
          kind: 'CON',
          attendedAt: new Date(),
          contentHash: 'h',
          content: cripto.encrypt('vieja'),
        },
      });
      const nueva = cripto.encryptCompressed('corregida');
      const s = new ClinicalHistoryCompactService(
        {
          $queryRaw: async (...a: [never]) => {
            const filas = await db.$queryRaw(...a);
            await db.clinicalHistoryRecord.update({
              where: { id: r.id },
              data: { content: nueva },
            });
            return filas;
          },
          $executeRaw: (...a: [never]) => db.$executeRaw(...a),
        } as never,
        cripto,
      );
      jest.spyOn(s['logger'], 'warn').mockImplementation();
      await s.cadaMinuto();
      const fin = await db.clinicalHistoryRecord.findUnique({
        where: { id: r.id },
      });
      expect(fin!.content).toBe(nueva);
    });
  },
);
