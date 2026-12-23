import { EXAMEN_POR_CODIGO } from '@agenia/shared';
import { leerCronicos } from './cronicos';
import { CntSanVicenteAnsermaDriver } from './index';
import { isChronicFollowupCapable } from '../../core/driver.interface';

// Seguimiento de crónicos (docs/PLAN_CRONICOS.md). Corre contra la base
// PRODUCTIVA: se fija lo que sale hacia allá y que siempre responda por todos.
// El SQL real, con los permisos por columna, lo prueba
// local-his-mock/probar-cronicos.ts.

function conPool(respuestas: Record<string, unknown[] | Error>) {
  const consultas: { etiqueta: string; texto: string; params: any }[] = [];
  const pool: any = {
    request() {
      const params: Record<string, unknown> = {};
      const req: any = {
        input(nombre: string, _tipo: unknown, valor: unknown) {
          params[nombre] = valor;
          return req;
        },
        async query(texto: string) {
          const etiqueta = /\/\* (\w+:\w+) \*\//.exec(texto)?.[1] ?? '?';
          consultas.push({ etiqueta, texto, params });
          const r = respuestas[etiqueta] ?? [];
          if (r instanceof Error) throw r;
          return { recordset: r };
        },
      };
      return req;
    },
  };
  return { pool, consultas };
}
const DESDE = '2024-12-23';

describe('leerCronicos', () => {
  it('el driver de Anserma tiene la capacidad', () => {
    expect(isChronicFollowupCapable(new CntSanVicenteAnsermaDriver())).toBe(
      true,
    );
  });

  it('solo SELECT con NOLOCK, los documentos como parámetro y con y sin ceros', async () => {
    const { pool, consultas } = conPool({});
    await leerCronicos(pool, { documentos: ["0012'; DROP--"], desde: DESDE });
    expect(consultas.map((c) => c.etiqueta)).toEqual([
      'cronicos:controles',
      'cronicos:ordenados',
      'cronicos:laboratorio',
    ]);
    for (const c of consultas) {
      expect(c.params).toEqual({
        desde: DESDE,
        d0: "0012'; DROP--",
        d1: "12'; DROP--",
      });
      expect(c.texto).not.toMatch(
        /\b(INSERT|UPDATE|DELETE|MERGE|EXEC|DROP)\b/i,
      );
      expect(c.texto).toContain('WITH (NOLOCK)');
    }
  });

  it('junta los códigos de un mismo examen con la fecha más nueva', async () => {
    const { pool } = conPool({
      'cronicos:controles': [
        { doc: '12', fecha: '2026-11-24' },
        { doc: '0012', fecha: '2026-08-01' },
      ],
      'cronicos:ordenados': [
        { doc: '12', codigo: '903815', fecha: '2026-11-24' },
      ],
      'cronicos:laboratorio': [
        { doc: '12', codigo: '903815HD', fecha: '2026-11-28' },
        {
          doc: '12',
          codigo: 'I903815',
          fecha: '2026-03-01',
          recibido: '2026-12-02',
        },
        { doc: '12', codigo: '903816', fecha: null, recibido: '2026-08-10' },
        { doc: '12', codigo: '999999', fecha: '2026-12-01' },
      ],
    });
    await expect(
      leerCronicos(pool, { documentos: ['0012', '34'], desde: DESDE }),
    ).resolves.toEqual({
      laboratorioLeido: true,
      pacientes: [
        {
          documento: '0012',
          ultimoControl: '2026-11-24',
          examenes: {
            HDL: {
              ordenado: '2026-11-24',
              realizado: '2026-11-28',
              recibido: '2026-12-02',
            },
            LDL: { ordenado: null, realizado: null, recibido: '2026-08-10' },
          },
        },
        // Sin nada en el hospital también responde: si no, se preguntaría siempre.
        { documento: '34', ultimoControl: null, examenes: {} },
      ],
    });
  });

  it('sin permiso sobre el laboratorio trae lo demás y lo dice; otra falla se lanza', async () => {
    const sinPermiso = Object.assign(new Error('denied'), { number: 230 });
    const { pool } = conPool({
      'cronicos:controles': [{ doc: '12', fecha: '2026-11-24' }],
      'cronicos:laboratorio': sinPermiso,
    });
    await expect(
      leerCronicos(pool, { documentos: ['12'], desde: DESDE }),
    ).resolves.toMatchObject({
      laboratorioLeido: false,
      pacientes: [{ ultimoControl: '2026-11-24' }],
    });
    const otra = conPool({ 'cronicos:laboratorio': new Error('timeout') });
    await expect(
      leerCronicos(otra.pool, { documentos: ['12'], desde: DESDE }),
    ).rejects.toThrow('timeout');
  });

  it('sin documentos no consulta', async () => {
    const { pool, consultas } = conPool({});
    await leerCronicos(pool, { documentos: [' '], desde: DESDE });
    expect(consultas).toHaveLength(0);
  });

  it('los códigos del programa HTA-DM entran; los de orina y las curvas no', () => {
    for (const c of [
      '903815HD',
      '903816HD',
      '903818HD',
      '903822HD',
      '903841HD',
      '903427HD',
      '903868HD',
      '903026',
    ])
      expect(EXAMEN_POR_CODIGO.has(c)).toBe(true);
    for (const c of [
      'I903824',
      '903840',
      '903842',
      '903844',
      '903823',
      '903803',
    ])
      expect(EXAMEN_POR_CODIGO.has(c)).toBe(false);
  });
});
