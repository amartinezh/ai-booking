/**
 * Traducciones entre el formato canónico de AgenIA y el del HIS de Anserma.
 *
 * Todo lo de este archivo es PURO: entra un dato, sale otro, sin tocar la red
 * ni la base. Así se puede probar carácter a carácter el SQL que se le va a
 * escribir a un hospital antes de escribírselo.
 *
 * La tabla de valores NO vive aquí: llega en `mappingJson` desde
 * `HospitalMirrorConfig`, y el agente la recibe en el handshake. Es
 * deliberado — la tabla de convenios está pendiente de que la valide la
 * agendadora del hospital, y cuando lo haga tiene que ser un cambio de
 * configuración, no un despliegue.
 */

export interface AnsermaMapping {
  /** `CD_CODI_LUAT_CIT` — sede. Decidido: solo la principal ('01'). */
  lugarAtencion: string;
  /** `CD_CODI_CECO_CIT` — centro de costos. Pendiente de confirmar a escala. */
  centroCostos?: string;
  /** Texto que marca el origen en `DE_DESC_CIT`. Decidido con el hospital. */
  marcaOrigen: string;
  /**
   * Marca de las citas que el paciente agendó por Telegram. Opcional: sin
   * ella va `MARCA_ORIGEN_TELEGRAM_POR_DEFECTO`. `marcaOrigen` sigue siendo
   * la de WhatsApp y la de cualquier origen que no sea Telegram.
   */
  marcaOrigenTelegram?: string;
  /** `CD_CODI_MOTI_CIAN` del agente. Decidido: 'WB' (CANCELADO WEB). */
  motivoAnulacion: string;
  /**
   * AgenIA guarda 'M'/'F'; `NU_SEXO_PAC` es tinyint.
   *
   * ✅ CONFIRMADO contra ESEHSVP (catálogo vivo, 2026-09-01 — bloque 26 de
   * FASE0_DESCUBRIMIENTO_HIS.sql): `1 = Masculino`, `0 = Femenino`.
   *
   * Tres evidencias independientes, todas consistentes:
   *  · El paciente del piloto guiado por el hospital (CC 9696544, nombre
   *    registrado "CARLOS") tiene NU_SEXO_PAC=1.
   *  · Cruce estadístico por nombre sobre la tabla completa: NU_SEXO_PAC=0
   *    correlaciona con nombres femeninos 11.287 a 307; NU_SEXO_PAC=1 con
   *    nombres masculinos 10.740 a 291 (>97% de consistencia en ambos casos).
   *  · Los recién nacidos sin nombre propio confirman el mismo patrón:
   *    "HIJO DE ..." → 1, "HIJA DE ..." → 0.
   *
   * Se llegó a escribir la tabla INVERTIDA (`M:0, F:1`) como decisión
   * provisional para poder avanzar antes de tener esta confirmación — nunca
   * llegó a escribirse contra un paciente real, solo contra el mock local.
   */
  sexo: Record<string, number>;
  /**
   * Convenio de facturación.
   *
   * Clave: `${nitEps}|${REGIMEN}`, y opcionalmente
   * `${nitEps}|${REGIMEN}|PYP` cuando esa combinación tiene un convenio
   * propio de promoción y prevención. Si la clave de PyP no existe se usa la
   * del régimen — que es lo que hace el hospital con Sura (su PyP va al
   * convenio normal) y con Nueva EPS contributivo.
   */
  convenios: Record<string, number>;
  /** Pago directo. En el catálogo del hospital es el 26 (PARTICULARES). */
  convenioParticular: number;
  /**
   * Servicios de promoción y prevención. Solo cambian el convenio si existe
   * la clave `|PYP` de SU régimen; si no, facturan como una consulta normal.
   */
  serviciosPyp: string[];
  /**
   * Servicios que la EPS paga **por evento** y no por cápita.
   *
   * Es el cuarto eje de la regla de convenio, y salió de la sección G.2
   * (2026-09-03). La misma EPS y el mismo régimen facturan a contratos
   * DISTINTOS según el tipo de servicio:
   *
   * ```
   *   Sura subsidiado + atención primaria  → 467 SUBS          (cápita)
   *   Sura subsidiado + especialista       → 535 EVENSURASUB   (evento)
   * ```
   *
   * El prefijo de los propios convenios lo dice: `EVEN`/`EVENTOS`. En 90 días,
   * Sura subsidiado con un especialista usó el 535 en **605** citas y el 467
   * en **4**. Sin este eje, encender un especialista factura al contrato
   * equivocado en el 99 % de los casos — y en silencio, porque el 467 es un
   * convenio perfectamente válido de la misma EPS.
   *
   * A diferencia de `serviciosPyp`, aquí **NO hay repliegue**: si el servicio
   * está en esta lista y falta su clave `|EVENTO`, `resolveConvenio` lanza. El
   * repliegue de PyP es correcto porque el hospital lo hace así de verdad
   * (medido en la sección D); replegarse aquí sería justo el error que este
   * campo existe para impedir.
   */
  serviciosEvento?: string[];
  /** `CD_CODI_ESP_CIT` por servicio. Correlaciona con el servicio, no con el médico. */
  especialidadPorServicio: Record<string, string>;
  /**
   * Especialidad para un servicio que NO está en `especialidadPorServicio`.
   *
   * ⚠️ OPCIONAL, Y ANSERMA NO LA DECLARA — a propósito. Tenía `'000'`
   * (MEDICINA GENERAL) y eso convertía cada servicio sin mapear en una cita
   * mal etiquetada **en silencio**: una consulta de dermatología entrando al
   * HIS como medicina general no da error, no deja rastro, y se descubre
   * cuando la EPS glosa la factura.
   *
   * No era teórico. `especialidadPorServicio` se generó filtrando a médicos
   * con turnos futuros, y eso dejó fuera cinco servicios con citas reales
   * (890242ESP, 890342ESP/SUR, 890350ESP/SUR) — entre ellos la mitad «control»
   * de ginecología, justo lo primero que hace falta cuando el chatbot empieza
   * a preguntar «¿primera vez o control?».
   *
   * Sin default, `resolveEspecialidad` lanza `MappingIncompletoError`, que es
   * lo mismo que ya hacen `mapConvenio` y `mapSexo` ante un hueco. La cita
   * falla, se reporta y alguien añade una línea al mapping — ruidoso, visible
   * y reparable en minutos, frente a un dato malo que nadie va a mirar.
   *
   * Se deja como escape para un hospital cuyo catálogo sí tenga un cajón de
   * sastre legítimo; declararla es afirmar que adivinar es aceptable ahí.
   */
  especialidadPorDefecto?: string;
  /** `NU_DURA_CIT` cuando el turno no la impone. */
  duracionMinutos: number;
  /**
   * Override de duración por servicio, para cuando un servicio no dura lo
   * mismo que el resto. Opcional: sin él todo usa `duracionMinutos`.
   */
  duracionPorServicio?: Record<string, number>;
  /**
   * Override por médico. Es el que sirve de verdad hoy: `TURNOS_MEDICOS` no
   * lleva servicio, así que al generar los cupos de un turno lo único que se
   * conoce es de quién es. "El odontólogo atiende cada 30 minutos" se resuelve
   * con una fila, no con un despliegue.
   */
  duracionPorMedico?: Record<string, number>;
  /**
   * De dónde sale la disponibilidad que se le ofrece al bot
   * (docs/PLAN_AGENDA_HUECOS.md, H1/H3):
   *
   *   · 'TURNOS' (por defecto) — la cuadrícula del turno; ocupado = una cita
   *     del HIS se cruza con el cupo.
   *   · 'HUECOS' — la misma cuadrícula, pero un cupo solo queda LIBRE si además
   *     cabe entero dentro de un hueco de `CITAS_DISPONIBLES` (los tramos
   *     libres que calcula la aplicación del hospital). Así se respeta el
   *     tiempo que el hospital bloquea. Las citas reales se restan siempre
   *     (H5): esa tabla está desactualizada en ~6 % de los turnos.
   *
   * Volver a 'TURNOS' es la vuelta atrás: el siguiente barrido rehace la agenda.
   */
  fuenteAgenda?: 'TURNOS' | 'HUECOS';
  /**
   * Días hacia adelante que vigila `detectChanges`.
   *
   * El hospital reserva hasta 12 meses, pero la instantánea completa de 13
   * meses son ~120.000 filas comparadas en cada vuelta. Lo que de verdad
   * importa para no sobrevender es el futuro cercano; el resto lo cubre la
   * reconciliación nocturna.
   */
  ventanaVigilanciaDias?: number;
}

