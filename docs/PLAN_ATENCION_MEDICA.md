# Atención médica completa en AgenIA, en espejo con CNT

> **Estado (2026-12-22):** aprobado para empezar («inicia con el plan»). **Fase 1 construida y apagada**, en commit y sin desplegar (§7.1). **Fase 2 construida en modo ensayo y apagada** (§7.2). Fase 0: el script de estructura llegó completo; llegaron las listas y el cobro; llegaron también las reglas de los campos; solo falta la captura (§3.1). Las decisiones M1-M8 están aprobadas (§6).

## 1. Qué se pide

1. Que el médico entre a su menú en AgenIA y registre la historia clínica con el 100 % de los datos que hoy ingresa en CNT.
2. Que quede en espejo: lo que se haga en AgenIA llega a CNT de forma segura, y lo que se haga en CNT queda en AgenIA.
3. Que en el consultorio el médico pueda usar solo AgenIA: atención, medicamentos, exámenes y todo lo demás.

La alta gerencia del hospital autorizó el proyecto (informado el 2026-12-22; falta el soporte escrito, §5).

## 2. Cómo está hoy

| Pieza | Estado |
|---|---|
| Citas en espejo, en los dos sentidos | En producción |
| Leer de CNT la atención terminada (diagnósticos, fórmula, exámenes, remisión, incapacidad, indicaciones) | En producción para el resumen al paciente. Solo una lista corta de campos de la plantilla; se borra a los 30 días |
| Historia clínica propia de AgenIA (`ClinicalRecord`) | Existe y es mínima: 4 textos, 6 signos vitales, diagnósticos y medicamentos en texto libre |
| Escribir una atención en CNT | No existe. `agenia_sync` solo escribe citas y pacientes nuevos |

**El formulario que ya existe.** La «Mi Agenda» del médico abre ese formulario en las citas atendidas (`DashboardClient.tsx`, `ClinicalRecordDrawer.tsx`) y deja firmar. **Esa historia no llega a CNT.** Hoy ningún médico usa AgenIA, así que no hay historias partidas (M1). Hasta la Fase 3, nadie debe firmar ahí una atención real.

## 3. Por qué primero la Fase 0

Se sabe bien cómo **leer** una atención (`MAPEO_HIS.md` §2.9). No se sabe cómo **escribirla**:

- Qué filas y contadores toca CNT al guardar. Se conocen unas 15 tablas y un procedimiento (`PA_Ins_HISTORIACLINICA`); de los demás pasos no hay evidencia.
- Qué guarda en `LABORATORIO`, que es la prestación: tiene finalidad, causa externa y **valores**. De ahí salen el cobro y los RIPS. Una fila mal hecha es una glosa.
- Todas las columnas. Del formulario se conocen las que usa el resumen, no el 100 %.
- El tipo, las opciones y la obligatoriedad de cada campo de cada plantilla.
- Cómo ve la farmacia una fórmula: 1 = formulado, 2 = dispensado, con entregas posfechadas a 30 días.

Escribir adivinando pondría en una historia clínica real datos incompletos que nadie nota: una fórmula que la farmacia no ve o una consulta que no se cobra. Por eso la escritura se construye con lo que CNT hace de verdad, fila por fila.

**Script 1 · `sql/ATENCION_CNT_ESTRUCTURA_SOLO_LECTURA.sql` (`ESEHSVP`).** Columnas, obligatorias, llaves, disparadores, código de los procedimientos, plantillas con todos sus atributos y listas desplegables. No muestra pacientes.

**Script 2 · `sql/ATENCION_CNT_CAPTURA_PRUEBAS_SOLO_LECTURA.sql` (`PRUEBAS`).** Foto antes, un médico hace **un** caso en CNT, foto después: dice qué tablas cambiaron, muestra las filas nuevas completas y las sentencias. Son 9 casos. Si aparece un paciente que no es de prueba, no muestra nada.

Lo que los scripts no ven y hay que preguntar o fotografiar: cálculos y validaciones que hace la aplicación y no la base, alertas (alergias, interacciones), y quién mira cada cosa después (farmacia, laboratorio, facturación).

