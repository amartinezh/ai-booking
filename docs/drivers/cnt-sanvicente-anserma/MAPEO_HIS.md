# Mapeo del HIS — Driver CNT / Hospital San Vicente de Paul de Anserma

> **Este documento es la documentación técnica de UN driver específico** (`driverKey: cnt-sanvicente-anserma`), no de la arquitectura general. La arquitectura genérica del motor de espejo (aplicable a este y a futuros hospitales) vive en `../../PLAN_ESPEJO_HOSPITAL.md`. El seguimiento de preguntas/respuestas/pendientes de este hospital vive en `ESTADO.md` (mismo directorio). Correo enviado/por enviar a TI: `CORREO_PRUEBA_HIS.md`. Scripts: `sql/FASE0_DESCUBRIMIENTO_HIS.sql` y `sql/AGENIA_SYNC_SETUP.sql`. Evidencia de pruebas manuales: `evidencia/`.
>
> **Fuente:** inspección en vivo vía SSMS sobre `192.168.1.16`, BD `ESEHSVP2025`, 2026-08-23.
> Las interpretaciones marcadas **(hipótesis)** deben confirmarse con las queries del script de descubrimiento antes de escribir una sola fila productiva.

---

## 0. Bitácora del descubrimiento (cómo llegamos a cada conclusión)

Todas las rondas se corrieron el 2026-08-23 con `sql/FASE0_DESCUBRIMIENTO_HIS.sql`; los números de bloque de esta tabla son los del script.

| Ronda | BD consultada | Bloques | Qué produjo |
|---|---|---|---|
| 1 | `PRUEBAS` | 0–13 | PK compuesta de citas; formato de `FE_HORA_CIT`; estados 0/1/2; **refutación** del doble rol (no hay cupos materializados); historia = documento; defaults de pacientes; `ID_CITA_SER='1'` = agendable; sin triggers/SPs/módulo web ⇒ vía DML directo. |
| 2 | BD creída "producción" (resultó ser el **archivo** `ESEHSVP2025`) | 0, 13–16 | Bloque 14 vacío, 818 citas/90d, 1 médico con turnos ⇒ **alerta**: esa BD no recibía citas hace meses → nace la pregunta del catálogo vivo (se crea el bloque 18). |
| 3 | `ESEHSVP` | 13–16, 18–19 | **Catálogo vivo confirmado = `ESEHSVP`** (los sufijos de año son archivos anuales; no hay rollover); plantilla del INSERT campo a campo; regla de convenios (EPS+régimen+PyP); turnos vivos de 27 médicos. |
| 4 | `ESEHSVP` | 20 | Jobs del servidor: solo backups/mantenimiento, **ninguno toca citas** ✔; pista del proveedor (`cnt`); tablas candidatas del consecutivo de sesión (`CONEXION*`, `CONSECUTIVOS`); `R_MEDI_ESPE` (especialidades por médico); catálogo de sedes (`LUGAR_ATENCION`); cero turnos futuros tipo 1 ✔; `TIPOSERVICIO` completo (el valor 1 no existe) ✔. |
| 5 | `PRUEBAS` (app, ejecutada por el hospital) | **17 (manual) ✔ RESUELTO** | El hospital creó y canceló una cita real desde su aplicación y compartió capturas + resultados SQL (transcrito en `evidencia/PRUEBA_CICLO_VIDA_CNT_2026-08-23.md`). **Cierra LA incógnita crítica:** cancelar = DELETE de `CITAS_MEDICAS` + INSERT de auditoría en `CITAS_ANULADAS` (tabla nueva, antes desconocida). Ver §2.1bis. |
| Pendiente | `ESEHSVP` | 21, 25 | Fuentes exactas de `CONE/ESP/CONS/CECO/LUAT` (última milla del INSERT). Esquema de `CONSULTORIOS` ya confirmado (2026-08-28, captura SSMS) — falta validar a escala la regla "consultorio = turno del día" (bloque 25). |

## 1. Entorno confirmado

| Ítem | Valor | Implicación |
|---|---|---|
| Motor | SQL Server 2017 **Standard** (64-bit), 14.0.3465.1, RTM-CU31-GDR | Change Tracking ✅, CDC ✅, SQL Server Agent ✅ — todas las opciones de detección de cambios están disponibles. |
| Sistema operativo | **Linux — Ubuntu 18.04.6 LTS** (¡no Windows!) | El agente espejo NO corre en el host de la BD por defecto: corre en la estación Windows (192.168.1.25) como servicio WinSW, o como servicio systemd en el host Ubuntu si TI lo permite y tiene salida a internet. Ubuntu 18.04 está **fuera de soporte estándar desde abril 2023** → informar a TI (riesgo de seguridad; no es nuestro alcance tocarlo). |
| Servidor / reloj | `sql2017-pro2-dp`, collation `Modern_Spanish_CI_AS`, reloj UTC-05:00 (America/Bogota) — bloque 0 ✅ | Coincide con la regla de fechas del repo: protocolo en UTC, conversión en frontera con `America/Bogota`. Collation CI: comparaciones de texto sin distinción de mayúsculas. |
| BD de trabajo | **`PRUEBAS`** (copia del HIS) para todo el desarrollo/validación | Todo INSERT/UPDATE de prueba va contra `PRUEBAS`. Backup previo a cualquier intervención en producción. |
| ✅ **Catálogo VIVO = `ESEHSVP`** (confirmado por bloque 18, 4ª corrida) | `ESEHSVP`: 1.081.879 citas, última elaboración **2026-08-22 13:07**, 1.652 elaboradas en 7 días. `ESEHSVP2024`: corte 2025-01-15, 0 recientes. `ESEHSVP2025`: corte 2026-01-20, 0 recientes. `PRUEBAS`: copia de `ESEHSVP` del 2026-08-15. | Las BD con sufijo de año son **archivos de corte anual** ⇒ **NO existe rollover**: el agente apunta siempre a `ESEHSVP`. `PRUEBAS` se refresca copiando `ESEHSVP` cuando haga falta re-validar. La alerta de frescura del catálogo queda igualmente en el diseño (defensa permanente). |
| Prueba de inserción | INSERT en `dbo.CITAS_MEDICAS` con 7 columnas pasó constraints y FKs (transacción con ROLLBACK) | La estructura mínima es viable. ⚠️ Aquel test usó `'2026-08-23 10:30'` (guiones); el formato real de la app es con **barras** `'YYYY/MM/DD HH:MM'` (§2.1). Pendiente la prueba de fuego: que la cita insertada **se vea y sea usable en la aplicación del HIS** (validar en `PRUEBAS`). |
| Jobs del servidor (bloque 20a) | Solo mantenimiento: backup **diario** y mensual de `ESEHSVP` a `/media/copias/…_cnt.bak`, shrink de logs (con flip temporal a RECOVERY SIMPLE — rompe la cadena de log; nota cortés para TI), y un SP contable (`PA_REVISA_SALDOS`). SQL Agent activo ✔ | **Ningún job toca `CITAS_MEDICAS`/`TURNOS_MEDICOS`/`PACIENTES`** ⇒ nada interfiere con el sync. El backup diario es la vía natural para **refrescar `PRUEBAS`** (restaurar el `.bak` del día). |
| 🧩 Proveedor del HIS (pista fuerte) | Los jobs y archivos de backup se llaman `copia_cnt` / `…_cnt.bak` | Hipótesis: el HIS es de **CNT Sistemas de Información** (proveedor colombiano frecuente en ESEs). Confirmar con TI — respondería el pendiente "proveedor del HIS". |

## 2. Tablas núcleo descubiertas

### 2.1 `dbo.CITAS_MEDICAS` — tabla central de citas

FKs confirmadas:
- `CD_CODI_MED_CIT` → `MEDICOS.CD_CODI_MED`
- `NU_HIST_PAC_CIT` → `PACIENTES.NU_HIST_PAC`
- `CD_CODI_SER_CIT` → `SERVICIOS.CD_CODI_SER`

**PK confirmada (2026-08-23): `PKCITAS_MEDICAS` = (`CD_CODI_MED_CIT`, `FE_HORA_CIT`, `NU_ESTA_CIT`)** — compuesta, con la hora como varchar y **el estado dentro de la clave**. Implicaciones:

1. ✅ **Formato confirmado (bloque 5):** `FE_HORA_CIT` = fecha+hora completa con **barras**: `'YYYY/MM/DD HH:MM'` (16 chars, 24h, cero a la izquierda; ej. `'2026/10/17 09:20'`). Convive data legada sucia (longitudes 12/13, incluso `'31'` — e incluso una fila de 2026 con `'2026/08/29 1'`): el **lector** del agente debe ser tolerante; el **escritor**, estricto al formato de 16 chars. 📊 **Medido el 2026-09-03: el 5,7 % (419 de 7.403 citas elaboradas en 30 días) tiene la hora ilegible.** ✅ El lector NO era tolerante y lanzaba, tumbando `detectChanges` y `snapshotAppointments` enteros con una sola fila — corregido con `feHoraCitAIsoOrNull()`, que omite la fila y la cuenta. ⚠️ Además, el regex comprobaba la forma pero no el RANGO: `2026/13/45 10:00` desbordaba en silencio hasta el 14 de febrero de 2027. Ahora se valida por ida y vuelta. El INSERT de prueba con guiones pasó constraints pero NO es el formato de la app — jamás escribir con guiones. |
2. Con el estado en la PK pueden **coexistir varias filas del mismo médico+hora con estados distintos** (p. ej. una cancelada y una reasignada del mismo cupo). La "cita vigente" de un cupo = la fila cuyo estado esté en el conjunto activo.
3. ✅ **Resuelto (prueba manual, 2026-08-23 — ver §2.1bis):** cambiar el estado por **cancelación** NO es un UPDATE en sitio ni una fila nueva en `CITAS_MEDICAS` — es un **DELETE** de esa tabla con **INSERT de auditoría en `CITAS_ANULADAS`**. El paso a "atendida" (estado 0→1) sí es un **UPDATE en sitio** (las citas históricas con estado 1 siguen siendo filas únicas en `CITAS_MEDICAS`, nunca duplicadas). Define la detección HIS→AgenIA: vigilar DELETEs de `CITAS_MEDICAS` (=cancelación, correlacionable con el INSERT en `CITAS_ANULADAS` para capturar motivo/observaciones) y UPDATEs de `NU_ESTA_CIT` en sitio (=desenlace de atención).
4. Change Tracking es viable (hay PK) ✅ — nota: un UPDATE sobre columna de PK aparece en CT como DELETE+INSERT.
5. Identidad estable para `MirrorMap`: **clave de cupo** = `CD_CODI_MED_CIT + '|' + FE_HORA_CIT` (estable), con el estado seguido aparte; la cita de AgenIA se enlaza al *cupo*, no a una fila física.
6. Bonus de concurrencia: si el agente intenta insertar una fila (médico, hora, estado-activo) que ya existe, la violación de PK es la señal natural de **colisión de cupo** — el análogo exacto de nuestro `SLOT_TAKEN_OR_INVALID` / P2002, se mapea a conflicto (gana el hospital).

