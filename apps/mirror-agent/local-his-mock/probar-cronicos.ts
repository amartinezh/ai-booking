/**
 * Prueba el lector del seguimiento de crónicos contra el mock local, conectado
 * COMO agenia_sync (docs/PLAN_CRONICOS.md).
 *
 * Uso, después de setup.ts (con SIN_PERMISO_LABORATORIO=1 en los dos, comprueba
 * que sin el permiso solo faltan los exámenes hechos):
 *   AGENIA_SYNC_PASSWORD='...' \
 *     pnpm --filter @agenia/database exec tsx ../../apps/mirror-agent/local-his-mock/probar-cronicos.ts
 */
import * as assert from 'assert';
import * as sql from 'mssql';
import { leerCronicos } from '../src/drivers/cnt-sanvicente-anserma/cronicos';

const conPermiso = process.env.SIN_PERMISO_LABORATORIO !== '1';
const haceDias = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

async function main() {
  const pool = await new sql.ConnectionPool({
    server: 'localhost',
    port: Number(process.env.HIS_MOCK_PORT ?? 1433),
    user: 'agenia_sync',
    password: process.env.AGENIA_SYNC_PASSWORD,
    database: 'PRUEBAS',
    options: { trustServerCertificate: true, encrypt: false },
  }).connect();
  try {
    const r = await leerCronicos(pool, { documentos: ['0900000003', '900000001', 'NO-EXISTE'], desde: haceDias(730) });
    console.log(JSON.stringify(r, null, 2));
    const [cronico, consulta, nadie] = r.pacientes;
    assert.strictEqual(r.laboratorioLeido, conPermiso);
    // Con el cero a la izquierda se encuentra igual, y se responde con el documento pedido.
    assert.strictEqual(cronico.documento, '0900000003');
    assert.ok(cronico.ultimoControl, 'E3 es un control de crónicos');
    assert.ok(cronico.examenes.CREATININA?.ordenado, 'la creatinina está ordenada');
    assert.strictEqual(cronico.examenes.CREATININA?.realizado, null, 'sin validar no cuenta como hecha');
    if (conPermiso) {
      assert.ok(cronico.examenes.CREATININA!.recibido! >= haceDias(21), 'sale como recibida');
      assert.strictEqual(cronico.examenes.HDL!.recibido, null, 'el HDL está validado');
      assert.ok(cronico.examenes.HDL!.realizado! >= haceDias(21), 'gana el HDL más reciente');
    } else assert.strictEqual(cronico.examenes.HDL, undefined);
    assert.strictEqual(consulta.ultimoControl, null, 'una consulta externa no es un control de crónicos');
    assert.deepStrictEqual(nadie, { documento: 'NO-EXISTE', ultimoControl: null, examenes: {} });
  } finally {
    await pool.close();
  }
  console.log('\nTodo bien.');
}

main().catch((err) => {
  console.error('[probar-cronicos] error:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
