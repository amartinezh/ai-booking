import { isParticularEps, reconocerEps } from '@agenia/shared';

/**
 * 🩺 ¿El paciente corrige su EPS a mitad del agendamiento? (2026-12-09)
 *
 * Eligió «A) Salud Total» por error y, ya con los cupos en pantalla, escribió «Ha no
 * que pena es B SURA» («no fue posible ubicar esa opción»); al pedirle el documento,
 * «No es salud total es SURA», y a «¿le anoto en la lista?», «Si pero mi EPS es
 * Sura». Las tres se ignoraron: siguió con Salud Total, el padrón de Salud Total lo
 * rechazó y en 15 minutos se le fueron los cupos.
 *
 * Devuelve la EPS del catálogo de la clínica que el texto nombra y que NO es la que
 * ya tiene elegida, o null. Solo por el nombre de la EPS (`reconocerEps`, palabras
 * completas; nunca la IA) y sin negación delante en la misma frase: «No es Salud
 * Total, es Sura» es Sura; «no tengo Sura» no es nada. Si nombra dos EPS nuevas, no
 * adivina (null). Particular no cuenta: tiene su propia confirmación. Puro.
 */
export function epsDeLaCorreccion<T extends { id: string; name: string }>(
  texto: string | null | undefined,
  catalogo: readonly T[],
  epsActualId: string | null,
): T | null {
  if (!texto || !epsActualId) return null;
  const nombradas = new Set<string>();
  for (const frase of texto.split(/[,.;:!?¿¡\n]+/)) {
    const palabras = normalizar(frase).split(' ').filter(Boolean);
    for (let i = 0; i < palabras.length; i++) {
      for (let largo = 1; largo <= 3; largo++) {
        const nombre = reconocerEps(palabras.slice(i, i + largo).join(' '));
        // El nombre tiene que EMPEZAR aquí: «es b sura» también contiene Sura, y
        // contar desde «es» haría ver el «no» de antes como negación.
        if (
          !nombre ||
          reconocerEps(palabras.slice(i + 1, i + largo).join(' ')) === nombre
        ) {
          continue;
        }
        const antes = palabras.slice(Math.max(0, i - 3), i);
        if (!antes.some((p) => NEGACION.has(p))) nombradas.add(nombre);
        i += largo - 1;
        break;
      }
    }
  }
  const candidatas = catalogo.filter(
    (e) =>
      e.id !== epsActualId &&
      !isParticularEps(e.name) &&
      nombradas.has(reconocerEps(e.name) ?? ''),
  );
  const distintas = new Set(candidatas.map((e) => reconocerEps(e.name)));
  return distintas.size === 1 ? candidatas[0] : null;
}

const NEGACION = new Set(['no', 'ni', 'tampoco', 'nunca']);

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
