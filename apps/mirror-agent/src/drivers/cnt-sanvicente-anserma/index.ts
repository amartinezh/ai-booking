import * as sql from 'mssql';
import type {
  CanonicalChangeEvent,
  HisAppointmentKey,
  HisAppointmentSnapshot,
  HisCatalogEntry,
  HisLookupRequestDto,
  HisNoticeCandidate,
} from '@agenia/shared';
import {
  documentoSinCerosIniciales,
  esDocumentoValido,
  normalizeDocumento,
} from '@agenia/shared';
import { consultarCitasEnVivo } from './lookup';
import type { ResultadoConsultaEnVivo } from './lookup';
import {
  detectarAtencionesTerminadas,
  leerResumenesDeAtencion,
} from './resumen-atencion';
import { leerCronicos } from './cronicos';
import { leerHistoriaDelPaciente } from './historia-clinica';
import { leerCatalogoClinico } from './catalogos-clinicos';
import type {
  CatalogoClinico,
  RenglonCatalogo,
  CampoPlantillaResumen,
  CronicosInput,
  HistoriaClinicaHis,
  ResumenAtencionHis,
} from '@agenia/shared';
import {
  AnsermaMapping,
  feHoraCitAIsoOrNull,
  MappingIncompletoError,
  formatFeHoraCit,
  fechaCitaLocal,
  fechaLiteralSql,
  fechaHoraLiteralSql,
  diaSiguienteLiteralSql,
  desenlaceDeAtencion,
  mapSexo,
  sexoDesdeHis,
  resolveConvenio,
  convenioAlReagendar,
  resolveEspecialidad,
  cuposDelTurno,
  duracionDeServicio,
  partirNombre,
  partirNombreDado,
  marcaDeOrigen,
  esMarcaPropia,
  nombreDelCanal,
  tipoDocumentoPorEdad,
} from './mapping';
import type {
  CanonicalSlot,
  CatalogKind,
  DetectChangesResult,
  DriverConnectionConfig,
  DriverCursor,
  DriverResult,
  HisDriver,
} from '../../core/driver.interface';

/**
 * Driver del Hospital San Vicente de Paul de Anserma (HIS aparentemente de
 * CNT Sistemas de Información, sobre SQL Server 2017 estándar/Linux).
 *
 * TODA la documentación de este esquema vive en
 * docs/drivers/cnt-sanvicente-anserma/ — MAPEO_HIS.md (mapeo técnico) y
 * ESTADO.md (preguntas/respuestas y pendientes). Este archivo NUNCA debe
 * exponer nada de lo que sabe hacia `core/` — el motor genérico solo ve el
 * contrato `HisDriver`.
 *
 * Estado de implementación (Fase 1, 2026-08): la conexión y el health-check
 * ya son reales — se pueden probar contra la BD `PRUEBAS` en cuanto exista
 * la VM/credencial `agenia_sync` (ESTADO.md, pendiente #5). Los métodos de
 * lectura/escritura de citas quedan como stubs con TODOs explícitos: cada
 * uno depende de una pregunta de Fase 0 que aún no se cierra (ver el
 * comentario en cada método) — implementarlos ahora sería adivinar contra
 * un hospital real, exactamente lo que la Fase 0 existe para evitar.
 */
/** Una fila de la instantánea: lo mínimo para detectar qué cambió. */
/**
 * Lo que pasó al mover una cita viva a `CITAS_ANULADAS` (`copiarAAnuladas`).
 * `convenio` es el `NU_NUME_CONV_CIT` de la cita anulada: al cambiar la fecha,
 * la nueva lo conserva si AgenIA no sabe la EPS (`convenioAlReagendar`).
 */
type ResultadoAnulacion =
  | { estado: 'ANULADA'; convenio: number | null }
  | { estado: 'NO_ESTABA' }
  | { estado: 'OTRO_PACIENTE' };

/**
 * Las filas que devuelve el SQL Server del hospital, tipadas.
 *
 * `mssql` entrega `recordset` como `any[]` si no se le dice qué esperar, y eso
 * apagaba la familia `no-unsafe-*` justo donde más importa: son datos que
 * llegan de una base ajena, con nombres de columna en la jerga del HIS. Un
 * `f.servicio_dominante` mal escrito no fallaba en ningún sitio — producía
 * `undefined` y una entrada de catálogo silenciosamente vacía.
 *
 * Los nombres son los ALIAS de cada consulta, no los de las columnas del HIS.
 */
interface FilaCita {
  /** CD_CODI_MED_CIT */
  med: string;
  /** FE_HORA_CIT */
  hora: string;
  /** NU_ESTA_CIT */
  estado: number;
  /** CD_CODI_SER_CIT */
  servicio: string | null;
  /** NU_HIST_PAC_CIT */
  hist: string | null;
  /** NU_DURA_CIT */
  dura: number | null;
  /** DE_DESC_CIT — lleva la marca de origen del agente. */
  descripcion: string | null;
  /** FE_FECH_CIT ya convertida a `YYYY-MM-DD`. */
  fecha: string;
  /**
   * FE_ELAB_CIT ya convertida a texto estable (estilo 121, con milisegundos).
   *
   * Sirve para UNA sola cosa: distinguir esta FILA CONCRETA de cualquier otra
   * que algún día vuelva a ocupar el mismo médico+hora. Ver la nota grande
   * sobre `eventId` en `eventoDeCita` — no se interpreta como fecha en ningún
   * cálculo, por eso el CONVERT a texto en vez de dejar que `mssql` la
   * serialice como `Date` (con el mismo riesgo de UTC/local que ya mordió a
   * `fetchAvailability` y a `detectChanges`).
   */
  elaborada: string | null;
}

/** Fila del catálogo de servicios (agregada por volumen de citas). */
interface FilaServicio {
  codigo: string;
  nombre: string | null;
  citas: number;
  medicos: number;
}

/** Fila del catálogo de médicos, con su servicio dominante. */
interface FilaMedico {
  codigo: string;
  nombre: string | null;
  cargo: string | null;
  estado: number | null;
  cedula: string | null;
  email: string | null;
  servicio_dominante: string | null;
  citas_dominante: number | null;
  servicios: number | null;
}

/** Turno del médico: de aquí sale el consultorio. */
interface FilaTurno {
  consultorio: string | null;
}

/**
 * Fila del roster de avisos masivos (Fase 2, §5) — CITAS_MEDICAS ⋈ PACIENTES.
 * Es la ÚNICA consulta de este driver que trae datos de CONTACTO del
 * paciente (nombre, teléfono): las demás solo mueven el documento.
 */
interface FilaNoticeRoster {
  /** CD_CODI_MED_CIT */
  med: string;
  /** CD_CODI_SER_CIT */
  servicio: string | null;
  /** FE_HORA_CIT */
  hora: string;
  /** NU_HIST_PAC_CIT */
  hist: string | null;
  /** NO_NOMB_PAC — primer nombre */
  nombre: string | null;
  /** NO_SGNO_PAC — segundo nombre */
  segNombre: string | null;
  /** DE_PRAP_PAC — primer apellido */
  apellido: string | null;
  /** DE_SGAP_PAC — segundo apellido */
  segApellido: string | null;
  /** DE_TELE_PAC — tal cual, sin normalizar (el servidor lo hace) */
  telefono: string | null;
  /** DE_TELE_ACOM_PAC — teléfono del acompañante (§3.4/J.5), fuente secundaria */
  telefonoAcom: string | null;
}

/** Una fila de `PACIENTES` con lo que hace falta para dar de alta al paciente. */
interface FilaPacienteHis {
  hist: string | null;
  nombre: string | null;
  segNombre: string | null;
  apellido: string | null;
  segApellido: string | null;
  telefono: string | null;
  /** `FE_NACI_PAC` como `YYYY-MM-DD` (estilo 23). */
  naci: string | null;
  /** `NU_SEXO_PAC`: el código del HIS (1 = M, 0 = F en este hospital). */
  sexo: number | null;
}

/** Documentos por consulta al pedir los datos de los pacientes de las citas nuevas. */
const LOTE_PACIENTES = 200;

/**
 * 🔄 Una hora que pasó de un paciente a otro entre dos vueltas: la cancelación
 * de la cita vieja, el alta de la nueva y, si ya la trae, su asistencia. Espera
 * a que se compare el nombre de los dos documentos
 * (`descartarCorreccionesDeDocumento`).
 */
interface ReemplazoDePaciente {
  clave: string;
  /** `NU_HIST_PAC_CIT` de la cita que tenía la hora. */
  anterior: string;
  /** `NU_HIST_PAC_CIT` de la que la tiene ahora. */
  nuevo: string;
  eventos: CanonicalChangeEvent[];
}

interface SnapshotRow {
  /** NU_ESTA_CIT */
  e: number;
  /** CD_CODI_SER_CIT */
  s: string | null;
  /** NU_HIST_PAC_CIT */
  h: string | null;
  /** NU_DURA_CIT */
  d: number | null;
  /** true si la escribió este agente (marca de origen en DE_DESC_CIT). */
  propia: boolean;
  /**
   * `FE_FECH_CIT` como fecha LOCAL (`YYYY-MM-DD`).
   *
   * Se guarda en la foto, y no se deduce de la clave, porque es lo que decide
   * si una fila que ya no está desapareció o solo se salió de la ventana. Se
   * lee de la columna y no de `FE_HORA_CIT` para que una hora legada sucia no
   * arrastre a la ventana con ella.
   */
  f: string;
  /**
   * `FE_ELAB_CIT` de ESTA fila — ver `FilaCita.elaborada` y la nota grande en
   * `eventoDeCita`. Opcional porque una foto persistida por una versión
   * anterior de este agente no la tiene: se lee `undefined` esa única vuelta,
   * nunca revienta, y el evento que salga de ahí pierde el discriminador solo
   * esa vez — exactamente igual de expuesto que estaba antes de este cambio,
   * nunca peor.
   */
  el?: string | null;
}

/** Rango de fechas LOCALES que cubre una foto, inclusive en los dos extremos. */
interface VentanaLocal {
  desde: string;
  hasta: string;
}

/**
 * Instantánea completa de la ventana.
 *
 * Lleva la ventana consigo a propósito: sin ella, la foto siguiente no puede
 * distinguir "esta cita se canceló" de "esta cita quedó fuera del rango que
 * miré esta vez", y las dos se ven igual — una clave que ya no está.
 */
interface SnapshotCursor {
  ventana: VentanaLocal;
  /** Filas indexadas por `${médico}|${hora}`. */
  filas: Record<string, SnapshotRow>;
}

/**
 * La foto anterior, ya normalizada.
 *
 * `ventana: null` es un cursor escrito por una versión anterior del agente:
 * trae las filas pero no dice qué fechas cubrían.
 */
interface FotoPrevia {
  filas: Record<string, SnapshotRow>;
  ventana: VentanaLocal | null;
}

/**
 * Quien ejecuta una consulta: el pool o una transacción abierta.
 *
 * Existe para que el alta de una cita se pueda escribir DENTRO de la misma
 * transacción que la anulación, que es lo que hace falta para reagendar sin
 * dejar al paciente sin nada si el segundo paso falla. `mssql` expone el
 * mismo `.request()` en los dos, así que el resto del código no se entera.
 */
type Ejecutor = { request(): sql.Request };

function leerCursor(since: DriverCursor): FotoPrevia | null {
  if (!since || typeof since !== 'object') return null;
  const c = since as Partial<SnapshotCursor>;
  if (c.ventana?.desde && c.ventana?.hasta && c.filas) {
    return { filas: c.filas, ventana: c.ventana };
  }
  // Forma anterior: un mapa plano de clave → fila, sin ventana.
  return { filas: since as Record<string, SnapshotRow>, ventana: null };
}

export class CntSanVicenteAnsermaDriver implements HisDriver {
  readonly key = 'cnt-sanvicente-anserma';

  private pool: sql.ConnectionPool | null = null;
  private mapping: AnsermaMapping | null = null;
  /** Zona del hospital. El protocolo viaja en UTC; aquí es la frontera (plan §8). */
  private timeZone = 'America/Bogota';
  /** Nombre del catálogo VIVO — confirmado en Fase 0: "ESEHSVP" (los sufijos de año son archivos, no rotan). Viene de driverConfig, nunca hardcoded aquí. */
  private catalog = 'ESEHSVP';

  async connect(
    config: DriverConnectionConfig,
    mapping?: unknown,
  ): Promise<void> {
    // La tabla de valores (convenios, sedes, sexo) llega en el handshake desde
    // HospitalMirrorConfig.mappingJson, no vive en el código: la tabla de
    // convenios está pendiente de validación con la agendadora, y cuando la
    // valide tiene que ser un cambio de configuración, no un despliegue.
    if (mapping) this.mapping = mapping as AnsermaMapping;

    const {
      server,
      catalog,
      user,
      password,
      port = 1433,
    } = config as {
      server: string;
      catalog?: string;
      user: string;
      password: string;
      port?: number;
    };

    if (catalog) this.catalog = catalog;

    this.pool = await new sql.ConnectionPool({
      server,
      port,
      user,
      password,
      database: this.catalog,
      options: {
        // El servidor del hospital corre SQL Server 2017 sobre Linux dentro
        // de su LAN, sin certificado público — trustServerCertificate es
        // correcto aquí (no es tráfico saliente a internet, ver plan §4.1).
        trustServerCertificate: true,
        encrypt: false,
      },
    }).connect();
  }

  /**
   * Adopta una conexión ya abierta en vez de crear una.
   *
   * Existe por las pruebas: el SQL que este driver le escribe a un hospital
   * merece verificarse valor a valor, y montar un SQL Server para cada
   * aserción no es viable. También sirve si algún día conviene compartir un
   * pool entre drivers de la misma organización.
   */
  useConnection(pool: sql.ConnectionPool, mapping: unknown): void {
    this.pool = pool;
    this.mapping = mapping as AnsermaMapping;
  }

  async disconnect(): Promise<void> {
    await this.pool?.close();
    this.pool = null;
  }

