export {
  DEFAULT_TIMEZONE,
  formatAppointmentLong,
  formatAppointmentCompact,
  formatAppointmentShort,
  formatDateOnly,
  formatTimeOnly,
  formatDateShort,
  formatSpokenDayLabel,
  formatSpokenTime,
  formatAppointmentSpoken,
} from './src/date-format';
export type { FormatOptions } from './src/date-format';
export { parseFechaPreferida } from './src/parse-fecha-preferida';
export type {
  FechaPreferida,
  ParseOptions,
} from './src/parse-fecha-preferida';
export { parseHoraPreferida, matchesHora } from './src/parse-hora-preferida';
export {
  parseFechaNacimiento,
  parseDiaDeNacimiento,
  parseMesDeNacimiento,
  parseAnioDeNacimiento,
  parseSexo,
  parseRegimen,
  formatFechaNacimiento,
} from './src/parse-fecha-nacimiento';
export type {
  FechaNacimiento,
  ParseNacimientoOptions,
} from './src/parse-fecha-nacimiento';
export type {
  HoraPreferida,
  HoraMatchOptions,
} from './src/parse-hora-preferida';
export { validatePadronCsv, PADRON_CSV_HEADERS } from './src/padron-csv';
export type {
  PadronCsvRow,
  PadronCsvError,
  PadronCsvReport,
  PadronCsvColumns,
  PadronRegime,
} from './src/padron-csv';
export { detectPadronEps } from './src/padron-eps-detect';
export type { PadronEpsCandidate, PadronEpsDetection } from './src/padron-eps-detect';
export {
  validateAvisosCsv,
  AVISOS_CSV_HEADERS,
  normalizePhoneToE164Co,
} from './src/avisos-csv';
export type { AvisosCsvRow, AvisosCsvError, AvisosCsvReport } from './src/avisos-csv';
export {
  normalizeDocumento,
  documentoSinCerosIniciales,
  esDocumentoValido,
} from './src/documento';
export { reconocerEps } from './src/eps-colombia';
export {
  PARTICULAR_EPS_NAME,
  isParticularEps,
  faltaRegimenParaElEspejo,
  MSG_FALTA_REGIMEN,
} from './src/eps';
export {
  isWhatsappPhoneId,
  whatsappRecipientField,
  buildWhatsappRecipient,
} from './src/whatsapp-recipient';
export {
  TELEGRAM_SENDER_PREFIX,
  isTelegramSender,
  toTelegramSenderId,
  chatIdFromTelegramSender,
} from './src/telegram-identity';
export {
  destinoDeContacto,
  type CanalDeContacto,
  type DestinoDeContacto,
  type IdentidadDeContacto,
} from './src/canal-contacto';
export {
  MOTIVOS_CONSULTA,
  MAX_NOTA_MOTIVO,
  MIN_PALABRAS_NOMBRE,
  esMotivoConsulta,
  clasificarBusqueda,
  variantesDeTelefono,
  enmascararDocumento,
  enmascararIdentificadorWhatsapp,
  enmascararNombre,
  escaparLike,
} from './src/patient-search';
export type { MotivoConsulta, BusquedaClasificada } from './src/patient-search';
export {
  VEREDICTO,
  TEXTO_VEREDICTO,
  VENTANA_CITAS_DIAS,
  AGENTE_SIN_SENAL_MIN,
  COLA_ATASCADA_MIN,
  MAX_INTENTOS_ENTREGA,
  NOTA_SIN_APPOINTMENT,
  clasificarRastreoA,
  clasificarRastreoB,
  construirLineaDeVida,
  presenciaEnHis,
} from './src/patient-trace';
export type {
  CodigoVeredicto,
  Severidad,
  FuenteVeredicto,
  CausaNoLlego,
  Veredicto,
  ResultadoRastreo,
  EstadoCita,
  Asistencia,
  OrigenCita,
  EstadoSync,
  EstadoMensaje,
  MensajeConfirmacion,
  CancelacionCita,
  CitaRastreo,
  SaludEspejo,
  ResumenConversacion,
  EsperaRastreo,
  EvidenciaRastreoA,
  AuditoriaCupo,
  EvidenciaRastreoB,
  EstadoPaso,
  PasoLinea,
  PresenciaHis,
} from './src/patient-trace';
export {
  CANCELADA_POR,
  armarMetaLogCancelacionPersonal,
  leerCancelacionPersonal,
} from './src/appointment-cancel';
export type { CancelacionPersonal } from './src/appointment-cancel';
export {
  LIMITES_CONSULTA_HIS,
  aCitaHisVista,
  clasificarTitular,
  mismoInstante,
  combinarEvidenciaHis,
  documentosDelPaciente,
  leerResultadoGuardado,
  ocupanteDelCupo,
  parametrosADto,
  resolverRespuestaHis,
  validarConsultaHis,
} from './src/his-lookup';
export type {
  CitaHisVista,
  EstadoCitaHis,
  EvidenciaHis,
  OcupanteCupo,
  ParamsConsultaPorCupo,
  ParamsConsultaPorDocumento,
  ResultadoConsultaHis,
  TitularHis,
} from './src/his-lookup';
export {
  estadoConexionHis,
  remitenteEsDelPaciente,
  diaLocal,
  inicioDelDiaLocal,
  LIMITES_CONSULTA_BOT,
  ventanaConsultaBot,
  citasHisNuevas,
} from './src/consulta-citas';
export type {
  EstadoConexionHis,
  MotivoConexionHis,
  ConfigConexionHis,
  ConexionHis,
  CanalesDelPaciente,
  RemitenteDelTurno,
  CitaConocida,
} from './src/consulta-citas';
export { SYNC_AUDIT_DIRECTION } from './src/sync-audit';
export type { SyncAuditDirection } from './src/sync-audit';
export type {
  CanonicalEntityType,
  CanonicalOp,
  HandshakeInput,
  HandshakeResult,
  OutboxEventDto,
  OutboxEventContext,
  AckInput,
  AckFailure,
  AckResult,
  CanonicalChangeEvent,
  ChangesInput,
  ChangesResult,
  HeartbeatInput,
  HisAppointmentSnapshot,
  HisAppointmentKey,
  ReconcileInput,
  ReconcileResult,
  HisSlotSnapshot,
  AvailabilityInput,
  AvailabilityResult,
  HisCatalogEntry,
  CatalogInput,
  CatalogResult,
  HisNoticeCandidate,
  NoticeRequestDto,
  NoticeRosterInput,
  NoticeRosterResult,
  HisLookupKind,
  HisLookupSlot,
  HisLookupRequestDto,
  HisLookupStatus,
  HisLookupAppointment,
  HisLookupResultInput,
  HisLookupResultOutput,
  AgentVersionInfo,
  ZonaRuralEstado,
  ZonaRuralLoteInput,
  ZonaRuralLoteResult,
} from './src/mirror-protocol';
export { LIMITES_ZONA_RURAL } from './src/mirror-protocol';

