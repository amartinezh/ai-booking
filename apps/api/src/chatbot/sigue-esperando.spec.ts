import { pideSeguirEsperando } from './sigue-esperando';

/**
 * ⏳ 2026-12-09: «Bueno muchas gracias yo espero en la lista» a una oferta de la
 * lista de espera se tomó como SÍ (por «bueno») y agendó una cita que no quería.
 */
describe('pideSeguirEsperando', () => {
  it.each([
    'Bueno muchas gracias yo espero en la lista', // caso real
    'Listo, sigo esperando',
    'Ok, me quedo en la lista',
    'Prefiero esperar otro',
    'Mejor espero otro cupo en la tarde',
    'Gracias, espero otra cita',
    'Déjeme en la lista por favor',
    'Esperaré a que salga otro',
    'Bueno, espero que me salga otra en la tarde',
    'Ok seguimos en espera',
  ])('«%s» pide seguir esperando', (texto) => {
    expect(pideSeguirEsperando(texto)).toBe(true);
  });

  it.each([
    'Sí',
    'Bueno',
    'Bueno muchas gracias',
    'Sí, espero llegar a tiempo',
    'Espero que sí',
    'Listo, allá estaré',
    'Me sirve, gracias',
    '',
  ])('«%s» no pide seguir esperando', (texto) => {
    expect(pideSeguirEsperando(texto)).toBe(false);
  });
});
