/**
 * Prueba el lector de la historia clínica completa (historia-clinica.ts del
 * driver) contra el mock local, conectado COMO agenia_sync: si lee una columna
 * que TI no ha concedido, aquí falla igual que fallaría en el hospital.
 *
 * Uso, después de setup.ts:
 *   AGENIA_SYNC_PASSWORD='...' \
 *     pnpm --filter @agenia/database exec tsx ../../apps/mirror-agent/local-his-mock/probar-historia.ts
 */
import * as sql from 'mssql';
import { validarHistoriaClinica } from '@agenia/shared';
import { leerHistoriaDelPaciente } from '../src/drivers/cnt-sanvicente-anserma/historia-clinica';

const PORT = Number(process.env.HIS_MOCK_PORT ?? 1433);
const PASSWORD = process.env.AGENIA_SYNC_PASSWORD;
const TZ = 'America/Bogota';

let fallas = 0;
function revisa(condicion: boolean, que: string) {
  console.log(`${condicion ? '✓' : '✗'} ${que}`);
  if (!condicion) fallas++;
}

async function main() {
  if (!PASSWORD) throw new Error('Falta AGENIA_SYNC_PASSWORD (la misma de setup.ts).');
  const pool = await new sql.ConnectionPool({
    server: 'localhost',
    port: PORT,
    user: 'agenia_sync',
    password: PASSWORD,
    database: 'PRUEBAS',
    options: { trustServerCertificate: true, encrypt: false },
  }).connect();
  try {
    const leer = (documento: string, desde: string | null = null, limite = 200) =>
      leerHistoriaDelPaciente(pool, TZ, { documento, desde, limite });

    const adulto = await leer('900000001');
    revisa(adulto.length === 4, `el adulto trae sus cuatro historias: E1, urgencias, evolución y la recién guardada (${adulto.length})`);
    const invalidas = adulto.map(validarHistoriaClinica).filter(Boolean);
    revisa(invalidas.length === 0, `pasan la validación de la API ${invalidas.join('; ')}`);
    revisa(adulto.every((h) => h.resumen.paciente.documento.trim() === '900000001'), 'todas son del paciente que se pidió');

    const [e1, urgencias, evolucion] = adulto;
    revisa(
      e1.campos.map((c) => c.campo).join('|') === 'MC:|Enfermedad actual|Peso|Anotaciones|Acerca de:',
      `E1: TODOS los campos de la plantilla, en orden (${e1.campos.map((c) => c.campo).join(', ')})`,
    );
    revisa(e1.campos.find((c) => c.campo === 'Peso')?.valor === '72.5', 'E1: el número exacto');
    revisa(e1.casosClinicos[0]?.texto.startsWith('Caso clínico') === true, 'E1: el caso clínico de la remisión');
    revisa(!JSON.stringify(e1).includes('NO DEBE SALIR'), 'E1: el medicamento anulado no sale');
    revisa(e1.resumen.ordenes.length === 3 && e1.resumen.diagnosticos.length === 2, 'E1: órdenes y diagnósticos');
    revisa(urgencias.conIngreso && !e1.conIngreso, 'la de urgencias queda marcada con ingreso');
    revisa(evolucion.tipo === 'EVO', 'la evolución conserva su tipo');

    revisa((await leer('00900000001')).length === 4, 'con ceros a la izquierda en AgenIA encuentra las mismas');
    revisa((await leer('900000001', e1.resumen.historia.numero)).length === 3, 'desde una historia, solo las siguientes');
    const una = await leer('900000001', null, 1);
    revisa(una.length === 1 && una[0].resumen.historia.numero === adulto[3].resumen.historia.numero, 'con tope, la más reciente');
    revisa((await leer('999')).length === 0, 'un documento que no está: nada');
    const cronico = await leer('900000003');
    revisa(
      /^\d{4}-\d{2}-\d{2}$/.test(cronico[0]?.campos.find((c) => c.clase === 'FECHA')?.valor ?? ''),
      'la fecha del próximo control',
    );
  } finally {
    await pool.close();
  }
  console.log(fallas === 0 ? '\nTodo bien.' : `\n${fallas} revisión(es) fallaron.`);
  process.exitCode = fallas === 0 ? 0 : 1;
}

main().catch((err) => {
  console.error('[probar-historia] error:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