// 🏷️ Versión del agente del hospital: la reporta en cada latido y el Espejo la muestra.
export {
  ENTIDAD_AGENTE,
  LARGO_HUELLA,
  OP_VERSION_AGENTE,
  describirCompilacion,
  detalleVersionAgente,
  leerVersionAgente,
  normalizarVersionAgente,
} from './src/version-agente';
export type { RenglonVersionAgente } from './src/version-agente';

export { citaFueraDeAlcance } from './src/alcance-agente';
export type { AlcanceAgente } from './src/alcance-agente';
export {
  GRUPOS_AVISO,
  MAX_DESTINATARIOS_AVISO,
  MODOS_DESTINATARIO,
  NOMBRE_GRUPO_AVISO,
  PRUEBA_AVISO_CADA_MIN,
  alcanceDeDestinatario,
  coberturaAvisos,
  destinatariosDelLote,
  explicarFalloDeEnvio,
  hayQuienRecibaElAviso,
  nombreDeDestinatario,
  nombresParaHistorial,
  parametrosPruebaAviso,
  problemaDeCobertura,
  recibeClase,
  recibeGrupo,
  repartirLote,
} from './src/avisos-destinatarios';
export {
  HORARIO_AVISOS_MIN_MINUTOS,
  HORARIO_AVISOS_POR_DEFECTO,
  HORARIO_LABORAL_POR_DEFECTO,
  horaDelDiaATexto,
  horaDelDiaLegible,
  horarioAvisosDe,
  leerHoraDelDia,
  problemaDeHorarioAvisos,
  proximaVentanaDeAvisos,
  puedeAvisarAhora,
  textoHorarioAvisos,
} from './src/horario-avisos';
export type { HorarioAvisos } from './src/horario-avisos';
export type {
  ClaseAviso,
  CoberturaAvisos,
  DestinatarioAviso,
  GrupoAviso,
  ModoDestinatario,
} from './src/avisos-destinatarios';
export { derivarSync } from './src/sync-state';
export {
  MENSAJE_OPERACION_APAGADA,
  algunaCompuertaAbierta,
  compuertaAbierta,
  compuertasHis,
  eventoPuedeSalir,
  operacionFrenadaDelError,
  operacionHisDelEvento,
} from './src/compuerta-his';
export type {
  CompuertasHis,
  EventoHaciaElHis,
  OperacionFrenada,
  OperacionHis,
} from './src/compuerta-his';
export type { FilaOutbox } from './src/sync-state';