| Columna | Tipo | Nulos | Interpretación |
|---|---|---|---|
| `CD_CODI_MED_CIT` | varchar(4) | NO | Médico (FK). **Parte 1 de la PK.** |
| `FE_HORA_CIT` | varchar(18) | NO | **Parte 2 de la PK** ⇒ fecha+hora completa como texto (única por médico). Formato exacto por confirmar (bloqueante #2); el test usó `'2026-08-23 10:30'` y pasó, pero manda el formato que la UI del HIS escribe/lee, byte a byte. |
| `NU_ESTA_CIT` | tinyint | NO | **Estado de la cita — Parte 3 de la PK** (¡el estado integra la clave! ver implicaciones arriba). Catálogo de valores por descubrir (bloqueante #3). |
| `CD_CODI_SER_CIT` | varchar(12) | SÍ | Servicio (FK). **Nullable.** |
| `NU_HIST_PAC_CIT` | varchar(20) | SÍ | Paciente (FK). **Nullable** — ver hipótesis clave abajo. |
| `NU_DURA_CIT` | int | SÍ | Duración en minutos **(hipótesis)**. |
| `FE_ELAB_CIT` | datetime | SÍ | Timestamp de creación del registro **(hipótesis)**. |
| `FE_FECH_CIT` | datetime | SÍ | Fecha de la cita (el test usó formato `'YYYYMMDD'`). |
| `NU_DIA_CIT` | tinyint | SÍ | Día de la semana **(hipótesis)**. |
| `NU_NUME_MOVI_CIT` | int | SÍ | Consecutivo/movimiento. **Descartado como PK** (la PK es compuesta); su análogo `NU_NUME_MOVI_CITE` sí integra la PK de `CITAS_TELEMEDICINA`. |
| `NU_PRIM_CIT` | tinyint | SÍ | ¿Primera vez? **(hipótesis)**. |
| `NU_NUME_CONE_CIT`, `NU_CONE_CALL_CIT` | int | SÍ | ¿Consecutivos de conexión / call center? **(hipótesis)**. |
| `CD_CODI_ESP_CIT` | varchar(3) | SÍ | Especialidad. |
| `CD_CODI_CONS_CIT` | varchar(8) | SÍ | ¿Consultorio? **(hipótesis)**. |
| `NU_NUME_CONV_CIT` | int | SÍ | **Convenio/contrato (facturación EPS)** — importante para que la cita facture (bloqueante #6). |
| `NU_TIPO_CIT` | tinyint | SÍ | Tipo de cita. |
| `DE_DESC_CIT` | varchar(600) | SÍ | Descripción/observaciones. |
| `NU_AUTO_AGRU_CIT`, `TX_PEND_AGRU_CIT` | int / varchar(1) | SÍ | ¿Autorización / agrupación? **(hipótesis)**. |
| `CD_CODI_EST_CIT`, `CD_CODI_CAMP_CIT` | varchar(3) | SÍ | ¿Estado admin? / campaña. |
| `CD_CODI_CECO_CIT` | varchar(11) | SÍ | Centro de costos. |
| `CD_CODI_LUAT_CIT` | varchar(2) | SÍ | Lugar de atención (FK probable a `LUGAR_ATENCION`). |
| `FE_SOLI_CIT` | datetime | SÍ | Fecha de solicitud. |
| `NU_CODIGO_HSWE_CIT` | tinyint | SÍ | Vínculo con módulo web del HIS (`HOM_SERV_WEB`) **(hipótesis)** — ver §2.6. |
| `NU_MOD_CIT` | tinyint | SÍ | ¿Modalidad (presencial/tele)? **(hipótesis)**. |

> **🔑 Hipótesis del doble rol: ❌ REFUTADA (bloque 6, 2026-08-23).** No existe NINGUNA fila futura con paciente NULL (5.716 futuras con paciente en estado 0, 2 en estado 1, cero sin paciente). `CITAS_MEDICAS` solo guarda **citas asignadas** (y su historial). La disponibilidad la calcula la aplicación del HIS dinámicamente: **bloques de turno en `TURNOS_MEDICOS` menos citas ya ocupadas**. Consecuencia de arquitectura: los cupos libres NO se espejan como filas al HIS — los `ScheduleSlot` de AgenIA para la organización espejada se **derivan** importando `TURNOS_MEDICOS` y restando `CITAS_MEDICAS` ocupadas (ver §6, decisión de agenda).

#### Resultados 2ª ronda (2026-08-23) — hechos duros de `CITAS_MEDICAS`

- **Sin columnas identity, sin índices únicos adicionales, SIN TRIGGERS** en las 4 tablas núcleo, y los únicos SPs que mencionan `CITAS_MEDICAS` son de lectura/reportes (`PA_PLANO_0256` de 2020, `SP_CONSULTAR_ORDEN_SERVICIO`). ⇒ **La app escribe DML directo desde el cliente**; no hay lógica oculta que un INSERT nuestro deje de disparar, y no existe SP oficial de agendamiento que podamos reutilizar. Vía definitiva: DML directo replicando el patrón de la app.
- **Estados observados** (bloque 4): `0` = 34.552 filas con fechas hasta 2027-08-28 (**vigente/agendada** — todas las citas futuras están aquí), `1` = 887.585 hasta 2026-10-02 (**cumplida/atendida**, hipótesis), `2` = 158.155 hasta 2026-08-15 y **cero futuras** (**incumplida o cancelada**, hipótesis). Que no exista ninguna cita futura en estado 2 sugiere dos lecturas posibles: (a) `2` = incumplida/no-show (solo se marca después de la fecha) y **la cancelación BORRA la fila**, o (b) las canceladas futuras se reasignan/limpian. **La prueba manual (bloque 17) decide** — y si cancelar = DELETE, la detección HIS→AgenIA debe vigilar desapariciones (el snapshot diferencial ya lo cubre; CT también captura deletes).
- `NU_TIPO_CIT`: 96% valor `0`; `NU_MOD_CIT`: 98% `NULL` ⇒ escribimos `0`/`NULL` como la app.
- **Volumen real** (bloque 13, catálogo vivo): 27.877 citas en la ventana de 90 días y **1.652 elaboradas en los últimos 7 días ≈ 235 citas/día**, con reservas hasta **12 meses adelante** (agosto 2027) ⇒ la ventana de sincronización/reconciliación debe ser **+13 meses**, no +90 días. Volumen trivial para polling.

#### Plantilla del INSERT confirmada (4ª corrida, catálogo vivo `ESEHSVP`, bloque 14)

Lo que escribe la app al crear una cita (muestra de 15 citas reales del 2026-08-22):

| Columna | Valor que escribe la app |
|---|---|
| `CD_CODI_MED_CIT` | código del médico (`76`, `91-1`, `ACO2`, `OD05`…) |
| `CD_CODI_SER_CIT` | código del servicio (`S39141-1`, `SCITOD`, `890201-CI`…) |
| `NU_HIST_PAC_CIT` | historia (= documento) |
| `NU_DURA_CIT` | 20 / 30 / 40 (minutos) |
| `FE_ELAB_CIT` | timestamp de creación (precisión de minuto) |
| `FE_FECH_CIT` | fecha de la cita a medianoche |
| `FE_HORA_CIT` | `'YYYY/MM/DD HH:MM'` |
| `NU_ESTA_CIT` | `0` (vigente) |
| `NU_DIA_CIT`, `NU_NUME_MOVI_CIT`, `NU_PRIM_CIT`, `NU_CONE_CALL_CIT`, `NU_TIPO_CIT` | `0` (constantes en la práctica) |
| `NU_NUME_CONE_CIT` | consecutivo de sesión/conexión (~1.285.8xx; se repite entre citas de la misma sesión). Fuente probable: tablas `CONEXION`/`CONEXIONES`/`CONSECUTIVOS` halladas en bloque 20b — muestras en bloque 21a. Plan B: validar en la prueba de fuego si la app acepta un valor propio del agente. |
| `CD_CODI_ESP_CIT` | especialidad (`572`, `328`, `461`, `000`…). `R_MEDI_ESPE` confirma médico↔especialidades N:M (bloque 20c), pero en la muestra la especialidad **correlaciona con el servicio** (todas las citas de `S39141-1` → `000`, `SCITOD` → `461`) ⇒ fuente probable: `R_ESP_SER` del servicio — verificación cruzada en bloque 21b/21d. |
| `CD_CODI_CONS_CIT` | consultorio — **copiado del turno del día** (verificado: cita del médico `91-1` → consultorio `40` = su `CD_CODI_CONS_TUME`). Regla a validar a escala en bloque 25 de `FASE0_DESCUBRIMIENTO_HIS.sql` — ver §2.5bis. |
| `NU_NUME_CONV_CIT` | convenio (ver regla en §2.3) |
| `DE_DESC_CIT` | `''` (cadena vacía, no NULL) |
| `CD_CODI_CECO_CIT` | centro de costos (`007`, `001`, `004` — correlaciona con lugar de atención) |
| `CD_CODI_LUAT_CIT` | lugar de atención = **sede** (catálogo completo en bloque 20d: `01` = ESE Hospital San Vicente [principal], `02` San Pedro, `03` La Rica, `04` Bellavista, `05` Marapra, `06` Chapata, `07` Conchari, `08` Unidad Extramural). Relación con consultorio/centro de costos → bloque 21c. |
| `FE_SOLI_CIT` | fecha/hora solicitada (≈ la de la cita) |
| Resto (`NU_AUTO_AGRU`, `TX_PEND_AGRU`, `CD_CODI_EST`, `CD_CODI_CAMP`, `NU_CODIGO_HSWE`, `NU_MOD`) | `NULL` |

#### 2.1bis Ciclo de vida CONFIRMADO por prueba manual en la aplicación (bloque 17, 2026-08-23)

El hospital ejecutó la prueba directamente en su aplicación (conectada a `PRUEBAS`) y compartió capturas + resultados SQL, transcritos en `evidencia/PRUEBA_CICLO_VIDA_CNT_2026-08-23.md`. Esta es la evidencia que **cierra el bloqueante crítico #3**.

**Paso a paso realizado:**
1. Crearon un turno para el médico `76` ("MEDICO ATENCION HTA" — programa de hipertensión/PyP, explica su altísimo volumen visto en muestras previas) el 2026-08-31, 07:00–12:00, `CONSULTORIO APS-01`.
2. Agendaron una cita a las 07:00 para el paciente CC `9696544` (afiliado NUEVA EPS S.A, convenio mostrado en pantalla: `NUEVASUBSID`).
3. La consulta de verificación mostró la fila creada en `CITAS_MEDICAS`: `estado=0, medico=76, fecha_hora=2026/08/31 07:00, creada=2026-08-27 14:25, servicio=S39141, convenio=283, consecutivo=1286024`.
4. **Cruce de validación independiente:** convenio `283` = el mismo que ya habíamos homologado como `NUEVASUBSID` (Nueva EPS, régimen subsidiado, §2.3) — coincide exactamente con lo que mostraba la pantalla de la app. Confirma la regla de convenios sin depender solo de estadística sobre citas históricas.
5. **Cancelaron la cita desde la aplicación** (ícono de estado → menú → "Anular"; formulario con `Motivo` = desplegable, valor usado `CANCELADO WEB`, y `Observaciones` libre: "paciente no apto para consulta").
6. Al guardar, el turno quedó despejado (disponible de nuevo) y el hospital confirmó explícitamente: **"el sistema guarda bitácora en la tabla `citas_anuladas`"**.
7. Al repetir la consulta sobre `CITAS_MEDICAS`, la fila **había desaparecido por completo**. Consultando `CITAS_ANULADAS` apareció ahí, con columnas homólogas a `CITAS_MEDICAS` pero sufijo `_CIAN` en vez de `_CIT` (`CD_CODI_MED_CIAN`, `CD_CODI_SER_CIAN`, `NU_HIST_PAC_CIAN`, `NU_DURA_CIAN`, `FE_ELAB_CIAN`, `FE_FECH_CIAN`, `NU_DIA_CIAN`, `NU_NUME_MOVI_CIAN`…) más los campos de motivo/observaciones del formulario de anulación.

**Conclusiones firmes (reemplazan toda hipótesis anterior sobre estados):**

| Transición | Mecanismo confirmado |
|---|---|
| Alta de cita | INSERT en `CITAS_MEDICAS`, `NU_ESTA_CIT = 0` |
| Atención/desenlace clínico (0→1, y el raro 0→2) | **UPDATE en sitio** de `NU_ESTA_CIT` — confirmado porque las citas históricas en estado `1` siguen siendo filas únicas en `CITAS_MEDICAS` (nunca se duplican ni aparecen en `CITAS_ANULADAS`) |
| Cancelación | **DELETE** de `CITAS_MEDICAS` + **INSERT de auditoría en `CITAS_ANULADAS`** (nueva tabla, antes desconocida; guarda motivo y observaciones) |

**Consecuencia directa para el diseño de detección HIS→AgenIA** (actualiza §5 "Garantía de cero pérdida" del plan): el agente debe vigilar en `CITAS_MEDICAS` tanto **UPDATEs** de `NU_ESTA_CIT` (desenlace de atención) como **DELETEs** (cancelación) — un DELETE simple no basta para saber el motivo, así que el agente correlaciona cada desaparición con la fila nueva que aparece en `CITAS_ANULADAS` (mismo médico+hora+historia, filtrando por `FE_ELAB_CIAN` reciente) para capturar `Motivo`/`Observaciones` en el evento que sube a AgenIA. Con Change Tracking esto es nativo (CT reporta DELETE de `CITAS_MEDICAS`); con polling diferencial, una fila que desaparece del snapshot es la señal de cancelación — igual de correcta.

**Detalle operativo no crítico pero útil:** una cita histórica de este mismo paciente para 2025-06-20 (fecha ya pasada respecto a hoy) sigue con `estado=0` — nunca fue tocada. Confirma que el estado **no caduca solo por el paso del tiempo**; una cita vigente con fecha pasada detectada por el agente no es un error de sincronización, es comportamiento normal del HIS.

**Lo que esta prueba NO cubrió (residual menor, ya no bloqueante):**
- Qué acción de la aplicación produce el UPDATE a estado `1` vs `2` específicamente (solo se probó creación + cancelación, no "marcar asistencia"). Como ningún job de SQL Agent toca estas tablas (bloque 20a), el cambio debe originarse en lógica de la aplicación (probablemente al facturar/RIPS la atención) — no afecta el diseño del agente, que detecta el UPDATE sin necesitar saber qué lo disparó.
- Reagendamiento (mover una cita de horario) no se probó explícitamente — hipótesis razonable tras esta evidencia: cancelación (DELETE+archivo) + nueva alta (INSERT), pero se recomienda una prueba corta adicional si el hospital tiene disponibilidad.
- ✅ Esquema completo de `CITAS_ANULADAS` — **resuelto** (24 columnas, ver §2.5). Sin PK/FK/triggers.
- ✅ Contenido del catálogo `dbo.MOTIVOANUL` — **resuelto**, 23 motivos, ver §2.1bis.
- 🆕 **Trazabilidad de origen ("¿quién creó la cita?") — CONFIRMADO COMO REQUISITO DE NEGOCIO (2026-08-23):** el hospital respondió explícitamente que sí quieren marcar las citas de WhatsApp para identificarlas. El comprobante impreso de la prueba manual mostraba `Asignada Por: ADMINISTRADOR`, pero la búsqueda de columnas `USUA/ASIG/OPER/LOGIN/CREADOR` en `CITAS_MEDICAS` y `CITAS_ANULADAS` **no encontró nada** — ese dato NO vive como columna en las tablas de citas. Sí apareció un universo grande de tablas candidatas de auditoría/usuarios: `AUDITOR` (+ variantes `_AF/_CO/_IN/_N/_T`), `AUDITORIA_COT`, `AUDITORIA_FC`, `AUDITORIA_TFP`, `C_AUDITOR`, `C_USUARIO`, `HIST_AUDIT`, `LOG_AUDITORIA_SGIO`, `P_AUDITOR`, `P_USUARIO`, `USUARIO` (+ variantes), `USUARIOS` (+ `_N`), `TIPOUSUARIO` (+ `_FFD`), `REPORTE_USUARIO`, y **`API_LOGS`** (curioso — posible bitácora de alguna interfaz API del HIS, no necesariamente de citas; vale una mirada rápida aunque no reabre el bloqueante #8, ya cerrado con evidencia sólida de que no hay SPs/triggers de agendamiento). Candidatos más prometedores para la próxima ronda: `AUDITORIA_COT`, `HIST_AUDIT`, `LOG_AUDITORIA_SGIO` (auditoría genérica por tabla/transacción) y `C_USUARIO`/`USUARIO` (para saber si "Asignada Por" es en realidad el usuario de sesión de quien grabó, correlacionable por timestamp con `FE_ELAB_CIT`, más que un campo propio de la cita). SQL de la siguiente ronda en el script (bloque 24).

### 2.2 `dbo.MEDICOS`

PK: `CD_CODI_MED` varchar(4) (códigos observados: `001`, `0010`, `001V` — alfanuméricos). NOT NULL: solo `CD_CODI_MED` y `NU_AUTMEDCTRL_MED` (bit).

Columnas relevantes: `NU_DOCU_MED` (cédula — **clave de homologación** con `DoctorProfile.cedula`), `NO_NOMB_MED` (nombre completo) + `TX_PRNOM/TX_SGNOM/TX_PRAPEL/TX_SGAPEL_MED` (nombre partido), `NU_TIPD_MED` (tipo doc), `DE_CARG_MED` (cargo: "MEDICO GENERAL", "BACTERIOLOGA"…), `NU_ESTA_MED` (estado — verificar 1=activo), `NU_MAXC_MED` (¿máx. citas? **(hipótesis)**), `DE_REGI_MED` (registro médico), `TX_EMAIL_MED`, `CD_CODI_LUA_MED` (FK `LUGAR_ATENCION`). Relacionadas: `R_MEDI_ESPE` (especialidades), `TURNOS_MEDICOS` (turnos — ver §2.5).

### 2.3 `dbo.PACIENTES`

PK: `NU_HIST_PAC` varchar(20). ✅ **Regla confirmada (bloque 8): historia = documento en el 100% de los 78.654 pacientes.** Al crear un paciente nuevo: `NU_HIST_PAC = NU_DOCU_PAC`.

✅ **Esquema completo confirmado (2026-09-01, bloque 27a):** `PACIENTES` tiene **62 columnas**, no las 10-13 que se habían documentado a partir de la lista de NOT NULL. El nombre está **partido en cuatro**, igual que en `MEDICOS`: `NO_NOMB_PAC` varchar(20) NOT NULL (primer nombre), `NO_SGNO_PAC` varchar(20) (segundo nombre), `DE_PRAP_PAC` varchar(30) (primer apellido), `DE_SGAP_PAC` varchar(30) (segundo apellido). El resto son datos demográficos, de acompañante, y de RIPS/normativa. **Cierra el pendiente #9.**

✅ **El chatbot pregunta nombres y apellidos por separado** (2026-09-01), y `PatientProfile.nombres`/`apellidos` los guardan así. La frontera viaja en el evento del outbox (`patientNombres`/`patientApellidos`) y el driver la usa tal cual — sin adivinar. Solo cae a la heurística `partirNombre()` con pacientes anteriores al cambio.

⚠️ El ancho importa: `NO_NOMB_PAC` es `varchar(20)`. El driver escribía ahí el nombre completo (el mock lo declaraba `varchar(60)` y lo dejaba pasar) — en el hospital ese INSERT habría fallado con el error 8152 para casi todos los pacientes. Corregido: `partirNombre()` en `mapping.ts`.

📊 **Distribución real de `NO_NOMB_PAC`** (bloque 27b): 76.268 pacientes con **una sola palabra** (98,3%), 898 con dos, 1.390 con tres, 188 con cuatro, 3 con cinco. Las de varias palabras son casi todas recién nacidos sin nombre propio (`"HIJO 3 DE YURANI"`), que el hospital registra así hasta el registro civil. Confirma que la columna es "primer nombre" por diseño, no el nombre completo.

**Columnas NOT NULL (obligatorias al crear un paciente):** `NU_DOCU_PAC`, `NU_HIST_PAC`, `NU_TIPD_PAC` (FK `TIPO_DOCUMENTO`), `NO_NOMB_PAC` (primer nombre), `FE_NACI_PAC` (fecha nacimiento), `NU_SEXO_PAC`, `FE_HIST_PAC` (fecha apertura historia), `NU_EXTR_PAC` (bit), `FE_FECH_DONA_PAC`, `FE_FECH_VOLU_PAC`.

✅ **Defaults confirmados (bloque 9):** el esquema declara DEFAULT `(0)` para `FE_FECH_DONA_PAC`/`FE_FECH_VOLU_PAC` (⇒ `1900-01-01`; la app escribe `2024-01-01` últimamente — ambas formas conviven), `NU_SEXO_PAC=0`, `NU_TIPD_PAC=0`, `NU_ESTA_PAC=1`, `NU_EXTR_PAC=0`, `NU_ESCI_PAC=0`, `NU_NIVE_PAC=0`. **Alta mínima viable:** documento, tipo doc, nombres/apellidos, nacimiento, sexo, `FE_HIST_PAC = hoy` — el resto por default.

✅ **Catálogo `TIPO_DOCUMENTO` completo (homologación estática cerrada):** `0=CC, 1=TI, 2=RC, 3=CE, 4=PA, 5=AS, 6=MS, 7=CN, 8=CD, 9=SC, 10=PR (Pasaporte ONU), 11=PE, 12=DE, 13=SI, 14=PT`.

FKs de contexto: `TIPO_DOCUMENTO`, `MUNICIPIOS` (residencia y nacimiento), `OCUPACION`, `ZONARESIDENCIA`, `LUGAR_ATENCION`, `GRUPOESPECIAL`, `GRUPOETNICO_PAC`, `GRUPOPOBLA_PAC`.

**Afiliación (estructuras confirmadas, bloque 10):** `R_PAC_EPS` = (`NU_HIST_PAC_RPE`, `CD_NIT_EPS_RPE` — la EPS se referencia por **NIT**, `CD_CODI_REG_RPE` régimen, `CD_CARN_RPE`, `NU_AFIL_RPE`, `NU_ESTA_RPE`, `TX_ACTI_RPE`, `CD_POL_RPE`); `R_PAC_CONV` = (`NU_HIST_PAC_RPC`, `NU_NUME_CONV_RPC` int). Las citas reales usan `NU_NUME_CONV_CIT` **masivamente** (convenios 475, 467, 283… concentran el volumen) ⇒ el convenio es parte del INSERT de cita. ✅ **Estructuras de `CONVENIOS` y `EPS` confirmadas (3ª corrida):** `CONVENIOS` (≈80 columnas, casi todo facturación) — claves útiles: `NU_NUME_CONV` (PK int, el que va en la cita), `CD_CODI_CONV` (código/nombre corto), `CD_NIT_EPS_CONV` (vínculo a `EPS` por **NIT**), `FE_INIC_CONV`/`FE_FINA_CONV` (vigencia), `NU_VIGE_CONV` (flag vigente). `EPS`: PK `CD_NIT_EPS`, `NO_NOMB_EPS`, `CD_CODI_EPS`, `NU_ACTIVO_EPS`.

✅ **Regla de convenios descifrada (4ª corrida, bloques 16 y 19):**
- `R_PAC_CONV` queda **DESCARTADA** como fuente: es un historial many-to-many (el join contra citas recientes da 98,5% "difiere" por fan-out de filas históricas).
- La regla operativa observada: convenio de la cita = **EPS del paciente (NIT en `R_PAC_EPS`) + régimen (subsidiado/contributivo, `CD_CODI_REG_RPE`) + tipo de servicio (PyP usa convenio propio)** → convenio VIGENTE en `CONVENIOS`. Ej. de la muestra: servicio PyP `I890301AG` → convenio 489 `PYPSUBS`; servicios normales → 467/475 según EPS y régimen.
- **Tabla de homologación (los 12 que concentran las citas, todos vigentes hasta 2026-12-31):** 26 PARTICULARES · 96 EVENTOSTOTALCO / 538 EVENTOSTOTALSU (Salud Total eventos C/S) · 97 EVENSURACON / 535 EVENSURASUB (Sura eventos C/S) · 283 NUEVASUBSID (Nueva EPS subsidiado) · 467 SUBS / 473 CONTRIBUTIVO (Sura) · 475 STOTALSUBS / 476 STCONTRIB (Salud Total) · 489 PYPSUBS (Nueva EPS PyP) · 518 MAGISTERIOFOMAG.
- Los números de convenio son **estables entre años**: el HIS extiende `FE_FINA_CONV` (convenios de 2009 siguen vigentes con la misma PK); todos vencen 31-dic ⇒ la reconciliación debe alertar si un convenio homologado deja de estar vigente en enero.
- ✅ **Tabla DERIVADA de los datos, no supuesta (2026-09-02).** La sección D de `sql/PENDIENTE_CORRER_EN_HOSPITAL.sql` midió el convenio dominante de cada combinación EPS + régimen + PyP sobre 90 días de citas reales:

  | EPS | Régimen | Servicio | Convenio | Cuota |
  |---|---|---|---|---|
  | Sura | subsidiado | normal / PyP | 467 `SUBS` | 84,5 % / 94,3 % |
  | Sura | contributivo | normal / PyP | 473 `CONTRIBUTIVO` | 84,8 % / 88,0 % |
  | Nueva EPS | subsidiado | normal | 283 `NUEVASUBSID` | 89,6 % |
  | Nueva EPS | subsidiado | **PyP** | 489 `PYPSUBS` | 94,4 % |
  | Nueva EPS | contributivo | normal / PyP | 473 `CONTRIBUTIVO` | 73,4 % / 65,6 % |

- 🚨 **Los NIT estaban CRUZADOS.** `800088702` es **EPS Suramericana** y `900156264` es **Nueva EPS** — así lo dice la tabla `EPS` del hospital y así son los NIT públicos. AgenIA los tenía al revés y `mapping.json` repetía el cruce, de modo que los dos errores se cancelaban. Corregidos los dos a la vez; van juntos o la facturación se voltea.
- 🚨 **PyP depende del RÉGIMEN, no solo de la EPS.** La clave era `${nit}|PYP` y se aplicaba a cualquier régimen: un contributivo de Nueva EPS con servicio de PyP se facturaba al 489 `PYPSUBS`, un contrato subsidiado. Ahora es `${nit}|${REGIMEN}|PYP`, con caída al convenio del régimen cuando no existe (que es lo que hace el hospital con Sura).
- **Códigos de régimen del hospital** (`CD_CODI_REG_RPE`): más finos que subsidiado/contributivo. `01` y `02` se comportan como SUBSIDIADO; `07`–`12` como CONTRIBUTIVO. Inferido de los convenios que usan, no de un catálogo — ver la consulta D.6.
- ✅ **CONFIRMADA CONTRA EL CATÁLOGO OFICIAL (2026-09-02).** `REGIMEN` se une a `TIPO_REGIMEN_RESOL4505` por `TX_CODI_RTT_REG` (el tipo de régimen de la Resolución 4505): `01`/`02`/`14` son tipo 2 SUBSIDIADO; `07`–`12` y `18` son tipo 1 CONTRIBUTIVO. Cruzando eso con el convenio dominante observado, **las 18 combinaciones (EPS × régimen) concuerdan sin una sola excepción**: todo régimen subsidiado lleva a 467/283/489 y todo contributivo a 473. Ya no es una lectura de los nombres de los convenios: es el catálogo del hospital confirmándolo de forma independiente. (`P` = OTRO y `F` = FOSYGA son tipos NO ASEGURADO y EXCEPCIÓN — no son afiliaciones de EPS, por eso no aparecen en estas citas.)
- ✅ **El fan-out de `R_PAC_EPS` no invalida la tabla.** Es many-to-many y ensucia la cola de cada grupo (por eso Nueva EPS contributivo sale al 73 % y no al 85-94 %), pero solo puede **inflar** un conteo, nunca esconderlo: sumando por convenio se obtiene una cota superior del uso real, y la de 290 `NUEVAEPSCONT` —el único candidato alternativo— es de **dos** citas en 90 días. El hospital no lo usa. Deduplicar por "paciente con una sola afiliación" no es posible: esa consulta devuelve cero filas, todo paciente acumula varias.

> **Regla confirmada por FK:** solo pacientes existentes en `PACIENTES` pueden tener cita. El flujo WhatsApp con paciente nuevo debe: 1) validar existencia en ambos sistemas por tipo+documento, 2) crearlo donde falte, 3) homologar en `MirrorMap`. Como `FE_NACI_PAC` y `NU_SEXO_PAC` son NOT NULL, **el chatbot debe capturar fecha de nacimiento y sexo** cuando el paciente no exista en el HIS (o definirse un default aprobado por el hospital — decisión pendiente).

### 2.4 `dbo.SERVICIOS`

PK: `CD_CODI_SER` varchar(12). NOT NULL: `CD_CODI_SER`, `NO_NOMB_SER`, `CD_CODI_GRUF_SER` (grupo facturación), `NU_MOD_SER`, `NU_UNED_SER`.

Relevantes para agenda: ✅ **`ID_CITA_SER='1'` confirmado como marca de "servicio agendable" (bloque 12): el 100% de las citas de los últimos 90 días (26.290) usan servicios con `ID_CITA_SER='1'`** — 1.280 servicios agendables de ~9.800 del catálogo; ese es el filtro de homologación. Además: `ID_GCIT_SER` (¿grupo de cita?), `NU_EDIN_SER`/`NU_EDFI_SER` (edad mínima/máxima — el HIS valida rangos de edad por servicio), `TX_TICO_SER` (`CO`=consulta / `EV`=evolución **(hipótesis)**), `CD_CODI_TISE_SER` (FK `TIPOSERVICIO`). El catálogo mezcla laboratorio, procedimientos, consultas y conceptos de facturación: **solo se homologa el subconjunto agendable** contra `MedicalService` de AgenIA.

✅ Catálogo `TIPOSERVICIO` **completo** (bloque 20f): `2=TRASLADOS`, `3=ESTANCIAS`, `4=HONORARIOS`, `5=DERECHOS DE SALA`, `6=ADMINISTRATIVO` — **el valor `1` no existe** en la tabla. Conclusión: `TIPOSERVICIO` es clasificación de facturación y NO participa del filtro de agendables; el filtro es únicamente `ID_CITA_SER='1'`.

### 2.5 Tablas satélite de agenda (pendientes de esquema)

- **`TURNOS_MEDICOS`** — ✅ **estructura confirmada (bloque 7): ES la fuente de disponibilidad del HIS.** Columnas: `CD_MED_TUME` (médico), `FE_FECH_TUME` (fecha del turno), `FE_HOIN_TUME`/`FE_HOFI_TUME` (hora inicio/fin como datetime sobre base `1900-01-01`, ej. 07:00–12:00 y 14:00–18:00), `ID_DISP_TUME` varchar(1) (¿disponible?), `CD_CODI_CONS_TUME` (consultorio), `NU_NUME_TUME` (PK, consecutivo), `NU_TIPO_TUME`, `CD_CODI_ESP_TUME` (especialidad). Modelo: **bloques de turno por médico/fecha/consultorio**; la app calcula los cupos = bloques ÷ duración − citas ocupadas. 🚨 **El turno NO define el servicio (bloque 31b, 2026-09-02): el 72,5 % de los turnos mezcla servicios** (hasta siete en uno), y `CD_CODI_ESP_TUME` está en NULL en los 1.223 turnos futuros. El cupo es "médico + hora" y el servicio lo elige el paciente al agendar — ver ESTADO.md para el cambio de modelo que esto exige en AgenIA. ✅ **Confirmado en el catálogo vivo (4ª corrida):** **1.120 turnos futuros de 27 médicos**, hasta 2027-08-31. ⚠️ Son **27** médicos con turnos, no los "15" reportados — confirmar con el hospital cuáles agendan por WhatsApp. Bloques típicos 07:00–12:00 y 14:00–15:30; consultorio estable por médico (ej. `91-1` → consultorio `40`) que **se copia a la cita**. `ID_DISP_TUME`: `'1'` = disponible/activo (99%), `'0'` = excepcional; `NU_TIPO_TUME`: ✅ **cero turnos futuros con tipo `1`** (bloque 20e) ⇒ solo el tipo `0` importa para el sync; el `1` es histórico/irrelevante. `TURNOS_MEDICOS_COSTOS` = bitácora de ediciones (usuario/fechas/centro de costos — hipótesis); no participa del sync. Otra hermana: `CX_HORARIO_SALA` (salas de cirugía, fuera de alcance).
- `PYP_AGENDA_GRUP` — agenda grupal de PyP (FK a médico y servicio).
- `CITAS_TELEMEDICINA` — espejo estructural de `CITAS_MEDICAS` para telemedicina. **PK confirmada:** (`FE_HORA_CITE`, `NU_HIST_PAC_CITE`, `CD_CODI_MED_CITE`, `CD_CODI_SER_CITE`, `NU_NUME_MOVI_CITE`) — el **paciente integra la PK** ⇒ aquí no existen filas de cupo libre: modelo distinto al de `CITAS_MEDICAS`. **Definir si entra al alcance.** Probablemente tenga su propia `CITAS_TELEMEDICINA_ANULADAS` hermana (por confirmar) siguiendo el mismo patrón de auditoría.
- ✅ **`CITAS_ANULADAS`** (descubierta por la prueba manual del bloque 17, §2.1bis) — **archivo de auditoría de cancelaciones**, no un catálogo de agenda. **Esquema completo confirmado (24 columnas; volcado columna a columna el 2026-09-01, bloque 28):** ⚠️ **NO es `CITAS_MEDICAS` con el sufijo cambiado**, aunque se le parezca — esa lectura, que estuvo aquí escrita, hizo que el driver copiara cuatro columnas inexistentes (`NU_ESTA_CIAN`, `CD_CODI_CECO_CIAN`, `CD_CODI_LUAT_CIAN`, `FE_SOLI_CIAN`) y **rompiera toda cancelación en el hospital** con "Invalid column name". Tiene la mayoría de los campos de la cita, le faltan esos cuatro, y suma `CD_CODI_MOTI_CIAN` varchar(2) (código de motivo → catálogo `dbo.MOTIVOANUL`), `TX_OBSE_CIAN` varchar(255) (observaciones libres), y `NU_CONE_ANUL_CIAN` (consecutivo propio de la anulación, distinto del `NU_NUME_CONE_CIAN` heredado de la cita original).
  - 🔑 **Hallazgo de diseño importante: `CITAS_ANULADAS` NO tiene primary key, NO tiene índices únicos y NO tiene foreign keys** (verificado por `sys.indexes`/`sys.foreign_keys` — resultado vacío). Es un log de auditoría puro sin integridad referencial. **Consecuencia para el agente:** no hay una clave natural que garantice unicidad de fila; la correlación DELETE-de-`CITAS_MEDICAS` ↔ INSERT-en-`CITAS_ANULADAS` debe hacerse por la tupla `(CD_CODI_MED_CIAN, FE_HORA_CIAN, NU_HIST_PAC_CIAN)` **más cercanía temporal de `FE_ELAB_CIAN`** al momento de la detección (si el mismo cupo se reservó/canceló varias veces, tomar la fila con `FE_ELAB_CIAN` más reciente).
  - ⚠️ **Corrección (muestra real, 2026-08-23): `NU_CONE_ANUL_CIAN` NO es un identificador único por fila — es un consecutivo de SESIÓN del operador**, igual que `NU_NUME_CONE_CIT`/`NU_NUME_CONE_CIAN` en la cita original: el mismo valor (ej. `1286723`) se repite en 5 filas distintas de la muestra (cancelaciones consecutivas hechas por el mismo funcionario en una sola sesión). **No sirve como idempotency-key.** El `event_id` del agente debe generarse internamente (UUID propio al detectar el DELETE), nunca derivado de estos consecutivos del HIS.
  - ✅ **Volumen:** 92.464 filas históricas — tasa de cancelación ≈ 8-9% sobre el total histórico de citas, consistente con operación normal.

  **✅ Catálogo `dbo.MOTIVOANUL` — completo (23 motivos, confirmado 2026-08-23):**

  | Código | Descripción | Uso histórico | Lectura de negocio |
  |---|---|---:|---|
  | `05` | PACIENTE LLAMA A CANCELAR | 72.446 (78%) | Abrumadoramente el motivo dominante — cancelación genuina del paciente. |
  | `06` | DOBLE CONSULTA | 9.687 (10%) | Segundo motivo en volumen — sugiere depuración de citas duplicadas, relevante para nuestra lógica anti-colisión. |
  | `01` | ERROR DE CAJERO | 6.591 (7%) | Error operativo de digitación — nunca debería originarse desde el agente si el INSERT es correcto. |
  | `NA` | **NO ASISTIO** | 285 histórico / **4 en los últimos 365 días** (I.8, 2026-09-07) | ❌ **La lectura que había aquí era exactamente la contraria a la verdad, y costó tres semanas.** Decía: *"el no-show también pasa por DELETE+archivo en CITAS_ANULADAS, no por un NU_ESTA_CIT distinto; esto reduce la importancia de descifrar el estado 2"*. Al medirlo, `NA` se usa **cuatro veces al año** mientras el estado `2` recibe **~16.800 filas al año**: cuatro mil doscientas veces más. Si el no-show viviera aquí, este hospital tendría cuatro inasistencias anuales. **`NA` no es el no-show del hospital — es una rareza.** Y al eliminar el único sitio alternativo, esto no reduce sino que **dispara** la importancia del estado `2`, que es donde el no-show tiene que estar. |
  | `WB` | **CANCELADO WEB** | 90 | El código que la app usó en nuestra prueba manual. **Ya existe infraestructura de un canal "web" distinguible en el HIS.** Pregunta abierta para el hospital: ¿reutilizamos `WB` para las cancelaciones que origina AgenIA, o piden un código nuevo dedicado (ej. `WA`) para diferenciar en sus reportes cancelaciones del portal web propio vs. WhatsApp/AgenIA? Ligado a la petición de "Asignada Por" (ver abajo) — mismo espíritu de trazabilidad. |
  | `09` | EDAD NO CORRESPONDE | 1.002 | El HIS sí valida rango de edad por servicio en la práctica (coincide con `NU_EDIN_SER`/`NU_EDFI_SER` de §2.4) — el agente debe validar esto también antes de reservar, o heredará este mismo motivo de rechazo. |
  | `10` | ERROR EN CONVENIOS | 177 | Confirma que la asignación de convenio es un punto real de fricción operativa — refuerza la necesidad de validar bien nuestra regla de convenios (§2.3) antes de escribir en producción. |
  | `15` | CAMBIO DE CONTRATACIÓN EVENTO A CÁPITA | 126 | Cambios de modelo de contratación de una EPS — puede invalidar un convenio ya asignado; el agente debería tolerar este tipo de rechazo con reintento/alerta, no como error fatal. |
  | resto (`02,04,07,08,11-14,16-21`) | NO POS, error en cantidad medicada, procedimientos/exámenes no cargados, copago no cobrado, medicamento no corresponde, usuario de otra entidad, mayor valor cobrado, devolución dinero, etc. | ≤330 c/u | Motivos de depuración administrativa/facturación — no deberían originarse desde el flujo de agendamiento de AgenIA. |

  **⚠️ Corrección (2026-09-06): esta nota rebajaba el estado `2` a "curiosidad menor" y estaba equivocada en los dos extremos.**

  Lo que decía: que con `NA` confirmado dentro de `CITAS_ANULADAS` la hipótesis de que `NU_ESTA_CIT=2` fuera inasistencia perdía fuerza, y que su significado (3 casos en el historial del paciente de prueba) no tenía impacto en el diseño.

  Los dos errores:

  1. **La magnitud.** Los 3 casos eran del paciente de prueba, no de la base. En el catálogo vivo (bloque 4) el estado `2` son **158.155 filas, el 14,6 %** de la agenda histórica. Y `NA` en `CITAS_ANULADAS` son **285**. Dos órdenes de magnitud separan una cosa de la otra: lejos de restarle fuerza, la comparación *refuerza* que `NA` es "avisó que no venía" y el `2` es el no-show masivo.
  2. **El impacto.** "El agente reacciona igual ante cualquier UPDATE" solo es cierto para *detectar* el cambio. Para *reportarlo* no: `desenlaceDeAtencion()` devuelve `null` para el `2`, así que el desenlace de ese 14,6 % nunca llega a AgenIA. Y en sentido contrario, `updateAttendance()` (AgenIA→HIS) no se puede implementar sin saber qué valor escribe un no-show.

  **Estado real: pregunta abierta, no cerrada.** Las consultas que la deciden están en `sql/PENDIENTE_CORRER_EN_HOSPITAL.sql` **sección I** (ocho, todas de lectura, contra `ESEHSVP`). La que puede tumbar la hipótesis es I.5: si las citas en estado `2` están facturadas a un convenio igual que las de estado `1`, alguien las atendió y el `2` significa otra cosa.
  - **Muestra fila-a-fila obtenida** (2026-08-23): confirma formato — `TX_OBSE_CIAN` en la práctica suele venir vacío o con puntos de relleno (`"...."`, `"SSSSS"` — placeholders de digitación del personal, no texto significativo); `CD_CODI_MOTI_CIAN='05'` domina la muestra reciente, consistente con la distribución histórica. ✅ **Resuelto (I.8, 2026-09-07): `05` = "PACIENTE LLAMA A CANCELAR"**, con 7.087 de las ~8.301 anulaciones del último año (85,4 %). Cierra el pendiente 0b. Nota de negocio, no técnica: son 7.000 pacientes al año llamando por teléfono a cancelar — exactamente el volumen que el chatbot puede absorber. Y `MOTIVOANUL` resultó ser un catálogo **compartido** con la anulación de cargos de facturación ("NO POS", "COPAGO NO COBRADO", "DEVOLUCION DINERO"), así que no todos sus códigos aplican a una cita.

### 2.5bis `dbo.CONSULTORIOS` — esquema CONFIRMADO (2026-08-28)

Confirmado vía captura de SSMS Object Explorer (no solo `INFORMATION_SCHEMA`):

| Columna | Tipo | Nulos | Nota |
|---|---|---|---|
| `CD_CODI_CONS` | varchar(8) | NO | **PK** (`PKCONSULTORIOS`, clúster). |
| `DE_DESC_CONS` | varchar(30) | SÍ | Nombre/etiqueta (ej. "CONSULTORIO 40"). Índice no único `CONSULTORIOSDE_DESC_CONS`. |
| `DE_UBIC_CONS` | varchar(40) | SÍ | Ubicación/sede. |
| `NU_ACTIVO_CONS` | bit | NO | Tiene `DEFAULT` (`DF__CONSULTOR__NU_AC__5461B285`). |

⚠️ **Hipótesis corregida sobre el consultorio del médico `76`:** el comprobante impreso de la prueba de fuego (§2.1bis) muestra *"51-CONSULTORIO APS-01"*. Antes documentamos "CONSULTORIO APS-01" como si fuera el código — con este esquema a la vista, es mucho más probable que `CD_CODI_CONS` real sea **`'51'`** y "CONSULTORIO APS-01" sea solo `DE_DESC_CONS` (la etiqueta que imprime el reporte). Sin confirmar todavía con el contenido real de la tabla — bloque 25c de `FASE0_DESCUBRIMIENTO_HIS.sql` lo cierra.

**Mock local actualizado** (`apps/mirror-agent/local-his-mock/schema-and-seed.sql`) ya refleja este esquema confirmado y la hipótesis corregida (médico `76` → consultorio `'51'`).

**Lado AgenIA:** existe ahora `ConsultingRoom` (`packages/database/prisma/schema.prisma`) — catálogo genérico, por tenant, **opcional e informativo**: relaciona `DoctorProfile.consultingRoomId` para mostrar en el dashboard a qué consultorio suele estar asignado un médico. **No es la fuente de verdad** de en qué consultorio queda una cita concreta al escribir al HIS — eso lo sigue resolviendo el driver en tiempo real leyendo `TURNOS_MEDICOS` del médico ese día (regla de arriba), no esta tabla. `ConsultingRoom.code` homologa con `CD_CODI_CONS` cuando se quiera poblar (manual o, más adelante, importado del HIS).

### 2.6 Módulo web del propio HIS

Existen `HOM_SERV_WEB`, `LOGIN_WEB` y la columna `NU_CODIGO_HSWE_CIT` en la cita. ❌ **Descartado como vía (bloque 11): el módulo web está SIN USO** — `NU_CODIGO_HSWE_CIT` es NULL en las 1.080.292 citas. Sumado a que no hay triggers ni SPs de escritura (2ª ronda §2.1), la conclusión es definitiva: **la vía de integración es DML directo replicando el patrón de la aplicación**, validado contra `PRUEBAS`.

## 3. Mapeo preliminar AgenIA ↔ HIS

### 3.1 Cita (AgenIA `Appointment` + `ScheduleSlot` → HIS `CITAS_MEDICAS`)

| AgenIA | HIS | Nota |
|---|---|---|
| `scheduleSlot.doctorId` → `MirrorMap` | `CD_CODI_MED_CIT` | Vía código HIS del médico. |
| `scheduleSlot.startTime` (UTC) | `FE_FECH_CIT` + `FE_HORA_CIT` | Convertir a America/Bogota en la frontera; `FE_HORA_CIT` estricto `'YYYY/MM/DD HH:MM'` (confirmado, con barras). |
| `endTime − startTime` (min) | `NU_DURA_CIT` | Si la hipótesis de duración se confirma. |
| `serviceId` → `MirrorMap` | `CD_CODI_SER_CIT` | Solo servicios homologados. |
| `patientId` → `MirrorMap` | `NU_HIST_PAC_CIT` | Paciente debe existir (crear si falta). |
| `status` (SCHEDULED/CANCELLED/COMPLETED) | `NU_ESTA_CIT` + presencia/ausencia en `CITAS_ANULADAS` | ✅ **Confirmado (§2.1bis):** `0`=vigente (UPDATE en sitio al cambiar), `1`/`2`=desenlace de atención (UPDATE en sitio); **`CANCELLED` = la fila DESAPARECE de `CITAS_MEDICAS`** y se archiva en `CITAS_ANULADAS`. El `AppointmentStatus.CANCELLED` de AgenIA se dispara al detectar el DELETE, no un valor de `NU_ESTA_CIT`. |
| `reason` | `DE_DESC_CIT` (600) | Truncar con elipsis si excede. |
| `createdAt` | `FE_ELAB_CIT` / `FE_SOLI_CIT` | Según semántica confirmada. |
| `epsId` | `NU_NUME_CONV_CIT` (+ `R_PAC_EPS`) | Tras bloqueante #6. |
| — | `CD_CODI_ESP_CIT`, `CD_CODI_CONS_CIT`, `CD_CODI_LUAT_CIT`, `NU_TIPO_CIT`, `NU_MOD_CIT` | Valores por defecto que use el HIS (se copian de citas reales de `PRUEBAS`). |

Identidad del registro en `MirrorMap`: **clave de cupo estable** `CD_CODI_MED_CIT + '|' + FE_HORA_CIT` (la PK real incluye además `NU_ESTA_CIT`, que muta con el ciclo de vida — ver implicaciones de la PK en §2.1).

### 3.2 Médico (`DoctorProfile` ↔ `MEDICOS`)

Homologación por **cédula** (`cedula` ↔ `NU_DOCU_MED`); `fullName` ↔ `NO_NOMB_MED` (+ campos partidos al escribir); `isActive` ↔ `NU_ESTA_MED`; `medicalLicense` ↔ `DE_REGI_MED`; clave `MirrorMap`: `CD_CODI_MED`.

> **Recomendación (pendiente de aprobación):** dado que "el hospital gana" y que `CD_CODI_MED` es un código corto asignado por el HIS, el **maestro de médicos debe ser el HIS**: altas/ediciones fluyen HIS → AgenIA automáticamente; un médico creado primero en AgenIA queda en estado "pendiente de homologar" hasta que exista su código HIS (no inventamos códigos de 4 caracteres en su numeración).

### 3.3 Paciente (`PatientProfile` ↔ `PACIENTES`)

Homologación por tipo+número de documento (`NU_TIPD_PAC`+`NU_DOCU_PAC`); clave `MirrorMap`: `NU_HIST_PAC`. Alta desde WhatsApp requiere los NOT NULL de §2.3 (capturar nacimiento y sexo en el flujo del chatbot cuando el paciente no exista en el HIS) + homologación de `TIPO_DOCUMENTO` (catálogo pequeño, mapeo estático).

> ⚠️ **Hueco detectado (2026-08-28, revisando un comprobante impreso real):** `PatientProfile.fullName` en AgenIA es **un solo campo de texto**, sin partir en nombres/apellidos. `MEDICOS` sí tiene columnas de nombre partido confirmadas (`TX_PRNOM_MED`/`TX_SGNOM_MED`/`TX_PRAPEL_MED`/`TX_SGAPEL_MED`), pero Fase 0 **nunca confirmó las columnas equivalentes de `PACIENTES`** (§2.3 solo cierra `NO_NOMB_PAC` como NOT NULL, sin mapear apellidos). Falta: (1) confirmar con una query real cuáles son esas columnas en `PACIENTES`, (2) decidir/implementar cómo partir `fullName` de AgenIA en sus componentes antes del alta de un paciente nuevo — hoy esa lógica no existe. Ver `ESTADO.md` pendiente #9.

### 3.4 Servicio (`MedicalService` ↔ `SERVICIOS`) y EPS

Mapeo estático curado a mano en Fase 0 (solo servicios agendables), versionado en `HospitalMirrorConfig.mappingJson`. EPS ↔ convenios: tras bloqueante #6.

## 4. Reglas de negocio confirmadas (decisiones del hospital)

1. **Ambos sistemas siguen agendando.** El espejo es bidireccional permanente.
2. **El hospital gana todo conflicto.** Si el HIS crea/modifica/cancela una cita, esa versión prevalece y AgenIA se ajusta; los pacientes consultan las novedades por WhatsApp. En doble ocupación del mismo cupo, la cita del HIS queda y la de AgenIA pasa a conflicto → waitlist + notificación al staff + mensaje WhatsApp al paciente afectado.
3. **`PRUEBAS` primero.** Ningún experimento contra `ESEHSVP2025`; backup previo a cualquier intervención en producción.
4. **TI del hospital es receptivo** y autoriza crear BD propia y login dedicado — pasos en `sql/AGENIA_SYNC_SETUP.sql`.
5. **Escala pequeña confirmada:** 27 médicos (dato real de producción, confirmado 2026-08-23 — la cifra de "15" reportada al inicio de la Fase 0 era incorrecta), 26.290 citas en 90 días ≈ **250–300 citas/día hábil** (bloque 13). Consecuencia de diseño: el **polling diferencial es sobradamente suficiente** (Change Tracking pasa a opcional) y la reconciliación compara la ventana completa en segundos. ⚠️ Hay reservas hasta **12 meses adelante** (agosto 2027) ⇒ la ventana de sincronización/reconciliación es **+13 meses**, no +90 días.
6. **Ventana de mantenimiento: los domingos.** Todo despliegue, activación de fase, corte a producción y game-day se programa en domingo; la reconciliación pesada nocturna evita el horario de agenda activa.
7. **Marco legal cubierto: existe contrato** de tratamiento de datos con el hospital (Ley 1581). Referenciarlo en el runbook y en la autorización formal de creación de `AGENIA_SYNC`.
8. **⭐ LOS MÉDICOS DE LA AGENDA SON CÓDIGOS VIRTUALES, Y EL MÉDICO REAL NUNCA TOCA `CITAS_MEDICAS`** (respuesta del hospital, 2026-09-18).

   Códigos virtuales confirmados: **`MDD1`, `MDD2`, `91` (enfermería HTA), `77` (médico atención gestante HTA), `76` (médico atención HTA), `077` (médico atención HTA 2)**.

   Razón operativa, en palabras del hospital: *"la agenda de turnos es muy dinámica… se programan hasta con meses de anticipación y el médico que realmente va a atender la consulta se define generalmente máximo por semana, de acuerdo a las necesidades y número de médicos disponibles"*.

   El médico que finalmente atiende se registra **en la historia clínica, no en la cita**, en dos columnas del prefijo `HICL`:

   | Columna | Contenido |
   |---|---|
   | `CD_MED_ASIG_HICL` | el médico **asignado**, tomado de la agenda (el código virtual) |
   | `CD_MED_REAL_HICL` | el médico que **realmente hizo la consulta** — es el que aparece en el histórico del paciente |

   🚨 **POR QUÉ ESTO ES CRÍTICO PARA EL ESPEJO.** El detector de cambios identifica cada cita por la clave `CD_CODI_MED_CIT|FE_HORA_CIT`: el médico es parte de la clave. Si la reasignación reescribiera el médico en `CITAS_MEDICAS`, la clave vieja desaparecería de la instantánea y el agente reportaría una **cancelación** de una cita perfectamente viva — AgenIA la cancelaría y revendería esa hora.

   No ocurre, y ahora se sabe por diseño y no solo por estadística: la reasignación vive en `HICL`. Verificado además contra los datos (2026-09-18, 90 días): el **97,4%** de las citas de `MDD2`, el **98,8%** de `MD08` y el **95,5%** de `MDD1` alcanzan estado 1 o 2 **bajo el mismo código con el que nacieron**.

   Consecuencia práctica: los códigos virtuales se homologan como médicos corrientes y el espejo funciona sin cambios.

9. **`MDD1` NO se debe exponer a canales digitales** (respuesta del hospital, 2026-09-18). A `MDD2` *"es el que siempre agendan"*. A `MDD1` *"le crean turno si no sale a remisión, al comienzo del día, y es quien atiende las citas prioritarias surgidas de urgencias"* — triage IV y V. Sus cupos son capacidad reservada para pacientes prioritarios que ya están en el hospital; venderlos por WhatsApp se la quitaría. Coincide con el dato: el **99,7%** de las citas de `MDD1` se crean el mismo día en que se prestan.

## 5. Incógnitas bloqueantes (resolver con `FASE0_DESCUBRIMIENTO_HIS.sql`)

| # | Incógnita | Por qué bloquea | Query |
|---|---|---|---|
| 1 | ✅ **Resuelto (2026-08-23):** PK compuesta = (`CD_CODI_MED_CIT`, `FE_HORA_CIT`, `NU_ESTA_CIT`) — CT ya es viable. **Bloqueante derivado:** ¿un cambio de estado es UPDATE en sitio o fila nueva por transición? | Define la interpretación de eventos HIS→AgenIA y el diseño de `MirrorMap` | Prueba manual del bloque 4 + bloque 6; faltan además los result sets 2 y 3 del bloque 1 (identity e índices únicos) |
| 2 | ✅ **Resuelto:** `FE_HORA_CIT` = `'YYYY/MM/DD HH:MM'` (16 chars, barras); data legada sucia ⇒ lector tolerante, escritor estricto | — | Bloque 5 ✔ |
| 3 | ✅ **RESUELTO por prueba manual (2026-08-23):** `0`=vigente; `1`/`2`=UPDATE en sitio (desenlace de atención); **cancelación = DELETE de `CITAS_MEDICAS` + INSERT de auditoría en `CITAS_ANULADAS`** (tabla nueva, antes desconocida) | Mapa de estados y mecanismo de cancelación — base del diseño de detección HIS→AgenIA | Bloque 17 (manual, ejecutado por el hospital) ✔ — ver §2.1bis |
| 4 | ✅ **Resuelto (hipótesis doble rol REFUTADA):** los cupos NO se materializan; disponibilidad = `TURNOS_MEDICOS` − citas ocupadas. Vivo: 1.120 turnos futuros de **27 médicos** hasta ago-2027 (dato real confirmado) | Redefine el espejo de slots: derivado, no fila a fila. Pendiente de negocio: confirmar cuáles de los 27 agendan por WhatsApp en el piloto | Bloque 15 ✔ |
| 5 | ✅ **Resuelto:** historia = documento (100%); defaults de `PACIENTES` confirmados; catálogo `TIPO_DOCUMENTO` completo | Alta de pacientes desde WhatsApp viable | Bloques 8–9 ✔ |
| 6 | ✅ **Resuelto:** regla = EPS (NIT) + régimen + PyP → convenio vigente; `R_PAC_CONV` descartada; tabla de 12 convenios homologada (§2.3) | Falta solo validar la tabla de decisión con la agendadora (Fase 2) | Bloques 16 y 19 ✔ |
| 7 | ✅ **Resuelto:** `ID_CITA_SER='1'` marca los 1.280 servicios agendables (100% de las citas de 90d) | Filtro de homologación | Bloque 12 ✔ |
| 8 | ✅ **Resuelto:** sin triggers, sin SPs de escritura, módulo web sin uso ⇒ **vía = DML directo** replicando el patrón de la app | Ninguna lógica oculta; nada oficial reutilizable | Bloques 2–3, 11 ✔ |
| 9 | ✅ **Resuelto (vivo):** 27.877 citas/90d; 1.652 elaboradas/7d ≈ 235/día; reservas hasta 12 meses ⇒ ventana **+13 meses** | Dimensiona polling y reconciliación | Bloque 13 ✔ |
| 10 | ¿`CITAS_TELEMEDICINA` entra al alcance? | Alcance de Fase 3/4 | Decisión de negocio |
| 15 | ✅ **RESUELTO por completo:** esquema de `CITAS_ANULADAS` + catálogo `MOTIVOANUL` (23 motivos) + muestra fila-a-fila | El agente lo lee para capturar el motivo de cada cancelación detectada | Bloques 22–23 ✔ |
| 17 | 🎯 **CANDIDATO FUERTE ENCONTRADO (2026-09-10): `AUDITOR.AudUser`** — ver §2.6. `AUDITOR` estaba en la lista de candidatos de abajo y quedó de segundo; era el bueno. Pendiente UNA consulta de correlación para confirmarlo. Texto anterior: la columna/tabla exacta que guarda "Asignada Por" AÚN no se encuentra — búsqueda directa en `CITAS_MEDICAS`/`CITAS_ANULADAS` dio vacío; candidatos: `AUDITORIA_COT`, `HIST_AUDIT`, `LOG_AUDITORIA_SGIO`, `C_USUARIO`/`USUARIO` | Marcar visualmente para el staff qué citas vienen de WhatsApp/AgenIA | **Bloque 24** (nuevo) |
| 18 | 🆕 ¿Reutilizar el código de motivo `WB` (CANCELADO WEB, ya usado 90 veces) para las cancelaciones que origina AgenIA, o pedir uno nuevo dedicado (ej. `WA`)? | Que el hospital pueda diferenciar en sus reportes cancelaciones del portal web propio vs. WhatsApp/AgenIA | Decisión de negocio + posible alta de código en `MOTIVOANUL` (requiere autorización de escritura de TI) |
| 16 | Reagendamiento no probado explícitamente (¿DELETE+INSERT o UPDATE de horario?) | Diseño del flujo de reagendar en el espejo | Prueba manual adicional corta (opcional, ya no bloquea el diseño base) |
| 11 | ✅ **Resuelto:** plantilla del INSERT campo a campo documentada (§2.1) | Replicar el patrón exacto del INSERT | Bloque 14 ✔ |
| 13 | ⚠️ **Fuentes contextuales del INSERT** (última milla): `NU_NUME_CONE_CIT` (tablas `CONEXION*`/`CONSECUTIVOS` halladas), `CD_CODI_ESP_CIT` (probable `R_ESP_SER` del servicio), `CD_CODI_CONS/CECO/LUAT` (tabla `CONSULTORIOS` + sedes) | Completa el INSERT sin valores inventados | **Bloque 21** (muestras y verificación cruzada) |
| 14 | ✅ **Verificado (bloque 20a):** ningún job de SQL Agent toca las tablas del flujo — solo backups de `ESEHSVP` y shrink de logs | Nada interfiere con el sync; el `.bak` diario sirve para refrescar `PRUEBAS` | Bloque 20a ✔ |
| 12 | ✅ **Resuelto: el catálogo VIVO es `ESEHSVP`** (última elaboración 2026-08-22, 1.652 citas/7d); `ESEHSVP2024/2025` = archivos de corte anual; `PRUEBAS` = copia del 15-ago | No hay rollover anual; el agente apunta siempre a `ESEHSVP`; alerta de frescura permanente | Bloque 18 ✔ |

**Prueba de fuego final de Fase 0** (tras resolver 1–8): insertar/actualizar una cita en `PRUEBAS` vía SQL con el patrón completo y **verificar en la aplicación del HIS** que se ve, se puede atender y factura como una cita normal. Un funcionario del hospital valida.


---

## §2.6 · «ASIGNADA POR»: `AUDITOR` ERA EL CANDIDATO BUENO (2026-09-10)

El pendiente **#17** —trazabilidad de origen, pedida explícitamente por el
hospital el 2026-08-23— llevaba tres semanas abierto. En la lista de candidatos
de §145 `AUDITOR` aparecía, pero se dejó de segundo: los «más prometedores»
eran `AUDITORIA_COT`, `HIST_AUDIT`, `LOG_AUDITORIA_SGIO` y `C_USUARIO`.
**Era `AUDITOR`.**

### Su estructura es exactamente lo que se buscaba

```
AudFech            datetime      cuándo
AudUser            varchar(60)   QUIÉN            ← "Asignada Por"
AudTabla           varchar(100)  en qué tabla
AudTrans           varchar(1)    1=INSERT 2=UPDATE 3=DELETE
AudDesc            text          qué
NU_NUME_CONE_AUDI  int           consecutivo de conexión
AudVerExe          varchar(50)   versión del ejecutable ('20.4.0' en todo)
AudFecExe          datetime      fecha del ejecutable
```

977.622 filas, y **la tabla más escrita de la base**: 90.120 escrituras en 34 h.
En los últimos 3 meses registra ≈24.395 INSERT y 12.516 UPDATE de
`CITAS_MEDICAS`, con nombre de usuario: `ANAMGARCIA`, `AMUÑOZ`, `RMEJIA`,
`AGRISALES`, `JROJAS`… — **los usuarios de agenda del hospital, uno por uno.**

### ⚠️ Lo que NO está probado

El comprobante impreso de la prueba manual decía `Asignada Por: ADMINISTRADOR`,
y `AUDITOR` tiene 8 INSERT de `CITAS_MEDICAS` de `ADMINISTRADOR`… pero **del
2026-08-02 12:20-12:50, no del 23-ago** en que se hizo la prueba. Las fechas no
casan, así que la correlación es **hipótesis fuerte, no hecho**.

### La consulta que lo confirma (y da de paso el formato de `AudDesc`)

```sql
SELECT TOP 30 c.NU_NUME_CONE_CIT, c.FE_ELAB_CIT, c.NU_HIST_PAC_CIT,
       c.CD_CODI_MED_CIT, a.AudUser, a.AudFech, a.AudTrans, a.AudDesc
FROM dbo.CITAS_MEDICAS c
OUTER APPLY (
    SELECT TOP 1 x.AudUser, x.AudFech, x.AudTrans, x.AudDesc
    FROM dbo.AUDITOR x
    WHERE x.AudTabla = 'CITAS_MEDICAS' AND x.AudTrans = '1'
      AND x.AudFech BETWEEN DATEADD(minute,-1,c.FE_ELAB_CIT)
                        AND DATEADD(minute, 1,c.FE_ELAB_CIT)
    ORDER BY ABS(DATEDIFF(second, x.AudFech, c.FE_ELAB_CIT))
) a
WHERE c.FE_ELAB_CIT >= DATEADD(day, -2, GETDATE())
ORDER BY c.FE_ELAB_CIT DESC;
```

Si cada cita reciente tiene exactamente un registro de `AUDITOR` en el mismo
minuto, queda confirmado y tenemos el «quién» de cada cita.

### 🎯 Y esto ES la solución al requisito, no sólo su diagnóstico

`PA_Ins_AUDITOR` es un **INSERT puro**: ocho parámetros, todos con default
`NULL`, `SET NOCOUNT ON`, cero validación (SP de 2011, 1.035 caracteres).

⇒ Si el driver lo llama con **`AudUser = 'AGENIA'`**, el comprobante impreso del
hospital diría **«Asignada Por: AGENIA»** — que es literalmente lo que el
hospital pidió el 2026-08-23: marcar las citas de WhatsApp para que el staff las
distinga. **Sin tocar el HIS, sin columna nueva, usando su propio mecanismo.**

Permiso a pedir: **`GRANT EXECUTE ON dbo.PA_Ins_AUDITOR TO agenia_sync`** —
NO `INSERT ON dbo.AUDITOR`. Por cadena de propiedad (mismo esquema, mismo
propietario) el `EXECUTE` basta, y es un permiso mucho más estrecho: sólo puede
insertar auditoría, no escribir la tabla a voluntad.

Y se empareja con el otro extremo de la trazabilidad que ya está resuelto: el
código `WB` (CANCELADO WEB) de `MOTIVOANUL` para las cancelaciones (§224).

## §2.7 · `CITAS_ANULADAS` NO se audita en `AUDITOR` — y no hace falta

Medido el 2026-09-10: `CITAS_ANULADAS` tiene **92.886 filas** (8,55% de las
1.086.474 de `CITAS_MEDICAS`), y **cero registros en `AUDITOR`** en 3 meses.
Tampoco hay **ni un solo `AudTrans = 3`** para `CITAS_MEDICAS`.

⇒ **La auditoría del HIS no registra las cancelaciones en absoluto**: ni el
DELETE de `CITAS_MEDICAS` ni el INSERT en `CITAS_ANULADAS`. Y no es un defecto:
`CITAS_ANULADAS` **es** el log de cancelaciones, exactamente como dice §2.1bis
(«INSERT de auditoría en `CITAS_ANULADAS`»).

⇒ **Consecuencia para el driver:** al auditar en `AUDITOR`, registrar sólo lo
que la app nativa registra —INSERT y UPDATE de `CITAS_MEDICAS` y `PACIENTES`—
para que las cifras del bot sean comparables con las de `ANAMGARCIA`. Las
cancelaciones del agente quedan en `CITAS_ANULADAS` igual que las del hospital,
con `CD_CODI_MOTI_CIAN` y `TX_OBSE_CIAN`.

⚠️ **Nota de método, para no repetirlo:** la pregunta «¿cómo se anulan las citas
de verdad?» se planteó el 2026-09-10 como si estuviera abierta. **Ya estaba
contestada aquí desde el 2026-08-23**, con una prueba que ejecutó el hospital. Y
la consulta de verificación falló por adivinar el sufijo `_CANU` cuando §126 de
este documento dice que es **`_CIAN`**. Antes de adivinar un nombre de columna
del HIS: buscarlo en este archivo.


---

## §2.8 · LA PLANTILLA LITERAL DEL `INSERT` DEL HIS (2026-09-10) ⭐

`AUDITOR.AudDesc` no guarda una descripción: **guarda el `INSERT` completo con
sus valores**, separados por `*` y con los literales entre `^`. Es la plantilla
exacta de la aplicación nativa, capturada en vivo:

```
Insert Into CITAS_MEDICAS (
  CD_CODI_MED_CIT * FE_HORA_CIT * CD_CODI_SER_CIT * NU_HIST_PAC_CIT * NU_DURA_CIT *
  FE_ELAB_CIT * FE_FECH_CIT * NU_DIA_CIT * NU_NUME_MOVI_CIT * NU_PRIM_CIT *
  NU_ESTA_CIT * NU_NUME_CONE_CIT * CD_CODI_ESP_CIT * NU_CONE_CALL_CIT *
  CD_CODI_CONS_CIT * DE_DESC_CIT * NU_NUME_CONV_CIT * CD_CODI_CECO_CIT *
  NU_TIPO_CIT * CD_CODI_LUAT_CIT * FE_SOLI_CIT
) values(
  ^ES04^ * ^2026/09/12 09:20^ * ^890342SUR^ * ^4570199^ * 20 * ^10/09/2026 14:39^ *
  ^12/09/2026^ * ^0^ * 0 * 0 * 0 * 1290062 * ^200^ * 0 * ^1^ * ^^ * ^535^ * ^001^ *
  0 * ^01^ * ^12/09/2026 09:20^
)
```

### ✅ Lo que confirma del driver

- **`FE_HORA_CIT` coincide exacto.** El hospital escribe `2026/09/12 09:20` y
  `formatFeHoraCit()` produce `YYYY/MM/DD HH:mm`. El trabajo previo acertó.
- **`DE_DESC_CIT` va VACÍO (`^^`) en las 30 citas de la muestra.** ⇒ la marca de
  origen anti-eco del driver en esa columna es **segura**: el hospital nunca
  escribe ahí, así que cualquier valor no vacío es de AgenIA. **Y es el
  marcador visible que el hospital pidió el 2026-08-23 (pendiente #17): ya
  está implementado.**
- **`NU_ESTA_CIT = 0`** en todas las recién creadas. Coherente con §2.1bis.
- **Los convenios de la muestra son exactamente los de `mapping.json`:** `535`
  (Sura SUB EVENTO), `467` (Sura SUB), `473` (Sura CONTRIB), `475` (ST SUB),
  `538` (ST SUB EVENTO), `283` (Nueva EPS SUB). **Validación en vivo del mapa
  de convenios contra la operación real.**

### 🔴 Divergencia 1 — `FE_SOLI_CIT`: el driver escribe la fecha equivocada

El hospital escribe en `FE_SOLI_CIT` **la fecha y hora SOLICITADA de la cita**,
no la de creación:

| `FE_HORA_CIT` (asignada) | `FE_SOLI_CIT` (solicitada) |
|---|---|
| `2026/09/12 09:20` | `12/09/2026 09:20` |
| `2027/03/10 09:00` | `10/03/2027 09:00` |
| `2026/12/16 14:00` | `16/12/2026 14:00` |
| `2026/09/11 12:30` | `11/09/2026 **13:20**` ← misma fecha, hora distinta |

Coinciden en 29 de 30 y difieren en una: **`FE_SOLI_CIT` es la hora que pidió el
paciente y `FE_HORA_CIT` la que se le asignó.** En la mayoría se le da lo que
pidió; en ese caso pidió 13:20 y le dieron 12:30.

**El driver escribe `GETDATE()` ahí** (`index.ts` ~línea 939), es decir la fecha
de creación. ⇒ Nuestras citas quedarían con `FE_SOLI_CIT` = hoy donde el
hospital pone la fecha de la cita. Rompe silenciosamente cualquier reporte que
use esa columna — y el hospital tiene tres de oportunidad de citas
(`Res 1552`, `Res 256`, `Oportunidad Citas`).

**Corrección:** `FE_SOLI_CIT` debe llevar la hora solicitada por el paciente
(que en el flujo del bot es la que escogió), no `GETDATE()`. Si no se distingue
solicitada de asignada, usar el mismo valor que `FE_HORA_CIT` — que es lo que
hace el hospital en 29 de 30 casos.

### ⚠️ Divergencia 2 — `NU_NUME_CONE_CIT`: el driver no la escribe

El hospital la llena con el **consecutivo de conexión de la sesión** (no es
único por cita: `1290136` aparece en 12 citas seguidas de `ANAMGARCIA`,
`1290018` en 5 de `AMUÑOZ`). Es el identificador de la tanda de trabajo.

El `INSERT` del driver **omite la columna** (20 columnas contra las 21 del
hospital), así que queda en su default. Funciona, pero nuestras citas quedan
indistinguibles entre sí para cualquier reporte que agrupe por conexión.

**A decidir:** dejarlo así (el default) o escribir un valor propio reconocible.
`DE_DESC_CIT` ya cumple mejor la función de marcador, así que es de baja
prioridad — pero conviene verificar que la columna sea nullable o tenga default,
y no dependa de que hoy funcione por casualidad.

### ⚠️ Formato de `FE_FECH_CIT` — verificar el tipo antes de decidir

El hospital escribe `12/09/2026` (DD/MM/YYYY); el driver usa `fechaCitaLocal()`,
que produce `2026-09-12` (ISO con guiones). **Si la columna es `datetime`, ambos
parsean igual y no hay problema** (ISO es inequívoco). Si fuera `varchar`,
quedarían textos distintos. El uso que hace el propio HIS
(`WHERE FE_FECH_CIT >= DATEADD(day,-90,...)`) apunta a columna de fecha, pero
conviene confirmarlo con `sys.columns` antes de darlo por bueno.

### Otros datos de la plantilla, para referencia

- **Formatos de fecha mezclados dentro del MISMO `INSERT`:** `FE_HORA_CIT` en
  `YYYY/MM/DD HH:mm`, y `FE_ELAB_CIT`/`FE_FECH_CIT`/`FE_SOLI_CIT` en
  `DD/MM/YYYY`. No es un error de lectura: la app lo hace así.
- `NU_DIA_CIT` va como **string** (`^0^`); el driver manda el número `0`.
  Conversión implícita, sin consecuencia práctica.
- Códigos de médico heterogéneos en la misma muestra: `ES04`, `MDD2`, `MD09`,
  `OD02`, `OD05`, `ES01`, `RU70`, `077`, `76`, `91-2` — con y sin ceros a la
  izquierda, y con guion. Relevante para `doctorExternalKey`.
- Servicios vistos: `890342SUR`, `S39141`, `S39141-1`, `S39141-2`, `S36203-1`,
  `SCITOD`, `890266ESP`, **`I890305PL`** (este último con prefijo `I`, conviene
  verificar que esté en `especialidadPorServicio`).
- Especialidades: `000`, `060`, `200`, `387`, `461`. Centros de costo: `001`,
  `004`, `007`. Duraciones: 15, 20, 30, 40. `CD_CODI_LUAT_CIT` = `01` en todas.

### ⚠️ Nota de método: mi consulta de correlación tenía un defecto

El `OUTER APPLY` emparejaba por **proximidad temporal**, y en el pico de la
tarde se crean ~1 cita por minuto (30 citas entre las 14:11 y las 14:39). Con
varias citas en el mismo minuto, **todas se emparejan con el mismo registro de
`AUDITOR`**: en la fila 1 la cita es del documento `24388882` y el `AudDesc`
habla de `4570199`.

⇒ Queda probado que **cada cita tiene un registro de auditoría en su mismo
minuto, con usuario** —y eso cierra el pendiente #17—, pero el emparejamiento
fila-a-fila que muestra ese volcado **es engañoso**.

**La buena noticia:** como `AudDesc` trae los valores, la correlación exacta no
necesita el tiempo: se empareja por `NU_HIST_PAC_CIT` + `FE_HORA_CIT` extraídos
del texto. Es más robusto que lo que intenté.

---

## §2.9 · `HISTORIACLINICA` — resumen de la atención al paciente (2026-10-28)

Para [`docs/PLAN_RESUMEN_ATENCION.md`](../../PLAN_RESUMEN_ATENCION.md). Script: `sql/HISTORIA_CLINICA_DESCUBRIMIENTO_SOLO_LECTURA.sql` (ronda 1) y `sql/HISTORIA_CLINICA_ESTADISTICA_SOLO_LECTURA.sql`.

### Ronda 1, corrida 1 — bloque HC-0 en `ESEHSVP` ✅

| Dato | Columna |
|---|---|
| Fecha de la historia | `FE_FECH_HICL` |
| Paciente (= documento, como en todo el HIS) | `NU_HIST_PAC_HICL` |
| Médico que atendió | `CD_MED_REAL_HICL` |
| Médico de la agenda (código virtual) | `CD_MED_ASIG_HICL` |
| Llave primaria, índice agrupado **e identidad** | `NU_NUME_HICL` (una sola columna) |
| Especialidad | ❌ no existe en la tabla |
| Servicio | ❌ no existe en la tabla |

**Qué implica:**

- **Una atención tiene un número propio, único y creciente: `NU_NUME_HICL`.** Es la llave natural del resumen (`AttentionSummary.hisKey`) y el **cursor del agente**: «las historias con número mayor que el último leído», una búsqueda por el índice agrupado, sin recorrer la tabla. Falta confirmar en HC-5 qué marca dice que está cerrada (el número nace al abrirla).
- **Las tablas hijas deberían llamarse `NU_NUME_HICL_xxxx`** (nomenclatura del HIS: columna referida + sufijo propio). HC-3 y E-4 las buscan así.
- **La especialidad y el servicio salen de la cita** del mismo paciente el mismo día (`CITAS_MEDICAS.CD_CODI_ESP_CIT`/`CD_CODI_SER_CIT`), y el tipo de profesional del cargo del médico que atendió (`MEDICOS.DE_CARG_MED`). Una historia sin cita ese día probablemente no es consulta externa (urgencias, hospitalización, enfermería): HC-6 (d) y (e) lo miden.
- **Los scripts ya no adivinan:** HC-0 verifica que las cinco columnas existan (si el proveedor las cambia, se detiene) y calcula desde qué `NU_NUME_HICL` leer para cubrir 90 días, caminando hacia atrás por tramos de 20.000. Probado contra un SQL Server 2022 en compatibilidad 140 con un HIS falso: con tramos de 1.000 encontró exactamente las historias de la ventana; el script de estadística da cifras idénticas con frontera y con recorrido completo.

### Ronda 1, corrida 2 — HC-0 a HC-4 en `ESEHSVP` (2026-10-28) ✅

(Los resultados de HC-5 a HC-8 no llegaron: el mensaje se cortó por largo.)

**Volumen (HC-0).** 2.270.507 historias desde el 2009-04-30 (números hasta 2.478.679: hay huecos); la última, 2026-10-28 14:33. **47.927 en 90 días ≈ 16.000 al mes ≈ 530 por día**, el doble de las citas (~250-300 por día hábil): la tabla mezcla consulta externa con urgencias, hospitalización y otras. La frontera de 90 días se halló leyendo 4 tramos (80.000 números).

**`HISTORIACLINICA` es solo la cabecera de la atención (HC-2).** 16 columnas, sin texto: 230 MB de datos para 2,27 millones de filas (~100 bytes por historia) y **3,8 GB de índices** (38 índices, muchos repetidos). Sin disparadores, sin Change Tracking ni CDC.

| Columna | Qué es (✅ visto · ❓ hipótesis) |
|---|---|
| `NU_NUME_HICL` | ✅ número de la historia: identidad, llave primaria, índice agrupado |
| `FE_FECH_HICL` | ✅ fecha (NOT NULL; por defecto `0` = 1900-01-01) — indexada |
| `NU_HIST_PAC_HICL` | ✅ paciente (FK declarada a `PACIENTES.NU_HIST_PAC`) |
| `CD_MED_REAL_HICL` / `CD_MED_ASIG_HICL` | ✅ médico que atendió / de la agenda |
| `TX_TIPO_HICL` varchar(3) NOT NULL | ❓ **tipo de historia** (consulta, evolución, urgencias…): decide qué se envía (D1). R2-2 lo resuelve |
| `NU_ESTA_HICL` tinyint NOT NULL | ❓ **estado** (¿abierta/cerrada?): decide cuándo se envía (§3.1). R2-2 y R2-3 |
| `TX_CODSER_HICL` varchar(12) | ✅ **el servicio sí está**, con otro nombre (HC-0 buscaba `CD_CODI_SER%`); indexado con la fecha |
| `TX_ASISTE_HICL` varchar(2) | ❓ ¿«asistió» o «asistencial»? |
| `NU_AUTO_DAPL_HICL` | ✅ FK declarada a `DATOS_PLANTILLA`: **el texto que escribe el médico** |
| `NU_NUME_LABO_HICL` int NOT NULL | ❓ la «atención» o admisión (`LABORATORIO`, 4,6 M filas); de ella cuelgan los diagnósticos (`R_LABO_DIAG`) |
| `NU_NUME_PADR_HICL` | ❓ historia padre (las evoluciones de una hospitalización) |
| `NU_NUME_REG_HICL` | ❓ registro de ingreso (`REGISTRO`, 71.040 filas) |
| `NU_NUME_CONE_HICL` | ✅ FK a `CONEXIONES` (sesión de quien la escribió) |
| `NU_CLAVEHIST_HICL`, `NU_CLAVEEVOL_HICL` | ❓ claves internas |

**Dónde está el contenido (HC-1, HC-3, HC-4c).** Las tablas hijas tienen **llaves foráneas declaradas** (no solo nomenclatura):

| Qué | Tabla | Enlace | Tamaño |
|---|---|---|---|
| Texto del médico (motivo, enfermedad actual, plan…) | `DATOS_PLANTILLA` → `DATOS_PLANTILLA_TEXT`, `DATOS_PLANTILLA_MEMO` | `NU_AUTO_DAPL_HICL` | 2,27 M / **45,8 M** / 21,8 M filas. Modelo de plantillas: `PLANTILLA_HIST` (430), `CONCEPTO_HIST` (3.893), `GRUPO_HIST`, `R_PLAN_CONC` |
| Órdenes | `HIST_ORDEN` | `NU_NUME_HICL_HORD` (FK) | 1,6 M; `NU_TIPO_HORD`, `TX_TIAP_HORD`, `ME_OBSERV_HORD`, `FE_FECH_HORD`, `TX_VIGE_HORD`, `FE_POSFECHA` |
| Exámenes y procedimientos ordenados | `HIST_PROC` | `NU_AUTO_HORD_HPRO` → `HIST_ORDEN` (y `NU_NUME_HICL_HPRO`, que admite nulo) | 1,3 M; `CD_CODI_SER_HPRO` (→ `SERVICIOS`), `NU_CANT_HPRO`, `DE_INDI_HPRO` |
| **Medicamentos** | `HIST_MEDI` (+ `_FREC`, `_JUST`) | ❓ no tiene `NU_NUME_HICL_xxx`; probablemente por `HIST_ORDEN` como `HIST_PROC` | 2,7 M filas, 2 GB. Catálogos: `ARTICULO`, `ARTICULO_IUM`, `MEDICAMENTOS_DCI`, `PRINCIPIOSMED_DCI`, `IN_R_CUM_ARTI` |
| Indicaciones / recomendaciones | `HIST_INDI` | `NU_NUME_HICL_HIND` (FK) | 450 k; `DE_DESC_HIND` (text) |
| Incapacidad | `HIST_INCA` | `NU_NUME_HICL_HINC` (FK) | 22 k; días, desde, tipo, origen |
| Remisión | `HIST_REMI` | `NU_NUME_HICL_HREM` (FK) | 189 k, 984 MB; servicio, prioridad, motivo, CUPS |
| ❓ Interconsulta u orden a especialidad | `HIST_ORTIAT` | `NU_NUME_HICL_HOTA` (FK) | 110 k; `CD_CODI_ESP_HOTA` |
| Datos RIPS de la consulta (finalidad, causa externa, tipo de diagnóstico) | `HIST_TEMLABO` | `NU_NUME_HICL_HTLA` (FK) | 1,6 M |
| Diagnósticos | `R_LABO_DIAG` + `DIAGNOSTICO` (CIE-10) + `TIPODIAGNOSTICO` | ❓ por `NU_NUME_LABO` | 6,3 M |
| Otros | `HIST_CERT` (certificados), `HIST_IMPRESION(_DETA)` (impresiones), `HIST_AUDIT` (notas de auditoría), `HIST_OBSTETRIC`, `RIE_*` (escalas de riesgo, vacías), `TRIAGEHISTORI` | | |

Vacías o sin uso: `EVOLUCION`, `DIAGNOSTICOS`, `OTROS_DX`, todas las `*_T`, todas las `CX_*` (cirugía), `HIST_CONTRA_REF`, `CONF_INTERO_FHIR`, `TM_INTEROPERABILIDADHC`.

**El HIS ya genera el Resumen Digital de Atención (HC-4a).** `SP_INTEROPERABILIDAD_IHC_V2(@ID_PACIENTE, @ID_ATENCION, @OPERACION, @ID_IPS, @ID_MEDICO, @ID_TIPO_RDA, @LISTAID, @TIPO_AT)` se ejecutó **249 veces entre las 12:36 y las 14:25** del 28-oct: está en uso. Lee diagnósticos, medicamentos (con DCI y CUM), procedimientos, incapacidad, antecedentes, alergias y resultados de laboratorio, pero **no** el texto de la plantilla. El de 2023 (`SP_INTEROPERABILIDAD`, sin uso) **sí** lee `DATOS_PLANTILLA_TEXT/_MEMO`: es la guía para el texto. `SP_INTEROPERABILIDAD_HC_FHIR` nunca se ejecutó. Hay una tabla `INTER_RES1888` (1 fila) que, por el nombre, configura la interoperabilidad de una resolución 1888 (por confirmar).

**Cómo se escribe.** La aplicación crea la historia con `PA_Ins_HISTORIACLINICA` (107 ejecuciones en 2 horas; recibe estado, tipo, servicio y «asiste»). No apareció un procedimiento que actualice el estado: R2-3 busca todo código que toque `NU_ESTA_HICL`.

**Implicaciones para el plan.**
- La llave del resumen y el cursor del agente siguen siendo `NU_NUME_HICL`; el resumen sale de unir ~8 tablas por llaves con FK e índice probable.
- El peso de una atención no está en `HISTORIACLINICA` (0,1 KB) sino en las tablas de contenido: E-3 de la estadística engaña sola; E-5/E-6 pesan la atención completa.
- La lista de permisos para `agenia_sync` deja de ser una tabla: son ~15 tablas y sus catálogos (plan §4.1).

### Ronda 2 — `sql/HISTORIA_CLINICA_RONDA2_SOLO_LECTURA.sql` en `ESEHSVP` (2026-10-28) ✅

(Llegó hasta R2-3; el resto del código y R2-4 se cortaron.) 16.342 historias en 30 días.

**Tipos de historia (`TX_TIPO_HICL`), 30 días:**

| Tipo | Historias | Qué es (por servicio y cargo) | ¿Resumen? |
|---|---|---|---|
| `CON` | 6.585 (40 %) | **Consulta.** Medicina general (`S39141` 1.821, control de hipertensos `S39141-1` 1.116), urgencias (`S39145` 1.099, casi todas con registro de ingreso), internista, nutrición, pediatría, psicología, psiquiatría, ginecología, planificación… | **Sí: la ambulatoria (sin registro), ~5.500/mes** |
| `NEN` | 4.908 (30 %) | Nota de enfermería (auxiliares), sin servicio | No |
| `EVC` | 2.585 (16 %) | Evolución o nota con historia padre: intrahospitalaria, nota médica, **lectura de exámenes** (`890201-LE`), psicoterapia, odontología | Por decidir (la lectura de exámenes sí formula) |
| `PRC` | 2.110 (13 %) | Procedimiento: terapia física, odontología, educación | No |
| `CPN`/`HPN` | 109 | Control prenatal / primera consulta de la gestante | Por decidir |
| `EVP`, `ITP` | 45 | Evolución de procedimiento, otros | No |

**Qué trae una consulta (`CON`, 30 días):** órdenes 67 %, indicaciones 39 %, remisión 19 %, interconsulta (`HIST_ORTIAT`) 17 %, incapacidad 1,8 %, datos RIPS y plantilla 100 %, diagnóstico en el 99,9 % de las atenciones (1,87 por atención).

**Tipos de orden (`HIST_ORDEN.NU_TIPO_HORD`):** **5 = medicamentos** (únicos que cuelgan en `HIST_MEDI`; en consulta, 23.298 renglones en 3.712 historias), con `TX_TIAP_HORD` = **`AI`** (2.999 historias) o **`AE`** (1.847) — ❓ por confirmar en R3-3: ¿aplicado en el servicio vs. para la casa? —; **1 a 4 = `HIST_PROC`** (exámenes y procedimientos): el 2 es el más común (13.450 renglones, ~4,7 por orden: perfil de laboratorio), el 4 es de un renglón (608), el 1 y el 3 son raros. R3-4 dice qué es cada uno.

**Medicamentos (`HIST_MEDI`), columnas para el resumen:** `NO_NOMB_ARTI_HMED` (nombre), `DE_CTRA_HMED` (concentración), `TX_FOFA_HMED` (forma), `DE_UNME_HMED`, `NU_CANT_HMED` (cantidad), `NU_CTDSIS_HMED`+`TX_UMDSIS_HMED` (dosis), `NU_CTFREC_HMED`+`TX_CDFREC_HMED` (frecuencia), `TX_VIAD_HMED` (vía), `TX_DURA_HMED` (duración), `DE_DOSIS_HMED` (texto) y `TX_INDDOS_HMED` (indicación), `NU_ESTA_HMED`, `NU_NUME_FORM_HMED` (fórmula de farmacia). Catálogo: `ARTICULO` (`NU_MEDCTRL_ARTI` = de control, `NU_CODCUM_ARTI`).

**Exámenes (`HIST_PROC`):** `CD_CODI_SER_HPRO` (→ `SERVICIOS.NO_NOMB_SER`), `NU_CANT_HPRO`, `DE_INDI_HPRO`, `NU_ESTA_HPRO`.

**Diagnósticos (`R_LABO_DIAG`):** por la atención (`NU_NUME_LABO_RLAD` = `NU_NUME_LABO_HICL`): `CD_CODI_DIAG_RLAD` (→ `DIAGNOSTICO.DE_DESC_DIAG`), `ID_TIPO_DIAG_RLAD` (→ `TIPODIAGNOSTICO`: impresión / confirmado), `ID_TIPO_RLAD` (❓ principal/relacionado). Los más frecuentes: I10X hipertensión (1.517), E785, Z012, K029, K050, E119 diabetes, E039…

**Diagnóstico sensible (lista propuesta D7), consultas de 30 días:** salud mental 311 (5,7 %), ITS 7, violencia o abuso 7, VIH 3 → **~6 % de las consultas no se enviarían**; además 121 evoluciones de salud mental.

**El texto del médico — modelo de plantillas (EAV):** `HISTORIACLINICA.NU_AUTO_DAPL_HICL` → `DATOS_PLANTILLA` (`NU_NUME_RPET_DAPL`) → `R_PLAN_ESP_TIAT` (plantilla `NU_NUME_PLHI_RPET`, **especialidad** `CD_CODI_ESP_RPET`, tipo de atención) → `R_PLAN_CONC` (campo: concepto `NU_NUME_COHI_RPC`, grupo `NU_NUME_GRHI_RPC`, índice `NU_INDI_RPC`) ↔ valores en `DATOS_PLANTILLA_TEXT` (≤255, 45,8 M), `_MEMO` (texto largo, 21,8 M, 5,4 GB), `_NUME` (53,8 M), `_DATE`, `_IMG`, `_GRAF`, por `NU_AUTO_DAPL_xxxx` + `NU_INDI_xxxx` → nombres en `CONCEPTO_HIST.CD_CODI_COHI` y `GRUPO_HIST.CD_CODI_GRHI`. ❓ Que el valor casa por `NU_INDI_RPC` es hipótesis: R3-5 (b) la valida.

**Otras tablas:** `LABORATORIO` es la **prestación** (una por atención, con especialidad `CD_CODI_ESP_LABO`, servicio, médico, finalidad, causa externa, valores): no es el laboratorio clínico. `REGISTRO` es el **ingreso** (urgencias u hospitalización: fechas de ingreso y salida, cama, acompañante). `CONEXIONES` dice quién escribió (usuario y equipo).

**Índices:** todos los enlaces que leería el agente están indexados (`HIST_ORDEN` por historia, `HIST_MEDI` y `HIST_PROC` por orden, `HIST_INDI` por historia, `DATOS_PLANTILLA_*` agrupados por plantilla, `R_LABO_DIAG` agrupado por atención): cada salto es una búsqueda por índice.

**Cómo se crea:** `PA_Ins_HISTORIACLINICA` inserta con `FE_FECH_HICL = GETDATE()` (la hora de guardado, no la de la atención) y recibe `NU_ESTA_HICL` de la aplicación. El SP de 2023 clasifica la atención como 1 = consulta externa, 2 = con registro (`NU_NUME_REG_HICL <> 0`), 3 = urgencias con triage.

**❓ `NU_ESTA_HICL`:** en consulta, 64 % en 0 y 36 % en 1, y las dos aparecen en todo el periodo (el 0 no es «aún abierta»). R3-1 lo resuelve.

**🔴 `INTER_RES1888`** es la conexión con la plataforma del Ministerio para el RDA: endpoint, cliente, **secreto y token en texto plano** (`TX_CLIESC_1888`, `TX_TOKEN_1888`). AgenIA **nunca** debe tener permiso sobre ella. Vale avisarle al hospital que esas credenciales están legibles para cualquiera con lectura sobre la tabla.

### Ronda 3 — `sql/HISTORIA_CLINICA_RONDA3_SOLO_LECTURA.sql` en `ESEHSVP` (2026-10-28) ✅

(Llegó todo menos R3-9 y el final de R3-8. R3-3 (e) estaba mal planteada —ver abajo— y llenó el mensaje; ya está corregida.)

**Volumen.** 16.298 consultas «sin registro de ingreso» en 90 días, **5.494 en 30**. Pero ⚠️ **la consulta de urgencias (`S39145`, 1.099 al mes) también va sin registro**: «sin registro» no basta para quedarse con la consulta externa; hay que filtrar por servicio (o por la plantilla 838, «CONSULTA ATENCION DE URGENCIAS»). Sin urgencias: **~4.400 consultas al mes**. Piloto `S39141` + `S39141-1`: **2.937**.

**`NU_ESTA_HICL` no es «abierta/cerrada».**
- No cambia con la antigüedad: ~40 % en 1 todas las semanas.
- Depende del médico: el internista, 95 % en 1; un médico general, 0,4 %; odontología, nutrición y psicología, 0 %.
- En la auditoría del HIS, la historia solo tiene inserciones (operación `1`, versión `20.4.0`); ningún código de la base la actualiza.
- La aplicación lo fija al guardar, y coincide casi uno a uno con «la consulta tiene exámenes o procedimientos ordenados» (S39141-1: 908 con exámenes, 901 en estado 1; pediatría: 43 y 43; internista: 147 y 143). R4-1 lo confirma.
- ⇒ **No hay marca de cierre.** El HIS guarda la historia una sola vez, al terminar.

**Cuándo se escribe (R3-2).**
- La historia se guarda una mediana de **13 minutos después de la hora de la cita** (p10 −33, p90 61): al final de la consulta.
- Las órdenes se escriben después: mediana 2 min, p90 6, p99 25 y **máximo 116 min**; ninguna después de 2 horas.
- La auditoría registra inserciones en `HISTORIACLINICA`, `HIST_ORDEN`, `HIST_INDI`, `HIST_REMI`, `HIST_ORTIAT` y `HIST_INCA`; `HIST_MEDI`, `HIST_PROC` y las plantillas no se auditan.
- ⇒ **Enviar 2 horas después de `FE_FECH_HICL`** cubre todo lo observado.
- Pico de 7 a 17 h; lo de la noche es urgencias.

**Medicamentos: `AI` y `AE` son los dos fórmula para la casa** (oral, 90 días, cantidad para el periodo), no «aplicado en el servicio» como supuse.
- `AI`: los crónicos de la farmacia del hospital (losartán, hidroclorotiazida, amlodipino, atorvastatina, levotiroxina, enalapril, metformina…).
- `AE`: lo que la farmacia del hospital no tiene (rosuvastatina, linagliptina, pregabalina, quetiapina, tamsulosina, tirillas y lancetas).
- ❓ Hipótesis: `AI` = dispensación **interna**, `AE` = **externa** (gestor de la EPS). Hay que confirmarlo con el hospital: decide qué le dice el resumen al paciente sobre dónde reclamar.
- `NU_ESTA_HMED`: 1 = formulado, **2 = dispensado** (cuadra exacto con los que tienen número de fórmula de farmacia: 2.071 `AI`, 136 `AE`).
- En consulta, 13.234 renglones `AI` y 7.436 `AE` en 30 días. Casi todos traen duración, dosis en texto y frecuencia; el 89 % trae indicación.
- Códigos que hay que traducir: unidad de dosis (`168`), frecuencia (`NU_CTFREC_HMED` 12/24 con `TX_CDFREC_HMED` = `2`, probablemente horas), duración en días (`90`). R4-2 busca sus catálogos.

**Fórmulas posfechadas.**
- El 56 % de los renglones `AI` y el 39 % de los `AE` tienen `FE_POSFECHA`: el tratamiento de 90 días se entrega por meses.
- `NU_ORDEN_FECHAPOS` es el **número de la orden que encabeza la serie** (de 2 a 6 órdenes), no un número de meses. R3-3 (e) lo listaba fila por fila: de ahí el mensaje cortado.
- ⇒ El resumen debe mostrar cada medicamento **una vez**, con las fechas desde las que se reclama cada entrega. Para el paciente es lo más útil del resumen. R4-4 mide la estructura.

**Órdenes de servicio (`HIST_PROC` por `NU_TIPO_HORD`).**
- **1** = consulta de control o con especialista (ginecología, medicina general, nutrición, dermatología).
- **2** = **laboratorio** (11.285 renglones: hemoglobina glicosilada, glucosa, perfil lipídico, creatinina, hemograma, parcial de orina, microalbuminuria, TSH).
- **3** = cirugía (raro).
- **4** = otros procedimientos y ayudas diagnósticas (monitoreo ambulatorio de presión arterial, terapia física, espirometría, implante, potenciales evocados, electromiografía, curaciones, biopsia).
- Las imágenes no aparecen entre los más ordenados: se verán en las remisiones.

**El texto del médico (R3-5).** El camino de plantillas quedó **confirmado**: 129.103 de 129.103 valores casan por `NU_INDI_RPC`. Plantillas de la consulta ambulatoria en 7 días:
- 870 «CONSULTA EXTERNA», medicina general: 447.
- 844 «CONTROL CRÓNICOS»: 292.
- 838 «CONSULTA ATENCION DE URGENCIAS»: 283.
- 858 medicina interna: 66.
- Odontología, nutrición, ginecología, planificación, primera infancia, psicología.

Campos útiles para el paciente:
- **870:** motivo («MC:», ~23 bytes), «Dx. Principal» (texto), «CONDUCTA → Anotaciones» (el plan, ~615 bytes, hasta 1.912), signos vitales (TA, FC, FR, peso, talla, IMC, temperatura). «Recomendaciones y Signos de alarma», «Medicamentos», «Laboratorio» y «Remisiones» son casillas numéricas, no texto (R4-5 (b) dice qué guardan).
- **844:** «Conducta» (~174 bytes), «**Metas de educación para el próximo control**» (~361), «**Próximo control**», riesgo cardiovascular, casillas de educación (dieta hiposódica, hipograsa, hipoglúcida, ejercicio, bajar de peso) y paraclínicos solicitados. «Análisis de los hallazgos» es largo (~1.843 bytes) y técnico.
- Cada plantilla repite datos del paciente (nombre, teléfono, dirección, EAPB): el resumen **no** los toma de ahí.
- ⇒ Qué campos van al resumen se configura **por plantilla** (lista de conceptos), no por código.

**Servicios (R3-6, 30 días).** Con contenido para el paciente:
- `S39141` medicina general (1.821): medicamentos 68 %, exámenes 53 %, remisión 32 %.
- `S39141-1` control de hipertensos (1.116): medicamentos 99 %, exámenes 81 %.
- Lectura de exámenes, `EVC` `890201-LE` (330).
- Medicina interna (261): exámenes e indicaciones ~100 %.
- Pediatría, nutrición (indicaciones 100 %), dermatología, ginecología y las consultas de PyDT por curso de vida.

Sin contenido o por fuera: urgencias `S39145` (2 % con medicamentos), odontología, psicología, psiquiatría, enfermería de planificación.

**Contacto (R3-7): 10.088 pacientes con consulta ambulatoria en 90 días.**
- **Celular: 95 %.**
- **Correo: inútil.** El 97 % tiene el mismo correo de relleno del hospital: `pacienteshospital@gmail.com` (9.812 pacientes), además de `hsvpanserma@hotmail.com` (91) y `pacientesanserma@gmail.com` (24). Solo **~145 pacientes (1,4 %)** tienen un correo propio, y varios con errores de digitación (`gmai.com`, `gamil.com`).
- Menores: 1.868 (18,5 %). El 90 % tiene el celular del acompañante.

**Permisos (R3-8).** `agenia_sync` tiene permisos sobre `CITAS_*`, catálogos, `PACIENTES` y `PA_Ins_AUDITOR`. **Ninguno sobre `HISTORIACLINICA`**, como se acordó.

### Ronda 4 — `sql/HISTORIA_CLINICA_RONDA4_SOLO_LECTURA.sql` en `ESEHSVP` (2026-10-28) ✅

**`NU_ESTA_HICL` = 1 ⇔ la consulta tiene exámenes o procedimientos ordenados (confirmado).**

| Estado | Con exámenes | Sin exámenes |
|---|---|---|
| 1 | 2.208 | 0 |
| 0 | 160 | 3.126 |

Las 160 en estado 0 con exámenes son, probablemente, órdenes agregadas después de guardar. No es una marca de cierre.

**Series posfechadas (R4-4).** 1.528 series en 30 días, todas de la misma consulta.
- Cada serie es la orden de hoy (sin `FE_POSFECHA`) más una orden por cada mes siguiente: +30 días (1.528), +60 (1.320), +90 (293), +120 y +150 (53 cada una).
- Órdenes posfechadas por serie: 1 (208), **2 (1.027)**, 3 (240), 5 (52). Cuadra con las duraciones de 60, 90, 120 y 180 días.
- El mismo medicamento aparece 3 veces en la consulta en la mayoría de los casos (963).
- ⇒ El resumen agrupa por medicamento (`CD_CODI_ARTI_HMED`) y lista las fechas: «hoy; desde el 27-nov; desde el 27-dic».

**🔴 La dosis estructurada no es confiable; la indicación escrita por el médico sí (R4-3).**
- `DE_DOSIS_HMED` lo arma el HIS a partir de los códigos («1 mg cada 24 Horas» para un omeprazol de 20 mg en cápsula).
- Los campos estructurados a veces contradicen la indicación:
  - Ivermectina: estructura «1 cada 24 h, 15 días»; médico: «4 TAB VO EN AYUNAS. REPETIR EN 15 DÍAS IGUAL».
  - Linagliptina: estructura «1 cada 24 h»; médico: «TOMAR 1 TAB Y MEDIA AL ALMUERZO».
- `TX_INDDOS_HMED` (el texto del médico) viene en el 89 % de los renglones.
- ⇒ **El resumen muestra la indicación del médico tal cual**, con la cantidad y la duración en días.
  - Solo si la indicación viene vacía, usa los campos estructurados traducidos con los catálogos.
  - Nunca muestra `DE_DOSIS_HMED`.

**Códigos de la fórmula (R4-2, R4-6).**
- **Frecuencia:** `NU_CTFREC_HMED` (24, 12, 8, 6, 1…) más `TX_CDFREC_HMED` (`2` ~ horas, `3` ~ días, `4`, `5`, `6`, `7`). Se traduce con **`PAC_CONFIG_HIS` tipo 37**.
- **Unidad de dosis:** `TX_UMDSIS_HMED` (`168`, `137`, `214`…). Se traduce con **`INV_CONFIG_MED` tipo 1**.
- **Vía:** `TX_CDVIAD_HMED` (`048` oral, `058` subcutánea…), con `VIA_ADMINISTRACION`; ya viene en texto en `TX_VIAD_HMED`.
- **Duración:** `TX_DURA_HMED`, en **días** (el RDA la manda con código `d`).
- ✅ **R4-7, catálogos:**
  - **Frecuencia** (`PAC_CONFIG_HIS` tipo 37): `1` minutos, `2` horas, `3` día, `4` semanas, `5` mes, `6` año, `7` según respuesta al tratamiento.
  - **Unidad de dosis** (`INV_CONFIG_MED` tipo 1): `168` mg, `137` µg, `62` g, `176` ml, `173` mg/ml, `172` mg/l, `65` g/ml, `214` %, `247` U, `72` UI, `77` UI/ml, `9000` dosis. `0` y vacío no están en el catálogo.
  - 🔴 **Por qué la dosis estructurada engaña:** `168` = **mg** es lo que queda en 11.335 de ~20.700 renglones con `NU_CTDSIS_HMED = 1`. El médico escribe «1» pensando en una tableta y la unidad se queda en mg. Así nace el «1 mg cada 24 Horas» de un omeprazol de 20 mg.
  - ⇒ La cantidad y la unidad por dosis **no se muestran nunca**. La frecuencia (`NU_CTFREC_HMED` + catálogo) sí tiene sentido, pero también puede contradecir la indicación (ivermectina): solo se usa de respaldo, si lo aprueba el comité (D19).

El RDA del proveedor:
- usa las órdenes `AI` y `AE`, las dos como medicamentos del paciente;
- **excluye `NU_ESTA_HMED = 0`** y los renglones sin `NU_AUTO_UNVE_HMED` (unidad de venta).
- 🔴 **Corrección (M-3, 2026-10-28):** el resumen solo copia el primer filtro (anulados). El de unidad de venta deja fuera casi todos los medicamentos externos `AE` (con él quedan 2 a 132 consultas con `AE` al mes; R3-3 contó ~1.780 en 30 días, ninguna anulada), y el paciente tiene que reclamarlos igual.

**Campos de la plantilla útiles para el paciente (R4-5), por plantilla:**

| Plantilla | Para el resumen | No va (técnico, largo o sensible) |
|---|---|---|
| 870 Consulta externa | Motivo («MC:»), plan («CONDUCTA → Anotaciones», ~615 B), «EDUCACION → Acerca de:» (12 %) | Enfermedad actual (~420 B), revisión por sistemas, examen físico, antecedentes, datos del paciente |
| 844 Control crónicos | Conducta (~174 B), **próximo control**, **metas de educación** (~361 B), casillas de educación (dieta hiposódica, hipograsa, hipoglúcida, ejercicio, bajar de peso, dejar de fumar: 0/1), «HTA/DM controlada» | Análisis (~1.843 B), enfermedad actual (~2.133 B), adherencia |
| 858 Medicina interna | Motivo, «Análisis y Plan» (~344 B) | Enfermedad actual |
| 907 Nutrición | Recomendaciones (~557 B), observaciones, próximo control | Análisis (~1.760 B), antecedentes |
| 899 Ginecología | Motivo, «Análisis y Plan» | Enfermedad actual |
| 860/843 Primera infancia / infancia | Recomendaciones de alimentación y de estimulación, recomendaciones y observaciones, próximo control | Hallazgos |
| 849/862 PyDT adultez / vejez | «Recomendaciones/Signos alarma/Plan cuidado» (~1.200 B), plan de intervención (casillas) | Riesgo de Framingham (por decidir) |
| 908 Odontología programada | — («Recomendaciones del plan» es texto fijo de 421 B, igual para todos) | — |
| Psicología, planificación familiar, urgencias | Fuera (D1/D7) | — |

- **Diagnósticos:** se toman de `R_LABO_DIAG` + `DIAGNOSTICO`, no del texto «Dx. Principal» de la plantilla.
- **Casillas `NUME`:** guardan 0/1. En consulta externa, «Recomendaciones y Signos de alarma» está marcada solo en el 9 %: es una casilla, no un texto.
- **Signos vitales sucios:**
  - talla en metros y en centímetros mezclada (1,6 y 160);
  - IMC de 51.840;
  - temperatura de 360 y de 98;
  - frecuencia respiratoria de 96.

  ⇒ No van en la primera versión, salvo quizá la presión arterial (decisión del comité).

### Estadística — `sql/HISTORIA_CLINICA_ESTADISTICA_SOLO_LECTURA.sql` en `ESEHSVP` (2026-10-28) ✅

Informe interactivo: `evidencia/ESTADISTICA_HISTORIA_CLINICA_2026-10-28.html`. Promedios de abril a septiembre de 2026.

- **15.051 historias al mes**, de 13.700 (abril) a 16.543 (septiembre): +21 %. Consultas 6.307, notas de enfermería 4.407, evoluciones 2.369, procedimientos 1.791, otros (prenatal) ~170.
- 5.394 pacientes distintos y ~78 médicos al mes; ~6.800 historias al mes con una cita ese mismo día.
- Consultas: ambulatorias 5.309; **sin urgencias 4.290**; **piloto `S39141` + `S39141-1`: 2.814**.
- `HISTORIACLINICA`: 2.270.727 filas, 3,9 GB, casi todo índices (38). La fila pesa 0,05 KB de datos (E-3, exacto).
- **Atención completa: 3,58 KB por historia** (consulta 6,28 KB; nota de enfermería 1,15 KB; evolución 2,43 KB; control prenatal 9,15 KB). **54 MB al mes**, ~650 MB al año.
  - Casi la mitad es texto largo de plantilla (`DATOS_PLANTILLA_MEMO`, 1,70 KB por historia).
  - Las remisiones son pocas (0,11 por historia) pero grandes (~5,4 KB cada una).
  - Medicamentos 0,27 KB; exámenes 0,04 KB; diagnósticos 0,01 KB.

### Prueba en PRUEBAS — `sql/HISTORIA_CLINICA_PRUEBAS_SOLO_LECTURA.sql` (entregado 2026-10-28, sin correr)

Reemplaza a HC-9 y R2-5. Protocolo E1-E7 para el hospital (consulta externa completa, control de hipertensos, corrección y anulación, entrega en farmacia, tres casos que no deben enviarse, un menor, el papel impreso) y bloques P-0 a P-7: el resumen tal como lo armaría el agente, tiempos y auditoría, huellas antes y después de corregir, «¿se enviaría?» con las reglas del plan, costo de la consulta del agente y el texto de los permisos por columna. Se detiene en cualquier base que no sea `PRUEBAS` y solo lee pacientes cuyo primer apellido contiene «PRUEBA». Probado en un SQL Server de prueba con el esquema real.

### Mensajes por mes — `sql/HISTORIA_CLINICA_MENSAJES_SOLO_LECTURA.sql` en `ESEHSVP` (2026-10-28) ✅

Abril al 28 de octubre; 29.879 consultas externas sin urgencias, 19.613 del piloto. Cifras en el informe (sección «Noviembre»).

- **Días:** los lunes no hay consulta (36 por lunes en el piloto, frente a 120-144 de martes a viernes) y **el sábado se atiende a los campesinos** (107 por sábado; 14-22 % de las consultas del mes). Domingos y festivos, casi nada. Lo confirmó el usuario.
- **Lo que anota el médico (piloto):** 77 campos llenos por consulta (54 con texto), 4,2 KB de texto; ~0,75 KB irían al informe (0,85 en abril-junio, 0,65 desde julio); 2,1 diagnósticos; recomendaciones en el 25 %.
- **Fórmulas (piloto, con los dos filtros del RDA):** 64-69 % de las consultas; 2,4 órdenes por fórmula (la mitad posfechadas), 3,1 medicamentos distintos. `kb_indicaciones` = 0 de abril a junio: la indicación del médico (`TX_INDDOS_HMED`) se llena desde julio.
- 🔴 **El filtro de unidad de venta deja fuera los externos `AE`:** con él, 2-132 consultas con `AE` al mes; la ronda 3 contó ~1.780 en 30 días y ninguna anulada. El resumen solo quita los anulados (corregido en §2.9 R4, en el plan §3.2 y en el script de PRUEBAS).
- **Exámenes (piloto):** 60-64 % de las consultas, ~4,7 exámenes por consulta con exámenes, 98 % laboratorio; remisión en ~32 %, incapacidad ~1,2 %.
- **Contacto (piloto, 9.875 pacientes):** 13 % menores; 94,7 % con celular válido (o del acompañante); 3,1 % con correo propio, 89 % con el de relleno; 5,6 % de consultas con diagnóstico sensible.

Segunda parte — `sql/HISTORIA_CLINICA_MENSAJES_2_SOLO_LECTURA.sql` (2026-10-28) ✅:

- **Fórmulas sin el filtro de unidad de venta (M-7, piloto):** 78-81 % de las consultas; 53 % con externos `AE`, 19 % de las fórmulas solo `AE` (~430 al mes); 4,1 medicamentos distintos por fórmula; ~6.700 órdenes al mes (casi la mitad posfechadas). Del 87 al 100 % de los renglones `AE` no tiene unidad de venta (desde septiembre algunos sí). **`NU_ESTA_HMED = 0` casi no existe** (0-1 renglones al mes): el HIS parece borrar el medicamento anulado; E3 en PRUEBAS lo confirma.
- **Plantillas (M-8):** el piloto solo usa 870 y 844. Lo que va al informe en la 844 bajó de 1,38 KB (abril) a 0,57 KB (octubre); en la 870 se mantuvo en 0,5-0,7 KB. En la consulta externa sin urgencias, unas 5.340 consultas (18 %) usan plantillas sin campos en la lista: 908 y 887 odontología programada, 847 y 861 planificación familiar, 884 odontología de urgencias, 901 dermatología, 905 pediatría, 895 ingreso intrahospitalario, 872 recién nacido, 855 posparto, 856 adolescente, 842 joven, 880 terapia respiratoria, 551 dictamen de embriaguez (más psicología 874/897 y psiquiatría 871, que no se envían).
- Siguiente: `sql/HISTORIA_CLINICA_PLANTILLA_844_SOLO_LECTURA.sql` (qué campo de la 844 cambió en julio).

⚠️ **Intercalación:** una tabla # creada con `CREATE TABLE` toma la intercalación de tempdb; si difiere de la de la base, cruzarla con columnas del HIS falla (error 468). Las tablas # con texto llevan `COLLATE DATABASE_DEFAULT` (corregido también en el script de PRUEBAS).

### Reportes del HIS — documentación del hospital (2026-10-30)

El hospital documentó con capturas del módulo **Consultas** y los PDF que imprime cómo el HIS muestra la historia y qué papeles salen de ella. Usó una consulta de urgencias de 2011 y una de consulta externa de 2025. ⚠️ Las capturas tienen nombres, documentos, diagnósticos y firmas de pacientes y médicos reales: **no se guardan en el repositorio** y aquí no se copian.

**Lo que confirma.**
- El diccionario de datos de 2011 trae las mismas 16 columnas de `HISTORIACLINICA` que vio HC-2 (el hospital advierte que pudo cambiar por normatividad).
- `HISTORIACLINICA` guarda en orden cronológico todo lo que se llena con plantillas: consulta, evolución, nota de enfermería, procedimiento. En el ejemplo, `NU_NUME_LABO_HICL` solo está lleno en la consulta (`CON`); notas y evoluciones llevan 0.
- **Módulo Consultas:** un árbol por paciente.
  - Bajo cada consulta cuelgan sus medicamentos, ayudas diagnósticas, remisiones, indicaciones y evoluciones («NOTA MEDICA»).
  - Doble clic en cada una abre la vista previa de su reporte. El botón de impresora imprime directo en la impresora predeterminada del equipo.
  - Los binoculares abren la plantilla tal como se grabó, solo lectura: lo único que permite es agregar evoluciones o notas.
- Pestañas de la plantilla: «Datos Historia», «Plan de Estudio y Manejo», «Condición de salud declarada Res. 1888», «Antecedentes». Opciones de la pantalla: «Resumen HC», «Mostrar datos Epicrisis», «Res. 2284», «Hist. Obstétrica», «Múltiple impresión».

**Los reportes (Crystal Reports) y de dónde sale cada campo** (✅ cuadra con lo mapeado · ❓ hipótesis que confirma E7 en PRUEBAS; varias quedaron resueltas en la ronda 5, abajo):

| Reporte | Qué es | Campos → columna |
|---|---|---|
| Encabezado y pie **de todos** | «Registro de Calidad» y datos del médico | Hospital (nombre, NIT, dirección, teléfono, logo: ❓ D-3) · Fecha Historia (`FE_FECH_HICL` ✅) · Lugar y fecha · Documento y nombre (`PACIENTES` + `TIPO_DOCUMENTO` ✅) · Administradora (❓ `R_PAC_EPS` → `EPS` o la del convenio) · Convenio (❓ `HIST_TEMLABO.NU_NUME_CONV_HTLA`) · Tipo de usuario, «COTIZANTE RANGO 1» (❓ `PACIENTES.NU_TIPO_PAC` + `NU_NIVE_PAC`) · No Historia (`NU_HIST_PAC_HICL` ✅) · Orden Nº (❓ `NU_AUTO_HORD` o `NU_CLAVE_HORD`) · Registro de Admisión (`NU_NUME_REG_HICL` ✅) · Pie: firma (❓ imagen, D-2), nombre (`NO_NOMB_MED` ✅), CC (❓ `NU_DOCU_MED`), especialidad (❓ `LABORATORIO` → `ESPECIALIDADES`), registro (`DE_REGI_MED` ✅) · «Usuario: ADMINISTRADOR · Fecha impresión · Página N» |
| Historia clínica (impresora de la consulta) | La plantilla completa | «Código Plantilla: HIS002» (❓ `PLANTILLA_HIST.TX_CODI_PLHI`) · «Cons. Historia» (`NU_NUME_HICL` ✅) · Atención · cada grupo de la plantilla subrayado, con «campo: valor» a dos columnas (el modelo EAV de R3-5 ✅) · diagnósticos · conducta. Dos o más páginas |
| `infOrdenMedHC.rpt` | **Orden de medicamentos** (fórmula) | «R/.» y por medicamento: Código (`CD_CODI_ARTI_HMED` ✅) · Medicamento (`NO_NOMB_ARTI_HMED` ✅) · Código CUM (❓ `ARTICULO.NU_CODCUM_ARTI` o `TX_SISPRO_HMED`) · Invima (❓ `ARTICULO.TX_INVIMA_ARTI`) · Medida (`DE_UNME_HMED` ✅) · Concentración (`DE_CTRA_HMED` ✅) · Vía (`TX_VIAD_HMED` ✅) · Cantidad en número y letras (`NU_CANT_HMED` ✅) · Forma farmacéutica (`TX_FOFA_HMED` ✅) · «Cantidad Entregada: ____» (la llena farmacia) · «Dosis y Frecuencia de Administración» (❓ `DE_DOSIS_HMED`) · «Periodo Duración Tratamiento» (❓ `TX_DURA_HMED`) · «Instrucciones de dosificación» (❓ `TX_INDDOS_HMED`) · «Indicaciones a juicio del Prescriptor» (❓ `TX_INDESP_HMED` o `ME_OBSERV_HORD`) · DX principal y tipo (`R_LABO_DIAG` ✅) · «Vigencia de la Orden: Vigente por 72 Horas» (❓ `HIST_ORDEN.TX_VIGE_HORD`) |
| `infOrdenADh.rpt` | **Orden de ayudas diagnósticas** | Por renglón: «Procedimiento: S19304 - Cuadro hemático…» (`CD_CODI_SER_HPRO` + `SERVICIOS.NO_NOMB_SER` ✅) · Cantidad (`NU_CANT_HPRO` ✅) · Indicaciones (`DE_INDI_HPRO` ✅) · DX principal. «Para consulta externa basta la orden» |
| `Interpretación.rpt` | **Interpretación médica** | El resultado de un examen leído por un médico («P ORINA NORMAL»), una por examen. En urgencias y hospitalización se hace el mismo día y la firma otro médico. Tabla por ubicar (D-10) |
| Indicaciones de manejo | Indicaciones del médico | Orden Nº (`NU_NUME_HIND` ✅) · texto (`DE_DESC_HIND` ✅) |
| `infRemiPac.rpt` | **Remisión de pacientes** | Institución que remite y a dónde, fecha, especialidad, evento, servicio que remite y al que remite, motivo, identificación (nacimiento, edad, sexo, residencia, **responsable con parentesco y teléfono**), afiliación (régimen, ficha del Sisbén, EPS, nivel), servicios solicitados, diagnóstico, observaciones, **prioridad** y la **descripción del caso clínico**, que copia la historia de esa consulta («Página 1 de 4»). Casi todo está guardado en `HIST_REMI` como foto (29 columnas; P-8 las rotula, D-6 mide su llenado) |

**Hallazgos que cambian el plan.**
1. 🔴 **Las casillas de «CONDUCTA» no dicen qué se ordenó.** En la remisión de ejemplo dicen «Medicamentos: NO · Laboratorio: NO · Remisiones: NO», y el médico sí formuló, pidió ácido úrico y remitió. «Recomendaciones y Signos de alarma: NO», mientras las anotaciones dicen «se dan signos de alarma y recomendaciones». ⇒ Lo que va al paciente sale de las órdenes (`HIST_ORDEN`, `HIST_REMI`, `HIST_INCA`…), nunca de esas casillas.
2. 🔴 **La fórmula impresa trae, probablemente, el texto de dosis que arma el HIS.** «Dosis y Frecuencia de Administración» sale de `DE_DOSIS_HMED`: `HIST_MEDI` no tiene otra columna de dosis en texto. Es el texto que dice «1 mg cada 24 Horas» para una cápsula de 20 mg (R4-3). Si E7 lo confirma, **el papel que el paciente recibe hoy ya trae ese error**: hay que avisarle al hospital y al proveedor. AgenIA muestra la indicación del médico (D19).
3. La cantidad en letras sale en inglés («1 (ONE)»). AgenIA la escribe en español: la fórmula pide la cantidad en número y en letras, en español.
4. **Las indicaciones (`HIST_INDI`) son internas en urgencias y hospitalización**: son las órdenes del médico a enfermería («LEV SSN 1000 CC A MANTENIMIENTO», «CSV-FAC»). En consulta externa falta saber qué son (D-7). El plan las ponía como «Recomendaciones».
5. **La remisión de ejemplo es interna.** «Remite a: HSVPA» (el mismo hospital), de medicina general a medicina interna. El piloto remite en el 32 % de las consultas: es una puerta para que el asistente ofrezca agendar la cita del especialista (fuera de este plan).
6. **Las evoluciones cuelgan de la consulta meses después.** Bajo una consulta de junio de 2025 hay 7 «NOTA MEDICA» de otra profesional, hasta octubre de 2026. El resumen de una consulta se arma con sus propias órdenes, no con lo que cuelga después; una evolución no es una corrección (D10).
7. En urgencias se agregan medicamentos a la consulta casi 2 horas después (08:26, 10:13 y 10:14 en una consulta de las 08:25). Es lo mismo que la ronda 3 vio en consulta externa (máximo 116 min).
8. **Todos los reportes llevan la firma del médico como imagen**, y `MEDICOS` no tiene columna de firma: D-2 la busca.
9. Los exámenes se imprimen con el código propio del HIS («S19304»), no con el CUPS. `TX_SISPRO_HPRO` y `SERVICIOS_CUPS` podrían darlo (D-5).
10. `HIST_IMPRESION(_DETA)` puede ser el registro de impresiones (qué papeles se llevó cada paciente) o la «impresión diagnóstica»: su `TX_TIPO_IMDE` tiene 4 letras, como un CIE-10 («I10X»). D-1 lo resuelve.

**Scripts (probados el 2026-11-01 en un SQL Server de prueba con el esquema real y la intercalación del hospital).**
- `sql/HISTORIA_CLINICA_DOCUMENTOS_SOLO_LECTURA.sql` (ronda 5, `ESEHSVP`). Solo conteos, catálogos y frases repetidas 10 veces o más. Bloques D-0 a D-11:
  - D-1 qué es `HIST_IMPRESION`; D-2 dónde está la firma; D-3 los datos del hospital;
  - D-4 llenado de cada campo de la fórmula, vigencia y medicamentos por orden; D-5 código propio o CUPS;
  - D-6 la remisión, columna por columna, y cuánto mide el caso clínico; D-7 si las indicaciones son para el paciente;
  - D-8 incapacidad e interconsulta; D-9 encabezado (convenio, tipo de usuario, EPS); D-10 interpretación; D-11 documentos por consulta.
  - En la prueba, D-3 no mostró la clave de una tabla falsa de empresa ni nada de `INTER_RES1888`.
- `sql/HISTORIA_CLINICA_PRUEBAS_SOLO_LECTURA.sql` ganó **P-8**: cada documento con las etiquetas del papel, el valor y la columna de donde sale. E7 ahora imprime cada reporte a PDF para compararlo con P-8, y P-7 suma las columnas de los documentos.

### Ronda 5 — `sql/HISTORIA_CLINICA_DOCUMENTOS_SOLO_LECTURA.sql` en `ESEHSVP` (2026-11-01) ✅

Consultas del 2-oct al 1-nov: piloto 2.949, consulta externa sin urgencias 4.471, urgencias 1.109.

**Lo que quedó resuelto:**

| Pregunta | Respuesta |
|---|---|
| Datos del hospital (encabezado) | ✅ **`ENTIDAD`** (una fila): `NO_NOMB_ENTI`, `CD_NIT_ENTI` (800191101), `DE_DIRE_ENTI`, `DE_TELE_ENTI`, `CD_CODI_DPTO_ENTI` + `CD_CODI_MUNI_ENTI` (17-042, Anserma, Caldas). El **logo** está en `ENTIDAD.IM_LOGO_ENTI`. Cuadra con el papel («Dir. CRA 5 CALLE 1 - Tel. 8531105»). |
| Firma del médico | ✅ **`USUARIOS.IM_FIRMA_USUA`** (imagen): 288 de 650 usuarios la tienen, **~393 KB cada una** (pesada: probablemente BMP). Se une con `MEDICOS` por una columna aún sin ubicar (ronda 6, E-2). |
| ¿Qué es `HIST_IMPRESION`? | ✅ **El registro de impresiones.** Cabecera: causa (`NU_AUTO_CAIM_HIMP` → `CAUSA_IMPRESION`), sesión (`NU_NUME_CONE_HIMP` → `CONEXIONES`), fecha, observación y a quién se entrega (nombre, tipo y número de documento, teléfono; **vacíos** en las consultas de la ventana). Detalle: historia, número del papel (`NU_NUME_IMDE`) y tipo (`TX_TIPO_IMDE`): `HC`, `REM`, `MED`, `AD`, `IM`, `OP`, `INC`. |
| Código de plantilla | ✅ `PLANTILLA_HIST.TX_CODI_PLHI`: 870 = «HISOO1» (con letras O), 844 = «P01», 838 = «HIS002» (el del papel de urgencias), 858 = «EspMedInt», 907 = «ConNutri». |
| CUM e Invima | ✅ `ARTICULO.NU_CODCUM_ARTI` y `ARTICULO.TX_INVIMA_ARTI`. Farmacia del hospital (`AI`): 100 % en el catálogo, CUM 93 %, Invima 80 %. Externos (`AE`): **solo el 12 % está en `ARTICULO`** (CUM 11 %, Invima 10 %). `TX_SISPRO_HMED` viene vacío (0 %). |
| Dosis, duración, indicación | Medida, concentración, vía, cantidad, duración y el texto que arma el HIS (`DE_DOSIS_HMED`): 100 %. Indicación del médico (`TX_INDDOS_HMED`): 88-90 %. `TX_INDESP_HMED` es un código («10» en el 99,4 %), no texto. La observación de la orden (`ME_OBSERV_HORD`) viene vacía (0-0,3 %): «Indicaciones a juicio del Prescriptor» sale en blanco casi siempre. |
| Vigencia | ✅ `HIST_ORDEN.TX_VIGE_HORD` = **«Vigente por 72 Horas» en el 100 %** de las órdenes de medicamentos, del día **y posfechadas**. Las de exámenes no tienen vigencia. |
| Medicamentos por orden | 2,9 en promedio (máximo 15). Con 1: 32 %; 2: 20 %; 3: 17 %; 4: 12 %; 5-6: 13 %; 7 o más: 6 %. ~2,4 órdenes por consulta del piloto. |
| Código de los exámenes | El código del HIS **ya es el CUPS** en casi todo (903426 hemoglobina glicosilada, 902210 hemograma…), con variantes: sufijo «HD» para el programa de hipertensos y diabéticos («903816HD»), prefijo «I» («I904904») y algunos «S» antiguos (4-12 %). El «S19304» del ejemplo era de 2011. `TX_SISPRO_HPRO` y `SERVICIOS.TX_CODI_SERV_SER` vienen vacíos. `SERVICIOS_CUPS` (10.023 filas: código y descripción) es el catálogo CUPS. |
| Exámenes por orden | Laboratorio: 4,4 renglones por orden, indicación en el 3-5 %. Procedimientos: 1,1 renglones, indicación en el 34-43 %. Órdenes de consulta (tipo 1) y cirugía (3): casi no hay. |
| Remisión | Piloto: **31 % de las consultas**, 1,27 remisiones cada una. La foto de `HIST_REMI` viene llena en lo esencial; vacías o casi: nivel del Sisbén (0 %), tipo de traslado (0 %), ficha del Sisbén (0-3 %), servicio que remite en texto (2 %), residencia actual (66-69 %). Códigos: prioridad `TX_PRIO_HREM` 3 (56 %), 1 (32 %), 0 (10 %), 2 (3 %), catálogo por ubicar; motivo `NU_MTVREM_HREM` = 1 casi siempre; evento `TX_MOTATE_HREM` = 38 (enfermedad general en RIPS). |
| ¿A dónde se remite? | 🎯 **~89 % al mismo hospital.** `DE_REMI_HREM` es texto libre con variantes: «HSVP ANSERMA» 600, «HSVPA» 209, «HSVP» 180, «HSVP - ANSERMA» 157, «HOSPITAL SANVICENTE DE PAUL» 44… La especialidad pedida está estructurada: `TX_CUPSPR_HREM` es el CUPS de la consulta (890266 medicina interna 259, 890206 nutrición 212, 890276 175, 890283 89…) y `TX_CODSER_HREM` parece el código de servicio de habilitación (329 medicina interna, 333 nutrición, 335 oftalmología…). |
| Caso clínico de la remisión | 6.100 caracteres de promedio; p50 4.670, p90 10.700, máximo 28.098. El 87 % empieza por «Consulta …» (copia la historia). |
| Indicaciones en consulta externa | ✅ **Son para el paciente.** Piloto: 23 % de las consultas, 102 caracteres; palabras para el paciente en el 64 %, de enfermería en el 1,5 %. Urgencias: 84 % de enfermería. Frases más repetidas: «CONTROL EN 3 MESES CON RESULTADOS», «SE SOLICITA VALORACIÓN POR SALUD ORAL», «SE SOLICITA VACUNACIÓN CONTRA INFLUENZA», «SE SOLICITA AFINAMIENTO DE PRESIÓN ARTERIAL», «SE SOLICITAN 10 TERAPIAS FÍSICAS». |
| Incapacidad e interconsulta | Incapacidad: 1,7 % del piloto, 5,3 días de promedio (máximo 30), origen enfermedad general casi siempre. Interconsulta: **0,6 %**, casi todas a medicina general: en consulta externa casi no existe. |
| Encabezado: EPS y tipo de usuario | El convenio está en el 100 % de las consultas (`HIST_TEMLABO.NU_NUME_CONV_HTLA`; 15 convenios en el piloto). **`R_PAC_EPS` no sirve para el encabezado**: cada paciente tiene de 4 a 36 filas, varias «activas». `CONVENIOS` (507 filas, 85 columnas) trae `CD_CODI_CONV` (el «Convenio» del papel), `CD_NIT_EPS_CONV` (la EPS) e `ID_CODI_TIUS_CONV` (el tipo de usuario, catálogo `TIPOUSUARIO`). `PACIENTES.NU_TIPO_PAC` vale 1 o 2 (¿cotizante o beneficiario?) y `NU_NIVE_PAC` siempre 0. `TIPO_DOCUMENTO` empieza en **0 = CC** (1 TI, 2 RC…). |
| Interpretación de exámenes | ✅ `HIST_PROCINTER` (164.000 filas): `NU_NUME_HPRO_HPIN` → `HIST_PROC`, texto `TX_INTE_HPIN`, médico `CD_CODI_MED_HPIN`, `FE_INTERPRETACION`. `tmp_interpretacion` es la tabla de trabajo del reporte. Los resultados de laboratorio casi no están en el HIS (`RESULTADOS1`: 4.762 filas): viven en otro sistema. |

**🔴 Lo que el paciente se lleva hoy en papel (registro de impresiones, piloto, 30 días):**

| Papel | Consultas en que se imprimió | De cuántas podía |
|---|---|---|
| Historia (`HC`) | 2.819 (**96 %**), 1,45 impresiones cada una | 2.949 |
| Remisión (`REM`) | 911 | 912 con remisión (**~100 %**) |
| Fórmula (`MED`) | 87 (**3 %**) | ~2.340 con fórmula |
| Exámenes (`AD`) | 48 (**2 %**) | ~1.900 con exámenes |
| `IM` (¿indicaciones o interpretación?) | 23 | — |

⇒ La remisión se imprime siempre: el paciente la lleva. La fórmula y las órdenes de laboratorio **casi nunca se imprimen**: la farmacia y el laboratorio del hospital trabajarían con la orden en el sistema. Falta saber para quién es la historia que se imprime en el 96 % (¿archivo para la firma? ¿copia para el paciente?) y cómo reclaman los externos `AE` sin fórmula impresa. La ronda 6 (E-1) mide la causa, quién imprime y cuándo; el resto se le pregunta al hospital.

**Otros hallazgos.**
- **Por mes, en el piloto, con las tasas medidas (D-11):** 79 % de las consultas con fórmula (1,28 órdenes del día y 1,10 posfechadas), 65 % con exámenes (0,79 órdenes), 31 % con remisión, 1,7 % con incapacidad. Son 3,6 documentos por consulta, sin contar el resumen; en la consulta externa sin urgencias, 2,7. El 3,6 % de las consultas del piloto no deja ningún documento.
- 🔴 **Seguridad, para avisarle al hospital:** la base guarda trazas del SQL Profiler como tablas (`trace` 108.000 filas, `_01trazarips` 908.000, `trace1`, `_01TRAZACXC`). Una traza guarda las sentencias tal como se ejecutaron, con datos de pacientes, y cualquiera con permiso de lectura sobre la base puede leerlas. `tmp_interpretacion` también deja una fila de un paciente en una tabla permanente.
- `CMS_InfoObjects5` es una tabla de un repositorio de BusinessObjects: los reportes podrían estar publicados ahí. Hay que preguntarle a TI antes de buscar los `.rpt`.

### Ronda 6 — `sql/HISTORIA_CLINICA_DOCUMENTOS_2_SOLO_LECTURA.sql` en `ESEHSVP` (2026-11-01) ✅

Misma ventana que la ronda 5 (piloto 2.949 consultas; consulta externa sin urgencias 4.471).

**Quién imprime qué y cuándo (piloto):**

| Papel | Misma sesión que escribió la historia (el médico) | Minutos después de guardar (p50 / p90) | Veces que se imprime | Lectura |
|---|---|---|---|---|
| Historia (`HC`) | 76 % | 4 / 1.416 | 1 vez 63 %, 2 veces 30 %, 3 o más 7 % | **El médico la imprime al terminar**, en casi todas las consultas, y a veces dos copias. ¿Para el archivo (firma) o para el paciente? Lo dice el hospital |
| Remisión (`REM`) | 90 % | 3 / 12 | 1 vez 89 % | **El médico la imprime al terminar**: el paciente sale con ella |
| Fórmula (`MED`) | 5 % | 9.834 / 26.208 (~7 y ~18 días) | casi siempre 1 vez | **Reimpresión días después, por otra persona** (¿ventanilla? ¿farmacia?), en el 3 % de las consultas |
| Exámenes (`AD`) | 14 % | 5.947 / 20.823 (~4 y ~14 días) | 1 vez | Igual que la fórmula, en el 2 % |
| `IM` / `INC` / `OP` | 0-15 % | días después | — | Poco usados. `INC` es la incapacidad (60 % casa con `NU_NUME_HINC`) y `IM`, en parte, las indicaciones (35 % casa con `NU_NUME_HIND`). Aparecen también `IOE` y `REF` (una remisión) |

- `CAUSA_IMPRESION` está vacía y la causa nunca se llena. El nombre, documento y teléfono de quien recibe, también vacíos.
- El número del registro es la historia (`HC`) y la remisión (`REM`) en el 100 %. En `MED` y `AD` casi nunca es el `NU_AUTO_HORD` de esa historia (8 %): el número de orden que imprime el papel lo confirma E7.
- ⇒ **El paciente sale de la consulta con la remisión y, quizá, con la historia.** La fórmula y las órdenes de exámenes no se le entregan en papel: la farmacia y el laboratorio del hospital las ven en el sistema, y alguien las reimprime días después en unos pocos casos.

**Firma: ✅ resuelta.** Se une por documento: `USUARIOS.NU_DOCU_USUA` = `MEDICOS.NU_DOCU_MED` (35 de 35 médicos de la ventana). 34 la tienen, **los 19 médicos del piloto la tienen**, y cubre el 100 % de las consultas.
- Están **todas en BMP sin comprimir**: 1.041 KB en promedio y hasta 9,6 MB. Para usarlas habría que reducirlas y pasarlas a PNG, que quedaría en decenas de KB.
- 🔴 `USUARIOS` tiene una columna de contraseñas (`PS_PASS_USUA`). Un permiso sobre esta tabla, si se llega a pedir, solo puede incluir `NU_DOCU_USUA` e `IM_FIRMA_USUA`.

**Encabezado: ✅ resuelto.** El 100 % de las consultas encuentra su convenio en `CONVENIOS`, con su EPS y su tipo de usuario.

| «Convenio» (`CD_CODI_CONV`) | «Administradora» (`EPS`) | «Tipo de usuario» (`TIPOUSUARIO`) | Consultas del piloto |
|---|---|---|---|
| SUBS | EPS Suramericana | Subsidiado | 876 |
| STOTALSUBS | Salud Total EPS-S | Subsidiado | 816 |
| NUEVASUBSID | Nueva EPS | Subsidiado | 553 |
| CONTRIBUTIVO | EPS Suramericana | Contributivo cotizante | 455 |
| STCONTRIB | Salud Total EPS-S | Contributivo cotizante | 153 |
| MAGISTERIOFOMAG | Fiduprevisora (magisterio) | Especial o excepción cotizante | 75 |
| SOAT… | aseguradoras | Tomador / amparado SOAT | 10 |

- ~76 % de las consultas del piloto son del régimen subsidiado: lenguaje sencillo e imágenes importan.
- `PACIENTES.NU_TIPO_PAC` (1 o 2) no coincide con el tipo de usuario: no se usa.

**Remisión: ✅ casi resuelta.**
- **Destino: 99 % al mismo hospital** (1.148 de 1.159 en el piloto). La ronda 5 había contado ~89 % porque solo veía las variantes que se repiten 10 veces o más.
- **Especialidad pedida** (`TX_CUPSPR_HREM` → `SERVICIOS_CUPS`, consulta externa en 30 días): medicina interna 257, nutrición 209, oftalmología 172, pediatría 86, ortopedia 72, dermatología 57, **psiquiatría 51**, ginecología 50, **psicología 50**, urología 46, otorrinolaringología 43, cirugía general 22, neurología 21, **psiquiatría pediátrica 16**, optometría 15, y otras.
- 🔴 ~8,5 % de las remisiones son a salud mental, aunque el diagnóstico de la consulta no tenga un código F. Para D7, el documento y la línea del resumen revelan el tema.
- **Motivo:** `MOTIVO_REMISION` «01 = a otro nivel de complejidad» (el `NU_MTVREM_HREM` = 1 de casi todas).
- **Prioridad** (`TX_PRIO_HREM` 0-3): no hay catálogo en la base, la traduce la aplicación. La confirma E7.

### Pendiente

- Comparar con el papel en PRUEBAS: `sql/HISTORIA_CLINICA_COMPARAR_PAPEL_PRUEBAS_SOLO_LECTURA.sql` (independiente; trae el paso a paso con marcas en cada campo y cuatro remisiones, una por prioridad). Da el número de orden impreso, la prioridad de la remisión, la columna de cada dosis y la incapacidad. **Es lo único que falta por el lado de la base.** El protocolo E1-E7 del script grande sigue sirviendo para las huellas, las reglas de envío y el costo.
- Pedirle a TI una copia de los `.rpt` (`infOrdenMedHC`, `infOrdenADh`, `infRemiPac`, `Interpretación`, el de la historia y los de incapacidad e interconsulta). No tienen datos de pacientes y dicen de qué columna sale cada campo. Sirven para leerlos, no se guardan en el repositorio (son del proveedor).
- Correr `HISTORIA_CLINICA_PLANTILLA_844_SOLO_LECTURA.sql` en `ESEHSVP` (qué campo de la 844 cambió en julio).
- Preguntas al hospital:
  - ¿`AI`/`AE` es farmacia interna/externa?
  - ¿Dónde reclama el paciente las entregas posfechadas?
  - ¿Por qué el correo de relleno?
  - Las credenciales de `INTER_RES1888`.
  - ¿La farmacia y los dispensadores de las EPS aceptan una fórmula impresa desde un PDF?
  - ¿Qué reporte imprime la incapacidad y la interconsulta?
  - El médico imprime la historia al terminar casi todas las consultas, a veces dos copias (ronda 6). ¿Es para el archivo (firma) o se le entrega al paciente?
  - ¿Cómo reclama hoy el paciente un medicamento externo (`AE`) si la fórmula no se le imprime en la consulta (solo se reimprime días después en el 3 %)? ¿Y los exámenes?
  - ¿Cómo agenda hoy el paciente la cita de la remisión interna (99 % de las remisiones)? ¿Necesita autorización de la EPS?
  - Las 72 horas de vigencia de una fórmula posfechada, ¿cuentan desde su fecha?
  - Avisarle a TI: las trazas del SQL Profiler guardadas como tablas en `ESEHSVP` (`trace`, `_01trazarips`…) dejan sentencias con datos de pacientes a la vista de cualquiera con lectura.

## §2.10 · Atención médica completa — cómo se guarda (2026-12-22)

Para [`docs/PLAN_ATENCION_MEDICA.md`](../../PLAN_ATENCION_MEDICA.md). Script `sql/ATENCION_CNT_ESTRUCTURA_SOLO_LECTURA.sql` en `ESEHSVP`: 1.ª corrida, columnas y llaves; 2.ª, completa («A-9 · FIN»). Datos limpios: [`atencion-esquema-real.tsv`](atencion-esquema-real.tsv) (807 columnas) y [`plantillas-campos-real.tsv`](plantillas-campos-real.tsv) (2.746 campos de 31 plantillas).

**Permiso concedido el 2026-12-22 (Fase 2):** `ARTICULO.NO_NOMB_ARTI`, `DE_CTRA_ARTI` y `DE_FOFA_ARTI`, para que el médico busque los medicamentos por su nombre. Script: `sql/ATENCION_CATALOGOS_PERMISOS_ESEHSVP.sql`; reversa: `sql/ATENCION_CATALOGOS_PERMISOS_REVERSA.sql`. Diagnósticos, especialidades y servicios ya se leían.

**`ARTICULO` es el almacén entero** (4.377 renglones: también repuestos, alimentos, papelería y equipos). Códigos medidos en producción el 2026-12-22:

- El almacén usa códigos de 8 o más cifras que empiezan por 101 a 115 (grupo + subgrupo + consecutivo). Solo `10301` es de farmacia: sueros, vacunas, anestésicos, oxígeno.
- Los medicamentos usan sobre todo ATC (687), pero no siempre: losartán 50 mg es `M0001881` y atorvastatina 40 mg `041002`. Por eso no se filtra por ATC.
- El agente quita el almacén (`esFormulable`, `catalogos-clinicos.ts`), menos seis artículos que se formulan (preservativos, tiras, lancetas, glucómetro, carbón activado, violeta de genciana), y los que se llaman «0» o «.».

### Tipos de campo (`CONCEPTO_HIST.NU_TIPO_COHI`) ✅

Deducidos cruzando cada campo con la tabla donde guardó su valor, sin una sola excepción:

| Tipo | Qué es | Dónde se guarda | Campos |
|---|---|---|---|
| 0 | Número | `_NUME`; 0 puede ser «sin llenar» | 221 |
| 1 | Texto corto (255) | `_TEXT` | 138 |
| 2 | Fecha | `_DATE` | 81 |
| 3 | Texto largo | `_MEMO` | 371 |
| 4 | Opción de un grupo (Sí/No, Refiere/No refiere) | `_NUME`, **solo la fila de la elegida**; las demás no se guardan | 445 |
| 5 | Casilla | `_NUME`, siempre: 1 marcada, **0 sin marcar** | 537 |
| 6 | Rótulo | No se guarda | 124 |
| 7 | Hora | `_TEXT` | 5 |
| 8 | Gráfico | ❓ `_GRAF` | 1 |
| 9 | Lista | `_TEXT`, el texto de la opción | 306 |
| 98 | Dato que CNT copia solo (nombre, edad, EPS, diagnósticos) | `_TEXT` | 387 |
| 99 | Lista de RIPS (finalidad, causa externa, tipo de diagnóstico, grupo, modalidad) | `_TEXT` | 130 |

- **Vacío no es fila en blanco:** un texto, memo o lista sin llenar no deja fila.
- **La obligatoriedad está en `VALCONC_HIST1`**, no en `NU_ESTMAN_COHI` (que nunca trae 1). Ver «Reglas de cada campo».
- **Uso:** la 870 (100 campos) es el 26 % de las atenciones de la semana y la 844 (175 campos) el 12 %.

### Cómo se escribe ✅

- **Ninguna de estas tablas tiene disparadores.** Lo que se mueva además lo hace la aplicación.
- **Con procedimiento:** `HISTORIACLINICA`, `DATOS_PLANTILLA` y sus seis `_TEXT/_MEMO/_NUME/_DATE/_GRAF/_IMG`, y `R_LABO_DIAG`. **No hay `PA_Upd_` ni `PA_Del_`.**
- **Sin procedimiento con ese nombre:** `LABORATORIO`, `MOVI_CARGOS`, `HIST_TEMLABO`, `HIST_ORDEN`, `HIST_MEDI`, `HIST_PROC`, `HIST_REMI`, `HIST_INCA`, `HIST_INDI`, `HIST_ORTIAT`. Es de suponer que la aplicación hace el `INSERT`; lo confirma la captura.

🔴 **Trampas de esos procedimientos** (leídas en su código). El escritor de AgenIA debe cubrirlas:

| Procedimiento | Qué pasa |
|---|---|
| `_TEXT`, `_MEMO`, `_NUME`, `_DATE`, `R_LABO_DIAG` | Hacen `SET @Resultado = 1` **antes** de mirar `@@ERROR`: responden 1 aunque el `INSERT` falle |
| `_GRAF`, `_IMG` | Responden 1 también en el camino de error |
| `_MEMO` | Un texto que **empieza** por «NULL» se guarda vacío |
| `_NUME` | El valor −1 se guarda vacío |
| `_TEXT` | El parámetro es de 255: lo que pase se corta sin aviso |
| `_DATE` | Recibe texto y lo convierte según el idioma de la sesión: enviar `aaaammdd` |
| `PA_Ins_HISTORIACLINICA` | Ignora la fecha que recibe y pone la del servidor |

Por eso no basta el `@Resultado`: todo va en una transacción con `XACT_ABORT ON`, se valida antes y se lee de vuelta.

### Listas, fórmulas y dependencias (script 3, `ResultadoHI-R3.rpt`, 30 días) ✅

- **Dónde están:** opciones en `VALCONC_CBO` (31.188 filas, por concepto **y plantilla**); reglas en `VALCONC_HIST1` (76.945) y `VALCONC_HIST2` (30.099). Las trajo el script 4.
- **Opciones completas:** en [`plantillas-reglas-real.tsv`](plantillas-reglas-real.tsv).
- **Fórmulas** (`FORMCONC_HIST`, 20). En la 870: IMC = peso ÷ talla². En la 844, además: cintura ÷ cadera, y depuración de creatinina (Cockcroft-Gault) de hombres y mujeres. Las constantes 140, 72, 85 y 100 son campos de la plantilla.
- **Dependencias** (`REDEP_CONCEPTO`, 41). En la 870: «Sí» (concepto 92) → «Cuál método» y «Otro» → «Cuál». En la 844, ninguna entre campos propios. ❓ Si CNT oculta, limpia u obliga al campo dependiente lo dice la aplicación, no la base.
- **Columnas auxiliares:** `NU_VALOR_VLDT` va siempre con valor en `_NUME` y `_TEXT`, y `NU_RIESGO_RR` siempre en `_TEXT`; `NU_ID_AVR`, nunca. Siempre llevan 0.

### El cobro (926 consultas de 870 y 844, 7 días) ✅

- **El cargo no lo crea el médico.** En 925 de 926 el cargo (`MOVI_CARGOS`) ya existía y lo hizo **otro usuario**: 672 hasta 4 horas antes y 253 más de 4 horas antes. Queda 1, hecho con la misma conexión del médico.
- ⇒ AgenIA **no crea cargo ni prestación**: guarda la historia sobre la prestación (`LABORATORIO`) existente. Si el paciente no la tiene, no se escribe y se le avisa al médico que falta la admisión.
- **El médico sí modifica esa prestación** (script 4, ver «Qué cambia en el cargo»).
- **`HIST_TEMLABO`:** una fila por consulta, con esos tres datos, el convenio, la modalidad y el grupo.
- **Diagnósticos (`R_LABO_DIAG`):** `PR` el principal, `R1`, `R2`, `R3` los relacionados; `ID_TIPO_RLAD` = 1 y riesgo 0 siempre.
- **257 de 926 consultas (28 %) no tienen cita enlazada al cargo.** Son casi todas del convenio 549 (`ONGMIGRACI`, por el código, una ONG de migrantes): modalidad de cargo 04, tarifa 21.800, cargadas por **un solo usuario**. La historia se guarda entre 1 y 5,5 días **después** del cargo. Por fuera de ese convenio casi no hay consultas sin cita ⇒ el piloto puede partir de la agenda.
- **⚠️ Para el hospital:** en ese convenio el cargo dice modalidad 04 y el médico deja 01 (intramural) en 69 de 100 consultas de la muestra (11 dicen 03 y 20 dicen 04). En el resto coinciden. El RIPS puede salir distinto según de dónde se tome.

### Qué cambia en el cargo cuando el médico guarda (script 4, D-5) ✅

824 cargos de `S39141` y `S39141-1` de 7 días: 784 con historia y 40 sin historia todavía. Se compararon los dos grupos; no se vio la sentencia.

| Dato | Antes (admisión) | Después (médico) |
|---|---|---|
| `LABORATORIO.NU_ESHI_LABO` | 0 | **2** (784 de 784) |
| `LABORATORIO.ID_ESTA_ASIS_LABO` | 0 | **1** |
| `ID_CODI_TIDI_LABO`, `ID_CODI_CAEX_LABO`, `TX_CODI_RFF_LABO` | nulos | tipo de diagnóstico, causa externa y finalidad |
| `LABORATORIO.CD_CODI_MEDI_LABO` | igual al del cargo | **el médico que atendió**: distinto del cargo en 411 de 784. `MOVI_CARGOS` conserva el original. En la historia son `CD_MED_REAL_HICL` y `CD_MED_ASIG_HICL` |
| `CITAS_MEDICAS.NU_ESTA_CIT` | 0 | **1** |
| `R_LABO_DIAG` | sin filas | los diagnósticos |

- **No cambian:** `NU_ESTA_LABO` (0), `DE_PRES_LABO` (2), `NU_DIIN_LABO` (0), `TX_NOPOS_LABO` (0), la modalidad del cargo.
- `MOVI_CARGOS.NU_ESTA_MOVI` = 2 solo aparece sin historia (13 casos): probablemente cargo anulado. AgenIA no debe escribir sobre un cargo que no esté en 1.
- ❓ La captura dirá con qué sentencia y en qué orden se hacen, y si algo más cambia.

### Reglas de cada campo (script 4, `ResultadoHI-R5.rpt`) ✅

Datos limpios: [`plantillas-reglas-real.tsv`](plantillas-reglas-real.tsv), 50 plantillas. Se une con `plantillas-campos-real.tsv` por plantilla y concepto. Es **una regla por concepto en cada plantilla**: si un campo se repite (en la 844, «Otros» tres veces; FC y peso, dos), todas las copias comparten la regla.

| Columna | Qué es | Certeza |
|---|---|---|
| `NU_OBLI_VAHI1` | Obligatorio | ✅ Contrastado con lo guardado en una semana: los obligatorios sin límite de edad ni sexo tienen fila en el 99,4-100 % de las atenciones; los no obligatorios de texto corto, en el 42 % |
| `NU_APLI_VAHI1` | Sexo: 0 todos, 1 hombres, 2 mujeres | ✅ Depuración calculada en hombres 101 + de mujeres 194 = las 295 consultas |
| `DE_TEMIN`, `DE_TEMAX` | Edad mínima y máxima en que aplica | ✅ FUM 8-50, citología 12-70 |
| `NU_LONG_VAHI2` | Largo máximo | ✅ Ningún texto guardado lo pasa |
| `NU_VALI`, `DE_TMIN`, `DE_TMAX` | 1 = se valida el rango. ❓ 2 | Pocos: 28 con valor 1 |
| `DE_VDEF_VAHI2` | Valor por defecto | ✅ 140, 72, 85 y 100 de la depuración |
| `NU_FORM_VAHI1` | Calculado | ✅ Coincide con `FORMCONC_HIST` en 870 y 844 |
| `NU_DECI_VAHI1` | Admite decimales | Por el nombre |
| `NU_ANTE_VAHI1` | ❓ Antecedente: probablemente CNT trae el valor de la historia anterior | Preguntar a un médico |
| `NU_EPIC_VAHI1`, `NU_ANTOBS_VAHI1` | ❓ Epicrisis y antecedente obstétrico | Por el nombre |

- **Obligatorios:** 36 campos en la 870 (10 solo para mujeres) y 35 conceptos en la 844. Aparte, sin regla en estas tablas pero presentes en el 100 % de las consultas: diagnóstico principal y las cinco listas de RIPS.
- **Obligatorio no impide el 0:** en la 870, 5 de 630 consultas guardaron peso y FR en 0, e IMC en 0 en 82. AgenIA no debe copiar eso: que pida el dato o deje escrito que no se tomó.
- **⚠️ Depuración de hombres:** el rango va de 0 a 100, y un hombre joven puede pasar de 100. ❓ Qué hace CNT en ese caso.
- **Listas:** las 306 de las plantillas en uso tienen sus opciones, y todo lo guardado en 30 días está entre ellas.
- **Columnas auxiliares:** `NU_VALOR_VLDT` y `NU_RIESGO_RR` van **siempre en 0** (686.243 valores): se escribe 0.

### Órdenes: lo que CNT deja fijo en consulta externa ✅

- `HIST_ORDEN.NU_TIPO_HORD`: 5 medicamentos (1.895 de 2.486), 2 laboratorio (555), 4 otros procedimientos (36). Los de medicamentos llevan «Vigente por 72 Horas» y `AE`/`AI`.
- **`HIST_PROC`** nace con estado 1 y sin prestación ni cargo (`NU_NUME_LABO_HPRO` y `NU_NUME_MOVI_HPRO` en 0): lo pone quien lo realiza.
- **`HIST_MEDI`**: 5.781 renglones; 506 ya dispensados (estado 2). `TX_SISPRO_HMED` va vacío, no nulo.
- **`HIST_REMI`**: 230 remisiones en 179 consultas: una consulta puede llevar varias.
- `HISTORIACLINICA.NU_ESTA_HICL` = 1 en 491 consultas y 492 historias con `HIST_PROC`: confirma que 1 = «tiene exámenes o procedimientos».

### Lo que falta ❓

- **Preguntas para un médico del hospital:** qué trae CNT de la consulta anterior, y qué pasa si un valor se sale del rango.
- **El orden exacto de lo que escribe CNT:** los 9 casos de la captura en `PRUEBAS`. Nadie los ha hecho: las corridas que hay solo tienen la foto inicial, y quien corre los scripts no tiene CNT instalado; hace falta alguien del hospital. El cargo de admisión debe estar hecho **antes** de la foto.

## §2.11 · Laboratorio y control de crónicos (2026-12-23)

Para [`docs/PLAN_CRONICOS.md`](../../PLAN_CRONICOS.md). Fuente: `ResultadoHI-R7.rpt` (script `sql/LABORATORIO_RESULTADOS_SOLO_LECTURA.sql`).

- **`LABO_ADMINEXAMEN`**: una fila por examen. `NU_HIST_PAC_LADEX` (documento), `CD_CODI_SER_LADEX` (código), `FE_FECHA_LADEX`, `FE_VALI_LADEX` (validación; `NULL` o 1900 = sin validar). 102.121 en 2026, 63.773 validados.
- **`LABO_DATOS_RESU`**: los valores, por `NU_AUTO_LADEX_LADR`. Sin permiso y sin pedir.
- **Un mismo examen tiene varios códigos**: el CUPS solo, con prefijo `I` y con sufijos `AD` (atención del adulto) o `HD` (programa HTA-DM), más los propios `S…`. La lista está en `cronicos.ts` del driver.
- **Control de crónicos** = `HISTORIACLINICA` con la plantilla 844. Comprobado en producción con las atenciones del servicio `S39141-1`.

**Permiso concedido el 2026-12-23:** `sql/CRONICOS_LABORATORIO_PERMISOS_ESEHSVP.sql` (4 columnas de `LABO_ADMINEXAMEN`); reversa: `sql/CRONICOS_LABORATORIO_PERMISOS_REVERSA.sql`.

`TX_ESTA_LADEX` (12 meses): `Validado` 64.323, `Recibido` 38.755, `Leido` 1; coincide con `FE_VALI_LADEX`. De junio a septiembre de 2026 solo se validó el 26 % (el resto del año, cerca del 80 %).

❓ Si «Recibido» quiere decir que la muestra se procesó, y qué pasó en esos meses.
