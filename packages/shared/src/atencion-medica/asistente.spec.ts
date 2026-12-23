import {
  aplicarPropuesta,
  asistenteIaEncendido,
  atencionEnTexto,
  camposParaIa,
  leerAnalisis,
  leerPropuesta,
  mismoDiagnostico,
  nombreDeLoLlenado,
  quitarIdentificacion,
  resolverDiferencia,
} from './asistente';
import { contenidoNuevo, plantillaAtencion, revisarAtencion, validarContenidoAtencion } from './motor';
import type { ContenidoAtencion } from './tipos';

/** El asistente de IA de la atención: la IA propone, la plantilla filtra y el médico decide. */
const HOY = '2026-12-23';
const p870 = plantillaAtencion(870)!;
const nuevo = (sexo: 'F' | 'M' = 'F'): ContenidoAtencion => contenidoNuevo({ sexo, fechaNacimiento: '1980-01-01' });

describe('lo que se le ofrece a la IA', () => {
  it('solo campos que se pueden dictar a este paciente', () => {
    const f = camposParaIa(p870, nuevo('F'), HOY).split('\n');
    const m = camposParaIa(p870, nuevo('M'), HOY).split('\n');
    const indices = (r: string[]) => r.map((x) => Number(x.split(' ')[0]));
    expect(indices(f)).toEqual(expect.arrayContaining([15, 16, 33, 39, 62, 83]));
    expect(indices(m)).not.toContain(33); // FUM
    // Ni lo que copia el hospital ni lo que se calcula solo (IMC).
    for (const i of [1, 68, 79]) expect(indices(f)).not.toContain(i);
  });

  it('la consulta en texto lleva edad y sexo, nunca un campo de identificación', () => {
    const c = { ...nuevo(), valores: { 15: 'CEFALEA', 62: '150/95' } };
    const t = atencionEnTexto(p870, c, HOY);
    expect(t).toContain('46 años');
    expect(t).toContain('CEFALEA');
    expect(t).toContain('150/95');
  });

  it('quita el nombre, el documento y el teléfono del paciente', () => {
    const t = quitarIdentificacion('La señora María Pérez, cédula 1.053.812.345, cel 3105551234, refiere dolor de 3 días.', {
      nombre: 'MARIA PEREZ GOMEZ',
      documento: '1053812345',
      telefono: '573105551234',
    });
    expect(t).toBe('La señora [paciente], cédula [dato], cel [dato], refiere dolor de 3 días.');
  });
});

describe('lo que se le acepta', () => {
  it('filtra por la plantilla: campos ajenos, automáticos, opciones y fechas imposibles', () => {
    const r = leerPropuesta(
      p870,
      nuevo(),
      {
        valores: { 15: 'CEFALEA', 1: 'OTRO NOMBRE', 68: '99', 999: 'x', 33: '2027-01-01', 83: 'no existe', 94: 'sí', 66: '70,5', 67: '165', 63: 'ochenta', 64: 0 },
        medicamentos: [{ nombre: 'Losartán', via: 'inventada', cadaCuanto: '12', cadaUnidad: 'horas', codigo: 'XYZ' }, { indicacion: 'sin nombre' }, 7],
      },
      HOY,
    );
    expect(r.valores).toEqual({ 15: 'CEFALEA', 94: 'SI', 66: '70.5', 67: '1.65' });
    expect(r.medicamentos).toHaveLength(1);
    // Un código de medicamento dicho por la IA nunca se acepta: lo pone el catálogo.
    expect(r.medicamentos[0]).toMatchObject({ codigo: null, via: '', cadaCuanto: '12', cadaUnidad: '2' });
  });

  it('la cantidad la calcula AgenIA con lo dictado, y la dicha por el médico manda', () => {
    const m = { nombre: 'Losartán', indicacion: 'Tomar 1 tableta cada 12 horas', cadaCuanto: '12', cadaUnidad: '2', duracionDias: '30' };
    const cantidades = (x: object[]) => leerPropuesta(p870, nuevo(), { medicamentos: x }, HOY).medicamentos.map((r) => r.cantidad);
    expect(cantidades([m, { ...m, cantidad: '90' }, { ...m, indicacion: '10 ml cada 12 horas' }])).toEqual(['60', '90', '']);
  });

  it('dos opciones del mismo grupo: no se sabe cuál, no entra ninguna', () => {
    expect(leerPropuesta(p870, nuevo(), { valores: { 43: '1', 44: '1' } }, HOY).valores).toEqual({});
    expect(leerPropuesta(p870, nuevo(), { valores: { 44: '1' } }, HOY).valores).toEqual({ 44: '1' });
  });

  it('el método solo entra si planifica', () => {
    expect(leerPropuesta(p870, nuevo(), { valores: { 39: 'DIU' } }, HOY).valores).toEqual({});
    expect(leerPropuesta(p870, nuevo(), { valores: { 37: '1', 39: 'diu' } }, HOY).valores).toEqual({ 37: '1', 39: 'DIU' });
  });

  it('una respuesta que no es lo pedido no rompe ni llena nada', () => {
    for (const x of [null, 'hola', [], { valores: 'x', medicamentos: {} }]) {
      const r = aplicarPropuesta(p870, nuevo(), leerPropuesta(p870, nuevo(), x, HOY));
      expect(r.llenados).toEqual([]);
      expect(r.contenido.porRevisar).toBeUndefined();
    }
  });
});