export {
  ESTADOS_ACTIVOS,
  ESTADOS_EXCEPCION,
  NOTA_VENCIDA,
  ORDEN_SEVERIDAD_EXCEPCION,
  SEVERIDADES_EXCEPCION,
  TIPOS_CON_AVISO,
  TIPOS_CON_AVISO_PACIENTE,
  esAvisoDePaciente,
  TIPOS_EXCEPCION,
  TITULO_EXCEPCION,
  UMBRALES_VIGILANTE,
  claveExcepcion,
  cierrePorDiaPasado,
  debeVencer,
  evaluarRetencion,
  eventoCulpable,
  parametrosPlantillaAviso,
  parametrosPlantillaAvisoPaciente,
  requiereAviso,
  requiereRecordatorio,
  resumenRetencion,
  severidadPorCercania,
  transicionExcepcion,
  yaPasoElDiaDeLaCita,
} from './src/sync-watch';

export { RETENCION_DATOS, diasDeRetencion } from './src/retencion';

export type {
  AccionExcepcion,
  AsistenciaDelDia,
  EstadoExcepcion,
  ItemAviso,
  MotivoRetencion,
  ResultadoTransicion,
  Retencion,
  SeveridadExcepcion,
  TipoExcepcion,
} from './src/sync-watch';

export { saludoPorHora } from './src/saludo';
export type { Saludo, SaludoOptions } from './src/saludo';

export {
  TEMPLATE_CONTRACTS,
  choqueDeNombre,
  variablesEsperadas,
} from './src/whatsapp-template-contracts';
export type {
  ChoqueDeNombre,
  ContratoPlantilla,
  TemplateKind,
} from './src/whatsapp-template-contracts';

export {
  afiliacionDelPadron,
  decidirAlta,
  decidirTelefono,
  huecosQueRellenaElPadron,
  notaDeAlta,
  regimenSeguroDelPadron,
} from './src/alta-en-caliente';
export type {
  AfiliacionPadron,
  DecisionAlta,
  DuenoDeTelefono,
  FilaPadron,
  EntradaAlta,
  MotivoSinAlta,
  PerfilCandidato,
  Regimen,
  TelefonoDecidido,
} from './src/alta-en-caliente';

export {
  ANTICIPACION_MINIMA_AGENDAR_MIN,
  CUPOS_OFRECIDOS,
  cumpleAnticipacionAlReservar,
  franjaDelCupo,
  inicioMinimoParaOfrecer,
  normalizarCuposOfrecidos,
  seleccionarCuposManianaTarde,
} from './src/cupos-ofrecidos';
export type {
  FranjaDelDia,
  SeleccionCuposOptions,
} from './src/cupos-ofrecidos';
export {
  diaComunDeLosCupos,
  esRechazo,
  etiquetaOtroHorario,
  inicioDelDiaSiguiente,
  interpretarOtroHorario,
  ventanaOtroHorario,
} from './src/otro-horario';
export type {
  OtroHorarioOptions,
  PedidoOtroHorario,
} from './src/otro-horario';
export {
  cuposDelMedicoNombrado,
  cuposMasCercanosALaHora,
  letraEnLaFrase,
  pideVariasCitas,
} from './src/eleccion-de-cupo';
export {
  ANTICIPACION_RECORDATORIO,
  normalizarAnticipacionRecordatorio,
  citaDemasiadoCercaParaRecordar,
  textoAnticipacion,
} from './src/recordatorio-anticipacion';

export {
  resolverRangoEstadisticas,
  horaLocalAUtc,
  FORMATO_SQL_BUCKET,
} from './src/rango-estadisticas';
export type {
  RangoEstadisticas,
  Granularidad,
  RangoResuelto,
} from './src/rango-estadisticas';

