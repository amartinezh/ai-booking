import type {
  CatalogoClinico,
  RenglonCatalogo,
  CampoPlantillaResumen,
  CanonicalChangeEvent,
  HisAppointmentKey,
  HisAppointmentSnapshot,
  HisCatalogEntry,
  HisLookupAppointment,
  HisLookupRequestDto,
  HisNoticeCandidate,
  CronicosInput,
  HistoriaClinicaHis,
  ResumenAtencionHis,
} from '@agenia/shared';

/**
 * Contrato que todo driver implementa — ver docs/PLAN_ESPEJO_HOSPITAL.md §1.4.
 * El motor genérico (engine.ts) SOLO conoce esta interfaz: nunca importa
 * nada de un driver concreto, ni sabe qué esquema de tablas hay detrás.
 */

/** Payload de configuración propio del driver — viene de HospitalMirrorConfig.driverConfig, sin interpretar por el motor. */
export type DriverConnectionConfig = Record<string, unknown>;

/** Cursor opaco de detección de cambios — cada driver decide su forma (timestamp, versión de Change Tracking, hash de snapshot...). El motor solo lo persiste y se lo devuelve tal cual. */
export type DriverCursor = unknown;

export interface CanonicalSlot {
  doctorExternalKey: string;
  startTimeIso: string;
  endTimeIso: string;
  serviceExternalKey?: string;
  /**
   * `true` si el HIS ya tiene una cita en ese hueco.
   *
   * Viaja en el mismo viaje que el cupo, y no en una segunda consulta, porque
   * entre "traer la rejilla" y "marcar lo ocupado" cabe una ventana en la que
   * AgenIA ofrecería una hora que el hospital acaba de vender.
   */
  occupied?: boolean;
}

export type CatalogKind = 'CONVENIO' | 'EPS' | 'TIPO_DOCUMENTO' | 'SERVICIO';

export interface DriverResult {
  success: boolean;
  message?: string;
  /**
   * `true` cuando el evento no se aplicó porque este driver NO lo soporta, y
   * no porque algo fallara. La diferencia importa: un fallo se reintenta y
   * acaba en dead-letter con alerta; esto no se reintenta nunca, porque la
   * respuesta va a ser la misma hasta que se despliegue otro driver.
   */
  unsupported?: boolean;
  /**
   * `true` cuando el HIS rechazó la cita de forma definitiva (la hora ya está
   * tomada o se cruza con otra cita del mismo médico). Viaja en el acuse para
   * que el servidor deje de reintentarla y el bot le ofrezca otra hora al
   * paciente (docs/PLAN_AGENDA_HUECOS.md, H10/H11).
   */
  rechazoDelHis?: boolean;
}

export interface DetectChangesResult {
  events: CanonicalChangeEvent[];
  nextCursor: DriverCursor;
}

export interface HisDriver {
  readonly key: string;

  // Conectividad y salud
  //
  // `mapping` es HospitalMirrorConfig.mappingJson tal como llega en el
  // handshake: la tabla de valores propia de ese hospital (convenios, sedes,
  // equivalencias de catálogo). El motor NO la interpreta — solo la pasa. Vive
  // en configuración y no en código a propósito: cuando el hospital valide su
  // tabla de convenios, debe ser un cambio de fila, no un despliegue.
  connect(config: DriverConnectionConfig, mapping?: unknown): Promise<void>;
  disconnect(): Promise<void>;
  healthCheck(): Promise<{ ok: boolean; detail?: string }>;

  // HIS → AgenIA (lectura de disponibilidad y cambios)
  fetchAvailability(window: { from: Date; to: Date }): Promise<CanonicalSlot[]>;
  detectChanges(since: DriverCursor): Promise<DetectChangesResult>;

  // AgenIA → HIS (escritura)
  createAppointment(evt: CanonicalChangeEvent): Promise<DriverResult>;
  cancelAppointment(evt: CanonicalChangeEvent): Promise<DriverResult>;
  /**
   * Mover una cita a otro cupo.
   *
   * Es su propio método y no "cancelar + crear" desde el motor porque CÓMO se
   * reagenda depende del HIS: el de Anserma no tiene movimiento nativo y hay
   * que borrar y volver a insertar (decisión del hospital), pero otro podría
   * tener un UPDATE en sitio. El motor solo sabe que el cupo cambió.
   *
   * El evento trae el cupo nuevo en `startTimeIso`/`doctorExternalKey` y el
   * anterior en `previousStartTimeIso`/`previousDoctorExternalKey`.
   */
  rescheduleAppointment(evt: CanonicalChangeEvent): Promise<DriverResult>;
  updateAttendance(evt: CanonicalChangeEvent): Promise<DriverResult>;

