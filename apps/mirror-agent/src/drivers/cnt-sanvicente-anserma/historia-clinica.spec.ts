import { leerHistoriaDelPaciente } from './historia-clinica';
import { CntSanVicenteAnsermaDriver } from './index';
import { isPatientHistoryCapable } from '../../core/driver.interface';

// Historia clínica completa (docs/PLAN_ATENCION_MEDICA.md, Fase 1). Corre contra
// la base PRODUCTIVA: se fija lo que sale hacia allá (solo SELECT, con parámetros
// y NOLOCK) y cómo se arma lo que vuelve. El SQL real, con los permisos por
// columna, lo prueba local-his-mock/probar-historia.ts.

function conPool(respuestas: Record<string, unknown[]>) {
  const consultas: {
    etiqueta: string;
    texto: string;
    params: Record<string, unknown>;
  }[] = [];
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
          return { recordset: respuestas[etiqueta] ?? [] };
        },
      };
      return req;
    },
  };
  return { pool, consultas };
}

const TZ = 'America/Bogota';

describe('leerHistoriaDelPaciente', () => {
  it('el driver de Anserma tiene la capacidad', () => {
    expect(isPatientHistoryCapable(new CntSanVicenteAnsermaDriver())).toBe(
      true,
    );
  });

  it('busca el documento con y sin ceros, con parámetros, solo SELECT y NOLOCK', async () => {
    const { pool, consultas } = conPool({});
    await expect(
      leerHistoriaDelPaciente(pool, TZ, {
        documento: "00123'; DROP TABLE X--",
        desde: '50',
        limite: 200,
      }),
    ).resolves.toEqual([]);
    expect(consultas).toHaveLength(1);
    expect(consultas[0].params).toEqual({
      d0: "00123'; DROP TABLE X--",
      d1: "123'; DROP TABLE X--",
      desde: 50,
      limite: 200,
    });
    expect(consultas[0].texto).not.toMatch(
      /DROP|\b(INSERT|UPDATE|DELETE|MERGE|EXEC)\b/i,
    );
    expect(consultas[0].texto).toContain('WITH (NOLOCK)');
  });

  it('sin documento o sin cupo no consulta', async () => {
    const { pool, consultas } = conPool({});
    await leerHistoriaDelPaciente(pool, TZ, {
      documento: '  ',
      desde: null,
      limite: 200,
    });
    await leerHistoriaDelPaciente(pool, TZ, {
      documento: '1',
      desde: null,
      limite: 0,
    });
    expect(consultas).toHaveLength(0);
  });

  it('todas las consultas del detalle son solo lectura y ninguna lee el texto de dosis del HIS', async () => {
    const { pool, consultas } = conPool({
      'historia:lista': [{ n: 7, tipo: 'CON', padre: null, reg: 0 }],
    });
    await leerHistoriaDelPaciente(pool, TZ, {
      documento: '1',
      desde: null,
      limite: 5,
    });
    expect(consultas.map((c) => c.etiqueta)).toEqual(
      expect.arrayContaining(['historia:campos', 'historia:casos']),
    );
    for (const c of consultas) {
      expect(c.texto).not.toMatch(
        /\b(INSERT|UPDATE|DELETE|MERGE|EXEC)\b|DE_DOSIS_HMED/i,
      );
    }
  });
});