export {
  LIMITE_CITAS,
  SOLICITUD_CITAS,
  MOTIVOS_SOLICITUD_CITAS,
  TEXTO_TIPO_LIMITE,
  normalizarLimiteDia,
  normalizarLimiteMes,
  limitesDeLaClinica,
  periodoDelLimite,
  etiquetaPeriodo,
  evaluarLimiteCitas,
  esMotivoSolicitudCitas,
  etiquetaMotivoSolicitudCitas,
  citasEnTexto,
} from './src/limite-citas';
export type {
  TipoLimiteCitas,
  LimitesCitas,
  PeriodoLimite,
  LimiteSuperado,
  MotivoSolicitudCitas,
} from './src/limite-citas';

export {
  ALFABETO_CODIGO_VINCULACION,
  CATALOGO_ALERTAS,
  CATEGORIAS_ALERTA,
  DATO_OCULTO,
  ESTADOS_ALERTA,
  GRAVEDADES_ALERTA,
  ICONO_GRAVEDAD_ALERTA,
  ORDEN_GRAVEDAD_ALERTA,
  TEXTO_CATEGORIA_ALERTA,
  TEXTO_GRAVEDAD_ALERTA,
  TIPOS_ALERTA,
  UMBRALES_ALERTAS,
  alertaDeIncidente,
  arranqueEnBucle,
  baseDelPanel,
  categoriaDeServicio,
  claveAlerta,
  lecturaDetenida,
  entregaBajaDeAvisos,
  codigoVinculacion,
  codigoVinculacionVigente,
  cupoDeEnvio,
  decidirIntermitencia,
  duracionLegible,
  enlacePanel,
  esIntermitente,
  estaSilenciado,
  eventoRepetido,
  extraerCodigoVinculacion,
  finDelSilencio,
  gravedadDeAlerta,
  gravedadDeRafaga5xx,
  incidenteDebeAvisar,
  leerCategorias,
  loteDeRecordatoriosCaido,
  motivoParaNoEnviar,
  normalizarConfigAlertas,
  normalizarRuta,
  OPCIONES_SILENCIO,
  proximaHoraLocal,
  sanitizarTextoAlerta,
  siguienteAccion,
  sinSonido,
  TEXTO_OPCION_SILENCIO,
  textoAviso,
  textoAvisoAgrupado,
  textoExcedente,
  textoIntermitente,
  textoPrueba,
  textoRecordatorio,
  textoResolucion,
  textoResumenDiario,
  textoVinculado,
  tocaResumenDiario,
  ventanaResumenDiario,
} from './src/alertas-tecnicas';
export type {
  AccionAlerta,
  AlertaNueva,
  AlertaVista,
  CategoriaAlerta,
  ConfigAntirruido,
  DatosMensajeAlerta,
  DefinicionAlerta,
  EstadoAlerta,
  GravedadAlerta,
  MotivoSinEnvio,
  OpcionSilencio,
  ResumenDiario,
  TipoAlerta,
} from './src/alertas-tecnicas';
// Base de conocimiento (docs/conocimiento/AGENIA.md): el lector y el buscador
// del Centro de ayuda, que también usa el asistente de soporte de la API.
export {
  ErrorDeConocimiento,
  MARCA_FIN,
  MARCA_INICIO,
  parsearConocimiento,
  temaDeRuta,
  validarConocimiento,
} from './src/conocimiento';
export type {
  CategoriaAyuda,
  ContenidoAyuda,
  ElementoPantalla,
  GuiaAyuda,
  PortadaAyuda,
  PreguntaAyuda,
  ProblemaAyuda,
  TemaAyuda,
  TerminoGlosario,
} from './src/conocimiento-tipos';
export {
  GLOSARIO_ID,
  anclaDe,
  buscar,
  crearIndice,
  distancia,
  extracto,
  fragmentosDe,
  normalizar,
  raiz,
  resaltar,
  sugerir,
} from './src/conocimiento-buscador';
export type {
  Fragmento,
  IndiceAyuda,
  RespuestaBusqueda,
  ResultadoBusqueda,
  Segmento,
  TipoFragmento,
} from './src/conocimiento-buscador';
// Menú del panel por rol.
export {
  GRUPOS_DEL_MENU,
  GRUPOS_DE_CONFIGURACION,
  accesosRapidos,
  banderasDelEspejo,
  getMenusForRole,
  nombresEnElMenu,
  seccionesDeConfiguracion,
  seccionesDelMenu,
} from './src/menus';
export type {
  BanderasDelEspejo,
  GrupoDeConfiguracion,
  MenuAccent,
  MenuGrupo,
  MenuItem,
  OpcionesDelMenu,
  SeccionDeConfiguracion,
  SeccionDelMenu,
  UserRole,
} from './src/menus';
// Asistente de soporte por Telegram (docs/PLAN_BOT_SOPORTE.md).
export {
  AJUSTES_SOPORTE_POR_DEFECTO,
  COMANDOS_SOPORTE,
  ETIQUETAS_BOTON,
  LIMITES_SOPORTE,
  MOTIVOS_CIERRE,
  RE_CODIGO_ENLACE,
  ROLES_DEL_ASISTENTE,
  TEXTOS_SOPORTE,
  TIPOS_RESPUESTA_IA,
  MAX_PERSONAS_PILOTO,
  accesoAlAsistente,
  correosDelPiloto,
  enElPiloto,
  conversacionVigente,
  datosDeBoton,
  enmascararCorreo,
  enmascararParaIA,
  esCodigoDeEnlace,
  esSoloSaludo,
  extraerCodigoCorto,
  FLUJO_VACIO,
  flujoAlCerrar,
  flujoAlRetomar,
  guardarFlujo,
  leerFlujo,
  haySenalDeUrgencia,
  intentosRestantes,
  interpretarRespuestaCorta,
  leerBorrador,
  leerBoton,
  leerComando,
  leerRespuestaIA,
  prioridadDelCaso,
  siguienteBorrador,
} from './src/soporte-bot';
export type {
  AccesoAlAsistente,
  PilotoDelAsistente,
  AccionBorrador,
  BorradorCaso,
  BotonSoporte,
  CasoPropuesto,
  ComandoSoporte,
  EventoBorrador,
  FlujoConversacion,
  MotivoCierre,
  RespuestaCorta,
  RespuestaIA,
  TipoRespuestaIA,
} from './src/soporte-bot';
export {
  PARTE2_PARA_EL_ASISTENTE,
  armarManualDelAsistente,
  idDeSeccionParte2,
  esCitaValida,
  parte1EnBruto,
  seccionesDeLaParte2,
  seccionesSinClasificar,
} from './src/soporte-bot-conocimiento';
export type { ManualDelAsistente, SeccionParte2 } from './src/soporte-bot-conocimiento';
export {
  CONTADORES_SOPORTE,
  TEXTO_MOTIVO_CIERRE,
  VIGILANCIA_SOPORTE,
  claveCifrasDelDia,
  diasDelPeriodo,
  filtroDeConversaciones,
  inicioDelPeriodo,
  percentil,
  periodoDeCifras,
  porcentaje,
  preguntasSinCubrir,
  promedio,
  sumarContadores,
  ventanaDe,
} from './src/soporte-bot-cifras';
export type {
  CifrasAsistente,
  ContadorSoporte,
  DetalleConversacion,
  FilaConversacion,
  FiltroConversaciones,
  MensajeDeLaConversacion,
  PeriodoCifras,
  PreguntaSinCubrir,
} from './src/soporte-bot-cifras';
export {
  AVISO_CASO_AL_GRUPO,
  CANALES_CASO,
  LIMITES_CASO,
  MAX_TITULO_EN_AVISO,
  PRIORIDADES_CASO,
  ROL_LEGIBLE,
  TEXTO_SIN_AVISO_CASO,
  TIPOS_NOTA_CASO,
  estadoDelAvisoAlGrupo,
  gravedadDelAvisoDeCaso,
  motivoEsperaAvisoCaso,
  numeroDeCaso,
  pasoDelAvisoAlGrupo,
  textoAvisoCasoNuevo,
  textoCasoReabierto,
  textoCasoSinTomar,
  tocaRecordarSinTomar,
} from './src/soporte-caso';
export type {
  CanalCaso,
  DatosAvisoCaso,
  EstadoAvisoAlGrupo,
  MotivoEsperaAvisoCaso,
  MotivoOmitirAvisoCaso,
  PasoAvisoCaso,
  PrioridadCaso,
  TipoNotaCaso,
} from './src/soporte-caso';
export {
  HORARIO_EQUIPO_POR_DEFECTO,
  enHorarioDelEquipo,
  horarioEquipoDe,
  minutosHabilesEntre,
  proximaAperturaDelEquipo,
  textoCuandoLoVeElEquipo,
} from './src/soporte-horario';
export type { HorarioEquipo } from './src/soporte-horario';
export {
  INSTRUCCIONES_DEL_ASISTENTE,
  enlaceDeAyuda,
  haceCuanto,
  promptDelAsistente,
  respuestaConIA,
  respuestaSinIA,
  textoFichaDeLaClinica,
  turnosParaLaIA,
} from './src/soporte-bot-prompt';
export type {
  FichaClinica,
  PromptDelAsistente,
  RespuestaAlEmpleado,
  ResultadoDelManual,
  TurnoParaLaIA,
} from './src/soporte-bot-prompt';
export {
  ESTADO_DEL_CASO,
  borradorSinIA,
  casoAmpliable,
  descripcionDelCaso,
  incidentesParaElPersonal,
  textoBorradorParaLaIA,
  textoCasosParaLaIA,
  textoDelBorrador,
  textoIncidentesParaLaIA,
  textoListaDeCasos,
} from './src/soporte-bot-casos';
export type {
  AlertaAbierta,
  CasoDeLaPersona,
  EstadoCaso,
  IncidenteParaElPersonal,
} from './src/soporte-bot-casos';