  /**
   * Instantánea de las citas VIGENTES del HIS en una ventana, ya canonicalizada
   * (código del médico del HIS + hora en UTC).
   *
   * Es su propio método y no una lectura del cursor de `detectChanges` porque
   * pasar de la hora local del HIS a UTC es conocimiento del driver, y `core/`
   * no puede tenerlo. Sirve a la reconciliación: la capa 5 del plan §6, la
   * única que detecta que los dos sistemas divergieron sin que nada fallara.
   */
  snapshotAppointments(window: {
    from: Date;
    to: Date;
  }): Promise<HisAppointmentSnapshot[]>;

  /**
   * El catálogo del HIS: qué médicos y qué servicios tiene el hospital.
   *
   * Existe porque `MirrorEntityMap` —la tabla que dice qué médico de AgenIA es
   * cuál del hospital— no tenía quien la escribiera, y sin ella no se genera un
   * solo cupo ni sale ni entra una sola cita. El servidor no puede leerlo: la
   * API no alcanza el HIS por diseño (plan §4.1), solo el agente lo ve.
   *
   * Cada driver decide QUÉ entra en su catálogo. No es "todo lo que hay": el de
   * Anserma tiene 588 médicos de los que solo ~30 agendan, y 1.280 servicios de
   * los que ~53 se usan. Subir el resto sería basura que alguien tendría que
   * descartar a mano.
   *
   * `extra` es del driver y el motor no lo interpreta: lo guarda y se lo enseña
   * a quien decide el emparejamiento.
   */
  fetchCatalog(kind: 'DOCTOR' | 'SERVICE'): Promise<HisCatalogEntry[]>;

  // Homologación de catálogos propios del HIS
  resolveCatalogMapping(
    kind: CatalogKind,
    agenIAId: string,
  ): Promise<string | null>;
}

/**
 * Avisos masivos, Fase 2 (fuente espejo) — EXCLUSIVO del driver
 * cnt-sanvicente-anserma. Ver
 * docs/drivers/cnt-sanvicente-anserma/PLAN_AVISOS_MASIVOS.md §5.
 *
 * A propósito NO forma parte de `HisDriver`. Ese contrato es el que CUALQUIER
 * driver futuro tiene que implementar de punta a punta — meterle un método
 * exclusivo de un cliente concreto obligaría a un segundo hospital a stub-ear
 * algo que nunca va a usar, justo lo que el plan (§4) descarta explícitamente
 * ("esto no es una plataforma general de notificaciones masivas"). En cambio,
 * es una interfaz de CAPACIDAD, opt-in: `core/engine.ts` comprueba en tiempo
 * de ejecución si el driver activo la implementa (`isNoticeRosterCapable`) y,
 * si no, simplemente no hace nada — ningún driver está obligado a saber qué
 * es esto.
 */
export interface NoticeRosterCapableDriver {
  /**
   * Las citas VIGENTES de un médico en una ventana, con datos de CONTACTO —
   * la única vía por la que un teléfono del HIS sale hacia la nube en todo
   * este agente, y solo cuando el tenant pidió exactamente esta ventana para
   * este médico (bajo demanda, nunca una réplica continua — §5).
   */
  fetchNoticeRoster(params: {
    doctorExternalKey: string;
    fromIso: string;
    toIso: string;
  }): Promise<HisNoticeCandidate[]>;
}

/** Guarda de tipo estructural: ¿el driver activo implementa avisos masivos? */
export function isNoticeRosterCapable(
  driver: HisDriver,
): driver is HisDriver & NoticeRosterCapableDriver {
  return (
    typeof (driver as Partial<NoticeRosterCapableDriver>).fetchNoticeRoster ===
    'function'
  );
}

/**
 * Consulta en vivo al HIS (rastreo de paciente, Fase 2) — capacidad OPT-IN.
 * Ver docs/PLAN_RASTREO_PACIENTE.md §7.
 *
 * Igual que `NoticeRosterCapableDriver`, a propósito NO forma parte de
 * `HisDriver`: un segundo hospital no tiene que implementar algo que quizá no
 * use. El motor comprueba en tiempo de ejecución si el driver activo la tiene
 * (`isPatientLookupCapable`) y se lo dice al servidor en cada latido; con un
 * driver que no la tiene, la pantalla dice "este hospital no admite la consulta
 * en vivo" en vez de dejar al funcionario esperando.
 */
