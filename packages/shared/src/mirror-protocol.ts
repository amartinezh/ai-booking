/**
 * Contrato canónico del protocolo /mirror/* — el motor genérico de espejo de
 * citas con HIS externos (ver docs/PLAN_ESPEJO_HOSPITAL.md). Vive en
 * @agenia/shared porque tanto `apps/api` (módulo mirror) como
 * `apps/mirror-agent` (el agente on-premise, cualquier driver) hablan
 * exactamente este mismo JSON — un solo lugar evita que el contrato derive
 * entre los dos lados con el tiempo.
 *
 * Nada aquí debe referenciar un HIS específico (nombre de tabla, formato de
 * fecha de un proveedor) — eso vive exclusivamente en cada driver.
 */

export type CanonicalEntityType =
  | 'SLOT'
  | 'DOCTOR'
  | 'APPOINTMENT'
  | 'PATIENT'
  | 'SERVICE'
  | 'EPS';

export type CanonicalOp = 'INSERT' | 'UPDATE' | 'DELETE';

// ── POST /mirror/handshake ──────────────────────────────────────────────────

export interface HandshakeInput {
  driverVersion: string;
  /** Reloj del agente al momento del handshake, ISO-8601 UTC. */
  agentClockIso: string;
  /** Qué archivo corre el agente (ver `AgentVersionInfo`). Un agente anterior al 2026-10-29 no lo manda. */
  agentVersion?: AgentVersionInfo;
}

/**
 * 🏷️ Con qué versión corre el agente (2026-10-29). El agente se actualiza a mano en
 * el servidor del hospital y el servidor no tenía cómo saber cuándo quedó instalada
 * una actualización: solo veía la hora del último latido.
 */
export interface AgentVersionInfo {
  /**
   * Huella del archivo que corre: sha256 en hexadecimal, la misma que se publica al
   * compilarlo (el agente manda los primeros 12 caracteres). Identifica el archivo
   * exacto, aunque se haya compilado con cambios sin commit.
   */
  sha256: string;
  /** Commit corto con que se compiló, si se compiló dentro del repositorio. */
  commit?: string | null;
  /** Había cambios sin commit al compilar: el commit es solo el punto de partida. */
  dirty?: boolean;
  /** Cuándo se compiló, ISO-8601 UTC. */
  builtAtIso?: string | null;
}

export interface HandshakeResult {
  ok: boolean;
  serverTimeIso: string;
  clockSkewMs: number;
  driverKey: string;
  driverConfig: unknown;
  mappingVersion: number;
  mappingJson: unknown;
  pushEnabled: boolean;
  pullEnabled: boolean;
}

// ── GET /mirror/events ──────────────────────────────────────────────────────

/**
 * Contexto que el SERVIDOR resuelve antes de entregar un evento de cita.
 *
 * POR QUE HACE FALTA
 * El trigger serializa la fila de `Appointment` tal cual, y esa fila no tiene
 * ni la hora, ni el médico, ni el servicio: eso vive en `ScheduleSlot`. El
 * evento llegaba al driver con cuatro UUIDs de AgenIA y nada más — imposible
 * construir con eso el INSERT que el HIS exige.
 *
 * Se resuelve al ENTREGAR y no en el trigger a propósito: el trigger corre
 * dentro de la transacción de escritura del paciente y tiene que seguir siendo
 * tonto y rápido. Aquí, en cambio, hay tiempo para hacer los joins y consultar
 * la homologación.
 *
 * ⚠️ Consecuencia de resolverlo tarde: refleja el estado ACTUAL, no el del
 * momento de la captura. Para un alta es lo correcto. Para una cancelación,
 * si el cupo cambiara de hora entre la captura y la entrega, el driver vería
 * la hora nueva — hoy AgenIA no mueve la hora de un cupo existente, pero el
 * día que lo haga, esto hay que capturarlo en el trigger.
 */
export interface OutboxEventContext {
  /** Inicio y fin del cupo, UTC ISO-8601. El driver convierte a la zona del hospital. */
  startTimeIso?: string;
  endTimeIso?: string;