describe('cómo entra al formulario', () => {
  const escrito = { ...nuevo(), valores: { 15: 'DOLOR', 43: '1' }, noTomados: [67], indicaciones: 'REPOSO' };
  const propuesta = leerPropuesta(
    p870,
    escrito,
    { valores: { 15: 'CEFALEA', 16: 'DOS DIAS', 44: '1', 67: '1.60' }, diagnosticos: [{ nombre: 'Migraña' }], indicaciones: 'LIQUIDOS' },
    HOY,
  );

  it('llena lo vacío, no pisa lo escrito y deja todo marcado', () => {
    const r = aplicarPropuesta(p870, escrito, propuesta);
    expect(r.contenido.valores).toEqual({ 15: 'DOLOR', 16: 'DOS DIAS', 43: '1' });
    expect(r.contenido.noTomados).toEqual([67]);
    expect(r.contenido.indicaciones).toBe('REPOSO');
    expect(r.contenido.porRevisar).toEqual(['campo-16', 'diagnosticos']);
    expect(r.diferencias.map((d) => d.donde)).toEqual(['campo-15', 'campo-44', 'campo-67', 'indicaciones']);
    expect(validarContenidoAtencion(p870, r.contenido)).toBeNull();
  });

  it('el médico resuelve cada diferencia', () => {
    const { diferencias } = aplicarPropuesta(p870, escrito, propuesta);
    const de = (donde: string) => diferencias.find((d) => d.donde === donde)!;
    expect(resolverDiferencia(p870, escrito, de('campo-15'), 'agregar').valores[15]).toBe('DOLOR\nCEFALEA');
    expect(resolverDiferencia(p870, escrito, de('campo-44'), 'reemplazar').valores).toEqual({ 15: 'DOLOR', 44: '1' });
    const talla = resolverDiferencia(p870, escrito, de('campo-67'), 'reemplazar');
    expect([talla.valores[67], talla.noTomados]).toEqual(['1.60', []]);
  });

  it('dictar dos veces lo mismo no repite diagnósticos ni medicamentos', () => {
    const p = leerPropuesta(p870, nuevo(), { diagnosticos: [{ nombre: 'Migraña' }], medicamentos: [{ nombre: 'Acetaminofén' }] }, HOY);
    const una = aplicarPropuesta(p870, nuevo(), p).contenido;
    const dos = aplicarPropuesta(p870, una, p);
    expect(dos.llenados).toEqual([]);
    expect(dos.contenido.diagnosticos).toHaveLength(1);
  });

  it('un nombre que se repite en la plantilla sale con su sección', () => {
    const p844 = plantillaAtencion(844)!;
    expect(['campo-89', 'campo-119', 'campo-140', 'campo-104'].map((d) => nombreDeLoLlenado(p844, d))).toEqual([
      'Neurológico › Otros hallazgos',
      'EKG › Otros hallazgos',
      'Paraclínicos que entrega › Otros',
      'Cabeza',
    ]);
  });

  it('no se puede terminar sin revisar lo que llenó la IA', () => {
    const donde = (c: ContenidoAtencion) => revisarAtencion(p870, c, HOY).errores.map((e) => e.donde);
    expect(donde({ ...nuevo(), porRevisar: ['campo-16'] })).toContain('ia-por-revisar');
    expect(donde({ ...nuevo(), porRevisar: [] })).not.toContain('ia-por-revisar');
  });
});

describe('el análisis', () => {
  it('lee lo que sirve; sin probabilidad clara no pone una alta', () => {
    const a = leerAnalisis({ respuesta: 'Ok', posibles: [{ nombre: 'Migraña', probabilidad: 'segurísimo' }, {}], alarmas: ['Fiebre', 3, null] })!;
    expect(a.posibles).toEqual([expect.objectContaining({ nombre: 'Migraña', probabilidad: 'BAJA', codigo: null })]);
    expect(a.alarmas).toEqual(['Fiebre', '3']);
    expect(leerAnalisis('texto')).toBeNull();
    expect(leerAnalisis({})).toBeNull();
  });

  it('un código de otra enfermedad se nota', () => {
    expect(mismoDiagnostico('Hipertensión arterial', 'HIPERTENSION ESENCIAL (PRIMARIA)')).toBe(true);
    expect(mismoDiagnostico('Migraña', 'DIABETES MELLITUS NO INSULINODEPENDIENTE')).toBe(false);
    expect(mismoDiagnostico('Enfermedad renal crónica', 'ENFERMEDAD PULMONAR CRONICA')).toBe(false);
  });
});

it('el asistente nace apagado', () => {
  expect(asistenteIaEncendido(null)).toBe(false);
  expect(asistenteIaEncendido({ medicosEnsayo: ['a'] })).toBe(false);
  expect(asistenteIaEncendido({ asistenteIa: 'true' })).toBe(false);
  expect(asistenteIaEncendido({ asistenteIa: true })).toBe(true);
});