// 📅 Días y horas sin citas por el asistente (Configuración › Días sin citas).
export {
  BLOQUEO_AGENDA,
  DIAS_SEMANA,
  MESES,
  bloqueoAplicaElDia,
  bloqueoVigente,
  bloqueosDelDia,
  cupoBloqueado,
  describirBloqueoAgenda,
  diaDeLaSemana,
  esTodoElDia,
  fechaDe,
  fechaEnPalabras,
  horaEnPalabras,
  intervalosBloqueados,
  minutoLocal,
  minutosDelBloqueo,
  mismaRegla,
  partesDeFecha,
  proximasFechasDelBloqueo,
  sumarDiasAFecha,
  validarBloqueoAgenda,
} from './src/bloqueos-agenda';
export type {
  ReglaBloqueoAgenda,
  ValidacionBloqueo,
} from './src/bloqueos-agenda';

// 🗓️ Plazo máximo para agendar por el asistente (Configuración › Asistente Virtual).
export {
  PLAZO_AGENDAR,
  dentroDelPlazoParaAgendar,
  diaCuentaParaElPlazo,
  finDelPlazoParaAgendar,
  normalizarPlazoAgendar,
  porQueNoCuentaParaElPlazo,
  primerDiaParaVerElCupo,
  resumenCuposDelPlazo,
  textoPlazoAgendar,
  ultimoDiaParaAgendar,
  validarPlazoAgendar,
} from './src/plazo-agendar';
export type { OpcionesDelPlazo, ResumenCuposDelPlazo } from './src/plazo-agendar';
// 🏥 Reserva de agenda para la atención presencial (tope del chat por médico y día).
export {
  RESERVA_PRESENCIAL,
  chatEnElTope,
  medicoDiasEnElTope,
  normalizarParteDelChat,
  textoParteDelChat,
  topeDelChat,
  validarParteDelChat,
} from './src/reserva-presencial';
export type { MedicoDia } from './src/reserva-presencial';
// 🌾 Sábados solo para la zona rural (tope del sábado y quién puede tomarlo).
export {
  SABADO_RURAL,
  esDiaSabado,
  esSabado,
  normalizarSabadoRural,
  porcentajeDelDia,
  sabadoNoCuentaParaElPlazo,
  textoSabadoRural,
  tramosDeSabado,
  validarSabadoRural,
} from './src/sabado-rural';
// 🔒 Autorización de tratamiento de datos (Ley 1581): textos, SÍ/NO, retiro y cifras.
export {
  AUTORIZACION_DATOS,
  ERROR_CASILLA_AUTORIZACION,
  autorizacionAceptada,
  autorizacionRechazada,
  autorizacionRetirada,
  autorizacionSinRespuesta,
  avisoAutorizacionDatos,
  avisoAutorizacionDatosHablado,
  cifrasDeAutorizaciones,
  normalizarVersionPolitica,
  pideRetirarAutorizacion,
  recordatorioAutorizacionDatos,
  respuestaAutorizacion,
  textoCasillaAutorizacion,
  validarUrlPolitica,
  validarVersionPolitica,
} from './src/autorizacion-datos';
export type {
  CanalAutorizacion,
  CifrasDeAutorizaciones,
  CifrasDeUnCanal,
  DatosDelAviso,
  EstadoAutorizacion,
  EstiloAviso,
  FilaAutorizacion,
  RespuestaAutorizacion,
} from './src/autorizacion-datos';
// 🇨🇴 Festivos de Colombia, calculados (no cuentan para el plazo para agendar).
export {
  domingoDePascua,
  esFestivoColombia,
  festivosColombia,
} from './src/festivos-colombia';