  /** Documento del paciente. No necesita homologación: es la clave que el HIS usa. */
  patientDocument?: string;
  patientFullName?: string;
  /**
   * Nombres y apellidos por separado, tal como los dio el paciente. Van además
   * de `patientFullName` porque el HIS los guarda en columnas propias y
   * deducir la frontera desde el nombre completo es adivinar. Ausentes en los
   * pacientes anteriores al cambio: ahí el driver cae a su heurística.
   */
  patientNombres?: string;
  patientApellidos?: string;
  /** ISO-8601. El HIS los exige NOT NULL al dar de alta un paciente nuevo. */
  patientBirthDateIso?: string;
  patientGender?: string;
  /** 'SUBSIDIADO' | 'CONTRIBUTIVO'. Junto al NIT decide el convenio. */
  patientRegime?: string;

  /** NIT de la EPS. Tampoco se homologa: el driver deriva el convenio de aquí. */
  epsNit?: string;
  epsName?: string;

  /** Claves del HIS resueltas vía MirrorEntityMap. */
  doctorExternalKey?: string;
  serviceExternalKey?: string;

  /**
   * Cupo ANTERIOR de un reagendamiento. AgenIA lo modela moviendo
   * `scheduleSlotId` en la misma fila, así que sin esto el driver no sabría
   * qué cita borrar en el HIS: solo vería la nueva. El trigger conserva la
   * fila previa y aquí se resuelve igual que la actual.
   */
  previousStartTimeIso?: string;
  previousDoctorExternalKey?: string;

  /**
   * Homologaciones que faltaron. **Si trae algo, el evento NO es aplicable**:
   * el motor lo rechaza sin llamar al driver. Escribir una cita a medias en el
   * HIS es el riesgo #1 de la tabla de riesgos del plan — mejor un fallo
   * explícito que una cita sin médico en la agenda del hospital.
   */
  missingMappings?: string[];
}

export interface OutboxEventDto {
  /** BigInt serializado como string — JSON no representa int64 con precisión. */
  seq: string;
  eventId: string;
  entityType: CanonicalEntityType;
  entityId: string;
  op: CanonicalOp;
  /** La fila cruda tal como la serializó el trigger (NEW en alta, OLD en baja). */
  payload: unknown;
  /**
   * Datos que la fila cruda no tiene y el driver necesita. Presente solo en
   * eventos de APPOINTMENT; el resto de entidades aún no se espeja (Fase 2+).
   */
  context?: OutboxEventContext;
  createdAt: string;
}

// ── POST /mirror/ack ─────────────────────────────────────────────────────────

/**
 * Un evento que el agente no pudo aplicar, con el MOTIVO.
 *
 * `failedSeqs` solo llevaba el número: el motivo (el rechazo del HIS, el dato
 * que faltaba) se quedaba en el journal de la VM del hospital, y saber por qué
 * un evento cayó a dead-letter exigía entrar por SSH. Ver
 * docs/PLAN_RASTREO_PACIENTE.md §8 #4.
 */
export interface AckFailure {
  seq: string;
  /** Mensaje del driver o excepción capturada. El servidor lo trunca. */
  error: string;
  /**
   * `true` cuando el HIS RECHAZÓ la cita de forma definitiva: la hora ya está
   * tomada o se cruza con otra cita del mismo médico. Reintentarla no cambia el
   * resultado. Campo ADITIVO (docs/PLAN_AGENDA_HUECOS.md, H10/H11): un servidor
   * que aún no lo conoce lo ignora y cuenta el intento como cualquier fallo.
   */
  rechazoDelHis?: boolean;
}