export class MappingIncompletoError extends Error {}

/**
 * Formatea un instante UTC como `FE_HORA_CIT`: `'YYYY/MM/DD HH:MM'`.
 *
 * Con BARRAS y 16 caracteres exactos. El formato está confirmado en Fase 0 y
 * es parte de la clave primaria de `CITAS_MEDICAS`, así que un guion en vez de
 * una barra no da error: crea una cita que la aplicación del hospital no
 * encuentra. La prueba de inserción de Fase 0 usó guiones y pasó los
 * constraints — por eso hay una prueba dedicada a que nunca vuelva a pasar.
 *
 * La conversión de zona ocurre AQUÍ, en la frontera del driver: el protocolo
 * viaja en UTC y el HIS piensa en hora local (plan §8).
 */
export function formatFeHoraCit(iso: string, timeZone: string): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));

  const v = (t: string) => partes.find((p) => p.type === t)!.value;
  // `en-CA` con hour12:false puede devolver '24' para medianoche.
  const hora = v('hour') === '24' ? '00' : v('hour');
  return `${v('year')}/${v('month')}/${v('day')} ${hora}:${v('minute')}`;
}

/** Fecha de la cita a medianoche, en hora del hospital: `FE_FECH_CIT`. */
export function fechaCitaLocal(iso: string, timeZone: string): string {
  return formatFeHoraCit(iso, timeZone).slice(0, 10).replace(/\//g, '-');
}

/**
 * El día SIGUIENTE a una fecha local, como literal `YYYYMMDD`.
 *
 * Existe para poder filtrar por rango sin envolver la columna en una función.
 * `WHERE CONVERT(varchar(10), FE_FECH_CIT, 23) BETWEEN @a AND @b` es correcto
 * pero **no es sargable**: tocar la columna con `CONVERT` le impide a SQL
 * Server usar un índice sobre ella, y lo obliga a evaluar la conversión fila
 * por fila sobre la tabla entera.
 *
 * No es teórico. El hospital TIENE un índice con `FE_FECH_CIT` como primera
 * columna de la clave (bloque 29a) y `CITAS_MEDICAS` tiene 1.084.093 filas /
 * 855 MB. La forma con `CONVERT` los ignoraba y el agente releía eso cada
 * pocos segundos.
 *
 * La forma sargable es `COL >= @desde AND COL < @hastaExclusivo`, y de ahí
 * este helper: el borde superior tiene que ser el día siguiente, porque
 * `BETWEEN` sobre fechas incluía el último día y `<` no.
 *
 * La suma se hace en UTC a propósito: aquí una fecha es un día del calendario,
 * no un instante, así que no hay zona ni horario de verano que aplicar.
 */
export function diaSiguienteLiteralSql(fechaLocal: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaLocal);
  if (!m) {
    throw new MappingIncompletoError(
      `Fecha con formato inesperado: "${fechaLocal}". Se esperaba 'YYYY-MM-DD'.`,
    );
  }
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + 1));
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${dos(d.getUTCMonth() + 1)}${dos(d.getUTCDate())}`;
}

/**
 * `NU_ESTA_CIT` traducido al vocabulario de AgenIA.
 *
 * ═══ Por qué existe ═══
 * El protocolo canónico viaja en el idioma de AgenIA, no en el del HIS — igual
 * que las horas viajan en UTC y se convierten aquí, en la frontera. El driver
 * mandaba `String(fila.e)`, o sea el código crudo del hospital ('1', '2'), y
 * al otro lado `Appointment.attendanceStatus` es un enum de Prisma
 * (`PENDING | ATTENDED | NO_SHOW`). Aunque el evento hubiera llegado completo,
 * escribir '1' ahí habría reventado igual.
 *
 * ═══ Lo que se sabe y lo que no ═══
 * · `0` = cita vigente. No es un desenlace: no hay nada que reportar.
 * · `1` = atendida. Confirmado: las citas históricas en estado 1 siguen siendo
 *   filas únicas de CITAS_MEDICAS, nunca aparecen en CITAS_ANULADAS.
 * · `2` = **INCUMPLIDA — no asistió.** Confirmado el 2026-09-07 contra
 *   ESEHSVP (sección I de `sql/PENDIENTE_CORRER_EN_HOSPITAL.sql`), sobre
 *   cinco evidencias independientes que convergen:
 *
 *   1. **El catálogo del fabricante es de cuatro valores.** El informe oficial
 *      del propio HIS (`PA_PLANO_0256`, Resolución 256) filtra
 *      `NU_ESTA_CIT <> 3` — conoce un estado 3 que en esta base no existe. En
 *      el ciclo de vida de una cita solo cabe una lectura: 0 = asignada,
 *      1 = cumplida, **2 = incumplida**, 3 = anulada. El 3 no aparece porque
 *      este hospital anula BORRANDO la fila hacia `CITAS_ANULADAS`.
 *   2. **Firma temporal:** cero filas futuras en estado 2, y su fecha máxima
 *      es siempre «ayer» — la frontera avanza con el calendario. Es un
 *      proceso diario, no un legado.
 *   3. **No hay otro sitio donde pueda vivir el no-show:** el motivo `NA`
 *      ("NO ASISTIO") de `CITAS_ANULADAS` se usa CUATRO veces al año. El
 *      estado 2 recibe ~16.800 filas anuales.
 *   4. **Es una decisión por cita, no un flujo de trabajo:** 48 de 52 médicos
 *      mezclan los estados 1 y 2, y NINGUNO cierra solo en 2. Los porcentajes
 *      forman un continuo suave (1,7 % - 31,5 %), sin los grupos en 0 % y
 *      100 % que delatarían una costumbre administrativa.
 *   5. **El gradiente por servicio es clínicamente coherente**, y es lo que
 *      lo vuelve irrefutable. Ordenado por tasa de estado 2:
 *
 *        Enfermería 1ª infancia / infancia ....... 43-49 %
 *        Adolescente / joven / adulto (PyDT) ..... 29-39 %
 *        Psicología .............................. 27-33 %
 *        Odontología ............................. 16-23 %
 *        Medicina general ......................... 8-13 %
 *        Especialistas (internista, derma, gine) .. 3-11 %
 *        Control prenatal / recién nacido ......... 2-7 %
 *
 *      Es exactamente el orden de adherencia esperada: lo preventivo sin
 *      síntomas arriba, lo que costó meses conseguir abajo. Ningún artefacto
 *      administrativo produce ese orden.
 *
 *   Antes esto devolvía `null` y el desenlace del 14,6 % de las citas no
 *   llegaba nunca a AgenIA. El comentario que había aquí decía que el 2 «es
 *   raro»: eran 3 casos del paciente de prueba contra 158.799 filas reales.
 *
 *   Lo que sigue abierto es la confirmación humana (que alguien del hospital
 *   lea una de estas citas en su pantalla, I.7) y `MULTA_TEMP` (I.10). Si
 *   alguna contradijera esto, revertir es cambiar la línea del `2`.
 *
 * ═══ Y el "no asistió" NO pasa por aquí ═══
 * Contra lo que sugiere el nombre, el no-show del hospital no es un estado
 * distinto: es un DELETE de CITAS_MEDICAS + archivo en CITAS_ANULADAS con
 * motivo `NA` (285 casos históricos). Al agente le llega como una
 * CANCELACIÓN, no como un desenlace de atención. Distinguir "canceló" de "no
 * se presentó" exige leer `CD_CODI_MOTI_CIAN` de la fila archivada, que hoy
 * no se lee — anotado en ESTADO.md, no se resuelve aquí.
 */
export function desenlaceDeAtencion(
  estado: number,
): 'ATTENDED' | 'NO_SHOW' | null {
  if (estado === 1) return 'ATTENDED';
  if (estado === 2) return 'NO_SHOW';
  return null;
}

/**
 * Una fecha local (`YYYY-MM-DD`) como literal `YYYYMMDD` para SQL Server.
 *
 * ═══ Por qué no se manda un `Date` ═══
 * `FE_FECH_CIT` es una fecha SIN ZONA: el hospital la guarda a medianoche. Un
 * `Date` de JavaScript, en cambio, es un instante, y `mssql` lo serializa en
 * UTC. Mandar `new Date('2026-09-02T00:00:00')` desde un proceso en Bogotá
 * hacía que al servidor llegara `2026-09-02 05:00:00` — la fecha correcta con
 * cinco horas pegadas que ninguna fila del hospital tiene.
 *
 * Peor aún: el resultado dependía de la zona del PROCESO. El mismo código
 * escribía `05:00` en la VM (`America/Bogota`) y `00:00` en un contenedor sin
 * `TZ`. Un dato del hospital no puede depender de dónde corra el agente.
 *
 * Un literal de texto no tiene zona ni instante, así que no hay nada que
 * convertir. Se usa `YYYYMMDD` y no `YYYY-MM-DD` porque para `datetime` es el
 * único formato que SQL Server interpreta igual bajo cualquier `DATEFORMAT` o
 * idioma de la sesión — y es además el que usó el hospital en su propia prueba
 * (MAPEO_HIS.md §2.1).
 */
export function fechaLiteralSql(fechaLocal: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaLocal);
  if (!m) {
    throw new MappingIncompletoError(
      `Fecha con formato inesperado: "${fechaLocal}". Se esperaba 'YYYY-MM-DD'.`,
    );
  }
  return `${m[1]}${m[2]}${m[3]}`;
}

/**
 * `FE_SOLI_CIT` como literal de texto: la fecha Y HORA solicitada de la cita.
 *
 * Recibe el mismo `'YYYY/MM/DD HH:MM'` que se escribe en `FE_HORA_CIT` y
 * devuelve `'YYYY-MM-DDTHH:MM:00'`.
 *
 * POR QUÉ CON LA `T` Y NO CON ESPACIO
 * `FE_SOLI_CIT` es `datetime` (MAPEO_HIS.md §2.5). Para ese tipo,
 * `'YYYY-MM-DD HH:MM'` —con espacio— SÍ depende del `DATEFORMAT`/idioma de la
 * sesión; el ISO 8601 estricto con `T` es invariante, igual que el `YYYYMMDD`
 * de `fechaLiteralSql()`. Se pasa como texto y no como `Date` por la misma
 * razón que allí: un `Date` viaja en UTC y le pega cinco horas a la hora del
 * hospital.
 *
 * POR QUÉ EXISTE
 * El hospital escribe en `FE_SOLI_CIT` la hora que PIDIÓ el paciente, no la de
 * creación: en la muestra de 30 citas de `AUDITOR` (2026-09-10) coincide con
 * `FE_HORA_CIT` en 29, y en la que difiere el paciente pidió las 13:20 y le
 * asignaron las 12:30. El driver escribía `GETDATE()` ahí —la fecha de
 * creación—, lo que falsea en silencio los tres reportes de oportunidad del
 * hospital (Res 1552, Res 256, Oportunidad Citas). Ver MAPEO_HIS.md §2.8.
 */
export function fechaHoraLiteralSql(feHoraCit: string): string {
  const m = /^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2})$/.exec(feHoraCit);
  if (!m) {
    throw new MappingIncompletoError(
      `Fecha-hora con formato inesperado: "${feHoraCit}". ` +
        `Se esperaba 'YYYY/MM/DD HH:MM'.`,
    );
  }
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00`;
}