// 🩺 Médicos del hospital que AgenIA todavía no conoce (Bandeja y homologación automática).
export {
  cedulaNormalizada,
  esCargoDeMedico,
  evaluarMedicoNuevo,
  puedeHomologarseConBoton,
  puedeHomologarseSolo,
} from './src/medico-nuevo-his';
export type {
  ContextoMedicoNuevo,
  EvaluacionMedicoNuevo,
  MedicoDelCatalogo,
  ServicioDeAgenIA,
} from './src/medico-nuevo-his';

// 🔐 Sesión vigente: la regla que aplican la web (getSession) y la API (RolesGuard).
export { DURACION_SESION_SEG, emisionDelToken, motivoSesionInvalida } from './src/sesion';
export type { CuentaDeLaSesion, MotivoSesionInvalida, TokenDeSesion } from './src/sesion';

// 🩺 Resumen de la atención (docs/PLAN_RESUMEN_ATENCION.md): interruptores que
// nacen apagados, la regla de envío y el resumen que sube el agente del hospital.
export {
  CAMPOS_PLANTILLA_POR_DEFECTO,
  CANALES_RESUMEN,
  LIMITES_RESUMEN_ATENCION,
  TEXTO_MOTIVO_NO_ENVIO,
  agregarMedicion,
  aplicarCambioDeLectura,
  configResumenAtencionApagada,
  leerConfigResumenAtencion,
  normalizarDestino,
  puedeEnviarPorCanal,
  puedeLeerDelHospital,
  resumirMediciones,
  serviciosALeer,
  validarMedicion,
  contenidoClinicoDelResumen,
  validarResumenAtencion,
  validarRevision,
} from './src/resumen-atencion';
export * from './src/historia-clinica';
export type {
  CambioLecturaResumen,
  CampoPlantillaResumen,
  CanalResumen,
  ConfigResumenAtencion,
  DiagnosticoResumen,
  EstadoResumenesAgente,
  IncapacidadResumen,
  MedicionLecturaResumen,
  MotivoNoEnvio,
  OrdenResumen,
  RemisionResumen,
  RenglonExamenResumen,
  RenglonMedicamentoResumen,
  ResultadoRevisionResumen,
  ResumenAtencionHis,
  ResumenMedicionesLectura,
  ResumenesAtencionInput,
  ResumenesAtencionResult,
  TipoOrdenResumen,
  VueltaMedidaResumen,
} from './src/resumen-atencion';

