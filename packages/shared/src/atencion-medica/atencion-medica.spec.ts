import { readFileSync } from 'fs';
import { join } from 'path';
import {
  PLANTILLAS_CNT,
  contenidoNuevo,
  campoAplica,
  cantidadCalculada,
  edadEnAnios,
  esAutomatico,
  leerMedicosEnEnsayo,
  listaRips,
  plantillaAtencion,
  revisarAtencion,
  validarCatalogoClinico,
  validarContenidoAtencion,
  valoresCompletos,
} from './index';
import type { ContenidoAtencion, PlantillaAtencion } from './index';

const HOY = '2026-12-22';
const DRIVER = join(__dirname, '../../../../docs/drivers/cnt-sanvicente-anserma');
const tsv = (archivo: string) => {
  const [cab, ...filas] = readFileSync(join(DRIVER, archivo), 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.split('\t'));
  return filas.map((f) => Object.fromEntries(cab.map((c, i) => [c, f[i] ?? ''])));
};
const p870 = plantillaAtencion(870)!;
const p844 = plantillaAtencion(844)!;

/** Una atención sin nada pendiente: todo lo obligatorio, con valores posibles. */
function completa(p: PlantillaAtencion, sexo: 'M' | 'F' = 'M'): ContenidoAtencion {
  const c = contenidoNuevo({ sexo, fechaNacimiento: '1966-05-10' });
  const medidas: Record<number, string> = { 68: '72', 1766: '1.70', 70: '36.5', 72: '16', 75: '80', 802: '1' };
  for (const x of p.campos) {
    if (esAutomatico(p, x) || !(x.obligatorio || x.tipo === 99)) continue;
    const textos = x.concepto === 74 ? '120/80' : 'NORMAL'.slice(0, x.largo ?? 99);
    c.valores[x.indice] =
      x.tipo === 0 ? (medidas[x.concepto] ?? '90')
      : x.tipo === 2 ? '2010-01-01'
      : x.tipo === 9 ? x.opciones![0]
      : x.tipo === 99 ? listaRips(x)[0].codigo
      : textos;
  }
  c.diagnosticos = [{ codigo: 'I10X', nombre: 'HIPERTENSION ESENCIAL (PRIMARIA)' }];
  return c;
}
const donde = (p: PlantillaAtencion, c: ContenidoAtencion) => revisarAtencion(p, c, HOY).errores.map((e) => e.donde);

describe('Las plantillas son el 100 % de lo que tiene CNT', () => {
  const campos = tsv('plantillas-campos-real.tsv');
  const reglas = new Map(tsv('plantillas-reglas-real.tsv').map((r) => [`${r.plantilla}/${r.concepto}`, r]));

  it.each([[870, 100], [844, 175]])('la %i tiene los %i campos, con su regla y sus opciones', (codigo, cuantos) => {
    const reales = campos.filter((c) => c.plantilla === String(codigo));
    const p = plantillaAtencion(codigo)!;
    expect(reales).toHaveLength(cuantos);
    expect(p.campos).toHaveLength(cuantos);
    for (const r of reales) {
      const c = p.campos.find((x) => String(x.indice) === r.indice)!;
      const regla = reglas.get(`${codigo}/${r.concepto}`);
      expect([String(c.concepto), String(c.tipo), c.grupo, c.campo]).toEqual([r.concepto, r.tipo, r.grupo, r.campo]);
      expect(!!c.obligatorio).toBe(regla?.obligatorio === '1');
      expect(c.sexo ?? '').toBe({ '1': 'M', '2': 'F' }[regla?.sexo ?? ''] ?? '');
      expect((c.opciones ?? []).join('|')).toBe(regla?.opciones ?? '');
      expect(String(c.largo ?? '')).toBe(regla?.largo ?? '');
    }
  });

  it('todo campo se puede llenar: ninguna lista queda sin opciones', () => {
    for (const p of PLANTILLAS_CNT)
      for (const c of p.campos) {
        if (c.tipo === 9) expect(c.opciones?.length).toBeGreaterThan(1);
        if (c.tipo === 99) expect(listaRips(c).length).toBeGreaterThan(1);
        expect([0, 1, 2, 3, 4, 5, 6, 9, 98, 99]).toContain(c.tipo);
      }
  });
});