export interface AckInput {
  /** Los `seq` (como string) que el agente aplicó con éxito hacia el HIS. */
  seqs: string[];
  /**
   * `seq` que el agente intentó aplicar y el HIS rechazó (constraint, dato
   * faltante...). El servidor lleva la cuenta de intentos y pasa a
   * dead-letter tras el máximo — ver plan §6 capa 4. NO se descartan: quedan
   * pendientes (sin ack) hasta agotar los reintentos.
   */
  failedSeqs?: string[];
  /**
   * Los mismos fallos de `failedSeqs`, CON su motivo. Campo ADITIVO y opcional:
   * un agente antiguo que no lo manda sigue funcionando (el servidor cuenta el
   * intento igual, solo que sin motivo), y un servidor antiguo lo ignora
   * (no hay validación estricta de campos). Por eso el agente sigue mandando
   * también `failedSeqs`: mientras convivan versiones, esa es la lista que
   * ambos entienden. Un `seq` presente aquí pero no en `failedSeqs` cuenta como
   * fallido igualmente.
   */
  failures?: AckFailure[];
  /**
   * `seq` que el agente NO va a aplicar nunca con la versión de driver que
   * corre — por ejemplo un `entityType` que ese driver no espeja. Son
   * distintos de `failedSeqs`: reintentarlos no cambia el resultado.
   *
   * Tratarlos como fallo era un defecto real: cada reserva de cita genera
   * también un evento SLOT (el cupo pasa a ocupado), el driver de Anserma no
   * espeja SLOT, y ese evento quemaba sus diez intentos hasta dead-letter. A
   * la décima cita el monitor quedaba en DOWN permanente por una decisión de
   * diseño, y una alerta que siempre está roja es una alerta que nadie mira.
   *
   * El servidor los marca entregados y deja constancia en SyncAudit con
   * outcome SKIPPED — no es un descarte silencioso.
   */
  skippedSeqs?: string[];
}

export interface AckResult {
  acknowledged: number;
}

// ── POST /mirror/changes ────────────────────────────────────────────────────

/**
 * Evento ya canonicalizado por el driver — el agente hizo toda la traducción
 * antes de subirlo. Los campos de `payload` son opcionales porque no todos
 * los eventos son cancelaciones ni todos los HIS capturan lo mismo.
 */
export interface CanonicalChangeEvent {
  eventId: string; // idempotencia — generado por el AGENTE, no por el HIS
  entityType: CanonicalEntityType;
  op: CanonicalOp | 'CANCEL' | 'ATTENDANCE';
  occurredAtIso: string; // UTC — el driver ya hizo la conversión de zona horaria
  payload: {
    // Identidad homologada (resuelta por el driver vía su MirrorMap)
    agenIAAppointmentId?: string;
    agenIAPatientId?: string;
    agenIADoctorId?: string;
    agenIAScheduleSlotId?: string;
    // Datos mínimos para crear/actuar cuando el evento viene sin homologar aún
    startTimeIso?: string;
    endTimeIso?: string;
    patientDocument?: string;
    // Alta mínima de paciente: varios HIS exigen que el paciente exista antes
    // de aceptar la cita, y con campos NOT NULL (el de Anserma pide nacimiento
    // y sexo). Si el driver tiene que crearlo, los necesita aquí.
    patientFullName?: string;
    /** La frontera nombres/apellidos, cuando el paciente la dio explícitamente. */
    patientNombres?: string;
    patientApellidos?: string;
    patientBirthDateIso?: string;
    patientGender?: string;
    /**
     * Teléfono del TITULAR tal como lo tiene el HIS, sin normalizar (el servidor lo
     * hace). Lo trae el driver en las citas que nacen en el hospital para que AgenIA
     * pueda dar de alta al paciente y mandarle el recordatorio
     * (docs/PLAN_ALTA_EN_CALIENTE.md, D1). NUNCA el del acompañante: ese teléfono es
     * de un tercero y solo lo usan los avisos masivos, que es otra decisión (D2).
     */
    patientPhone?: string;
    /** Régimen: la misma EPS tiene convenios distintos según cuál sea. */
    patientRegime?: string;
    /** NIT de la EPS: de aquí sale el convenio de facturación. */
    epsNit?: string;
    epsName?: string;
    doctorExternalKey?: string;
    serviceExternalKey?: string;
    attendanceStatus?: string;
    /** Estado de la cita en AgenIA: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED'. */
    status?: string;
    /**
     * Canal donde se agendó la cita en AgenIA (`Appointment.origin`):
     * 'WHATSAPP' | 'TELEGRAM' | 'MANUAL' | 'MIRROR'. El driver lo usa para
     * marcar la cita en el HIS con el canal correcto. Ausente en servidores
     * anteriores: el driver cae a la marca de WhatsApp.
     */
    origin?: string;
    /** Cupo anterior, cuando el evento es un reagendamiento. */
    previousStartTimeIso?: string;
    previousDoctorExternalKey?: string;
    cancelReason?: string;
    cancelObservations?: string;
    /**
     * 🗓️ Solo en las ALTAS que vienen del hospital (2026-10-29): ¿la hora caía
     * dentro de un turno disponible del médico cuando el agente vio aparecer la
     * cita? `false` = nació fuera de la agenda del médico: el hospital crea así
     * citas «temporales» para guardar cupos que maneja a mano (Nueva EPS). AgenIA
     * no les envía recordatorio. Ausente —agente anterior, o no se pudo leer— =
     * como siempre.
     */
    dentroDelTurno?: boolean;
    /**
     * 🔄 Solo en la cancelación y la asistencia que salen porque el hospital le
     * dio la misma hora del médico a OTRO paciente (2026-12-27). El servidor
     * cancela o anota la asistencia solo si la cita de AgenIA en esa hora es del
     * paciente de `patientDocument`, y en la cancelación no libera el cupo: la
     * hora sigue ocupada en el hospital y el alta de la nueva cita llega después.
     * Ausente (agente anterior, o cualquier otro cambio) = como siempre.
     */
    otroPacienteEnLaHora?: boolean;
  };
}

