import {
  conCeroEnVezDeO,
  documentosEnTexto,
  variosDocumentos,
} from './documento-en-texto';

describe('documento en el texto (2026-12-09)', () => {
  it.each([
    ['1O54918061', '1054918061'], // caso real: estaba en el padrón de Sura
    ['10OO5', '10005'],
    ['CC 1o88123456', 'CC 1088123456'],
    // Una O que no está entre dígitos no se toca.
    ['No 1054', 'No 1054'],
    ['1088 o 1089', '1088 o 1089'],
  ])('«%s» → «%s»', (texto, esperado) => {
    expect(conCeroEnVezDeO(texto)).toBe(esperado);
  });

  it.each([
    ['24 398 316  y 1085723323', ['24398316', '1085723323']], // caso real
    ['1088123456 1089765432', ['1088123456', '1089765432']],
    ['CC 1088123456\nTI 1089765432', ['1088123456', '1089765432']],
    ['1.113. 592 .640', ['1113592640']], // un solo número con espacios
    ['24 390 276', ['24390276']],
    ['Cc 1054916674  victor alfonso', ['1054916674']],
    ['1O54918061', ['1054918061']],
    ['123', []],
  ])('«%s» trae %j', (texto, esperado) => {
    expect(documentosEnTexto(texto)).toEqual(esperado);
  });

  it('dos documentos (distintos) en el mensaje', () => {
    expect(variosDocumentos('24 398 316  y 1085723323')).toEqual([
      '24398316',
      '1085723323',
    ]);
    expect(variosDocumentos('1088123456')).toBeNull();
    expect(variosDocumentos('1088123456 o sea 1088123456')).toBeNull();
    expect(variosDocumentos('')).toBeNull();
  });
});
