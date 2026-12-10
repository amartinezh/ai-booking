/**
 * 🏥 Dos respuestas al menú de EPS que se rechazaban como «no puedo agendar esa
 * EPS» (2026-12-09):
 *
 *  · «B subsidiado»: la letra y el régimen. La letra es la EPS; el régimen no
 *    estorba.
 *  · «S», con *Salud Total* y *Sura* en el menú: no es una letra del menú, es la
 *    inicial de su EPS. Se le pregunta cuál de las que empiezan así.
 *
 * Puro: sin base de datos ni Redis.
 */

const normalizar = (texto: string): string =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** «… subsidiado», «…, régimen contributivo», «… del subsidiado» al final. */
const REGIMEN_AL_FINAL =
  /^(.+?)\s+(?:(?:del?|el|en|por|regimen)\s+)*(?:subsidiad[oa]s?|subcidiad[oa]s?|subsidio|contributiv[oa]s?|contrivutiv[oa]s?)$/;

/**
 * Lo que escribió sin el régimen del final («B subsidiado» → «b»), o null si no
 * lo termina un régimen. Quien llama busca la letra en lo que queda.
 */
export function sinRegimenAlFinal(
  texto: string | null | undefined,
): string | null {
  if (!texto) return null;
  const m = normalizar(texto).match(REGIMEN_AL_FINAL);
  return m ? m[1].trim() : null;
}

export interface OpcionDeEps {
  letra: string;
  nombre: string;
}

/**
 * Las EPS del menú cuyo nombre empieza por la letra que escribió sola, cuando esa
 * letra no es una opción del menú («S» con A) Salud Total, B) Sura). Vacío si no
 * escribió una sola letra, si la letra es una opción o si ninguna empieza así.
 */
export function epsQueEmpiezanPor(
  texto: string | null | undefined,
  opciones: readonly OpcionDeEps[],
): OpcionDeEps[] {
  if (!texto) return [];
  const t = normalizar(texto);
  if (!/^[a-z]$/.test(t)) return [];
  if (opciones.some((o) => o.letra.toLowerCase() === t)) return [];
  return opciones.filter((o) => normalizar(o.nombre).startsWith(t));
}