  async healthCheck(): Promise<{ ok: boolean; detail?: string }> {
    if (!this.pool) return { ok: false, detail: 'No conectado.' };
    try {
      await this.pool.request().query('SELECT 1 AS ok');
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        detail: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * La agenda del hospital, convertida en cupos de AgenIA (Fase 2).
   *
   * ═══ El modelo ═══
   * `CITAS_MEDICAS` NO tiene filas de cupo libre: solo existe la fila cuando
   * hay cita. La disponibilidad vive en `TURNOS_MEDICOS` como BLOQUES por
   * médico/fecha/consultorio (07:00–12:00, 14:00–18:00…), y la aplicación del
   * hospital calcula los huecos dividiendo el bloque entre la duración y
   * descontando las citas ya tomadas. Esto replica esa cuenta.
   *
   * ═══ Por qué importa ═══
   * Hasta ahora los cupos de AgenIA se creaban a mano y no tenían por qué
   * parecerse a la agenda real: se podía vender por WhatsApp una hora en la
   * que el médico no atiende. Esta es la pata que hace que la agenda de AgenIA
   * SEA la del hospital.
   *
   * Se devuelve la rejilla COMPLETA, marcando cuáles están ocupados, y no solo
   * los libres: entre traer la rejilla y marcar lo ocupado en un segundo viaje
   * cabe una ventana en la que se ofrecería una hora recién vendida.
   */
  async fetchAvailability(window: {
    from: Date;
    to: Date;
  }): Promise<CanonicalSlot[]> {
    const pool = this.requirePool();
    const mapping = this.requireMapping();

    // ⚠️ La ventana viaja en UTC; `FE_FECH_TUME` es una fecha LOCAL sin zona.
    //
    // Filtrar la una con la otra desplaza un día entero: un día de Bogotá va de
    // las 05:00Z a las 05:00Z siguientes, así que el turno del día D (00:00
    // local, que el motor guarda tal cual) caía dentro de la ventana del día
    // D-1. Los cupos generados quedaban FUERA de la ventana que el servidor
    // estaba podando, y ese descuadre hacía que cada vuelta creara y borrara
    // los mismos cupos. Lo destapó la primera pasada en modo sombra.
    //
    // Se consulta por FECHAS LOCALES —el lenguaje de esa columna— y después se
    // recortan los cupos a la ventana real.
    const fechaDesde = fechaCitaLocal(window.from.toISOString(), this.timeZone);
    const fechaHasta = fechaCitaLocal(window.to.toISOString(), this.timeZone);
    // Bordes como literal 'YYYYMMDD' y el superior EXCLUSIVO: así la columna
    // queda SIN envolver y el índice del hospital se puede usar. Ver
    // diaSiguienteLiteralSql().
    const desdeSql = fechaLiteralSql(fechaDesde);
    const hastaSql = diaSiguienteLiteralSql(fechaHasta);

    // Solo turnos vigentes: `NU_TIPO_TUME = 0` (el tipo 1 no existe a futuro,
    // verificado en el bloque 20e) e `ID_DISP_TUME = '1'` (disponible).
    const turnos = await pool
      .request()
      .input('desde', sql.VarChar(8), desdeSql)
      .input('hasta', sql.VarChar(8), hastaSql).query(`
        SELECT CD_MED_TUME med,
               CONVERT(varchar(10), FE_FECH_TUME, 23) fecha,
               CONVERT(varchar(5), FE_HOIN_TUME, 108) hora_ini,
               CONVERT(varchar(5), FE_HOFI_TUME, 108) hora_fin
          FROM dbo.TURNOS_MEDICOS
         WHERE FE_FECH_TUME >= @desde AND FE_FECH_TUME < @hasta
           AND ISNULL(NU_TIPO_TUME, 0) = 0
           AND ISNULL(ID_DISP_TUME, '1') = '1'`);

    // Las horas ya vendidas, con la DURACIÓN que el hospital le dio a cada cita
    // (`NU_DURA_CIT`). Mismo criterio de fecha local.
    const ocupadas = await pool
      .request()
      .input('desde', sql.VarChar(8), desdeSql)
      .input('hasta', sql.VarChar(8), hastaSql).query(`
        SELECT CD_CODI_MED_CIT med, FE_HORA_CIT hora, NU_DURA_CIT dura
          FROM dbo.CITAS_MEDICAS
         WHERE FE_FECH_CIT >= @desde AND FE_FECH_CIT < @hasta`);

    const vendidas = new Set(
      ocupadas.recordset.map(
        (f: { med: string; hora: string }) => `${f.med}|${f.hora.trim()}`,
      ),
    );

    // 🏥 La agenda la define el HOSPITAL. Su aplicación deja agendar a
    // cualquier minuto y con la duración que quiera (15:00 de 30 min, 07:05…),
    // así que la hora exacta no basta: un cupo de la rejilla está ocupado si
    // CUALQUIER cita del médico se CRUZA con él. Sin esto AgenIA ofrecía 14:50
    // encima de una cita de 15:00 a 15:30 (visto en producción, 2026-10-06).
    const citasPorMedico = new Map<string, { inicio: number; fin: number }[]>();
    for (const f of ocupadas.recordset as {
      med: string;
      hora: string;
      dura: number | null;
    }[]) {
      const inicioIso = feHoraCitAIsoOrNull(f.hora.trim(), this.timeZone);
      if (!inicioIso) continue;
      const inicio = new Date(inicioIso).getTime();
      const minutos =
        f.dura && f.dura > 0
          ? f.dura
          : duracionDeServicio(mapping, undefined, f.med);
      const lista = citasPorMedico.get(f.med) ?? [];
      lista.push({ inicio, fin: inicio + minutos * 60_000 });
      citasPorMedico.set(f.med, lista);
    }
    const seCruzaConUnaCita = (
      med: string,
      startIso: string,
      endIso: string,
    ) => {
      const a = new Date(startIso).getTime();
      const b = new Date(endIso).getTime();
      return (citasPorMedico.get(med) ?? []).some(
        (c) => c.inicio < b && a < c.fin,
      );
    };

    // 🏥 Modo «huecos» (PLAN_AGENDA_HUECOS.md, H1/H3 b'): un cupo de la
    // cuadrícula solo queda libre si cabe ENTERO dentro de un tramo libre que
    // la aplicación del hospital calculó en `CITAS_DISPONIBLES`. Respeta el
    // tiempo bloqueado (un turno de 4 h con solo 20 min libres). Las citas
    // reales se siguen restando arriba: la tabla puede estar desactualizada.
    const modoHuecos = mapping.fuenteAgenda === 'HUECOS';
    const huecosPorMedicoYDia = new Map<
      string,
      { inicio: number; fin: number }[]
    >();
    if (modoHuecos) {
      const huecos = await pool
        .request()
        .input('desde', sql.VarChar(8), desdeSql)
        .input('hasta', sql.VarChar(8), hastaSql).query(`
          SELECT CD_MED_CIDI med,
                 CONVERT(varchar(10), FE_FECH_CIDI, 23) fecha,
                 CONVERT(varchar(5), FE_HOIN_CIDI, 108) ini,
                 CONVERT(varchar(5), FE_HOFI_CIDI, 108) fin
            FROM dbo.CITAS_DISPONIBLES
           WHERE FE_FECH_CIDI >= @desde AND FE_FECH_CIDI < @hasta`);
      for (const h of huecos.recordset as {
        med: string;
        fecha: string;
        ini: string;
        fin: string;
      }[]) {
        const dia = h.fecha.replace(/-/g, '/');
        const a = feHoraCitAIsoOrNull(`${dia} ${h.ini}`, this.timeZone);
        const b = feHoraCitAIsoOrNull(`${dia} ${h.fin}`, this.timeZone);
        if (!a || !b) continue;
        const clave = `${String(h.med).trim()}|${h.fecha}`;
        const lista = huecosPorMedicoYDia.get(clave) ?? [];
        lista.push({
          inicio: new Date(a).getTime(),
          fin: new Date(b).getTime(),
        });
        huecosPorMedicoYDia.set(clave, lista);
      }
    }
    const cabeEnUnHueco = (
      med: string,
      fecha: string,
      startIso: string,
      endIso: string,
    ) => {
      const a = new Date(startIso).getTime();
      const b = new Date(endIso).getTime();
      return (huecosPorMedicoYDia.get(`${med}|${fecha}`) ?? []).some(
        (h) => h.inicio <= a && b <= h.fin,
      );
    };

    const cupos: CanonicalSlot[] = [];
    for (const t of turnos.recordset as {
      med: string;
      fecha: string;
      hora_ini: string;
      hora_fin: string;
    }[]) {
      const duracion = duracionDeServicio(mapping, undefined, t.med);
      for (const cupo of cuposDelTurno(
        { fechaLocal: t.fecha, horaInicio: t.hora_ini, horaFin: t.hora_fin },
        duracion,
        this.timeZone,
      )) {
        // Recorte a la ventana pedida. El servidor borra, dentro de la
        // ventana que declara, todo cupo que no venga en el envío: devolver
        // uno de fuera lo haría crear algo que la siguiente vuelta borraría.
        const inicio = new Date(cupo.startTimeIso);
        if (inicio < window.from || inicio >= window.to) continue;

        cupos.push({
          doctorExternalKey: t.med,
          startTimeIso: cupo.startTimeIso,
          endTimeIso: cupo.endTimeIso,
          occupied:
            vendidas.has(`${t.med}|${cupo.feHoraCit}`) ||
            seCruzaConUnaCita(t.med, cupo.startTimeIso, cupo.endTimeIso) ||
            (modoHuecos &&
              !cabeEnUnHueco(
                t.med,
                t.fecha,
                cupo.startTimeIso,
                cupo.endTimeIso,
              )),
        });
      }
    }
    return cupos;
  }

  /**
   * Detección de cambios del HIS por instantánea diferencial.
   *
   * POR QUE INSTANTÁNEA Y NO UN CURSOR POR FECHA
   * Un cursor sobre `FE_ELAB_CIT` detectaría las altas nuevas, pero no las
   * cancelaciones: cancelar BORRA la fila de `CITAS_MEDICAS`, y
   * `CITAS_ANULADAS` copia `FE_ELAB_CIAN` de la cita original — no guarda
   * cuándo se canceló. Una fila que desaparece no se detecta mirando fechas:
   * hay que saber qué había antes.
   *
   * Se compara el conjunto (médico|hora → estado) de la ventana de vigilancia
   * contra la lectura anterior:
   *   apareció     → alta en el HIS
   *   desapareció  → cancelación
   *   cambió estado→ desenlace de atención
   *
   * ANTI-ECO: las citas que escribió el propio agente llevan la marca de
   * origen en `DE_DESC_CIT`, así que no se reportan como altas del hospital
   * — pero SÍ entran a la instantánea, para poder detectar si el hospital las
   * cancela después.
   *
   * La PRIMERA lectura no emite nada: sin instantánea previa no se sabe qué
   * cambió, y reportar todo como nuevo duplicaría la agenda entera. Solo toma
   * la línea base. La carga inicial es un paso aparte.
   *
   * ⚠️ SOLO SE COMPARA LO QUE LAS DOS FOTOS MIRARON
   * Una ventana que se mueve hace aparecer y desaparecer filas sin que nadie
   * haya tocado nada. Tratar esa desaparición como una cancelación cancelaba,
   * en AgenIA, citas que el hospital tenía perfectamente vivas:
   *
   *   · La ventana se filtraba con `FE_FECH_CIT >= new Date()`, y `mssql`
   *     serializa un `Date` en UTC. A las 20:13 de Bogotá el borde llegaba al
   *     servidor como `2026-09-02 01:13` — el día siguiente. Así que cada
   *     noche, a las 19:00 en punto, TODAS las citas del día siguiente salían
   *     de la foto y se reportaban como canceladas: ~235 pacientes por noche
   *     perdían su cita y su cupo volvía a venderse por WhatsApp, con el HIS
   *     rechazando después la segunda cita por violación de PK.
   *   · Y como el borde inferior era "ahora", el día en curso quedaba SIEMPRE
   *     fuera: una cita que el hospital cancelaba hoy para hoy no se detectaba
   *     nunca.
   *
   * Se arregla en dos partes, y hacen falta las dos:
   *   1. La ventana se consulta en FECHAS LOCALES (`CONVERT(...,23)`), que es
   *      el idioma de esa columna — el mismo remedio que ya usa
   *      `fetchAvailability`, donde el mismo desfase se descubrió antes.
   *   2. La foto guarda qué fechas cubrió, y el diff solo mira la
   *      INTERSECCIÓN de las dos ventanas. Lo que entra o sale por el borde no
   *      es un cambio: es la ventana moviéndose.
   */
  async detectChanges(since: DriverCursor): Promise<DetectChangesResult> {
    const pool = this.requirePool();
    const mapping = this.requireMapping();
    const anterior = leerCursor(since);

    // Fechas LOCALES del hospital, inclusive en los dos extremos. `desde` es
    // HOY: el día en curso es justo el que más duele perder de vista.
    const dias = mapping.ventanaVigilanciaDias ?? 90;
    const ahoraMs = Date.now();
    const ventana: VentanaLocal = {
      desde: fechaCitaLocal(new Date(ahoraMs).toISOString(), this.timeZone),
      hasta: fechaCitaLocal(
        new Date(ahoraMs + dias * 86_400_000).toISOString(),
        this.timeZone,
      ),
    };

    // 🔎 Esta es LA consulta caliente: la repite el bucle de entrada, y
    // `CITAS_MEDICAS` tiene 1.084.093 filas / 855 MB (bloque 29b). El hospital
    // tiene un índice con `FE_FECH_CIT` de primera columna (bloque 29a), así
    // que la columna va SIN envolver — con `CONVERT` encima, ese índice no se
    // podía usar y cada vuelta era un recorrido de la tabla entera.
    const filas = await pool
      .request()
      .input('desde', sql.VarChar(8), fechaLiteralSql(ventana.desde))
      .input('hasta', sql.VarChar(8), diaSiguienteLiteralSql(ventana.hasta))
      .query<FilaCita>(`
        SELECT CD_CODI_MED_CIT med, FE_HORA_CIT hora, NU_ESTA_CIT estado,
               CD_CODI_SER_CIT servicio, NU_HIST_PAC_CIT hist,
               NU_DURA_CIT dura, DE_DESC_CIT descripcion,
               CONVERT(varchar(10), FE_FECH_CIT, 23) fecha,
               -- Estilo 121 (ODBC canónico, con milisegundos): texto estable,
               -- sin la ambigüedad UTC/local de dejar que mssql serialice un
               -- Date. Ver FilaCita.elaborada.
               CONVERT(varchar(23), FE_ELAB_CIT, 121) elaborada
          FROM dbo.CITAS_MEDICAS
         WHERE FE_FECH_CIT >= @desde AND FE_FECH_CIT < @hasta`);

    // ⚠️ Puede haber más de una fila por médico+hora — no es un caso que
    // "no debería pasar".
    //
    // La PK es (médico, hora, ESTADO): el desenlace de atención LIBERA la
    // tupla (médico, hora, 0) con un UPDATE en sitio (MAPEO_HIS.md §1), y
    // nada en el esquema impide que esa hora se vuelva a agendar después. El
    // resultado son dos filas reales, vigentes las dos, para el mismo
    // médico+hora: una atendida (estado 1/2) y una nueva (estado 0).
    //
    // Agrupar por clave y quedarse con "la última que trajo la consulta" —lo
    // que hacía este bucle antes— decide en silencio y sin ningún criterio
    // cuál de las dos cuenta, según el orden en que SQL Server devuelva las
    // filas. Aquí se decide a propósito: la fila VIVA (estado 0) manda, por
    // ser la única sobre la que el motor puede actuar (cancelar, reagendar);
    // la atendida ya es historia y no puede volver a cambiar.
    const porClave = new Map<string, (typeof filas.recordset)[number][]>();
    for (const f of filas.recordset) {
      const clave = `${f.med}|${f.hora}`;
      const lista = porClave.get(clave);
      if (lista) lista.push(f);
      else porClave.set(clave, [f]);
    }

    const aFilaDeLaFoto = (f: FilaCita): SnapshotRow => ({
      e: f.estado,
      s: f.servicio,
      h: f.hist,
      d: f.dura,
      f: f.fecha,
      el: f.elaborada,
      propia: esMarcaPropia(mapping, f.descripcion),
    });

    const actual: SnapshotCursor = { ventana, filas: {} };
    for (const [clave, filasDeLaClave] of porClave) {
      let elegida = filasDeLaClave[0];
      if (filasDeLaClave.length > 1) {
        elegida =
          filasDeLaClave.find((f) => f.estado === 0) ?? filasDeLaClave[0];
        console.warn(
          `[driver cnt-sanvicente-anserma] ${clave}: ${filasDeLaClave.length} filas ` +
            `vigentes en CITAS_MEDICAS para el mismo médico+hora (estados ` +
            `${filasDeLaClave.map((f) => f.estado).join(', ')}) — se sigue la ` +
            `de estado ${elegida.estado}.`,
        );
      }
      actual.filas[clave] = aFilaDeLaFoto(elegida);
    }

    if (!anterior) {
      return { events: [], nextCursor: actual };
    }

    // Franja que las DOS fotos cubrieron. Fuera de ella no se puede afirmar
    // nada: la foto anterior no miró ahí, o esta no mira ya.
    const comun: VentanaLocal = anterior.ventana
      ? {
          desde:
            anterior.ventana.desde > ventana.desde
              ? anterior.ventana.desde
              : ventana.desde,
          hasta:
            anterior.ventana.hasta < ventana.hasta
              ? anterior.ventana.hasta
              : ventana.hasta,
        }
      : ventana;
    const dentro = (fila: SnapshotRow) =>
      !!fila.f && fila.f >= comun.desde && fila.f <= comun.hasta;

    const events: CanonicalChangeEvent[] = [];
    const ahora = new Date().toISOString();
    /** Filas con FE_HORA_CIT ilegible: se omiten, pero se cuentan y se avisan. */
    let horasIlegibles = 0;
    const empujar = (ev: CanonicalChangeEvent | null) => {
      if (ev) events.push(ev);
      else horasIlegibles++;
    };

    // 🔁 Citas NUESTRAS que el hospital cambió de hora (2026-10-22). El hospital
    // no mueve una cita: la cancela y crea otra, y la nueva conserva su
    // `FE_ELAB_CIT` y su marca de origen. Sin esto, la nueva se tomaba por el eco
    // de una cita que acabábamos de escribir y no se reportaba: AgenIA solo veía
    // la cancelación y el paciente no se enteraba de su hora nueva. Una cita que
    // ACABAMOS de escribir no tiene esa elaboración en ninguna otra hora de la
    // foto anterior; una movida, sí (y del mismo paciente).
    const elaboradasAntes = new Map<
      string,
      { clave: string; h: string | null }[]
    >();
    for (const [clave, previo] of Object.entries(anterior.filas)) {
      if (!previo.el) continue;
      const lista = elaboradasAntes.get(previo.el);
      if (lista) lista.push({ clave, h: previo.h });
      else elaboradasAntes.set(previo.el, [{ clave, h: previo.h }]);
    }
    const esNuestraMovida = (clave: string, fila: SnapshotRow): boolean =>
      !!fila.el &&
      (elaboradasAntes.get(fila.el) ?? []).some(
        (antes) => antes.clave !== clave && antes.h === fila.h,
      );

    // 🔄 ¿Otro documento tiene ahora la hora que tenía una cita viva? (ver la
    // nota grande de `reportarElReemplazo`, más abajo).
    const otroPacienteEnLaHora = (previo: SnapshotRow, fila: SnapshotRow) =>
      previo.e === 0 &&
      documentoComparable(previo.h) &&
      documentoComparable(fila.h) &&
      documentoParaComparar(previo.h) !== documentoParaComparar(fila.h);
    /** La fila de esta foto, en esa clave, del paciente que la tenía antes. */
    const filaDelMismoPaciente = (clave: string, previo: SnapshotRow) =>
      (porClave.get(clave) ?? []).find((f) =>
        mismoDocumento(f.hist, previo.h ?? ''),
      );
    /** La cita de la foto anterior ya no está en su hora: se borró o se la dieron a otro. */
    const seFueDeSuHora = (clave: string, previo: SnapshotRow): boolean => {
      const ahoraAlli = actual.filas[clave];
      if (!ahoraAlli) return true;
      return (
        otroPacienteEnLaHora(previo, ahoraAlli) &&
        !filaDelMismoPaciente(clave, previo)
      );
    };

    // 🔀 Citas NUESTRAS que el hospital TRASLADÓ a otro médico u otra hora
    // (2026-10-29). La aplicación del hospital no siempre cancela y crea: su
    // «traslado» es un UPDATE en sitio que cambia médico y hora, conserva la
    // marca de origen y REESCRIBE `FE_ELAB_CIT` con la hora del cambio. Con la
    // elaboración nueva, la regla de arriba no la reconocía: la cita trasladada
    // se tomaba por el eco de una nuestra, AgenIA solo veía la cancelación y le
    // decía al paciente que su cita se había cancelado (28-oct: cuatro citas del
    // Dr. Cárdenas pasaron a la Dra. Ríos a la misma hora). La firma del
    // traslado: en esta misma vuelta desapareció de OTRA clave una cita nuestra
    // del MISMO paciente.
    //
    // Un reagendamiento hecho por AgenIA deja la misma firma (cancela la vieja y
    // crea la nueva). Reportarlo no hace daño: el servidor encuentra el cupo con
    // su cita vigente y no crea nada («el cupo ya estaba ocupado»).
    //
    // También se fue de su hora la que el hospital trasladó y cuya hora le dio,
    // en la misma vuelta, a otro paciente (2026-12-27): la clave sigue en la
    // foto, con otro documento.
    const nuestrasQueSeFueron = new Map<string, string[]>();
    if (anterior.ventana) {
      for (const [clave, previo] of Object.entries(anterior.filas)) {
        if (!previo.propia || !previo.h || !seFueDeSuHora(clave, previo))
          continue;
        if (!dentro(previo)) continue;
        const lista = nuestrasQueSeFueron.get(previo.h);
        if (lista) lista.push(clave);
        else nuestrasQueSeFueron.set(previo.h, [clave]);
      }
    }
    const esNuestraTrasladada = (clave: string, fila: SnapshotRow): boolean =>
      !!fila.h &&
      (nuestrasQueSeFueron.get(fila.h) ?? []).some((antes) => antes !== clave);

    // 🔄 El hospital le dio la hora a OTRO paciente (2026-12-27). La clave de la
    // foto es médico|hora, y entre una vuelta y la siguiente el hospital cambió
    // quién tiene esa hora: la cita viva de la foto anterior ya no está y en su
    // lugar hay otra de otro documento. Como la clave seguía en las dos fotos con
    // el mismo estado, no salía ningún evento: AgenIA seguía con la cita vieja
    // viva, le mandaba el recordatorio a su paciente y, si este la cancelaba, el
    // HIS no borraba nada («esa hora es de otro paciente»). El 23-dic pasó con dos
    // citas del asistente del Dr. Cárdenas (RU70), y el 17-dic con una de la
    // agenda 77. Ahora sale la cancelación de la vieja y el alta de la nueva, en
    // ese orden (la cancelación deja la hora sin cita en AgenIA para que el alta
    // pueda entrar), en su propia lista, después de las altas: si la vieja se
    // movió a otra hora, su alta allá llega primero y el aviso dice el cambio.
    // Solo con dos documentos que se pueden comparar: el HIS tiene historias de
    // relleno («0», «0000»), y con ellas no se sabe de quién es la cita.
    const reemplazos: CanonicalChangeEvent[] = [];
    const pares: ReemplazoDePaciente[] = [];
    // Marca que el servidor usa para cancelar o anotar la asistencia solo si la
    // cita de AgenIA en esa hora es del paciente de este evento.
    const conMarca = (ev: CanonicalChangeEvent | null) => {
      if (ev) ev.payload.otroPacienteEnLaHora = true;
      return ev;
    };
    const reportarElReemplazo = (
      clave: string,
      previo: SnapshotRow,
      fila: SnapshotRow,
    ) => {
      const delAnterior = filaDelMismoPaciente(clave, previo);
      if (delAnterior) {
        // El paciente anterior sigue en esa hora, ya atendido o como no asistió
        // (la llave del HIS libera la hora con el desenlace), y hay una cita
        // nueva encima. Se reporta su desenlace, que antes se perdía. La nueva
        // no: AgenIA guarda una sola cita vigente por cupo y la atendida lo
        // ocupa, como hasta hoy.
        if (desenlaceDeAtencion(delAnterior.estado)) {
          const ev = conMarca(
            this.eventoDeCita(
              'ATTENDANCE',
              clave,
              aFilaDeLaFoto(delAnterior),
              ahora,
            ),
          );
          if (ev) reemplazos.push(ev);
          else horasIlegibles++;
        }
        return;
      }
      // La nueva la escribió este agente: AgenIA ya sabía que la vieja no estaba
      // (solo agenda en una hora libre). Nada que reportar, como hasta hoy.
      if (
        fila.propia &&
        !esNuestraMovida(clave, fila) &&
        !esNuestraTrasladada(clave, fila)
      ) {
        return;
      }
      const cancelacion = conMarca(
        this.eventoDeCita('CANCEL', clave, previo, ahora),
      );
      const alta = this.eventoDeCita('INSERT', clave, fila, ahora);
      if (!cancelacion || !alta) {
        horasIlegibles++;
        return;
      }
      cancelacion.payload.cancelReason =
        'El hospital dio esa hora a otro paciente';
      const eventos = [cancelacion, alta];
      // Si la nueva ya trae su desenlace (el agente estuvo detenido un rato),
      // también se reporta, después del alta.
      if (fila.e !== 0 && desenlaceDeAtencion(fila.e)) {
        const atencion = conMarca(
          this.eventoDeCita('ATTENDANCE', clave, fila, ahora),
        );
        if (atencion) eventos.push(atencion);
      }
      pares.push({
        clave,
        anterior: previo.h ?? '',
        nuevo: fila.h ?? '',
        eventos,
      });
    };

    for (const [clave, fila] of Object.entries(actual.filas)) {
      const previo = anterior.filas[clave];
      if (!previo) {
        // Entró por el borde lejano: la cita ya existía, solo que antes no se
        // miraba tan lejos. Reportarla como alta del hospital sería inventar
        // un evento; que su cupo quede ocupado lo resuelve `fetchAvailability`,
        // que sí barre esas fechas y viaja con el `occupied`.
        if (!dentro(fila)) continue;
        // Alta nueva. Si la escribimos nosotros, no se devuelve al servidor…
        // salvo que sea una nuestra que el hospital cambió de hora o trasladó
        // a otro médico (arriba).
        if (
          fila.propia &&
          !esNuestraMovida(clave, fila) &&
          !esNuestraTrasladada(clave, fila)
        ) {
          continue;
        }
        empujar(this.eventoDeCita('INSERT', clave, fila, ahora));
      } else if (dentro(fila) && otroPacienteEnLaHora(previo, fila)) {
        reportarElReemplazo(clave, previo, fila);
      } else if (previo.e !== fila.e && dentro(fila)) {
        // Solo se reporta el desenlace que sabemos traducir al vocabulario de
        // AgenIA: 1 = ATTENDED y 2 = NO_SHOW (ambos confirmados contra
        // ESEHSVP el 2026-09-07 — ver `desenlaceDeAtencion` en mapping.ts).
        //
        // El `else` ya no es el camino normal: hasta el 2026-09-07 el estado 2
        // caía aquí y el desenlace del 14,6 % de las citas del hospital no
        // llegaba nunca. Ahora solo cubre un valor inesperado —un 3, o algo
        // que el fabricante añada— y ahí sigue valiendo la regla vieja:
        // inventarle una asistencia a un paciente es peor que no escribirla.
        if (desenlaceDeAtencion(fila.e)) {
          const ev = this.eventoDeCita('ATTENDANCE', clave, fila, ahora);
          // 🔄 Otro documento que el de la foto anterior (la anterior ya
          // estaba atendida): el servidor confirma de quién es la cita antes de
          // anotarle el desenlace (2026-12-27).
          if (
            ev &&
            documentoComparable(previo.h) &&
            documentoComparable(fila.h) &&
            documentoParaComparar(previo.h) !== documentoParaComparar(fila.h)
          ) {
            ev.payload.otroPacienteEnLaHora = true;
          }
          empujar(ev);
        } else {
          console.warn(
            `[driver cnt-sanvicente-anserma] ${clave}: NU_ESTA_CIT pasó de ` +
              `${previo.e} a ${fila.e}, un desenlace sin significado confirmado. ` +
              `No se reporta.`,
          );
        }
      }
    }

    // Después de las altas: la de una cita movida a otra hora llega antes que la
    // cancelación de la hora que se le dio a otro paciente.
    events.push(
      ...reemplazos,
      ...(await this.descartarCorreccionesDeDocumento(pool, pares)),
    );

    for (const [clave, previo] of Object.entries(anterior.filas)) {
      if (actual.filas[clave]) continue;
      // 🛡️ Una cita solo se da por cancelada si esta foto MIRÓ su fecha y aun
      // así no estaba. Si la fecha cayó fuera, lo único que se sabe es que no
      // se miró — y cancelar por eso es cancelarle la cita a un paciente que
      // la tiene.
      //
      // Con un cursor de una versión anterior no se sabe qué ventana cubría,
      // así que en esa única vuelta no se cancela nada: se prefiere una cita
      // fantasma (que la reconciliación diaria reporta) a una cancelación
      // inventada. Las altas sí se siguen reportando — ocupan cupos, nunca
      // los liberan.
      if (!anterior.ventana || !dentro(previo)) continue;
      // Desapareció de CITAS_MEDICAS: es una cancelación, la haya hecho el
      // hospital sobre una cita nuestra o sobre una suya.
      empujar(this.eventoDeCita('CANCEL', clave, previo, ahora));
    }

    if (horasIlegibles > 0) {
      console.warn(
        `[driver cnt-sanvicente-anserma] ${horasIlegibles} cambio(s) omitido(s) ` +
          `por FE_HORA_CIT ilegible. Es data legada del hospital (≈5,7 % de las ` +
          `citas recientes); antes esto tumbaba la vuelta entera.`,
      );
    }

    await this.enriquecerAltasConPaciente(pool, events);
    await this.marcarAltasSegunElTurno(pool, events);

    return { events, nextCursor: actual };
  }

  /**
   * 🗓️ ¿Cada ALTA nueva cae dentro de un turno disponible de su médico?
   * (2026-10-29). El hospital crea citas «temporales» —a nombre de personas al
   * azar, fuera de los turnos— para guardar cupos que maneja a mano (Nueva EPS);
   * AgenIA no debe enviarles recordatorio. Se mira AHORA, unos segundos después
   * de que la cita nació: más tarde no sirve, porque el hospital también borra el
   * turno de un día ya lleno para cerrar la agenda, y sus citas reales quedarían
   * «fuera».
   *
   * Solo las altas de esta vuelta, en una consulta, por médico y fecha. Si falla,
   * las altas salen sin la marca y AgenIA las trata como siempre.
   */
  private async marcarAltasSegunElTurno(
    pool: sql.ConnectionPool,
    events: CanonicalChangeEvent[],
  ): Promise<void> {
    const altas: {
      e: CanonicalChangeEvent;
      med: string;
      fecha: string;
      hora: string;
    }[] = [];
    for (const e of events) {
      if (e.op !== 'INSERT') continue;
      const med = e.payload.doctorExternalKey;
      const inicio = e.payload.startTimeIso;
      if (!med || !inicio) continue;
      const feHora = formatFeHoraCit(inicio, this.timeZone); // 'YYYY/MM/DD HH:MM'
      altas.push({
        e,
        med,
        fecha: feHora.slice(0, 10).replace(/\//g, '-'),
        hora: feHora.slice(11, 16),
      });
    }
    if (altas.length === 0) return;

    const fechas = altas.map((a) => a.fecha).sort();
    const medicos = [...new Set(altas.map((a) => a.med))];
    try {
      const req = pool
        .request()
        .input('desde', sql.VarChar(8), fechaLiteralSql(fechas[0]))
        .input(
          'hasta',
          sql.VarChar(8),
          diaSiguienteLiteralSql(fechas[fechas.length - 1]),
        );
      const marcadores = medicos.map((m, n) => {
        req.input(`m${n}`, sql.VarChar(4), m);
        return `@m${n}`;
      });
      const r = await req.query<{
        med: string;
        fecha: string;
        ini: string;
        fin: string;
      }>(`
        SELECT CD_MED_TUME med,
               CONVERT(varchar(10), FE_FECH_TUME, 23) fecha,
               CONVERT(varchar(5), FE_HOIN_TUME, 108) ini,
               CONVERT(varchar(5), FE_HOFI_TUME, 108) fin
          FROM dbo.TURNOS_MEDICOS
         WHERE FE_FECH_TUME >= @desde AND FE_FECH_TUME < @hasta
           AND ID_DISP_TUME = '1'
           AND CD_MED_TUME IN (${marcadores.join(', ')})`);
      const bloques = new Map<string, { ini: string; fin: string }[]>();
      for (const t of r.recordset) {
        if (typeof t.ini !== 'string' || typeof t.fin !== 'string') continue;
        const clave = `${String(t.med).trim()}|${t.fecha}`;
        const lista = bloques.get(clave) ?? [];
        lista.push({ ini: t.ini, fin: t.fin });
        bloques.set(clave, lista);
      }
      for (const a of altas) {
        a.e.payload.dentroDelTurno = (
          bloques.get(`${a.med}|${a.fecha}`) ?? []
        ).some((b) => b.ini <= a.hora && a.hora < b.fin);
      }
    } catch (error: unknown) {
      console.warn(
        `[driver cnt-sanvicente-anserma] no se pudo revisar el turno de ` +
          `${altas.length} cita(s) nuevas: ` +
          `${error instanceof Error ? error.message : String(error)}. Salen sin la marca.`,
      );
    }
  }

  /**
   * 🔄 De las horas que pasaron a otro documento, quita las que siguen siendo de
   * la MISMA persona: el hospital le corrigió el documento a la cita (quien la
   * pidió dio mal la cédula). Si el nombre del documento nuevo contiene todas las
   * palabras del otro (al menos dos), es una corrección y no se reporta nada,
   * como hasta hoy: avisarle «el hospital canceló su cita» a quien la sigue
   * teniendo es peor que no avisar. Lo demás sale. Si no se pueden leer los
   * nombres, también sale: la cancelación la confirma el servidor contra el
   * paciente de la cita.
   *
   * Solo se pregunta por los documentos de estas horas, en una consulta (casi
   * siempre ninguna).
   */
  private async descartarCorreccionesDeDocumento(
    pool: sql.ConnectionPool,
    pares: ReemplazoDePaciente[],
  ): Promise<CanonicalChangeEvent[]> {
    if (pares.length === 0) return [];
    const documentos = [
      ...new Set(pares.flatMap((p) => [p.anterior.trim(), p.nuevo.trim()])),
    ];
    const nombres = new Map<string, string[]>();
    try {
      for (let i = 0; i < documentos.length; i += LOTE_PACIENTES) {
        const lote = documentos.slice(i, i + LOTE_PACIENTES);
        const req = pool.request();
        const marcadores = lote.map((doc, n) => {
          req.input(`h${n}`, sql.VarChar(20), doc);
          return `@h${n}`;
        });
        const filas = await req.query<
          Pick<
            FilaPacienteHis,
            'hist' | 'nombre' | 'segNombre' | 'apellido' | 'segApellido'
          >
        >(`
          SELECT NU_HIST_PAC hist,
                 NO_NOMB_PAC nombre, NO_SGNO_PAC segNombre,
                 DE_PRAP_PAC apellido, DE_SGAP_PAC segApellido
            FROM dbo.PACIENTES
           WHERE NU_HIST_PAC IN (${marcadores.join(', ')})`);
        for (const f of filas.recordset) {
          if (!f.hist) continue;
          nombres.set(
            String(f.hist).trim(),
            palabrasDelNombre([
              f.nombre,
              f.segNombre,
              f.apellido,
              f.segApellido,
            ]),
          );
        }
      }
    } catch (error: unknown) {
      console.warn(
        `[driver cnt-sanvicente-anserma] no se pudo comparar el nombre de ` +
          `${pares.length} hora(s) que pasaron a otro paciente: ` +
          `${error instanceof Error ? error.message : String(error)}. ` +
          `Se reportan como cambio de paciente.`,
      );
    }

    const salen: CanonicalChangeEvent[] = [];
    for (const p of pares) {
      const antes = nombres.get(p.anterior.trim());
      const ahora = nombres.get(p.nuevo.trim());
      if (antes && ahora && pareceLaMismaPersona(antes, ahora)) {
        console.warn(
          `[driver cnt-sanvicente-anserma] ${p.clave}: la cita cambió de ` +
            `documento pero el nombre es el mismo. Se toma por una corrección ` +
            `del documento y no se reporta.`,
        );
        continue;
      }
      salen.push(...p.eventos);
    }
    return salen;
  }

  /**
   * Completa las ALTAS con los datos del paciente que el HIS ya tiene: nombre,
   * teléfono, nacimiento y sexo (docs/PLAN_ALTA_EN_CALIENTE.md, D1). Sin ellos AgenIA
   * no puede dar de alta al paciente de una cita nacida en el hospital, y sin paciente
   * no hay cita, ni recordatorio, ni «mis citas» por WhatsApp.
   *
   * ⚡ POR QUÉ NO VA EN LA CONSULTA CALIENTE. La detección recorre 90 días de
   * `CITAS_MEDICAS` (más de un millón de filas en total) en cada vuelta; un `JOIN` a
   * `PACIENTES` ahí se paga por cada fila de la ventana, vuelta tras vuelta, para un
   * dato que solo hace falta cuando aparece una cita NUEVA. Aquí se piden solo los
   * documentos de las altas de ESTA vuelta —casi siempre ninguno o unos pocos—, por su
   * clave primaria y en lotes.
   *
   * 🔒 Solo el teléfono del TITULAR (`DE_TELE_PAC`). El del acompañante es de un
   * tercero: no entra (D2).
   *
   * Si esta consulta falla, NO se rompe la vuelta: los eventos salen sin estos datos y
   * el servidor decide qué hacer (abrir la cita sin paciente, como hasta hoy). Perder
   * el teléfono de un recordatorio es molesto; perder la detección de cambios deja al
   * hospital sin espejar.
   */
  private async enriquecerAltasConPaciente(
    pool: sql.ConnectionPool,
    events: CanonicalChangeEvent[],
  ): Promise<void> {
    const mapping = this.requireMapping();
    const altas = events.filter(
      (e) => e.op === 'INSERT' && !!e.payload.patientDocument,
    );
    if (altas.length === 0) return;

    const documentos = [
      ...new Set(altas.map((e) => e.payload.patientDocument as string)),
    ];
    const porDocumento = new Map<string, FilaPacienteHis>();
    try {
      for (let i = 0; i < documentos.length; i += LOTE_PACIENTES) {
        const lote = documentos.slice(i, i + LOTE_PACIENTES);
        const req = pool.request();
        const marcadores = lote.map((doc, n) => {
          req.input(`h${n}`, sql.VarChar(20), doc);
          return `@h${n}`;
        });
        const filas = await req.query<FilaPacienteHis>(`
          SELECT NU_HIST_PAC hist,
                 NO_NOMB_PAC nombre, NO_SGNO_PAC segNombre,
                 DE_PRAP_PAC apellido, DE_SGAP_PAC segApellido,
                 DE_TELE_PAC telefono,
                 -- Estilo 23 (YYYY-MM-DD): texto estable, sin la ambigüedad
                 -- UTC/local de dejar que mssql serialice un Date.
                 CONVERT(varchar(10), FE_NACI_PAC, 23) naci,
                 NU_SEXO_PAC sexo
            FROM dbo.PACIENTES
           WHERE NU_HIST_PAC IN (${marcadores.join(', ')})`);
        for (const f of filas.recordset) {
          if (f.hist) porDocumento.set(f.hist.trim(), f);
        }
      }
    } catch (error: unknown) {
      console.warn(
        `[driver cnt-sanvicente-anserma] no se pudieron leer los datos de ` +
          `${documentos.length} paciente(s) de citas nuevas: ` +
          `${error instanceof Error ? error.message : String(error)}. ` +
          `Las altas salen sin nombre ni teléfono.`,
      );
      return;
    }

    for (const evento of altas) {
      const f = porDocumento.get(
        (evento.payload.patientDocument as string).trim(),
      );
      if (!f) continue;
      const nombreCompleto = [f.nombre, f.segNombre, f.apellido, f.segApellido]
        .map((parte) => parte?.trim())
        .filter(Boolean)
        .join(' ');
      if (nombreCompleto) evento.payload.patientFullName = nombreCompleto;
      const telefono = f.telefono?.trim();
      if (telefono) evento.payload.patientPhone = telefono;
      // El HIS guarda la fecha de nacimiento NOT NULL, pero hay filas legadas
      // con valores imposibles: si no se puede leer, se omite en vez de mandar
      // basura que el servidor tendría que descartar igual.
      if (f.naci && /^\d{4}-\d{2}-\d{2}$/.test(f.naci.trim())) {
        evento.payload.patientBirthDateIso = f.naci.trim();
      }
      const sexo = sexoDesdeHis(mapping, f.sexo);
      if (sexo) evento.payload.patientGender = sexo;
    }
  }

  /**
   * Traduce una fila del HIS al formato canónico que entiende el motor.
   *
   * Devuelve `null` cuando la hora del HIS no se puede interpretar. Antes
   * lanzaba, y con eso se caía la vuelta ENTERA de detección: una sola fila
   * sucia —y hay un 5,7 % de ellas— dejaba al hospital sin espejar nada. El
   * llamador la omite y lleva la cuenta para que no sea un silencio.
   *
   * 🚨 EL `eventId` LLEVA `fila.el` (FE_ELAB_CIT) A PROPÓSITO — no es
   * cosmético, evita una colisión real.
   *
   * Antes era `cnt:${op}:${clave}:${fila.e}` — solo médico, hora y estado.
   * Ese trío se REPITE cada vez que el mismo cupo se agenda y se cancela más
   * de una vez, que es el régimen normal de un pozo de cupos compartido
   * (MDD1/MDD2, ver MAPEO_HIS.md §4.8): agendar vuelve a generar estado 0 en
   * la misma clave, y cancelar vuelve a reportar el mismo estado 0 que tenía
   * antes de desaparecer. El servidor recuerda cada `eventId` para siempre en
   * `SyncInbox` (sin TTL) — la SEGUNDA cancelación de ese cupo llegaba con el
   * `eventId` IDÉNTICO a la primera, la idempotencia la confundía con un
   * reintento y la descartaba en silencio. La cita quedaba viva en AgenIA
   * mientras en el HIS ya no existía, hasta que la reconciliación diaria lo
   * notara — un paciente creyendo tener una cita que el hospital no tiene, o
   * la lista de espera sin avisarse.
   *
   * `FE_ELAB_CIT` es el instante en que SE CREÓ esta fila en concreto. No
   * cambia mientras la fila exista (nunca se reescribe tras el alta) — así
   * que reintentar la entrega de la MISMA observación (una respuesta perdida
   * por un corte de red) produce el mismo `eventId`, y la idempotencia sigue
   * protegiendo eso. Pero una fila NUEVA —aunque comparta médico, hora y
   * estado con la anterior— nace en un instante distinto, así que ya no
   * colisiona.
   *
   * (Se probó primero con la hora de ESTA vuelta de `detectChanges` en vez de
   * la de creación de la fila: se descartó porque esa hora cambia en cada
   * reintento y habría roto la protección contra reintentos que sí hace
   * falta conservar — habría podido avisar dos veces a la lista de espera
   * por la misma cancelación.)
   */
  private eventoDeCita(
    op: 'INSERT' | 'CANCEL' | 'ATTENDANCE',
    clave: string,
    fila: SnapshotRow,
    ahora: string,
  ): CanonicalChangeEvent | null {
    const [medico, feHora] = clave.split('|');
    const startTimeIso = feHoraCitAIsoOrNull(feHora, this.timeZone);
    if (!startTimeIso) return null;
    return {
      // El `eventId` lo genera el AGENTE y debe ser estable para la misma
      // observación: si el mismo cambio se reportara dos veces (un reintento
      // tras un corte de red), la idempotencia del servidor lo absorbe.
      // `fila.el` es lo que distingue esta observación de otra igual de
      // (médico, hora, estado) pero de una fila distinta — ver la nota grande
      // arriba.
      eventId: `cnt:${op}:${clave}:${fila.e}:${fila.el ?? 'na'}`,
      entityType: 'APPOINTMENT',
      op,
      occurredAtIso: ahora,
      payload: {
        doctorExternalKey: medico,
        serviceExternalKey: fila.s ?? undefined,
        patientDocument: fila.h ?? undefined,
        // La hora del HIS es local; el protocolo viaja en UTC (plan §8).
        startTimeIso,
        // 🏥 La duración que el hospital le dio a ESTA cita (`NU_DURA_CIT`). Con
        // ella AgenIA crea el cupo a la medida cuando la cita no cae en su
        // rejilla. Sin dato, el servidor usa la duración configurada del médico.
        endTimeIso:
          fila.d && fila.d > 0
            ? new Date(
                new Date(startTimeIso).getTime() + fila.d * 60_000,
              ).toISOString()
            : undefined,
        // 🌐 El protocolo viaja en el vocabulario de AgenIA, no en el del
        // hospital — igual que las horas viajan en UTC. Antes se mandaba
        // `String(fila.e)`, el código crudo del HIS, contra un enum de Prisma
        // que solo entiende PENDING/ATTENDED/NO_SHOW.
        attendanceStatus:
          op === 'ATTENDANCE'
            ? (desenlaceDeAtencion(fila.e) ?? undefined)
            : undefined,
      },
    };
  }

  /**
   * Instantánea de las citas vigentes, para la reconciliación.
   *
   * Se lee `CITAS_MEDICAS` entera dentro de la ventana — sin filtrar por la
   * marca de origen. Es deliberado: reconciliar es justamente comparar TODO lo
   * que el hospital tiene contra todo lo que AgenIA cree tener, incluidas las
   * citas que el hospital agendó por ventanilla. Si se filtraran, la
   * comparación solo confirmaría lo que ya sabemos.
   *
   * ⚠️ MISMO DESFASE QUE TENÍA `detectChanges` (ver ESTADO.md, corregido
   * 2026-09-01): `FE_FECH_CIT` es una fecha LOCAL sin zona, y `mssql`
   * serializa un `Date` de JS en UTC. Filtrar la una con la otra desplaza el
   * borde de la ventana hasta un día entero según la hora en que corra la
   * reconciliación.
   *
   * Aquí no cancela nada —esto es de solo lectura—, pero sí falsea el
   * reporte que decide qué se repara: una cita real cerca del borde puede
   * faltar en la foto (la reconciliación la reporta como "el hospital no la
   * tiene" sin ser cierto) o la foto puede traer una de fuera de lo pedido
   * (comparándose contra cupos que la consulta de AgenIA nunca miró). Se
   * consulta por FECHAS LOCALES —el lenguaje de esa columna, igual que en
   * `fetchAvailability`— y se recorta el resultado a la ventana UTC real
   * que pidió el llamador: la consulta por día completo trae un
   * superconjunto, y el contrato de este método es la ventana exacta.
   */
  async snapshotAppointments(window: {
    from: Date;
    to: Date;
  }): Promise<HisAppointmentSnapshot[]> {
    const pool = this.requirePool();
    const fechaDesde = fechaCitaLocal(window.from.toISOString(), this.timeZone);
    const fechaHasta = fechaCitaLocal(window.to.toISOString(), this.timeZone);
    // Bordes como literal 'YYYYMMDD' y el superior EXCLUSIVO: así la columna
    // queda SIN envolver y el índice del hospital se puede usar. Ver
    // diaSiguienteLiteralSql().
    const desdeSql = fechaLiteralSql(fechaDesde);
    const hastaSql = diaSiguienteLiteralSql(fechaHasta);

    const filas = await pool
      .request()
      .input('desde', sql.VarChar(8), desdeSql)
      .input('hasta', sql.VarChar(8), hastaSql).query(`
        SELECT CD_CODI_MED_CIT med, FE_HORA_CIT hora, NU_HIST_PAC_CIT hist,
               CD_CODI_SER_CIT servicio
          FROM dbo.CITAS_MEDICAS
         WHERE FE_FECH_CIT >= @desde AND FE_FECH_CIT < @hasta`);

    const foto: HisAppointmentSnapshot[] = [];
    let horasIlegibles = 0;
    for (const f of filas.recordset as {
      med: string;
      hora: string;
      hist: string | null;
      servicio: string | null;
    }[]) {
      // El HIS guarda hora local; el protocolo viaja en UTC (plan §8).
      //
      // Tolerante a propósito: una sola fila con la hora corrupta hacía
      // fracasar la reconciliación COMPLETA, que es la última defensa contra
      // la deriva silenciosa. Mejor una foto a la que le falta una fila —y
      // que lo dice— que ninguna foto.
      const startTimeIso = feHoraCitAIsoOrNull(f.hora, this.timeZone);
      if (!startTimeIso) {
        horasIlegibles++;
        continue;
      }
      const inicio = new Date(startTimeIso);
      if (inicio < window.from || inicio >= window.to) continue;
      foto.push({
        doctorExternalKey: f.med,
        startTimeIso,
        patientDocument: f.hist ?? undefined,
        // 🩺 Con él, AgenIA corrige el servicio de sus cupos y sabe qué citas
        // de los servicios con los que trabaja le faltan.
        serviceExternalKey: f.servicio?.trim() || undefined,
      });
    }
    if (horasIlegibles > 0) {
      console.warn(
        `[driver cnt-sanvicente-anserma] la foto para la reconciliación omite ` +
          `${horasIlegibles} cita(s) con FE_HORA_CIT ilegible. Aparecerán como ` +
          `"el hospital no la tiene" — revisar esas filas en el HIS.`,
      );
    }
    return foto;
  }

  /**
   * 🩺 Trae las citas que la reconciliación pidió (`AppointmentImportCapableDriver`):
   * las vuelve a leer de `CITAS_MEDICAS` —solo las VIGENTES (estado 0)— y las
   * arma como altas, igual que `detectChanges`, con los datos del paciente.
   *
   * · Una sola consulta: los médicos pedidos entre la primera y la última fecha
   *   pedidas (columna sin envolver, como en la consulta caliente), y se queda
   *   con las de la lista.
   * · Las que escribió este agente no se traen: ya son de AgenIA.
   * · `eventId` = `cnt:IMPORT:` + la misma identidad de fila que el alta normal
   *   (médico, hora, estado, FE_ELAB_CIT): pedir otra vez la misma cita no la
   *   aplica dos veces, y una fila nueva en el mismo cupo es otra cita.
   */
  async importAppointments(
    keys: HisAppointmentKey[],
  ): Promise<CanonicalChangeEvent[]> {
    const pool = this.requirePool();
    const mapping = this.requireMapping();
    const pedidas = new Set<string>();
    const medicos = new Set<string>();
    const fechas: string[] = [];
    for (const k of keys) {
      const inicio = new Date(k.startTimeIso);
      if (!k.doctorExternalKey || Number.isNaN(inicio.getTime())) continue;
      pedidas.add(`${k.doctorExternalKey}|${inicio.toISOString()}`);
      medicos.add(k.doctorExternalKey);
      fechas.push(fechaCitaLocal(inicio.toISOString(), this.timeZone));
    }
    if (pedidas.size === 0) return [];
    fechas.sort();

    const req = pool
      .request()
      .input('desde', sql.VarChar(8), fechaLiteralSql(fechas[0]))
      .input(
        'hasta',
        sql.VarChar(8),
        diaSiguienteLiteralSql(fechas[fechas.length - 1]),
      );
    const marcadores = [...medicos].map((m, n) => {
      req.input(`m${n}`, sql.VarChar(20), m);
      return `@m${n}`;
    });
    const filas = await req.query<FilaCita>(`
      SELECT CD_CODI_MED_CIT med, FE_HORA_CIT hora, NU_ESTA_CIT estado,
             CD_CODI_SER_CIT servicio, NU_HIST_PAC_CIT hist,
             NU_DURA_CIT dura, DE_DESC_CIT descripcion,
             CONVERT(varchar(10), FE_FECH_CIT, 23) fecha,
             CONVERT(varchar(23), FE_ELAB_CIT, 121) elaborada
        FROM dbo.CITAS_MEDICAS
       WHERE FE_FECH_CIT >= @desde AND FE_FECH_CIT < @hasta
         AND NU_ESTA_CIT = 0
         AND CD_CODI_MED_CIT IN (${marcadores.join(', ')})`);

    const ahora = new Date().toISOString();
    const events: CanonicalChangeEvent[] = [];
    const vistas = new Set<string>();
    for (const f of filas.recordset) {
      const startTimeIso = feHoraCitAIsoOrNull(f.hora, this.timeZone);
      if (!startTimeIso) continue;
      const pedida = `${f.med}|${startTimeIso}`;
      // Una por cupo: la PK del HIS no impide dos filas vigentes iguales.
      if (!pedidas.has(pedida) || vistas.has(pedida)) continue;
      if (esMarcaPropia(mapping, f.descripcion)) continue;
      const clave = `${f.med}|${f.hora}`;
      const fila: SnapshotRow = {
        e: f.estado,
        s: f.servicio,
        h: f.hist,
        d: f.dura,
        f: f.fecha,
        el: f.elaborada,
        propia: false,
      };
      const evento = this.eventoDeCita('INSERT', clave, fila, ahora);
      if (!evento) continue;
      evento.eventId = `cnt:IMPORT:${clave}:${fila.e}:${fila.el ?? 'na'}`;
      vistas.add(pedida);
      events.push(evento);
    }

    await this.enriquecerAltasConPaciente(pool, events);
    return events;
  }

  /**
   * Avisos masivos, Fase 2 (fuente espejo) — EXCLUSIVO de este driver. Ver
   * docs/drivers/cnt-sanvicente-anserma/PLAN_AVISOS_MASIVOS.md §5.
   *
   * Satisface `NoticeRosterCapableDriver` (driver.interface.ts) de forma
   * ESTRUCTURAL — nunca se declara con `implements`, a propósito: es una
   * capacidad opt-in, no parte del contrato `HisDriver` que todo driver debe
   * cumplir.
   *
   * ═══ Por qué es la única consulta con datos de contacto ═══
   * Todas las demás consultas de este archivo mueven el documento del
   * paciente (`NU_HIST_PAC_CIT`) y nada más — el nombre y el teléfono NUNCA
   * salen del hospital salvo aquí, y solo para el médico y la ventana EXACTOS
   * que un humano pidió desde la pantalla (bajo demanda, nunca una réplica
   * continua de `PACIENTES`).
   *
   * ═══ Por qué el join es LEFT y no INNER ═══
   * Si `PACIENTES` no tiene la historia (no debería pasar — MAPEO_HIS.md §2.3
   * confirma historia=documento en el 100% de 78.654 pacientes, pero un HIS
   * de producción no es un mock), la cita igual se reporta: sin nombre y sin
   * teléfono simplemente no hay a quién escribirle, y eso lo decide el
   * servidor (documento inválido → fila descartada), no este driver.
   *
   * ═══ Por qué no hace falta la lógica de "fila duplicada" de `detectChanges` ═══
   * `NU_ESTA_CIT = 0` en el propio WHERE ya selecciona solo la fila VIGENTE —
   * la misma que esa lógica elige a mano cuando hay más de una fila por
   * médico+hora.
   */
  async fetchNoticeRoster(params: {
    doctorExternalKey: string;
    fromIso: string;
    toIso: string;
  }): Promise<HisNoticeCandidate[]> {
    const pool = this.requirePool();
    const from = new Date(params.fromIso);
    const to = new Date(params.toIso);
    const fechaDesde = fechaCitaLocal(from.toISOString(), this.timeZone);
    const fechaHasta = fechaCitaLocal(to.toISOString(), this.timeZone);
    // Bordes sargables — mismo criterio que snapshotAppointments/detectChanges:
    // ver diaSiguienteLiteralSql().
    const desdeSql = fechaLiteralSql(fechaDesde);
    const hastaSql = diaSiguienteLiteralSql(fechaHasta);

    const filas = await pool
      .request()
      .input('medico', sql.VarChar(4), params.doctorExternalKey)
      .input('desde', sql.VarChar(8), desdeSql)
      .input('hasta', sql.VarChar(8), hastaSql).query<FilaNoticeRoster>(`
        SELECT c.CD_CODI_MED_CIT med, c.CD_CODI_SER_CIT servicio, c.FE_HORA_CIT hora,
               c.NU_HIST_PAC_CIT hist,
               p.NO_NOMB_PAC nombre, p.NO_SGNO_PAC segNombre,
               p.DE_PRAP_PAC apellido, p.DE_SGAP_PAC segApellido,
               p.DE_TELE_PAC telefono, p.DE_TELE_ACOM_PAC telefonoAcom
          FROM dbo.CITAS_MEDICAS c
          LEFT JOIN dbo.PACIENTES p ON p.NU_HIST_PAC = c.NU_HIST_PAC_CIT
         WHERE c.CD_CODI_MED_CIT = @medico
           AND c.FE_FECH_CIT >= @desde AND c.FE_FECH_CIT < @hasta
           AND c.NU_ESTA_CIT = 0`);

    const candidatos: HisNoticeCandidate[] = [];
    let horasIlegibles = 0;
    let sinHistoria = 0;
    for (const f of filas.recordset) {
      const startTimeIso = feHoraCitAIsoOrNull(f.hora, this.timeZone);
      if (!startTimeIso) {
        horasIlegibles++;
        continue;
      }
      if (!f.hist) {
        sinHistoria++;
        continue;
      }
      // Filtro fino: los bordes SQL son por FECHA (día), pero fromIso/toIso
      // piden una ventana de INSTANTES — una cita a las 23:50 del día límite
      // puede caer fuera de la hora exacta aunque el día entre.
      const inicio = new Date(startTimeIso);
      if (inicio < from || inicio >= to) continue;

      const nombreCompleto = [f.nombre, f.segNombre, f.apellido, f.segApellido]
        .map((parte) => parte?.trim())
        .filter(Boolean)
        .join(' ');

      candidatos.push({
        doctorExternalKey: f.med,
        serviceExternalKey: f.servicio ?? undefined,
        startTimeIso,
        patientDocument: f.hist,
        patientFullName: nombreCompleto || undefined,
        patientPhone: f.telefono?.trim() || undefined,
        companionPhone: f.telefonoAcom?.trim() || undefined,
      });
    }
    if (horasIlegibles > 0 || sinHistoria > 0) {
      console.warn(
        `[driver cnt-sanvicente-anserma] avisos masivos (médico ${params.doctorExternalKey}): ` +
          `${horasIlegibles} cita(s) con hora ilegible, ${sinHistoria} sin historia — omitidas.`,
      );
    }
    return candidatos;
  }

  /**
   * Consulta en vivo al HIS (rastreo de paciente, Fase 2). Ver `lookup.ts` para
   * las consultas y sus defensas, y docs/drivers/cnt-sanvicente-anserma/
   * CONSULTA_EN_VIVO.md para lo que hay que medir antes de encenderla.
   *
   * Satisface `PatientLookupCapableDriver` (driver.interface.ts) de forma
   * ESTRUCTURAL — nunca se declara con `implements`, a propósito: es una
   * capacidad opt-in, no parte del contrato `HisDriver`.
   */
  async lookupAppointments(
    query: HisLookupRequestDto,
  ): Promise<ResultadoConsultaEnVivo> {
    return consultarCitasEnVivo(this.requirePool(), this.timeZone, query);
  }

  /**
   * Resumen de la atención (docs/PLAN_RESUMEN_ATENCION.md): las historias
   * terminadas desde el cursor. Ver resumen-atencion.ts para qué cuenta como
   * terminada y por qué el cursor nunca se salta una historia.
   *
   * Satisface `AttentionSummaryCapableDriver` de forma ESTRUCTURAL, como las
   * otras capacidades opt-in.
   */
  async detectFinishedAttentions(params: {
    desde: string | null;
    hasta: Date;
    inicio: Date;
    servicios: string[];
    limite: number;
  }): Promise<{ numeros: string[]; cursor: string | null }> {
    return detectarAtencionesTerminadas(
      this.requirePool(),
      this.timeZone,
      params,
    );
  }

  /** El resumen de cada historia, con lo mapeado en MAPEO_HIS.md §2.9 (rondas 1 a 6). */
  async fetchAttentionSummaries(
    numeros: string[],
    camposPlantilla: CampoPlantillaResumen[] | null,
  ): Promise<ResumenAtencionHis[]> {
    return leerResumenesDeAtencion(
      this.requirePool(),
      this.timeZone,
      numeros,
      camposPlantilla,
    );
  }

  /** Historia clínica para el médico (docs/PLAN_ATENCION_MEDICA.md, Fase 1). */
  async fetchPatientHistory(p: {
    documento: string;
    desde: string | null;
    limite: number;
  }): Promise<HistoriaClinicaHis[]> {
    return leerHistoriaDelPaciente(this.requirePool(), this.timeZone, p);
  }

  /** Seguimiento de crónicos (docs/PLAN_CRONICOS.md): solo fechas. */
  async fetchChronicFollowup(p: {
    documentos: string[];
    desde: string;
  }): Promise<CronicosInput> {
    return leerCronicos(this.requirePool(), p);
  }

  /** Catálogos para la atención médica (docs/PLAN_ATENCION_MEDICA.md, Fase 2). */
  async fetchClinicalCatalog(
    catalogo: CatalogoClinico,
  ): Promise<RenglonCatalogo[]> {
    return leerCatalogoClinico(this.requirePool(), catalogo);
  }

  /**
   * El catálogo del hospital, acotado a lo que de verdad se agenda.
   *
   * ═══ Qué entra y qué no ═══
   * `MEDICOS` tiene 588 filas y `SERVICIOS` 1.280 agendables, pero solo ~30
   * médicos tienen turnos a futuro y ~53 servicios mueven citas (bloques 30 y
   * 32). Subir el resto sería basura que alguien tendría que descartar a mano.
   * El filtro operativo NO es `NU_ESTA_MED` —229 médicos están "activos" y solo
   * 30 agendan— sino tener turnos por delante.
   *
   * ⚠️ Ese conjunto SE MUEVE: eran 30 en una corrida y 25 al día siguiente. Por
   * eso cada envío es el catálogo completo y no un incremento.
   *
   * ═══ Lo que viaja en `extra` ═══
   * · `cedula` — la clave de homologación con `DoctorProfile.cedula`. Es un
   *   dato personal: viaja solo la de los profesionales que el hospital
   *   agenda, nunca la de un paciente.
   * · `servicioDominante` / `citasDelDominante` / `serviciosDistintos` — el
   *   servicio con más citas de ese médico en 90 días. Lo necesita la decisión
   *   de producto tomada para el piloto: como el 72% de los turnos mezcla
   *   servicios y nada en el HIS dice de cuál es un cupo, AgenIA ofrece de cada
   *   médico UN servicio, y ese se elige por volumen en vez de a dedo.
   */
  /**
   * 🌾 Sábados solo para la zona rural (2026-11-19): los documentos de los
   * pacientes con zona de residencia rural. Es el campo «Zona» de la pestaña
   * «Datos Complementarios» de la ficha (`CD_CODI_ZORE_PAC`, catálogo
   * `ZONARESIDENCIA`: U urbana, R rural). Medido en ESEHSVP el 2026-11-19: 99,9 %
   * de los pacientes lo tienen lleno, coincide con la zona del barrio en el 97 %
   * y el 77 % de las citas del sábado son de pacientes R
   * (sql/ZONA_RURAL_DESCUBRIMIENTO_SOLO_LECTURA.sql). La historia ES el
   * documento (100 % de los pacientes). Solo el documento: ni nombre, ni
   * dirección, ni barrio.
   */
  async fetchRuralPatientDocuments(): Promise<string[]> {
    const pool = this.requirePool();
    const r = await pool.request().query<{ documento: string | null }>(`
      SELECT LTRIM(RTRIM(NU_HIST_PAC)) AS documento
        FROM dbo.PACIENTES
       WHERE UPPER(LTRIM(RTRIM(CD_CODI_ZORE_PAC))) = 'R'`);
    return r.recordset
      .map((f) => String(f.documento ?? '').trim())
      .filter((d) => d.length > 0);
  }

  async fetchCatalog(kind: 'DOCTOR' | 'SERVICE'): Promise<HisCatalogEntry[]> {
    const pool = this.requirePool();
    const ahoraMs = Date.now();
    const hoy = fechaCitaLocal(new Date(ahoraMs).toISOString(), this.timeZone);
    // 90 días hacia atrás: lo que se agendó de verdad, que es mejor señal de lo
    // que el hospital ofrece que cualquier bandera del catálogo.
    const desde = fechaLiteralSql(
      fechaCitaLocal(
        new Date(ahoraMs - 90 * 86_400_000).toISOString(),
        this.timeZone,
      ),
    );
    const hasta = diaSiguienteLiteralSql(hoy);

    if (kind === 'SERVICE') {
      const r = await pool
        .request()
        .input('desde', sql.VarChar(8), desde)
        .input('hasta', sql.VarChar(8), hasta).query<FilaServicio>(`
          SELECT c.CD_CODI_SER_CIT              AS codigo,
                 MAX(s.NO_NOMB_SER)             AS nombre,
                 COUNT(*)                       AS citas,
                 COUNT(DISTINCT c.CD_CODI_MED_CIT) AS medicos
            FROM dbo.CITAS_MEDICAS c
            LEFT JOIN dbo.SERVICIOS s ON s.CD_CODI_SER = c.CD_CODI_SER_CIT
           WHERE c.FE_FECH_CIT >= @desde AND c.FE_FECH_CIT < @hasta
             AND c.CD_CODI_SER_CIT IS NOT NULL
           GROUP BY c.CD_CODI_SER_CIT
           ORDER BY COUNT(*) DESC`);

      return r.recordset.map((f) => ({
        externalKey: String(f.codigo).trim(),
        label: (f.nombre ?? String(f.codigo)).trim(),
        extra: {
          citas90d: String(f.citas),
          medicosQueLoPrestan: String(f.medicos),
        },
      }));
    }

    const r = await pool
      .request()
      .input('hoy', sql.VarChar(8), fechaLiteralSql(hoy))
      .input('desde', sql.VarChar(8), desde)
      .input('hasta', sql.VarChar(8), hasta).query<FilaMedico>(`
        WITH con_turnos AS (
            SELECT DISTINCT CD_MED_TUME AS med
              FROM dbo.TURNOS_MEDICOS
             WHERE FE_FECH_TUME >= @hoy
        ),
        volumen AS (
            SELECT CD_CODI_MED_CIT AS med,
                   CD_CODI_SER_CIT AS ser,
                   COUNT(*)        AS n,
                   ROW_NUMBER() OVER (
                       PARTITION BY CD_CODI_MED_CIT ORDER BY COUNT(*) DESC
                   )               AS rn
              FROM dbo.CITAS_MEDICAS
             WHERE FE_FECH_CIT >= @desde AND FE_FECH_CIT < @hasta
               AND CD_CODI_SER_CIT IS NOT NULL
             GROUP BY CD_CODI_MED_CIT, CD_CODI_SER_CIT
        )
        SELECT m.CD_CODI_MED   AS codigo,
               m.NO_NOMB_MED   AS nombre,
               m.DE_CARG_MED   AS cargo,
               m.NU_ESTA_MED   AS estado,
               m.NU_DOCU_MED   AS cedula,
               m.TX_EMAIL_MED  AS email,
               v.ser           AS servicio_dominante,
               v.n             AS citas_dominante,
               (SELECT COUNT(*) FROM volumen v2 WHERE v2.med = m.CD_CODI_MED) AS servicios
          FROM dbo.MEDICOS m
          JOIN con_turnos t ON t.med = m.CD_CODI_MED
          LEFT JOIN volumen v ON v.med = m.CD_CODI_MED AND v.rn = 1
         ORDER BY m.CD_CODI_MED`);

    return r.recordset.map((f) => {
      const extra: Record<string, string> = {};
      // `v` acepta solo lo que las columnas pueden traer. Con `unknown`, el
      // `String(v)` de abajo aceptaba un objeto y lo convertía en
      // "[object Object]" sin que nada se quejara.
      const poner = (k: string, v: string | number | null | undefined) => {
        const t = v === null || v === undefined ? '' : String(v).trim();
        if (t !== '') extra[k] = t;
      };
      poner('cedula', f.cedula);
      poner('cargo', f.cargo);
      poner('estado', f.estado);
      poner('email', f.email);
      poner('servicioDominante', f.servicio_dominante);
      poner('citasDelDominante', f.citas_dominante);
      poner('serviciosDistintos', f.servicios);
      return {
        externalKey: String(f.codigo).trim(),
        label: (f.nombre ?? String(f.codigo)).trim(),
        extra,
      };
    });
  }

  async createAppointment(evt: CanonicalChangeEvent): Promise<DriverResult> {
    // En una transacción: la revisión de cruces de `crearCita` (H11) toma un
    // bloqueo de rango sobre las citas de ese médico ese día, y ese bloqueo
    // tiene que durar hasta el INSERT. Si algo falla, no queda nada a medias.
    const tx = this.requirePool().transaction();
    await tx.begin();
    try {
      const resultado = await this.crearCita(tx, evt);
      if (resultado.success) await tx.commit();
      else await tx.rollback();
      return resultado;
    } catch (error) {
      await tx.rollback().catch(() => undefined);
      throw error;
    }
  }

  /**
   * El alta de verdad, sobre el ejecutor que se le pase.
   *
   * Separada de `createAppointment` para que `rescheduleAppointment` pueda
   * escribirla dentro de SU transacción, junto con la anulación de la cita
   * anterior. Un alta suelta usa el pool y se comporta igual que siempre.
   *
   * `convenioAnterior`: solo al cambiar la fecha, el convenio de la cita que
   * se mueve (ver `convenioAlReagendar`).
   */
  private async crearCita(
    ej: Ejecutor,
    evt: CanonicalChangeEvent,
    opciones: { convenioAnterior?: number | null } = {},
  ): Promise<DriverResult> {
    const p = evt.payload;

    // El motor genérico ya rechaza los eventos sin homologar antes de llegar
    // aquí (ver engine.applyOutboxEvent). Esto es la segunda línea: el driver
    // NO escribe una cita a medias ni aunque se lo pidan.
    const faltan = [
      !p.doctorExternalKey && 'médico',
      !p.serviceExternalKey && 'servicio',
      !p.patientDocument && 'documento del paciente',
      !p.startTimeIso && 'hora de la cita',
    ].filter(Boolean);
    if (faltan.length > 0) {
      return {
        success: false,
        message: `faltan datos para escribir la cita: ${faltan.join(', ')}`,
      };
    }

    const mapping = this.requireMapping();

    try {
      const feHora = formatFeHoraCit(p.startTimeIso!, this.timeZone);
      const feFecha = fechaCitaLocal(p.startTimeIso!, this.timeZone);
      const datosConvenio = {
        epsNit: p.epsNit,
        patientRegime: p.patientRegime,
        serviceExternalKey: p.serviceExternalKey,
      };
      const convenio =
        opciones.convenioAnterior === undefined
          ? resolveConvenio(mapping, datosConvenio)
          : convenioAlReagendar(
              mapping,
              datosConvenio,
              opciones.convenioAnterior,
            );

      await this.ensurePaciente(ej, p);

      // El consultorio sale del turno del médico ese día, y con él la duración.
      // Es la regla documentada en MAPEO_HIS.md §2.5bis; si el turno no existe,
      // la cita no debería crearse: el médico no atiende ese día.
      const turno = await this.turnoDelDia(ej, p.doctorExternalKey!, feFecha);
      if (!turno) {
        return {
          success: false,
          // 🏥 Rechazo DEFINITIVO (2026-10-29): el hospital no tiene a ese médico
          // ese día —ajustó su agenda después de que AgenIA ofreció el cupo—, y
          // reintentarlo no crea el turno. Antes se reintentaba diez veces, el
          // evento acababa en dead-letter y la paciente quedaba con «estoy
          // confirmando con el hospital» sin respuesta. Con la marca, la API
          // anula la cita en AgenIA, cierra el cupo y el bot le ofrece otra hora.
          rechazoDelHis: true,
          message:
            `El médico ${p.doctorExternalKey} no tiene turno el ${feFecha}: ` +
            `la agenda de AgenIA y la del HIS no coinciden.`,
        };
      }

      // 🕒 La HORA también tiene que caer dentro de un turno de ese día
      // (2026-10-29). El hospital a veces quita horas y deja el turno del día (la
      // Dra. Osorio dejó de atender de 12:00 a 13:30 el 30-oct): entre una lectura
      // de la agenda y la siguiente, AgenIA podía ofrecer una de esas horas y el
      // HIS la aceptaba igual. Solo se mira el INICIO de la cita: la duración del
      // cupo de AgenIA y la del hospital pueden diferir en unos minutos, y un
      // rechazo por eso le quitaría la cita a un paciente que sí cabe.
      const horaLocal = feHora.slice(11, 16);
      if (
        !(await this.horaEnElTurno(
          ej,
          p.doctorExternalKey!,
          feFecha,
          horaLocal,
        ))
      ) {
        return {
          success: false,
          // Definitivo, como el de arriba: reintentar no le devuelve la hora.
          rechazoDelHis: true,
          message:
            `El médico ${p.doctorExternalKey} no atiende a las ${horaLocal} ` +
            `el ${feFecha}: esa hora no está en su turno.`,
        };
      }

      const duracion =
        p.startTimeIso && p.endTimeIso
          ? Math.round(
              (new Date(p.endTimeIso).getTime() -
                new Date(p.startTimeIso).getTime()) /
                60000,
            )
          : mapping.duracionMinutos;

      // 🛡️ H11 (PLAN_AGENDA_HUECOS.md): la llave del HIS solo frena la MISMA
      // hora. Antes de escribir se revisa que la cita no se CRUCE con ninguna
      // otra del médico ese día (una de 06:30 de 20 min choca con una de
      // 06:40). `UPDLOCK, HOLDLOCK` deja el rango tomado hasta el final de la
      // transacción: entre esta lectura y el INSERT no se cuela nadie que
      // también lea con bloqueo. Solo lee `CITAS_MEDICAS`; no toca huecos.
      const choque = await this.citaQueSeCruza(
        ej,
        p.doctorExternalKey!,
        feFecha,
        p.startTimeIso!,
        duracion,
      );
      if (choque) {
        return {
          success: false,
          rechazoDelHis: true,
          message:
            `El cupo del médico ${p.doctorExternalKey} a las ` +
            `${formatFeHoraCit(p.startTimeIso!, this.timeZone)} se cruza con otra ` +
            `cita del HIS (${choque.hora}, ${choque.minutos} min).`,
        };
      }

      await ej
        .request()
        .input('med', sql.VarChar(4), p.doctorExternalKey)
        .input('hora', sql.VarChar(18), feHora)
        .input('ser', sql.VarChar(12), p.serviceExternalKey)
        .input('hist', sql.VarChar(20), p.patientDocument)
        .input('dura', sql.Int, duracion)
        // Literal 'YYYYMMDD', no un Date: ver fechaLiteralSql(). Un Date se
        // serializa en UTC y le pegaba cinco horas a la fecha del hospital.
        .input('fecha', sql.VarChar(8), fechaLiteralSql(feFecha))
        .input(
          'esp',
          sql.VarChar(3),
          resolveEspecialidad(mapping, p.serviceExternalKey),
        )
        .input('cons', sql.VarChar(8), turno.consultorio)
        .input('conv', sql.Int, convenio)
        .input('desc', sql.VarChar(600), marcaDeOrigen(mapping, p.origin))
        .input('ceco', sql.VarChar(11), mapping.centroCostos ?? null)
        .input('luat', sql.VarChar(2), mapping.lugarAtencion)
        // `FE_SOLI_CIT` NO es la fecha de creación: es la fecha y hora que
        // SOLICITÓ el paciente. El hospital la escribe igual a `FE_HORA_CIT`
        // salvo cuando le asigna otro cupo del que pidió (29 de 30 en la
        // muestra de `AUDITOR` del 2026-09-10 — MAPEO_HIS.md §2.8). Como el
        // bot agenda exactamente el cupo que el paciente escogió, aquí
        // coinciden siempre. Iba `GETDATE()` y falseaba en silencio los tres
        // reportes de oportunidad del hospital.
        .input('soli', sql.VarChar(19), fechaHoraLiteralSql(feHora)).query(`
          INSERT INTO dbo.CITAS_MEDICAS (
            CD_CODI_MED_CIT, FE_HORA_CIT, NU_ESTA_CIT, CD_CODI_SER_CIT,
            NU_HIST_PAC_CIT, NU_DURA_CIT, FE_ELAB_CIT, FE_FECH_CIT,
            NU_DIA_CIT, NU_NUME_MOVI_CIT, NU_PRIM_CIT, NU_CONE_CALL_CIT,
            NU_TIPO_CIT, CD_CODI_ESP_CIT, CD_CODI_CONS_CIT, NU_NUME_CONV_CIT,
            DE_DESC_CIT, CD_CODI_CECO_CIT, CD_CODI_LUAT_CIT, FE_SOLI_CIT
          ) VALUES (
            @med, @hora, 0, @ser,
            @hist, @dura, GETDATE(), @fecha,
            0, 0, 0, 0,
            0, @esp, @cons, @conv,
            @desc, @ceco, @luat, @soli
          )`);

      await this.auditarEnHIS(ej, {
        tabla: 'CITAS_MEDICAS',
        trans: '1',
        desc: `AgenIA — alta de cita: médico=${p.doctorExternalKey} hora=${feHora} documento=${p.patientDocument}`,
      });

      return { success: true };
      // `sql.RequestError` es lo que lanza mssql ante un error del servidor, y
      // su `number` es el código de error de SQL Server. Tiparlo así —en vez
      // de `any`— es lo que garantiza que 2627/2601 se sigan comparando contra
      // el campo que existe de verdad.
    } catch (error) {
      // `| null | undefined` NO sobra, y el `?.` de abajo tampoco: un driver
      // puede recibir un `throw null` de una librería, y sin el encadenamiento
      // opcional este mismo catch reventaría con un TypeError — sustituyendo
      // el motivo real del fallo por otro inventado aquí dentro.
      const err = error as Partial<sql.RequestError> | null | undefined;
      // Violación de la PK (médico + hora + estado): ese cupo YA está vendido
      // en el HIS. No es un fallo del agente, es el detector natural de
      // colisión que la Fase 0 identificó — y la política de este hospital es
      // que el HIS gana. Se reporta como fallo para que quede auditado, pero
      // con un mensaje que dice qué pasó de verdad.
      if (err?.number === 2627 || err?.number === 2601) {
        return {
          success: false,
          rechazoDelHis: true,
          message:
            `El cupo del médico ${p.doctorExternalKey} a las ` +
            `${formatFeHoraCit(p.startTimeIso!, this.timeZone)} ya está ocupado en el HIS.`,
        };
      }
      if (error instanceof MappingIncompletoError) {
        return { success: false, message: error.message };
      }
      throw error;
    }
  }

  /**
   * La primera cita del HIS de ese médico, ese día, que se cruza con
   * `[inicio, inicio + minutos)`, o null. Cada cita se mide con SU duración
   * (`NU_DURA_CIT`); sin ella, con la del médico. Las horas ilegibles (citas
   * extra sin hora) se ignoran: no ocupan tiempo de agenda.
   */
  private async citaQueSeCruza(
    ej: Ejecutor,
    medico: string,
    feFecha: string,
    inicioIso: string,
    minutos: number,
  ): Promise<{ hora: string; minutos: number } | null> {
    const mapping = this.requireMapping();
    const filas = await ej
      .request()
      .input('med', sql.VarChar(4), medico)
      .input('desde', sql.VarChar(8), fechaLiteralSql(feFecha))
      .input('hasta', sql.VarChar(8), diaSiguienteLiteralSql(feFecha)).query(`
        SELECT FE_HORA_CIT hora, NU_DURA_CIT dura
          FROM dbo.CITAS_MEDICAS WITH (UPDLOCK, HOLDLOCK)
         WHERE CD_CODI_MED_CIT = @med
           AND FE_FECH_CIT >= @desde AND FE_FECH_CIT < @hasta`);

    const a = new Date(inicioIso).getTime();
    const b = a + minutos * 60_000;
    for (const f of (filas.recordset ?? []) as {
      hora: string;
      dura: number | null;
    }[]) {
      const iso = feHoraCitAIsoOrNull(String(f.hora).trim(), this.timeZone);
      if (!iso) continue;
      const ini = new Date(iso).getTime();
      const dur =
        f.dura && f.dura > 0
          ? f.dura
          : duracionDeServicio(mapping, undefined, medico);
      if (ini < b && a < ini + dur * 60_000) {
        return { hora: String(f.hora).trim().slice(-5), minutos: dur };
      }
    }
    return null;
  }

  /**
   * Crea el paciente en `PACIENTES` si no existe.
   *
   * El HIS tiene una FK: solo pacientes existentes pueden tener cita. La
   * historia ES el documento (confirmado en el 100% de los 78.654 pacientes),
   * y `FE_NACI_PAC`/`NU_SEXO_PAC` son NOT NULL — de ahí que el chatbot ahora
   * los pregunte.
   */
  private async ensurePaciente(
    ej: Ejecutor,
    p: CanonicalChangeEvent['payload'],
  ): Promise<void> {
    const mapping = this.requireMapping();

    const existe = await ej
      .request()
      .input('hist', sql.VarChar(20), p.patientDocument)
      .query('SELECT 1 AS x FROM dbo.PACIENTES WHERE NU_HIST_PAC = @hist');
    if (existe.recordset.length > 0) return;

    // El tipo de documento sale de la edad de hoy en el hospital: el chat no
    // lo pregunta, y un niño no puede quedar con cédula (ver la función). Un
    // nacimiento ilegible cuenta como faltante: es el mismo rechazo
    // definitivo, y el chat le vuelve a pedir el dato al paciente.
    const tipoDocumento = p.patientBirthDateIso
      ? tipoDocumentoPorEdad(
          p.patientBirthDateIso,
          fechaCitaLocal(new Date().toISOString(), this.timeZone),
        )
      : null;

    if (!p.patientBirthDateIso || tipoDocumento === null || !p.patientGender) {
      throw new MappingIncompletoError(
        `El paciente ${p.patientDocument} no existe en el HIS y faltan datos ` +
          `para darlo de alta (nacimiento y/o sexo). PACIENTES los exige NOT NULL.`,
      );
    }

    // Si el paciente dio la frontera en el chatbot, se usa tal cual: no hay
    // nada que adivinar. La heurística queda solo para los pacientes
    // anteriores al cambio y para los que no vienen por WhatsApp.
    const nombre = p.patientNombres
      ? partirNombreDado(p.patientNombres, p.patientApellidos)
      : partirNombre(p.patientFullName);

    await ej
      .request()
      .input('hist', sql.VarChar(20), p.patientDocument)
      .input('docu', sql.VarChar(20), p.patientDocument)
      .input('tipd', sql.TinyInt, tipoDocumento)
      // El HIS parte el nombre en cuatro columnas, y `NO_NOMB_PAC` es solo el
      // PRIMER NOMBRE, varchar(20). Meter ahí el nombre completo reventaba el
      // INSERT en producción con el error 8152 — ver partirNombre().
      .input('nomb', sql.VarChar(20), nombre.primerNombre)
      .input('sgno', sql.VarChar(20), nombre.segundoNombre)
      .input('prap', sql.VarChar(30), nombre.primerApellido)
      .input('sgap', sql.VarChar(30), nombre.segundoApellido)
      .input('naci', sql.DateTime, new Date(p.patientBirthDateIso))
      .input('sexo', sql.TinyInt, mapSexo(mapping, p.patientGender)).query(`
        INSERT INTO dbo.PACIENTES (
          NU_HIST_PAC, NU_DOCU_PAC, NU_TIPD_PAC,
          NO_NOMB_PAC, NO_SGNO_PAC, DE_PRAP_PAC, DE_SGAP_PAC,
          FE_NACI_PAC, NU_SEXO_PAC, FE_HIST_PAC, NU_EXTR_PAC
        ) VALUES (@hist, @docu, @tipd, @nomb, @sgno, @prap, @sgap,
                  @naci, @sexo, GETDATE(), 0)`);

    await this.auditarEnHIS(ej, {
      tabla: 'PACIENTES',
      trans: '1',
      desc: `AgenIA — alta de paciente: documento=${p.patientDocument}`,
    });
  }

  /**
   * Versión que se reporta en `AUDITOR.AudVerExe`, junto a la de la app
   * nativa ('20.4.0' en toda la muestra medida el 2026-09-10). No necesita
   * seguir la del `package.json` del monorepo — es un identificador estable
   * para que el hospital filtre "qué hizo AGENIA" en su propia auditoría.
   */
  private static readonly AUDIT_VERSION = 'AGENIA-1';

  /**
   * Registra la escritura en `dbo.AUDITOR`, igual que hace la aplicación
   * nativa del hospital (confirmado 2026-09-10 — MAPEO_HIS.md §2.6-2.8:
   * `AudUser` es literalmente el "Asignada Por" que el hospital pidió el
   * 2026-08-23, y `AUDITOR` no se llena por trigger sino porque cada app
   * llama a `PA_Ins_AUDITOR` explícitamente).
   *
   * ⚠️ BEST-EFFORT A PROPÓSITO: nunca debe tumbar la escritura real. El
   * permiso `EXECUTE ON dbo.PA_Ins_AUDITOR` es un GRANT nuevo (ver
   * sql/AGENIA_SYNC_SETUP.sql) que puede no estar aplicado todavía en algún
   * entorno — y aunque lo esté, perder una línea de auditoría es aceptable;
   * perder o abortar una cita no. Por eso el catch de aquí no relanza, solo
   * avisa por consola: un `Msg 229` (EXECUTE denegado) es severidad 14, no
   * "doom-ea" la transacción activa si la llamada corre dentro de una — pero
   * aun si SQL Server se comportara distinto, este catch es la barrera real.
   *
   * Alcance deliberado, no exhaustivo: solo INSERT de `CITAS_MEDICAS` y
   * `PACIENTES`, que es lo único que la app nativa audita hoy (medido en 3
   * meses de `AUDITOR`). Las cancelaciones del agente NO se auditan aquí — el
   * hospital tampoco audita las suyas; quedan en `CITAS_ANULADAS` con su
   * motivo (§2.7). `AudDesc` lleva solo la llave natural de la fila —nunca
   * datos de la conversación de WhatsApp ni el payload completo— mismo
   * criterio que se usó para no guardar la fila cruda de un padrón aceptado.
   */
  private async auditarEnHIS(
    ej: Ejecutor,
    params: {
      tabla: 'CITAS_MEDICAS' | 'PACIENTES';
      trans: '1' | '2';
      desc: string;
    },
  ): Promise<void> {
    try {
      await // La hora la pone el reloj del HIS (GETDATE), igual que FE_ELAB_CIT.
      // Iba `new Date()` como sql.DateTime y mssql lo serializa en UTC:
      // AUDITOR quedaba cinco horas adelante de la cita que auditaba
      // (16:07:55 contra 11:07:55 en PRUEBAS, 2026-10-03). Un EXEC no
      // admite GETDATE() como argumento, de ahí la variable.
      ej
        .request()
        .input('user', sql.VarChar(60), 'AGENIA')
        .input('tabla', sql.VarChar(100), params.tabla)
        .input('trans', sql.VarChar(1), params.trans)
        .input('desc', sql.VarChar(600), params.desc)
        .input('ver', sql.VarChar(50), CntSanVicenteAnsermaDriver.AUDIT_VERSION)
        .query(`
          DECLARE @ahora datetime = GETDATE();
          EXEC dbo.PA_Ins_AUDITOR
            @AudFech = @ahora, @AudUser = @user, @AudTabla = @tabla,
            @AudTrans = @trans, @AudDesc = @desc, @AudVerExe = @ver`);
    } catch (error) {
      console.warn(
        `[driver cnt-sanvicente-anserma] no se pudo auditar en AUDITOR ` +
          `(${params.tabla}, trans=${params.trans}): ` +
          `${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /** Turno del médico ese día: de ahí salen el consultorio y la disponibilidad. */
  private async turnoDelDia(
    ej: Ejecutor,
    medico: string,
    fechaIso: string,
  ): Promise<FilaTurno | null> {
    const r = await ej
      .request()
      .input('med', sql.VarChar(4), medico)
      // Mismo motivo que en el INSERT: `FE_FECH_TUME` es una fecha sin zona.
      // El `CAST(... AS date)` disimulaba el desfase mientras el agente
      // corriera al oeste de UTC — desde una zona al este, la comparación
      // caía en el día anterior y el médico "no tenía turno".
      .input('fecha', sql.VarChar(8), fechaLiteralSql(fechaIso))
      .query<FilaTurno>(`
        SELECT TOP 1 CD_CODI_CONS_TUME AS consultorio
          FROM dbo.TURNOS_MEDICOS
         WHERE CD_MED_TUME = @med
           AND CAST(FE_FECH_TUME AS date) = CAST(@fecha AS date)
           AND ID_DISP_TUME = '1'`);
    return r.recordset[0] ?? null;
  }

  /**
   * ¿La hora (`HH:MM`, local) cae dentro de un turno disponible del médico ese
   * día? `FE_HOIN_TUME`/`FE_HOFI_TUME` son horas sobre la fecha base 1900-01-01:
   * se comparan como texto `HH:MM` (estilo 108), con el fin excluido.
   */
  private async horaEnElTurno(
    ej: Ejecutor,
    medico: string,
    fechaIso: string,
    hora: string,
  ): Promise<boolean> {
    const r = await ej
      .request()
      .input('med', sql.VarChar(4), medico)
      .input('fecha', sql.VarChar(8), fechaLiteralSql(fechaIso))
      .input('hora', sql.VarChar(5), hora).query(`
        SELECT TOP 1 1 AS x
          FROM dbo.TURNOS_MEDICOS
         WHERE CD_MED_TUME = @med
           AND CAST(FE_FECH_TUME AS date) = CAST(@fecha AS date)
           AND ID_DISP_TUME = '1'
           AND CONVERT(varchar(5), FE_HOIN_TUME, 108) <= @hora
           AND @hora < CONVERT(varchar(5), FE_HOFI_TUME, 108)`);
    return r.recordset.length > 0;
  }

  private requirePool(): sql.ConnectionPool {
    if (!this.pool) throw new Error('El driver no está conectado al HIS.');
    return this.pool;
  }

  private requireMapping(): AnsermaMapping {
    if (!this.mapping) {
      throw new Error(
        'Falta mappingJson en HospitalMirrorConfig: sin la tabla de convenios, ' +
          'sedes y equivalencias no se puede escribir en el HIS.',
      );
    }
    return this.mapping;
  }

  /**
   * Cancelar = DELETE de `CITAS_MEDICAS` + INSERT de auditoría en
   * `CITAS_ANULADAS`.
   *
   * No es un cambio de estado en sitio: lo confirmó el propio hospital
   * ejecutando una cancelación real desde su aplicación (evidencia del
   * 2026-08-23). Las dos escrituras van en UNA transacción — dejar la cita
   * borrada sin su registro de auditoría le rompería los reportes al hospital.
   *
   * `CITAS_ANULADAS` no tiene PK ni índices: es un log de auditoría puro, así
   * que se inserta sin más.
   *
   * 🛡️ Solo se borra la cita del MISMO paciente (2026-10-15): la del médico a esa
   * hora tiene que ser de su documento. Si en el hospital es de otro —AgenIA tenía
   * una foto vieja de ese cupo—, no se toca nada y se reporta como rechazo del HIS.
   */
  async cancelAppointment(evt: CanonicalChangeEvent): Promise<DriverResult> {
    const p = evt.payload;
    if (!p.doctorExternalKey || !p.startTimeIso) {
      return {
        success: false,
        message: 'faltan médico u hora para identificar la cita a cancelar',
      };
    }
    if (!documentoComparable(p.patientDocument)) {
      return {
        success: false,
        message:
          'falta el documento del paciente: sin él no se puede comprobar de quién es la cita, y no se cancela',
      };
    }

    const mapping = this.requireMapping();
    const pool = this.requirePool();
    const feHora = formatFeHoraCit(p.startTimeIso, this.timeZone);

    const tx = pool.transaction();
    await tx.begin();
    try {
      const resultado = await this.copiarAAnuladas(tx, {
        medico: p.doctorExternalKey,
        feHora,
        documento: p.patientDocument as string,
        motivo: mapping.motivoAnulacion,
        observacion:
          p.cancelObservations ??
          `Cancelada por el paciente vía ${nombreDelCanal(p.origin)}`,
      });

      if (resultado.estado === 'OTRO_PACIENTE') {
        await tx.rollback();
        return {
          success: false,
          rechazoDelHis: true,
          message:
            'en el hospital, la cita de ese médico a esa hora es de otro paciente: no se canceló nada',
        };
      }
      if (resultado.estado === 'NO_ESTABA') {
        // No estaba: o el hospital ya la canceló por su lado, o nunca llegó a
        // escribirse. En ambos casos el resultado deseado ya se cumple, así
        // que se reporta como éxito — reintentar no cambiaría nada.
        await tx.rollback();
        return { success: true, message: 'La cita ya no existía en el HIS.' };
      }

      await tx.commit();
      return { success: true };
    } catch (error) {
      await tx.rollback().catch(() => undefined);
      throw error;
    }
  }

  /**
   * Reagendar = cancelar la vieja y crear la nueva, en una transacción.
   *
   * Es la decisión explícita del hospital: su HIS no tiene movimiento nativo
   * de citas. La observación de la anulación dice que fue un reagendamiento
   * para que su tasa de cancelación —hoy del 8-9%— no se infle sola.
   */
  async rescheduleAppointment(
    evt: CanonicalChangeEvent,
  ): Promise<DriverResult> {
    const p = evt.payload;
    if (!p.previousStartTimeIso || !p.previousDoctorExternalKey) {
      return {
        success: false,
        message: 'no se conoce el cupo anterior: no se puede reagendar sin él',
      };
    }

    if (!documentoComparable(p.patientDocument)) {
      return {
        success: false,
        message:
          'falta el documento del paciente: sin él no se puede comprobar de quién es la cita anterior, y no se reagenda',
      };
    }

    const mapping = this.requireMapping();
    const pool = this.requirePool();
    const tx = pool.transaction();
    await tx.begin();
    try {
      const anterior = await this.copiarAAnuladas(tx, {
        medico: p.previousDoctorExternalKey,
        feHora: formatFeHoraCit(p.previousStartTimeIso, this.timeZone),
        documento: p.patientDocument as string,
        motivo: mapping.motivoAnulacion,
        observacion: `Reagendada por el paciente vía ${nombreDelCanal(p.origin)}`,
      });
      // 🛡️ La cita de antes, en el hospital, es de OTRO paciente: no se borra ni se
      // crea nada. La API devuelve la cita a su hora anterior (H10) y el bot se lo
      // dice al paciente. Si NO_ESTABA, se sigue como siempre: se crea la nueva.
      if (anterior.estado === 'OTRO_PACIENTE') {
        await tx.rollback();
        return {
          success: false,
          rechazoDelHis: true,
          message:
            'no se reagendó: en el hospital, la cita anterior de ese médico a esa hora es de otro paciente',
        };
      }

      // El alta de la cita nueva reusa la MISMA lógica que un alta suelta
      // —convenio, consultorio, alta de paciente, validaciones— pero sobre
      // esta transacción. Duplicarla aquí sería garantizar que las dos
      // versiones se separen con el tiempo.
      //
      // 💳 Con el convenio de la cita que se mueve (2026-11-17): una cita del
      // hospital no tiene EPS en AgenIA y la nueva salía como particular.
      const alta = await this.crearCita(tx, evt, {
        convenioAnterior:
          anterior.estado === 'ANULADA' ? anterior.convenio : null,
      });

      // 🛡️ Si la cita nueva no se pudo crear, la vieja NO se puede haber
      // ido. Antes esto no era así: la anulación hacía `commit` y solo
      // DESPUÉS se intentaba el alta, fuera de la transacción. Si el alta
      // fallaba —el médico no tiene turno ese día, el cupo ya está vendido en
      // el HIS— el paciente se quedaba sin NINGUNA cita: la vieja borrada y
      // la nueva nunca escrita, mientras AgenIA creía haberla movido.
      // Reagendar es mover, y mover es una sola cosa o ninguna.
      if (!alta.success) {
        await tx.rollback();
        return {
          success: false,
          // 🏥 H10: si el HIS rechazó la hora nueva de forma definitiva (ya
          // tomada o se cruza, H11), se dice: la API devuelve la cita a su hora
          // anterior —la que el hospital conserva tras este rollback— y el bot
          // le ofrece otra al paciente. Sin la marca, se reintentaba diez veces
          // y acababa en la bandeja con el paciente creyendo la fecha nueva.
          ...(alta.rechazoDelHis ? { rechazoDelHis: true } : {}),
          message: `no se reagendó, la cita anterior sigue en pie: ${alta.message ?? 'el alta falló'}`,
        };
      }

      await tx.commit();
      return { success: true };
    } catch (error) {
      await tx.rollback().catch(() => undefined);
      throw error;
    }
  }

  /**
   * Mueve una cita de `CITAS_MEDICAS` a `CITAS_ANULADAS` dentro de una
   * transacción:
   *
   *   · NO_ESTABA     → no hay cita viva de ese médico a esa hora: nada que mover.
   *   · OTRO_PACIENTE → la hay, pero de otro documento: NO se toca.
   *   · ANULADA       → era del paciente: copiada y borrada. Lleva su convenio
   *                     (`NU_NUME_CONV_CIT`), que la cita nueva conserva al
   *                     cambiar la fecha (ver `convenioAlReagendar`).
   *
   * La cita viva se lee primero CON BLOQUEO (UPDLOCK, HOLDLOCK hasta el fin de la
   * transacción): entre leerla y borrarla nadie la puede cambiar. Y el borrado
   * repite el documento leído, así que solo puede tocar ESA fila.
   */
  private async copiarAAnuladas(
    tx: sql.Transaction,
    datos: {
      medico: string;
      feHora: string;
      /** El documento del paciente de AgenIA: la cita tiene que ser suya. */
      documento: string;
      motivo: string;
      observacion: string;
    },
  ): Promise<ResultadoAnulacion> {
    const viva = await tx
      .request()
      .input('med', sql.VarChar(4), datos.medico)
      .input('hora', sql.VarChar(18), datos.feHora).query(`
        SELECT NU_HIST_PAC_CIT hist, NU_NUME_CONV_CIT conv
          FROM dbo.CITAS_MEDICAS WITH (UPDLOCK, ROWLOCK, HOLDLOCK)
         WHERE CD_CODI_MED_CIT = @med AND FE_HORA_CIT = @hora AND NU_ESTA_CIT = 0`);
    let fila = (
      viva.recordset as { hist: string | null; conv?: number | null }[]
    )[0];
    // La hora TAL CUAL está guardada: la copia y el borrado la repiten.
    let horaGuardada = datos.feHora;
    if (!fila) {
      // 🕐 La misma hora escrita de otra forma (2026-10-22): el hospital podría
      // tenerla como '7:10' y AgenIA la busca como '07:10'. Sin esto, la cita
      // «no estaba», la cancelación salía como hecha y el hospital la conservaba.
      // Se buscan las citas vivas de ese médico ese día —con el mismo bloqueo— y
      // se toma la que tiene la misma hora al leerla; la del paciente, si hay dos.
      const otraForma = await this.citaVivaConLaMismaHora(tx, datos);
      if (!otraForma) return { estado: 'NO_ESTABA' };
      fila = { hist: otraForma.hist, conv: otraForma.conv };
      horaGuardada = otraForma.hora;
    }
    if (!mismoDocumento(fila.hist, datos.documento)) {
      return { estado: 'OTRO_PACIENTE' };
    }
    // El valor TAL CUAL está guardado (con sus espacios o ceros): el borrado lo
    // repite y así solo alcanza a la fila que se comprobó.
    const histGuardada = fila.hist as string;

    // Copia campo a campo: `CITAS_ANULADAS` repite las columnas de
    // `CITAS_MEDICAS` con sufijo _CIAN, más motivo y observaciones.
    //
    // ⚠️ `AND NU_ESTA_CIT = 0` no es un refinamiento — sin él se cancela lo
    // que no se debía.
    //
    // La PK de `CITAS_MEDICAS` es (médico, hora, ESTADO) — el estado integra
    // la clave (MAPEO_HIS.md §1) precisamente para que dos citas puedan
    // coexistir en el mismo médico+hora si tienen estados distintos. Eso pasa
    // de verdad: la aplicación del hospital hace el desenlace de atención con
    // un UPDATE en sitio (0→1/2), lo que LIBERA la tupla (médico, hora, 0) —
    // y nada impide que esa hora se vuelva a agendar después. Filtrar solo
    // por (médico, hora), como hacía este método, significaba que cancelar la
    // cita nueva (estado 0) también copiaba y BORRABA la cita ya atendida
    // (estado 1/2) que compartía la misma hora: un paciente ya atendido
    // desaparecía de la historia del hospital por la cancelación de otro.
    const copia = await tx
      .request()
      .input('med', sql.VarChar(4), datos.medico)
      .input('hora', sql.VarChar(18), horaGuardada)
      .input('hist', sql.VarChar(20), histGuardada)
      .input('moti', sql.VarChar(2), datos.motivo)
      .input('obse', sql.VarChar(255), datos.observacion).query(`
        -- ⚠️ CITAS_ANULADAS NO es CITAS_MEDICAS con el sufijo cambiado.
        --
        -- Le faltan cuatro columnas que la cita SÍ tiene: NU_ESTA, CD_CODI_CECO,
        -- CD_CODI_LUAT y FE_SOLI. Nombrarlas aquí hacía fallar el INSERT en el
        -- hospital con "Invalid column name" (error 207) y, con él, TODA
        -- cancelación: el paciente recibía "cancelada" por WhatsApp y el
        -- hospital se quedaba con la cita. No se veía en pruebas porque el mock
        -- local se había construido creyendo esa equivalencia y las inventó.
        -- Esquema real confirmado en el bloque 28 (esquema-real.tsv).
        INSERT INTO dbo.CITAS_ANULADAS (
          CD_CODI_MED_CIAN, FE_HORA_CIAN, CD_CODI_SER_CIAN,
          NU_HIST_PAC_CIAN, NU_DURA_CIAN, FE_ELAB_CIAN, FE_FECH_CIAN,
          NU_DIA_CIAN, NU_NUME_MOVI_CIAN, NU_PRIM_CIAN, NU_NUME_CONE_CIAN,
          NU_CONE_CALL_CIAN, CD_CODI_ESP_CIAN, CD_CODI_CONS_CIAN,
          NU_NUME_CONV_CIAN, NU_TIPO_CIAN, DE_DESC_CIAN, NU_AUTO_AGRU_CIAN,
          CD_CODI_EST_CIAN, CD_CODI_CAMP_CIAN, NU_CODIGO_HSWE_CIAN,
          CD_CODI_MOTI_CIAN, TX_OBSE_CIAN
        )
        SELECT
          CD_CODI_MED_CIT, FE_HORA_CIT, CD_CODI_SER_CIT,
          NU_HIST_PAC_CIT, NU_DURA_CIT, FE_ELAB_CIT, FE_FECH_CIT,
          -- COALESCE porque el origen ADMITE nulos y el destino NO.
          --
          -- Es la única columna del copiado con esa asimetría (comprobado
          -- contra esquema-real.tsv, el volcado del bloque 28), y en el
          -- catálogo vivo hay EXACTAMENTE una fila así en 1.084.093
          -- (bloque 29f). Basta esa una: cancelarla reventaría con el error
          -- 515, la transacción entera se iría atrás, y el paciente ya habría
          -- recibido "cancelada" por WhatsApp mientras el hospital se queda
          -- con la cita. El 0 es el mismo valor que este driver escribe al
          -- crear, así que no inventa un consecutivo ajeno.
          NU_DIA_CIT, COALESCE(NU_NUME_MOVI_CIT, 0), NU_PRIM_CIT, NU_NUME_CONE_CIT,
          NU_CONE_CALL_CIT, CD_CODI_ESP_CIT, CD_CODI_CONS_CIT,
          NU_NUME_CONV_CIT, NU_TIPO_CIT, DE_DESC_CIT, NU_AUTO_AGRU_CIT,
          CD_CODI_EST_CIT, CD_CODI_CAMP_CIT, NU_CODIGO_HSWE_CIT,
          @moti, @obse
        FROM dbo.CITAS_MEDICAS
        WHERE CD_CODI_MED_CIT = @med AND FE_HORA_CIT = @hora AND NU_ESTA_CIT = 0
          AND NU_HIST_PAC_CIT = @hist`);

    if ((copia.rowsAffected[0] ?? 0) === 0) return { estado: 'NO_ESTABA' };

    await tx
      .request()
      .input('med', sql.VarChar(4), datos.medico)
      .input('hora', sql.VarChar(18), horaGuardada)
      .input('hist', sql.VarChar(20), histGuardada)
      .query(
        'DELETE FROM dbo.CITAS_MEDICAS WHERE CD_CODI_MED_CIT = @med AND FE_HORA_CIT = @hora AND NU_ESTA_CIT = 0 AND NU_HIST_PAC_CIT = @hist',
      );

    return { estado: 'ANULADA', convenio: fila.conv ?? null };
  }

  /**
   * 🕐 La cita viva de ese médico, ese día, cuya hora —leída con tolerancia— es la
   * misma que `datos.feHora` aunque esté escrita distinto ('7:10' y '07:10').
   * Bloquea las citas vivas del médico ese día hasta el final de la transacción,
   * igual que la revisión de cruce al crear. Si hay más de una, la del paciente.
   */
  private async citaVivaConLaMismaHora(
    tx: sql.Transaction,
    datos: { medico: string; feHora: string; documento: string },
  ): Promise<{
    hora: string;
    hist: string | null;
    conv?: number | null;
  } | null> {
    const objetivo = feHoraCitAIsoOrNull(datos.feHora, this.timeZone);
    if (!objetivo) return null;
    const dia = fechaCitaLocal(objetivo, this.timeZone);
    const delDia = await tx
      .request()
      .input('med', sql.VarChar(4), datos.medico)
      .input('desde', sql.VarChar(8), fechaLiteralSql(dia))
      .input('hasta', sql.VarChar(8), diaSiguienteLiteralSql(dia)).query(`
        SELECT FE_HORA_CIT hora, NU_HIST_PAC_CIT hist, NU_NUME_CONV_CIT conv
          FROM dbo.CITAS_MEDICAS WITH (UPDLOCK, HOLDLOCK)
         WHERE CD_CODI_MED_CIT = @med
           AND FE_FECH_CIT >= @desde AND FE_FECH_CIT < @hasta
           AND NU_ESTA_CIT = 0`);
    const misma = (
      (delDia.recordset ?? []) as {
        hora: string;
        hist: string | null;
        conv?: number | null;
      }[]
    ).filter(
      (f) => feHoraCitAIsoOrNull(String(f.hora), this.timeZone) === objetivo,
    );
    if (misma.length === 0) return null;
    return (
      misma.find((f) => mismoDocumento(f.hist, datos.documento)) ?? misma[0]
    );
  }

  async updateAttendance(_evt: CanonicalChangeEvent): Promise<DriverResult> {
    // 🚧 TODO Fase 3. NU_ESTA_CIT pasa de 0 a 1/2 mediante UPDATE en sitio
    // (confirmado, MAPEO_HIS.md §2.1bis), pero qué acción de la aplicación del
    // hospital dispara el 2 no se ha probado, y sin eso no hay valor que
    // escribir para un NO_SHOW. Las consultas que lo resuelven están en
    // sql/PENDIENTE_CORRER_EN_HOSPITAL.sql sección I.
    //
    // ⚠️ Dos avisos para quien lo implemente, cuando la sección I conteste:
    //  1. NU_ESTA_CIT es PARTE DE LA PK. Un UPDATE sobre ella es, para Change
    //     Tracking, un DELETE + INSERT — y puede chocar con una fila que ya
    //     ocupe la tupla destino (médico, hora, estado).
    //  2. Antes de escribir hay que decidir si AgenIA DEBE hacerlo: la
    //     asistencia la marca el hospital en su propia aplicación y el agente
    //     ya la lee por detectChanges. Empujarla en sentido contrario es
    //     sobrescribir el registro clínico del hospital desde fuera.
    throw new Error(
      'updateAttendance: pendiente de Fase 3+ — ver docs/drivers/cnt-sanvicente-anserma/ESTADO.md',
    );
  }

  async resolveCatalogMapping(
    _kind: CatalogKind,
    _agenIAId: string,
  ): Promise<string | null> {
    // 🚧 TODO: la tabla de homologación de convenios YA está cerrada
    // (MAPEO_HIS.md §2.3 — EPS+régimen+PyP → convenio vigente, 12 códigos
    // documentados) pero falta validarla con la agendadora del hospital
    // (ESTADO.md pendiente) antes de codificarla como lookup en producción.
    throw new Error(
      'resolveCatalogMapping: pendiente de validación de negocio — ver docs/drivers/cnt-sanvicente-anserma/ESTADO.md',
    );
  }
}

/**
 * El documento sin lo que no es dígito ni ceros a la izquierda: AgenIA guarda solo
 * dígitos y el HIS puede guardar espacios de relleno o ceros delante.
 */
function documentoParaComparar(raw: string | null | undefined): string {
  return documentoSinCerosIniciales(normalizeDocumento(raw));
}

/** Un documento con el que se puede decidir de quién es una cita. */
function documentoComparable(raw: string | null | undefined): boolean {
  return esDocumentoValido(normalizeDocumento(raw));
}

/** Las palabras de un nombre, sin tildes ni signos, en mayúsculas. */
function palabrasDelNombre(partes: (string | null | undefined)[]): string[] {
  return partes
    .map((p) => p ?? '')
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]+/g, ' ')
    .split(' ')
    .filter(Boolean);
}

/**
 * ¿Dos nombres del HIS son de la misma persona? Todas las palabras del más
 * corto (al menos dos) están en el otro: «DYLAN QUIROZ» y «DYLAN ANDRES QUIROZ
 * SERNA», sí; dos hermanos, que comparten apellidos pero no el nombre, no.
 */
function pareceLaMismaPersona(a: string[], b: string[]): boolean {
  const [corto, largo] = a.length <= b.length ? [a, b] : [b, a];
  if (corto.length < 2) return false;
  const quedan = [...largo];
  return corto.every((palabra) => {
    const i = quedan.indexOf(palabra);
    if (i < 0) return false;
    quedan.splice(i, 1);
    return true;
  });
}

/** ¿La cita del HIS (`NU_HIST_PAC_CIT`) es del paciente con ese documento? */
function mismoDocumento(
  enElHis: string | null | undefined,
  deAgenia: string,
): boolean {
  return (
    documentoComparable(enElHis) &&
    documentoParaComparar(enElHis) === documentoParaComparar(deAgenia)
  );
}