export interface ChangesInput {
  events: CanonicalChangeEvent[];
}

export interface ChangesResult {
  applied: number;
  skipped: number; // ya aplicados antes (idempotencia) — no es un error
  conflicts: number;
  /**
   * Eventos que NO se pudieron aplicar.
   *
   * Existe porque su ausencia hacía invisible el peor tipo de fallo. El
   * servidor atrapaba la excepción, dejaba una fila ERROR en `SyncAudit` y
   * devolvía 200 con `applied+skipped+conflicts` — un lote entero podía
   * fracasar y el agente lo leía como éxito. Como el cursor de detección es
   * una FOTO, no una marca de tiempo, avanzarlo significa que ese cambio no
   * se vuelve a ver nunca: se pierde en silencio hasta la reconciliación
   * diaria.
   *
   * No hace el evento reintentable —eso el modelo de instantánea no lo
   * permite— pero sí lo hace VISIBLE, que es la diferencia entre un problema
   * y un problema que nadie sabe que tiene.
   */
  errors: number;
}

// ── POST /mirror/heartbeat ──────────────────────────────────────────────────

export interface HeartbeatInput {
  lagMs?: number;
  localQueueDepth?: number;
  recentErrors?: number;
  detail?: string;
  /**
   * Salud de la conexión con el HIS, medida por el driver justo antes de
   * mandar el latido.
   *
   * Sin esto, "el agente respira" y "el agente puede hablar con el HIS" eran
   * indistinguibles desde el servidor: el 2026-08-31 el agente latía puntual
   * mientras fallaba el 100 % de sus escrituras. `healthCheck()` existía en el
   * contrato del driver desde la Fase 1 y no lo invocaba nadie.
   */
  hisReachable?: boolean;
  hisDetail?: string;
  /**
   * ¿El driver activo implementa la consulta en vivo (`PatientLookupCapableDriver`)?
   *
   * Sin esto el servidor no puede distinguir "el agente está ocupado" de "este
   * agente nunca va a contestar" (un driver sin la capacidad, o un agente
   * anterior a ella), y el funcionario esperaría los 30 s de la pantalla para
   * recibir un error genérico. Con esto, la pantalla lo dice antes de encolar.
   */
  lookupCapable?: boolean;
  /** La versión que corre (también va en el handshake); el servidor anota cuando cambia. */
  agentVersion?: AgentVersionInfo;
  /**
   * El último error del bucle del resumen de la atención (2026-11-19), o `null`
   * si su última vuelta salió bien. Sin esto el error solo quedaba en la consola
   * del agente, en la máquina del hospital, y la alerta «la lectura se detuvo»
   * no podía decir por qué. Un agente anterior no lo manda (`undefined`).
   */
  attentionSummaryError?: string | null;
}

// ── POST /mirror/reconcile ──────────────────────────────────────────────────

/**
 * Una cita vigente del HIS, tal como el agente la ve. Es la unidad de la capa
 * 5 del plan (§6): la única defensa que detecta DERIVA SILENCIOSA — los casos
 * en que todo pareció ir bien y aun así los dos sistemas no coinciden.
 *
 * Viaja por HTTPS saliente como todo lo demás: el HIS no es alcanzable desde
 * la nube por diseño, así que la nube no puede mirarlo por su cuenta.
 */
