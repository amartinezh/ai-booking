/**
 * Prueba el lector de los catálogos clínicos contra el mock local, conectado
 * COMO agenia_sync (docs/PLAN_ATENCION_MEDICA.md, Fase 2).
 *
 * Uso, después de setup.ts (con SIN_PERMISO_MEDICAMENTOS=1 en los dos, comprueba
 * que sin el permiso solo falla ese catálogo):
 *   AGENIA_SYNC_PASSWORD='...' \
 *     pnpm --filter @agenia/database exec tsx ../../apps/mirror-agent/local-his-mock/probar-catalogos.ts
 */
import * as sql from 'mssql';
import { CATALOGOS_CLINICOS } from '@agenia/shared';
import { leerCatalogoClinico } from '../src/drivers/cnt-sanvicente-anserma/catalogos-clinicos';

async function main() {
  const pool = await new sql.ConnectionPool({
    server: 'localhost',
    port: Number(process.env.HIS_MOCK_PORT ?? 1433),
    user: 'agenia_sync',
    password: process.env.AGENIA_SYNC_PASSWORD,
    database: 'PRUEBAS',
    options: { trustServerCertificate: true, encrypt: false },
  }).connect();
  let fallas = 0;
  try {
    for (const c of CATALOGOS_CLINICOS) {
      const debeFallar = c === 'MEDICAMENTO' && process.env.SIN_PERMISO_MEDICAMENTOS === '1';
      const r = await leerCatalogoClinico(pool, c).then(
        (x) => ({ bien: x.length > 0, texto: `${x.length} renglones, p. ej. ${x[0]?.codigo} ${x[0]?.nombre}` }),
        (e: Error) => ({ bien: false, texto: e.message }),
      );
      const ok = r.bien !== debeFallar;
      if (!ok) fallas++;
      console.log(`${ok ? '✓' : '✗'} ${c}: ${r.texto}`);
    }
  } finally {
    await pool.close();
  }
  console.log(fallas === 0 ? '\nTodo bien.' : `\n${fallas} revisión(es) fallaron.`);
  process.exitCode = fallas === 0 ? 0 : 1;
}

main().catch((err) => {
  console.error('[probar-catalogos] error:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