describe('Qué aplica y qué se calcula solo', () => {
  it('años cumplidos, con el cumpleaños de mañana y de hoy', () => {
    expect(edadEnAnios('2000-12-23', HOY)).toBe(25);
    expect(edadEnAnios('2000-12-22', HOY)).toBe(26);
    expect(edadEnAnios('2027-01-01', HOY)).toBeNull();
    expect(edadEnAnios('2026-02-30', HOY)).toBeNull();
  });

  it('lo de mujeres no le sale a un hombre, ni «Regular» suelto', () => {
    const nombres = (sexo: 'M' | 'F') => {
      const c = contenidoNuevo({ sexo, fechaNacimiento: '1990-01-01' });
      return p870.campos.filter((x) => x.seccion === 6 && campoAplica(p870, x, c, HOY)).map((x) => x.campo);
    };
    expect(nombres('M')).toEqual([]);
    expect(nombres('F')).toContain('FUM');
    expect(nombres('F')).toContain('Regular');
  });

  it('la FUM no se le pide a una mujer de 60', () => {
    const c = completa(p870, 'F');
    delete c.valores[33];
    expect(donde(p870, c)).not.toContain('campo-33');
    c.paciente.fechaNacimiento = '1996-05-10';
    expect(donde(p870, c)).toContain('campo-33');
  });

  it('«Cuál método» solo si planifica, y lo escrito antes no se queda', () => {
    const c = contenidoNuevo({ sexo: 'F', fechaNacimiento: '1990-01-01' });
    c.valores = { 37: '1', 39: 'DIU' };
    expect(valoresCompletos(p870, c, HOY)[39]).toBe('DIU');
    c.valores = { 38: '1', 39: 'DIU' };
    expect(valoresCompletos(p870, c, HOY)[39]).toBeUndefined();
  });

  it('IMC, depuración por sexo, constantes, edad y el peso repetido', () => {
    const h = valoresCompletos(p844, completa(p844, 'M'), HOY);
    expect(h[99]).toBe('24.91');
    expect(h[136]).toBe('80.0');
    expect(h[137]).toBeUndefined();
    expect([h[130], h[131], h[132], h[133], h[134], h[135]]).toEqual(['60', '72', '140', '72', '85', '100']);
    const m = valoresCompletos(p844, completa(p844, 'F'), HOY);
    expect(m[137]).toBe('68.0');
    expect(m[136]).toBeUndefined();
  });

  it('lo calculado no se puede escribir a mano', () => {
    const c = completa(p870);
    c.valores[68] = '99';
    expect(valoresCompletos(p870, c, HOY)[68]).toBe('24.91');
  });
});

describe('Qué impide terminar', () => {
  it.each([[870, 'M'], [870, 'F'], [844, 'M'], [844, 'F']] as const)('la %i completa (%s) no tiene errores', (codigo, sexo) => {
    const p = plantillaAtencion(codigo)!;
    expect(revisarAtencion(p, completa(p, sexo), HOY)).toEqual({ errores: [], avisos: [] });
  });

  it('vacía reclama cada obligatorio que aplica, una sola vez', () => {
    const c = contenidoNuevo({ sexo: 'M', fechaNacimiento: '1966-05-10' });
    const e = donde(p870, c);
    // 26 obligatorios para cualquiera, menos el IMC (sale de peso y talla), más las 5 listas RIPS y el diagnóstico.
    expect(e).toHaveLength(25 + 5 + 1);
    expect(new Set(e).size).toBe(e.length);
  });

  it('un peso en 0 no pasa; «no se tomó» sí, y no se reclama el IMC', () => {
    const c = completa(p870);
    c.valores[66] = '0';
    expect(donde(p870, c)).toEqual(['campo-66']);
    c.noTomados = [66];
    expect(donde(p870, c)).toEqual([]);
    expect(valoresCompletos(p870, c, HOY)[66]).toBeUndefined();
  });

  it('la talla en centímetros no pasa', () => {
    const c = completa(p870);
    c.valores[67] = '170';
    expect(donde(p870, c)).toContain('campo-67');
  });

  it('lo que CNT dañaría en silencio: largo, «NULL» al comienzo y símbolos que no guarda', () => {
    const c = completa(p870);
    c.valores[15] = 'x'.repeat(61);
    expect(donde(p870, c)).toEqual(['campo-15']);
    c.valores[15] = 'DOLOR';
    c.valores[16] = 'Null y sin fiebre';
    expect(donde(p870, c)).toEqual(['campo-16']);
    c.valores[16] = 'Dolor ➡ espalda';
    expect(donde(p870, c)).toEqual(['campo-16']);
    c.valores[16] = 'Dolor «fuerte» — niño, 38 °C…';
    expect(donde(p870, c)).toEqual([]);
  });

  it('fuera del rango del hospital avisa, pero deja terminar', () => {
    const c = completa(p844);
    c.paciente.fechaNacimiento = '2000-01-01';
    const r = revisarAtencion(p844, c, HOY);
    expect(r.errores).toEqual([]);
    expect(r.avisos.map((a) => a.donde)).toEqual(['campo-136']);
  });

  it('sin sexo o sin fecha de nacimiento no se termina', () => {
    const c = completa(p870);
    c.paciente = { sexo: null, fechaNacimiento: null };
    expect(donde(p870, c).filter((d) => d === 'paciente')).toHaveLength(2);
  });

  it('diagnósticos: principal, máximo tres relacionados, sin repetir; a mano avisa', () => {
    const c = completa(p870);
    const dx = (codigo: string | null) => ({ codigo, nombre: `DX ${codigo}` });
    c.diagnosticos = [];
    expect(donde(p870, c)).toEqual(['diagnosticos']);
    c.diagnosticos = ['A', 'B', 'C', 'D', 'E'].map(dx);
    expect(donde(p870, c)).toEqual(['diagnosticos']);
    c.diagnosticos = [dx('A'), dx('A')];
    expect(donde(p870, c)).toEqual(['diagnosticos']);
    c.diagnosticos = [dx(null)];
    expect(revisarAtencion(p870, c, HOY)).toMatchObject({ errores: [], avisos: [{ donde: 'diagnosticos' }] });
  });

  it('una orden a medias no pasa', () => {
    const c = completa(p870);
    c.medicamentos = [
      { codigo: '1', nombre: 'LOSARTAN', indicacion: '', via: '048', cadaCuanto: '12', cadaUnidad: '2', duracionDias: '90', cantidad: '180', farmacia: 'AI', entregas: '3' },
    ];
    c.examenes = [{ codigo: '1', nombre: 'HEMOGRAMA', cantidad: '0', indicacion: '', tipo: 'LABORATORIO' }];
    c.incapacidad = { dias: '2', inicio: '2026-12-22', tipo: '1', origen: '1', prorroga: false, descripcion: '' };
    expect(donde(p870, c)).toEqual(['medicamentos-0', 'examenes-0', 'incapacidad']);
    c.medicamentos[0].indicacion = 'Tomar 1 cada 12 horas';
    c.examenes[0].cantidad = '1';
    c.incapacidad.descripcion = 'Reposo';
    expect(donde(p870, c)).toEqual([]);
  });
});