export interface HisAppointmentSnapshot {
  doctorExternalKey: string;
  /** Hora de inicio en UTC. La conversión desde la hora local del HIS la hace el driver. */
  startTimeIso: string;
  patientDocument?: string;
  /**
   * Servicio de la cita en el HIS (2026-10-15). Con él la reconciliación corrige
   * el servicio del cupo en AgenIA y decide qué citas pedir (`toImport`).
   * Opcional: un agente anterior no lo manda y entonces no se corrige ni se pide
   * nada.
   */
  serviceExternalKey?: string;
}

/** Una cita concreta del HIS: su médico y su hora de inicio en UTC. */
export interface HisAppointmentKey {
  doctorExternalKey: string;
  startTimeIso: string;
}

export interface ReconcileInput {
  fromIso: string;
  toIso: string;
  appointments: HisAppointmentSnapshot[];
}

export interface ReconcileResult {
  inAgenIA: number;
  inHis: number;
  missingInHis: string[];
  missingInAgenIA: string[];
  inSync: boolean;
  /**
   * 🩺 Citas del HIS que AgenIA quiere y no tiene (2026-10-15): de un médico
   * homologado, de un servicio ACTIVO en AgenIA y sin cita vigente en su cupo.
   * Son, sobre todo, las que el hospital agendó antes de que su médico se
   * homologara: la detección de cambios solo ve las altas NUEVAS, así que sin
   * esto nunca entrarían. El agente las vuelve a leer y las sube como altas
   * (`AppointmentImportCapableDriver`). Opcional: un servidor anterior no lo manda.
   */
  toImport?: HisAppointmentKey[];
}

// ── GET /mirror/rural-zone/state · POST /mirror/rural-zone ─────────────────
//
// 🌾 Sábados solo para la zona rural (2026-11-19). El agente manda, una vez al
// día y solo si la clínica encendió la regla, los documentos de los pacientes
// que el HIS tiene con zona de residencia rural. Solo el documento: ni nombre,
// ni dirección, ni barrio. Va en lotes (la API admite 1 MB por petición); todos
// los lotes de un envío llevan el mismo `inicioIso` y el último dice `ultimo:
// true`: entonces el servidor borra lo que no vino. Si el envío se corta a la
// mitad, la lista anterior sigue en pie hasta el siguiente envío completo.

/** Qué le dice el servidor al agente antes de leer el HIS. */
export interface ZonaRuralEstado {
  /** true si la clínica encendió «Sábados: solo zona rural». */
  pedir: boolean;
  /** Cuándo terminó el último envío completo (ISO), o null. */
  ultimaIso: string | null;
}

export interface ZonaRuralLoteInput {
  /** El mismo para todos los lotes de un envío: cuando empezó (ISO). */
  inicioIso: string;
  /** Documentos de pacientes con zona rural, tal como los tiene el HIS. */
  documentos: string[];
  /** true en el último lote del envío. */
  ultimo: boolean;
}

export interface ZonaRuralLoteResult {
  /** Documentos válidos de este lote que quedaron en la lista. */
  aceptados: number;
  /** La clínica no tiene la regla encendida: no se guardó nada. */
  ignorado?: boolean;
  /** Solo en el último lote: cuántos documentos tiene la lista ahora. */
  total?: number;
  /** Solo en el último lote: el envío vino vacío y se conservó la lista anterior. */
  conservada?: boolean;
}

export const LIMITES_ZONA_RURAL = {
  /** Documentos por lote que manda el agente. */
  LOTE: 5000,
  /** Lo más que acepta el servidor por lote. */
  MAX_LOTE: 10000,
  /** Cada cuánto, como mucho, se vuelve a mandar la lista completa. */
  CADA_MS: 20 * 60 * 60 * 1000,
  /** Un envío más viejo que esto ya no se acepta (el agente empieza otro). */
  MAX_DURACION_ENVIO_MS: 6 * 60 * 60 * 1000,
} as const;

// ── POST /mirror/catalog ────────────────────────────────────────────────────