/**
 * Convenio de facturación de la cita.
 *
 * Regla confirmada en Fase 0 y validada de forma cruzada con la prueba manual
 * del hospital: EPS (por NIT) + régimen + si el servicio es de PyP + si se
 * factura por evento. NO se puede deducir solo de la EPS — varias operan los
 * dos regímenes, y fijar un convenio constante facturaría todas las citas al
 * contrato equivocado.
 *
 * Los cuatro ejes, en orden de precedencia:
 *   1. sin EPS            → `convenioParticular`
 *   2. PyP                → `nit|REGIMEN|PYP`, y si no existe se repliega al
 *                           del régimen (el hospital lo hace así — sección D)
 *   3. facturado por evento → `nit|REGIMEN|EVENTO`, **sin repliegue** (G.2)
 *   4. el resto           → `nit|REGIMEN`
 */
export function resolveConvenio(
  mapping: AnsermaMapping,
  datos: {
    epsNit?: string;
    patientRegime?: string;
    serviceExternalKey?: string;
  },
): number {
  // Sin EPS es pago directo: el paciente paga la consulta él mismo.
  if (!datos.epsNit) return mapping.convenioParticular;

  if (!datos.patientRegime) {
    throw new MappingIncompletoError(
      `El paciente declara EPS ${datos.epsNit} pero no tiene régimen: sin él no ` +
        `se puede elegir el convenio (la misma EPS tiene uno por régimen).`,
    );
  }

  // PyP depende del RÉGIMEN, no solo de la EPS.
  //
  // Antes la clave era `${nit}|PYP`, y eso mandaba al convenio de PyP a
  // cualquier régimen de esa EPS. Los datos del hospital dicen que no: en
  // 90 días, el PyP de Nueva EPS SUBSIDIADO va al 489 (PYPSUBS, 94,4 % de
  // 2.001 citas) pero el de Nueva EPS CONTRIBUTIVO va al 473 igual que una
  // consulta normal (65,6 % de 390) — y el PyP de Sura no tiene convenio
  // propio en absoluto: usa el 467 de su régimen (94,3 % de 2.566).
  //
  // Con la clave vieja, un paciente contributivo de Nueva EPS que reservara
  // un servicio de PyP se facturaba a un contrato SUBSIDIADO.
  const esPyp = mapping.serviciosPyp.includes(datos.serviceExternalKey ?? '');
  if (esPyp) {
    const pyp = mapping.convenios[`${datos.epsNit}|${datos.patientRegime}|PYP`];
    if (pyp !== undefined) return pyp;
    // Sin convenio de PyP para esa combinación se cae al del régimen: es lo
    // que hace el hospital con Sura y con Nueva EPS contributivo.
  }

  // Facturación por EVENTO — el cuarto eje, y el único sin repliegue.
  //
  // Un especialista de la misma EPS y el mismo régimen va a un contrato
  // distinto que la atención primaria: Sura subsidiado usa 467 SUBS en
  // primaria y 535 EVENSURASUB con un especialista (605 citas contra 4, en
  // 90 días — sección G.2). El repliegue al convenio del régimen, que en PyP
  // es lo correcto, aquí sería exactamente el error que hay que evitar: un
  // contrato válido de la EPS correcta, y aun así el equivocado.
  const esEvento = (mapping.serviciosEvento ?? []).includes(
    datos.serviceExternalKey ?? '',
  );
  if (esEvento) {
    const evento =
      mapping.convenios[`${datos.epsNit}|${datos.patientRegime}|EVENTO`];
    if (evento !== undefined) return evento;

    throw new MappingIncompletoError(
      `El servicio "${datos.serviceExternalKey}" se factura por evento, pero no ` +
        `hay convenio de evento para la EPS ${datos.epsNit} en régimen ` +
        `${datos.patientRegime}. Falta la clave ` +
        `"${datos.epsNit}|${datos.patientRegime}|EVENTO" en el mappingJson. ` +
        `Usar el convenio de cápita facturaría la cita a un contrato que no ` +
        `cubre este servicio.`,
    );
  }

  const convenio = mapping.convenios[`${datos.epsNit}|${datos.patientRegime}`];
  if (convenio === undefined) {
    throw new MappingIncompletoError(
      `No hay convenio homologado para la EPS ${datos.epsNit} en régimen ` +
        `${datos.patientRegime}. Revisa mappingJson de HospitalMirrorConfig.`,
    );
  }
  return convenio;
}