### 3.1 Resultados (2026-12-22)

| Script | Estado | Qué dio |
|---|---|---|
| 1. Estructura | ✅ Completo (2.ª corrida) | Los 2.746 campos de las 31 plantillas en uso, con tipo y posición; el código de los procedimientos; no hay disparadores. Detalle: `MAPEO_HIS.md` §2.10 |
| 2. Captura, 9 casos | ❌ Solo la foto inicial | Necesita a alguien del hospital con CNT conectado a `PRUEBAS`; el script lo corre otra persona desde su SSMS |
| 3. Listas y cobro | ✅ Completo | El cargo lo hace admisión antes, no el médico: AgenIA no lo crea. Fórmulas, dependencias y valores usados de las listas. No trajo las reglas ni las opciones completas (tope de filas mal puesto) |
| 4. Reglas de los campos | ✅ Completo | Obligatorios, límites, sexo, edad y todas las opciones de 50 plantillas (`plantillas-reglas-real.tsv`); qué cambia en la prestación y en la cita cuando el médico guarda |

Con esto el formulario (Fase 2) tiene todo lo que necesita de la base. Para escribir en CNT (Fase 3) sigue faltando la captura.

## 4. El diseño

### 4.1 La plantilla manda

CNT no tiene un formulario fijo: cada plantilla (870 consulta externa, 844 crónicos…) es una lista de campos con grupo, orden y tipo. AgenIA copia esas definiciones con el agente y **dibuja el formulario a partir de ellas**. Así un campo que el hospital agregue en CNT aparece solo en AgenIA, y «100 % de los datos» se puede medir: campos de la plantilla en CNT contra campos en AgenIA.

### 4.2 Base de datos de AgenIA

- **Catálogos de CNT por clínica**: plantillas y campos, diagnósticos CIE-10, artículos, servicios/CUPS, vías, unidades, frecuencias, especialidades, causa externa, finalidad.
- **Atención**: paciente, cita, médico, servicio, plantilla, estado, número de CNT (`NU_NUME_HICL`) y versión.
- **Valores**: uno por campo de la plantilla, con su índice de CNT y su tipo (texto, memo, número, fecha).
- **Órdenes** (medicamentos con sus entregas, exámenes, remisión, incapacidad, indicaciones, interconsulta), con las mismas columnas que CNT.
- Contenido cifrado. **No** aplica la purga de 30 días del resumen: es historia clínica y su conservación la fija la Resolución 1995 de 1999 y sus reformas (M6).
- El `ClinicalRecord` actual no se borra: queda para clínicas sin CNT.

### 4.3 De AgenIA a CNT

1. El médico escribe un borrador; se guarda solo en AgenIA. A CNT no va nada a medias: CNT guarda la historia una sola vez, al terminar.
2. Al firmar, AgenIA valida lo mismo que CNT y encola la atención completa, con una huella.
3. El agente la escribe en CNT en **una sola transacción**: entra todo o no entra nada. Usa los procedimientos de CNT donde existan, pero sin confiar en su respuesta: varios dicen «bien» aunque fallen (`MAPEO_HIS.md` §2.10).
   **El cargo no lo crea AgenIA:** la historia se guarda sobre la prestación que ya hizo admisión. Si no existe o está anulado, no se escribe y el médico ve que falta la admisión. Sí actualiza la prestación y la cita como lo hace CNT (`MAPEO_HIS.md` §2.10).
4. **Nunca dos veces.** El agente anota la llave de AgenIA en la base `AGENIA_SYNC` dentro de la misma transacción; un reintento encuentra la anotación y no repite.
5. **Lee de vuelta** lo que escribió y lo compara campo por campo con la huella. Solo entonces la pantalla dice «Guardada en CNT n.º …».
6. Si falla, el médico lo ve de inmediato y el caso va a la Bandeja con alerta. La pantalla nunca dice que quedó si no quedó.
7. Antes de escribir, el agente comprueba que la estructura de las tablas sea la certificada. Si CNT entregó una versión que la cambió, **deja de escribir** y avisa.