export interface PatientLookupCapableDriver {
  /**
   * Contesta UNA petición de consulta: solo lectura, parametrizada, con tope de
   * filas y de tiempo (`LIMITES_CONSULTA_HIS`).
   *
   * Devuelve las filas del HIS tal como están, con la hora ya en UTC. Qué se
   * guarda de ellas (enmascarar documentos de terceros, descartar lo que nadie
   * pidió) lo decide el SERVIDOR, no el driver.
   *
   * `truncated` es `true` si el resultado puede estar incompleto (se llegó al
   * tope de filas, o se omitió alguna fila ilegible): nunca en silencio.
   *
   * `unreadableSlots` (opcional) declara los cupos donde el HIS tiene filas cuya
   * HORA no se puede interpretar y que por eso no van en `appointments`. Sin esto,
   * un cupo vacío se confunde con «el hospital no tiene nada ahí», y para las
   * horas que este HIS guarda en otro formato eso es un falso negativo. Un driver
   * que no sepa distinguirlo simplemente no lo manda.
   *
   * Lanza si no puede contestar (HIS caído, tiempo agotado, petición inválida):
   * un error es "no lo sé", y eso jamás debe confundirse con una lista vacía,
   * que significa "el HIS no tiene nada".
   */
  lookupAppointments(query: HisLookupRequestDto): Promise<{
    appointments: HisLookupAppointment[];
    truncated: boolean;
    unreadableSlots?: {
      doctorExternalKey: string;
      startTimeIso: string;
      count: number;
    }[];
  }>;
}

/** Guarda de tipo estructural: ¿el driver activo implementa la consulta en vivo? */
export function isPatientLookupCapable(
  driver: HisDriver,
): driver is HisDriver & PatientLookupCapableDriver {
  return (
    typeof (driver as Partial<PatientLookupCapableDriver>)
      .lookupAppointments === 'function'
  );
}

/**
 * Traer citas que el hospital ya tenía (2026-10-15) — capacidad OPT-IN.
 *
 * La detección de cambios solo ve las altas NUEVAS: una cita que el hospital
 * agendó antes de que su médico se homologara (o antes de que AgenIA la quisiera)
 * no vuelve a aparecer nunca. La reconciliación diaria dice cuáles faltan
 * (`ReconcileResult.toImport`) y el driver las vuelve a leer del HIS y las arma
 * como ALTAS, iguales a las de `detectChanges` (con los datos del paciente), con
 * un `eventId` propio y estable: pedirla otra vez no la aplica dos veces.
 *
 * Igual que las otras capacidades, NO forma parte de `HisDriver`: un driver que
 * no la tenga simplemente no trae nada.
 */
export interface AppointmentImportCapableDriver {
  /**
   * Las citas pedidas que SIGUEN vigentes en el HIS, como altas. Las que ya no
   * están (canceladas mientras tanto) no se devuelven. Lanza si no puede leer.
   */
  importAppointments(
    keys: HisAppointmentKey[],
  ): Promise<CanonicalChangeEvent[]>;
}

/** Guarda de tipo estructural: ¿el driver activo sabe traer citas? */
export function isAppointmentImportCapable(
  driver: HisDriver,
): driver is HisDriver & AppointmentImportCapableDriver {
  return (
    typeof (driver as Partial<AppointmentImportCapableDriver>)
      .importAppointments === 'function'
  );
}

/**
 * Resumen de la atención (docs/PLAN_RESUMEN_ATENCION.md) — capacidad OPT-IN.
 *
 * Cuando el médico termina la historia en el HIS, el paciente recibe el resumen
 * y sus documentos. El agente detecta las historias terminadas y las arma con lo
 * que el HIS ya tiene; el SERVIDOR decide qué se guarda y si algo se envía.
 *
 * Como las otras capacidades, NO forma parte de `HisDriver`: un driver que no la
 * tenga simplemente no resume nada, y el motor solo la usa si el servidor dice
 * que la lectura está encendida (nace apagada).
 */
export interface AttentionSummaryCapableDriver {
  /**
   * Las historias terminadas: de los servicios pedidos, con número mayor que
   * `desde` (o desde `inicio` si es `null`) y guardadas antes de `hasta` (ahora
   * menos la calma). En orden, como mucho `limite`.
   *
   * `cursor` es hasta dónde quedó mirado (también las filas que no son
   * atenciones), o `null` si no había nada que mirar. Lanza si no puede leer.
   */
  detectFinishedAttentions(params: {
    desde: string | null;
    hasta: Date;
    inicio: Date;
    servicios: string[];
    limite: number;
  }): Promise<{ numeros: string[]; cursor: string | null }>;