/**
 * El convenio de la cita nueva cuando AgenIA le cambia la fecha a una cita
 * (2026-11-17).
 *
 * Una cita que agendó el hospital llega a AgenIA sin EPS: la EPS y el convenio
 * los eligió el hospital. Al moverla por el chat, la cita nueva salía de
 * `resolveConvenio` con esos datos vacíos, o sea como PARTICULARES: el 3-nov una
 * paciente de Sura subsidiado cambió por el chat la fecha de su cita del
 * hospital, la nueva quedó en el 26 y no asistió. Mover una cita no cambia
 * quién la paga: sin EPS en AgenIA, la nueva conserva el convenio de la que se
 * mueve.
 *
 * Con EPS en AgenIA se calcula como en cualquier alta: AgenIA conoce la EPS y
 * el régimen. Sin convenio anterior (la cita ya no estaba en el hospital, o no
 * tenía uno), también.
 */
export function convenioAlReagendar(
  mapping: AnsermaMapping,
  datos: Parameters<typeof resolveConvenio>[1],
  convenioAnterior: number | null | undefined,
): number {
  if (
    !datos.epsNit &&
    typeof convenioAnterior === 'number' &&
    convenioAnterior > 0
  ) {
    return convenioAnterior;
  }
  return resolveConvenio(mapping, datos);
}