### 4.4 De CNT a AgenIA

Se amplía el lector que ya funciona: toda la plantilla y todas las atenciones del paciente, no la lista corta. CNT no marca las correcciones: se relee por huella, como hoy. Una historia firmada no se pisa: una corrección crea otra versión. La atención que escribió AgenIA se reconoce por su número y no se duplica.

### 4.5 La pantalla del médico

Las consultas sin cita son casi todas de un convenio de jornadas (549), con cargos hechos en bloque: el piloto parte de la agenda y ese convenio queda para después.

`Mi Agenda` → paciente → **Atender**: a la izquierda sus antecedentes e historias anteriores; al centro la plantilla; a la derecha diagnósticos y órdenes, con buscador en los catálogos de CNT. Al firmar, los documentos en PDF que el médico imprime hoy (historia y remisión). El motor de documentos ya existe.

### 4.6 Si se cae la conexión

El agente ha estado sin latido hasta 4 horas. El médico puede seguir escribiendo y firmar; la atención queda «Pendiente de llegar a CNT», visible. Pero la farmacia y el laboratorio trabajan con CNT: no verán la orden hasta que llegue. La pantalla lo dice y ofrece imprimir. CNT sigue siendo el plan de contingencia.

## 5. Lo que no es código

- **Contrato con CNT.** La autorización de la gerencia cubre al hospital, no al proveedor. La propuesta G-4644 para 2027 excluye del soporte la «alteración directa de datos sin indicación expresa de CNT» (§2.4). Escribir historias clínicas y prestaciones es mucho más que escribir citas. La propuesta **vence el 31 de diciembre de 2026**: es el momento de incluir la integración, y de pedir a CNT un método oficial de escritura o el diccionario de datos.
- **Autorización por escrito** de la gerencia, que nombre historia clínica, fórmula y órdenes, y aprobación del comité de historias clínicas.
- **Firma del médico:** cada médico entra con su propio usuario. CNT registra quién escribió por su sesión (`CONEXIONES`); hay que acordar cómo queda lo escrito desde AgenIA (M4).
- **Contrato de datos** entre AgenIA y el hospital: hoy cubre citas. Una historia clínica es dato sensible.

## 6. Decisiones aprobadas (2026-12-22)

El usuario aprobó M2-M8 tal como se recomendaron. La M6 (conservación) y la M4 (con qué identidad queda) deben ir también en la autorización escrita del hospital (§5).

| # | Decisión | Lo aprobado |
|---|---|---|
| M1 | El formulario actual, que no llega a CNT | ✅ Resuelta (2026-12-22): se queda como está. Nadie usa AgenIA para atender |
| M2 | ¿Quién manda si los dos cambian lo mismo? | Una historia firmada no se cambia en ninguno: se agrega una nota |
| M3 | Alcance inicial | Consulta externa: plantillas 870 y 844. Urgencias, hospitalización, odontología y enfermería, después |
| M4 | Con qué identidad queda en CNT | El código del médico que atiende, más una marca de que vino de AgenIA |
| M5 | Cómo se escribe | Procedimientos de CNT donde existan; `INSERT` solo donde CNT también lo haga |
| M6 | Conservación en AgenIA | La de la historia clínica, cifrada, con registro de cada consulta |
| M7 | Medicamentos | Solo artículos del catálogo o externos, como en CNT; dosis escrita por el médico |
| M8 | Encendido | Nace apagado, por médico |

## 7. Fases

| Fase | Qué queda | Depende de |
|---|---|---|
| **0. Descubrir** | Mapa de escritura completo en `MAPEO_HIS.md` | El hospital corre los scripts (§3.1) |
| **1. CNT → AgenIA** | El médico ve en AgenIA la historia completa del paciente. Solo lectura. **Construida, apagada (§7.1)** | Desplegar y encender. Los permisos de lectura ya están concedidos |
| **2. Formulario** | El médico registra en AgenIA el 100 % de la plantilla y las órdenes, en modo ensayo: no vale como historia. **Construida, apagada (§7.2)** | Desplegar, correr el permiso de los medicamentos y elegir al médico |
| **3. AgenIA → CNT en `PRUEBAS`** | Los 9 casos hechos en AgenIA dejan las mismas filas que hechos en CNT; farmacia, laboratorio y facturación los ven igual | Fases 1 y 2, permiso de escritura en `PRUEBAS` |
| **4. Piloto** | Un médico, una jornada, en `ESEHSVP`; cada historia se compara | Fase 3 aprobada por el hospital, §5 resuelto |
| **5. Consultorio completo** | Los demás médicos y plantillas | Piloto sin diferencias |

