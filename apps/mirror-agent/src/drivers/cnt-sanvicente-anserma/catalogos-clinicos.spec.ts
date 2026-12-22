import { CATALOGOS_CLINICOS, LIMITES_CATALOGO } from '@agenia/shared';
import { leerCatalogoClinico } from './catalogos-clinicos';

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
