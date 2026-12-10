import { epsQueEmpiezanPor, sinRegimenAlFinal } from './eps-en-el-menu';

describe('sinRegimenAlFinal', () => {
  it.each([
    ['B subsidiado', 'b'],
    ['B. Subsidiado', 'b'],
    ['la B, régimen subsidiado', 'la b'],
    ['A contributivo', 'a'],
    ['Opción A del contributivo', 'opcion a'],
    ['b subcidiada', 'b'],
    ['Sura subsidiado', 'sura'],
  ])('«%s» → «%s»', (texto, resto) => {
    expect(sinRegimenAlFinal(texto)).toBe(resto);
  });

  it.each(['subsidiado', 'B', 'Sura', 'subsidiado B', '', null, undefined])(
    '«%s» → null',
    (texto) => {
      expect(sinRegimenAlFinal(texto)).toBeNull();
    },
  );
});

describe('epsQueEmpiezanPor', () => {
  const MENU = [
    { letra: 'A', nombre: 'Salud Total' },
    { letra: 'B', nombre: 'Sura' },
    { letra: 'C', nombre: 'Particular' },
  ];

  it('«S» con Salud Total y Sura en el menú: las dos', () => {
    expect(epsQueEmpiezanPor('S', MENU)).toEqual([MENU[0], MENU[1]]);
    expect(epsQueEmpiezanPor(' s. ', MENU)).toEqual([MENU[0], MENU[1]]);
  });

  it('«P»: Particular', () => {
    expect(epsQueEmpiezanPor('P', MENU)).toEqual([MENU[2]]);
  });

  it('una letra del menú no es una inicial', () => {
    expect(epsQueEmpiezanPor('A', MENU)).toEqual([]);
    expect(epsQueEmpiezanPor('c', MENU)).toEqual([]);
  });

  it('ninguna empieza así, o no es una sola letra: vacío', () => {
    expect(epsQueEmpiezanPor('N', MENU)).toEqual([]);
    expect(epsQueEmpiezanPor('Su', MENU)).toEqual([]);
    expect(epsQueEmpiezanPor('Sura', MENU)).toEqual([]);
    expect(epsQueEmpiezanPor('', MENU)).toEqual([]);
    expect(epsQueEmpiezanPor(null, MENU)).toEqual([]);
  });
});
