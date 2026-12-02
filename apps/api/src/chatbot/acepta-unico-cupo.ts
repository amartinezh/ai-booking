/**
 * ✅ «Sí», «Ok», «listo» cuando el menú de cupos trae UN solo horario
 * (2026-12-02).
 *
 * En la semana del 25-nov, 21 de 156 menús de cupos traían solo la «A», y 5
 * veces la persona contestó «Si» u «Ok». El asistente respondía «no fue posible
 * ubicar esa opción» y lo contaba como intento fallido; tres de ellas tuvieron
 * que escribir la «A» y otra se despidió. Con un solo horario a la vista, un sí
 * claro es ese horario (el resumen todavía le pide SÍ o NO antes de agendar).
 *
 * Estricto: TODO el mensaje tiene que ser un sí («Sí, me sirve», «Ok gracias»,
 * «👍»). «Sí, pero en la tarde», «¿sí?», «si no hay otro», un día o una hora
 * siguen su camino de siempre (otro horario, pregunta o reintento). Puro: sin
 * base de datos.
 */

const normalizar = (texto: string): string =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Un pulgar arriba o un visto, solos. */
const SI_EMOJI = /^\s*(👍[🏻🏼🏽🏾🏿]?|✅|👌|✔️|☑️)+\s*$/u;

/** Lo que acompaña al sí sin cambiar nada («Sí señora, gracias»). */
const RELLENO =
  /\b(por favor|porfa|porfavor|muchas gracias|mil gracias|gracias|senor|senora|senorita|doctor|doctora|pues|entonces|y)\b/g;

/** Las formas de decir que sí a lo que se le ofrece. */
const SI =
  'si+|sip|sisas|ok|okay|oka|okey|oki|okis|listo|dale|claro que si|claro|bueno|perfecto|excelente|de acuerdo|esta bien|vale|correcto|de una|hagale|con gusto|por supuesto|confirmo|acepto|me sirve|me queda bien|me parece bien|ese mismo|esa misma|ese|esa|la tomo|lo tomo|la quiero|lo quiero';

const SOLO_SI = new RegExp(`^(${SI})( (${SI}))*$`);

/**
 * ¿El mensaje entero dice que sí, sin pedir otra cosa? El caller lo usa solo
 * cuando el menú que ve trae un único horario.
 */
export function aceptaElUnicoCupo(texto: string | null | undefined): boolean {
  if (typeof texto !== 'string') return false;
  if (SI_EMOJI.test(texto)) return true;
  // «¿Sí?», «Sí, ¿y para mañana?»: es una pregunta, no la elección.
  if (/[?¿]/.test(texto)) return false;
  const t = normalizar(texto).replace(RELLENO, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return false;
  return SOLO_SI.test(t);
}
