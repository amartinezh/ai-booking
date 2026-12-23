import { CATALOGOS_CLINICOS, LIMITES_CATALOGO } from '@agenia/shared';
import { esFormulable, leerCatalogoClinico } from './catalogos-clinicos';

function conFilas(recordset: unknown[]) {
  const consultas: string[] = [];
  const req: any = {
    input: () => req,
    async query(texto: string) {
      consultas.push(texto);
      return { recordset };
    },
  };
  return { pool: { request: () => req } as never, consultas };
}

describe('leerCatalogoClinico', () => {
  it('solo lee, con tope, y nunca SELECT *', async () => {
    const { pool, consultas } = conFilas([]);
    for (const c of CATALOGOS_CLINICOS) await leerCatalogoClinico(pool, c);
    expect(consultas).toHaveLength(4);
    for (const q of consultas) {
      expect(q).toMatch(/^SELECT TOP \(@tope\) CD_CODI/);
      expect(q).toMatch(/WITH \(NOLOCK\)/);
      expect(q).not.toMatch(/\*|\b(INSERT|UPDATE|DELETE|MERGE|EXEC)\b/i);
    }
  });

  it('el medicamento dice su concentración y su forma, sin repetirlas', async () => {
    const { pool } = conFilas([
      {
        codigo: 'A1 ',
        nombre: 'LOSARTAN 50 MG  TABLETA',
        concentracion: '50 mg',
        forma: 'Tableta',
      },
      {
        codigo: 'A2',
        nombre: 'LOSARTAN',
        concentracion: '100 MG',
        forma: 'TABLETA',
      },
      { codigo: 'A3', nombre: null, concentracion: '5 MG', forma: null },
      { codigo: ' ', nombre: 'SIN CODIGO', concentracion: null, forma: null },
    ]);
    expect(await leerCatalogoClinico(pool, 'MEDICAMENTO')).toEqual([
      { codigo: 'A1', nombre: 'LOSARTAN 50 MG TABLETA' },
      { codigo: 'A2', nombre: 'LOSARTAN · 100 MG · TABLETA' },
    ]);
  });

  it('de medicamentos no sube el almacén ni lo que no tiene nombre', async () => {
    const filas = [
      { codigo: 'N02BA001011', nombre: 'ACETAMINOFEN TABLETA 500 MG' },
      { codigo: ' 115010062', nombre: 'LICUADORA' },
      { codigo: '103010030', nombre: '0', concentracion: '500 MG/ML' },
      { codigo: 'N01AK001701', nombre: '.', forma: 'Solución inyectable' },
    ];
    expect(
      await leerCatalogoClinico(conFilas(filas).pool, 'MEDICAMENTO'),
    ).toEqual([
      { codigo: 'N02BA001011', nombre: 'ACETAMINOFEN TABLETA 500 MG' },
    ]);
    // Los demás catálogos no se filtran.
    expect(
      await leerCatalogoClinico(conFilas(filas).pool, 'SERVICIO'),
    ).toHaveLength(4);
  });

  it.each([
    'M0001881', // LOSARTAN 50 MG
    '041002', // ATORVASTATINA 40 MG
    '19959761', // ESOMEPRAZOL 20 MG
    '103010043', // OXITOCINA: grupo de farmacia
    '103020802', // CARBON ACTIVADO: excepción
    '115030043', // LANCETAS: los médicos las formulan
    '9916', // AGUJA PEN INSULINA
    'CODIGO-NUEVO', // lo desconocido se muestra
  ])('%s se puede formular', (codigo) => {
    expect(esFormulable(codigo)).toBe(true);
  });

  it.each([
    '101020005', // aceite de motor
    '103020425', // aguja de sutura
    '1030301165', // reactivo de laboratorio
    '111030027', // MONDONGO
    '11501011287', // KLERAT
  ])('%s es del almacén', (codigo) => {
    expect(esFormulable(codigo)).toBe(false);
  });

  it('una lectura enorme falla en vez de subirse a medias', async () => {
    const { pool } = conFilas(
      Array.from({ length: LIMITES_CATALOGO.maximo + 1 }, (_, i) => ({
        codigo: String(i),
        nombre: 'X',
      })),
    );
    await expect(leerCatalogoClinico(pool, 'SERVICIO')).rejects.toThrow(
      /no parece el catálogo/,
    );
  });
});
