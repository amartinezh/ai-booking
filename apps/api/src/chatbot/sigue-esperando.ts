/**
 * ⏳ ¿La respuesta a una oferta de la lista de espera dice que prefiere SEGUIR
 * ESPERANDO? (2026-12-09)
 *
 * A una oferta del viernes a las 6:30 a. m., la mamá de una paciente contestó
 * «Bueno muchas gracias yo espero en la lista»: por «bueno» se tomó como SÍ y se le
 * agendó la cita que no quería (necesitaba la tarde). Quien dice que espera en la
 * lista, que sigue esperando o que prefiere esperar otro cupo está diciendo NO a
 * ESE cupo, aunque la frase lleve un «bueno», un «listo» o un «ok».
 *
 * Solo reconoce frases de esperar con la lista, otro cupo u otra hora: «espero que
 * sí» o «espero llegar a tiempo» no cuentan. Puro: sin base de datos ni Redis.
 */
export function pideSeguirEsperando(texto: string | null | undefined): boolean {
  if (!texto) return false;
  const t = texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t) return false;
  return (
    // «sigo esperando», «me quedo en la lista», «déjeme en la lista»
    /\b(sigo|seguir|seguire|seguimos|continuo|continuar|quedo|quedarme|quedamos|dejeme|dejenme|dejenos|mantengame|mantenganme)\s+(esperando|en (la )?lista|en (la )?espera)\b/.test(
      t,
    ) ||
    // «prefiero esperar», «mejor espero»
    /\b(prefiero|preferimos|mejor)\s+(esperar|espero|esperamos|sigo esperando|otr[oa])\b/.test(
      t,
    ) ||
    // «espero en la lista», «espero otro cupo», «esperaré a que salga otra»
    /\b(espero|esperare|esperamos|esperaremos|esperar|esperando)\s+(en (la )?lista|otr[oa]s?|a que (me )?(salga|avise|aparezca|haya|resulte)|que (me )?(salga|avise|aparezca|haya|resulte) otr[oa])\b/.test(
      t,
    )
  );
}