export const MARCA_ORIGEN_TELEGRAM_POR_DEFECTO = 'ASIGNADA POR TELEGRAM';

/**
 * Marca de `DE_DESC_CIT` según el canal donde se agendó la cita
 * (`Appointment.origin`). Solo Telegram tiene una propia: WhatsApp, MANUAL o
 * un origen desconocido (un servidor que aún no lo envía) usan `marcaOrigen`,
 * que es lo que se escribía antes de existir Telegram.
 */
export function marcaDeOrigen(
  mapping: AnsermaMapping,
  origin?: string,
): string {
  if (origin === 'TELEGRAM') {
    return mapping.marcaOrigenTelegram ?? MARCA_ORIGEN_TELEGRAM_POR_DEFECTO;
  }
  return mapping.marcaOrigen;
}

/**
 * ¿La escribió este agente? Es el ANTI-ECO de `detectChanges`: una cita con
 * marca propia no se reporta como alta del hospital. Tiene que reconocer
 * TODAS las marcas que `marcaDeOrigen` puede escribir — si reconociera solo
 * la de WhatsApp, cada cita de Telegram volvería a AgenIA como una cita
 * nueva agendada en el hospital.
 */
export function esMarcaPropia(
  mapping: AnsermaMapping,
  descripcion: string | null | undefined,
): boolean {
  if (!descripcion) return false;
  return (
    descripcion === mapping.marcaOrigen ||
    descripcion === marcaDeOrigen(mapping, 'TELEGRAM')
  );
}

/** Nombre del canal para las observaciones de `CITAS_ANULADAS`. */
export function nombreDelCanal(origin?: string): 'Telegram' | 'WhatsApp' {
  return origin === 'TELEGRAM' ? 'Telegram' : 'WhatsApp';
}

/** AgenIA 'M'/'F' → `NU_SEXO_PAC`. Ver la advertencia en `AnsermaMapping.sexo`. */
export function mapSexo(mapping: AnsermaMapping, gender?: string): number {
  const codigo = mapping.sexo[(gender ?? '').toUpperCase()];
  if (codigo === undefined) {
    throw new MappingIncompletoError(
      `Sexo "${gender ?? '(vacío)'}" sin equivalencia en el HIS. El paciente no ` +
        `se puede dar de alta: NU_SEXO_PAC es NOT NULL.`,
    );
  }
  return codigo;
}

/**
 * El camino inverso de `mapSexo`: del código del HIS (`NU_SEXO_PAC`) a la letra que
 * usa AgenIA. Se necesita al LEER un paciente del hospital para darlo de alta en
 * caliente (docs/PLAN_ALTA_EN_CALIENTE.md). Devuelve `undefined` si el hospital
 * guardó un valor que este mapeo no conoce: mejor un paciente sin sexo —que AgenIA
 * no exige— que inventarle uno.
 */
export function sexoDesdeHis(
  mapping: AnsermaMapping,
  codigo: number | null | undefined,
): string | undefined {
  if (codigo === null || codigo === undefined) return undefined;
  return Object.keys(mapping.sexo).find((k) => mapping.sexo[k] === codigo);
}

/**
 * Los códigos de `TIPO_DOCUMENTO` que AgenIA escribe en `NU_TIPD_PAC`. El
 * catálogo del HIS está completo y no cambia (MAPEO_HIS.md §2.3): 0 = CC,
 * 1 = TI, 2 = RC, 3 = CE, 4 = PA… Solo estos tres se pueden deducir.
 */
export const TIPO_DOCUMENTO_HIS = { CC: 0, TI: 1, RC: 2 } as const;

/**
 * `NU_TIPD_PAC` del paciente que AgenIA da de alta, según su edad el día del
 * alta en hora del hospital: registro civil hasta los 6 años, tarjeta de
 * identidad de los 7 a los 17 y cédula desde los 18, las edades con que la
 * Registraduría expide cada documento.
 *
 * Iba `0` (cédula) fijo, así que un niño quedaba en el HIS con cédula, y ese
 * dato va a los RIPS y a la factura. En el hospital, el 25,3 % de los
 * pacientes no tiene cédula: TI 10.981 y RC 5.374 de 78.791 (ESTADO.md). El
 * chat no pregunta el tipo, de modo que un adulto extranjero (CE, PPT,
 * pasaporte) sigue quedando con cédula y recepción lo corrige al admitir.
 *
 * Solo se mira el día (`AAAA-MM-DD` al comienzo): el nacimiento viaja como
 * medianoche UTC, y `FE_NACI_PAC` guarda ese mismo día. Devuelve `null` si
 * alguna de las dos fechas es ilegible: no se adivina el documento de nadie.
 */
