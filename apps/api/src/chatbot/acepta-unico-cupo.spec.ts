import { aceptaElUnicoCupo } from './acepta-unico-cupo';

describe('aceptaElUnicoCupo — un sí con un solo horario en el menú', () => {
  it.each([
    // 2026-11-25 a 2026-12-02, tal cual.
    'Si',
    'Ok',
    'Sii',
    // Variantes del mismo sí.
    'Sí.',
    'SI',
    'sí señora',
    'Sí, me sirve',
    'Si me sirve gracias',
    'Ok gracias',
    'Listo, muchas gracias',
    'Bueno',
    'Dale',
    'Claro que sí',
    'Perfecto',
    'Está bien',
    'De acuerdo',
    'Ese mismo',
    'Esa me sirve por favor',
    'La tomo',
    'Listo entonces',
    '👍',
    '👍🏽',
    '✅',
  ])('«%s» → sí', (texto) => {
    expect(aceptaElUnicoCupo(texto)).toBe(true);
  });

  it.each([
    // Pide otra cosa: sigue el camino de siempre.
    'Sí, pero en la tarde',
    'Si para mañana',
    'si no hay otro',
    'Sí, el jueves',
    'Si a las 3',
    // Pregunta, no elige.
    '¿Sí?',
    'Sí, ¿y para mañana?',
    // No, o nada que elegir.
    'No',
    'No me sirve',
    'Gracias',
    'Muchas gracias',
    'Q pena',
    'A',
    'B',
    '10',
    '',
    '   ',
    '👍 pero en la tarde',
  ])('«%s» → no', (texto) => {
    expect(aceptaElUnicoCupo(texto)).toBe(false);
  });

  it('null y undefined: no', () => {
    expect(aceptaElUnicoCupo(null)).toBe(false);
    expect(aceptaElUnicoCupo(undefined)).toBe(false);
  });
});
