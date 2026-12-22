/**
 * 🦷 Servicios que no se agendan por el asistente (2026-10-23).
 *
 * El primer día de agendar abierto, 3 de 8 personas pidieron odontología o
 * ecografías, que el hospital no agenda por este medio (el menú solo trae
 * medicina general). El bot les respondía tres veces «no logré interpretar su
 * respuesta» y terminaba en «demasiados intentos», sin decirles a dónde llamar.
 *
 * Aquí se reconoce que el paciente nombró un servicio conocido, para decirle con
 * claridad que por aquí no se agenda y con quién comunicarse. Solo si ese
 * servicio NO está en el menú de la clínica: en una clínica que sí ofrece
 * odontología por el asistente, «odontología» sigue el camino de siempre.
 *
 * Puro: sin base de datos.
 */

const normalizar = (texto: string): string =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Control de presión, de diabetes o de crónicos (2026-12-22: «sacar un control para
 * la presión arterial» se tomó como medicina general). Son del programa del
 * hospital. Exige que pida un control, o la cita o el programa de esos pacientes:
 * «tengo la presión alta» es una consulta de medicina general.
 */
const CONTROL_DE_CRONICOS =
  /\bco[nl]trol(es)?\b(?: \w+){0,3}? (presion|tension|hipertens\w*|hipertenc\w*|diabet\w*|cronic\w*)\b|\b(cita|consulta|programa) (de |para |del )?(los |el |la )?(hipertensos?|cronicos)\b/;

/** Quien va a EMPEZAR los controles pide antes una consulta de medicina general. */
const APENAS_EMPIEZA = /\b(inici\w*|empezar|comenzar|ingres\w*|primera vez)\b/;

/**
 * En orden: «ecografía obstétrica» es una ecografía, no ginecología, y «lectura
 * de exámenes de sangre» es una lectura, no laboratorio.
 */
const SERVICIOS: ReadonlyArray<{ etiqueta: string; patron: RegExp }> = [
  // 2026-12-02: de 10 a 17 personas por semana pedían «lectura de exámenes»
  // («Lectura de ecsamenes», «para el resultado de unos exámenes», «revisión de
  // examen») y recibían «no logré entender bien su respuesta». «Resultados» solo
  // cuenta como el motivo de la cita («para los resultados de…»): «¿debo llevar
  // los resultados de los exámenes?» no pide otro servicio. 2026-12-09: también
  // cuando el mensaje empieza por ellos («Resultados examenes») o los pide como
  // consulta o cita («Consulta resultado de exámenes»); «resultados de
  // laboratorio» a secas sigue siendo laboratorio.
  {
    etiqueta: 'lectura de exámenes',
    patron:
      /\b(lectura|leer|lean|revisar|revision|entrega|entregar)\b(?: \w+){0,3}? (examen\w*|ecsamen\w*|exsamen\w*|resultado\w*|laboratorio\w*|paraclinico\w*)\b|\bpara (el |los |unos |mis |un )?resultados? de (los |unos |mis )?(examen\w*|ecsamen\w*|exsamen\w*|laboratorio\w*|paraclinico\w*)\b|^((consulta|cita) )?(de |para |por )?(el |los |unos |mis )?resultados? (de )?(los |unos |mis )?(examen\w*|ecsamen\w*|exsamen\w*|paraclinico\w*)\b|\b(consulta|cita) (de |para |por )?(el |los |unos |mis )?resultados? (de )?(los |unos |mis )?(examen\w*|ecsamen\w*|exsamen\w*|paraclinico\w*)\b/,
  },
  { etiqueta: 'control de presión y crónicos', patron: CONTROL_DE_CRONICOS },
  {
    etiqueta: 'odontología',
    patron:
      /\b(odonto\w*|dental\w*|dentista\w*|muelas?|endodonc\w*|exodonc\w*|ortodonc\w*|salud oral|higiene oral)\b/,
  },
  {
    etiqueta: 'ecografías',
    patron: /\b(ecogra\w*|eco grafia\w*|doppler|ultrasonido\w*)\b/,
  },
  { etiqueta: 'rayos X', patron: /\b(rayos? x|radiograf\w*)\b/ },
  {
    etiqueta: 'laboratorio',
    patron:
      /\b(laboratorio\w*|examen(es)? de (sangre|orina)|toma de muestras?)\b/,
  },
  { etiqueta: 'citología', patron: /\bcitolog\w*/ },
  { etiqueta: 'mamografía', patron: /\bmamograf\w*/ },
  { etiqueta: 'vacunación', patron: /\bvacun\w*/ },
  { etiqueta: 'psicología', patron: /\bpsicolog\w*/ },
  { etiqueta: 'psiquiatría', patron: /\bpsiquiatr\w*/ },
  { etiqueta: 'nutrición', patron: /\bnutricio\w*/ },
  { etiqueta: 'fisioterapia', patron: /\b(fisioterap\w*|terapia fisica)\b/ },
  { etiqueta: 'ginecología', patron: /\b(ginecolog\w*|ginecobstetr\w*)\b/ },
  { etiqueta: 'pediatría', patron: /\bpediatr\w*/ },
  { etiqueta: 'dermatología', patron: /\bdermatolog\w*/ },
  { etiqueta: 'medicina interna', patron: /\b(internista|medicina interna)\b/ },
  { etiqueta: 'optometría', patron: /\b(optometr\w*|oftalmolog\w*)\b/ },
  { etiqueta: 'planificación familiar', patron: /\bplanificacion\b/ },
  // «De gestantea» (2026-12-02): la palabra con algo pegado también.
  { etiqueta: 'control prenatal', patron: /\b(prenatal\w*|gestante\w*)\b/ },
  {
    etiqueta: 'crecimiento y desarrollo',
    patron: /\b(cr?e[cs]+imiento y desarr?ollo|nino sano)\b/,
  },
  // 2026-12-09: «Consulta con cardiologo» y «Servicio de curación» recibían «no
  // logré entender bien su respuesta».
  { etiqueta: 'cardiología', patron: /\bcardiolog\w*/ },
  { etiqueta: 'curaciones', patron: /\bcuracion\w*/ },
  { etiqueta: 'especialistas', patron: /\bespecialista\w*/ },
];