export function tipoDocumentoPorEdad(
  nacimientoIso: string,
  hoyLocal: string,
): number | null {
  const nac = /^(\d{4})-(\d{2})-(\d{2})/.exec(nacimientoIso);
  const hoy = /^(\d{4})-(\d{2})-(\d{2})/.exec(hoyLocal);
  if (!nac || !hoy) return null;
  let edad = Number(hoy[1]) - Number(nac[1]);
  // «MMDD» compara bien como texto: aún no cumple si su día va después de hoy.
  if (`${hoy[2]}${hoy[3]}` < `${nac[2]}${nac[3]}`) edad--;
  if (edad < 7) return TIPO_DOCUMENTO_HIS.RC;
  if (edad < 18) return TIPO_DOCUMENTO_HIS.TI;
  return TIPO_DOCUMENTO_HIS.CC;
}

/**
 * `CD_CODI_ESP_CIT`. Correlaciona con el SERVICIO, no con el médico.
 *
 * Lanza si el servicio no está mapeado y el hospital no declaró un default.
 * Ver la nota de `AnsermaMapping.especialidadPorDefecto`: preferimos que la
 * cita falle a la vista de todos antes que entrar al HIS con la especialidad
 * equivocada sin que salte nada.
 */
export function resolveEspecialidad(
  mapping: AnsermaMapping,
  serviceExternalKey?: string,
): string {
  const especialidad =
    mapping.especialidadPorServicio[serviceExternalKey ?? ''];
  if (especialidad !== undefined) return especialidad;

  if (mapping.especialidadPorDefecto !== undefined) {
    return mapping.especialidadPorDefecto;
  }

  throw new MappingIncompletoError(
    `El servicio "${serviceExternalKey ?? '(vacío)'}" no tiene especialidad ` +
      `homologada (CD_CODI_ESP_CIT). Añádelo a especialidadPorServicio en el ` +
      `mappingJson de HospitalMirrorConfig; adivinarla escribiría una cita ` +
      `con la especialidad equivocada en el HIS sin que nadie se entere.`,
  );
}

/**
 * Inverso de `formatFeHoraCit`: de `'YYYY/MM/DD HH:MM'` en hora del hospital
 * a un instante UTC ISO-8601.
 *
 * Hace falta porque los eventos que SUBEN al servidor viajan en UTC, igual
 * que los que bajan. La conversión se hace calculando el desfase real de esa
 * zona en esa fecha concreta — no con un offset fijo, que se rompería el día
 * que una zona tenga horario de verano.
 */
/**
 * Variante TOLERANTE de `feHoraCitAIso`: devuelve `null` en vez de lanzar
 * cuando la cadena no tiene el formato esperado.
 *
 * POR QUÉ EXISTE
 * `MAPEO_HIS.md` §2.1 lo pide desde el bloque 5 — «el lector del agente debe
 * ser tolerante; el escritor, estricto»— y el lector no lo era. En el catálogo
 * vivo, el **5,7 %** de las citas elaboradas en 30 días (419 de 7.403) tiene
 * un `FE_HORA_CIT` que no se puede interpretar: longitudes 12/13, una fila con
 * `'2026/08/29 1'`, otra con `'31'`.
 *
 * Con el lector estricto bastaba UNA de esas filas dentro de la ventana para
 * que `detectChanges` y `snapshotAppointments` lanzaran, y con ellos se caían
 * las dos direcciones que dependen de leer el HIS: la detección de cambios
 * (HIS → AgenIA) y la reconciliación diaria, que es la última red contra la
 * deriva silenciosa. No se había visto porque el mock local tiene datos
 * limpios — el mismo punto ciego que escondió el `NO_NOMB_PAC varchar(20)`.
 *
 * El escritor sigue usando la versión estricta: escribir una hora que no
 * cumple el formato de la aplicación del hospital sí es inaceptable.
 */
export function feHoraCitAIsoOrNull(
  feHora: string | null | undefined,
  timeZone: string,
): string | null {
  if (!feHora) return null;
  try {
    return feHoraCitAIso(feHora, timeZone);
  } catch {
    return null;
  }
}

/**
 * 🕐 Las formas de `FE_HORA_CIT` que se aceptan al LEER (2026-10-22, pedido del
 * usuario: «"07:10" o "7:10", debe ser flexible y esperar ese tipo de
 * situaciones»). La del hospital es 'YYYY/MM/DD HH:MM'; se toleran los ceros a la
 * izquierda que falten ('7:10', '2026/10/2 7:10'), los segundos y fracciones
 * ('07:10:00.000') y varios espacios en medio. Es la misma cita escrita distinto.
 *
 * Los GUIONES no ('2026-10-22 07:10'): la aplicación del hospital no encuentra
 * esas filas (quedó una así de la prueba de inserción de Fase 0). Leerlas
 * traería a AgenIA citas que el hospital no ve.
 *
 * NO es una hora 'YYYY/MM/DD N' (un número sin «:»): son las fichas por orden de
 * llegada de odontología, psicología o los programas, sin hora (93 de 5.305 en la
 * ventana del 2026-10-21). Leer '1' como la una de la madrugada pondría una cita
 * donde no la hay: se rechaza, como antes (ver `esFichaSinHora`).
 */
const FE_HORA_CIT_LECTURA =
  /^(\d{4})\/(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d{1,7})?)?$/;

/** ¿Es una ficha por orden de llegada ('YYYY/MM/DD N'), sin hora? */
export function esFichaSinHora(feHora: string | null | undefined): boolean {
  return /^\d{4}\/\d{1,2}\/\d{1,2}\s+\d{1,3}$/.test((feHora ?? '').trim());
}