describe('La cantidad que sale de la indicación', () => {
  const de = (indicacion: string, cadaCuanto = '12', cadaUnidad = '2', duracionDias = '30') =>
    cantidadCalculada({ indicacion, cadaCuanto, cadaUnidad, duracionDias });

  it('dosis por veces al día por días', () => {
    expect(de('Tomar 1 tableta cada 12 horas')).toBe('60');
    expect(de('TOMAR UNA CÁPSULA EN AYUNAS', '1', '3')).toBe('30');
    expect(de('Dos tabletas cada 8 horas', '8', '2', '5')).toBe('30');
    expect(de('media tableta en la noche', '24')).toBe('15');
    // Nunca de menos: 30 días de una semanal son 5, no 4.
    expect(de('1 tableta cada semana', '1', '4')).toBe('5');
  });

  it('sin una dosis en tabletas, o con una que cambia, la pone el médico', () => {
    for (const x of ['5 ml cada 8 horas', '1 cada 12 horas', '', '1 tableta en la mañana y 2 en la noche', '1 o 2 tabletas si hay dolor', '1/2 tableta al día', '1 tableta y media'])
      expect(de(x)).toBeNull();
    expect(de('1 tableta', '', '2')).toBeNull();
    expect(de('1 tableta', '1', '7')).toBeNull();
    expect(de('1 tableta', '12', '2', '')).toBeNull();
  });
});

describe('La forma de lo que llega', () => {
  it('acepta un borrador vacío y rechaza lo que no es', () => {
    const c = contenidoNuevo({ sexo: null, fechaNacimiento: null });
    expect(validarContenidoAtencion(p870, c)).toBeNull();
    expect(validarContenidoAtencion(p870, completa(p870))).toBeNull();
    for (const roto of [
      null,
      { ...c, valores: { 999: 'x' } },
      { ...c, valores: { 1: 5 } },
      { ...c, noTomados: [999] },
      { ...c, medicamentos: [{ nombre: 'x' }] },
      { ...c, diagnosticos: Array(51).fill({ codigo: null, nombre: 'x' }) },
      { ...c, incapacidad: {} },
      { ...c, indicaciones: 'x'.repeat(400_001) },
    ])
      expect(validarContenidoAtencion(p870, roto)).not.toBeNull();
  });

  it('el permiso por médico nace vacío', () => {
    for (const x of [null, undefined, [], 'a', { medicosEnsayo: 'a' }]) expect(leerMedicosEnEnsayo(x)).toEqual([]);
    expect(leerMedicosEnEnsayo({ medicosEnsayo: ['a', 3] })).toEqual(['a']);
  });

  it('un catálogo mal formado se rechaza', () => {
    const bueno = { catalogo: 'DIAGNOSTICO', corridaIso: '2026-12-22T10:00:00.000Z', renglones: [{ codigo: 'I10X', nombre: 'HTA' }], completo: true };
    expect(validarCatalogoClinico(bueno)).toBeNull();
    for (const x of [null, { ...bueno, catalogo: 'OTRO' }, { ...bueno, corridaIso: 'x' }, { ...bueno, renglones: [{ codigo: '', nombre: 'x' }] }])
      expect(validarCatalogoClinico(x)).not.toBeNull();
  });
});