/**
 * Una entrada del catálogo del HIS: un médico, un servicio.
 *
 * ═══ Por qué existe este endpoint ═══
 * `MirrorEntityMap` dice qué médico de AgenIA es cuál del hospital, y sin esas
 * filas no se genera un solo cupo ni sale ni entra una sola cita. Nadie las
 * escribía: cinco piezas del motor la leen y ninguna la produce.
 *
 * No se puede resolver desde el servidor porque **la API no alcanza el HIS**
 * (plan §4.1): solo el agente lo ve. Así que el catálogo viaja igual que la
 * agenda — lo lee el agente, lo sube, y aquí se guarda.
 *
 * ⚠️ Se guarda como CANDIDATO, no como equivalencia. Un médico del hospital
 * que todavía no se ha emparejado con uno de AgenIA no es una homologación a
 * medias: es una fila de catálogo esperando que alguien la mire. Meterla en
 * `MirrorEntityMap` con el id de AgenIA vacío rompería las dos restricciones
 * únicas que esa tabla tiene bien puestas.
 */
export interface HisCatalogEntry {
  /** Clave del HIS. Opaca para el motor: solo el driver la interpreta. */
  externalKey: string;
  /** Etiqueta legible, para poder emparejar y diagnosticar sin abrir su base. */
  label: string;
  /**
   * Datos extra que el driver considere útiles para emparejar, ya
   * normalizados por él. El motor NO los interpreta: los guarda y se los
   * enseña a quien decide. Para Anserma: `cedula`, `cargo`, `activo`.
   *
   * La cédula viaja porque es la clave de homologación de los médicos
   * (MAPEO_HIS.md §2.2) — pero es un dato personal, así que solo viaja la de
   * los profesionales que el hospital agenda, nunca la de un paciente.
   */
  extra?: Record<string, string>;
}

/**
 * Cada envío es el catálogo COMPLETO de ese tipo, no un incremento.
 *
 * Igual que la agenda: el servidor marca como visto lo que llega y deja de
 * proponer lo que ya no está. El conjunto de médicos con turnos futuros se
 * mueve día a día (30 en una corrida, 25 al día siguiente — bloque 30/32), así
 * que un incremento obligaría a adivinar qué desapareció.
 */
export interface CatalogInput {
  kind: 'DOCTOR' | 'SERVICE';
  entries: HisCatalogEntry[];
}

export interface CatalogResult {
  kind: 'DOCTOR' | 'SERVICE';
  /** Entradas nuevas, que nadie había visto antes. */
  created: number;
  /** Entradas que ya estaban y se refrescaron (etiqueta o extras cambiados). */
  updated: number;
  /** Entradas que estaban y el HIS ya no reporta. NO se borran: ver abajo. */
  vanished: number;
  /** De las que hay, cuántas ya tienen equivalencia en MirrorEntityMap. */
  homologated: number;
}

// ── POST /mirror/availability ───────────────────────────────────────────────

/**
 * Un hueco de la agenda del hospital, ya canonicalizado por el driver.
 *
 * La disponibilidad del HIS no son filas: son BLOQUES de turno que su
 * aplicación divide. El driver hace esa misma división y sube la rejilla ya
 * calculada, marcando qué está vendido. Así la agenda de AgenIA es la del
 * hospital y no una copia hecha a mano que se desincroniza sola.
 */
export interface HisSlotSnapshot {
  doctorExternalKey: string;
  startTimeIso: string;
  endTimeIso: string;
  /** `true` si el HIS ya tiene una cita en ese hueco. */
  occupied: boolean;
}

/**
 * Se sube por sub-ventanas (típicamente un día) y cada envío es la rejilla
 * COMPLETA de esa sub-ventana: el servidor borra los cupos que ya no estén.
 * Enviarlo por páginas parciales obligaría a guardar estado a medio camino;
 * por día, cada petición se basta sola.
 */
export interface AvailabilityInput {
  fromIso: string;
  toIso: string;
  slots: HisSlotSnapshot[];
}