**La prueba que cierra la Fase 3** es la que pide el requisito: el mismo caso por los dos caminos y la comparación de las filas con el script 2. Si solo cambian los números consecutivos, las horas y la marca de origen, son iguales.

### 7.1 Fase 1: qué se construyó

- **De quién:** pacientes con cita vigente en AgenIA entre ayer y tres días adelante. Las 200 historias más recientes de cada uno, de todo tipo (consulta, evolución, nota de enfermería, procedimiento, urgencias).
- **Qué:** todos los campos de la plantilla, diagnósticos, medicamentos, exámenes, remisiones con el caso clínico, incapacidades, interconsultas e indicaciones.
- **Cuándo:** la primera vez; luego cada 12 horas y dos horas después de la cita. Si el médico corrige en CNT, AgenIA guarda la versión nueva y conserva la anterior. Se releen los últimos 7 días: una corrección a una historia más vieja no se ve.
- **Quién la ve:** solo el médico de la cita, hasta 30 días después de ella. Cada consulta queda anotada, sin contenido.
- **Encendido:** Espejo → Resumen de la atención → «Historia clínica para los médicos». Nace apagado.
- **Permisos:** no pide nuevos. Usa columnas ya concedidas en `HISTORIA_CLINICA_PERMISOS_LECTURA_ESEHSVP.sql`.

**Lo que esta fase NO trae** (no es todavía el 100 %):

- Los gráficos de la plantilla (`DATOS_PLANTILLA_GRAF`) y las columnas auxiliares de los campos (`NU_ID_AVR`, `NU_VALOR_VLDT`, `NU_RIESGO_RR`). Faltan permiso y saber qué significan.
- Los medicamentos anulados y los informes del laboratorio (§7.3).
- Las casillas como casillas. Ya se sabe que en una casilla 0 es «sin marcar» y que en un número puede ser «sin llenar», pero la pantalla todavía los muestra juntos y aparte: el agente no lee el tipo del campo (`CONCEPTO_HIST.NU_TIPO_COHI`, sin permiso).

**Orden de despliegue:** migración `20261222120000_historia_clinica_hospital` → API → agente → web. Después se enciende.

### 7.2 Fase 2: qué se construyó (modo ensayo)

- **El formulario:** los 100 campos de la 870 y los 175 de la 844, en el orden de CNT, con sus obligatorios, opciones, límites y cálculos. Más medicamentos, exámenes, remisiones, interconsultas, incapacidad e indicaciones.
- **No sale de AgenIA:** no escribe en CNT, no cambia la cita y no le avisa a nadie. La pantalla lo dice arriba siempre.
- **Encendido por médico (M8):** Espejo → Resumen de la atención → «Atención médica en AgenIA (ensayo)». Nace vacío.
- **Buscadores:** diagnósticos, servicios y especialidades con permisos ya concedidos. Los medicamentos usan `sql/ATENCION_CATALOGOS_PERMISOS_ESEHSVP.sql` (tres columnas de `ARTICULO`, solo lectura, con reversa; corrido el 2026-12-22). El agente deja por fuera los artículos del almacén, que CNT guarda en la misma tabla (`MAPEO_HIS.md` §2.10).

**Lo que NO tiene todavía:**