  /**
   * El resumen de cada historia pedida. `camposPlantilla` = los campos de la
   * plantilla que van; `null` = los del driver por defecto. Lanza si no puede leer.
   */
  fetchAttentionSummaries(
    numeros: string[],
    camposPlantilla: CampoPlantillaResumen[] | null,
  ): Promise<ResumenAtencionHis[]>;
}

/** Guarda de tipo estructural: ¿el driver activo sabe armar resúmenes de la atención? */
export function isAttentionSummaryCapable(
  driver: HisDriver,
): driver is HisDriver & AttentionSummaryCapableDriver {
  const d = driver as Partial<AttentionSummaryCapableDriver>;
  return (
    typeof d.detectFinishedAttentions === 'function' &&
    typeof d.fetchAttentionSummaries === 'function'
  );
}

/**
 * 🩺 Historia clínica para el médico (docs/PLAN_ATENCION_MEDICA.md, Fase 1) —
 * capacidad OPT-IN. El servidor dice de qué pacientes; el driver trae sus
 * historias completas, de la más vieja a la más nueva. Lanza si no puede leer.
 */
export interface PatientHistoryCapableDriver {
  fetchPatientHistory(p: {
    documento: string;
    /** Solo las de número mayor; `null` = las `limite` más recientes. */
    desde: string | null;
    limite: number;
  }): Promise<HistoriaClinicaHis[]>;
}

export function isPatientHistoryCapable(
  driver: HisDriver,
): driver is HisDriver & PatientHistoryCapableDriver {
  return (
    typeof (driver as Partial<PatientHistoryCapableDriver>)
      .fetchPatientHistory === 'function'
  );
}

/**
 * 🫀 Seguimiento de crónicos (docs/PLAN_CRONICOS.md) — capacidad OPT-IN. De cada
 * documento, la fecha del último control y de los exámenes ordenados y hechos.
 * Responde por TODOS los documentos pedidos. Lanza si no puede leer.
 */
export interface ChronicFollowupCapableDriver {
  fetchChronicFollowup(p: {
    documentos: string[];
    desde: string;
  }): Promise<CronicosInput>;
}

export function isChronicFollowupCapable(
  driver: HisDriver,
): driver is HisDriver & ChronicFollowupCapableDriver {
  return (
    typeof (driver as Partial<ChronicFollowupCapableDriver>)
      .fetchChronicFollowup === 'function'
  );
}

/**
 * 📚 Catálogos para la atención médica (docs/PLAN_ATENCION_MEDICA.md, Fase 2) —
 * capacidad OPT-IN. Uno por llamada: si falta el permiso de uno, los demás
 * siguen. Lanza si no puede leer; nunca devuelve una lista a medias.
 */
export interface ClinicalCatalogCapableDriver {
  fetchClinicalCatalog(catalogo: CatalogoClinico): Promise<RenglonCatalogo[]>;
}

export function isClinicalCatalogCapable(
  driver: HisDriver,
): driver is HisDriver & ClinicalCatalogCapableDriver {
  return (
    typeof (driver as Partial<ClinicalCatalogCapableDriver>)
      .fetchClinicalCatalog === 'function'
  );
}

/**
 * 🌾 Sábados solo para la zona rural (2026-11-19) — capacidad OPT-IN.
 *
 * El asistente agenda los sábados solo a pacientes que el hospital tiene con
 * zona de residencia rural. Para saberlo, el agente manda una vez al día (y solo
 * si la clínica encendió la regla) los documentos de esos pacientes. Igual que
 * los avisos masivos, NO es parte de `HisDriver`: un hospital que no lo use no
 * tiene que implementarlo, y el motor lo omite.
 */
export interface RuralZoneCapableDriver {
  /**
   * Los documentos de los pacientes con zona de residencia rural. Solo lectura;
   * solo el documento: ni nombre, ni dirección, ni barrio.
   */
  fetchRuralPatientDocuments(): Promise<string[]>;
}

/** Guarda de tipo estructural: ¿el driver activo sabe leer la zona rural? */
export function isRuralZoneCapable(
  driver: HisDriver,
): driver is HisDriver & RuralZoneCapableDriver {
  return (
    typeof (driver as Partial<RuralZoneCapableDriver>)
      .fetchRuralPatientDocuments === 'function'
  );
}