export interface AvailabilityResult {
  /** 'SHADOW' calcula y reporta sin escribir nada. */
  mode: 'OFF' | 'SHADOW' | 'ON';
  created: number;
  updated: number;
  removed: number;
  /**
   * Cupos que el hospital ya no tiene pero que NO se pueden borrar porque
   * cargan citas canceladas (historia clínica sostenida por la llave foránea).
   * Se cierran en vez de eliminarse: AgenIA deja de ofrecerlos igual.
   */
  retired: number;
  /**
   * Cupos sin cita viva cuya hora de FIN no coincidía con la del hospital y se
   * corrigió (p. ej. una agenda que pasó de 20 a 30 min: el barrido empareja
   * por hora de inicio y el fin quedaba con la duración vieja). Opcional: una
   * API anterior no lo devuelve.
   */
  resized?: number;
  /** Cupos del HIS cuyo médico no está homologado, o no tiene servicio. */
  skipped: string[];
  /**
   * Cupos que el hospital ya no tiene en su agenda pero que en AgenIA tienen
   * una cita viva. NO se tocan: son un paciente con cita a una hora en la que
   * su médico ya no atiende, y eso lo resuelve una persona.
   */
  conflicts: string[];
}

// ── GET /mirror/notice-requests · POST /mirror/notice-roster ────────────────
//
// Avisos masivos, Fase 2 (fuente espejo) — EXCLUSIVO del driver
// cnt-sanvicente-anserma. Ver
// docs/drivers/cnt-sanvicente-anserma/PLAN_AVISOS_MASIVOS.md §5.
//
// A diferencia de todo lo demás en este archivo, este par de endpoints NO es
// un contrato genérico que cualquier driver deba implementar: es opt-in. Un
// driver que no atiende avisos masivos simplemente nunca responde a
// `GET /mirror/notice-requests` (no hay ninguna petición pendiente para él,
// porque el motor genérico ni siquiera sabe crear una si el tenant no tiene
// la Llave 3 encendida). Por eso estos tipos NO se agregan a `HisDriver`
// (`apps/mirror-agent/src/core/driver.interface.ts`): viven aparte, y el
// agente los usa con una comprobación estructural de "¿este driver sabe
// hacer esto?", no con un método obligatorio que todo driver futuro tendría
// que stub-ear sin necesitarlo.
//
// BAJO DEMANDA, NO RÉPLICA CONTINUA: los teléfonos del HIS solo viajan cuando
// hay una cancelación real que comunicar — nunca una copia permanente de los
// contactos de la agenda.

/**
 * Una cita del HIS, tal como la ve el agente, para poblar un lote de avisos.
 * Es la contraparte de `HisAppointmentSnapshot` (reconciliación) pero con
 * datos de CONTACTO — la única vía por la que un teléfono del HIS sale hacia
 * la nube en todo este protocolo, y solo cuando el tenant pidió exactamente
 * esta ventana para este médico.
 */
export interface HisNoticeCandidate {
  doctorExternalKey: string;
  serviceExternalKey?: string;
  /** UTC. La conversión desde la hora local del HIS la hace el driver. */
  startTimeIso: string;
  patientDocument: string;
  patientFullName?: string;
  /** DE_TELE_PAC (u homólogo) tal como está en el HIS. Se normaliza en el servidor. */
  patientPhone?: string;
  /**
   * DE_TELE_ACOM_PAC (u homólogo) — fuente secundaria explícita (§3.4/J.5):
   * rescata ~41 % de quienes no tienen celular propio. El servidor solo lo
   * usa cuando `patientPhone` falta o no normaliza, y SIEMPRE lo marca
   * (`MassNoticeRecipient.phoneIsCompanion`) para que la pantalla lo
   * etiquete — nunca en silencio.
   */
  companionPhone?: string;
}

/** Una petición pendiente, tal como la ve el agente al hacer polling. */
export interface NoticeRequestDto {
  requestId: string;
  doctorExternalKey: string;
  fromIso: string;
  toIso: string;
}

export interface NoticeRosterInput {
  requestId: string;
  candidates: HisNoticeCandidate[];
}

export interface NoticeRosterResult {
  requestId: string;
  /** Candidatos que se escribieron como MassNoticeRecipient del lote. */
  applied: number;
  /**
   * `true` si `candidates` traía más de `maxDestinatariosPorLote` y se
   * truncó — nunca en silencio: el servidor SIEMPRE lo dice, y la pantalla
   * lo muestra (§5: "si se pasa, se responde truncado y se dice en la
   * pantalla — nunca se recorta en silencio").
   */
  truncated: boolean;
}