export function feHoraCitAIso(feHora: string, timeZone: string): string {
  const m = FE_HORA_CIT_LECTURA.exec(feHora.trim());
  if (!m) {
    throw new MappingIncompletoError(
      esFichaSinHora(feHora)
        ? `FE_HORA_CIT sin hora: "${feHora}" es una ficha por orden de llegada.`
        : `FE_HORA_CIT con formato inesperado: "${feHora}". Se esperaba 'YYYY/MM/DD HH:MM'.`,
    );
  }
  const [, y, mo, d, h, mi, seg] = m;
  if (seg !== undefined && +seg > 59) {
    throw new MappingIncompletoError(
      `FE_HORA_CIT con una hora que no existe: "${feHora}" (segundos fuera de rango).`,
    );
  }

  // Se parte de interpretar los componentes como si fueran UTC y se corrige
  // con el desfase que esa zona tenía en ese instante.
  const comoUtc = Date.UTC(+y, +mo - 1, +d, +h, +mi);

  // 🚨 El regex comprueba la FORMA, no el RANGO, y `Date.UTC` desborda en
  // silencio: `2026/08/29 99:99` se convertía en el 2 de septiembre, y
  // `2026/13/45 10:00` en el 14 de febrero del año siguiente — seis meses de
  // diferencia, sin un solo error. Sobre la fecha de una cita eso significa
  // reportarle al servidor un cambio en un día que no es, o colocar la cita
  // de un paciente en otra fecha durante la reconciliación.
  //
  // La comprobación de ida y vuelta es la forma barata de exigir el rango:
  // si al reconstruir la fecha no salen los mismos componentes, hubo
  // desbordamiento. Cubre horas y minutos imposibles, meses > 12, días que
  // ese mes no tiene, y el 29 de febrero de un año no bisiesto.
  const reconstruida = new Date(comoUtc);
  if (
    reconstruida.getUTCFullYear() !== +y ||
    reconstruida.getUTCMonth() !== +mo - 1 ||
    reconstruida.getUTCDate() !== +d ||
    reconstruida.getUTCHours() !== +h ||
    reconstruida.getUTCMinutes() !== +mi
  ) {
    throw new MappingIncompletoError(
      `FE_HORA_CIT con una fecha u hora que no existe: "${feHora}". ` +
        `Tiene la forma correcta pero algún componente está fuera de rango.`,
    );
  }

  const desfase = offsetDeZonaMs(new Date(comoUtc), timeZone);
  return new Date(comoUtc - desfase).toISOString();
}

/** Desfase de una zona respecto a UTC, en ms, en un instante dado. */
function offsetDeZonaMs(instante: Date, timeZone: string): number {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(instante);
  const v = (t: string) => Number(partes.find((p) => p.type === t)!.value);
  const local = Date.UTC(
    v('year'),
    v('month') - 1,
    v('day'),
    v('hour') % 24,
    v('minute'),
    v('second'),
  );
  return local - instante.getTime();
}

// ═══════════════════════════════════════════════════════════════════════════
// Disponibilidad (Fase 2): de turnos del HIS a cupos de AgenIA.
//
// El hospital NO guarda cupos: guarda BLOQUES de turno por médico, fecha y
// consultorio (`TURNOS_MEDICOS`, esquema confirmado en el bloque 7), y su
// aplicación calcula los huecos dividiendo el bloque entre la duración de la
// cita y descontando las ya ocupadas. Replicar esa división aquí es lo que
// permite que la agenda de AgenIA SEA la del hospital y no una copia hecha a
// mano que se desincroniza sola.
// ═══════════════════════════════════════════════════════════════════════════

export interface TurnoHis {
  /** `FE_FECH_TUME`, solo la fecha, en hora local del hospital: 'YYYY-MM-DD'. */
  fechaLocal: string;
  /** `FE_HOIN_TUME`, solo la hora: 'HH:MM'. */
  horaInicio: string;
  /** `FE_HOFI_TUME`, solo la hora: 'HH:MM'. */
  horaFin: string;
}

export interface CupoGenerado {
  startTimeIso: string;
  endTimeIso: string;
  /** La misma hora en el formato del HIS — sirve para cruzar con CITAS_MEDICAS. */
  feHoraCit: string;
}

/**
 * Divide un turno en cupos de `duracionMinutos`.
 *
 * Un resto que no alcanza para una cita completa se descarta: media consulta
 * no es un cupo, y ofrecerla haría que el paciente llegue a una hora en la que
 * el médico ya se fue.
 */
