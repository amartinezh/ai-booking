/**
 * 🕐 «¿A qué hora es mi cita?» dicho de otra forma (2026-12-16).
 *
 * El 15 de diciembre, con el menú de servicios abierto, «Hoy tengo una cita de
 * odontología y quiero saber la hora» recibió «por este medio no se agendan
 * citas de odontología». La cita estaba en AgenIA (ese día a las 11:40, traída
 * del hospital) y la consulta de citas se la habría mostrado. Antes había pasado
 * con «Necesito saber la hora de mi cita con psicología». Las frases de
 * [lookup] no los cubrían: «tengo cita» sí, pero «tengo UNA cita» no, y «saber
 * la hora» no estaba.
 *
 * Cuenta cuando el mensaje habla de una cita que ya tiene («tengo una cita»,
 * «la hora de mi cita») y pregunta la hora, el día o la fecha. No cuenta:
 *   · si pregunta por cupos («qué día hay», «a qué hora me pueden dar cita»);
 *   · si pide una («necesito una cita, ¿a qué hora atienden?»);
 *   · si habla en condicional, que es la cita que está agendando («¿a qué hora
 *     sería mi cita?»): eso no debe sacarlo del agendamiento.
 * Las demás salvedades (cancelar, cambiar, agendar, «no tengo») las pone
 * `esConsultaDeCitas`, que es quien usa esto.
 *
 * Puro. Recibe el texto ya normalizado: minúsculas, sin tildes ni signos.
 */

/** Una cita que ya tiene: «tengo una cita», «tiene la cita», «la hora de mi cita». */
const SU_CITA =
  /(?:^| )(?:(?:tengo|tiene|tenia|tenemos|teniamos) (?:una |la )?citas?|(?:hora|horas|dia|fecha) de (?:mi|su) cita)(?= |$)/;

/** Pregunta la hora, el día o la fecha. */
const PREGUNTA_EL_MOMENTO =
  /(?:^| )(?:(?:saber|recordar|recordarme|recuerdeme|confirmar|confirmarme|olvide|olvido|acuerdo de|acuerdo|se) (?:(?:la|el|a que|que) )?(?:hora|horas|dia|fecha)|que (?:hora|horas|dia)|cual es (?:la hora|el dia|la fecha))(?= |$)/;

/** Pregunta por cupos, no por su cita (las mismas palabras que «para cuándo»). */
const PREGUNTA_POR_CUPOS =
  /(?:^| )(?:hay|haya|habra|habran|hayan|hallan|haigan|disponibles?|abren|salen|dan|dar|daran|pueden|consigo|conseguir|nueva|otra)(?= |$)/;

/** La cita que está agendando, en condicional. */
const EN_CONDICIONAL =
  /(?:^| )(?:seria|serian|quedaria|quedarian|daria|darian|podria|podrian)(?= |$)/;

/** Pide una cita en vez de preguntar por la suya. */
const PIDE_UNA_CITA =
  /(?:^| )(?:necesito|necesitaba|solicito|solicitar|quiero|quisiera|deseo|requiero) (?:una |la |mi )?citas?(?= |$)/;

/**
 * ¿Pregunta la hora, el día o la fecha de una cita que ya tiene? `t` es el texto
 * normalizado (ver `esConsultaDeCitas`).
 */
export function preguntaElMomentoDeSuCita(t: string): boolean {
  if (!t) return false;
  return (
    SU_CITA.test(t) &&
    PREGUNTA_EL_MOMENTO.test(t) &&
    !PREGUNTA_POR_CUPOS.test(t) &&
    !EN_CONDICIONAL.test(t) &&
    !PIDE_UNA_CITA.test(t)
  );
}
