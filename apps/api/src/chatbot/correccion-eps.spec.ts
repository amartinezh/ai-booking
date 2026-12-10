import { epsDeLaCorreccion } from './correccion-eps';

/**
 * 🩺 2026-12-09: eligió Salud Total por error y sus tres correcciones («Ha no que
 * pena es B SURA», «No es salud total es SURA», «Si pero mi EPS es Sura») se
 * ignoraron; el padrón de Salud Total lo rechazó y se le fueron los cupos.
 */
describe('epsDeLaCorreccion', () => {
  const SALUD_TOTAL = { id: 'eps-st', name: 'Salud Total' };
  const SURA = { id: 'eps-sura', name: 'Sura' };
  const PARTICULAR = { id: 'eps-part', name: 'Particular' };
  const NUEVA = { id: 'eps-nueva', name: 'Nueva EPS' };
  const catalogo = [SALUD_TOTAL, SURA, PARTICULAR, NUEVA];

  it.each([
    'Ha no que pena es B SURA',
    'No es salud total es  SURA',
    'Si pero mi EPS es Sura',
    'Sura',
    'No, es Sura',
    'perdón, me equivoqué: es EPS Sura',
    'no tengo salud total sino sura',
  ])('con Salud Total elegida, «%s» corrige a Sura', (texto) => {
    expect(epsDeLaCorreccion(texto, catalogo, SALUD_TOTAL.id)).toBe(SURA);
  });

  it.each([
    ['B', SALUD_TOTAL.id],
    ['El jueves en la tarde', SALUD_TOTAL.id],
    ['Sí, Salud Total', SALUD_TOTAL.id], // la misma que tiene
    ['No es Sura', SALUD_TOTAL.id], // negada
    ['no tengo sura', SALUD_TOTAL.id],
    ['Particular', SALUD_TOTAL.id], // tiene su propia confirmación
    ['Sura o Nueva EPS, no sé', SALUD_TOTAL.id], // dos nuevas: no adivina
    ['Coomeva', SALUD_TOTAL.id], // no es del catálogo de la clínica
    ['Sura', null], // todavía no eligió EPS
    ['', SALUD_TOTAL.id],
  ])('«%s» no es una corrección', (texto, actual) => {
    expect(epsDeLaCorreccion(texto, catalogo, actual)).toBeNull();
  });
});