export function cuposDelTurno(
  turno: TurnoHis,
  duracionMinutos: number,
  timeZone: string,
): CupoGenerado[] {
  const aMinutos = (hhmm: string): number => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
    if (!m) {
      throw new MappingIncompletoError(
        `Hora de turno con formato inesperado: "${hhmm}". Se esperaba 'HH:MM'.`,
      );
    }
    return +m[1] * 60 + +m[2];
  };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(turno.fechaLocal)) {
    throw new MappingIncompletoError(
      `Fecha de turno con formato inesperado: "${turno.fechaLocal}". Se esperaba 'YYYY-MM-DD'.`,
    );
  }
  if (duracionMinutos <= 0) {
    throw new MappingIncompletoError(
      `Duración de cita inválida: ${duracionMinutos} minutos.`,
    );
  }

  const inicio = aMinutos(turno.horaInicio);
  const fin = aMinutos(turno.horaFin);
  const fecha = turno.fechaLocal.replace(/-/g, '/');

  const cupos: CupoGenerado[] = [];
  for (let t = inicio; t + duracionMinutos <= fin; t += duracionMinutos) {
    const hhmm = (min: number) =>
      `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
    const feHoraCit = `${fecha} ${hhmm(t)}`;
    cupos.push({
      feHoraCit,
      startTimeIso: feHoraCitAIso(feHoraCit, timeZone),
      endTimeIso: feHoraCitAIso(
        `${fecha} ${hhmm(t + duracionMinutos)}`,
        timeZone,
      ),
    });
  }
  return cupos;
}

/**
 * Cuánto dura una cita de ese servicio.
 *
 * El HIS no guarda la duración en ninguna parte (`SERVICIOS` no la tiene): su
 * aplicación usa un valor operativo fijo. Por eso vive en `mappingJson`, con
 * override por servicio — el día que el hospital diga "odontología es de 30
 * minutos" eso es cambiar una fila, no desplegar.
 */
export function duracionDeServicio(
  mapping: AnsermaMapping,
  servicio?: string,
  medico?: string,
): number {
  const porMedico = mapping.duracionPorMedico ?? {};
  const porServicio = mapping.duracionPorServicio ?? {};
  return (
    (medico && porMedico[medico]) ||
    (servicio && porServicio[servicio]) ||
    mapping.duracionMinutos
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Nombre del paciente: AgenIA guarda uno solo, PACIENTES tiene cuatro.
//
// 🚨 ESTO ROMPÍA PRODUCCIÓN. El driver escribía el nombre COMPLETO en
// `NO_NOMB_PAC`, que en el hospital es `varchar(20)` — cualquier nombre de más
// de 20 caracteres (o sea, casi todos) habría reventado el INSERT con el error
// 8152 de SQL Server y el paciente no se habría podido dar de alta. No se vio
// antes porque el mock local declaraba `varchar(60)`.
//
// El mapeo de Fase 0 ya lo decía —"NO_NOMB_PAC (primer nombre)"— y el driver
// lo ignoró. Las otras tres columnas se confirmaron en el bloque 27:
//   NO_NOMB_PAC varchar(20)  primer nombre    (NOT NULL)
//   NO_SGNO_PAC varchar(20)  segundo nombre
//   DE_PRAP_PAC varchar(30)  primer apellido
//   DE_SGAP_PAC varchar(30)  segundo apellido
// ═══════════════════════════════════════════════════════════════════════════

export interface NombrePartido {
  primerNombre: string;
  segundoNombre: string | null;
  primerApellido: string | null;
  segundoApellido: string | null;
}

/** Anchos reales de las columnas en el HIS (bloque 27a). */
const ANCHO = { nombre: 20, apellido: 30 } as const;

/**
 * Parte el `fullName` de AgenIA en las cuatro columnas del HIS.
 *
 * ⚠️ ES UNA HEURÍSTICA, y en un caso es ambigua de verdad. Con tres palabras,
 * "JUAN PEREZ GOMEZ" (un nombre y dos apellidos) y "JUAN CARLOS PEREZ" (dos
 * nombres y un apellido) son indistinguibles sin un diccionario de nombres.
 * Se elige la primera lectura porque en Colombia los dos apellidos son el
 * identificador legal: quien acorta su nombre suele soltar el segundo nombre,
 * no un apellido.
 *
 * La forma de quitarse la ambigüedad de encima es preguntar nombres y
 * apellidos por separado en el chatbot — hoy se pregunta "nombre completo".
 * Mientras eso no cambie, esto es lo mejor que se puede hacer sin inventar.
 */
export function partirNombre(fullName?: string): NombrePartido {
  const partes = (fullName ?? '')
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0);

  if (partes.length === 0) {
    throw new MappingIncompletoError(
      'El paciente no tiene nombre: NO_NOMB_PAC es NOT NULL en PACIENTES.',
    );
  }

  const cortar = (t: string | null, max: number) =>
    t === null ? null : t.slice(0, max);

  // Una sola palabra: solo hay primer nombre. Es lo que tiene el 98% de las
  // historias viejas del hospital (bloque 27b), así que no es un caso raro.
  if (partes.length === 1) {
    return {
      primerNombre: cortar(partes[0], ANCHO.nombre)!,
      segundoNombre: null,
      primerApellido: null,
      segundoApellido: null,
    };
  }

  if (partes.length === 2) {
    return {
      primerNombre: cortar(partes[0], ANCHO.nombre)!,
      segundoNombre: null,
      primerApellido: cortar(partes[1], ANCHO.apellido),
      segundoApellido: null,
    };
  }

  if (partes.length === 3) {
    return {
      primerNombre: cortar(partes[0], ANCHO.nombre)!,
      segundoNombre: null,
      primerApellido: cortar(partes[1], ANCHO.apellido),
      segundoApellido: cortar(partes[2], ANCHO.apellido),
    };
  }

  // Cuatro o más: dos nombres y dos apellidos, que es la forma canónica. Lo
  // que sobre se pega al segundo apellido — los apellidos compuestos ("DE LA
  // CRUZ") son más frecuentes que los nombres de tres palabras.
  return {
    primerNombre: cortar(partes[0], ANCHO.nombre)!,
    segundoNombre: cortar(partes[1], ANCHO.nombre),
    primerApellido: cortar(partes[2], ANCHO.apellido),
    segundoApellido: cortar(partes.slice(3).join(' '), ANCHO.apellido),
  };
}

/**
 * Reparte nombres y apellidos que el paciente YA separó, sin adivinar nada.
 *
 * Es el camino bueno: el chatbot pregunta nombres y apellidos en dos pasos, y
 * la frontera —la parte imposible de deducir— la pone quien sí la sabe.
 * `partirNombre` sigue existiendo para los pacientes anteriores al cambio y
 * para los que no entran por WhatsApp.
 */
export function partirNombreDado(
  nombres: string,
  apellidos?: string,
): NombrePartido {
  const trozos = (t: string | undefined) =>
    (t ?? '')
      .trim()
      .split(/\s+/)
      .filter((x) => x.length > 0);

  const n = trozos(nombres);
  const a = trozos(apellidos);

  if (n.length === 0) {
    throw new MappingIncompletoError(
      'El paciente no tiene nombre: NO_NOMB_PAC es NOT NULL en PACIENTES.',
    );
  }

  // Lo que sobre de cada lado se pega al último campo de ese lado: un nombre
  // de tres palabras no se puede tirar, y un apellido compuesto tampoco.
  return {
    primerNombre: n[0].slice(0, ANCHO.nombre),
    segundoNombre:
      n.length > 1 ? n.slice(1).join(' ').slice(0, ANCHO.nombre) : null,
    primerApellido: a.length > 0 ? a[0].slice(0, ANCHO.apellido) : null,
    segundoApellido:
      a.length > 1 ? a.slice(1).join(' ').slice(0, ANCHO.apellido) : null,
  };
}