// ── Consulta en vivo al HIS (rastreo de paciente, Fase 2) ────────────────────
//
// docs/PLAN_RASTREO_PACIENTE.md §7. Un funcionario que investiga una cita
// necesita saber qué tiene el HIS AHORA, y la API no alcanza al HIS (plan del
// espejo §4.1): la respuesta viaja por el agente. Mismo patrón que los avisos
// masivos (`NoticeRequestDto`): el agente pregunta si hay peticiones, las
// resuelve una a una y contesta.
//
// Es una capacidad OPT-IN del driver (`PatientLookupCapableDriver`) y de la
// organización (`HospitalMirrorConfig.lookupEnabled`): un hospital cuyo driver
// no la implemente no tiene que saber que existe.

/** `BY_DOCUMENT`: "¿qué citas tiene este documento?". `BY_SLOT`: "¿quién tiene este cupo?". */
export type HisLookupKind = 'BY_DOCUMENT' | 'BY_SLOT';

/** Un cupo del HIS: médico (su clave en el HIS) y hora de inicio en UTC. */
export interface HisLookupSlot {
  doctorExternalKey: string;
  startTimeIso: string;
}

/**
 * Una petición pendiente, tal como la ve el agente al hacer polling.
 *
 * `BY_SLOT` NO lleva el documento del paciente a propósito: quién ocupa un
 * cupo se pregunta sin decir a quién se busca, y la comparación con el
 * paciente la hace el servidor al recibir la respuesta. Así el documento de un
 * paciente solo viaja hacia el hospital cuando se le pregunta POR ese
 * documento.
 */
export interface HisLookupRequestDto {
  requestId: string;
  kind: HisLookupKind;
  /** `BY_DOCUMENT`: el documento tal cual y, si difiere, sin ceros a la izquierda (1 o 2). */
  patientDocuments?: string[];
  /** `BY_DOCUMENT`: ventana de fechas. */
  fromIso?: string;
  toIso?: string;
  /** `BY_SLOT`: de 1 a `LIMITES_CONSULTA_HIS.maxCupos` cupos. */
  slots?: HisLookupSlot[];
}

/** Estado de una cita en el HIS, ya traducido por el driver. */
export type HisLookupStatus = 'SCHEDULED' | 'ATTENDED' | 'NO_SHOW' | 'OTHER';

export interface HisLookupAppointment {
  doctorExternalKey: string;
  /** UTC. La conversión desde la hora local del HIS la hace el driver. */
  startTimeIso: string;
  serviceExternalKey?: string;
  /** Documento tal como está en el HIS. El servidor decide qué se guarda de él. */
  patientDocument: string | null;
  status: HisLookupStatus;
}

export interface HisLookupResultInput {
  requestId: string;
  appointments: HisLookupAppointment[];
  /** El driver recortó el resultado al tope de filas: nunca en silencio. */
  truncated?: boolean;
  /**
   * Cupos en los que el HIS tiene filas cuya hora NO se puede interpretar, y que por
   * eso no van en `appointments`.
   *
   * Por qué existe: la consulta por cupo compara la hora con `=`, y el hospital guarda
   * parte de las horas en un formato que no cumple `'YYYY/MM/DD HH:MM'`
   * (`MAPEO_HIS.md` §2.1). Esas filas no coinciden, el cupo llega vacío y la pantalla
   * concluía «el HIS no tiene ninguna cita en ese cupo»: un falso negativo. Con esto el
   * servidor sabe distinguir «no hay nada» de «hay algo que no se pudo leer».
   */
  unreadableSlots?: {
    doctorExternalKey: string;
    startTimeIso: string;
    /** Cuántas filas ilegibles hay en ese médico y ese día. */
    count: number;
  }[];
  /** El driver no pudo resolverla (HIS caído, timeout…). Se le muestra al usuario. */
  error?: string;
  /** Este driver no implementa la consulta en vivo. */
  unsupported?: boolean;
}

export interface HisLookupResultOutput {
  requestId: string;
  /** `false` si la petición ya no estaba pendiente (reintento del agente): idempotente. */
  stored: boolean;
}