// 📄 Documentos del resumen de la atención (docs/PLAN_RESUMEN_ATENCION.md §3.9,
// Fase 2): qué documentos salen, el contenido en palabras y el encabezado.
export {
  LIMITES_DOCUMENTOS_RESUMEN,
  CODIGOS_PRIORIDAD_REMISION,
  textoPrioridadRemision,
  MARCA_DE_AGUA_POR_DEFECTO,
  PIE_RESUMEN_POR_DEFECTO,
  SIN_INDICACION,
  aplicarCambioDeDocumentos,
  cantidadConLetras,
  cantidadEnLetras,
  comoTomarlo,
  contenidoDelResumen,
  documentosDelResumen,
  fechaHoraDocumento,
  fuenteDelDocumento,
  hastaDeIncapacidad,
  leerConfigDocumentos,
} from './src/resumen-documentos';
export type {
  CambioDocumentosResumen,
  CodigoPrioridadRemision,
  ConfigDocumentosResumen,
  DocumentoDelResumen,
  SeccionDelResumen,
  TipoDocumentoResumen,
} from './src/resumen-documentos';

// 📨 Envío del resumen de la atención (docs/PLAN_RESUMEN_ATENCION.md, Fase 4):
// exclusiones, destinatarios, horario y el modo prueba.
export {
  aplicarCambioDeContenido,
  CORREOS_DE_RELLENO_POR_DEFECTO,
  EXCLUSIONES_POR_DEFECTO,
  LIMITES_ENVIO_RESUMEN,
  aplicarCambioDeEnvio,
  candidatosDeDestino,
  celularParaWhatsapp,
  correoDeDestino,
  correoUtilizable,
  dentroDelHorario,
  enmascararDestino,
  entregaDelPayload,
  horaLocal,
  huellaDeInterruptores,
  intencionDeResumenes,
  leerCorreosDeRelleno,
  leerExclusiones,
  motivoDeExclusion,
  payloadDeEntrega,
  pideSusDocumentos,
  tocaIntentar,
  FRASE_APROBAR_PILOTO,
} from './src/resumen-envio';
export type {
  CambioContenidoResumen,
  CambioEnvioResumen,
  CandidatoDestino,
  ExclusionesResumen,
  OrigenDestino,
} from './src/resumen-envio';