- Las plantillas son una copia fija del 2026-12-22, no las lee el agente (§4.1). Un cambio del hospital en CNT no aparece solo.
- No trae nada de la consulta anterior. Falta que un médico diga qué campos trae CNT ya llenos.
- Un valor fuera del rango del hospital es solo un aviso. Falta saber qué hace CNT.
- La prioridad de la remisión se guarda en palabras: falta confirmar qué significa cada código de CNT.
- Los buscadores muestran también lo que el hospital tenga inactivo: falta confirmar qué valor lo marca.
- La lista de familias del cruce de alergias (§7.3) no la ha revisado un médico ni un químico farmacéutico.
- No imprime: los documentos salen de CNT.

**Qué probar con el médico:** que haga en AgenIA la misma consulta que acaba de hacer en CNT, y anote qué campo falta, sobra o cambia de sitio, y cuánto se demora.

**Orden de despliegue:** migración `20261222180000_atencion_medica_ensayo` → API → agente → web. Después se elige al médico.

### 7.3 Alergias y resultados de exámenes (2026-12-22)

**Construido, sin permisos nuevos ni cambios en el agente:** salen de la historia que ya se trae. El médico ve lo escrito sobre alergias y los exámenes que copiaron en consultas anteriores, y un aviso al formular algo que choque. Detalle: `AGENIA.md` §5.10.

**Lo que falta, y de qué depende:** el informe del laboratorio. **Corrección del 2026-12-23:** aquí decía que en CNT casi no había resultados. Sí los hay; la tabla que se había mirado (`RESULTADOS1`) es la vieja. `ResultadoHI-R7.rpt` mostró:

- `LABO_ADMINEXAMEN`: cada examen del laboratorio, con paciente, fecha y validación. 102.121 en 2026, 63.773 validados.
- `LABO_DATOS_RESU`: los valores, unos 6 millones. No tiene fecha propia: hay que unirla con la anterior por `NU_AUTO_LADEX_LADR`.
- `HIST_PROCINTER`: la interpretación del médico sobre cada examen, sin permiso de lectura.

El permiso de las **fechas** ya está escrito para el seguimiento de crónicos (`PLAN_CRONICOS.md` §3). Mostrarle al médico los **valores** necesita otro sobre `LABO_DATOS_RESU` y los nombres de los analitos (`LABO_ANALITO`); no se ha pedido.

### 7.4 Asistente de IA: dictado y análisis (2026-12-23)

**Construido.** El médico dicta o escribe y se llenan los campos de la plantilla, los diagnósticos y las órdenes; y conversa con la IA sobre el caso. La IA propone y el médico decide: no guarda, no firma y no pisa lo escrito. Nada clínico se deduce; lo único que propone sin que se diga son los datos administrativos de los RIPS, y quedan por revisar. Detalle técnico: `AGENIA.md` §5.10.

**Lo que falta antes de usarlo con pacientes:**

- **La cuenta de IA.** Confirmar que es de pago y que el proveedor no usa los datos para entrenar. Son datos de salud (Ley 1581) y van a un tercero fuera del país: el hospital debe autorizarlo y la política de datos debe nombrarlo.
- **Probar con la IA de verdad.** Las pruebas usaron respuestas simuladas. Falta ver con dictados inventados qué tan bien transcribe el acento, los medicamentos y las cifras, y si el proveedor recibe bien el audio del navegador.
- **Que un médico califique los análisis** en casos inventados antes de confiar en ellos.
- La conversación no queda guardada. Si el hospital quiere rastro de qué sugirió la IA, hay que decidirlo aparte.

### 7.5 Aviso de paciente crónico (2026-12-23)

Arriba de la atención: enfermedad, control, exámenes que tiene o le faltan y tratamiento que trae. Reglas y lo que falta confirmar: `docs/PLAN_CRONICOS.md` §6.

## 8. Riesgos

| Riesgo | Qué lo contiene |
|---|---|
| Una versión de CNT cambia las tablas (hay entregas semanales) | Comprobación de estructura antes de escribir (§4.3.7) |
| Fórmula que la farmacia no ve | Caso 2 de la Fase 3, revisado con farmacia |
| Atención que no se factura o RIPS malos | Casos 1 y 4, revisados con facturación |
| Historia duplicada por un reintento | Llave en la misma transacción (§4.3.4) |
| CNT niega el soporte | §5, antes del 31 de diciembre |