/**
 * El servicio conocido que nombra el texto y que la clínica NO ofrece por el
 * asistente («odontología», «ecografías»…), o null. `serviciosDelMenu` son los
 * nombres de los servicios activos de la clínica.
 */
export function servicioQueNoSeAgenda(
  texto: string | null | undefined,
  serviciosDelMenu: readonly string[],
): string | null {
  if (!texto) return null;
  const t = normalizar(texto);
  if (!t) return null;
  const menu = serviciosDelMenu.map(normalizar);
  for (const { etiqueta, patron } of SERVICIOS) {
    if (!patron.test(t)) continue;
    if (patron === CONTROL_DE_CRONICOS && APENAS_EMPIEZA.test(t)) continue;
    // Está en el menú: se agenda por aquí, no es este caso.
    if (menu.some((nombre) => patron.test(nombre))) return null;
    return etiqueta;
  }
  return null;
}

/** ¿Pide un control de presión, de diabetes o de crónicos? */
export function pideControlDeCronicos(
  texto: string | null | undefined,
): boolean {
  if (!texto) return false;
  const t = normalizar(texto);
  return CONTROL_DE_CRONICOS.test(t) && !APENAS_EMPIEZA.test(t);
}

/**
 * 📄 Un trámite que no es una cita («Son autorisaciones», 2026-12-09): en el menú
 * de servicios recibía «no logré entender bien su respuesta». Se le dice que por
 * aquí solo se agendan citas y con quién comunicarse. La autorización de datos
 * personales no cuenta: es la que pide el asistente antes de agendar.
 */
const TRAMITES: ReadonlyArray<{ etiqueta: string; patron: RegExp }> = [
  {
    etiqueta: 'autorizaciones',
    patron:
      /\bautori[sz]acion(es)?\b(?! (de |del |para el )?(mis |los |sus |el )?(datos|tratamiento))/,
  },
];

/** El trámite que nombra el texto y que no es una cita, o null. */
export function tramiteQueNoEsCita(
  texto: string | null | undefined,
): string | null {
  if (!texto) return null;
  const t = normalizar(texto);
  if (!t) return null;
  return TRAMITES.find(({ patron }) => patron.test(t))?.etiqueta ?? null;
}