// 📢 Mensajes masivos (docs/PLAN_MENSAJES_MASIVOS.md): leer contactos de cualquier
// archivo, revisar el texto y la imagen, y las reglas del envío.
export {
  MAX_CONTACTOS_POR_ARCHIVO,
  TIPOS_DE_COLUMNA,
  analizarArchivoDeContactos,
  clasificarTelefono,
  extraerContactos,
  leerMapeoDeIa,
  muestraParaIa,
  nombrePropio,
  normalizarContacto,
  normalizarCorreo,
  normalizarDocumentoContacto,
  normalizarEncabezado,
  partirLinea,
  telefonosEnTexto,
} from './src/mensajes-masivos-contactos';
export type {
  AnalisisContactos,
  ClaseTelefono,
  ColumnaDetectada,
  ContactoImportado,
  FormatoContactos,
  MotivoProblemaContacto,
  ProblemaContacto,
  ResultadoContactos,
  TipoColumna,
} from './src/mensajes-masivos-contactos';
export {
  LIMITES_TEXTO,
  NOMBRE_POR_DEFECTO,
  arreglarAutomaticamente,
  cuerpoConVariables,
  nombreParaSaludo,
  revisarTexto,
  textoParaEnviar,
  trozosConFormato,
  unirEnUnParrafo,
} from './src/mensajes-masivos-texto';
export type {
  CategoriaProblema,
  NivelProblema,
  OpcionesRevision,
  ProblemaTexto,
  RevisionTexto,
  TrozoConFormato,
} from './src/mensajes-masivos-texto';
export {
  MIME_DE_FORMATO,
  REGLAS_IMAGEN,
  evaluarImagen,
  formatoPorFirma,
  nombreDeFormato,
  pesoLegible,
  problemaDuroDeImagen,
  recorteIdeal,
  tamanoOptimizado,
} from './src/mensajes-masivos-imagen';
export type {
  EvaluacionImagen,
  FormatoImagen,
  MedidasImagen,
  NivelImagen,
  ObservacionImagen,
} from './src/mensajes-masivos-imagen';
export {
  CUERPO_SUGERIDO_COMUNICADO,
  ESTADOS_ENVIO_ACTIVOS,
  ETIQUETA_ESTADO_ENVIO,
  ETIQUETA_OMISION,
  HORARIO_COMUNICADOS,
  LIMITES_ENVIO,
  TEXTOS_BAJA_COMUNICADOS,
  TEXTO_HORARIO_COMUNICADOS,
  cierreDeLaJornada,
  claveDeBaja,
  codigoDeErrorMeta,
  estimarDuracion,
  explicarErrorDeEnvio,
  intencionDeComunicados,
  proximaVentanaDeComunicados,
  puedeEnviarComunicadoAhora,
  variablesDelCuerpo,
} from './src/mensajes-masivos-envio';
export type {
  ErrorDeEnvioExplicado,
  EstadoEnvioMasivo,
  MotivoOmision,
  ResultadoDestinatario,
} from './src/mensajes-masivos-envio';
// 🚑 Alertas de posible emergencia al personal (2026-11-22).
export {
  CUERPO_PLANTILLA_EMERGENCIA,
  EJEMPLOS_PLANTILLA_EMERGENCIA,
  MAX_DESTINATARIOS_EMERGENCIA,
  MAX_MENSAJE_EN_ALERTA,
  NOMBRE_PLANTILLA_EMERGENCIA,
  PIE_PLANTILLA_EMERGENCIA,
  PRUEBA_EMERGENCIA_CADA_MIN,
  celularLegible,
  parametrosAlertaEmergencia,
  parametrosPruebaAlertaEmergencia,
  remitenteParaAlerta,
  textoLibreAlertaEmergencia,
  validarCelularEmergencia,
  validarNombreEmergencia,
  variableDePlantilla,
} from './src/alertas-emergencia';
export type {
  CelularValidado,
  NombreValidado,
  ResultadoAlertaEmergencia,
} from './src/alertas-emergencia';

// 🩺 Atención médica escrita en AgenIA, en modo ensayo (docs/PLAN_ATENCION_MEDICA.md, Fase 2).
export * from './src/atencion-medica';

// 🫀 Seguimiento de pacientes crónicos (docs/PLAN_CRONICOS.md).
export * from './src/cronicos';
