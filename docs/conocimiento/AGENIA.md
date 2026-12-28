# AgenIA — Base de conocimiento del sistema

> **Qué es este archivo.** La descripción completa y vigente de lo que hace AgenIA: cada pantalla del panel, el asistente virtual de los pacientes, la conexión con el hospital, los procesos automáticos, la seguridad y la arquitectura. Es la fuente única: el **Centro de ayuda** del panel (`/dashboard/soporte/ayuda`) se arma exclusivamente con la Parte 1 de este archivo, y el resto sirve para que cualquier persona (o asistente de IA) entienda el sistema sin leer el código.
>
> **Regla obligatoria.** Todo ajuste o mejora del sistema actualiza este archivo **en el mismo commit**: lo que cambió en la pantalla o en el comportamiento, y una línea en la [bitácora](#parte-3--bitácora-de-cambios). Lo vigilan el gancho `commit-msg` del repositorio y el CI. Cómo editarlo y el formato de la Parte 1: [README.md](README.md) de esta carpeta.

**Última actualización:** 2026-12-27

## Contenido

- **Parte 1 · Centro de ayuda** — lo que lee la página de ayuda, opción por opción del menú del administrador, más el glosario.
- **Parte 2 · Cómo funciona AgenIA** — roles, asistente virtual, recordatorios, conexión con el hospital, procesos automáticos, monitoreo, seguridad, arquitectura, configuración y limitaciones conocidas.
- **Parte 3 · Bitácora de cambios** — qué cambió en el sistema y cuándo.

---

# Parte 1 · Centro de ayuda

Todo lo que va entre las marcas `AYUDA:INICIO` y `AYUDA:FIN` lo muestra la página de ayuda tal cual: una edición aquí cambia la página en el siguiente despliegue (en desarrollo, al recargar). El texto se muestra sin formato: no uses negritas ni enlaces dentro de los párrafos. El formato de cada pieza está en el [README](README.md#formato-de-la-parte-1).

<!-- AYUDA:INICIO -->

## Portada

- **Presentación:** Cada opción del menú explicada paso a paso. Escribe lo que necesitas hacer o lo que está pasando: el buscador entiende palabras sin tilde, errores de tipeo y sinónimos (turno, cupo, slot…).
- **Búsquedas frecuentes:** Abrir cupos, Cargar el padrón, Cambiar contraseña, El bot no responde, Cita que no llegó al hospital, Paciente dice que agendó, Plantillas de WhatsApp, Recordatorios
- **Glosario destacado:** HIS, espejo, cupo, padrón, régimen, plantilla, BSUID

## Categoría: Para empezar {#inicio}

El orden recomendado para dejar lista la clínica, la rutina de cada día y cómo está organizado el menú.

### 🚀 Primeros pasos {#primeros-pasos}

- **Resumen:** El orden recomendado para dejar lista la clínica, de la conexión del asistente a la primera cita, y la rutina de cada día.
- **Relacionados:** [Configuración](#configuracion), [Servicios de salud](#servicios), [Médicos](#medicos), [Agendas y cupos](#agenda), [Padrón EPS](#padron), [Glosario](#glosario)
- **Palabras clave:** empezar, inicio, comenzar, configurar clínica, nuevo, onboarding, tutorial, orden, checklist, rutina, menú, grupos, dónde está, no encuentro, nombre nuevo, celular

#### Para qué sirve

Si estás empezando como administrador, aquí ves qué configurar primero y por qué importa el orden: cada paso usa lo que creaste en el anterior. Un médico necesita un servicio, un cupo necesita un médico, el padrón necesita las EPS y el asistente no puede ofrecer nada sin cupos libres.

#### Paso a paso

##### Poner en marcha la clínica, de cero a la primera cita

1. Configuración › Canales e IA: conecta el proveedor de inteligencia artificial y el canal de WhatsApp (y Telegram si lo vas a usar). Pulsa «Probar Servicio» para confirmar que responden.
2. Configuración › Nombre, tono y voz: dale nombre y tono al asistente. En Qué puede hacer el asistente decide qué puede hacer el paciente (agendar, cancelar, cambiar la fecha) y en Recordatorios enciéndelos.
3. Configuración › Base de conocimiento: escribe horarios, dirección, tarifas, EPS con convenio y teléfonos. Es lo único que el asistente responderá sobre la clínica.
4. Servicios de salud: crea las especialidades que se podrán agendar.
5. Aseguradoras (EPS): crea las EPS con las que la clínica tiene convenio.
6. Médicos: crea a cada médico y asígnale su servicio.
7. Agendas y cupos: abre los cupos de cada médico. Si la clínica está conectada al sistema del hospital con la agenda en modo ON, los cupos llegan solos del hospital.
8. Padrón EPS: carga el listado de afiliados de cada EPS para que puedan agendar por su EPS.
9. Usuarios: crea las cuentas del personal (agentes de reservas, médicos y otros administradores).
10. Haz una prueba: escríbele al asistente por WhatsApp, agenda una cita y comprueba que aparece en Visión General.

> 💡 Puedes volver a cualquier paso después; el orden solo evita que una pantalla te pida algo que todavía no existe.

##### La rutina diaria del administrador

1. Visión General: revisa las citas del día y marca quién asistió.
2. Bandeja de sincronización (si tu clínica está conectada al hospital): atiende las citas que el hospital todavía no tiene, empezando por las críticas.
3. Solicitudes de más citas y Solicitudes de alta: revisa los pedidos de los pacientes; el número rojo del menú dice cuántos esperan.
4. Caja Negra (Auditoría): contacta a los pacientes que intentaron agendar y no pudieron, empezando por los «Recuperables» y las posibles emergencias.
5. Canales en vivo: mira si sube «Con problema» o «Escribieron y no agendaron», y cuál es el motivo de fallo principal.

> 💡 Los pasos 2 a 4 son el grupo «Operación diaria» del menú, y también las tarjetas de arriba de la Visión General.

#### Preguntas frecuentes

##### ¿Puedo saltarme pasos?

Puedes, pero algunas cosas no van a funcionar: sin servicio no se puede crear el médico; sin médico no hay cupos; sin cupos el asistente responde que no hay agenda; sin EPS activas no se puede cargar el padrón.

##### ¿Cómo está organizado el menú?

En cinco grupos, en el orden en que se trabaja. Operación diaria: Bandeja de sincronización, Solicitudes de más citas, Solicitudes de alta, Caja Negra y Rastreo de paciente. Comunicación con pacientes: Mensajes masivos, Avisos masivos y Envíos de documentos. Agenda y catálogos: Agendas y cupos, Médicos, Servicios de salud, Aseguradoras (EPS) y Padrón EPS. Indicadores: Analíticas, Canales en vivo y Encuestas. Administración: Configuración, Usuarios y Espejo con el HIS. Arriba va la Visión General y al pie, Soporte y ayuda. Bandeja de sincronización, Avisos masivos, Envíos de documentos y Espejo con el HIS solo aparecen si la clínica está conectada al sistema del hospital. La opción en la que estás queda resaltada, y el número rojo dice cuántas cosas esperan. En el celular, el menú se abre con el botón «☰ Menú» del encabezado. Estos mismos grupos son las categorías de esta ayuda.

##### No encuentro una opción del menú que antes tenía otro nombre

Algunas opciones cambiaron de nombre, sin cambiar lo que hacen: Agendas (Slots) ahora es Agendas y cupos, Encuestas (CSAT) es Encuestas, Padrón EPS (Altas) es Padrón EPS, Analíticas de Negocio es Analíticas y Soporte es Soporte y ayuda. Límite de citas ya no está en el menú: pasó a Configuración › Qué puede hacer el asistente. Si no encuentras algo, escríbelo en el buscador de esta ayuda: también entiende los nombres de antes.

##### ¿Quién puede ver esta ayuda?

Por ahora, solo el Administrador del Hospital, que es el rol que ve todas las opciones del menú. Se abre desde el botón «Ayuda» de la página de Soporte y ayuda.

##### ¿Cómo pruebo el asistente sin molestar a un paciente real?

Escríbele desde tu propio WhatsApp al número de la clínica y sigue el flujo como lo haría un paciente. Luego anula la cita de prueba desde Visión General con «Anular y Liberar» para que el cupo quede libre.

### 📋 Visión General {#vision-general}

- **Ruta:** `/dashboard`
- **Resumen:** El tablero central con las citas de la clínica desde hoy (las anteriores, eligiendo fechas): filtrarlas, marcar asistencia, enviar recordatorios y anular.
- **Relacionados:** [Agendas y cupos](#agenda), [Configuración](#configuracion), [Rastreo de paciente](#rastreo), [Canales en vivo](#canales)
- **Palabras clave:** inicio, tablero, dashboard, panel principal, citas del día, lista de citas, asistencia, inasistencia, no show, filtrar citas, citas anteriores, citas pasadas, página lenta

#### Para qué sirve

Es la primera pantalla al entrar. Arriba tienes una tarjeta por cada opción de Operación diaria, con el número rojo de lo que espera, y, debajo, la tabla con las citas de la clínica desde hoy, ordenadas por fecha y hora. Muestra hasta 500 citas; si hay más, lo avisa. En cada fila ves el horario, el servicio y la EPS, el paciente, el médico, el estado y lo que puedes hacer con esa cita.

#### Paso a paso

##### Encontrar las citas de un día, un médico o una EPS

1. Sin fechas, la tabla muestra las citas desde hoy. Para ver citas anteriores, en «Filtros Activos» elige una fecha inicial; puedes elegir también la final. Solo con una fecha final: si ya pasó, ves las citas hasta ese día; si no, de hoy hasta ese día.
2. Si quieres, elige un médico en «Todos los Médicos» y una EPS en «Todas las EPS (Convenios)».
3. La tabla se actualiza sola al cambiar cada filtro.
4. Para quitar un filtro, vuelve a «Todos…» o borra la fecha. Sin fecha inicial, la tabla vuelve a arrancar hoy.

> 💡 Los filtros quedan en la dirección de la página: puedes guardarla en favoritos o compartirla con otro administrador.

##### Marcar si el paciente asistió

1. Busca la cita (debe estar vigente).
2. En la columna «Estado y Asistencia», cambia «En Espera» por «✅ Asistió» o «❌ Ausente».
3. Se guarda al instante y la etiqueta de la cita pasa a «ATENDIDA» o «NO ASISTIÓ». Queda constancia de quién la marcó y cuándo.

> 💡 Las citas con la insignia «🏥 Hospital» no se marcan aquí: su asistencia la registra el hospital en su sistema y AgenIA solo la muestra.

##### Enviar un recordatorio manual

1. En la columna «Acción» de una cita vigente, pulsa «Recordar por WhatsApp» (o «por Telegram»: el botón nombra el canal por el que de verdad saldrá).
2. Espera el aviso verde «Recordatorio manual enviado con éxito».
3. Si ya se había enviado, el botón dice «Reenviar recordatorio». Pasa el cursor por encima para ver cuándo salió el anterior.

> 💡 El botón manual funciona aunque los recordatorios automáticos estén apagados en Configuración. Queda constancia de quién lo pidió y de si salió o no.

##### Anular (cancelar) una cita y liberar el cupo

1. Pulsa «Anular y Liberar» en la fila de la cita.
2. Confirma el mensaje.
3. La cita queda CANCELADA y el cupo vuelve a estar libre para que otro paciente lo tome con el asistente.

> 💡 Queda constancia de quién la anuló y cuándo. Anular no le escribe al paciente: si hace falta, avísale tú. Si la clínica está conectada al hospital, la cancelación también se envía al sistema del hospital.

#### Qué ves en la pantalla

- **Operación diaria:** Una tarjeta por cada opción de ese grupo del menú (para el Agente de Reservas, también Agendamiento). Un número rojo indica cosas pendientes (por ejemplo, en la Bandeja de sincronización). Las demás opciones están en el menú.
- **Horario Slot:** Fecha de la cita y hora de inicio y de fin, en hora de Colombia.
- **Estudio/EPS:** El servicio de la cita y, si la hay, la EPS con la que se agendó.
- **Paciente:** Nombre completo y documento (DNI) del paciente.
- **Insignias de origen:** «🤖 AI Bot»: agendada por WhatsApp. «✈️ Bot Telegram»: por Telegram. «👤 Manual»: por el personal. «🏥 Hospital»: agendada en el sistema del hospital.
- **Estados:** SCHEDULED: vigente. ATENDIDA: asistió. NO ASISTIÓ: no llegó. CANCELADA: anulada por el paciente, el personal o el hospital.
- **Anular y Liberar:** Cancela la cita y deja el cupo libre. No aparece en citas ya atendidas.

#### Preguntas frecuentes

##### ¿Por qué no puedo marcar la asistencia de algunas citas?

Porque son citas del hospital (insignia «🏥 Hospital»). La asistencia de esas citas la registra el hospital en su sistema y AgenIA la refleja tal cual.

##### ¿Por qué no veo las citas de días anteriores?

Porque, para que cargue rápido, la tabla arranca hoy. Elige una fecha inicial en «Filtros Activos» y verás desde ese día.

##### ¿Se puede deshacer una anulación?

No. Si fue un error, el cupo ya quedó libre: pídele al paciente que vuelva a agendar con el asistente, o que un Agente de Reservas lo agende desde su panel.

##### ¿Qué diferencia hay entre «Recordar» y los recordatorios automáticos?

Los automáticos salen solos antes de cada cita si están encendidos en Configuración › Recordatorios. «Recordar» lo envías tú en el momento, por ejemplo cuando el paciente pidió que le reenvíen los datos. Una cita que el paciente se agenda por el chat con un día y medio o menos de anticipación (por ejemplo, hoy para mañana) no recibe el automático: la confirmación del chat acaba de decirle lo mismo. Con más anticipación sí lo recibe, nunca antes de 12 horas después de la confirmación; por ejemplo, la agendada el sábado para el martes lo recibe el día anterior. Ningún automático sale de noche: todos salen de 7:00 a. m. a 8:00 p. m. (hasta el 13 de noviembre de 2026, los de las citas del sábado que agendó el hospital salían el viernes pasada la medianoche). «Recordar» sí le llega siempre.

#### Si algo no sale bien

##### Sale «No se encontraron citas bajo esos filtros».

Revisa que la fecha final no sea anterior a la inicial y vuelve a «Todos los Médicos» y «Todas las EPS». Si sigue vacío, no hay citas en ese periodo.

##### Sale «Se muestran las primeras 500 citas».

Hay más citas que las que caben en la tabla. Acota con las fechas, el médico o la EPS. Para buscar a un paciente en particular, usa Rastreo de paciente.

##### El recordatorio falla con «no tiene número de WhatsApp registrado».

Ese paciente no tiene un WhatsApp guardado. Contáctalo por otro medio.

##### El recordatorio por WhatsApp no sale y el paciente no ha escrito hace más de un día.

Fuera de las 24 horas siguientes al último mensaje del paciente, WhatsApp solo deja enviar plantillas aprobadas. Configura la plantilla «Recordatorio de cita» en Configuración › Canales e IA › Plantillas de WhatsApp.

### 🛟 Soporte y ayuda {#soporte}

- **Ruta:** `/dashboard/soporte`
- **Resumen:** Reporta una falla o haz una solicitud al equipo técnico de AgenIA, desde el panel o por Telegram, y sigue su estado.
- **Relacionados:** [Primeros pasos](#primeros-pasos), [Glosario](#glosario)
- **Palabras clave:** ticket, caso, número de caso, ayuda, reportar, falla, error, bug, incidente, mesa de ayuda, contactar soporte, equipo técnico, chat, celular, bot, prioridad, urgente, aviso, notificación, reabrir, sigue pasando

#### Para qué sirve

Cuando algo no funciona como esperas o necesitas un cambio que no puedes hacer desde el panel, abres una solicitud. El equipo técnico la toma, la atiende y te deja una respuesta. Desde esta misma página entras a este centro de ayuda con el botón «Ayuda».

#### Paso a paso

##### Reportar una falla o hacer una solicitud

1. Pulsa «Reportar Falla / Nueva Solicitud».
2. Escribe un título claro (mínimo 5 caracteres), por ejemplo «No puedo cargar la agenda del Dr. Pérez».
3. En «Detalles del problema» (mínimo 15 caracteres), cuenta qué esperabas, qué pasó, los pasos para repetirlo y el mensaje de error si hubo.
4. Pulsa «Enviar solicitud».

> 💡 Mientras más detalle, más rápida la atención. Antes de escribir, busca aquí en la ayuda: quizá la respuesta ya está.

##### Seguir una solicitud

1. Mira las cifras de arriba: Abiertas, En atención y Solucionadas.
2. Cada tarjeta muestra su número (por ejemplo #58), su estado y cuándo la reportaste.
3. Si la abriste por Telegram, es de prioridad alta o la reabriste, lo dice en la tarjeta, junto con lo que le agregaste después.
4. Cuando está solucionada, aparece la «Respuesta del equipo de soporte».
5. Pulsa «Ver detalles completos» para leer todo lo que escribiste.

> 💡 Si alguna vez conversaste con el asistente de Telegram, también te escribe por ahí cuando tomen tu solicitud y cuando quede solucionada, aunque la hayas reportado desde aquí.

##### Hablar con el asistente por Telegram

1. En la tarjeta «Asistente de soporte en Telegram», pulsa «Generar código».
2. En Telegram, escríbele al bot que indica la tarjeta los 6 dígitos del código, o escanea el QR con el celular.
3. El asistente confirma con qué usuario quedó la conversación. Si no fuiste tú, escribe /salir.
4. Escríbele tu pregunta como se la harías a una persona. Si mandas varios mensajes seguidos, te los responde juntos.
5. Si la respuesta te sirvió, pulsa «Me sirvió»; si no, pulsa «No, abrir un caso» y el asistente arma el caso con lo que le contaste.
6. Para terminar, escribe /salir o pulsa «Cerrar» en la tarjeta. Si pasan 30 minutos sin mensajes, la conversación se cierra sola.

> 💡 Cada conversación necesita un código nuevo. El código sirve una sola vez, vence a los 10 minutos y, si generas otro, el anterior deja de servir.

##### Reportar una falla por Telegram

1. Cuéntale al asistente qué pasa, o escribe /nuevo y luego cuéntaselo.
2. Si le falta algo para entenderlo (en qué pantalla, desde cuándo, a quién afecta), te lo pregunta: como mucho dos cosas a la vez.
3. Te muestra el caso que abriría: título, prioridad, pantalla y detalle.
4. Pulsa «Sí, ábrelo» o escribe «sí» para abrirlo. Con «Corregir algo» le dices qué cambia, y con «No, gracias» no abre nada.
5. Te dice el número del caso (por ejemplo #58) y cuándo lo verá el equipo técnico. El caso aparece aquí en Soporte y ayuda con la etiqueta «Por Telegram».

> 💡 El asistente nunca abre un caso sin tu «sí». Si la conversación se cierra con un caso sin confirmar, te lo ofrece de nuevo la próxima vez que entres, durante 24 horas.

##### Ver cómo van tus casos y agregarles algo por Telegram

1. Escribe /casos para ver tus casos abiertos y los solucionados del último mes, o pregúntale «¿cómo va mi caso?».
2. Para agregarle algo a un caso, cuéntaselo y dile cuál, por ejemplo «agrégale al #58 que también pasa con el Dr. Ruiz».
3. El asistente te pregunta si lo agrega. Pulsa «Sí, agrégalo» y el equipo técnico lo ve en el caso.

##### Recibir por Telegram los avisos de tus casos

1. Los avisos llegan a la cuenta de Telegram con la que conversaste por última vez con el asistente, también los de lo que reportes desde el panel.
2. Cuando el equipo técnico toma tu caso, te escribe: «👀 El equipo técnico ya está trabajando en tu caso #58».
3. Cuando queda resuelto, te pregunta si quedó bien, con los botones «Sí, gracias», «No, sigue pasando» y «Ver la respuesta».
4. Si no tienes una conversación abierta, «Ver la respuesta» y «No, sigue pasando» te piden un código nuevo; apenas lo escribes, el asistente lo hace.
5. «No, sigue pasando» reabre el caso, le avisa al equipo técnico y te pide contar qué sigue pasando para agregarlo al caso.
6. Para dejar de recibirlos, pulsa «Dejar de recibir avisos» en la tarjeta «Asistente de soporte en Telegram». Con «Recibir avisos» vuelven.

> 💡 Sin una conversación abierta, el aviso de resuelto no trae la respuesta del equipo, porque puede mencionar datos: la ves con «Ver la respuesta» después del código, o aquí en Soporte y ayuda.

#### Qué ves en la pantalla

- **Abierto:** Nadie la ha tomado todavía.
- **En atención:** Alguien del equipo técnico la está trabajando (con la hora en que empezó).
- **Solucionada:** Resuelta, con la respuesta del equipo.
- **#58:** El número del caso. El asistente de Telegram y el equipo técnico lo nombran así.
- **Prioridad alta:** El caso frena la atención de pacientes. Solo la tienen los casos abiertos por Telegram, y la ves antes de confirmar.
- **Por Telegram:** El caso se abrió con el asistente de Telegram.
- **Lo que agregaste después:** Lo que le sumaste al caso desde el asistente, con su fecha.
- **Reabierto:** Después de resuelto, dijiste que sigue pasando y el caso volvió a abrirse.
- **Avisos de tus casos:** En la tarjeta del asistente, a qué cuenta de Telegram te llegan los avisos, con el botón «Dejar de recibir avisos».
- **Ayuda:** Abre este centro de ayuda.
- **Asistente de soporte en Telegram:** Genera el código para conversar con el asistente y muestra si tienes una conversación abierta. Aparece solo cuando el equipo de AgenIA activó el asistente.

#### Preguntas frecuentes

##### ¿Quién ve mis solicitudes?

Tú y el equipo técnico de AgenIA.

##### ¿Quién ve lo que le escribo al asistente de Telegram?

El equipo técnico de AgenIA puede leer tus conversaciones con el asistente para atender tus casos y mejorar sus respuestas. Se guardan 180 días, y cada vez que alguien del equipo abre una, queda registrado. No le escribas al asistente datos de pacientes que no hagan falta.

##### ¿Puedo agregar algo a una solicitud ya enviada?

Sí, con el asistente de Telegram: cuéntale lo que falta y dile a qué caso, por ejemplo «agrégale al #58 que también pasa con el Dr. Ruiz». Te pregunta antes de agregarlo, y en la tarjeta aparece como «Lo que agregaste después». Solo se puede con tus casos que no estén solucionados. Desde el panel todavía no se puede: abre otra solicitud y menciona el número de la anterior en el título.

##### ¿Por qué el asistente de Telegram me pide un código cada vez?

Para que solo el personal de la clínica converse con él, y para que un celular perdido o una cuenta de Telegram ajena no conserven el acceso. El código solo lo ves tú en el panel: nunca lo compartas, nadie de AgenIA te lo va a pedir.

##### ¿Qué puede hacer el asistente de Telegram?

Responde tus dudas sobre AgenIA con este manual y con la configuración de tu clínica, usando la inteligencia artificial de tu clínica. Si tu clínica no tiene IA o falla, te muestra lo más parecido del manual. Te explica lo que puedes hacer con tu rol; lo de otro rol te dice quién lo hace. Además abre casos (siempre con tu «sí»), te muestra los tuyos con /casos, les agrega lo que le cuentes y te avisa si el equipo técnico ya está atendiendo una falla general, como WhatsApp caído o recordatorios que no salen. Escribe /ayuda para ver sus comandos.

##### ¿Me avisan cuando atiendan mi solicitud?

Sí, por Telegram, si alguna vez conversaste con el asistente y no apagaste los avisos: te escribe cuando el equipo técnico la toma y cuando queda resuelta. Si nunca conversaste con él, mira el estado aquí en Soporte y ayuda.

##### Me dicen que quedó resuelto, pero sigue pasando. ¿Qué hago?

En el aviso de resuelto, pulsa «No, sigue pasando»: el caso se reabre, el equipo técnico se entera y el asistente te pide contar qué sigue pasando. Se puede hasta 7 días después de resuelto. Después de eso, repórtalo de nuevo con /nuevo o con «Reportar Falla / Nueva Solicitud», y menciona el número del caso anterior.

##### ¿Cuándo un caso es de prioridad alta?

Cuando frena la atención de pacientes: nadie puede agendar, el asistente de los pacientes no responde, no salen los recordatorios, las citas no llegan al hospital o el sistema no carga. El asistente la propone según lo que le cuentas y la ves en el caso antes de confirmar. Los casos de prioridad alta salen primero en la lista del equipo técnico.

#### Si algo no sale bien

##### Sale «Revisa el formulario».

El título necesita al menos 5 caracteres y los detalles al menos 15.

##### Sale «No se pudieron cargar tus solicitudes».

Recarga la página en un momento.

##### El asistente dice «Ese código no es válido o ya venció».

Genera uno nuevo con «Generar código»: cada código sirve una sola vez y vence a los 10 minutos, y al generar otro el anterior deja de servir. Después de 5 intentos fallidos, el asistente espera una hora antes de aceptar otro código desde esa cuenta de Telegram.

##### No aparece la tarjeta «Asistente de soporte en Telegram».

Aparece solo cuando el equipo de AgenIA activó el asistente, y no para el rol Paciente. Mientras el asistente está en piloto, solo la ven las personas del piloto; después se abre a todo el personal. Si deberías verla, repórtalo en Soporte y ayuda.

##### Al generar el código dice «El asistente de soporte está en piloto».

Por ahora lo están probando algunas personas. Cuando se abra a todo el personal, la tarjeta te funcionará igual que a ellas.

##### El asistente dice «Ese caso ya no está pendiente».

Tocaste un botón de un caso que ya se abrió o se descartó, o el caso al que querías agregarle algo ya está solucionado. Escribe /casos para ver cómo están tus casos, o /nuevo para reportar algo nuevo.

##### El asistente dice «El caso #58 ya no se puede reabrir desde aquí».

Pasaron más de 7 días desde que se resolvió, o el caso ya no está resuelto (ya se reabrió). Escribe /casos para ver cómo está, o /nuevo para reportarlo otra vez.

##### El asistente dice «Ese aviso es de un caso de otra persona».

En esa cuenta de Telegram está conversando otra persona de tu clínica. Los botones de un aviso solo los puede usar quien reportó el caso: escribe tu propio código para que la conversación quede a tu nombre.

## Categoría: Operación diaria {#operacion}

Lo que se trabaja todos los días: los casos pendientes con el hospital, las solicitudes de los pacientes, las conversaciones del asistente que fallaron y las investigaciones.

### 🚨 Bandeja de sincronización {#bandeja}

- **Ruta:** `/dashboard/bandeja`
- **Resumen:** Las citas que no llegaron al hospital (AgenIA las confirmó y el hospital todavía no las tiene), los cambios que no se pudieron aplicar, los avisos de pacientes al bot («no puedo ir», «número equivocado») y las citas del asistente que el hospital canceló o cambió de hora, para resolverlos a tiempo.
- **Disponibilidad:** Solo aparece en el menú si la clínica está conectada al sistema del hospital (HIS). Si no la ves, tu clínica no tiene esa conexión. La ven el Administrador y los Agentes de Reservas.
- **Relacionados:** [Espejo con el HIS](#espejo), [Rastreo de paciente](#rastreo), [Configuración](#configuracion)
- **Palabras clave:** excepciones, sincronización, citas atascadas, no llegó al hospital, pendientes, alertas, vigilante, agendador, escribir al paciente, mensaje al paciente, disculpas, contactar, configurar avisos, avisos por WhatsApp, celular del agendador, probar aviso, solo recordatorios, respaldo, horario laboral, avisos de noche, domingos, festivos

#### Para qué sirve

Un vigilante revisa cada 2 minutos si algo se atascó entre AgenIA y el hospital. Cada problema es una «excepción» con su gravedad: crítica si la cita es en menos de 4 horas. Aquí alguien la toma, la resuelve (por ejemplo, agendándola a mano en el HIS) y deja constancia. El número rojo del menú es lo que te espera.

#### Paso a paso

##### Atender una cita que no llegó al hospital (una excepción)

1. Abre «Activas» u ordena por «Urgencia (cita más próxima)».
2. Pulsa «Tomar»: queda a tu nombre y nadie más la trabaja.
3. Resuelve el caso (por ejemplo, agenda la cita a mano en el HIS o llama al paciente).
4. Pulsa «Resolver» y cuenta qué hiciste (mínimo 5 caracteres).

> 💡 Si no hace falta actuar (era una cita de prueba), usa «Descartar» y explica por qué. Si no puedes seguir con ella, «Soltar» la devuelve a «Sin dueño». Si la agendó el paciente por el chat y el hospital no la registra —el envío se rindió, o el agente del hospital no la tomó en 30 minutos y la cita es en menos de 24 horas—, AgenIA la anula sola y le dice al paciente que no quedó registrada; el caso queda abierto con esa nota por si prefieres registrarla a mano en el sistema del hospital y avisarle.

##### Atender el aviso de un paciente que no irá o pide otra fecha

1. Filtra por el tipo «Un paciente avisó que no irá o pide otra fecha». La tarjeta dice qué pidió, por dónde y lo que escribió.
2. Pulsa «Tomar».
3. Si no irá, cancela la cita en el HIS para liberar el cupo. Si pide otra fecha, muévela en el HIS y avísale al paciente.
4. No hace falta cerrarla: cuando la cita se cancela o cambia de hora, o el paciente asiste, se cierra sola. Si decides dejar la cita como está, pulsa «Resolver» y cuenta por qué.

> 💡 Aparecen cuando cancelar o cambiar la fecha están apagados en el bot, y también cuando la cita es de un servicio o médico con el que AgenIA no trabaja (por ejemplo odontología o hipertensos): la tarjeta lo dice. El bot no toca la cita ni escribe en el hospital: le dice al paciente que su aviso quedó registrado y que la cita sigue en pie hasta que el hospital la gestione. Si el paciente tiene varias de esas citas, el bot le pregunta de cuál avisa (o «Todas», o ninguna) y solo deja el aviso de las que elige; si nombra un día en que no tiene ninguna, se lo dice y no deja aviso hasta que elija. Antes del 9 de diciembre de 2026 dejaba aviso de todas: así llegaron avisos de no asistir a citas que el paciente no quería cancelar.

##### Corregir el teléfono de un paciente que es de otra persona

1. Filtra por el tipo «El teléfono de un paciente es de otra persona».
2. Consigue el número correcto (por ejemplo, llamando al paciente o con su historia).
3. Corrígelo en el HIS y también en Pacientes de AgenIA: el hospital no reemplaza un teléfono que AgenIA ya tiene.
4. Pulsa «Resolver» contando qué hiciste. Si el aviso no era cierto, usa «Descartar».

> 💡 Mientras el caso esté abierto, AgenIA no le envía recordatorios a ese paciente. Al cerrarlo (resuelto o descartado), vuelven solos. También se abre cuando al recordatorio le contesta la contestadora automática de un negocio («Gracias por comunicarte con…»): el asistente no le responde a una contestadora.

##### Escribirle al paciente desde un caso

1. En la tarjeta del caso, pulsa «Escribir al paciente» (aparece en los casos que tienen una cita con paciente).
2. Lee por dónde va: por WhatsApp, al número que se muestra y hasta qué hora se le puede escribir; o por Telegram.
3. Elige un texto sugerido: «Cita cancelada (con disculpas)», «La cita sigue en pie» u «Otro mensaje». Trae el nombre del paciente, el servicio, la fecha y el médico.
4. Corrige lo que haga falta y pulsa «Enviar por WhatsApp» (o «Enviar por Telegram»).
5. El historial del caso queda con «Le escribió al paciente», por dónde y a qué número; el texto queda en la conversación del paciente (Rastreo).

> 💡 El mensaje no cancela ni cambia la cita: si se canceló, hazlo también donde corresponda. WhatsApp solo deja escribirle si el paciente (o quien agendó por él) escribió en las últimas 24 horas; si no, el panel lo dice y hay que llamarlo. Si la cita la agendó un familiar desde su celular, el mensaje va a ese número.

##### Buscar y filtrar

1. Usa «Activas», «Sin dueño», «Mías» o «Cerradas».
2. Busca por médico, paciente, título o nota.
3. Filtra por tipo, médico y fechas. «Limpiar filtros» vuelve a empezar.
4. Pulsa «Ver historial» en una tarjeta para ver qué pasó, o «Ver el caso completo en Rastreo de paciente».

#### Qué ves en la pantalla

- **Activas / Sin dueño / Mías / Críticas:** Las cifras de arriba. Críticas: la cita es en menos de 4 horas.
- **Gravedad:** Baja, Media, Alta (cita en menos de 24 horas) o Crítica (menos de 4 horas).
- **Tipos de excepción:** Cita que el hospital aún no tiene · Un cambio se rindió sin llegar al hospital · Conflicto entre AgenIA y el hospital · Error al aplicar un cambio · El hospital no tiene una cita que AgenIA da por hecha · Cita del hospital con un documento ambiguo · Un paciente avisó que no irá o pide otra fecha · El teléfono de un paciente es de otra persona · Cancelación que el hospital no aplicó · El hospital canceló una cita agendada por el asistente · El hospital cambió la hora de una cita agendada por el asistente · Revisar una cita agendada por el asistente · Médico del hospital con citas que aún no está en AgenIA · Médico del hospital agregado automáticamente · Un paciente pidió cancelar y no confirmó · Cita en un horario que el hospital quitó de su agenda.
- **Estados de cierre:** Resuelta o Descartada (con nota de una persona), Se cerró sola (el problema desapareció, o el día de la cita ya pasó y el paciente asistió) o Venció sin resolución (el día de la cita ya pasó y el paciente no asistió o el hospital no registró la asistencia; o, en un caso que alguien tomó, la cita pasó hace más de 7 días y nadie lo cerró).

#### Preguntas frecuentes

##### ¿Por qué una excepción se cerró sola?

Porque dejó de cumplirse la condición: por ejemplo, la cita ya llegó al hospital o se canceló. También se cierran solos los casos que nadie tomó cuando ya pasó el día de su cita (desde las 12 de la noche): «Se cerró sola» si el paciente asistió ese día (a esa cita, a la nueva que le dio el hospital o a otra suya de ese día) y «Venció sin resolución» si no asistió o el hospital no registró la asistencia. La nota del caso dice la fecha y lo que pasó. El mismo día de la cita el caso sigue abierto para trabajarlo. Un caso que alguien tomó no se cierra así: vence si la cita pasó hace más de 7 días y nadie lo movió. Los casos sin cita (un teléfono de otra persona, un médico sin homologar) no se cierran por fecha.

##### ¿El aviso de un paciente que no irá cancela su cita?

No. Ni el bot ni la bandeja escriben nada en el hospital: la cita sigue igual hasta que alguien la cancele o la mueva en el HIS. Cuando eso pasa, el aviso se cierra solo; también cuando el hospital marca que el paciente asistió o que no asistió, porque ya no queda nada por hacer.

##### ¿Se le avisa al agendador por WhatsApp de estos avisos de pacientes?

Sí, cuando la cita está cerca: si un paciente pidió cancelar y no confirmó, o avisó que no irá, y a su cita le faltan 24 horas o menos sin que nadie haya tomado el caso, las personas de la lista que marcaron «Pedidos de pacientes» reciben un WhatsApp con un resumen sin datos del paciente, y otro cuando faltan 4 horas. Si en 30 minutos nadie lo toma, se le recuerda hasta 2 veces. Necesita la plantilla «Aviso al agendador (pedidos de pacientes)» aprobada en Meta y registrada en Configuración; el panel de arriba dice si está saliendo. El teléfono equivocado y los demás avisos de pacientes solo quedan en la bandeja.

##### ¿Quién ve la lista de avisos y quién la cambia?

Solo el Administrador de la clínica la ve completa y la cambia, en Configuración › Hospital (espejo). Un Agente de Reservas ve si los avisos salen y si él los recibe, y a qué número (con los últimos cuatro dígitos); si no los recibe y los necesita, se lo pide al administrador. Cada cambio queda en la Auditoría del espejo, con los números ocultos.

##### ¿Qué hago si en una persona dice «No le salió»?

Revisa su celular (10 dígitos, que tenga WhatsApp), corrígelo, guarda y pulsa «Probar». El motivo que dio WhatsApp aparece en la fila. Mientras tanto los demás de la lista siguen recibiendo los avisos.

##### ¿Qué pasa con un caso que aparece de noche si los avisos son «Solo en horario laboral»?

No se avisa en ese momento: el aviso (o el recordatorio que tocaba) sale al empezar el siguiente horario laboral —de lunes a sábado, sin domingos ni festivos—, si el caso sigue abierto y la cita no ha pasado. Un caso de la noche para una cita de las 6:30 a. m., antes del horario, ya no se avisa: queda solo en la bandeja. El recuadro de arriba dice el horario y, fuera de él, desde cuándo se avisa. Si necesitas que salgan de noche, elige «A cualquier hora».

##### ¿Qué es «Cancelación que el hospital no aplicó»?

AgenIA canceló una cita, pero en el sistema del hospital esa hora del médico tiene la cita de OTRA persona, así que no se borró nada allá (borrarla habría dejado sin cita a otro paciente). La cita sigue cancelada en AgenIA. Busca en el HIS dónde quedó la cita de este paciente y cancélala allá si corresponde; luego pulsa «Resolver». Desde el 27 de diciembre de 2026 AgenIA se entera cuando el hospital le da a otra persona la hora de una cita (ver la pregunta siguiente), así que este caso debería ser raro.

##### ¿Qué es «El hospital canceló (o cambió la hora de) una cita agendada por el asistente»?

En el sistema del hospital cancelaron una cita futura que el paciente había agendado por WhatsApp o Telegram, o se la pasaron a otro médico u otra hora. AgenIA le escribe al paciente por donde agendó: «su cita… fue cancelada en el hospital» con el teléfono de la clínica o, si el hospital le dio otra cita, «el hospital cambió su cita: antes… ahora…». Cuando es una cancelación, el aviso espera unos minutos —10 si la cita está lejos, nunca menos de 5 aunque la cita sea en un rato—, porque a veces el hospital anula una cita y la vuelve a crear, sobre todo al recibir al paciente en ventanilla: si la vuelve a crear igual, no se le escribe nada y el caso se cierra solo, también si la anuló minutos antes de la cita y cuando tocaba avisar ya había empezado; si le da otra, se le avisa la nueva. Si la vuelve a crear después de que el aviso ya salió, AgenIA le escribe al paciente que su cita sigue en pie y el caso se cierra solo; si eso no se le pudo enviar, el caso lo dice para que lo llames. Un cambio de hora o de médico también espera esos minutos, y si el hospital vuelve a cambiar la cita (a veces la pasa a otro médico y la devuelve, o le cambia la hora dos veces seguidas), AgenIA espera a que quede quieta y le avisa solo cómo quedó, a partir de lo que el paciente ya sabe: si quedó como la tenía, no le escribe nada; si solo cambió el médico, el aviso lo dice. Si el hospital la vuelve a cambiar después de un caso que el sistema cerró solo, el caso se reabre. Mientras espera, el caso dice a qué hora saldrá el aviso; si le escribes tú antes con «Escribir al paciente», el automático ya no sale. Si el paciente no ha escrito en las últimas 24 horas, el aviso sale con una plantilla aprobada: «Cita cancelada por el hospital» o, si le dieron otra cita, «Confirmación de una cita del hospital». El caso dice si el aviso salió, cómo va (enviado, entregado, leído) o por qué no salió: falta registrar esa plantilla en Configuración, un teléfono marcado como de otra persona, o un fallo. Confirma que el paciente quedó enterado —llámalo si el aviso no salió— y pulsa «Resolver».

También cuenta como cancelación cuando, en el sistema del hospital, esa misma hora del médico pasa a otra persona: la cita del paciente ya no está allá. AgenIA la cancela, no le vuelve a mandar recordatorio, le avisa como a cualquier cita cancelada por el hospital y la hora queda con la cita de la otra persona. Si el hospital solo le corrigió el documento a la cita y el nombre es el mismo, no se cancela nada.

##### ¿Qué es «Médico del hospital con citas que aún no está en AgenIA»?

Un médico del hospital tiene citas de un servicio que AgenIA maneja (por ejemplo, medicina general) y no está en AgenIA, así que sus pacientes no reciben recordatorios ni pueden gestionar esas citas por chat. El caso muestra su nombre, su código en el hospital, su cargo, el final de su cédula, cuántas citas tiene y cuándo es la primera. El administrador lo crea y homologa con «Crear y homologar»: marca la casilla si quiere encender su WhatsApp de una vez. Si el caso dice que no se puede crear desde ahí (por ejemplo, su cédula la comparten varias agendas del hospital), se homologa a mano en Espejo › Homologación. El caso se cierra solo cuando el médico queda homologado o ya no tiene esas citas.

##### ¿Qué es «Médico del hospital agregado automáticamente»?

Con «Agregar solos los médicos nuevos del hospital» encendido en Configuración, AgenIA creó y homologó a ese médico porque cumplía todas las reglas. Revisa que sea correcto y decide su WhatsApp en Médicos; si no corresponde, deshomológalo en Espejo › Homologación.

##### ¿Qué es «Revisar una cita agendada por el asistente»?

Poco después de agendar con el asistente (hasta 24 horas), el paciente preguntó si la cita era para otro servicio que no se agenda por ese medio («¿esto sí es para las ecografías?»), escribió que no era la cita que necesitaba, o la confirmó después de preguntar por otro servicio. El asistente no cambió la cita. Comunícate con el paciente para confirmar si la necesita; si no, cancélala para liberar el cupo y oriéntalo. El caso se cierra solo si la cita se cancela o cambia de hora.

##### ¿Qué es «Un paciente pidió cancelar y no confirmó»?

El paciente pidió por WhatsApp o Telegram cancelar su cita («Cancelar esta cita por favor», «no puedo ir»), el asistente le mostró la cita y le preguntó si la cancelaba, y pasó una hora sin que respondiera SÍ o NO. La cita sigue en pie y su cupo ocupado. El caso muestra lo que escribió al pedirlo, cuándo se le preguntó y lo que escribió después, si escribió algo. Comunícate con el paciente: si no va a asistir, cancela la cita para liberar el cupo; si la mantiene, pulsa «Resolver». Si tenía varias citas y no eligió cuál, queda un caso por cada una. El caso se cierra solo si la cita se cancela o cambia de hora, o cuando el hospital marca que el paciente asistió o que no asistió, y no se vuelve a abrir si alguien ya lo cerró.

##### ¿Qué es «Cita en un horario que el hospital quitó de su agenda»?

Una cita que agendó AgenIA (por el chat o el panel) quedó en una hora que el hospital ya no tiene en la agenda del médico, o en un día en que el médico ya no tiene turno. AgenIA no la toca. Si el médico tiene ese día 3 o más citas vigentes del hospital y la cita cae en el horario de esas citas (hasta una hora antes de la primera o después de la última), no se abre: es un día lleno que el hospital cerró borrando el turno, y el médico sí atiende. Una cita fuera de ese horario sí lo abre: puede estar en un turno que el hospital abrió y quitó enseguida. En los demás casos, confirma con el hospital. Si el paciente no será atendido, anula o mueve la cita en el sistema del hospital y AgenIA le avisa; o escríbele con «Escribir al paciente». Si la cita se anula, su cupo no se vuelve a ofrecer. El recordatorio le llega como siempre. Se cierra solo cuando la hora vuelve a la agenda o la cita deja de estar vigente. Las citas que agenda el hospital no abren este caso: las maneja el hospital.

##### ¿Por qué no me deja escribirle al paciente?

Porque WhatsApp solo entrega un mensaje escrito por el personal si el paciente escribió en las últimas 24 horas: fuera de ese plazo, el panel lo dice y no envía nada (llámalo; su teléfono está en Pacientes). Tampoco se le escribe si su teléfono está marcado como de otra persona (hay un caso abierto de ese tipo) o si no tiene WhatsApp ni Telegram registrados.

##### ¿Qué es «Cita del hospital con un documento ambiguo»?

El hospital agendó una cita con un documento que podría ser de más de un paciente de AgenIA (por ejemplo, con ceros a la izquierda distintos). No se crea sola para no mezclar dos historias: decide una persona.

#### Si algo no sale bien

##### El panel dice «Los avisos por WhatsApp al agendador NO están saliendo».

Lee el motivo: suele faltar la plantilla «Aviso al agendador» o que nadie en la lista reciba el primer aviso (agrega a alguien en «Avisos y recordatorios»). Mientras tanto hay que abrir la bandeja para enterarse.

##### El panel dice que los pedidos de pacientes no se avisan por WhatsApp.

Falta la plantilla «Aviso al agendador (pedidos de pacientes)»: créala en Meta (categoría Utilidad, tres variables: cuántos casos, la cita más próxima y qué pidió el paciente) y regístrala en Configuración › Canales e IA › Plantillas de WhatsApp. No uses la del «Aviso al agendador»: su texto dice que las citas no llegaron al hospital. Mientras tanto, esos casos solo se ven en la bandeja.

##### Solo se muestran 500.

Resuelve o descarta las que ya no importan, o filtra para ver el resto.

### 📝 Solicitudes de más citas {#solicitudes-citas}

- **Ruta:** `/dashboard/solicitudes-citas`
- **Resumen:** Los pacientes que llegaron al límite de citas del día o del mes y piden que se les permita agendar más.
- **Relacionados:** [Qué puede hacer el asistente](#config-asistente), [Caja Negra (Auditoría)](#auditoria), [Rastreo de paciente](#rastreo)
- **Palabras clave:** excepción, más de una cita, cupo extra, autorizar cita, límite diario, límite mensual, tope de citas, aprobar, rechazar

#### Para qué sirve

Cuando el asistente no le agenda a un paciente porque ya tiene el máximo de citas permitido (ver Configuración › Qué puede hacer el asistente), le pide disculpas, le da el teléfono del hospital y le envía un enlace para pedir una revisión. Lo que el paciente escribe llega aquí: el límite que alcanzó, la cita que pedía, el motivo y su caso. Si apruebas, el asistente le deja agendar las citas adicionales que concedas, solo para ese día o ese mes.

#### Paso a paso

##### Revisar una solicitud

1. Entra con el filtro «Pendientes». El número rojo del menú dice cuántas hay.
2. Mira «Límite alcanzado» (cuántas citas tenía y para qué día o mes) y «Cita que pedía».
3. Lee el motivo y el caso (haz clic en el texto para verlo completo).
4. Si procede, pulsa «Aprobar», elige cuántas citas adicionales concedes (viene marcado lo que pidió) y, si quieres, deja una nota.
5. Si no procede, pulsa «Rechazar» y escribe el motivo.
6. Pulsa «Confirmar».

> 💡 Aprobar no agenda la cita: le permite al paciente agendarla con el asistente. Avísale por teléfono, o agéndale tú desde Agendamiento (el personal no tiene límite).

##### Llamar a quien no terminó la solicitud

1. Abre el filtro «Sin radicar»: son los pacientes a los que el asistente les envió el enlace y aún no lo han llenado.
2. Usa el teléfono de la columna «Contacto» para llamarlos si conviene.

> 💡 El enlace sirve 7 días. Después aparece como «Enlace vencido»; si el paciente vuelve a escribir al asistente, recibe uno nuevo.

##### Buscar las solicitudes de un paciente

1. Escribe su documento o su nombre en «Buscar por documento o nombre…».
2. Pulsa «Buscar». Los filtros de arriba cuentan solo lo que coincide con la búsqueda.

#### Qué ves en la pantalla

- **Pendientes / Aprobadas / Rechazadas / Todas:** Filtros con la cantidad de solicitudes en cada estado. «Todas» son las que el paciente envió.
- **Sin radicar:** Enlaces que el asistente envió y el paciente no ha llenado.
- **Límite alcanzado:** Si fue el límite diario o el mensual, el día o el mes, y cuántas citas tenía de cuántas permitidas.
- **Cita que pedía:** El servicio y la hora del cupo que eligió, y si era una cita nueva o un cambio de fecha.
- **Caso:** El motivo que eligió, lo que escribió y cuántas citas adicionales pide.
- **Acción:** «Aprobar» y «Rechazar» en las pendientes; en las revisadas, quién decidió, cuándo, las citas concedidas y la nota.

#### Preguntas frecuentes

##### ¿Qué pasa cuando apruebo?

El asistente suma las citas adicionales que concediste al límite de la clínica, solo para ese paciente y solo para ese día o ese mes. Al mes siguiente vuelve el límite normal.

##### ¿Se le avisa al paciente cuando decido?

No por mensaje. Si abre de nuevo el enlace, ve si fue aprobada o no. Lo mejor es llamarlo al teléfono que dejó.

##### ¿El paciente puede enviar muchas solicitudes?

No. Mientras tenga una pendiente para ese día o mes, el asistente no le envía otra; y después de 3 enviadas para el mismo periodo, solo le da el teléfono del hospital.

##### ¿Quién puede aprobar?

El administrador y el agente de reservas de la clínica. Si dos personas la abren a la vez, solo cuenta la primera decisión.

##### ¿El formulario pide autorización de datos?

Sí. Desde el 20 de noviembre de 2026, para radicar la solicitud el paciente debe marcar la casilla en la que autoriza a la clínica a tratar sus datos, incluidos los de salud que escriba, para revisarla y contactarlo (Ley 1581 de 2012). Queda guardado cuándo la marcó y con qué versión de la política.

#### Si algo no sale bien

##### Aprobé, pero el asistente sigue sin agendarle.

Revisa que la cita que pide sea del mismo día o mes de la solicitud: la aprobación no sirve para otros periodos. Si pide otra fecha con el límite lleno, necesita otra solicitud, o agéndale desde Agendamiento.

##### «La solicitud ya fue revisada o no existe».

Otra persona la decidió primero. Recarga la página para ver la decisión.

### 📨 Solicitudes de alta {#solicitudes-alta}

- **Ruta:** `/dashboard/solicitudes-alta`
- **Resumen:** Los reclamos de personas que no aparecen en el padrón de su EPS y piden revisión.
- **Relacionados:** [Padrón EPS](#padron), [Aseguradoras (EPS)](#eps)
- **Palabras clave:** reclamo, no aparece en el padrón, no estoy afiliado, formulario de alta, petición, revisión

#### Para qué sirve

Cuando alguien intenta agendar por su EPS (o anotarse en su lista de espera) y su documento no está en el padrón, el asistente le muestra el número que leyó para que lo corrija si se equivocó y le envía un formulario público para pedir revisión. Lo que la persona escribe en el formulario llega aquí: documento, nombre, teléfono, EPS declarada y su caso. Tú decides si procede el alta.

#### Paso a paso

##### Revisar una solicitud

1. Entra con el filtro «Pendientes».
2. Lee el «Caso / argumento» (haz clic para desplegar el texto completo).
3. Verifica con la EPS si la persona está afiliada.
4. Si procede, actualiza el padrón de esa EPS cargando un nuevo corte en Padrón EPS.
5. Pulsa «Marcar revisada».

> 💡 Marcar revisada no da de alta a nadie: el alta solo ocurre cuando la cédula entra en un corte del padrón.

#### Qué ves en la pantalla

- **Pendientes / Revisadas / Todas:** Filtros con la cantidad de solicitudes en cada estado.
- **EPS declarada:** La EPS que la persona dice tener. Puede no coincidir con las EPS creadas en la clínica.
- **Acción:** «Marcar revisada» en las pendientes; en las revisadas, la fecha en que se revisaron.

#### Preguntas frecuentes

##### ¿Se le avisa a la persona cuando marco la solicitud como revisada?

No. Si necesitas responderle, usa el teléfono que dejó en la solicitud.

##### ¿De dónde salen estas solicitudes?

Del formulario público de alta de la clínica, al que el asistente remite a quien no figura en el padrón de su EPS.

##### ¿El formulario pide autorización de datos?

Sí. Desde el 20 de noviembre de 2026, para enviar la solicitud la persona debe marcar la casilla en la que autoriza a la clínica a tratar sus datos, incluidos los de salud que escriba, para revisar la solicitud y contactarla (Ley 1581 de 2012). Si la clínica escribió el enlace de su política en Configuración, la casilla lo trae. Queda guardado cuándo la marcó y con qué versión de la política.

##### ¿Qué le dice el asistente a quien no está en el padrón?

La primera vez le muestra el número que escribió, le pregunta si lo escribió bien y le deja escribir el correcto ahí mismo, sin perder el horario que eligió ni la lista de espera. Si el número está bien, le da el enlace del formulario. Si el segundo número tampoco está en el padrón, o si escribe el mismo, cierra la conversación con el enlace del formulario y el teléfono del hospital. Desde el 17 de noviembre de 2026 ya no le ofrece agendar como particular: quien sí tenía derechos y el padrón estaba atrasado llegaba a recepción con una cita de pago directo que había que pasar a su EPS.

#### Si algo no sale bien

##### Llegan muchas solicitudes de la misma EPS.

Puede que el último corte del padrón llegara incompleto. Revisa el Historial de cargas del padrón de esa EPS.

### 🕵️ Caja Negra (Auditoría) {#auditoria}

- **Ruta:** `/dashboard/auditoria`
- **Resumen:** Los pacientes que intentaron agendar con el asistente y no lo lograron, para contactarlos y no perderlos.
- **Relacionados:** [Canales en vivo](#canales), [Rastreo de paciente](#rastreo), [Agendas y cupos](#agenda), [Configuración](#configuracion)
- **Palabras clave:** fallos del bot, pacientes perdidos, recuperar, contactar, demanda insatisfecha, logs, trazabilidad, lista de espera, emergencia, abandono

#### Para qué sirve

Cada vez que una conversación con el asistente falla o se abandona, queda aquí con el motivo, la última frase del paciente y su número. También aparecen las posibles emergencias médicas que el bot derivó a urgencias: son las más urgentes de contactar. Desde cada tarjeta puedes abrir WhatsApp con un saludo ya escrito y dejar constancia del contacto.

#### Paso a paso

##### Recuperar a un paciente que no logró agendar

1. Deja activos «Solo pendientes» y, si quieres, «Solo recuperables».
2. Ordena «Por urgencia» para ver primero lo crítico (🔴).
3. En la tarjeta, pulsa «💬 WhatsApp»: se abre la conversación con un saludo listo para enviar.
4. Ayuda al paciente a terminar su cita.
5. Pulsa «Ver detalle» › «✓ Marcar como contactado», escribe el resultado (opcional) y confirma.

##### Atender una posible emergencia médica

1. Busca las tarjetas «🚑 Posible emergencia médica». A las personas de Configuración › Datos de la clínica › Alertas de posible emergencia también les llega por WhatsApp.
2. Llama o escribe al paciente de inmediato: el bot ya lo derivó al 123 o a urgencias, y el seguimiento es tuyo.
3. Marca el contacto con una nota de lo que respondió.

##### Gestionar la lista de espera

1. En la tarjeta «En lista de espera», pulsa «Ver detalle».
2. Busca por nombre o cédula.
3. Escríbele a cada paciente por WhatsApp para asignarle una cita.
4. Si ya no la necesita, pulsa «Quitar de la lista», escribe el motivo si quieres y confirma con «Sí, quitar». El asistente no le vuelve a ofrecer cupos y queda constancia en la Actividad de usuarios.

> 💡 Cuando se libera un cupo, o cuando el hospital abre agenda nueva o un día entra al plazo para agendar, el asistente se lo ofrece primero a la lista, en orden de llegada, y le aparta el cupo mientras contesta: 30 minutos si la oferta sale en el horario del mostrador del hospital (de lunes a sábado, de 7:00 a. m. a 5:00 p. m., sin festivos) o si el cupo es en menos de 12 horas, y 2 horas si sale de noche, un domingo o un festivo y el cupo es más adelante (el mensaje le dice hasta qué hora puede contestar, y que esa no es la hora de la cita). Con el mostrador trabajando el plazo es corto porque el personal del hospital no ve el cupo apartado y lo agenda. Mientras tanto el chat no se lo muestra a nadie más. Le escribe con un mensaje si escribió en las últimas 24 horas (o usa Telegram) y, si no, con la plantilla «Oferta de cupo», de 7:00 a 19:00. Los cupos de agenda nueva solo se ofrecen de 7:00 a 19:00. Sin esa plantilla registrada en Configuración, o de noche, a quien lleva más de 24 horas sin escribir no le llega el aviso, pero conserva su lugar: escríbele tú. Si dice que NO, sigue en la lista en su mismo puesto y no se le vuelve a ofrecer un cupo de ese día. Al tercer día con cupos que no le sirven, o con su primer NO si el hospital le dio cita de otro servicio después de anotarse, el asistente deja de ofrecerle cupos y le pregunta si todavía necesita la cita: con SÍ sigue en su puesto (y se le vuelve a preguntar tras tres días más), con NO sale de la lista, y si no contesta en 24 horas también sale. Quien escribe «Salir de la lista», «no quiero recibir más ofertas», «ya no la necesito» o «cancelar la solicitud» sale de la lista en cualquier momento, y la oferta, la respuesta al NO y el mensaje de anotación le dicen cómo; si en su número esperan varias personas, el asistente pregunta a quién. Si pide cancelar una cita y no tiene ninguna, el asistente le pregunta si quiere salir de la lista. Un número recibe una sola oferta a la vez: si en él esperan dos personas (una mamá y su hija), la segunda oferta espera a que conteste la primera y, mientras tanto, el cupo pasa al siguiente de la lista. «Yo espero en la lista», «sigo esperando» o «prefiero esperar otro» son un NO a ese cupo, aunque empiecen con «Bueno» o «Listo». Si no contesta a tiempo, el cupo pasa a la siguiente persona y ella conserva su puesto; si tampoco contesta la segunda oferta seguida, sale de la lista. Si contesta «Sí» tarde (hasta un día después), el asistente le da ese cupo si sigue libre, o le ofrece otro libre, o le explica que sigue en su puesto; nunca le abre el menú de agendar. Si saluda en vez de contestar, el asistente le repite la oferta y hasta qué hora se la tiene apartada. Quien consigue cita por otro camino (por el chat, en el panel o en el hospital) sale solo de la lista, sin el aviso de «el tiempo para confirmar expiró». Un cupo que ya no está libre no se le ofrece a nadie, y si alguien dice «Sí» y el cupo se fue (por ejemplo, lo tomó la ventanilla), el asistente le ofrece enseguida otro libre. Un cupo que libera una anulación del hospital, o que acaba de aparecer en la agenda, espera 10 minutos antes de ofrecerse, por si el hospital está quitando ese día, vuelve a crear la cita o quita enseguida lo que abrió. En la oferta, «Perfecto», «Me sirve» o «Lo tomo» también cuentan como «Sí», salvo que la persona nombre otro día, otra hora u otra jornada («me sirve para el viernes», «en la tarde»): entonces el asistente no agenda y le repite cuál es el cupo apartado para que diga SÍ o NO. Si contesta solo con un día, una hora o una jornada («Para la tarde por favor», «¿me la puede poner al medio día?»), el asistente le dice cuál es el cupo y si no tiene otro, y espera su SÍ o su NO. Y si a «¿le anoto en la lista de espera?» contesta «¿y para mañana?» o una hora, le dice que no tiene otros cupos y que, anotado, le avisará del primero que se libere. Si el hospital todavía no tiene registrada a quien dice «Sí», el asistente le pide la fecha de nacimiento y el sexo con el cupo guardado y le agenda ese mismo cupo. A quien escribió su documento en el primer mensaje, el asistente le pregunta su nombre completo antes de anotarlo si AgenIA no lo tiene.

#### Qué ves en la pantalla

- **Por contactar:** Casos recuperables de los últimos 7 días que nadie ha marcado como contactados. Es la cifra más importante.
- **Últimas 24h / Esta semana:** Cuántos fallos se registraron en ese tiempo.
- **Causa principal:** El motivo de fallo más repetido de la semana.
- **Especialidades con más demanda insatisfecha:** Servicios que los pacientes buscaron cuando no había cupos: una señal para abrir más agenda.
- **Gravedad:** 🔴 Crítico, 🟡 Atención, 🔵 Info. Filtra con los botones de colores.
- **⚡ Recuperable:** Vale la pena contactar al paciente: quería una cita y no la consiguió.
- **Ver detalle:** Mensaje del paciente, respuesta del bot, metadatos técnicos y el seguimiento.
- **En lista de espera › Ver detalle:** Quién espera, desde cuándo y qué pidió. En Ofertas, cuántas recibió, cuántos días rechazó (en ámbar desde tres, porque casi nunca terminan en cita), con qué palabras rechazó la última y si el asistente le preguntó si todavía necesita la cita. «Quitar de la lista» la saca de la cola.

#### Preguntas frecuentes

##### ¿Qué significa cada motivo de fallo?

Sin agenda disponible: no había cupos. EPS no encontrada o inactiva: la EPS no existe o está suspendida. EPS sin convenio para su régimen: no se puede facturar. Paciente abandonó: se rindió tras varios intentos. Cupo se ocupó: otro paciente tomó la hora. No se entendió el horario: en el menú de horarios escribió algo que no era una letra ni un día u hora (antes esto salía como «Sesión expirada»); con un solo horario en el menú, «Sí», «Ok» o «listo» ya lo eligen y no salen aquí. IA caída o Error de WhatsApp: falla técnica. La tarjeta trae la explicación de cada uno.

##### ¿Cuántos registros muestra?

Los 200 más recientes con fallo, abandono o emergencia. Usa el filtro de fechas («Últimas 24h», «Últimos 7 días», «Últimos 30 días», «Todo el tiempo») para acotar.

##### ¿Por qué algunos casos no tienen botón de WhatsApp?

Si el paciente escribió por Telegram, o si WhatsApp no compartió su número (solo su BSUID), no hay enlace directo posible. La tarjeta lo indica con «✈️ Telegram» o «🔒 Sin número».

##### ¿Cómo sale alguien de la lista de espera?

De cuatro formas: escribiéndole al asistente «Salir de la lista», «no quiero recibir más ofertas», «ya no la necesito» o «cancelar la solicitud» (y, si pide cancelar una cita sin tener ninguna, el asistente le pregunta si sale de la lista); contestando NO cuando el asistente le pregunta si todavía necesita la cita; consiguiendo cita por otro camino (por el chat, en el panel o en el hospital); o dejando sin contestar dos ofertas seguidas o la pregunta durante 24 horas. Tú también puedes sacarla con «Quitar de la lista» en la ventana de la lista de espera. Antes del 26 de noviembre de 2026 no había forma de salir: quien escribía que no quería más ofertas recibía «usted sigue en la lista».

##### ¿Qué pasa si el hospital no tiene registrada a la persona que acepta un cupo de la lista?

Para anotarse en la lista solo se piden el documento y el nombre. Si al decir «Sí» resulta que el hospital no la tiene en su sistema, faltan su fecha de nacimiento y su sexo para crearla. El asistente se los pregunta en ese momento, le guarda el cupo mientras contesta y, con ellos, le agenda ese mismo cupo. Si no termina en una hora, vuelve a la lista en su mismo puesto. Antes la cita tardaba unos 14 minutos en rendirse, se le decía que no quedó registrada y perdía el cupo: pasó dos veces el 24 de noviembre de 2026.

#### Si algo no sale bien

##### Muchos casos de «Sin agenda disponible».

Abre más cupos en Agendas y cupos para los servicios que aparecen en «Especialidades con más demanda insatisfecha».

##### Casos de «Token Meta expirado» o «Error de WhatsApp».

Renueva el Access Token en Configuración › Canales e IA › Canal de WhatsApp y pruébalo con «Salud de la Conexión».

##### Casos de «IA caída».

Revisa la clave de API en Configuración › Canales e IA y pulsa «Probar Servicio».

### 🔎 Rastreo de paciente {#rastreo}

- **Ruta:** `/dashboard/rastreo`
- **Resumen:** Averigua qué pasó con la cita de un paciente: si se confirmó, si llegó al hospital, si se canceló y quién lo hizo.
- **Relacionados:** [Caja Negra (Auditoría)](#auditoria), [Bandeja de sincronización](#bandeja), [Espejo con el HIS](#espejo), [Visión General](#vision-general)
- **Palabras clave:** investigar, reclamo, pqrs, diagnóstico, no aparece la cita, captura de pantalla, paciente dice que agendó, cita perdida, expediente, buscar paciente

#### Para qué sirve

Sirve para los reclamos del tipo «yo agendé por WhatsApp y en el hospital no aparece» o «me agendaron en el hospital y el WhatsApp no me la muestra». La pantalla junta lo que consta en AgenIA (la conversación con el bot, las citas, la lista de espera y lo que se envió al hospital) y entrega un veredicto con su evidencia, lo que no se sabe y qué hacer. Nunca dice que alguien miente: dice qué consta.

#### Paso a paso

##### Investigar «Dice que agendó» (agendó por WhatsApp y el hospital no la tiene)

1. Abre la pestaña «Dice que agendó».
2. Escribe la cédula, el teléfono, el BSUID o el nombre y apellido del paciente.
3. Elige el «Motivo de la consulta» (es obligatorio) y, si quieres, una nota, por ejemplo el número de la PQRS. Con el motivo «Otro», la nota es obligatoria.
4. Si el paciente muestra una captura de pantalla, abre «Datos de la captura» y escribe la fecha, la hora y el médico que se ven. AgenIA los compara con lo registrado; la imagen no se guarda.
5. Pulsa «Buscar» y elige al paciente correcto entre los resultados.
6. Lee el veredicto de arriba: qué consta, lo que el resultado no puede afirmar y «Qué hacer».

> 💡 Que no aparezca nadie no prueba que el paciente no exista: pudo escribir desde otro número o con otra cédula. Prueba con otro dato.

##### Investigar «Lo agendaron en el HIS» (agendada en el hospital, no sale en WhatsApp)

1. Abre la pestaña «Lo agendaron en el HIS» (solo existe si la clínica está conectada al hospital).
2. Escribe la cédula del paciente, elige el médico del HIS y pon la fecha y la hora de la cita que muestra el sistema del hospital.
3. Elige el motivo y pulsa «Investigar».
4. Revisa el veredicto y los eventos del HIS para ese cupo.
5. Si corresponde, usa «Enviar confirmación por WhatsApp» para que al paciente le lleguen el servicio, el médico, la fecha y la hora.

> 💡 Para enviar la confirmación, la consulta en vivo debe confirmar que la cita está a nombre del paciente, o debes marcar que tú lo verificaste en el HIS.

##### Preguntarle al hospital en vivo

1. Dentro del expediente, pulsa «Consultar el HIS ahora».
2. Espera unos segundos: el agente del hospital responde en su siguiente vuelta.
3. El veredicto se recalcula con lo que respondió el hospital.

> 💡 La respuesta no se guarda: si sales de la pantalla, hay que volver a consultar. La consulta en vivo se activa por clínica; si no está disponible, la pantalla te dice por qué.

##### Ver quién consultó qué

1. Pulsa «Ver las consultas registradas →».
2. Cada búsqueda, expediente abierto y dato mostrado aparece con quién lo hizo, cuándo y por qué motivo.

#### Qué ves en la pantalla

- **Veredicto:** La conclusión, con la fuente (datos de AgenIA o consulta en vivo al hospital), lo que consta, lo que no se puede afirmar y qué hacer.
- **Línea de vida de la cita:** Los pasos de la cita, de la conversación a la confirmación, la creación, el envío al hospital y su presencia en el HIS. Cada paso dice si ocurrió, si falta o si no aplica. Al médico no le salen los pasos que su perfil no ve: la conversación, los mensajes y el envío al hospital.
- **Identidad y canales:** Documento, WhatsApp, BSUID, Telegram, EPS y régimen, enmascarados. «Mostrar datos completos» los descubre y deja registro.
- **Conversación con el bot:** Lo que el paciente y el asistente se escribieron en los últimos 90 días.
- **Historial:** Todas las citas del paciente, su lista de espera, los avisos masivos y las encuestas de satisfacción.
- **Estado del espejo:** Si el agente del hospital está al día y si el HIS responde. Explica por qué algo pudo no llegar.

#### Preguntas frecuentes

##### ¿Qué quiere decir «Sin rastro»?

Que AgenIA no tiene registro con los datos que diste. No significa «no agendó». Pide el número desde el que escribió y la fecha, y vuelve a buscar.

##### ¿Qué hago si dice «Nunca confirmó»?

La conversación terminó antes de confirmar una cita (por ejemplo, el cupo lo tomó otra persona o su EPS no tenía convenio). Lo que muestra la captura suele ser el menú de opciones. Agéndale la cita ahora.

##### ¿Por qué se pide un motivo para buscar?

Porque son datos personales de salud: cada consulta queda registrada con quién la hizo y por qué, como exige la protección de datos.

##### ¿Por qué no veo la pestaña «Lo agendaron en el HIS»?

Porque tu clínica no está conectada al sistema del hospital. Sin esa conexión solo existe la investigación del lado de AgenIA.

#### Si algo no sale bien

##### Sale «El hospital no respondió a tiempo».

El agente del hospital puede estar ocupado o desconectado. Intenta de nuevo en un momento y revisa el semáforo del agente en Espejo con el HIS.

##### El veredicto es «Confirmada, no llegó» al hospital.

La pantalla dice la causa (en cola, en reintento, rendida). Revisa la Bandeja de sincronización o devuelve el evento a la cola desde Espejo con el HIS.

##### La búsqueda por nombre no encuentra a nadie.

Escribe al menos nombre y apellido. Las tildes y mayúsculas no importan.

### 🫀 Seguimiento de crónicos {#cronicos}

- **Ruta:** `/dashboard/cronicos`
- **Resumen:** Quién lleva más de 3 meses sin control de crónicos y a quién le faltan exámenes de los últimos 6 meses.
- **Disponibilidad:** Solo aparece en clínicas conectadas al hospital de Anserma, y solo para el administrador.
- **Relacionados:** [Padrón EPS](#padron), [Rastreo de paciente](#rastreo), [Espejo con el HIS](#espejo)
- **Palabras clave:** hipertensión, diabetes, enfermedad renal, HTA, Anexo 5, Nueva EPS, laboratorio, glicosilada, creatinina, riesgo cardiovascular, pacientes atrasados, control vencido

#### Para qué sirve

Las EPS piden que cada paciente con hipertensión, diabetes o enfermedad renal tenga un control cada 3 meses y exámenes cada 6. Esta pantalla toma el listado de la EPS, lo compara con lo que hay en el sistema del hospital y arma la lista de las personas que hay que llamar. Solo consulta: no le escribe a ningún paciente, no agenda y no cambia nada en el hospital.

#### Paso a paso

##### Cargar el listado de la EPS

1. Pulsa «Cargar un listado».
2. Escribe el nombre del listado, por ejemplo Nueva EPS.
3. Elige el archivo en Excel o CSV. Un PDF no sirve: pídelo en Excel.
4. Revisa cuántas personas entran, cuántas quedan por fuera y qué columnas no se encontraron.
5. Pulsa «Cargar listado».

> 💡 Si usas el nombre de un listado que ya existe, lo reemplaza completo. Se conservan los exámenes elegidos y lo que el hospital ya había respondido.

##### Sacar la lista para llamar

1. Recarga la página hasta que desaparezca el aviso de personas por consultar en el hospital. Empieza en unos 10 minutos y tarda según el tamaño del listado.
2. Elige un filtro, por ejemplo «Sin control en 3 meses».
3. Marca «Solo sin cita próxima» para no llamar a quien ya tiene una cita en AgenIA.
4. Pulsa «Descargar en Excel».

##### Elegir los exámenes que se exigen

1. Abre «Exámenes que se exigen cada 6 meses».
2. Marca o desmarca cada examen. Se guarda al momento y debe quedar al menos uno.

#### Qué ves en la pantalla

- **Sin control en 3 meses:** Personas con el control vencido o sin ningún control registrado.
- **Con exámenes pendientes:** Les falta al menos uno de los exámenes elegidos.
- **Ordenados y sin hacer:** El médico pidió el examen en los últimos 6 meses y el laboratorio no lo tiene registrado.
- **Recibidos sin validar:** El laboratorio registró el examen en los últimos 6 meses y no confirmó el resultado. No cuenta como pendiente.
- **Revisar primero:** El listado trae un valor preocupante: presión de 180/110 o más, glicosilada de 9 o más en diabéticos, o filtración renal menor de 60 sin enfermedad renal. No es un diagnóstico; lo confirma un médico.
- **Según el hospital o según el listado:** De dónde salió la fecha del último control. Se usa la más reciente.

#### Preguntas frecuentes

##### ¿Qué cuenta como control?

Una atención que el médico escribió en el hospital con el formato de control de crónicos. Una consulta de medicina general no cuenta. También vale la fecha de control que trae el listado de la EPS, si es más reciente.

##### ¿Cuándo se da un examen por hecho?

Cuando el laboratorio del hospital lo validó, o cuando el listado de la EPS trae su fecha. Si el paciente se lo hizo en otro laboratorio, o el resultado no pasó al sistema del hospital, sale como no hecho: confírmalo antes de decirle que le falta.

##### ¿Qué significa «Recibido, sin validar»?

Que el laboratorio registró el examen en el sistema del hospital y no marcó el resultado como validado. Lo más probable es que esté hecho, pero no hay confirmación: pregúntale al laboratorio antes de decirle al paciente que le falta. Entre junio y septiembre de 2026 quedaron así la mayoría.

##### ¿Cada cuánto se actualiza?

Una vez al día se vuelve a preguntar por cada persona en el hospital. Los 3 y los 6 meses se cuentan siempre hasta hoy.

##### ¿Quién puede ver esta información?

Solo el administrador. Cada vez que alguien la abre, la descarga, la carga o la borra queda en la Actividad de usuarios.

#### Si algo no sale bien

##### Dice que faltan personas por consultar y el número no baja.

El agente del hospital consulta 40 personas cada medio minuto. Si pasan 20 minutos sin cambios, revisa el semáforo del agente en Espejo con el HIS.

##### Dice que falta el permiso del hospital para leer el laboratorio.

El equipo de sistemas del hospital debe correr un script que entrega AgenIA. Mientras tanto, los exámenes hechos salen solo del listado de la EPS y puede haber personas que ya se los hicieron.

##### No se encuentra la columna del documento.

Revisa que el archivo tenga una fila de encabezados y una columna llamada Documento, Cédula o Número de identificación.

## Categoría: Comunicación con pacientes {#comunicacion}

Lo que la clínica les envía a sus pacientes por WhatsApp: comunicados, avisos de la agenda de un especialista y los documentos de la consulta.

### 📢 Mensajes masivos {#mensajes-masivos}

- **Ruta:** `/dashboard/mensajes-masivos`
- **Resumen:** Comunicados de la clínica por WhatsApp a una lista de contactos o a sus pacientes, con texto e imagen revisados antes de salir.
- **Disponibilidad:** Solo la ve el Administrador, en todas las clínicas. Para enviar hacen falta las plantillas del comunicado aprobadas en Meta y registradas en Configuración.
- **Relacionados:** [Configuración](#configuracion), [Primeros pasos](#primeros-pasos)
- **Palabras clave:** campaña, difusión, comunicado, mensaje a todos, envío masivo, jornada de salud, vacunación, publicidad, importar contactos, lista de difusión, base de datos de pacientes, imagen, banner

#### Para qué sirve

Para avisarles a muchas personas a la vez de algo de la clínica: una jornada de vacunación, un cambio de horario o de sede, una campaña de prevención. Se importan los contactos de cualquier archivo o se usan los pacientes con WhatsApp, se escribe el mensaje, se agrega una imagen si se quiere y se envía después de revisarlo. El texto y la imagen se revisan solos mientras se preparan, y con la IA de la clínica si se pide. Las listas quedan guardadas para otros envíos. Es distinto de Avisos masivos, que avisan a los pacientes de las citas de un especialista en el hospital de Anserma.

#### Paso a paso

##### Preparar las plantillas en Meta (una sola vez)

1. En el Administrador de WhatsApp de Meta cree dos plantillas de categoría Marketing, en español: una sin encabezado y otra con encabezado de imagen (Encabezado, Multimedia, Imagen).
2. El cuerpo de las dos lleva 2 variables: el nombre y el comunicado. La pantalla muestra un ejemplo en «Cómo crear las plantillas en Meta».
3. Cuando Meta las apruebe, regístrelas con su nombre e idioma en Configuración, WhatsApp: «Comunicado (mensajes masivos, sin imagen)» y «Comunicado con imagen».
4. Vuelva a Mensajes masivos: arriba debe decir «aprobada» en las dos.

##### Importar una lista de contactos

1. En «Nuevo envío», elija «Importar contactos».
2. Suba el archivo (Excel, CSV, TXT o los contactos del celular en .vcf) o pegue la lista en «Pegar texto». Puede venir con o sin encabezados y en cualquier orden.
3. Revise «Qué encontró en el archivo»: cada columna dice qué es (nombre, celular, correo, documento) y por qué. Si alguna está mal, cámbiela en la lista desplegable o pulse «Pedir ayuda a la IA».
4. Revise el «Resultado»: cuántos contactos quedan listos y cuáles se descartan (sin celular, fijos, inválidos o repetidos). «Ver las filas con observaciones» dice cuál y por qué.
5. Póngale nombre a la lista, escriba de dónde salen los contactos y cómo autorizaron a la clínica a escribirles, marque la declaración y pulse «Guardar».

> 💡 Sin celular no hay a quién escribirle: los teléfonos fijos y los números incompletos no entran. Un celular colombiano tiene 10 dígitos y empieza por 3; uno de otro país se escribe con el + y su indicativo.

##### Enviar un comunicado

1. En «Nuevo envío», elija la lista (o importe una, o use «Pacientes de la clínica»).
2. Escriba el mensaje en un solo párrafo. Debajo aparece lo que hay que corregir: lo marcado «Impide enviar» se tiene que arreglar; «Aplicar» lo arregla solo y «Arreglar lo automático» arregla todo lo que se puede de una vez.
3. Si quiere, pulse «Revisar con IA»: revisa ortografía, redacción, tono y datos que falten, y propone un texto corregido.
4. Si quiere, agregue una imagen. La pantalla dice si queda bien en WhatsApp; «Optimizar» la convierte y la aliviana, y «Recortar a 1,91:1» la deja en la proporción ideal.
5. Mire la vista previa a la derecha y pulse «Revisar y enviar».
6. Revise «Antes de enviar», mándese una prueba a su celular y pulse «Enviar a … personas».
7. Marque la confirmación, escriba la cantidad de personas que le pide y pulse «Sí, enviar».

> 💡 Los mensajes salen de lunes a viernes de 7:00 a. m. a 7:00 p. m. y los sábados de 8:00 a. m. a 3:00 p. m., nunca domingos ni festivos (Ley 2300 de 2023). Si se confirma fuera de ese horario, el envío espera y sale solo al abrir el horario.

##### Seguir un envío y detenerlo

1. En «Envíos», abra el envío.
2. Las cifras se actualizan solas: en cola, enviados, entregados, leídos y a quiénes no les llegó, con el motivo.
3. «Pausar» detiene lo que falta y «Reanudar» lo continúa. «Cancelar lo que falta» lo termina: a quien ya le llegó no se le puede borrar.
4. Si hubo fallos pasajeros (por ejemplo, límites de Meta), «Reintentar» los vuelve a poner en cola.

##### Registrar que alguien no quiere más comunicados

1. Abra la pestaña «Bajas».
2. Escriba el celular y, si quiere, cómo lo pidió, y pulse «Registrar baja».

> 💡 Quien responde «NO MÁS COMUNICADOS» o «stop» por WhatsApp queda dado de baja solo. Sus recordatorios de citas siguen igual.

#### Qué ves en la pantalla

- **Recuadro de arriba:** Si las dos plantillas del comunicado están aprobadas en Meta, si la revisión con IA está disponible y si el horario de envío está abierto.
- **Nuevo envío:** Los tres pasos: destinatarios, mensaje e imagen, y revisar y enviar. El borrador se guarda solo y se puede retomar desde Envíos.
- **Vista previa:** Cómo le llega el mensaje a una persona, con el texto de la plantilla aprobada, su nombre y la imagen recortada como en la conversación.
- **Antes de enviar:** A cuántas personas les llega (sin las que pidieron la baja ni las que bloquearon a la clínica), si el texto y la plantilla están bien, la calidad del número en Meta, cuándo sale y cuánto tarda.
- **Envíos:** Los borradores y los envíos confirmados con su avance.
- **Listas de contactos:** Las listas guardadas: ver, buscar y quitar contactos, agregar más, renombrar o eliminar.
- **Bajas:** Quienes pidieron no recibir más comunicados.

#### Preguntas frecuentes

##### ¿Por qué el mensaje no puede tener varios párrafos?

Porque el texto viaja dentro de una plantilla de WhatsApp y Meta rechaza un mensaje con saltos de línea, tabulaciones o más de 4 espacios seguidos: el envío fallaría con todos. Los párrafos fijos de la plantilla sí se ven separados.

##### ¿Por qué hace falta una plantilla aprobada?

Porque WhatsApp solo deja escribirle a alguien con un mensaje libre durante las 24 horas siguientes a su último mensaje. Para escribirle a cualquiera en cualquier momento hay que usar una plantilla aprobada por Meta, y Meta cobra cada mensaje de marketing entregado.

##### ¿Qué ve la IA de mis contactos?

Solo los encabezados y 5 filas, con los números y los correos tapados, y solo si se pulsa «Pedir ayuda a la IA». Para revisar el texto ve el mensaje, y para revisar la imagen ve la imagen y el mensaje, siempre con la IA configurada por la clínica.

##### ¿Se le puede escribir dos veces a la misma persona por error?

No en el mismo envío: cada celular va una sola vez, aunque esté repetido en la lista o se vuelva a pulsar un botón. Si la persona está en dos listas distintas y se hacen dos envíos, sí recibe los dos.

##### ¿Qué pasa con los contactos que no tienen nombre?

Se les saluda como «paciente». El nombre se toma del archivo (el primer nombre) o de la ficha del paciente.

##### ¿Qué significa «Calidad» del número?

Es la calificación que Meta le da al número de WhatsApp de la clínica según cuántas personas lo bloquean o lo reportan. Si baja, Meta limita los envíos. Por eso conviene escribirle solo a quien autorizó y no enviar seguido.

##### ¿Puedo enviar correos?

Todavía no. El correo de los contactos se guarda para más adelante, pero los comunicados salen solo por WhatsApp.

#### Si algo no sale bien

##### Arriba dice «sin registrar» o «no está aprobada».

Falta crear la plantilla en Meta, que Meta la apruebe o registrarla en Configuración, WhatsApp, con el mismo nombre e idioma. Mientras tanto se puede preparar el envío, pero no confirmarlo.

##### El envío quedó «En pausa» con «El envío se detuvo solo».

Hubo un problema de la clínica, no de las personas: la plantilla rechazada o pausada por Meta, el token vencido o la imagen. El aviso dice cuál. Corríjalo y pulse «Reanudar»: a nadie se le envía dos veces.

##### Muchos aparecen como «No les llegó».

Cada uno dice el motivo: números sin WhatsApp, personas que bloquearon a la clínica o límites de Meta. Los pasajeros se pueden reintentar; los demás no.

##### La imagen dice «Así no se puede enviar».

WhatsApp solo acepta JPEG o PNG de hasta 5 MB. Pulse «Optimizar»: la convierte y la aliviana. Si es una foto de iPhone (HEIC) y el navegador no la abre, guárdela como JPEG o use Safari.

##### El archivo de contactos sale con letras raras.

Pasa con algunos CSV guardados en Windows. La pantalla intenta leerlos bien sola; si siguen mal, guarde el archivo como Excel o como «CSV UTF-8» y súbalo de nuevo.

### 📣 Avisos masivos {#avisos}

- **Ruta:** `/dashboard/espejo/avisos`
- **Resumen:** Avisa por WhatsApp, paciente por paciente, a quienes tienen cita el día de un especialista: que se canceló o que se les espera.
- **Disponibilidad:** Solo aparece en las clínicas conectadas al sistema del hospital. La ven el Administrador y los Agentes de Reservas, aunque la función esté apagada: el Administrador la enciende desde esta misma pantalla, y mientras tanto a los Agentes de Reservas la pantalla les indica que un administrador debe activarla.
- **Relacionados:** [Espejo con el HIS](#espejo), [Configuración](#configuracion), [Rastreo de paciente](#rastreo)
- **Palabras clave:** avisos, cancelación masiva, médico no asiste, especialista ausente, recordatorio masivo, mensajes masivos, lote, notificar pacientes

#### Para qué sirve

Cuando un especialista no puede asistir, o cuando quieres recordar de antemano su día de agenda, armas la lista de pacientes de ese día y les envías el mensaje. No es una campaña masiva: es para el puñado de pacientes de un día. El aviso de cancelación solo informa; la cita se cancela por el proceso de siempre del hospital.

#### Paso a paso

##### Enviar un aviso

1. Elige el tipo: «El especialista no puede asistir» (informa que la cita se canceló) o «Recuerda de antemano un día de agenda» (la cita sigue en pie).
2. Paso 1 · Arma la lista: «Traer del hospital» (eliges médico y fechas; el agente responde en su siguiente vuelta) o sube una hoja CSV o Excel, valídala y pulsa «Cargar información».
3. Paso 2 · Escoge a quién escribirle y revisa la vista previa del mensaje. Puedes agregar una nota.
4. Escribe el número de pacientes para confirmar y pulsa «Enviar».

> 💡 No se puede deshacer: WhatsApp no borra los mensajes entregados. Necesita las plantillas «Aviso de cancelación» y «Recordatorio masivo» en Configuración.

##### Activar la función para la clínica

1. Marca «Habilitar avisos de cancelación para esta clínica».
2. Elige cómo se arma la lista (hoja electrónica o directo del espejo), el ritmo de envío y el máximo de destinatarios por lote.
3. Pulsa «Guardar configuración».

#### Qué ves en la pantalla

- **Ritmo de envío:** Mensajes por minuto: se envían de a uno para no saturar WhatsApp.
- **Historial:** Cada lote enviado, con su resultado por paciente.

#### Preguntas frecuentes

##### ¿El aviso de cancelación anula la cita en el hospital?

No. Solo informa al paciente. La cancelación se hace por el proceso habitual del hospital.

##### ¿Qué pasa con un paciente sin celular válido?

No se puede seleccionar: hay que avisarle por otro medio.

#### Si algo no sale bien

##### Sale «El agente no respondió a tiempo».

Verifica en Espejo con el HIS que el agente esté conectado e intenta de nuevo.

##### La lista se recortó.

Trajo más citas de las que caben en un lote. Reduce el rango de fechas.

### 📄 Envíos de documentos {#envios-documentos}

- **Ruta:** `/dashboard/espejo/resumen-atencion/envios`
- **Resumen:** Muestra si al paciente le llegaron los documentos de su consulta (resumen, fórmula y órdenes) y deja reenviarlos cuando los pide en ventanilla.
- **Disponibilidad:** Solo en el hospital conectado con el resumen de la atención habilitado. La ven el Administrador y los Agentes de Reservas.
- **Relacionados:** [Espejo con el HIS](#espejo), [Rastreo de paciente](#rastreo)
- **Palabras clave:** resumen de la atención, fórmula, órdenes, documentos, reenviar, no le llegó, ventanilla, WhatsApp, Telegram, correo, entregado, leído, registro, Excel, descargar, celular, actualizar celulares

#### Para qué sirve

Cuando el médico termina la consulta, AgenIA le avisa al paciente que tiene listos sus documentos. Aquí ves, por cada consulta, qué pasó con el aviso y con los documentos, con la hora de cada paso: si el aviso salió, se entregó y se leyó; si el paciente pidió los documentos, si quedó verificado y si los recibió; si abrió la página. Si no salió, ves por qué. Si el paciente llega a la ventanilla diciendo que no los recibió o que los borró, verificas su identidad y se los reenvías. También puedes descargar el registro completo en Excel. Nunca ves el contenido clínico.

#### Paso a paso

##### Ver si a un paciente le llegaron sus documentos

1. Entra a «Envíos de documentos».
2. Escribe el número de la consulta (lo ves en el sistema del hospital) o la cédula del paciente y pulsa «Buscar». Sin buscar, ves las consultas de los últimos 30 días.
3. En cada consulta ves los envíos: el canal, a qué número o correo (enmascarado) y, debajo, el recorrido con la hora de cada paso.

##### Descargar el registro de envíos (Excel)

1. En el recuadro de arriba, elige las fechas «Desde» y «Hasta» (hasta 3 meses por archivo).
2. Pulsa «Descargar registro (Excel)».
3. El archivo trae una fila por envío: la consulta, el canal, el destino enmascarado, la hora en que salió el aviso, se entregó y se leyó, el error si no se entregó, cuándo pidió los documentos, cómo se verificó, cuántos archivos salieron, se entregaron y se vieron, y cuántas veces abrió la página. Las consultas que no se enviaron van en su propia fila con el motivo.

> ℹ️ Queda registrado quién descargó el archivo. Trae nombres, documentos y números enmascarados, sin contenido clínico.

##### Sacar la lista de pacientes a los que no les llegó el aviso (para actualizar celulares)

1. Para verla en pantalla, marca «Solo a quienes no les llegó» junto a «Buscar». Ves las consultas de los últimos 30 días a las que no les llegó el aviso, cada una con el porqué.
2. Para el archivo, en el recuadro de arriba elige las fechas, marca «Solo a quienes no les llegó» y pulsa «Descargar registro (Excel)».
3. Con el número de la consulta de cada fila, busca al paciente en el sistema del hospital y actualiza su celular.

> ℹ️ Cuenta como «no le llegó»: sin celular utilizable en el sistema del hospital, aviso que WhatsApp no entregó (con el error de Meta) o aviso sin confirmación de entrega en 24 horas. No cuentan las consultas que no se envían a propósito (temas sensibles o baja), las que todavía se están intentando ni las pruebas del equipo. Basta que uno de los avisos le haya llegado.

##### Reenviar los documentos a pedido del paciente

1. Verifica la identidad del paciente (o de su acompañante) con su documento.
2. Busca la consulta y pulsa «Reenviar».
3. Marca «Verifiqué en ventanilla la identidad del paciente» y pulsa «Reenviar ahora».
4. Le llega otra vez el aviso con el botón «Recibir mis documentos», al mismo número, chat o correo de siempre.

> ⚠️ El reenvío sigue las mismas reglas que el envío automático: las consultas con temas sensibles no se envían, a quien se dio de baja tampoco, y mientras el hospital esté en modo prueba solo sale a los números del equipo. Si no sale, la pantalla dice por qué. Queda registrado quién lo reenvió.

#### Qué ves en la pantalla

- **Estado de la consulta:** Sin enviar todavía, Avisado, No se envía (tema sensible o baja), Sin celular utilizable o Ya se borró (los documentos se guardan 30 días). Al lado va el motivo cuando agrega algo, por ejemplo «Sin celular utilizable — El celular del HIS es de otro paciente en AgenIA». Si no había ningún celular, el estado va solo.
- **Envíos:** Cada aviso con su canal (WhatsApp, Telegram o correo), el destino enmascarado y su estado. Las marcas «prueba» y «reenvío» distinguen los que no salieron solos.
- **Aviso:** cómo salió (con plantilla, con botón, por Telegram o por correo) y la hora en que salió, se entregó y se leyó. Si WhatsApp no lo entregó, el error que dio Meta.
- **Pidió los documentos:** cuándo tocó «Recibir mis documentos» y cuándo quedó verificado (por su número o con su fecha de nacimiento).
- **Documentos:** cuántos archivos (PDF e imágenes) salieron y, por WhatsApp, cuántos se entregaron y cuántos vio.
- **Página:** cuántas veces abrió la página con su fecha de nacimiento y cuántos documentos descargó.
- **Descargar registro (Excel):** el mismo recorrido para todas las consultas de las fechas que elijas, con la columna «Por qué no le llegó».
- **No le llegó:** en naranja, por qué al paciente no le llegó el aviso (sin celular, WhatsApp no lo entregó o sin confirmar en 24 horas).

#### Preguntas frecuentes

##### ¿Cómo sé si el paciente leyó el aviso?

Por WhatsApp lo dice el recorrido: «entregado» y «leído» con su hora, según lo que informa Meta. Si el paciente tiene desactivadas las confirmaciones de lectura, puede quedar en «sin leer» aunque lo haya visto. Telegram y el correo no informan si se leyó: ahí solo ves que salió.

##### ¿Por qué dice «Aviso enviado» y el paciente no tiene los documentos?

Porque el aviso solo dice que los documentos están listos: llegan cuando el paciente toca «Recibir mis documentos» (o escribe «mis documentos») y, si hace falta, confirma su fecha de nacimiento. Pídele que revise el chat; si lo borró, reenvíaselos.

##### ¿Por qué no aparece el botón «Reenviar»?

Porque los documentos de esa consulta ya se borraron: se guardan 30 días. Pídelos al hospital por el proceso de siempre.

## Categoría: Agenda y catálogos {#catalogos}

Lo que el asistente necesita para ofrecer citas: cupos, médicos, servicios, EPS y padrón.

### 📅 Agendas y cupos {#agenda}

- **Ruta:** `/dashboard/agenda`
- **Resumen:** El calendario de cupos: crea la disponibilidad de cada médico para que el asistente pueda ofrecer y reservar citas.
- **Disponibilidad:** Si la clínica está conectada al sistema del hospital con el modo de agenda en ON (Espejo con el HIS), los cupos de los médicos homologados los crea y actualiza el hospital: lo que crees a mano para esos médicos puede desaparecer en la siguiente sincronización.
- **Relacionados:** [Médicos](#medicos), [Servicios de salud](#servicios), [Aseguradoras (EPS)](#eps), [Espejo con el HIS](#espejo), [Configuración](#configuracion)
- **Palabras clave:** cupos, turnos, horarios, disponibilidad, calendario, abrir agenda, aperturar, generar slots, slots, agendas (slots), clonar, copiar día, jornada

#### Para qué sirve

Un cupo (slot) es un espacio de tiempo de un médico en el que se puede agendar una cita. El asistente solo ofrece horas que existen aquí como cupos libres. En esta pantalla los creas en bloque para una jornada, copias la agenda de un día a otro y ves en colores cuáles están libres, cuáles son exclusivos de una EPS y cuáles ya tienen cita. Solo el administrador abre, copia o borra cupos, y cada vez queda constancia de quién lo hizo.

#### Paso a paso

##### Abrir cupos para un médico (aperturar agenda)

1. En la vista Semana o Día, haz clic en un espacio vacío del calendario: se abre el «Generador Avanzado de Agenda» con esa fecha y hora ya puestas.
2. Elige el especialista. El servicio se toma del médico automáticamente.
3. En «Restricción Preferencial de Convenio (EPS)», deja «Cupos Universales» para cualquier EPS, o elige una EPS para reservar esos cupos solo a sus afiliados.
4. Revisa la fecha, la «Duración Base por Paciente» (15, 20, 30 o 60 minutos) y la hora de inicio y de fin de la jornada.
5. Pulsa «Generar Slots H.I.S». Verás cuántos cupos se abrieron y cuántas colisiones se omitieron.

> 💡 Solo se crean cupos completos: si al final de la jornada no cabe un cupo entero, ese no se crea. Una colisión es una hora en la que ese médico ya tenía cupo; no se duplica.

##### Copiar la agenda de un día a otro (Clonar Día)

1. Pulsa «Clonar Día».
2. Elige el médico, el «Día Origen» (el que ya tiene cupos) y el «Día Destino».
3. Pulsa «Clonar Agenda». Se replican los mismos horarios e intervalos en el día destino.

> 💡 El día origen debe tener cupos de ese médico y no puede ser el mismo día destino.

##### Moverte por el calendario

1. Usa «Ant», «Hoy» y «Sig» para cambiar de periodo.
2. Cambia la vista con «Mes», «Semana», «Día» o «Agenda» (lista).
3. Haz clic en un cupo para ver su médico, si está reservado o disponible y su EPS.

> 💡 El calendario muestra los cupos desde 30 días atrás.

#### Qué ves en la pantalla

- **Azul · Universal:** Cupo libre para pacientes de cualquier EPS (o particulares).
- **Verde · EPS Exclusiva:** Cupo libre que el asistente solo ofrece a afiliados de esa EPS.
- **Rojo · Reservado:** El cupo ya tiene una cita vigente.
- **Duración Base por Paciente:** 15 min (triage exprés), 20 min (cita general), 30 min (especialista) o 60 min (consulta larga).

#### Preguntas frecuentes

##### ¿Cómo borro un cupo?

El calendario todavía no tiene botón para borrar cupos. Para dejar de ofrecer la agenda de un médico, apaga «Reservas por WhatsApp» o «Estado Activo» en Médicos. Si necesitas borrar cupos concretos, pídelo en Soporte y ayuda.

##### ¿Por qué el asistente no ofrece un cupo que veo libre?

Revisa que: el cupo no sea exclusivo de otra EPS; el médico esté activo y con «Reservas por WhatsApp» encendido; el servicio esté activo; la hora no haya pasado; y «Agendar citas por el asistente» esté encendido en Configuración. También puede estar apartado unos minutos para otro paciente que lo eligió y está terminando su registro.

##### ¿Cuántas opciones de hora le muestra el asistente al paciente?

Las que definas en Configuración › Agenda que ofrece el asistente › «Horarios que ofrece el asistente» (entre 2 y 12; recomendado 6), repartidas entre mañana y tarde. Si ninguna le sirve, el paciente puede elegir la opción «Otro día», que aparece al final cuando hay cupos en días siguientes, o escribir lo que prefiere: «mañana», «el jueves 30», «en la tarde», «más temprano», «otro horario» o una hora («para las 3:30»). El asistente le busca cupos de eso dentro del plazo para agendar, sin repetir los que ya vio (con una hora, le muestra los más cercanos a ella); si pide un día después del plazo, le dice desde cuándo escribir. También entiende la letra dentro de una frase («Perdón, es la B») y, si dos horarios coinciden con lo que escribe, el médico que nombre («a las 9 con el doctor Santiago»). Si rechaza lo que ve («no me sirve», «no me da la hora», «ninguno») y no queda otro horario por el chat, le ofrece la lista de espera. Si pide «otra» u «otro horario» y no hay más, le dice que los que vio siguen disponibles y que, si ninguno le sirve, escriba «Lista de espera»; con «lista de espera» o «anóteme en la lista», en cualquier momento de ese menú, le pregunta si lo anota.

##### ¿El asistente le guarda el horario al paciente mientras se registra?

Sí, durante 10 minutos y solo dentro de AgenIA: mientras escribe su cédula, nombres y fecha de nacimiento, ese horario no se le ofrece a otro paciente del chat. El hospital sí puede tomarlo, porque AgenIA no escribe en su agenda. Si cuando confirma el horario ya no está, el asistente le muestra en el mismo mensaje los que quedan.

#### Si algo no sale bien

##### Sale «Médico inválido o sin servicio configurado».

Asígnale un servicio al médico en Médicos › Modificar Perfil.

##### Sale «La hora de inicio debe ser menor a la hora de fin».

Corrige la jornada: el fin debe ser posterior al inicio, el mismo día.

##### Sale «El rango de tiempo es muy corto…».

La jornada es más corta que la duración elegida. Alarga la jornada o elige una duración menor.

##### Sale «No se encontraron agendas en la fecha de origen para clonar».

Ese médico no tiene cupos el día origen. Elige otro día o crea primero los cupos.

##### Se abrieron 0 cupos y todo fueron colisiones.

Esos cupos ya existían. Mira el calendario en vista Día para confirmarlo.

### ⚕️ Médicos {#medicos}

- **Ruta:** `/dashboard/medicos`
- **Resumen:** Los perfiles de los médicos: su servicio, sus datos, su acceso al sistema y si se puede agendar con ellos por WhatsApp.
- **Relacionados:** [Servicios de salud](#servicios), [Agendas y cupos](#agenda), [Usuarios](#usuarios), [Espejo con el HIS](#espejo)
- **Palabras clave:** doctores, especialistas, profesionales, plantilla médica, staff, agregar doctor, tarjeta profesional, buscar médico, filtrar médicos, código del hospital

#### Para qué sirve

Cada médico tiene una tarjeta con su servicio, tarjeta profesional, cédula y teléfono. Crear un médico también le crea una cuenta para entrar a AgenIA con su correo y contraseña, donde verá su propia agenda. Desde aquí decides si está activo y si el asistente puede agendar citas con él. Solo el administrador crea, cambia o da de baja médicos, y cada cambio queda registrado con quién lo hizo y qué cambió (por ejemplo, encender o apagar su WhatsApp).

#### Paso a paso

##### Buscar un médico

1. Escribe en el buscador («🔎 Buscar por nombre, cédula, servicio…») lo que sepas de él: nombre o parte del nombre, cédula, servicio, tarjeta profesional, teléfono, correo o su código en el sistema del hospital (por ejemplo «RU69»). No importan mayúsculas ni tildes, y la cédula o el teléfono sirven sin puntos ni guiones.
2. Con varias palabras, aparecen los que tienen todas («yulieth general»).
3. Si quieres, acota con los botones «WhatsApp: Todos · ON · OFF» y «Estado: Todos · Activos · Inactivos»; cada uno dice cuántos hay.
4. «Mostrando X de Y médicos» dice cuántos quedaron. «Limpiar» quita la búsqueda y los botones.

##### Agregar un médico

1. Pulsa «🩺 Agregar Médico».
2. En «Credenciales (Login)», escribe su correo y una contraseña: al menos 10 caracteres, con letras y números, sin el usuario del correo y que no sea una de fábrica (como `temporal123`).
3. En «Datos Profesionales», escribe el nombre completo y la cédula, elige el «Servicio Adscrito» y, si los tienes, la tarjeta profesional y el teléfono.
4. Deja marcados «Estado Activo» y «Reservas por WhatsApp» si ya puede recibir citas.
5. Pulsa «Guardar Médico».

##### Pausar las citas por WhatsApp de un médico

1. Pulsa «Modificar Perfil» en su tarjeta.
2. Desmarca «Reservas por WhatsApp».
3. Guarda. El asistente deja de ofrecer sus cupos, de recordar sus citas y de responder por ellas. Si la clínica está conectada al hospital, sus citas se gestionan solo en el sistema del hospital (ni el asistente ni el panel las crean, cancelan o mueven); sin conexión, el personal puede seguir agendándolo.

##### Cambiar la contraseña de un médico

1. Pulsa «Modificar Perfil».
2. Escribe la nueva contraseña, con la misma regla que al crearlo.
3. Guarda.

> 💡 Al editar, si dejas la contraseña vacía, no cambia. Si pones una nueva, se cierran las sesiones que el médico tenga abiertas: entra de nuevo con la clave nueva.

#### Qué ves en la pantalla

- **Activo / Inactivo:** Si el médico está disponible para agendamiento.
- **📱 WhatsApp ON / OFF:** Si AgenIA trabaja con las citas de este médico: el asistente le agenda, recuerda sus citas, responde a sus pacientes y, si están encendidos, cancela o cambia la fecha — solo las de servicios activos en Servicios (un mismo médico puede atender medicina general y también hipertensos o lectura de exámenes). OFF: sus citas se ven en AgenIA (las trae el hospital), pero no reciben recordatorios ni se gestionan por el asistente ni por el panel; se manejan directamente en el sistema del hospital. En las agendas de programa (Gestantes, Hipertensión, Crecimiento y Desarrollo, Planificación Familiar), ON solo sirve para que las citas de medicina general que el hospital les pone tengan recordatorio: el asistente nunca agenda en ellas.
- **T.P (Licencia):** Su tarjeta profesional.
- **Código en el hospital:** Con la clínica conectada al hospital, el código del médico en el sistema del hospital (por ejemplo «RU69»). Sirve para buscarlo.
- **🗑️ Dar de baja:** Elimina al médico y su acceso. No se puede deshacer.

#### Preguntas frecuentes

##### ¿Qué diferencia hay entre «Estado Activo» y «Reservas por WhatsApp»?

«Estado Activo» dice si el médico está disponible en la clínica. «Reservas por WhatsApp» (WhatsApp ON) dice si AgenIA trabaja con sus citas: agendar, recordatorios, respuestas del asistente, cancelar y cambiar la fecha. El asistente solo agenda con médicos que tengan las dos cosas encendidas, y solo le escribe a los pacientes de médicos con WhatsApp ON por citas de servicios activos.

##### ¿Es mejor inactivar o dar de baja?

Inactivar. Dar de baja borra su acceso y su agenda futura, y no se puede deshacer. Inactivar lo saca del agendamiento y conserva todo.

##### Mi clínica está conectada al hospital: ¿cómo llegan los médicos del HIS?

Cada médico del hospital se empareja con su perfil de aquí en Espejo con el HIS › «Homologar médicos». Sin ese paso, el médico no recibe cupos ni citas del hospital.

##### ¿Por qué el paciente ve algunas agendas sin «Dr(a).», como «Programa de Hipertensión»?

Son agendas del hospital que no son una persona, por ejemplo los programas de hipertensión o de gestantes. Se le muestran al paciente con el nombre de la agenda, sin «Dr(a).» delante. El asistente no agenda en ellas, ni ofrece sus cupos a la lista de espera ni mueve citas hacia ellas, aunque estén en WhatsApp ON; el personal sí puede agendar en ellas desde Agendamiento. Si el hospital después le asigna un médico con nombre a la misma hora, al paciente le llega un mensaje corto con el nombre de su médico («su cita ya tiene médico asignado; la hora sigue igual») y la Bandeja no deja nada por hacer. Si le cambia la hora, recibe el aviso de cambio de siempre. Aquí los distingues por su código en el hospital.

#### Si algo no sale bien

##### Sale «Conflicto: el correo ya está en uso, o la cédula/Tarjeta Profesional ya existe en esta Clínica».

Ya hay una cuenta con ese correo (búscala en Usuarios) o un médico con esa cédula o tarjeta profesional.

##### No aparece el servicio que necesito en «Servicio Adscrito».

Créalo primero en Servicios de salud.

##### Al guardar sale un error sobre la contraseña.

No cumple la regla: al menos 10 caracteres, letras y números, sin el usuario del correo y que no sea una de fábrica (`admin123`, `temporal123`…). Escribe otra.

### 💉 Servicios de salud {#servicios}

- **Ruta:** `/dashboard/servicios`
- **Resumen:** El catálogo de especialidades que la clínica ofrece y que el asistente puede agendar.
- **Relacionados:** [Médicos](#medicos), [Agendas y cupos](#agenda), [Analíticas](#analiticas)
- **Palabras clave:** especialidades, catálogo, consultas, odontología, medicina general, tipo de cita

#### Para qué sirve

Cada médico pertenece a un servicio (Medicina General, Odontología, Pediatría…) y cada cupo hereda el servicio de su médico. Los servicios activos son el menú que el asistente le muestra al paciente cuando pide una cita, y con ellos se agrupan las Analíticas. Con la clínica conectada al hospital, cada cita trae el servicio que le dio el hospital, y AgenIA solo trabaja con las citas de servicios activos (y de médicos con WhatsApp ON): recordatorios, respuestas del asistente, cancelar y cambiar la fecha. Un servicio nuevo que el hospital crea en su sistema llega a AgenIA solo e inactivo, con el nombre «Servicio del hospital» y su código: el asistente no lo ofrece hasta que lo actives aquí. La excepción son las citas que agendó el propio asistente: si el hospital les cambia el servicio por uno inactivo, siguen recibiendo recordatorio y el paciente puede confirmarlas, cancelarlas o cambiarles la fecha por el chat. Crear, activar, inactivar o eliminar un servicio queda registrado con quién lo hizo.

#### Paso a paso

##### Crear un servicio

1. Pulsa «Alta de Especialidad».
2. Escribe el «Nombre Oficial del Servicio», tal como quieres que lo vea el paciente.
3. Deja marcada «Apertura Inmediata» si debe quedar activo ya.
4. Pulsa «Registrar».

##### Dejar de ofrecer un servicio sin borrarlo

1. Busca el servicio.
2. Apaga el interruptor de la columna «Servicio Habitado».
3. El asistente deja de mostrarlo; su historia se conserva.

##### Eliminar un servicio

1. Pulsa el botón de eliminar de la fila.
2. Confirma.

> 💡 Solo se puede eliminar si no tiene médicos asignados ni cupos creados. Si los tiene, inactívalo.

#### Qué ves en la pantalla

- **Especialista(s):** Cuántos médicos tienen asignado ese servicio.
- **Agendas Creadas:** Cuántos cupos se han creado para ese servicio (incluidos los pasados).
- **Servicio Habitado:** El interruptor de activo o inactivo.
- **Buscar Servicio…:** Filtra la tabla por nombre mientras escribes.

#### Preguntas frecuentes

##### ¿Qué pasa si inactivo un servicio?

El asistente deja de ofrecerlo en su menú, y AgenIA deja de trabajar con sus citas —salvo las que agendó el propio asistente—: no les manda recordatorio, el asistente no las cancela ni les cambia la fecha, y tampoco se pueden crear, cancelar ni mover desde el panel si la clínica está conectada al hospital (se hace en el sistema del hospital). Las citas y los cupos existentes no se borran.

##### ¿Qué le dice el asistente a quien pide un servicio que no está en el menú?

Si en el menú de servicios nombra uno que la clínica no agenda por el asistente —odontología, ecografías, laboratorio, lectura o resultados de exámenes, control de presión, diabetes o crónicos, cardiología, curaciones, crecimiento y desarrollo, control prenatal o especialistas, entre otros—, le dice que por ese medio no se agenda, con quién comunicarse, y le vuelve a mostrar el menú sin contarlo como un intento fallido. El control de presión, diabetes o crónicos lo reconoce también en el primer mensaje y cuando pregunta la EPS; si la persona apenas va a iniciar sus controles, le agenda medicina general. Si pide un trámite, como una autorización, le dice que por ese medio solo se agendan citas y con quién comunicarse. Si ese servicio está activo aquí, el asistente lo agenda como cualquier otro.

##### ¿Puedo cambiarle el nombre a un servicio?

Esta pantalla no permite editar el nombre. Si lo necesitas, pídelo en Soporte y ayuda.

#### Si algo no sale bien

##### Sale «Ya existe un servicio con ese nombre en esta clínica».

Búscalo en la tabla: quizá está inactivo. Actívalo en vez de crear otro.

##### Sale «No se puede eliminar. Tiene … médicos asignados y/o … slots de agenda».

Inactívalo con el interruptor. Así deja de ofrecerse sin perder la historia.

### 🏦 Aseguradoras (EPS) {#eps}

- **Ruta:** `/dashboard/eps`
- **Resumen:** Las EPS con las que la clínica tiene convenio y por las que el asistente puede agendar.
- **Relacionados:** [Padrón EPS](#padron), [Solicitudes de alta](#solicitudes-alta), [Agendas y cupos](#agenda)
- **Palabras clave:** aseguradoras, convenios, entidades, nit, régimen, subsidiado, contributivo, sura, sanitas, nueva eps

#### Para qué sirve

Cuando un paciente agenda, el asistente le pregunta su EPS y la busca en esta lista. Una EPS activa permite agendar por ella (si la persona está en su padrón). Una EPS suspendida es una que la clínica atiende, pero no por el asistente: al paciente se le pide agendar por teléfono con su EPS, sin ofrecerle la cita particular. Una EPS que no está en la lista la clínica no la atiende: el asistente le ofrece la cita particular (pago directo). Aquí también ves cuántos pacientes y citas tiene cada una. Solo el administrador crea, cambia, activa, inactiva o elimina EPS, y cada cambio queda registrado con quién lo hizo.

#### Paso a paso

##### Crear una EPS

1. Pulsa «Nuevo Convenio».
2. Escribe el nombre como lo dicen los pacientes (por ejemplo «Sura», «Sanitas», «Mutual Ser») y, si lo tienes, el NIT.
3. Deja marcado «Convenio Activo Inmediatamente».
4. Guarda.

##### Suspender (inactivar) un convenio

1. Busca la EPS por nombre o NIT.
2. Apaga el interruptor de «Estado Operativo». Queda «Suspendida».

> 💡 El asistente no agenda por una EPS suspendida: le dice al paciente que la agende por teléfono con su EPS y no le ofrece la cita particular.

##### Registrar una EPS que la clínica atiende pero no por el asistente

1. Pulsa «Nuevo Convenio».
2. Escribe el nombre como lo dicen los pacientes (por ejemplo «Nueva EPS») y su NIT.
3. Desmarca «Convenio Activo Inmediatamente».
4. Guarda. Queda «Suspendida»: a sus pacientes el asistente les pide agendar por teléfono, en vez de ofrecerles la cita particular.

#### Qué ves en la pantalla

- **NIT / Registro:** El NIT de la EPS, si lo registraste.
- **Métricas:** Pacientes afiliados (pctes.) y citas históricas de esa EPS.
- **Estado Operativo:** «Vigente» o «Suspendida».

#### Preguntas frecuentes

##### ¿Por qué un paciente de una EPS activa no puede agendar?

Lo más común: su cédula no está en el padrón de esa EPS (Padrón EPS), o la EPS no tiene convenio para su régimen (subsidiado o contributivo). La Caja Negra te dice el motivo exacto.

##### ¿Puedo eliminar una EPS?

Solo si no tiene pacientes ni citas. Si los tiene, suspéndela: deja de usarse y la historia se conserva.

##### ¿En qué orden ve el paciente las EPS en el asistente?

Las EPS activas en orden alfabético y Particular siempre de última. Si el paciente elige Particular, el asistente le aclara que es de pago directo, que la paga en el hospital y que su EPS no la cubre, y le pregunta si continúa; puede contestar Sí, No o la letra de su EPS. Desde el 17 de noviembre de 2026: antes Particular salía de primera y algunas personas la escogían sin saber qué era.

#### Si algo no sale bien

##### Sale «Ya existe una EPS con ese nombre o NIT en esta clínica».

Búscala: quizá está suspendida. Actívala en vez de crear otra.

##### La Caja Negra muestra «EPS no encontrada».

El paciente nombró una EPS que no existe aquí. Si hay convenio con ella, créala; si es otro nombre de una existente, revisa cómo está escrita.

##### La Caja Negra muestra «EPS sin convenio para su régimen».

La combinación EPS y régimen no se puede facturar en esta clínica. Si debería poder, pide la revisión en Soporte y ayuda.

### 🪪 Padrón EPS {#padron}

- **Ruta:** `/dashboard/padron`
- **Resumen:** El listado de afiliados de cada EPS habilitados para agendar por su EPS. Se carga por archivo CSV o Excel.
- **Relacionados:** [Aseguradoras (EPS)](#eps), [Solicitudes de alta](#solicitudes-alta), [Caja Negra (Auditoría)](#auditoria)
- **Palabras clave:** afiliados, altas, listado, base de datos, cargar archivo, csv, excel, importar, corte, censo, habilitar pacientes, aceptar errores, ignorar filas, encabezado, columna de cédula

#### Para qué sirve

Solo quien está en el padrón de su EPS puede agendar por esa EPS con el asistente. Las citas particulares (pago directo) no lo necesitan. Cada archivo que cargas es un «corte»: reemplaza por completo el padrón activo de la EPS elegida, así que quien no venga en el corte queda inactivo.

#### Paso a paso

##### Cargar (subir) o actualizar el padrón de una EPS

1. Si es la primera vez, descarga la «Plantilla CSV» para ver el formato.
2. Haz clic en el recuadro y elige el archivo .csv o .xlsx (máximo 6 MB), tal como lo manda la EPS. El sistema encuentra solo la columna con la cédula del afiliado (no la del cotizante), la del régimen y las de teléfono; las demás columnas y las filas de título se ignoran.
3. Elige la «EPS de este archivo». Si el archivo la menciona, se preselecciona sola: verifica que sea la correcta.
4. Pulsa «1. Validar archivo». No se toca nada todavía: solo ves el reporte.
5. Lee el reporte: afiliados listos, qué columnas usó, filas reacomodadas, errores, advertencias y cuántos quedarían desactivados.
6. Si algunas filas tienen error, corrige el archivo y valida de nuevo, o sigue sin ellas (ver «Importar aunque algunas filas tengan error»).
7. Pulsa «2. Importar corte».

> 💡 Un archivo es una EPS. Cambiar el archivo o la EPS obliga a validar otra vez. Puedes cargar el mismo archivo las veces que necesites.

##### Importar aunque algunas filas tengan error

1. Valida el archivo. Si solo fallaron algunas filas, el reporte sale en amarillo y dice cuántos afiliados sí se pueden importar.
2. Revisa la lista de errores (o descarga el «reporte completo»).
3. Marca «Acepto importar el resto e ignorar las … fila(s) con error».
4. Pulsa «2. Importar corte». Las filas con error no entran y quedan en el Historial de cargas como RECHAZADO.

> 💡 Si alguna de esas personas estaba activa en el padrón, queda inactiva hasta un corte que la traiga bien. Si el error es del archivo entero (no se encontró la columna de la cédula, no es un CSV, supera el máximo de filas), no hay nada que aceptar: hay que corregirlo.

##### Confirmar una baja masiva

1. Si el corte desactivaría más del 10 % del padrón activo de esa EPS, aparece un aviso en amarillo.
2. Revisa que el archivo esté completo: un archivo incompleto daría de baja a mucha gente.
3. Si es correcto, marca «Confirmo que el archivo es correcto y completo…» e importa.

##### Buscar a una persona en el padrón

1. Escribe su cédula o nombre en «Buscar por cédula o nombre…».
2. Pulsa «Buscar». La tabla muestra su EPS, teléfono, estado y última actualización.

##### Ver el historial de cargas

1. Pulsa «Historial de cargas».
2. Filtra por EPS, fechas o «Solo cortes con rechazos».
3. En el buscador por documento ves en qué cortes apareció una persona y qué le pasó en cada uno (creado, actualizado, reactivado, rechazado…).

##### Vaciar el padrón de una EPS

1. Abre «Vaciar padrón de una EPS».
2. Elige la EPS y qué borrar: todo, solo los activos o solo los inactivos.
3. Pulsa «Ver cuántos se eliminarían».
4. Escribe el nombre de la EPS para confirmar y pulsa «Eliminar definitivamente».

> 💡 Esto borra para siempre (no es una baja como la de un corte) y no se recupera recargando un archivo. Úsalo solo para limpiar errores.

#### Qué ves en la pantalla

- **Pacientes en padrón / Dados de alta (activos):** Total de registros y cuántos pueden agendar hoy.
- **De alta / Inactivo:** Activo: puede agendar por su EPS. Inactivo: no vino en el último corte.
- **Columnas usadas:** Qué columna del archivo tomó el sistema para la cédula, el régimen y el teléfono. Si no es la que esperabas, cámbiale el nombre en el archivo.
- **Filas reacomodadas:** Filas que venían corridas porque un nombre o una dirección traía un separador de más o de menos. El sistema las acomodó solo y sí se importan; la nota queda en el Historial de cargas.
- **Advertencias:** Líneas con cédula duplicada o inválida. No bloquean la importación: esas líneas se ignoran.
- **Errores:** Filas que no se pudieron leer, por ejemplo un régimen que no es SUBSIDIADO ni CONTRIBUTIVO. Puedes aceptar ignorarlas e importar el resto. En rojo, un error del archivo entero: hay que corregirlo.
- **(nombre en el HIS):** La persona está en el padrón pero su nombre lo tiene el sistema del hospital.

#### Preguntas frecuentes

##### ¿Qué pasa con alguien que estaba en el padrón y no viene en el nuevo archivo?

Queda inactivo: ya no puede agendar por esa EPS. Si vuelve en un corte posterior, se reactiva.

##### ¿Por qué no aparece mi EPS en la lista?

Solo aparecen las EPS activas. Créala o actívala primero en Aseguradoras (EPS).

##### ¿Mi archivo de Excel sirve tal cual?

Sí, si es .xlsx. Si está en otro formato, ábrelo y usa Archivo › Guardar como › CSV UTF-8 o Excel (.xlsx). No puede estar protegido con contraseña.

##### ¿Tengo que arreglar el archivo que manda la EPS?

No. Súbelo como llega: el sistema reconoce los encabezados aunque cambien de nombre entre un corte y otro (por ejemplo, Numero_Identificacion o Documento) y no confunde la cédula del afiliado con la del cotizante. Solo si sale «No se encontró la columna con la cédula del afiliado» hay que cambiarle el nombre a esa columna.

##### ¿El padrón cambia el régimen de un paciente?

Sí, al agendar o al cambiar la fecha de una cita por esa EPS. Si el padrón vigente de esa EPS dice con certeza que la persona es subsidiada o contributiva, y la ficha dice otra cosa, la ficha queda con lo del padrón y la cita va al hospital con el convenio de ese régimen. Si el padrón tiene dudas (la persona aparece en dos EPS o con dos regímenes), la ficha no se toca. En el panel manda lo que elijas en «Régimen del paciente» si lo cambias; si lo dejas como estaba, manda el padrón.

##### ¿Qué teléfono se guarda?

El primer celular que traiga la fila, buscando en todas las columnas de teléfono: primero las del afiliado y después las de su contacto. Si no hay celular, un fijo de 10 dígitos. Los números de 7 dígitos y el relleno como 2000000 no se guardan, y si una persona ya tenía uno así, se borra al cargar el corte.

#### Si algo no sale bien

##### Sale «Extensión no permitida».

Solo se aceptan .csv y .xlsx. Guarda el archivo en uno de esos formatos.

##### Sale «… parece ser … no un CSV de texto».

El archivo tiene extensión .csv pero es otro formato. Expórtalo como «CSV UTF-8 (delimitado por comas)» o cárgalo como .xlsx.

##### Sale «El archivo supera el tamaño máximo permitido (6 MB)».

Quita columnas que no se usan (solo hace falta la cédula) o divide el archivo.

##### El botón «2. Importar corte» no se activa.

Primero valida el archivo. Si hay filas con error, marca «Acepto importar el resto e ignorar…». Si hay aviso de baja masiva, marca la confirmación. Si el reporte sale en rojo, el archivo no se puede importar: corrige lo que dice.

##### Sale «No se encontró la columna con la cédula del afiliado».

El sistema no reconoció ningún encabezado como el documento del afiliado. El mensaje lista las columnas del archivo: cámbiale el nombre a la que tiene el documento por «cedula» y valida de nuevo.

## Categoría: Indicadores {#indicadores}

Cifras de citas, de conversaciones y de satisfacción de los pacientes.

### 📊 Analíticas {#analiticas}

- **Ruta:** `/dashboard/analytics`
- **Resumen:** Indicadores de las citas: total, completadas, canceladas, y cómo se reparten por especialidad, EPS, origen y día. El administrador abre aquí, con una clave, la página para compartir las cifras.
- **Relacionados:** [Canales en vivo](#canales), [Encuestas](#encuestas), [Visión General](#vision-general)
- **Palabras clave:** estadísticas, métricas, indicadores, kpi, reportes, informes, gráficas, business intelligence, bi, tendencias, analíticas de negocio, estadísticas para compartir, compartir resultados, clave, enlace público, subdominio, gerencia, informe

#### Para qué sirve

Responde preguntas de gestión: qué especialidad se pide más, qué EPS mueve más citas, cuántas llegan por el asistente frente a las del personal o del hospital, y cómo va el volumen día a día. Las cifras se calculan con la fecha de la cita, no con la fecha en que se agendó. Al final, el administrador tiene «Estadísticas para compartir»: una página con las cifras de AgenIA que se abre con una clave sencilla, para la gerencia o quien decida.

#### Paso a paso

##### Ver un periodo concreto

1. Elige la «Fecha Inicio» y la «Fecha Fin».
2. Pulsa «Filtrar».
3. Para volver a ver todo, pulsa la X («Limpiar filtros»).

> 💡 Los días se cuentan completos en hora de Colombia.

##### Compartir las estadísticas con una clave

1. En Analíticas, pulsa «🔗 Compartir estas cifras» (solo lo ve el Administrador) o baja a «Estadísticas para compartir». Viene cerrada: nadie la puede ver.
2. Escribe una clave de al menos 6 caracteres en «Clave para abrir la página» y pulsa «Abrir la página».
3. Copia el enlace con «Copiar» y compártelo junto con la clave solo con quien deba ver las cifras. Con «Abrir» la ves tú.
4. Quien abre el enlace escribe la clave una vez: queda dentro 30 días en ese navegador, y con «Salir» se olvida.
5. Para cambiar la clave, escribe la nueva en «Clave nueva» y pulsa «Cambiar la clave»: quien ya había entrado debe escribir la nueva.
6. Para cerrarla, pulsa «Cerrar la página» y confirma con «Sí, cerrar».

> 💡 La página muestra recordatorios enviados y leídos, gestiones por chat (confirmar, consultar, agendar, cancelar, cambiar fecha y avisar inasistencia), citas agendadas por chat, cupos devueltos, mensajes fuera de horario, asistencia con y sin recordatorio, cuánto espera el paciente por su cita (días desde que la pide hasta el día de la cita, por chat y por el personal del hospital, con cuántas quedan dentro de 3 días; minutos de conversación para conseguirla por chat; y horas desde que entra a la lista de espera hasta que recibe el cupo), qué tan ocupada estuvo la agenda de los médicos (mes a mes y por médico: cupos con cita del personal, con cita por chat y sin agendar) y, desde que el primer paciente recibe un aviso, los documentos de la consulta (avisos enviados, entregados y leídos por día, cuántos pacientes pidieron y recibieron sus documentos, archivos entregados y vistos, páginas abiertas, consultas que no se envían y bajas), sin datos de ningún paciente. Se recalcula cada día a las 6 a. m. con el día anterior completo: el día en curso no sale. Las gráficas por día muestran los últimos 30 días y las cifras cuentan desde el primer recordatorio. Si el equipo de AgenIA le dio a tu clínica una dirección corta para las estadísticas, esa también sirve con la misma clave.

#### Qué ves en la pantalla

- **Total Citas:** Todas las citas del periodo, en cualquier estado.
- **Completadas:** Citas que el sistema cerró como completadas. Marcar «✅ Asistió» en Visión General no las suma aquí: la asistencia se guarda aparte.
- **Canceladas:** Citas anuladas por el paciente, el personal o el hospital.
- **Demanda por Especialidad:** Barras con las citas de cada servicio.
- **Volumen de Agendamiento (Diario):** Citas por día de la cita.
- **Cuota de Mercado por EPS:** Reparto de citas por EPS. «Particular / Sin EPS» agrupa las citas sin EPS.
- **Origen de la Cita:** WHATSAPP, TELEGRAM, MANUAL (personal) y MIRROR (agendadas en el hospital).

#### Preguntas frecuentes

##### ¿Por qué el total no es igual a Completadas más Canceladas?

Porque el total también cuenta las citas vigentes (programadas), que todavía no tienen un cierre.

##### ¿Qué diferencia hay con Canales en vivo?

Analíticas mira las citas. Canales en vivo mira las conversaciones de WhatsApp y Telegram: quién escribe, cuántos agendan y dónde se pierden.

##### ¿Incluye las citas agendadas en el hospital?

Sí. Aparecen con origen MIRROR.

##### ¿La página de estadísticas muestra datos de pacientes?

No. Solo cuenta: cuántos recordatorios, mensajes, citas y gestiones hubo, sin nombres, teléfonos ni cédulas. Lo único con nombre son los médicos, en la ocupación de su agenda. Aun así va con clave porque son cifras de la operación del hospital, y no aparece en buscadores como Google.

##### ¿Cómo se lee la ocupación de la agenda de los médicos?

Cada mes y cada médico tiene una barra con tres partes: los cupos que agendó el personal (ventanilla, teléfono o panel), los que se agendaron por chat y los que quedaron sin agendar, es decir, que siguieron libres hasta su hora. La ocupación es la parte con cita. Solo cuentan los cupos cuya hora ya pasó, desde el primer mes de AgenIA; el mes en curso va hasta ayer. No cuentan los cupos que el hospital cerró sin cita, porque esa hora ya no estaba libre. Por médico se cuenta toda su agenda, también las citas de otros servicios en su turno, y primero van los que dejaron más cupos sin agendar. «Se agenda por chat» quiere decir que el asistente puede ofrecer sus cupos de los servicios que la clínica tiene activos. Un médico apagado para el chat, o una agenda de un servicio que el chat no ofrece, solo se llena por el personal: ahí se ve cuánta agenda se queda sin usar.

##### ¿Por qué la página de estadísticas no tiene las cifras de hoy?

Porque se recalcula una vez al día, a las 6 a. m., con el día anterior completo. Un día a medias se vería como una caída (a media mañana van pocos recordatorios). Antes de las 6 a. m. todavía muestra el corte del día anterior.

##### Olvidé la clave de las estadísticas. ¿Cómo la veo?

No se puede ver: se guarda cifrada. Pon una nueva en Analíticas › Estadísticas para compartir y compártela; quien había entrado con la anterior tendrá que escribir la nueva.

#### Si algo no sale bien

##### Sale «No pudimos cargar la información de analíticas».

El servicio de AgenIA no respondió. Recarga en un minuto; si sigue igual, repórtalo en Soporte y ayuda.

##### Una gráfica dice «Sin datos».

No hay citas en ese periodo. Amplía las fechas.

##### La página de estadísticas dice «Demasiados intentos con una clave equivocada».

Tras 5 claves equivocadas desde la misma conexión en 15 minutos (o 30 en total para la clínica) la página deja de comprobar por 15 minutos, para que nadie la adivine probando. Espera y escribe la clave correcta; si no la sabes, pídela al administrador.

##### El enlace de las estadísticas muestra «404» o «página no encontrada».

La página está cerrada: el administrador la abre poniendo una clave en Analíticas › Estadísticas para compartir. También pasa si el enlace quedó incompleto al copiarlo.

### 📈 Canales en vivo {#canales}

- **Ruta:** `/dashboard/canales`
- **Resumen:** WhatsApp y Telegram en cifras, actualizadas cada 30 segundos: quién escribe, cuántos agendan y dónde se pierden.
- **Relacionados:** [Caja Negra (Auditoría)](#auditoria), [Analíticas](#analiticas), [Configuración](#configuracion)
- **Palabras clave:** conversaciones, mensajes, tiempo real, monitor, conversión, embudo, horas pico, whatsapp, telegram, estadísticas del bot, autorización de datos, habeas data, ley 1581, consentimiento

#### Para qué sirve

Muestra lo que está pasando en las conversaciones del asistente. Te sirve para detectar a tiempo un problema (si sube «Con problema»), medir cuántos de los que escriben terminan con cita (la conversión) y saber a qué horas hay más movimiento. Mirar esta pantalla no gasta inteligencia artificial: solo cuenta lo que ya está en la base de datos.

#### Paso a paso

##### Elegir el periodo

1. Pulsa «Hoy», «Semana», «Mes» o «Año».
2. Para otras fechas, pulsa «Personalizado» y elige desde y hasta (la inicial no puede ser posterior a la final).

##### Pausar o actualizar las cifras

1. El punto verde «En vivo» indica que se actualiza cada 30 segundos mientras la pestaña está visible.
2. Pulsa ⏸ para pausar (útil para analizar sin que cambien los números) y ▶ para reanudar.
3. Pulsa ⟳ para actualizar en el momento.

##### Leer la gráfica de un canal

1. Cada canal tiene cuatro líneas: personas escribiendo, citas pedidas, escribieron y no agendaron, y con problema.
2. Haz clic en un nombre de la leyenda para ocultar o mostrar su línea.
3. Pulsa «Ver tabla» para ver los números exactos de cada tramo.

##### Ver quién autorizó el tratamiento de sus datos

1. Baja hasta «Autorización de datos», al final de la página.
2. Elige «7 días», «30 días» o «90 días».
3. Lee las cifras: a cuántas personas se les preguntó, cuántas aceptaron, cuántas no, cuántas no respondieron y el porcentaje de aceptación; debajo, por canal y por día.

#### Qué ves en la pantalla

- **Personas escribiendo:** Personas distintas que le escribieron al bot. Debajo, el total de mensajes.
- **Citas pedidas:** Citas agendadas por ese canal. «Conversión» es el porcentaje de quienes escribieron que agendó.
- **Escribieron y no agendaron:** Personas sin cita. No cuenta a quien vino a cancelar o reprogramar.
- **Con problema:** Personas con un fallo del bot o que abandonaron tras los reintentos.
- **Vinieron a gestionar una cita:** Personas que vinieron a cancelar o reprogramar.
- **Embudo de la conversación:** De quienes escribieron: cuántos agendaron, gestionaron una cita o no agendaron.
- **¿Qué pasó con las citas pedidas?:** Su estado actual: vigentes, atendidas, canceladas o no asistió.
- **Principales motivos de fallo:** Los 8 motivos más frecuentes, por canal.
- **Horas pico:** Mensajes por día de la semana y hora, de los dos canales juntos.
- **Autorización de datos:** Con su propio periodo (7, 30 o 90 días), si está encendida y con qué versión de la política, y cuántas personas aceptaron, no aceptaron, no respondieron o siguen con la pregunta abierta; cuántas dijeron que no y después que sí, y cuántas la retiraron. Cada persona cuenta una vez, por lo último que respondió. No se actualiza sola: vuelve a abrir la página para ver lo nuevo.

#### Preguntas frecuentes

##### ¿Por qué «Qué vinieron a hacer» y los motivos de fallo no muestran fechas antiguas?

Vienen de la Caja Negra del bot, que guarda un número limitado de días. La nota de cada tarjeta dice cuántos.

##### ¿Qué diferencia hay con la Caja Negra?

Canales en vivo cuenta. La Caja Negra te muestra cada caso para que puedas contactar al paciente.

##### ¿Qué quiere decir «No respondieron» en la autorización de datos?

Que el asistente le pidió la autorización y la conversación se cerró sin un sí ni un no (dejó de escribir o, tras varios recordatorios, el asistente cerró). «Esperando respuesta» son las conversaciones que siguen abiertas. Si la sección dice que está apagada, se enciende en Configuración › Privacidad (Ley 1581).

#### Si algo no sale bien

##### Crecen los casos de «Sin agenda disponible».

Abre más cupos en Agendas y cupos o revisa los médicos con «Reservas por WhatsApp» apagado.

##### Crecen los casos de «No está en el padrón de la EPS».

Actualiza el padrón de esa EPS y revisa las Solicitudes de alta.

##### Aparece «IA no disponible».

Ve a Configuración › Canales e IA y pulsa «Probar Servicio» en Salud de la Conexión.

##### Aparece «Error enviando la respuesta».

Revisa el canal de WhatsApp (token de Meta) en Configuración › Canales e IA.

### ⭐ Encuestas {#encuestas}

- **Ruta:** `/dashboard/encuestas`
- **Resumen:** La encuesta de satisfacción que responden los pacientes: las estrellas del asistente virtual y, si siguen, si recomendarían la IPS, cómo les fue y su comentario, con estadísticas, búsqueda y descarga a Excel.
- **Relacionados:** [Canales en vivo](#canales), [Analíticas](#analiticas), [Rastreo de paciente](#rastreo)
- **Palabras clave:** satisfacción, calificaciones, estrellas, opiniones, comentarios, feedback, nps, calidad, recomendaría, recomendación, experiencia, satisfacción global, indicador, excel, reporte, csat

#### Para qué sirve

Cuando una conversación con el asistente se cierra (por ejemplo, tras agendar, cancelar o cambiar una cita, o al quedar en lista de espera), el asistente le envía al paciente un enlace. Primero ve solo las estrellas para calificar al asistente virtual (de 1 a 5), que quedan guardadas apenas toca una. Después le aparecen dos preguntas sobre el hospital: si lo recomendaría a sus familiares y amigos (Sí o No) y cómo le fue en su experiencia (Buena, Regular, Mala o No responde), más un comentario opcional. Si se va después de las estrellas, la encuesta queda como «Solo estrellas». Aquí ves los resultados del periodo que elijas: los indicadores, cómo se reparten las respuestas, cómo cambian en el tiempo y por tipo de gestión, y cada encuesta con su detalle. Las respondidas antes del 30 de octubre de 2026 solo traen las estrellas y el comentario.

#### Paso a paso

##### Ver los indicadores de un periodo

1. Elige el periodo en «Periodo (envío)»: últimos 7 o 30 días, este mes, el mes anterior, últimos 90 días, este año, todo o fechas a tu gusto con «Personalizado».
2. Lee los cuatro recuadros de arriba: cuántas respondieron de las enviadas (y de ellas cuántas completas y cuántas solo estrellas), el promedio de estrellas del asistente, el porcentaje que recomendaría la IPS y el porcentaje con experiencia buena.
3. Baja a «Por gestión» para comparar a quienes agendaron, cancelaron o quedaron en lista de espera.

> 💡 El porcentaje de experiencia buena se calcula sin contar a quienes eligieron «No responde».

##### Encontrar las opiniones negativas

1. En «¿Cómo le fue?» pulsa la barra «Mala» (o elige «Mala» en el filtro del mismo nombre). La lista muestra solo esas encuestas.
2. Si quieres solo las que traen texto, pulsa «con comentario» en el recuadro de Respuestas o marca «Solo con comentario».
3. Pulsa una fila para leer el detalle completo; con las flechas pasas a la anterior o la siguiente.
4. Para quitar un filtro pulsa su etiqueta azul o «Limpiar filtros».

##### Buscar la encuesta de un paciente

1. Escribe en «Buscar» su nombre, su cédula, su teléfono o una palabra de su comentario.
2. Si no aparece, elige el periodo «Todo»: la búsqueda solo mira el periodo elegido.

##### Descargar a Excel

1. Deja puestos el periodo y los filtros que quieras.
2. Pulsa «Descargar Excel». El archivo trae la hoja «Encuestas» (una fila por encuesta, en el orden de la pantalla) y la hoja «Resumen» (los indicadores del periodo).

> 💡 La descarga lleva datos de pacientes y queda registrada con tu usuario. Trae hasta 5.000 encuestas; si hay más, acorta el periodo.

#### Qué ves en la pantalla

- **Respuestas:** Cuántas respondieron de las enviadas en el periodo (al menos las estrellas), cuántas están completas, cuántas son solo estrellas y, de las que no respondieron, cuántas tienen el enlace todavía abierto y cuántas vencieron.
- **Recomendaría la IPS:** Porcentaje que respondió Sí entre quienes respondieron la pregunta.
- **Experiencia buena:** Porcentaje que respondió Buena entre quienes respondieron Buena, Regular o Mala.
- **Asistente virtual:** Promedio de estrellas que le dieron al chat. Debajo de sus barras se comparan las estrellas de quienes completaron con las de quienes solo dieron estrellas; si se separan medio punto o más, la pantalla avisa que los porcentajes del hospital pueden no representar a todos.
- **Repartos:** Barras con cuántos respondieron cada opción de cada pregunta; pulsar una barra filtra la lista por esa respuesta y pulsarla otra vez quita el filtro.
- **Encuestas por día y Satisfacción:** Cuántas se enviaron y respondieron cada día, y cómo cambian los dos porcentajes. La satisfacción va por semana cuando el periodo pasa de 14 días, porque con pocas respuestas al día el porcentaje salta de 0 a 100. Con un solo día todo va por hora y con más de tres meses, por mes.
- **Por gestión:** Los mismos indicadores separados por lo que hizo el paciente con el asistente antes de recibir la encuesta.
- **Lista:** Cada encuesta con el paciente, sus estrellas, sus respuestas sobre el hospital, el comentario, la gestión y la fecha de envío (y la hora de su última respuesta). Si solo dio estrellas, en lugar de las respuestas del hospital dice «Solo estrellas»; si no respondió nada, «Enlace abierto» o «Venció sin respuesta». Las filas con experiencia mala se ven en rojo suave y las regulares en amarillo.
- **Ordenar:** Más recientes, más antiguas, peor o mejor calificación primero, respondidas recientemente o por paciente. También se ordena pulsando los títulos Paciente, Asistente y Enviada.

#### Preguntas frecuentes

##### ¿A quién se le envía la encuesta?

A quien cierra una gestión con el asistente: agendó, canceló, cambió la fecha o quedó en lista de espera. Nunca a quien reportó una posible emergencia. El enlace vale 24 horas y se usa una vez.

##### ¿Qué quiere decir «Cerrado por insultos»?

Que el asistente cerró la conversación porque la persona escribió una grosería, o la dijo en una nota de voz. Esas encuestas no guardan quién es la persona: salen como «Paciente anónimo». Desde el 13 de noviembre de 2026, una queja o un reclamo con molestia («qué grosería de hospital, tenía cita a las 8 y son las 9», «😡😡😡») ya no cierra la conversación: el asistente lamenta lo ocurrido, le da el teléfono del hospital para dejar su queja y sigue atendiéndole. Las tres encuestas «Cerrado por insultos» de octubre eran quejas de ese tipo.

##### ¿Qué quiere decir «Error técnico»?

Que el asistente cerró la conversación porque no logró entender a la persona: tras tres respuestas que no pudo interpretar, le da el teléfono del hospital y le envía la encuesta. Desde el 17 de noviembre de 2026, el mensaje que llega después de la tercera se atiende: si es una respuesta válida (la letra de una opción, «Sí» o «Salir»), la conversación sigue; solo se cierra si tampoco se entiende. Antes se cerraba fuera lo que fuera: en 5 de los 11 cierres del 15 de octubre al 17 de noviembre la persona había elegido bien.

##### ¿Qué le pregunta la encuesta al paciente?

Primero, cuántas estrellas le da al asistente virtual: es lo más fácil y se guarda apenas toca una. Luego, si sigue, dos preguntas sobre el hospital que debe responder para enviar: si lo recomendaría a sus familiares y amigos (Sí o No) y cómo le fue en su experiencia (Buena, Regular, Mala o la opción de no opinar). El comentario es opcional.

##### ¿Qué es «Solo estrellas»?

Que el paciente calificó al asistente y no envió las preguntas del hospital. Sus estrellas cuentan en el promedio y en la tasa de respuesta, pero no en los porcentajes de recomendación ni de experiencia. Mientras el enlace esté vigente (24 horas desde el envío) puede volver y completarla.

##### ¿Por qué algunas encuestas no tienen la respuesta de recomendaría ni de experiencia?

Porque se respondieron antes del 30 de octubre de 2026, cuando la encuesta solo pedía las estrellas y el comentario. No cuentan en esos dos porcentajes.

##### ¿El filtro de estado cambia las estadísticas?

No. Elegir solo las completas, las de solo estrellas, las de enlace abierto o las vencidas cambia la lista; los recuadros siguen contando todas las enviadas para que la tasa de respuesta tenga sentido. Los demás filtros sí cambian las estadísticas.

##### ¿Puedo responderle al paciente?

No desde esta pantalla. Si un comentario lo amerita, usa el teléfono de la fila o busca al paciente en Rastreo de paciente.

#### Si algo no sale bien

##### Sale «No se pudieron cargar las encuestas».

Pulsa «Refrescar». Si sigue, repórtalo en Soporte y ayuda.

##### No encuentro la encuesta de un paciente.

Revisa el periodo (elige «Todo») y quita los filtros con «Limpiar filtros». Si el paciente nunca se identificó con su cédula, la encuesta aparece como Paciente anónimo.

## Categoría: Administración {#administracion}

El asistente virtual, sus canales y sus reglas, las cuentas del personal y la conexión con el sistema del hospital.

### ⚙️ Configuración {#configuracion}

- **Ruta:** `/dashboard/configuracion`
- **Resumen:** El Resumen de los ajustes de la clínica, qué está encendido y qué falta, y las secciones donde se cambian: lo que hace el asistente, la agenda que ofrece, los recordatorios, su nombre y su voz, la base de conocimiento, los datos de la clínica, la privacidad, los canales y el hospital.
- **Relacionados:** [Qué puede hacer el asistente](#config-asistente), [Agenda que ofrece el asistente](#config-agenda), [Canales e IA](#config-canales), [Analíticas](#analiticas)
- **Palabras clave:** ajustes, configurar, opciones, chatbot, bot, asistente, resumen, qué está encendido, qué falta, pestañas, asistente virtual, integraciones

#### Para qué sirve

Configuración tiene una columna a la izquierda: arriba el Resumen y, debajo, las secciones por grupo. El asistente: Qué puede hacer el asistente, Agenda que ofrece el asistente, Recordatorios, Nombre, tono y voz, y Base de conocimiento. La clínica: Datos de la clínica y Privacidad (Ley 1581). Conexiones: Canales e IA y, si la clínica está conectada al sistema del hospital, Hospital (espejo). El Resumen dice de un vistazo cómo está cada ajuste, y cada línea lleva a ese ajuste para cambiarlo. Arriba salen en amarillo las cosas que faltan, como WhatsApp sin conectar, la base de conocimiento vacía o la clínica sin teléfono de soporte. En el celular, las secciones salen en una fila que se desliza de lado.

#### Paso a paso

##### Ver qué está encendido y cambiar un ajuste

1. Abre Configuración: llegas al Resumen.
2. Busca el ajuste en su bloque. Cada línea dice cómo está: el punto verde es encendido, el gris es apagado y el amarillo, algo que falta.
3. Pulsa la línea: te lleva a su sección y al ajuste, que queda enmarcado.
4. Cámbialo allí. Para volver, pulsa «Resumen» arriba de la columna.

> 💡 Cada sección tiene su dirección, así que puedes guardarla en favoritos o mandarle el enlace a otra persona del equipo con el mismo acceso.

#### Qué ves en la pantalla

- **Resumen:** Un bloque por sección con una línea por ajuste, su estado y el enlace para cambiarlo.
- **Lo que falta:** Avisos en amarillo arriba del Resumen, cada uno con el enlace para arreglarlo.
- **Columna de secciones:** El Resumen arriba y las secciones por grupo (El asistente, La clínica, Conexiones), con la abierta resaltada.
- **Interruptores:** Cada uno en una fila con su título, una línea y su estado. «¿Qué pasa si lo apago?» despliega la explicación completa. Si depende de otro que está apagado, se ve atenuado y dice que no aplica.

#### Preguntas frecuentes

##### ¿Dónde quedó lo de las pestañas de antes?

Configuración ya no va en pestañas. Lo de «Asistente Virtual» quedó repartido en Qué puede hacer el asistente, Agenda que ofrece el asistente (con «Horarios que ofrece», que antes iba junto al nombre), Recordatorios, Nombre, tono y voz, Privacidad (Ley 1581) y, con espejo, Hospital. «Días sin citas» está en Agenda que ofrece el asistente; «Integraciones (IA y Canales)», en Canales e IA; «Base de Conocimiento», en Base de conocimiento; y «Estadísticas», en Analíticas, con el botón «Compartir estas cifras». Los enlaces de antes siguen funcionando: llevan a la sección nueva.

##### ¿Los cambios se guardan solos?

Los interruptores y las listas se guardan al instante, en cuanto los cambias. Lo que se escribe (el nombre del asistente, el teléfono, el enlace de la política, las claves de WhatsApp o de la IA, la base de conocimiento) tiene su propio botón para guardar. Si queda algo sin guardar, la tarjeta dice «Hay cambios sin guardar» y salir de la sección pide confirmación.

#### Si algo no sale bien

##### Sale «No pudimos cargar…» en una sección.

Las demás secciones siguen funcionando. Recarga la página; si persiste, repórtalo en Soporte y ayuda.

##### Una línea del Resumen dice «No se pudo leer».

Ese dato no se pudo leer en el momento, por ejemplo porque el servidor de AgenIA tardó en responder. Las demás líneas sí están al día. Recarga en un minuto; si sigue igual, repórtalo en Soporte y ayuda.

### 🤖 Qué puede hacer el asistente {#config-asistente}

- **Ruta:** `/dashboard/configuracion/asistente`
- **Resumen:** Si el paciente puede agendar, cancelar y cambiar la fecha de su cita por WhatsApp o Telegram, y cuántas citas puede tener por el asistente al día y al mes.
- **Relacionados:** [Configuración](#configuracion), [Solicitudes de más citas](#solicitudes-citas), [Rastreo de paciente](#rastreo), [Espejo con el HIS](#espejo), [Agenda que ofrece el asistente](#config-agenda)
- **Palabras clave:** agendar, cancelar, cambiar fecha, reprogramar, apagar agenda, solo consultas, interruptores, operaciones del bot, límite de citas, tope de citas, máximo de citas, una cita al día, tres citas al mes, restricción, acaparar cupos, cuota, límite diario, límite mensual

#### Para qué sirve

Tres interruptores deciden qué puede hacer el paciente con el asistente: agendar citas nuevas, cancelar y cambiar la fecha de una cita. Con los tres apagados, el asistente solo consulta citas. Debajo está el límite de citas por paciente, que evita que una misma persona acapare los cupos: si ya tiene el máximo de citas de ese servicio para ese día o ese mes, el asistente no le agenda otra (ni le asigna un cupo de la lista de espera, ni le cambia una cita a esa fecha), le pide disculpas, le da el teléfono del hospital y le envía un enlace para pedir una revisión, que llega a Solicitudes de más citas. Al empezar vienen encendidos con 1 cita al día y 3 al mes.

#### Paso a paso

##### Decidir qué puede hacer el paciente con el asistente

1. Abre Configuración › Qué puede hacer el asistente.
2. Enciende o apaga «Agendar citas por el asistente», «Cancelar citas por el asistente» y «Cambiar la fecha de una cita por el asistente».
3. Cada interruptor se guarda al instante y aplica desde el siguiente mensaje del paciente.

> 💡 Con una operación apagada, el asistente le dice al paciente que se comunique con el hospital y qué sí puede hacer por ahí. Con las tres apagadas, solo consulta citas. Si la clínica está conectada al hospital, cada interruptor manda en todo: encendido, la operación se hace por el asistente y desde el panel y llega al sistema del hospital (el asistente solo le confirma al paciente cuando el hospital lo registró); apagado, no se puede hacer en AgenIA —ni por el asistente ni desde el panel— y se hace directamente en el sistema del hospital. Cada cambio queda en la auditoría del espejo. Sin conexión al hospital, el personal sigue haciendo todo desde el panel.

##### Cambiar el máximo de citas por paciente

1. En Configuración › Qué puede hacer el asistente, baja a «Límite de citas por paciente». En «Citas por paciente en un mismo día» o «en un mismo mes», escribe el máximo en «Máximo de citas por día / por mes».
2. Revisa a la derecha el «Mensaje que recibe el paciente».
3. Pulsa «Guardar cambios».

> 💡 Aplica desde el siguiente mensaje que reciba el asistente, sin reiniciar nada. El día va de 1 a 10 y el mes de 1 a 31.

##### Apagar o encender un límite de citas

1. En «Límite de citas por paciente», pulsa el interruptor del límite (día o mes): verde es encendido.
2. Pulsa «Guardar cambios».

> 💡 Con un límite apagado el asistente no revisa cuántas citas tiene el paciente en ese periodo. Los dos son independientes.

#### Qué ves en la pantalla

- **Veces que se aplicó el límite:** Cuántas veces en los últimos 30 días el asistente frenó una cita o un cambio de fecha por el límite.
- **Solicitudes radicadas / Pendientes por revisar:** Cuántos pacientes pidieron revisión en 30 días y cuántas esperan decisión. La tarjeta de pendientes lleva a Solicitudes de más citas.
- **Mensaje que recibe el paciente:** Un ejemplo de lo que le escribe el asistente, con los valores que estás editando.
- **Cómo se cuenta:** Las reglas del conteo y quién hizo el último cambio y cuándo.

#### Preguntas frecuentes

##### ¿Cómo pide un paciente cancelar su cita por el chat?

Escribiendo, por ejemplo, «cancelar cita», «necesito cancelar mi cita», o «no puedo asistir» si acaba de recibir el recordatorio. Desde el 17 de noviembre de 2026 también entiende «Cancelar una cita», «Cancelación de cita» o «Es para cancelar una cita» cuando ya le mostró el menú de servicios o el de la EPS: le pregunta si deja el agendamiento para cancelar y, con un «Sí», le pide la cédula. Antes le contestaba «Perfecto, con gusto le agendo su cita» (pasó 12 veces, con 10 personas, desde el 28 de octubre). «Cancelar» a secas sigue siendo salir de lo que estaba haciendo. Con «Cancelar citas por el asistente» apagado, recibe el aviso de que por ahí no se cancela y con quién hacerlo.

##### ¿Por qué el asistente a veces pide el documento dos veces?

Porque el documento llegó antes de que el asistente pudiera buscar al paciente: lo escribió en el primer mensaje, o eligió un sábado sin ser de zona rural y luego otro día. Si AgenIA ya tiene su ficha completa (nombre, fecha de nacimiento, sexo y, con EPS, régimen), va directo al resumen. Si no, al elegir el horario le dice «¿me escribe de nuevo el número de documento del paciente?» y sigue el registro completo: a un paciente nuevo le pide sus nombres, apellidos, fecha de nacimiento y sexo. Si responde sin número («el mismo»), sigue con el que ya dio. Antes saltaba el registro y confirmaba con «Listo, Paciente»: el 21 de noviembre de 2026 el hospital rechazó así una cita y, al reintentar, quedó creado en su sistema un paciente con el nombre «Paciente Registrado». Una ficha con ese nombre de relleno ahora se trata como de paciente nuevo, se corrige al agendar, y AgenIA nunca le manda al hospital lo necesario para crear un paciente con ese nombre.

##### ¿Se cuenta por el día en que pidió la cita o por el día de la cita?

Por el día de la cita. «Una cita al día» quiere decir una cita para el mismo día; el mes es el del calendario (del 1 al último día).

##### ¿Qué citas cuentan?

Las citas vigentes del paciente en la clínica **del mismo servicio que pide**, agendadas o ya atendidas, sin importar si las agendó el asistente, el personal o el hospital. Si pide medicina general, sus citas de odontología, psicología u otros servicios no cuentan. Las canceladas tampoco.

##### ¿El personal también tiene este límite?

No. Solo el asistente (WhatsApp y Telegram). Desde Agendamiento se puede agendar sin límite, por ejemplo después de aprobar una solicitud.

##### ¿Qué teléfono le da el asistente al paciente?

El teléfono de soporte de la clínica. Si no está registrado, la pantalla lo avisa en amarillo, con el enlace a Configuración › Datos de la clínica para escribirlo, y el asistente le dice que se comunique con el hospital, sin número.

##### ¿Y si el paciente está agendando para otra persona de su familia?

El aviso dice de quién es la cédula que dio (nombre y los últimos cuatro números) y que, si la cita es para otra persona, escriba «Hola» y dé la cédula de esa persona. Si justo después escribe solo «Cancelar», el asistente entiende que deja esa solicitud: le dice que no agendó nada más y que, si quiere anular una cita, escriba «Cancelar mi cita». No le ofrece anular la que ya tiene.

##### ¿Quién puede cambiar el límite de citas?

Solo el Administrador. El Agente de Reservas no lo ve, pero sí atiende Solicitudes de más citas. Debajo del límite queda quién hizo el último cambio y cuándo.

#### Si algo no sale bien

##### Un paciente dice que no tiene citas y el asistente no lo deja agendar.

Búscalo en Rastreo de paciente: puede tener una cita del mismo servicio en ese día o mes agendada por el hospital o por el personal, y esas también cuentan.

##### El botón «Guardar cambios» del límite está gris.

No hay cambios por guardar: modifica un valor o un interruptor primero.

### 🗓️ Agenda que ofrece el asistente {#config-agenda}

- **Ruta:** `/dashboard/configuracion/agenda`
- **Resumen:** Qué cupos le ofrece el asistente al paciente: hasta qué día, qué días u horas no, los sábados, qué parte de la agenda de cada médico y cuántas opciones a la vez.
- **Relacionados:** [Configuración](#configuracion), [Agendas y cupos](#agenda), [Qué puede hacer el asistente](#config-asistente), [Canales en vivo](#canales)
- **Palabras clave:** días sin citas, bloquear sábados, festivos, horario sin citas, calendario, plazo para agendar, días adelante, fecha lejana, limitar fechas, máximo de días, reserva presencial, porcentaje, tope por médico, ventanilla, zona rural, campo, sábados, horarios que ofrece, cuántas opciones

#### Para qué sirve

Reúne las reglas de los cupos que ofrece el asistente, en este orden: el plazo máximo para agendar (hasta cuántos días adelante), los días u horas sin citas (un calendario), los sábados para la zona rural, qué parte de la agenda de cada médico toma el asistente y cuántos horarios muestra a la vez. Todo se guarda al instante y aplica desde el siguiente mensaje. El personal y el hospital agendan sin estas reglas.

#### Paso a paso

##### Limitar hasta qué día ofrece citas el asistente

1. En Configuración › Agenda que ofrece el asistente, elige el «Plazo máximo para agendar» (por defecto, «Sin límite»).
2. Los días se cuentan desde hoy, incluido, y sin contar domingos ni festivos: con 4 días, un viernes el asistente ofrece citas para el viernes, el sábado, el lunes y el martes; si el lunes es festivo, hasta el miércoles. Debajo verás las fechas reales, por ejemplo «se ofrecen citas hasta el martes 27 de octubre; desde el miércoles 28 de octubre, no», con los domingos y festivos marcados como días que no cuentan. Con «Sábados por el asistente» en «Solo zona rural», el sábado tampoco cuenta, porque el hospital abre la agenda del sábado ese mismo día: con 4 días, un jueves el asistente ofrece citas hasta el martes, y el sábado se sigue ofreciendo (en la fila aparece como «no cuenta, se ofrece igual»).
3. Se guarda al instante y aplica al agendar, al cambiar la fecha de una cita y a la lista de espera. Cada día que pasa se abre un día nuevo.
4. Revisa el aviso de abajo: dice cuántos cupos puede ofrecer hoy el asistente con ese plazo. Si no puede ofrecer ninguno (por ejemplo, 2 días un viernes con los sábados bloqueados), lo avisa en amarillo con el primer día que tiene cupos, desde cuándo lo verán los pacientes y el plazo mínimo para ofrecerlo desde hoy.
5. Al pie aparece el último cambio: quién lo hizo, de cuánto a cuánto y cuándo.
6. Para quitar el límite, elige «Sin límite».

> 💡 Cuenta la fecha de la cita, no la del mensaje, y solo aplica al asistente (WhatsApp y Telegram): el personal agenda desde el panel y el hospital en su sistema para cualquier fecha, y las citas ya agendadas no cambian.

##### Bloquear días u horas sin citas por el asistente

1. Abre Configuración › Agenda que ofrece el asistente y baja a «Días sin citas».
2. En el calendario, pulsa el día (los que ya pasaron no se pueden elegir).
3. En «¿Qué quiere bloquear?», elige «Todo el día» o «Unas horas». Con «Unas horas», escribe «Desde» y «Hasta»: no se ofrecen las citas que empiecen desde la hora inicial y antes de la final (de 8:00 a 10:00 quita la de las 9:40, no la de las 10:00).
4. Si se repite, marca «Repetir todos los …» (por ejemplo, «Repetir todos los sábados»): vale ese día y el mismo día de cada semana en adelante.
5. Si quieres, escribe el motivo. Revisa la frase de resumen («El asistente no ofrecerá citas todos los sábados, todo el día…») y pulsa «Bloquear».
6. Para deshacerlo, en «Bloqueos activos» pulsa «Quitar» y confirma.

> 💡 Aplica solo al asistente (WhatsApp y Telegram) y cuenta la hora de la cita, no la del mensaje: un paciente que escribe un sábado sí puede agendar para el lunes. Las citas ya agendadas no cambian, y los agendadores siguen agendando esos días desde el panel y en el sistema del hospital. En el calendario, rojo es todo el día sin citas y ámbar, algunas horas.

##### Abrir los sábados por el asistente solo para la zona rural

1. En Configuración › Agenda que ofrece el asistente, en «Sábados por el asistente», elige «Solo zona rural» con el porcentaje que quieras (por defecto, «Sin regla especial»). Con 50 %, de un médico con 24 cupos un sábado el asistente agenda hasta 12 citas, y solo a personas del campo; el resto queda para agendar en el hospital. «Solo zona rural, sin tope» deja al asistente tomar todo lo libre del sábado, siempre solo para la zona rural.
2. El asistente reconoce a la persona del campo por el campo «Zona» de su ficha en el hospital (pestaña «Datos Complementarios»: urbano o rural). El agente del hospital manda la lista de pacientes con zona rural una vez al día (solo los números de documento), y la primera vez en la hora siguiente a encender la regla. Mientras no llegue, el asistente no ofrece sábados; el recuadro lo avisa.
3. Si los sábados están cerrados en «Días sin citas», quita ese bloqueo después de encender «Solo zona rural»: mientras siga, el asistente no ofrece sábados. Mientras «Solo zona rural» esté encendida, el sábado no cuenta para el «Plazo máximo para agendar» (ver arriba): así, de miércoles a viernes el asistente alcanza la agenda que el hospital ya abrió para la semana siguiente.
4. Revisa el recuadro: dice cuántos pacientes de zona rural trae la lista y cuándo llegó, y si los sábados siguen en «Días sin citas». La tabla de «Parte de la agenda para el asistente» muestra el tope del sábado y lo marca «🌾 solo zona rural».
5. Al pie aparece el último cambio: quién lo hizo, de cuánto a cuánto y cuándo.
6. Para volver a lo de antes, elige «Sin regla especial» (y, si quieres los sábados cerrados, vuelve a ponerlos en «Días sin citas»).

> 💡 El asistente ofrece los sábados a todos, como un día más, y no dice que son para la zona rural. Al dar el documento de quien va a la cita, revisa la zona; si no dice rural, le pide con amabilidad comunicarse con el hospital (con su teléfono) o acercarse a la ventanilla para la cita del sábado, y le muestra los horarios de otros días, ya sin sábados. Si elige uno y AgenIA todavía no tiene su ficha completa, le pide escribir de nuevo el documento para registrarle con su nombre, fecha de nacimiento y sexo. Solo limita al asistente: el personal y el hospital agendan sábados como siempre. Requiere que el agente del hospital esté actualizado.

##### Reservar parte de la agenda para agendar en el hospital

1. En Configuración › Agenda que ofrece el asistente, elige la «Parte de la agenda para el asistente» (por defecto, «Sin reserva»).
2. El porcentaje es lo máximo que el asistente puede agendar de cada médico, cada día. Con 80 %, de un médico con 20 cupos un día el asistente agenda hasta 16 citas; los otros 4 cupos solo se agendan en el hospital (ventanilla o teléfono).
3. Se guarda al instante y aplica al agendar, al cambiar la fecha de una cita y a la lista de espera.
4. Revisa la tabla de abajo: por cada uno de los próximos días muestra los cupos de la agenda, cuántas citas lleva el asistente y cuál es su tope, cuántas dio el hospital, cuántos cupos quedan libres y si el asistente todavía puede agendar.
5. Al pie aparece el último cambio: quién lo hizo, de cuánto a cuánto y cuándo.
6. Para quitar la reserva, elige «Sin reserva».

> 💡 Solo limita al asistente (WhatsApp y Telegram). El personal agenda desde el panel y el hospital en su sistema sin tope; el sistema del hospital no cambia ni muestra la reserva, y las citas ya agendadas se conservan aunque bajes el porcentaje. Se redondea a favor del hospital: con 7 cupos, el asistente agenda 5; una agenda de un solo cupo queda para el hospital.

##### Elegir cuántos horarios ofrece el asistente

1. En Configuración › Agenda que ofrece el asistente, baja a «Horarios que ofrece el asistente».
2. Elige cuántas opciones de cita muestra cuando el paciente agenda o cambia la fecha: entre 2 y 12 (se recomiendan 6).
3. Se guarda al instante: el recuadro dice cómo se reparten entre mañana y tarde, y aplica desde la siguiente búsqueda de cupos.

#### Preguntas frecuentes

##### ¿Qué pasa si un paciente pide una cita más allá del plazo máximo para agendar?

El asistente le dice que para esa fecha no encontró cupos y le muestra los más próximos dentro del plazo. Si dentro del plazo no queda ningún cupo pero sí más adelante, le dice hasta qué día se agenda por ahora y desde qué día escribir para ver los siguientes («por ahora agendamos citas hasta el sábado 24 de octubre… escríbanos desde el domingo 25 de octubre»), y también le ofrece la lista de espera. Si alguien ya tenía la oferta en pantalla cuando acortaste el plazo, al responder se le dice que ese horario ya no está y se le ofrecen otros.

##### ¿Y a quien quiere cambiar la fecha de su cita?

Si dentro del plazo no hay otro horario pero sí más adelante, el asistente le dice que su cita sigue en pie y desde qué día escribir para cambiarla. No le ofrece cancelarla.

##### ¿Dónde veo quién cambió el plazo?

Al pie de «Plazo máximo para agendar» aparece el último cambio, con quién lo hizo y cuándo. Cada cambio queda además en la auditoría del espejo.

##### ¿Qué pasa con un paciente que pide cita para un día bloqueado?

El asistente no le ofrece horarios de ese día: le muestra los de otros días. Si alguien ya tenía la oferta en pantalla cuando bloqueaste el día, al responder se le dice que ese horario ya no está y se le ofrecen otros. Lo mismo al cambiar la fecha de una cita y en la lista de espera.

##### ¿«Días sin citas» es lo mismo que apagar «Agendar citas por el asistente»?

No. Apagar «Agendar» detiene todas las citas nuevas por el asistente, de cualquier día. «Días sin citas» solo quita los días u horas elegidos; el resto se sigue ofreciendo.

##### ¿Cómo sabe el asistente quién vive en el campo?

Por el campo «Zona» de la ficha del paciente en el sistema del hospital (urbano o rural), el mismo que llena recepción. El agente del hospital manda cada día la lista de documentos con zona rural. En noviembre de 2026 casi todas las fichas lo tenían lleno y coincidía con la zona del barrio en 97 de cada 100. El asistente no le pregunta a la persona si vive en el campo.

##### ¿Por qué el asistente no le dio el sábado a una persona del campo?

Porque su ficha en el hospital no dice zona rural (o es un paciente que el hospital todavía no tiene). El asistente no le dice eso: le pide comunicarse con el hospital o acercarse a la ventanilla para la cita del sábado. Para que pueda agendar el sábado por el chat, recepción debe corregir la zona en su ficha; el cambio se ve en AgenIA al día siguiente.

##### ¿Por qué el asistente dice que ya no quedan cupos si la agenda tiene cupos libres?

Puede ser por dos razones, y el asistente dice cuál. La más común: los cupos libres que quedan están apartados para otras personas mientras confirman. Casi siempre son ofertas a quienes ya estaban en la lista de espera (media hora), o pacientes del chat que están terminando de agendar (diez minutos). Pasa sobre todo cuando el hospital abre agenda en la mañana, porque los cupos nuevos se ofrecen primero a la lista. El asistente se lo dice así al paciente y le ofrece la lista de espera: si alguno no se toma, vuelve a quedar libre.

La otra: la clínica reservó parte de la agenda para agendar en el hospital («Parte de la agenda para el asistente») y el asistente ya agendó su parte con esos médicos esos días. Le dice al paciente que por ese medio ya no quedan cupos y le ofrece la lista de espera; no lo manda al hospital, porque esa parte es para quien no usa el chat. En la tabla del ajuste se ve qué días el asistente ya tomó su parte.

##### ¿La ventanilla del hospital ve algo distinto con la reserva?

No. El sistema del hospital no cambia: el personal ve y agenda los cupos como siempre. Cuánto lleva el asistente y cuánto queda se ve en la tabla del ajuste, en Configuración.

##### ¿Qué pasa con las citas ya agendadas si bajo el porcentaje?

Se conservan todas. Si el asistente ya pasó de su nueva parte con un médico un día, solo deja de agendar más con ese médico ese día.

##### ¿El hospital puede agendar más de su parte?

Sí. El porcentaje solo limita al asistente. Si el hospital agenda más, lo toma de los cupos que el asistente todavía no había agendado.

### 🔔 Recordatorios {#config-recordatorios}

- **Ruta:** `/dashboard/configuracion/recordatorios`
- **Resumen:** El mensaje que recibe el paciente antes de su cita: si sale, a quién y con cuánta anticipación mínima.
- **Relacionados:** [Configuración](#configuracion), [Visión General](#vision-general), [Canales e IA](#config-canales)
- **Palabras clave:** recordatorio, recordar cita, aviso antes de la cita, mensaje automático, anticipación, solo chat, apagar recordatorios

#### Para qué sirve

Tres ajustes de los recordatorios automáticos: encenderlos o apagarlos, enviarlos solo a quien agendó por el chat y la anticipación mínima (si a la cita le falta menos, no sale). Se guardan al instante. El botón de recordatorio manual de la Visión General funciona siempre.

#### Paso a paso

##### Encender o apagar los recordatorios automáticos

1. En Configuración › Recordatorios, usa el interruptor «Recordatorios automáticos de citas».
2. Aplica de inmediato. Al encenderlos, las citas que aún estén dentro del plazo reciben el suyo.

> 💡 Fuera de las 24 horas de conversación, WhatsApp exige la plantilla «Recordatorio de cita» (Configuración › Canales e IA).

##### Enviar recordatorios solo a quien agendó por el chat

1. En Configuración › Recordatorios, usa el interruptor «Recordatorios solo a pacientes que agendaron ellos mismos».
2. Encendido, el recordatorio automático solo sale para las citas que el paciente agendó por WhatsApp o Telegram. Las que agendó el personal desde el panel o el hospital no lo reciben.
3. Aplica de inmediato. Si lo apagas, las citas que aún estén dentro del plazo reciben el suyo.

> 💡 Solo funciona con los recordatorios automáticos encendidos. No cambia nada más: las citas se agendan, cancelan y atienden igual, y el botón de recordatorio manual de Visión General sigue sirviendo para cualquier cita.

##### No enviar el recordatorio a citas que están por empezar

1. En Configuración › Recordatorios, elige la «Anticipación mínima del recordatorio» (por defecto, 1 hora).
2. Si a la cita le falta menos de ese tiempo, el recordatorio automático no sale. Sirve para las citas que el hospital agenda el mismo día, minutos antes, con el paciente ya ahí.
3. Aplica de inmediato. «Sin mínimo» vuelve a enviar el recordatorio aunque la cita esté por empezar.

> 💡 La cita no se marca como recordada: si la mueven a una hora más lejana, el recordatorio puede salir. El botón de recordatorio manual de Visión General no se afecta.

#### Preguntas frecuentes

##### Con «recordatorios solo a pacientes que agendaron ellos mismos», ¿qué citas no reciben recordatorio?

Las que agendó el personal desde el panel y las que llegaron del sistema del hospital. Una cita que el paciente agendó por el chat lo sigue recibiendo aunque después el personal le cambie la fecha.

### 🗣️ Nombre, tono y voz {#config-identidad}

- **Ruta:** `/dashboard/configuracion/identidad`
- **Resumen:** Cómo se llama el asistente, si trata de usted o de tú, y la voz con la que responde los audios.
- **Relacionados:** [Configuración](#configuracion), [Base de conocimiento](#config-conocimiento), [Canales e IA](#config-canales)
- **Palabras clave:** nombre del asistente, tono, formal, informal, usted, tú, voz, audio, elevenlabs, google tts, género de la voz, nota de voz

#### Para qué sirve

El nombre con el que se presenta el asistente y su tono (formal, de usted, o informal, de tú) se guardan con el botón «Guardar configuración». Debajo está la voz: el proveedor, el género y cómo suena, con su propio botón y una prueba.

#### Paso a paso

##### Cambiar el nombre y el tono del asistente

1. En Configuración › Nombre, tono y voz, escribe el «Nombre del asistente virtual» (hasta 40 caracteres).
2. Elige el tono: «Formal» (trato de usted, opciones A/B/C) o «Informal» (trato de tú, conversacional). La vista previa muestra cómo se verá.
3. Pulsa «Guardar configuración».

> 💡 Cuántos horarios ofrece el asistente ya no está aquí: se elige en Configuración › Agenda que ofrece el asistente y se guarda al instante.

##### Configurar la voz del asistente

1. En Configuración › Nombre, tono y voz, baja a «Voz del asistente».
2. Elige el género de la voz y el proveedor: ElevenLabs (más natural, requiere clave de API de la clínica) o Google Cloud TTS (siempre disponible).
3. Ajusta la voz, el tono y la velocidad si quieres.
4. Pulsa «Guardar configuración de voz» y luego pruébala: verás la latencia y si el audio se generó.

> 💡 Si ElevenLabs falla (sin cuota o sin respuesta), el asistente usa Google automáticamente.

#### Preguntas frecuentes

##### ¿El tono cambia lo que hace el asistente?

No. Solo cambia el lenguaje y la forma de los mensajes; las reglas de agendamiento son las mismas.

### 📚 Base de conocimiento {#config-conocimiento}

- **Ruta:** `/dashboard/configuracion/conocimiento`
- **Resumen:** Lo que el asistente responde sobre la clínica: horarios, dirección, tarifas, EPS con convenio y teléfonos.
- **Relacionados:** [Configuración](#configuracion), [Nombre, tono y voz](#config-identidad)
- **Palabras clave:** base de conocimiento, preguntas frecuentes, faq, información de la clínica, horarios, dirección, tarifas, teléfonos

#### Para qué sirve

Un texto con la información de la clínica que el asistente usa para responder preguntas de los pacientes. Es lo único que responde sobre la clínica: lo que no esté aquí no lo sabe.

#### Paso a paso

##### Escribir la base de conocimiento

1. Abre Configuración › Base de conocimiento.
2. Escribe la información de la clínica por secciones: horarios, dirección, urgencias, tarifas, EPS con convenio, teléfonos, protocolos de visita.
3. Pulsa «Guardar Base de Conocimiento».

> 💡 El asistente solo responde lo que está escrito aquí: no inventa datos. Si está vacía, responde que no tiene información disponible.

#### Preguntas frecuentes

##### ¿Qué pasa si algo no está en la base de conocimiento?

Solo responde lo que está escrito aquí: no inventa datos. Si no lo encuentra, responde que no tiene esa información disponible. Por eso conviene escribir lo que más preguntan los pacientes: horarios, dirección, tarifas, EPS con convenio y teléfonos.

### 🏢 Datos de la clínica {#config-clinica}

- **Ruta:** `/dashboard/configuracion/clinica`
- **Resumen:** El teléfono de soporte que el asistente les da a los pacientes, quién recibe las alertas de posible emergencia, el nombre y el logo, y los datos del responsable del tratamiento de datos.
- **Relacionados:** [Configuración](#configuracion), [Privacidad (Ley 1581)](#config-privacidad), [Caja Negra (Auditoría)](#auditoria), [Canales e IA](#config-canales)
- **Palabras clave:** teléfono de soporte, número de la clínica, contacto, celular, fijo, alerta de emergencia, alertas de posible emergencia, urgencias, 123, quién recibe la alerta, jefe de urgencias, plantilla de emergencia, alerta_posible_emergencia, nombre de la clínica, logo, responsable, nit, dirección

#### Para qué sirve

Reúne los datos de la clínica que usa AgenIA. El teléfono de soporte es el que el asistente le da al paciente cuando no puede ayudarlo o cuando le indica llamar al 123; puede ser un fijo. Las alertas de posible emergencia van a las personas que elijas en «Alertas de posible emergencia»: cuando el asistente le indica a un paciente llamar al 123 o ir a Urgencias, les avisa por WhatsApp, a cualquier hora, con el teléfono del paciente y lo que escribió, para que alguien lo llame. El nombre y el logo los registra el equipo de AgenIA. Los datos del responsable se ven aquí y se editan con la página de la política, en Privacidad (Ley 1581).

#### Paso a paso

##### Cambiar el teléfono de soporte

1. Abre Configuración › Datos de la clínica.
2. Escribe el número en «Teléfono». Un celular o un fijo de Colombia se guarda solo con su indicativo: 300 123 4567 queda como +57 300 123 4567 y 606 853 8860 como +57 606 853 8860. Un número de otro país se escribe con + y su indicativo.
3. Pulsa «Guardar teléfono». Aplica desde el siguiente mensaje del asistente.

##### Elegir quién recibe las alertas de posible emergencia

1. Abre Configuración › Datos de la clínica y baja hasta «Alertas de posible emergencia».
2. Pulsa «+ Agregar persona» y escribe su nombre o cargo (por ejemplo «Jefe de enfermería de Urgencias») y su celular con WhatsApp. Hasta 5 personas; solo celulares de Colombia, porque un fijo no recibe WhatsApp.
3. Pulsa «Guardar la lista».
4. Pulsa «Enviar prueba» junto a cada persona y pregúntale si le llegó un mensaje que empieza por «PRUEBA, no es un caso real». Se puede repetir cada 5 minutos.
5. Para que alguien deje de recibirlas sin borrarlo (vacaciones, incapacidad), desmarca «Recibe las alertas» y guarda.

##### Crear y registrar la plantilla de la alerta

1. En «Alertas de posible emergencia», abre «Cómo crear la plantilla en Meta»: ahí están el nombre (`alerta_posible_emergencia`), la categoría (Utilidad), el idioma (Español de Colombia), el pie, los ejemplos de cada variable y el cuerpo, con el botón «Copiar el cuerpo».
2. Créala en el administrador de WhatsApp de Meta con esos datos, sin encabezado ni botones, y espera la aprobación.
3. Cuando la aprueben, regístrala en Configuración › Canales e IA › Plantillas de WhatsApp, en «Alerta de posible emergencia (al personal)», con el nombre y el idioma exactos.
4. Vuelve a Datos de la clínica: debe decir «Plantilla registrada». Envía una prueba.

> ⚠️ Sin la plantilla, la alerta sale como mensaje normal y WhatsApp solo se la entrega a quien le haya escrito al asistente en las últimas 24 horas. Sin nadie en la lista, va al teléfono de soporte solo si es un celular; con un fijo no le llega a nadie. En los dos casos el paciente queda en la Caja Negra y el equipo técnico de AgenIA recibe una alerta si no le salió a nadie.

#### Qué ves en la pantalla

- **Teléfono de soporte:** El número que el asistente les da a los pacientes.
- **Alertas de posible emergencia:** Si la plantilla de Meta está registrada (y, si no, cómo crearla), y cada persona con su celular y cómo le fue con el último envío: «Entregado», «Leído», «Enviado» (Meta todavía no confirma la entrega), «Meta no lo entregó» o «No le salió», con el motivo.
- **Nombre y logo:** Los que se ven en el panel. Para cambiarlos, se piden en Soporte y ayuda.
- **Responsable del tratamiento de datos:** Lo escrito para la página de la política, con el enlace para cambiarlo.

#### Preguntas frecuentes

##### ¿Puedo dejar la clínica sin teléfono de soporte?

No: el campo no se puede dejar vacío, porque es el número que el asistente les da a los pacientes. Sí puedes cambiarlo por otro cuando quieras.

##### ¿A quién conviene poner en la lista de alertas?

A quien pueda llamar al paciente enseguida, a cualquier hora: por ejemplo, el jefe de enfermería de Urgencias, la coordinación médica o el médico de turno. Pon al menos dos personas, para que la alerta no dependa de un solo celular.

##### ¿Qué dice la alerta?

«🚨 Alerta de posible emergencia médica», que el asistente le indicó al paciente llamar al 123 o ir a Urgencias, cuándo escribió, su teléfono y lo que escribió (hasta 300 caracteres), y que lo llamen y anoten el resultado en la Caja Negra. Si el paciente escribe desde un WhatsApp que no muestra su número, o por Telegram, la alerta dice que lo busquen en la Caja Negra.

##### ¿Quién puede cambiarlos y dónde queda el registro?

Solo el Administrador de la clínica. Cada cambio del teléfono o de la lista, y cada prueba enviada, queda en la Actividad de usuarios, con los últimos cuatro dígitos del número.

#### Si algo no sale bien

##### «Enviar prueba» no se puede pulsar.

Falta registrar la plantilla de la alerta en Configuración › Canales e IA › Plantillas de WhatsApp, o la persona tiene cambios sin guardar: guarda la lista primero.

##### La prueba dice «No salió» o la persona dice «Meta no lo entregó».

Revisa que el celular sea el correcto y tenga WhatsApp, y que el nombre y el idioma de la plantilla registrada sean exactamente los que aprobó Meta. Si Meta la pausó o la rechazó, el motivo aparece junto a la persona.

##### Al escribir el celular sale «Un fijo no recibe WhatsApp».

La lista solo acepta celulares de Colombia (10 dígitos que empiezan por 3). El conmutador o un fijo se ponen en el teléfono de soporte, no en la lista.

### 🔒 Privacidad (Ley 1581) {#config-privacidad}

- **Ruta:** `/dashboard/configuracion/privacidad`
- **Resumen:** Si el asistente pide la autorización de tratamiento de datos antes de agendar, el enlace a la política de la clínica y la página pública de esa política.
- **Relacionados:** [Configuración](#configuracion), [Canales en vivo](#canales), [Qué puede hacer el asistente](#config-asistente)
- **Palabras clave:** habeas data, ley 1581, autorización de datos, consentimiento, política de privacidad, tratamiento de datos, protección de datos, página de la política

#### Para qué sirve

Con la autorización encendida, el asistente le pide al paciente un sí o un no antes de agendar, con el enlace a la política de tratamiento de datos de la clínica. Si la clínica no tiene una política publicada, aquí mismo se arma y se publica la página de AgenIA con los datos de la clínica.

#### Paso a paso

##### Pedir la autorización de datos antes de agendar

1. Abre Configuración › Privacidad (Ley 1581): ahí está «Autorización de datos (Ley 1581)».
2. Escribe el enlace de la política de tratamiento de datos de la clínica (por ejemplo, la página de protección de datos de su sitio web). Si la clínica no tiene una al día, publica la de AgenIA (la guía siguiente) y pulsa «Usar este enlace en la autorización». Sin el enlace no se puede encender.
3. Deja la versión de la política en 1, o escribe la que use la clínica.
4. Enciende el interruptor y pulsa «Guardar». Aplica desde el siguiente mensaje de cada paciente.
5. Pulsa «Ver el mensaje que recibe el paciente» para leer el texto exacto: saludo, para qué se usan los datos, que los de salud son sensibles y no está obligado a autorizarlos, sus derechos, la ley, el enlace y la pregunta SÍ o NO.
6. Al pie aparece el último cambio: quién lo hizo y cuándo. El cambio también queda en la Actividad de usuarios.
7. Si la política cambia de fondo, cambia la versión (por ejemplo, de 1 a 2) y guarda: a todos los que ya habían autorizado se les volverá a preguntar la próxima vez que quieran agendar.

> 💡 El texto lo debe aprobar la oficina jurídica o el oficial de protección de datos de la clínica, que es la responsable de los datos. Las cifras de quién aceptó, quién no y quién no respondió están en Canales en vivo, y en Pacientes se ve con qué autorización se registró cada paciente por el chat.

##### Publicar la política de tratamiento de datos en AgenIA

1. En Configuración › Privacidad (Ley 1581), dentro de «Autorización de datos (Ley 1581)», busca el recuadro «Página de la política en AgenIA».
2. Escribe los datos de la clínica, que es la responsable de los datos: nombre o razón social, municipio y departamento, dirección, teléfonos, correo para consultas y reclamos de datos personales, el área o cargo que los atiende y la fecha de entrada en vigencia. El NIT y el horario de atención son opcionales.
3. Pulsa «Publicar la página». Si falta un dato, el mensaje dice cuál y el campo se marca en rojo.
4. Ya publicada, el recuadro muestra el enlace con «Ver la página» y «Copiar el enlace».
5. Pulsa «Usar este enlace en la autorización» para que el asistente, el resumen de la cita y los formularios de solicitud enlacen esta página. Desde ahí dice «es el enlace que usa el asistente».
6. Para corregir un dato, pulsa «Editar los datos de la clínica», cámbialo y pulsa «Guardar los cambios». La página se actualiza al instante y el cambio queda en la Actividad de usuarios.

> 💡 El texto es el mismo para todas las clínicas y describe lo que hace AgenIA: qué datos se tratan y para qué, datos de salud y de menores, cómo se pide la autorización, uso de inteligencia artificial, con quién se comparten, derechos, cómo reclamar y en qué plazos, cuánto tiempo se guarda cada cosa y seguridad (Ley 1581 de 2012 y Decreto 1377 de 2013). La versión y el nombre del asistente salen de esta misma pantalla. Antes de usarla, la debe aprobar la oficina jurídica de la clínica. Mientras falte un dato obligatorio, la página no existe.

#### Preguntas frecuentes

##### ¿Cuándo pide el asistente la autorización de datos?

Con la autorización encendida, cuando alguien quiere agendar y todavía no la ha dado desde ese número (o ese chat de Telegram): al saludar, al pedir una cita, al querer agendar otra después de cancelar o desde «¿qué citas tengo?». Se pregunta una vez por número y por canal, y otra vez solo si la clínica cambia la versión de la política. No se pregunta para cancelar, cambiar la fecha o consultar una cita, ni al responder un recordatorio, una oferta de la lista de espera o los documentos de la consulta, y una posible emergencia siempre se atiende primero.

##### ¿Qué pasa si el paciente no da la autorización?

El asistente le dice que respeta su decisión, que sin su autorización no puede atenderle por el chat y que puede pedir su cita al teléfono del hospital o en la ventanilla, y cierra la conversación. Su respuesta queda guardada. Si vuelve a escribir para agendar, se le vuelve a preguntar.

##### ¿Y si contesta otra cosa en vez de sí o no?

Si escribe algo que no es un sí ni un no (por ejemplo, «no entiendo» o «quiero una cita»), el asistente atiende ese mensaje como siempre y, si sigue queriendo agendar, le recuerda la pregunta en corto: que para seguir con su cita solo le falta responder sí o no y que por ahora no necesita más datos. Si ya había escrito lo que quería (el servicio, su documento…), le dice que eso quedó anotado, y después del sí sigue desde ahí. Después de tres recordatorios sin respuesta, cierra la conversación con el teléfono y la ventanilla. Si lo que escribe es «cancelar cita» o una pregunta, se atiende sin pedirle la autorización.

##### Si el primer mensaje ya decía qué cita quería, ¿tiene que repetirlo?

No. Si escribió, por ejemplo, «necesito cita de medicina general para mañana», después del sí el asistente sigue con eso, sin volver a preguntarle el servicio. Si el sí llega en una nota de voz, sigue desde el menú de servicios.

##### ¿Cómo retira un paciente su autorización?

Escribiendo, por ejemplo, «Retiro mi autorización» o «Quiero que borren mis datos». El asistente lo registra, le dice que sus citas ya agendadas no cambian y que, para que el hospital corrija o borre sus datos, se comunique con el hospital. Si después quiere agendar por el chat, se le vuelve a pedir la autorización. La solicitud de borrar los datos la atiende el hospital, no el asistente.

##### Con la autorización encendida, ¿el resumen de la cita sigue diciendo lo de la Ley 1581?

No a quien ya autorizó al empezar: el resumen va sin ese párrafo, porque ya respondió. Con la autorización apagada, el resumen sigue con el aviso de siempre (al responder sí autoriza el tratamiento de sus datos), con el enlace de la política de la clínica si lo escribiste.

##### ¿Puedo usar la política de AgenIA si la clínica ya tiene una?

Sí, pero la política que enlaza el asistente debe ser una sola y estar al día. Si la de la clínica no dice quién atiende los reclamos, en qué plazos, qué datos se tratan por el chat o cuánto tiempo se guardan, publica la de AgenIA y enlaza esa; la clínica puede enlazarla también desde su sitio web. Si la clínica prefiere la suya, escribe su enlace y no publiques la de AgenIA.

#### Si algo no sale bien

##### Al guardar la autorización de datos sale «Para encenderla, escriba el enlace de la política…».

Escribe el enlace completo de la política de tratamiento de datos de la clínica, empezando por https://, y vuelve a guardar. Si la clínica no tiene una, publica la de AgenIA en el recuadro «Página de la política en AgenIA» y pulsa «Usar este enlace en la autorización».

##### El enlace de la página de la política dice que la página no existe.

Falta un dato obligatorio o la clínica está suspendida. Abre «Editar los datos de la clínica» en el recuadro «Página de la política en AgenIA», completa lo marcado con asterisco y pulsa «Guardar los cambios».

### 🔌 Canales e IA {#config-canales}

- **Ruta:** `/dashboard/configuracion/canales`
- **Resumen:** El proveedor de inteligencia artificial, el número de WhatsApp y sus plantillas, y Telegram, con la prueba de la conexión.
- **Relacionados:** [Configuración](#configuracion), [Canales en vivo](#canales), [Recordatorios](#config-recordatorios)
- **Palabras clave:** whatsapp, telegram, meta, token, gemini, openai, chatgpt, claude, inteligencia artificial, plantillas, conexión, probar servicio, integraciones, bot, chatbot, no contesta, sin respuesta

#### Para qué sirve

Lo que conecta al asistente: arriba, la salud de la conexión, que prueba en el momento si la IA y Meta responden; luego el proveedor de inteligencia artificial, el canal de WhatsApp, sus plantillas y el canal de Telegram. Se configura al instalar la clínica y casi no se toca.

#### Paso a paso

##### Conectar la inteligencia artificial

1. Abre Configuración › Canales e IA.
2. En «Integración de IA», elige el proveedor: Google Gemini, OpenAI ChatGPT o Anthropic Claude.
3. Pega la clave de API y elige el modelo.
4. Pulsa «Guardar integración» y luego «Probar Servicio» en «Salud de la Conexión».

> 💡 La clave se guarda cifrada y nunca se vuelve a mostrar: solo sus últimos 4 caracteres. Para Gemini hay una guía paso a paso en /guia/google-ai-studio. Esta misma IA la usa el asistente de soporte de Telegram para responderle al personal de tu clínica.

##### Conectar WhatsApp (Meta)

1. En Configuración › Canales e IA, ve a «Canal de WhatsApp (Meta)».
2. Escribe el Phone Number ID y el WhatsApp Business Account ID (están en Meta for Developers › tu App › WhatsApp).
3. Pega el Access Token permanente (de un System User; empieza por EAA…) y el App Secret.
4. Copia el Verify Token y pégalo en Meta › Webhook al configurar la suscripción.
5. Pulsa «Guardar canal de WhatsApp» y verifícalo en «Salud de la Conexión».

> 💡 Hay una guía completa en /guia/whatsapp.

##### Registrar las plantillas de WhatsApp

1. Crea y haz aprobar la plantilla en Meta.
2. En «Plantillas de WhatsApp», escribe en el tipo correspondiente el nombre exacto que aprobó Meta (solo minúsculas, números y guión bajo) y el idioma (por ejemplo «es»).
3. Respeta el orden de las variables que indica cada tipo: Meta lo valida al enviar.
4. Guarda.

> 💡 Tipos: Recordatorio de cita, Oferta de cupo (lista de espera: el cupo que se liberó, a quien no ha escrito en 24 horas; de 7:00 a 19:00; tres variables: nombre, servicio, y fecha y hora; sin botones, el paciente responde SÍ o NO escribiendo), Aviso de cancelación y Recordatorio masivo (avisos masivos), Aviso al agendador (Bandeja de sincronización; su primera variable es solo el número de citas, porque el texto dice «{{1}} cita(s)»), Confirmación de una cita del hospital (Rastreo, y el aviso de un cambio de hora del hospital), Cita cancelada por el hospital (el aviso al paciente cuando el hospital cancela una cita que agendó con el asistente y no ha escrito en 24 horas; cinco variables: nombre, servicio, médico, fecha y hora, y con quién comunicarse) y Aviso al agendador (pedidos de pacientes) (a las personas de la lista de avisos de la Bandeja cuando un paciente pidió cancelar y no confirmó o avisó que no irá, con la cita a 24 horas o menos; tres variables: cuántos casos, la cita más próxima y qué pidió; sin datos del paciente) y Documentos de la consulta (resumen de la atención: «tiene listos los documentos de su consulta», categoría Utilidad, dos variables: nombre y fecha de la consulta, y un botón de respuesta rápida «Recibir mis documentos»; sin datos clínicos) y Alerta de posible emergencia (al personal) (a las personas de Configuración › Datos de la clínica › Alertas de posible emergencia, a cualquier hora, cuando el asistente le indica a un paciente llamar al 123; categoría Utilidad, tres variables: cuándo, el teléfono del paciente y lo que escribió; el cuerpo para copiar está en Datos de la clínica).

##### Conectar Telegram

1. En Telegram, abre @BotFather, crea un bot con el nombre que verán tus pacientes y un usuario que termine en «bot».
2. Copia el token que te da BotFather.
3. En «Canal de Telegram», pégalo y pulsa «Conectar bot de Telegram».
4. Comparte el enlace o imprime el código QR para la sede.

> 💡 Si la tarjeta dice que Telegram no está habilitado en este servidor, el equipo de AgenIA debe activarlo primero.

#### Qué ves en la pantalla

- **Salud de la Conexión:** Prueba en el momento si la IA y Meta responden con las credenciales guardadas. No envía mensajes.
- **Estado actual:** El proveedor, el modelo y los últimos 4 caracteres de la clave guardada.
- **Configurada / Sin configurar:** Estado de cada plantilla de WhatsApp.

#### Preguntas frecuentes

##### ¿Por qué WhatsApp necesita plantillas?

WhatsApp solo deja enviar texto libre en las 24 horas siguientes al último mensaje del paciente. Fuera de ese plazo (por ejemplo, un recordatorio del día anterior) hay que usar una plantilla aprobada por Meta.

##### ¿WhatsApp y Telegram son pacientes distintos?

No. Es el mismo asistente en los dos canales y la ficha del paciente es una sola.

#### Si algo no sale bien

##### La prueba de IA falla.

Revisa la clave de API (que no esté vencida ni sin saldo) y el modelo elegido. Copia el error con el botón del resultado y repórtalo en Soporte y ayuda si no se aclara.

##### La prueba de Meta falla.

El Access Token pudo vencer o el Phone Number ID es incorrecto. Usa un token permanente de un System User.

##### El asistente (el bot) no les responde a los pacientes.

Si el bot no les contesta a los pacientes, pulsa «Probar Servicio» en Salud de la Conexión: si falla la IA, revisa la clave de API; si falla Meta, renueva el Access Token. Mira también la Caja Negra (motivos «IA caída», «Error de WhatsApp» o «Token Meta expirado») y que el canal esté guardado.

##### Telegram dice que no logra entregar los mensajes al servidor.

Pulsa «Verificar conexión». Si sigue, avisa al equipo técnico desde Soporte y ayuda.

### 🏥 Hospital (espejo) {#config-hospital}

- **Ruta:** `/dashboard/configuracion/hospital`
- **Resumen:** Lo que se configura de la conexión con el sistema del hospital: el modo de agenda, los avisos por WhatsApp a los agendadores y los médicos nuevos del hospital.
- **Disponibilidad:** Solo en las clínicas conectadas al sistema del hospital (HIS). Si no la ves, tu clínica no tiene esa conexión.
- **Relacionados:** [Configuración](#configuracion), [Espejo con el HIS](#espejo), [Bandeja de sincronización](#bandeja), [Médicos](#medicos)
- **Palabras clave:** espejo, his, hospital, médicos nuevos, homologar automáticamente, agregar médicos, modo de agenda, avisos a agendadores

#### Para qué sirve

Reúne lo que se decide de la conexión con el hospital: el modo de agenda (OFF, SHADOW u ON), a quién le llegan por WhatsApp los avisos de la Bandeja y a qué horas, y si AgenIA agrega sola los médicos nuevos del hospital que cumplen las reglas. Cómo está el agente, la cola y los eventos se sigue viendo en Espejo con el HIS, y los casos se atienden en la Bandeja. Si la clínica los tiene, desde aquí se llega al resumen de la atención y a los avisos masivos, que se configuran en su propia pantalla.

#### Paso a paso

##### Cambiar el modo de agenda (OFF, SHADOW, ON)

1. Abre Configuración › Hospital (espejo) y mira «Modo de agenda». OFF: la agenda es la de AgenIA (cupos creados a mano).
2. SHADOW: se calcula la agenda real del hospital y se reportan las diferencias, sin cambiar lo que ve el paciente.
3. ON: la agenda de AgenIA pasa a ser la del hospital.
4. Pulsa el modo y confirma. El agente lo aplica en su próxima vuelta (hasta 15 minutos).

> 💡 Pasar a ON es una decisión de negocio: se recomienda revisar al menos una semana en SHADOW antes.

##### Configurar los avisos por WhatsApp al agendador

1. Abre Configuración › Hospital (espejo) › «Avisos a los agendadores» (desde la Bandeja, con «Configurar avisos →»; solo lo ve el Administrador). Aparecen todos los Agentes de Reservas y Administradores de la clínica, y debajo los «Otros números (sin cuenta en AgenIA)».
2. En cada persona que deba enterarse, escribe su celular y elige qué recibe: «Avisos y recordatorios» o «Solo recordatorios» (no recibe el primer aviso; se entera si en 30 minutos nadie tomó el caso, por ejemplo un coordinador). «No recibe» la saca de la lista.
3. Marca qué avisos recibe: «Citas que no llegan al hospital» y «Pedidos de pacientes». «En pausa» la deja en la lista sin recibir (vacaciones, incapacidad).
4. Para alguien sin cuenta, pulsa «+ Agregar un número» y escribe su nombre y su celular.
5. En «¿Cuándo se envían?» elige «A cualquier hora» (también de noche, domingos y festivos) o «Solo en horario laboral» y escribe el horario (por defecto, de 7:00 a. m. a 5:00 p. m.). En horario laboral los avisos salen de lunes a sábado y nunca los domingos ni los festivos.
6. Deja marcada «Avisar por WhatsApp…» y pulsa «Guardar cambios».
7. Pulsa «Probar» en cada persona: le llega un WhatsApp de prueba («0 cita(s)… mensaje de prueba») y la columna «Último aviso» dice si se entregó o se leyó. «Probar» sale a cualquier hora.

> 💡 Arriba se ve a cuántas personas llega cada aviso. Cada una recibe un solo mensaje con su resumen, sin datos de pacientes. Un Agente de Reservas limitado a una EPS o a un médico recibe solo lo suyo; lo que no le corresponde a nadie les llega a todos. Si a alguien no le sale (número equivocado, sin WhatsApp), su fila lo dice en rojo y los demás lo reciben igual. Avísale a cada persona antes de agregarla. Como mucho 15 personas; «Probar» se puede repetir cada 5 minutos. Necesita las plantillas «Aviso al agendador» y «Aviso al agendador (pedidos de pacientes)» en Configuración › Canales e IA.

##### Agregar solos los médicos nuevos del hospital

1. Abre Configuración › Hospital (espejo) y busca «Agregar solos los médicos nuevos del hospital». La sección solo aparece si la clínica está conectada al sistema de un hospital, y el interruptor, con el espejo encendido.
2. Apagado (como viene), cada médico del hospital que tenga citas de un servicio que AgenIA maneja y todavía no esté en AgenIA queda como caso en la Bandeja, con el botón «Crear y homologar».
3. Encendido, AgenIA lo crea y homologa sola cuando cumple todas las reglas: cédula única en el hospital, cargo de médico, su servicio principal es uno que AgenIA maneja y está activo en el hospital. Deja un caso en la Bandeja para que alguien lo revise. Si no cumple alguna regla, queda en la Bandeja como siempre.
4. Con «Los médicos agregados solos entran con WhatsApp encendido» eliges con qué entran. Apagado (recomendado), sus citas entran a AgenIA pero no le sale nada al paciente hasta que alguien lo encienda en Médicos; encendido, sus pacientes reciben recordatorios y el asistente ofrece sus cupos desde el primer día.

> 💡 Se revisa una vez al día, cuando el agente del hospital manda su comparación de citas (de noche). Nada se escribe en el sistema del hospital, y cada cambio de estos interruptores queda en la auditoría del espejo.

#### Preguntas frecuentes

##### ¿Por qué el resumen de la atención y los avisos masivos no se configuran aquí?

Porque esas pantallas se operan todos los días y su configuración va junto al trabajo: el piloto y la revisión de los resúmenes, y la lista de pacientes de cada aviso. Esta sección solo lleva a ellas.

##### ¿Quién ve la lista de avisos a los agendadores?

Solo el Administrador la ve completa y la cambia aquí. En la Bandeja, un Agente de Reservas ve si los avisos salen y si él los recibe, con los últimos cuatro dígitos de su número.

### 👥 Usuarios {#usuarios}

- **Ruta:** `/dashboard/usuarios`
- **Resumen:** Las cuentas de acceso del personal y de los pacientes: correo, contraseña y rol.
- **Relacionados:** [Médicos](#medicos), [Soporte y ayuda](#soporte)
- **Palabras clave:** cuentas, accesos, credenciales, login, contraseña, clave, roles, permisos, agente de reservas, personal, staff

#### Para qué sirve

Cada persona que entra al panel tiene un usuario con un rol que decide qué ve. Aquí creas cuentas, cambias contraseñas y roles, y limitas a los agentes de reservas a una EPS o a un médico. Solo el administrador puede hacerlo, y cada cuenta creada, cambiada o eliminada queda registrada (quién, cuándo y qué cambió) para el equipo de AgenIA.

#### Paso a paso

##### Crear un usuario

1. Pulsa «+ Nuevo Usuario».
2. Escribe el correo y una contraseña: al menos 10 caracteres, con letras y números, sin el usuario del correo y que no sea una de las que vienen de fábrica (como `temporal123`). Es obligatoria: ya no se pone una por defecto.
3. Elige el «Rol de Acceso»: Administrador, Médico, Paciente, Agente Reservas u Observador general.
4. Si es «Agente Reservas», escribe su nombre completo y, si quieres, limítalo a una EPS o a un médico.
5. Pulsa «Guardar Credencial».

> 💡 Para crear un médico con su perfil completo (servicio, tarjeta profesional), es mejor usar la opción Médicos.

##### Cambiar la contraseña de un usuario

1. Pulsa ✏️ en su fila.
2. Escribe la nueva contraseña, con la misma regla que al crear (si la dejas en blanco, no cambia). Al guardar se cierran las sesiones que esa persona tenga abiertas.
3. Pulsa «Guardar Credencial».

##### Encontrar un usuario

1. Escribe su correo, nombre o documento en el buscador.
2. Si quieres, filtra por rol.

#### Qué ves en la pantalla

- **Rol Asignado:** Administrador, Médico, Paciente, Agente de Reservas u Observador general.
- **Perfiles Vinculados:** 🏥 Paciente, 🩺 Médico o 🎧 Agente. En los agentes se ve su límite (una EPS, un médico) o 🌐 GLOBAL. «Solo Credenciales» = cuenta sin perfil.
- **🗑️ Eliminar:** Borra la cuenta y sus perfiles. No se puede deshacer. No puedes eliminar tu propia cuenta ni cambiar tu propio rol: pídeselo a otro administrador.

#### Preguntas frecuentes

##### ¿Qué ve cada rol?

Administrador: todas las opciones, en cinco grupos. Agente de Reservas: Visión General, Agendamiento, Solicitudes de más citas, Caja Negra, Rastreo y Soporte y ayuda (más la Bandeja de sincronización, los Avisos masivos y los Envíos de documentos si la clínica los tiene); el Límite de citas lo fija solo el Administrador. Médico: su agenda, Rastreo y Soporte y ayuda. Paciente: sus citas y Soporte y ayuda. Observador general: Analíticas, Canales en vivo y Soporte y ayuda. Los menús cortos van sin grupos.

##### ¿Cómo cambia cada usuario su propia clave?

En «🔑 Cambiar mi clave», al pie del menú (en el celular, el ícono 🔑 de arriba): escribe la clave actual, la nueva y la confirma. La nueva debe tener al menos 10 caracteres, letras y números, ser distinta de la actual y no contener su usuario. Tras 5 intentos con la clave actual equivocada hay que esperar 15 minutos. Al cambiarla se cierran sus sesiones abiertas en otros equipos (la de donde la cambió sigue). Si alguien olvidó la suya, ponle una nueva aquí (✏️) y pídele que la cambie al entrar.

##### ¿Para qué limitar a un agente por EPS o por médico?

Para que solo vea y agende las citas de esa EPS o de ese médico. Con los límites en «Global», puede ver y agendar cualquier cita.

#### Si algo no sale bien

##### Una persona del personal no puede entrar al panel (olvidó la contraseña).

Búscala aquí por su correo, pulsa ✏️, escríbele una contraseña nueva y guarda. Compártesela por un medio seguro.

##### Al guardar sale un error de correo repetido.

Ya existe una cuenta con ese correo. Búscala y edítala.

##### Al guardar sale un error sobre la contraseña.

La contraseña no cumple la regla: al menos 10 caracteres, letras y números, sin el usuario del correo y que no sea una de fábrica (`admin123`, `temporal123`…). Escribe otra.

##### Alguien del personal no puede entrar y dice «Demasiados intentos fallidos».

Tras 5 claves equivocadas en 15 minutos con el mismo correo desde el mismo equipo, el ingreso se frena 15 minutos. Espera ese tiempo; si olvidó la clave, ponle una nueva aquí (✏️).

##### El panel me sacó y dice «Su sesión se cerró».

Pasa cuando le pusieron una clave nueva a la cuenta, le cambiaron el rol, la clínica quedó suspendida o el equipo de AgenIA cerró sus sesiones. Vuelve a ingresar con la clave vigente; si no la tienes, pídele una nueva al administrador.

### 🪞 Espejo con el HIS {#espejo}

- **Ruta:** `/dashboard/espejo`
- **Resumen:** El estado de la conexión entre AgenIA y el sistema del hospital (HIS): si el agente está vivo, si las citas llegan y si la agenda coincide.
- **Disponibilidad:** Solo aparece en el menú si la clínica está conectada al sistema del hospital (HIS). Si no la ves, tu clínica no tiene esa conexión.
- **Relacionados:** [Bandeja de sincronización](#bandeja), [Rastreo de paciente](#rastreo), [Agendas y cupos](#agenda), [Médicos](#medicos)
- **Palabras clave:** his, hospital, sincronización, integración, agente, homologación, homologar, auditoría del espejo, cola de salida, outbox, shadow, modo de agenda, resumen de la atención, historia clínica, historia para médicos, fórmula, lectura en sombra

#### Para qué sirve

El espejo mantiene sincronizadas las citas entre AgenIA y el sistema del hospital. Lo que se agenda por WhatsApp viaja al hospital, y lo que se agenda en ventanilla llega a AgenIA. Esta pantalla responde con semáforos: ¿el agente del hospital está vivo y alcanza el HIS?, ¿hay algo que no llegó?, ¿la agenda coincide? Y te da los controles de emergencia.

#### Paso a paso

##### Revisar que la conexión esté sana

1. Mira los semáforos de arriba: «Agente en la VM del hospital», «Citas en camino al hospital», «Agenda» y «Los dos sistemas coinciden».
2. Verde: todo bien. Amarillo: atención. Rojo: hay que actuar; el texto dice por qué.

##### Detener la escritura en el hospital (emergencia)

1. En Configuración, apaga «Agendar citas», «Cancelar citas» y «Cambiar la fecha de una cita»: cada uno es la compuerta de su operación hacia el hospital.
2. Desde ese momento esas operaciones no se pueden hacer en AgenIA, ni por el asistente ni desde el panel: se hacen directamente en el sistema del hospital. Nada queda en cola.
3. En el Espejo, el recuadro «Qué escribe AgenIA en el sistema del hospital» muestra cómo quedó cada una.

> 💡 Se pueden apagar y encender por separado, para salir a producción de a una operación. Aunque estén apagadas, sigue entrando lo que viene del hospital (su agenda y las citas de ventanilla).

##### Reintentar un evento que no llegó al hospital

1. Baja a «Eventos que no llegaron al hospital» (se reintentaron diez veces y se rindieron).
2. Lee el motivo del último fallo.
3. Corrige la causa (por ejemplo, homologa al médico) y pulsa «Reintentar».
4. El agente lo vuelve a intentar en su próxima vuelta.

##### Homologar los médicos del hospital

1. Pulsa «Homologar médicos →».
2. Busca el médico del HIS por código, nombre o cargo.
3. Elige con qué médico de AgenIA se empareja y vincúlalo.

> 💡 Sin este paso el médico no recibe cupos ni citas del hospital; es intencional, lo decide una persona. Al desvincular, los cupos ya creados no se borran solos.

##### Confirmar que una actualización del agente quedó instalada

1. Cuando te entreguen una actualización del agente, anota su huella (los primeros 12 caracteres del código que viene con el archivo).
2. Instala el archivo en el servidor del hospital y reinicia el servicio del agente.
3. Abre el Espejo y mira el recuadro «Versión del agente»: en uno o dos minutos debe decir «Corre la versión …» con esa huella y la hora en que arrancó con ella.
4. Si sigue la anterior, el servicio no se reinició con el archivo nuevo: revisa el paso 2.

> 💡 Un agente instalado antes del 29 de octubre de 2026 no informa su versión: el recuadro lo dice así hasta que se instale la primera actualización.

##### Encender la lectura del resumen de la atención (lectura en sombra)

1. Pulsa «Resumen de la atención →». Solo aparece para el Administrador, y solo si el hospital es el de Anserma.
2. Marca los servicios del hospital que se leen (por ejemplo, medicina general y control de hipertensos).
3. En «Calma antes de leer una historia» escribe cuántos minutos se espera desde que el médico guarda la historia (de 10 a 1440; con 15, el aviso llega unos 20 minutos después de la consulta).
4. Enciende «Leer del hospital» y pulsa «Guardar». El agente lo toma en su próxima vuelta, que es cada 5 minutos.
5. Abajo, «Lo que se ha leído» muestra cuántos resúmenes llegaron en las últimas 24 horas y en 30 días, por servicio, y cuánto tardan las consultas al sistema del hospital.

> 💡 Por ahora es solo lectura en sombra: AgenIA lee las historias terminadas, las guarda cifradas 30 días y no le envía nada a ningún paciente. «Enviar a pacientes» y los canales (WhatsApp, Telegram, correo) se ven apagados y no se pueden encender hasta que exista el envío. Todo nace apagado, y cada cambio queda en la Actividad de usuarios.

##### Revisar los resúmenes de la atención contra el HIS

1. Pulsa «Resumen de la atención →» y baja hasta «Revisar contra el HIS».
2. Pulsa «Abrir» en un resumen. Verás lo que AgenIA leyó: paciente, médico, diagnósticos, campos de la historia, indicaciones, fórmula, órdenes, remisiones e incapacidades.
3. Busca esa historia en el sistema del hospital y compárala.
4. Marca «Correcto», o «Con error» y escribe qué está mal. Pulsa «Guardar revisión».
5. Arriba de la lista verás cuántos llevas revisados de 20. Para pasar a la fase siguiente se necesitan 20 revisados sin errores.

> ⚠️ Cada vez que alguien abre un resumen queda registrado en la Actividad de usuarios, con quién y qué historia. Los resúmenes que ya cumplieron 30 días no se pueden abrir: su contenido se borró.

##### Encontrar el resumen de un paciente o de una consulta

1. En «Revisar contra el HIS», escribe en «Buscar por cédula o número de consulta» la cédula del paciente o el número de la consulta, y pulsa «Buscar». Puede llevar puntos o espacios.
2. La lista muestra lo que encontró: las consultas de ese paciente, de la más reciente a la más antigua, o la consulta con ese número.
3. Pulsa «Abrir» en la que buscas y revísala como cualquier otra.
4. «Ver las más recientes» vuelve a la lista de siempre.

> 💡 La lista sin buscar trae solo las 40 consultas más recientes: en un día normal llegan unas 170, así que la de la mañana ya no aparece en la tarde. La columna «Consulta» es el número que el sistema del hospital le da a cada consulta que guarda un médico, no el número de historia del paciente (que en este hospital es su documento). Por cédula solo aparecen las consultas de pacientes que AgenIA conoce («Paciente en AgenIA: Sí»); las demás se encuentran por su número de consulta. Buscar por cédula queda en la Actividad de usuarios, con el documento enmascarado.

##### Ver los documentos del paciente (fórmula, órdenes, remisión, incapacidad)

1. En «Revisar contra el HIS», pulsa «Abrir» en un resumen.
2. Debajo del resumen, en «Documentos para el paciente», están el resumen de la atención y cada fórmula, orden de exámenes, remisión e incapacidad.
3. «PDF» abre el documento como se imprime. «Imagen» abre cada hoja tal como la verá el paciente en el celular. «Todos en un solo PDF» los junta.
4. Compáralos con el papel que imprime el sistema del hospital para la misma consulta.

> 💡 Los documentos llevan la marca de agua «Copia para el paciente» hasta que el hospital los apruebe para reclamar medicamentos y exámenes. Cada documento que se abre queda en la Actividad de usuarios.

##### Encender la historia del hospital para los médicos

1. En «Resumen de la atención», baja hasta «Historia clínica para los médicos» y pulsa «Encender la historia para médicos».
2. AgenIA empieza a traer la historia completa de los pacientes con cita entre ayer y los próximos tres días. Ahí mismo ves cuántas historias y pacientes van, y la última lectura.
3. El médico entra con su usuario, y en cada cita de Mi Agenda pulsa el icono «Historia del hospital». A la izquierda están las historias del paciente; al elegir una, se ve completa. Arriba salen el aviso de paciente crónico, las alergias y los resultados de exámenes que ya están escritos en esas historias.
4. Para dejar de traerla, pulsa «Apagar la historia para médicos». Lo ya guardado no se borra.

> 💡 Solo la ve el médico de esa cita, hasta 30 días después de ella. Tú no la ves. Cada consulta queda en la Actividad de usuarios. Es solo lectura: no escribe nada en el hospital y no le envía nada al paciente.

##### Poner a un médico en el ensayo de la atención en AgenIA

1. En «Resumen de la atención», baja hasta «Atención médica en AgenIA (ensayo)», elige al médico y pulsa «Agregar».
2. El médico entra con su usuario y, en cada cita de Mi Agenda, pulsa «Atender». Elige «Consulta externa» o «Control de crónicos» y llena los mismos campos que pide el hospital, con diagnósticos, medicamentos, exámenes, remisiones, interconsultas, incapacidad e indicaciones. Si un medicamento no aparece en el buscador, lo puede escribir a mano.
3. Si el paciente es crónico, lo ve apenas abre la consulta: la enfermedad, si se pasó de 3 meses sin control, qué exámenes tiene o le faltan y el tratamiento que trae formulado, con la fecha hasta la que alcanza. Con «Ordenar los que faltan» quedan en las órdenes. Si termina sin ordenarlos, o sin renovar un tratamiento que se acaba, AgenIA le pregunta; no se lo impide. Para esto debe estar encendida la historia del hospital.
4. Se guarda solo mientras escribe. Arriba, una barra con las partes de la consulta dice cuáles están listas y lleva a cada una. «Revisar y terminar» muestra lo que falta, parte por parte, y cada cosa lleva a su campo (en una orden, al primer dato vacío). Si un medicamento puede chocar con una alergia escrita en la historia del hospital o en la consulta de hoy, sale un aviso en rojo; no impide seguir: el médico decide.
5. Para quitarlo, pulsa «Sacar». Sin ningún médico en la lista, la función queda apagada.

> ⚠️ Es un ensayo: no vale como historia clínica, no llega al hospital ni al paciente, y no cambia la cita. El médico atiende y firma en el sistema del hospital, como siempre. Tú ves cuántos ensayos hay, no lo que dicen.

##### Encender el dictado y el asistente de IA para los médicos

1. En «Resumen de la atención», en «Atención médica en AgenIA (ensayo)», pulsa «Encender el asistente». Nace apagado y sirve para los médicos de esa lista.
2. El médico ve un panel junto a la consulta. Con «Dictar la historia» cuenta la consulta en voz alta, hasta 3 minutos por grabación, y se llenan los campos, los diagnósticos, los medicamentos y las órdenes. También puede escribir el texto y pulsar «Llenar campos». Los datos administrativos (finalidad, causa externa, tipo de diagnóstico, grupo y modalidad) los propone aunque no se digan, y la cantidad total de cada medicamento sale calculada de la dosis, cada cuánto y los días.
3. Lo que llenó la IA queda en morado hasta que el médico lo revise; sin revisarlo no puede terminar. «Revisar lo que llené» lo lleva al primer dato, «Está bien» acepta un dato y pasa al siguiente; «Ya los revisé todos» los acepta de una vez. Lo que ya estaba escrito no se cambia: si el dictado dice otra cosa, el médico elige.
4. Con «Analice el caso», o con cualquier pregunta, la IA responde con diagnósticos para considerar, señales de alarma, lo que falta preguntar o examinar y la conducta posible. Es un apoyo y se puede equivocar: el diagnóstico es del médico.
5. Para quitarlo, pulsa «Apagar el asistente».

> ⚠️ El asistente manda datos de salud al proveedor de IA de tu clínica. El nombre, el documento y el teléfono se quitan del texto, pero no del audio: el médico no debe decirlos al dictar. Antes de encenderlo, confirma que la cuenta de IA es de pago y no usa los datos para entrenar, y que tu política de datos lo cubre.

##### Probar la página que verá el paciente

1. Abre un resumen y pulsa «Generar enlace de prueba».
2. Copia el enlace y ábrelo en un celular. Pide la fecha de nacimiento del paciente: con la correcta, muestra el resumen y deja descargar cada documento.
3. El enlace vale 30 días y se muestra una sola vez. Con 5 fechas equivocadas, se bloquea una hora.

> ⚠️ Úsalo solo con el equipo. No se le envía nada al paciente, y cada visita queda registrada con la IP y el navegador.

##### Probar el envío por WhatsApp (modo prueba)

1. En «Resumen de la atención», escribe en «Números del equipo (modo prueba)» los celulares del equipo que harán la prueba, uno por línea. Para probar por Telegram, escribe «tg:» y el número del chat (te lo da el equipo técnico); para probar el correo, escribe la dirección de correo.
2. Enciende «Enviar a pacientes» y los canales WhatsApp, Telegram y Correo. En la tabla de servicios, marca los canales en los servicios que se leen. Pulsa «Guardar».
3. Para probar con un resumen concreto, ábrelo en «Revisar contra el HIS», elige un número en «Enviar de prueba a» y pulsa «Enviar de prueba».
4. En ese celular llega el aviso con el botón «Recibir mis documentos». Al tocarlo, el asistente pide la fecha de nacimiento del paciente y luego manda cada documento en PDF y en imagen, con un enlace para volver a descargarlos. Los PDF llegan con clave: el número de documento del paciente, sin la sigla, sin puntos ni ceros a la izquierda; el asistente dice en qué termina (las imágenes no llevan clave). El primero es «Historia clínica · Resumen de la atención» (en WhatsApp, el PDF se llama «Historia_clinica_» con la fecha de la consulta). Por Telegram llegan igual: el PDF y las imágenes juntas en un álbum. Por correo llega un solo PDF con todos los documentos, protegido con el número de documento del paciente (sin la sigla, sin puntos ni espacios; el correo dice en qué termina), y el enlace a la página.
5. En «Seguimiento de envíos» ves si salió el aviso, si se entregaron los documentos y, si no, por qué.

> ⚠️ Mientras no se apruebe el piloto (paso siguiente), «Enviar a pacientes» solo funciona con números del equipo: el aviso sale solo a ellos, nunca a un paciente. Las atenciones con temas sensibles (salud mental, VIH, violencia, infecciones de transmisión sexual, interrupción del embarazo, psicología y psiquiatría) no se envían. Hace falta la plantilla «Documentos de la consulta» en Configuración › Canales e IA › Plantillas de WhatsApp; sin ella, el aviso solo le llega a quien escribió en las últimas 24 horas. Quien usa el asistente por Telegram lo recibe por ahí; si bloqueó el bot, le llega por WhatsApp. El correo sale además de WhatsApp o Telegram, solo si el paciente tiene un correo propio: los de relleno del hospital (lista «Correos de relleno», que puedes editar) no se usan. Si el panel dice que el servidor no tiene correo configurado, avísale al equipo técnico.

##### Aprobar el piloto (enviar a los pacientes)

1. Antes: el hospital autorizó el piloto, la lectura funciona («Lo que se ha leído» trae resúmenes), el equipo revisó resúmenes en «Revisar contra el HIS» y probó el envío en modo prueba. Para WhatsApp, la plantilla «Documentos de la consulta» ya está aprobada por Meta y registrada.
2. En «Resumen de la atención», recuadro «Piloto», escribe ENVIAR A PACIENTES y pulsa «Aprobar el piloto».
3. Aprobar no envía nada todavía: mientras «Números del equipo (modo prueba)» tenga números, solo ellos reciben. Cuando quieras empezar, borra esos números, deja encendidos «Enviar a pacientes», los canales y los servicios del piloto, y pulsa «Guardar». Arriba dirá «Enviando a los pacientes».
4. Sigue el envío en «Cómo va el envío» y, consulta por consulta, en «Envíos de documentos».

> ⚠️ Para frenar: «Volver a solo modo prueba» (si no hay números del equipo, apaga «Enviar a pacientes» de una vez) o apaga «Enviar a pacientes». Aprobar y quitar la aprobación quedan en la Actividad de usuarios, con quién y cuándo.

##### Poner el encabezado del hospital en los documentos

1. En «Resumen de la atención», busca «Encabezado de los documentos».
2. Escribe el nombre del hospital, el NIT, la dirección y el teléfono tal como salen en los documentos que imprime el sistema del hospital. Si quieres, sube el logo (PNG o JPEG, máximo 150 KB).
3. Pulsa «Guardar encabezado». Los documentos que se generen desde ese momento salen con él.
4. Si el comité de historias clínicas lo aprueba, marca «Cuando el médico no escribió cómo tomar un medicamento, mostrar la frecuencia del HIS». Apagado (como nace), ese medicamento dice «Tómelo como se lo explicaron en la consulta».
5. En «Prioridad de la remisión», escribe el nombre de cada código (0 a 3) tal como sale en la remisión impresa. El sistema del hospital guarda solo el número; mientras un código no tenga nombre, la remisión no muestra la prioridad.

##### Cambiar qué no se envía, el horario o los campos de la historia

1. En «Resumen de la atención», busca «Contenido y horario». Ahí está lo que validó el comité de historias clínicas del hospital.
2. En «Diagnósticos que no se envían (CIE-10)», «Remisiones que no se envían (CUPS)» y «Servicios o especialidades que no se envían», escribe un código o una palabra por línea. Un código corto excluye todo lo que empieza por él: «F» excluye todos los de salud mental. La lista de diagnósticos no puede quedar vacía.
3. En «Enviar desde las» y «hasta las», pon el horario de envío (hora de la clínica). Lo que se cierre fuera de ese horario sale cuando abre.
4. Si el resumen debe llevar otros campos de la historia, elige «Personalizados» y edita la tabla: plantilla, grupo, nombre exacto del campo en el sistema del hospital y cómo se titula en el resumen. «Agregar campo» suma una fila y «Quitar» la borra. Para volver a los del sistema, elige «Campos de la historia: los del sistema».
5. Pulsa «Guardar contenido y horario». El cambio queda en la Actividad de usuarios con lo que se cambió.

> ⚠️ Un nombre de campo mal escrito no da error: ese campo simplemente no sale en el resumen. Cópialo tal como aparece en el sistema del hospital.

##### Consultar la auditoría detallada

1. Pulsa «Ver auditoría detallada →».
2. En «Auditoría» ves cada evento entre los dos sistemas (dirección, operación, resultado).
3. En «Cola de salida» ves lo que AgenIA envió al hospital: pendiente, entregado o rendido.
4. Filtra y abre una fila para ver el detalle.

#### Qué ves en la pantalla

- **Agente en la VM del hospital:** Programa instalado en un servidor del hospital que lleva y trae la información. Debe latir cada pocos minutos y alcanzar el HIS.
- **Versión del agente:** Con qué versión corre el agente (la huella de su archivo), desde cuándo y cuándo se compiló; debajo, las versiones anteriores con su fecha. Sirve para confirmar que una actualización quedó instalada.
- **Citas en camino al hospital:** Eventos en cola o rendidos. Verde si todo lo de WhatsApp llegó.
- **Agenda:** El modo actual (OFF, SHADOW u ON) y los cupos futuros.
- **Los dos sistemas coinciden:** Resultado de la última comparación completa entre AgenIA y el hospital.
- **Conflictos recientes:** Situaciones que el sistema no resuelve solo, a propósito, porque afectan a un paciente concreto.
- **Resultados de auditoría:** OK, SKIPPED (no aplica, por ejemplo un médico no homologado), CONFLICT, ERROR y DEAD_LETTER (se rindió).
- **Resumen de la atención:** Los interruptores de la lectura de historias clínicas del hospital (qué servicios se leen, la calma y «Leer del hospital»), cuántos resúmenes han llegado, cuánto tardan las consultas al hospital, el recuadro «Piloto» (sin aprobar, el envío solo funciona en modo prueba, con los números del equipo), el envío por WhatsApp, Telegram y correo, «Contenido y horario» (lo que no se envía, el horario y los campos de la historia), el «Encabezado de los documentos», «Cómo va el envío» (los últimos 30 días: consultas leídas y qué pasó con cada una, avisos por canal, entregados y leídos en WhatsApp, cuántos pidieron los documentos, quedaron verificados y los recibieron, archivos entregados y vistos, páginas abiertas y bajas), el «Seguimiento de envíos» y «Revisar contra el HIS»: la lista de los últimos resúmenes para abrirlos, ver sus documentos en PDF e imagen, enviarlos de prueba, generar un enlace de prueba y marcarlos «Correcto» o «Con error».

#### Preguntas frecuentes

##### ¿Dónde se cambia el modo de agenda?

En Configuración › Hospital (espejo). Aquí se ve cómo está, con el enlace para llegar.

##### ¿Qué hago si el agente no da señales?

El programa del hospital no está corriendo o el servidor perdió internet. Avisa al área de sistemas del hospital y repórtalo en Soporte y ayuda.

##### ¿Las citas de ventanilla llegan a AgenIA?

Sí: una cita agendada en el hospital crea la cita (y el paciente, si no existe) en AgenIA. Aparece con la insignia «🏥 Hospital».

##### ¿Qué pasa cuando el hospital cambia su agenda (quita horas, días o médicos)?

AgenIA no se entera al instante, sino por vueltas. Las citas de ventanilla (nuevas, canceladas o movidas) llegan en unos 30 segundos; la agenda de los próximos días se vuelve a leer cada pocos minutos (hoy, cada 5 minutos para los próximos 7 días, y una vez al día completa); los médicos y servicios nuevos, una vez al día. Una hora o un día que el hospital quita deja de ofrecerse por el asistente en la siguiente lectura de la agenda.

El asistente nunca confirma una cita que el hospital no registró. Si en esos minutos le ofrece a un paciente un día en que el médico ya no tiene turno, o una hora que ya no está en su turno, el hospital la rechaza y el asistente le dice al paciente que el hospital acaba de ajustar su agenda y le muestra los horarios que quedan.

Las citas que AgenIA agendó (por el chat o el panel) en horas o días que el hospital quitó no se cancelan solas: cada una abre en la Bandeja el caso «Cita en un horario que el hospital quitó de su agenda», con el paciente y la hora; si se anulan, su cupo no se vuelve a ofrecer. Si el médico tiene ese día 3 o más citas vigentes del hospital y la cita cae en el horario de esas citas (hasta una hora antes de la primera o después de la última), AgenIA lo toma como un día lleno que el hospital cerró (borra el turno solo para cerrar la agenda, y el médico sí atiende) y no abre el caso. En los demás, confirma con el hospital; si el paciente no será atendido, anula o mueve la cita en el sistema del hospital y AgenIA le avisa. El caso se cierra solo si la hora vuelve a la agenda. Las citas que agenda el hospital no abren casos: las maneja el hospital. Y las que el hospital crea fuera de los turnos («temporales», para guardar cupos que maneja a mano) no reciben recordatorio.

##### ¿El resumen de la atención ya le llega a los pacientes?

Solo cuando el Administrador aprueba el piloto (recuadro «Piloto») y deja «Enviar a pacientes» encendido sin números del equipo. Mientras tanto funciona en modo prueba: sale únicamente a los números, chats y correos del equipo. Todo nace apagado. Arriba de la pantalla dice cuál de los dos está pasando.

##### ¿Cómo sé si un paciente recibió y leyó sus documentos?

En «Envíos de documentos» cada envío muestra su recorrido con la hora de cada paso: el aviso salió, se entregó y se leyó (por WhatsApp), el paciente pidió los documentos, quedó verificado, cuántos archivos salieron, se entregaron y vio, y si abrió la página. Ahí mismo se descarga el registro en Excel. Las cifras de todos están en «Cómo va el envío» y en las estadísticas para compartir.

##### ¿Por qué casi ningún paciente recibe el correo?

Porque la mayoría tiene en el sistema del hospital un correo de relleno (como «pacienteshospital@gmail.com»), y a esos no se envía. Si en admisión se deja vacío el correo cuando el paciente no tiene, la lista queda limpia. En «Seguimiento de envíos» se ve cuántas atenciones no tenían un correo utilizable.

##### ¿Con qué clave se abren los PDF?

Con el número de documento del paciente (cédula, tarjeta de identidad o registro civil, el que tenga el sistema del hospital): solo el número, sin la sigla (CC, TI…), sin puntos ni espacios y sin ceros a la izquierda. Si el documento tiene letras, van también las letras, en mayúscula. Para un menor, el documento del menor, no el de quien lo acompaña. Es el que aparece en «Documento» en el encabezado de cada hoja. El «N.º de consulta» de al lado es otro número y no sirve de clave. Vale para los PDF que llegan por WhatsApp, por Telegram y por correo, y para los que se descargan de la página. El asistente, el correo y la página dicen en qué termina, sin escribirla completa. Las imágenes de cada hoja no llevan clave, y en el panel el personal ve los documentos sin clave.

##### ¿Cuánto después de la consulta le llegan los documentos al paciente?

Con una calma de 15 minutos, unos 15 a 22 minutos después de que el médico guarda la historia: la calma (si es de 15 minutos), más la vuelta del agente (cada 5 minutos) y la del envío (cada 2 minutos), siempre dentro del horario de envío. La calma se cambia en «Resumen de la atención →», de 10 a 1440 minutos. El médico escribe las órdenes en los minutos siguientes a guardar la historia: con 15 minutos ya están en 98 de cada 100 consultas, con 30 en 99 y con 120 en todas. Una orden que llega después no va en lo que se envió: aparece en el enlace con la relectura del día siguiente.

##### ¿Qué pasa si el médico corrige la historia después?

AgenIA vuelve a leer cada historia una vez, un día después de leerla por primera vez (hasta 7 días después de la consulta). Si el médico agregó una orden o anuló un medicamento, el enlace y «mis documentos» muestran la versión nueva, y la página dice «El médico actualizó esta historia después de la consulta». El aviso no se vuelve a enviar. Si la corrección agrega un tema sensible, la consulta pasa a «No se envía» y ya no se entrega por el chat ni por el enlace: el paciente la pide en el hospital. Lo que el médico corrija después de esa relectura no llega.

##### ¿Qué pasa si un envío falla?

Se vuelve a intentar solo: hasta 3 veces, con media hora entre intentos. Si sigue fallando, queda en «Errores» y en el «Seguimiento de envíos» con el motivo, y desde «Envíos de documentos» se puede reenviar a mano.

##### ¿Cómo deja un paciente de recibir los documentos de sus consultas?

Escribiéndole al asistente «no quiero resúmenes». Desde ese momento no se le envían más a ese número o chat de Telegram, ni a las fichas que lo tengan. Su atención en el hospital no cambia. Para volver a recibirlos, escribe «activar resúmenes».

##### ¿Quién puede ver el contenido de un resumen?

Solo el Administrador de la clínica, y solo al pulsar «Abrir» en «Revisar contra el HIS». Cada apertura queda registrada con quién y qué historia. El contenido se guarda cifrado y se borra a los 30 días.

##### ¿Los documentos ya sirven para reclamar medicamentos?

Todavía no. Llevan la marca de agua «Copia para el paciente» y el papel del hospital sigue siendo el oficial. Para quitarla, el químico farmacéutico y el área jurídica del hospital tienen que aprobar los documentos, junto con los dispensadores de las EPS.

#### Si algo no sale bien

##### «El agente está vivo pero NO alcanza el sistema del hospital».

El HIS no responde al agente. Ninguna cita se está espejando. Avisa a sistemas del hospital.

##### «Los dos sistemas no coinciden».

Revisa los conflictos recientes y la Bandeja de sincronización.

## Glosario {#glosario}

- **Autorización de datos:** El sí que da el paciente, antes de agendar por el chat, para que la clínica trate sus datos personales y de salud según su política (Ley 1581 de 2012). Se puede retirar escribiendo «Retiro mi autorización».
  - También se dice: habeas data, consentimiento, política de privacidad, tratamiento de datos
  - Se ve en: [Configuración](#configuracion)
- **Comunicado:** Un mensaje de la clínica que se envía por WhatsApp a muchas personas a la vez desde Mensajes masivos.
  - También se dice: mensaje masivo, campaña, difusión
  - Se ve en: [Mensajes masivos](#mensajes-masivos)
- **Baja de comunicados:** La persona pidió no recibir más mensajes masivos de la clínica; sus recordatorios de citas no cambian.
  - También se dice: no más comunicados, darse de baja
  - Se ve en: [Mensajes masivos](#mensajes-masivos)
- **HIS:** Sistema de información del hospital: donde el hospital lleva su agenda y sus citas.
  - También se dice: sistema del hospital
  - Se ve en: [Espejo con el HIS](#espejo)
- **Espejo:** La conexión que mantiene sincronizadas las citas entre AgenIA y el HIS, en las dos direcciones.
  - También se dice: sincronización
  - Se ve en: [Espejo con el HIS](#espejo)
- **Agente del hospital:** Programa instalado en un servidor del hospital que lleva y trae la información entre AgenIA y el HIS. No confundir con el Agente de Reservas, que es una persona.
  - Se ve en: [Espejo con el HIS](#espejo)
- **Agente de Reservas:** Rol del personal que agenda citas desde el panel y atiende en ventanilla. Puede estar limitado a una EPS o a un médico.
  - Se ve en: [Usuarios](#usuarios)
- **Límite de citas:** Máximo de citas de un mismo servicio que un paciente puede tener por el asistente el mismo día y en el mismo mes. Pasado el límite, el asistente lo remite al hospital y le ofrece pedir una revisión.
  - También se dice: tope de citas, máximo de citas
  - Se ve en: [Qué puede hacer el asistente](#config-asistente)
- **Cupo (slot):** Espacio de tiempo de un médico en el que se puede agendar una cita.
  - También se dice: turno, horario, hueco
  - Se ve en: [Agendas y cupos](#agenda)
- **Cupo universal:** Cupo que el asistente ofrece a pacientes de cualquier EPS. Se ve en azul en el calendario.
  - Se ve en: [Agendas y cupos](#agenda)
- **Cupo exclusivo de EPS:** Cupo que el asistente solo ofrece a afiliados de una EPS. Se ve en verde.
  - Se ve en: [Agendas y cupos](#agenda)
- **EPS:** Entidad Promotora de Salud: la aseguradora del paciente.
  - También se dice: aseguradora, convenio
  - Se ve en: [Aseguradoras (EPS)](#eps)
- **Régimen:** Tipo de afiliación del paciente: subsidiado o contributivo. Algunas EPS solo tienen convenio para uno de los dos.
  - Se ve en: [Aseguradoras (EPS)](#eps)
- **Padrón:** Listado de afiliados de una EPS habilitados para agendar por esa EPS.
  - Se ve en: [Padrón EPS](#padron)
- **Corte del padrón:** Cada archivo cargado al padrón. Reemplaza el padrón activo de esa EPS: quien no viene, queda inactivo.
  - Se ve en: [Padrón EPS](#padron)
- **Particular:** Cita sin EPS (pago directo). No necesita estar en el padrón.
  - Se ve en: [Padrón EPS](#padron)
- **Asistente virtual:** El bot que atiende a los pacientes por WhatsApp y Telegram: agenda, cancela, cambia fechas y responde preguntas.
  - También se dice: bot, chatbot
  - Se ve en: [Configuración](#configuracion)
- **Base de conocimiento:** El texto con la información de la clínica que el asistente usa para responder preguntas. No responde nada que no esté ahí.
  - Se ve en: [Configuración](#configuracion)
- **Plantilla de WhatsApp:** Mensaje aprobado por Meta que se puede enviar fuera de la ventana de 24 horas.
  - También se dice: template
  - Se ve en: [Configuración](#configuracion)
- **Ventana de 24 horas:** Plazo después del último mensaje del paciente en el que WhatsApp deja enviar texto libre. Fuera de él solo se pueden enviar plantillas.
  - Se ve en: [Configuración](#configuracion)
- **BSUID:** Identificador que WhatsApp le da a una persona para una empresa. Sirve para reconocerla cuando no se conoce su teléfono.
  - Se ve en: [Rastreo de paciente](#rastreo)
- **Caja Negra:** Registro de las conversaciones con el asistente que fallaron, se abandonaron o se derivaron por emergencia.
  - Se ve en: [Caja Negra (Auditoría)](#auditoria)
- **Lista de espera:** Pacientes que pidieron quedar en cola porque no había cupo. Se gestionan desde la Caja Negra.
  - Se ve en: [Caja Negra (Auditoría)](#auditoria)
- **Homologar:** Emparejar un médico del HIS con su perfil en AgenIA. Sin homologar, el médico no recibe cupos ni citas del hospital.
  - Se ve en: [Espejo con el HIS](#espejo)
- **Modo de agenda:** OFF: la agenda es la de AgenIA. SHADOW: se compara con la del hospital sin cambiar nada. ON: la agenda de AgenIA es la del hospital.
  - Se ve en: [Espejo con el HIS](#espejo)
- **Interruptores de operaciones:** Agendar, cancelar y cambiar la fecha, cada uno en Configuración. Con la clínica conectada al hospital, encendido la operación llega al HIS; apagado no se puede hacer en AgenIA y se hace en el HIS. Reemplazan al antiguo «envío al hospital».
  - También se dice: envío al hospital, envío de citas nuevas
  - Se ve en: [Espejo con el HIS](#espejo)
- **Evento rendido:** Un envío al hospital que falló diez veces y dejó de reintentarse. Se puede devolver a la cola desde el Espejo.
  - También se dice: dead letter
  - Se ve en: [Espejo con el HIS](#espejo)
- **Excepción de sincronización:** Un problema detectado entre AgenIA y el hospital que alguien debe revisar en la Bandeja.
  - Se ve en: [Bandeja de sincronización](#bandeja)
- **Veredicto:** La conclusión del Rastreo de paciente: qué consta, de qué fuente, qué no se puede afirmar y qué hacer.
  - Se ve en: [Rastreo de paciente](#rastreo)
- **Origen de la cita:** Por dónde se agendó: WhatsApp, Telegram, Manual (el personal) o Hospital (el HIS).
  - Se ve en: [Visión General](#vision-general)
- **Conversión:** Porcentaje de las personas que escribieron al asistente que terminaron con una cita.
  - Se ve en: [Canales en vivo](#canales)
- **CSAT:** Encuesta de satisfacción: el paciente da de 1 a 5 estrellas al asistente y, si sigue, dice si recomendaría la IPS y cómo le fue.
  - También se dice: satisfacción, encuesta
  - Se ve en: [Encuestas](#encuestas)
- **Recordatorio:** Mensaje al paciente antes de su cita. Puede ser automático (Configuración) o manual (Visión General).
  - Se ve en: [Visión General](#vision-general)

<!-- AYUDA:FIN -->

---

# Parte 2 · Cómo funciona AgenIA

Esta parte no la muestra la página de ayuda. Describe el sistema completo, por dentro, para quien lo opera, lo mantiene o lo extiende. Cada sección dice qué hace el sistema hoy y dónde está el detalle.

## 1. Qué es AgenIA

AgenIA es una plataforma de agendamiento de citas médicas para clínicas y hospitales de Colombia, multiclínica (cada clínica es una organización aislada de las demás). Tiene tres frentes:

1. **El asistente virtual** que atiende a los pacientes por WhatsApp y Telegram: agenda, cancela, cambia la fecha y consulta citas, responde preguntas de la clínica, envía recordatorios y deriva emergencias.
2. **El panel web** para el personal de la clínica (administrador, agentes de reservas, médicos, observadores) y para el equipo de AgenIA (super administrador).
3. **El espejo con el hospital**: un agente instalado en el servidor del hospital que mantiene sincronizadas las citas entre AgenIA y el sistema de información del hospital (HIS), en las dos direcciones.

La zona horaria de referencia es `America/Bogota` (cada clínica puede tener la suya en `Organization.timezone`).

## 2. Roles y qué ve cada uno

| Rol | Quién es | Qué ve en el panel |
|---|---|---|
| `ORG_ADMIN` · Administrador del Hospital | Administra la clínica | Todo el menú de la Parte 1, en los cinco grupos. Con espejo: también Espejo con el HIS y Bandeja de sincronización; con el driver de avisos: Avisos masivos y Seguimiento de crónicos (§5.11); con el resumen de la atención: Envíos de documentos. Es el único que ve el Centro de ayuda. |
| `BOOKING_AGENT` · Agente de Reservas | Agenda en ventanilla o por teléfono | Visión General, Agendamiento, Solicitudes de más citas, Caja Negra, Rastreo de paciente y Soporte y ayuda (el Límite de citas es solo del administrador); con espejo, la Bandeja; con el driver de avisos, Avisos masivos; con el resumen de la atención, Envíos de documentos. Puede estar acotado a una EPS o a un médico (`AgentProfile`). |
| `DOCTOR` · Médico | Atiende | Mi Agenda (sus citas; con la historia del hospital encendida, el botón «Historia del hospital» en cada una, §5.9; si está en el ensayo, también «Atender», §5.10), Rastreo de paciente (solo pacientes con cita suya, sin la conversación, los mensajes ni el envío al hospital) y Soporte y ayuda. |
| `PATIENT` · Paciente | Persona con cuenta en el panel | Mis Citas Programadas y Soporte y ayuda. |
| `GENERAL_OBSERVER` · Observador general | Gerencia o control | Analíticas, Canales en vivo y Soporte y ayuda. Se asigna en Usuarios. |
| `SUPER_ADMIN` · Equipo de AgenIA | Opera la plataforma | `/super-admin`: Organizaciones (y sus administradores), Estadísticas Globales, Canales en vivo, Encuestas (CSAT), Facturación Global, Mesa de Ayuda, Asistente de soporte, Monitor de Servicios, Alertas técnicas, Actividad de usuarios (con «Cerrar sesiones» de una persona o de toda una clínica), Auditoría y Logs, Rastreo de paciente; «Cambiar mi clave» al pie del menú (`/super-admin/cuenta`). Las cuentas de super administrador se crean en el servidor (`agenia superadmin`, §9). |

El menú de cada rol sale de `packages/shared/src/menus.ts` (la web lo reexporta en `apps/web/lib/menus.ts`); el permiso real lo aplica cada página y cada acción del servidor. Cada opción tiene su grupo (`grupo`: Operación diaria, Comunicación con pacientes, Agenda y catálogos, Indicadores, Administración; [PLAN_NAVEGACION.md](../PLAN_NAVEGACION.md)); la Visión General va arriba y Soporte y ayuda al pie, sueltas. Un menú con menos de dos grupos (médico, paciente, observador, el agente de una clínica sin espejo) va sin encabezados (`seccionesDelMenu`). La opción en la que está la persona queda resaltada: la de dirección más larga que contiene la ruta, y la Visión General solo en `/dashboard` exacto (`opcionActiva`, en `apps/web/lib/menu-activo.ts`: el menú es un componente de cliente en el layout de todas las páginas y no importa `@agenia/shared`, que es CommonJS y entraría entero al JavaScript de cada página). En el celular, el menú se abre con «☰ Menú» en el encabezado, con la suma de los pendientes. Al abrir otra pantalla se empieza arriba (`EmpezarArriba`, en el layout del panel y en el del super administrador), salvo con Atrás y Adelante del navegador o con un enlace a una parte de la página. Las tarjetas de la Visión General son las de Operación diaria (y Agendamiento); en un menú sin grupos, todas sus opciones (`accesosRapidos`). Los grupos son también las categorías de la Parte 1, con el mismo id y título, y el asistente de soporte nombra cada opción con su grupo («Administración › Configuración», `nombresEnElMenu`). Todos los usuarios del panel cambian su propia clave en «Cambiar mi clave», al pie del menú (`/dashboard/cuenta`; el super administrador, `/super-admin/cuenta`); no es una opción del menú. Crear, editar y borrar usuarios de una clínica lo puede hacer solo su administrador (la acción lo comprueba: antes cualquier sesión de la clínica podía, incluso crear un `SUPER_ADMIN`), y solo con los roles de una clínica; el super administrador crea los administradores de cada clínica en Organizaciones.

## 3. El asistente virtual

### 3.1 Canales e identidad

- **WhatsApp** (Meta Cloud API, una cuenta por clínica) y **Telegram** (un bot por clínica, se activa con `TELEGRAM_ENABLED` en el servidor y por clínica). Es el mismo asistente en los dos canales y la ficha del paciente es una sola, identificada por su cédula.
- El remitente de WhatsApp se reconoce por **teléfono primero y BSUID solo si no hay teléfono** (el BSUID es el identificador que Meta da a una persona frente a una empresa; llega en `from_user_id`). El de Telegram, por su chat (`tg:<chat_id>`).
- El BSUID y el chat de Telegram se guardan **por clínica y no son únicos**: una familia comparte un número. Nunca se usa el «Parent BSUID» de Meta, que cruzaría a una persona entre clínicas.
- Los textos que nombran el canal («por WhatsApp», «por Telegram») salen del canal real de la conversación.
- **Reintento cuando Meta falla un momento** (2026-11-10, `conReintentoAMeta` en `apps/api/src/whatsapp-config/meta-reintento.ts`): las respuestas del asistente (`sendWhatsAppMessage`), sus audios y las plantillas (`WhatsappTemplateService.sendTemplate`: recordatorios, ofertas de la lista, avisos a agendadores y al paciente) se reintentan dos veces, a 1 y a 3 segundos, solo si el error es pasajero (`esErrorPasajeroDeMeta`): HTTP 5xx —incluida la página de error en HTML— o 429, los códigos de Meta 1, 2, 4, 80007, 130429, 131000, 131016 y 133004, o una conexión que no llegó a abrirse (DNS, conexión rechazada, red inalcanzable). Lo definitivo (token vencido, número inválido, ventana de 24 h cerrada, plantilla: un 4xx con otro código) no se reintenta, ni un tiempo agotado o una conexión cortada a mitad: Meta pudo haber recibido el mensaje y el paciente lo leería dos veces. Cada reintento deja un aviso en el log; el libro de mensajes registra solo el envío que salió. El 9 de noviembre Meta respondió tres veces con su página de error y esos mensajes —uno era la confirmación de entrar a la lista de espera— no le llegaron a nadie. No cubre el aviso de cierre por inactividad, los Mensajes masivos (sus fallos pasajeros se reintentan desde su pantalla) ni el resumen de la atención.

### 3.2 Qué puede hacer el paciente

| Operación | Interruptor (Configuración › Qué puede hacer el asistente) | Notas |
|---|---|---|
| Agendar una cita nueva (y aceptar un cupo de la lista de espera) | `bookingEnabled` | Sujeto al límite de citas por paciente. |
| Cancelar una cita | `cancelEnabled` | Solo citas del propio remitente. |
| Cambiar la fecha de una cita | `rescheduleEnabled` | Solo citas del propio remitente; también cuenta para el límite. |
| Consultar sus citas («¿qué citas tengo?», «consultar») | siempre | El detalle solo si el remitente es el paciente; a otro, una respuesta mínima. |
| Preguntar por la clínica | siempre | Responde solo con la Base de Conocimiento de la clínica. |
| Dejar de recibir recordatorios («no quiero recordatorios») | siempre | Frases fijas, sin IA (`PatientProfile.remindersOptOut`). |
| Recibir los documentos de su consulta (botón «Recibir mis documentos» o «mis documentos») | «Enviar» del resumen de la atención (en modo prueba hasta que se apruebe el piloto) | §5.8. Si el número no está verificado, pide la fecha de nacimiento. |
| Dejar de recibir los documentos de sus consultas («no quiero resúmenes»; «activar resúmenes» para volver) | siempre | Frases fijas, sin IA: baja por número o chat (`AttentionSummaryOptOut`) y en sus fichas (`PatientProfile.summariesOptOut`). |

Con una operación apagada, el asistente dice cuál no está disponible, con quién hacerla y qué sí puede hacer. Con las tres apagadas queda en «solo consultas». Los interruptores se leen en cada mensaje (no hace falta reiniciar).

### 3.3 Agendar

El asistente pide la especialidad (solo servicios activos), la EPS o si es particular, ofrece horarios libres —menos los de los días u horas que la clínica bloqueó en Configuración › Agenda que ofrece el asistente › Días sin citas (tabla `BookingBlock`, regla en `packages/shared/src/bloqueos-agenda.ts`: cuenta la hora de inicio de la cita en la zona de la clínica; se quitan en la consulta misma y se revisan otra vez al reservar, al cambiar la fecha y en la lista de espera; el panel y el HIS no tienen bloqueos)— (por defecto 6, entre 2 y 12, repartidos entre mañana y tarde) que empiecen al menos 60 minutos después (`ANTICIPACION_MINIMA_AGENDAR_MIN`, en `packages/shared/src/cupos-ofrecidos.ts`) e identifica al paciente por su cédula. Al confirmar, al cupo todavía le deben faltar al menos 30 minutos; si no, ofrece otros. La misma regla aplica al cambiar la fecha y a la lista de espera; el personal y el hospital no tienen mínimo. Si la clínica fijó un plazo máximo para agendar (Configuración › Agenda que ofrece el asistente, `OrganizationSettings.bookingMaxDaysAhead`, regla en `packages/shared/src/plazo-agendar.ts`), solo ofrece citas hasta el último día del plazo, contando hoy como el primero en la zona de la clínica y sin contar domingos ni festivos de Colombia (2026-10-31, `diaCuentaParaElPlazo` en `packages/shared/src/plazo-agendar.ts`; festivos calculados, sin lista que mantener, en `festivos-colombia.ts`: los fijos, los que la Ley Emiliani pasa al lunes y los de Pascua). Con 4, un viernes: viernes, sábado, lunes y martes; si el lunes es festivo, hasta el miércoles. El sábado cuenta aunque la clínica lo tenga en Días sin citas, salvo con «Sábados por el asistente» encendida (2026-11-21, opción `{ sabadoNoCuenta }` de todas las funciones del plazo; `sabadoNoCuentaParaElPlazo` en `sabado-rural.ts`, que `plazoDeLaClinica` en `apps/api/src/appointments/plazo-agendar.ts` y el resumen del panel leen de `saturdayRuralSharePercent`): entonces el sábado no cuenta, como el domingo, pero queda dentro del plazo y se sigue ofreciendo. Motivo: el hospital abre la agenda del sábado ese mismo sábado (112 de 116 cupos del 21-nov, a las 6 a. m.) y es para la zona rural, así que de miércoles a viernes el sábado se comía uno de los cuatro días; el jueves 19 el plazo llegaba al lunes 23 (un médico, lleno) mientras el hospital ya agendaba el martes 24 (70 cupos abiertos el jueves, 52 agendados en la ventanilla ese día): 46 de 51 «no hay cupos» del jueves y 39 de 54 del viernes fueron por el plazo, y la lista de espera pasó de 35 a cerca de 74. Siempre activo, sin interruptor. Antes se contaban días de calendario: el jueves 29 y el viernes 30 de octubre (lunes 2 festivo) el plazo llegaba al domingo o al lunes y 62 personas recibieron «no quedan cupos» con la agenda del martes ya abierta en el hospital; el tope va en la consulta misma y se revisa otra vez al reservar, al cambiar la fecha y en la lista de espera. Sin valor (lo de fábrica) no hay límite, y el panel y el HIS no lo tienen. Si dentro del plazo no queda ningún cupo pero sí más adelante (`AppointmentsService.cupoMasAllaDelPlazo`, que busca sin el plazo solo para eso), el asistente no dice «agenda completa»: dice hasta qué día se agenda y desde cuál escribir (el primer día desde el que el plazo alcanza al cupo, sin contar domingos ni festivos, `primerDiaParaVerElCupo`) y ofrece la lista de espera como siempre; al cambiar la fecha, deja la cita como está y no ofrece cancelarla. En el panel, el control muestra los cupos que el asistente puede ofrecer hoy con el plazo guardado (`apps/web/lib/plazo-agendar/resumen.ts`, con las mismas reglas: libres, servicio activo, médico con WhatsApp ON y homologado, anticipación mínima y días sin citas) y avisa si no queda ninguno; cada cambio del plazo queda en `SyncAudit` (`CONFIG`, `BOOKING_MAX_DAYS_CHANGE`, con el valor anterior, el nuevo y quién). A un paciente nuevo —o a uno existente al que le falte algo en la ficha— le pide nombre, apellidos, fecha de nacimiento, sexo y régimen. El nombre va en dos pasos marcados «Paso 1 de 2: solo sus NOMBRES» y «Paso 2 de 2: solo sus APELLIDOS», porque el HIS los guarda en columnas aparte. Si en los nombres escribió también los apellidos («Juan Camilo Hurtado Ramos» y luego «Hurtado Ramos»), los separa cuando lo repetido son dos palabras o más; si escribe lo mismo en los dos pasos, le vuelve a pedir solo los apellidos (`apps/api/src/chatbot/nombre-paciente-nuevo.ts`). Cada vez que escribe sus nombres se le vuelven a pedir los apellidos, y si responde NO al resumen, el siguiente intento le vuelve a preguntar nombre, apellidos, nacimiento, sexo y régimen: nada de un intento anterior se reusa en silencio. Si en el menú de servicios nombra uno que la clínica no agenda por el asistente (odontología, ecografías, laboratorio, lectura de exámenes, crecimiento y desarrollo, control prenatal, especialistas…; lista en `apps/api/src/chatbot/servicio-no-agendable.ts`, y solo si no está en el menú de la clínica), le dice que por este medio no se agenda, con quién comunicarse y le deja el menú, sin gastar intentos. «Lectura de exámenes» (2026-12-02: de 10 a 17 personas por semana la pedían y recibían «no logré entender bien su respuesta») es «lectura», «leer», «revisar», «revisión» o «entrega» seguidas de exámenes, resultados o laboratorio, o «para (los) resultados de…»; desde el 2026-12-09 también el mensaje que empieza por «resultados (de) exámenes» o los pide como consulta o cita («Resultados examenes», «Consulta Resultado de exámenes»); «¿debo llevar los resultados de los exámenes?» no cuenta, «resultados de laboratorio» a secas sigue siendo laboratorio y «lectura de exámenes de sangre» es lectura, no laboratorio. Ese día se sumaron cardiología («Consulta con cardiologo») y curaciones («Servicio de curación»); y en el menú de servicios un trámite que no es una cita —las autorizaciones, `tramiteQueNoEsCita`; no la autorización de datos— recibe `tramiteNoEsCita`: por aquí solo se agendan citas, con quién comunicarse y el menú, sin gastar intentos (paso `TRAMITE_NO_ES_CITA`). El hospital tiene el servicio «Consulta Ambulatoria Lectura de examenes» inactivo; si se activa, el asistente lo agenda como los demás. La misma lista decide la aclaración en el resumen y el caso «Revisar una cita agendada por el asistente». En los nombres y los apellidos rechaza lo que no puede ser un nombre —dígitos, una pregunta o palabras como «horario», «cita», «mañana», «gracias» (`noEsUnNombre`; nombres que son palabras, como Luz, Dolores o Domingo, pasan)— y se los vuelve a pedir sin guardarlo, con la pista de escribir «Cancelar» si lo que quería era otro horario (2026-10-26: «Otro horario» quedó como los nombres de una paciente nueva).

**El atajo de la cédula ya conocida (2026-11-21).** Al elegir un cupo con un documento en la sesión, `advanceAfterSlotSelected` va directo al resumen (tras padrón, sábado rural y límite de citas) solo si `documentoListoParaElResumen` lo permite: ese documento ya pasó por el paso del documento en esta conversación (`temp_alta_cedula` = el documento; ahí se busca al paciente y se pide lo que falta), o AgenIA tiene su ficha con nombre de verdad, nacimiento, sexo y —con EPS que no sea Particular— régimen (solo la ficha: los datos del alta en la sesión pueden ser de otra persona del mismo número). Si no, pide el documento otra vez (`pedirCedulaDeNuevoPostSlot`, Caja Negra `SLOT_SELECTED_ASK_CEDULA` con `documentoSinBuscar`) y conserva el que tenía: si responde sin número, sigue con ese. Antes el documento dado en el primer mensaje (`TURN1_ACK`) o al elegir un sábado sin ser rural (`rejectIfSabadoSoloRural` va antes de buscar al paciente) tomaba el atajo sin registro: «Listo, Paciente», ficha «Paciente Registrado» sin nacimiento ni sexo (19 de 43 atajos en 45 días). **Nombre de relleno:** `esNombreDeRelleno` (`apps/api/src/common/nombre-de-relleno.ts`: «Paciente», «Paciente Registrado» o vacío). Una ficha así se atiende en el paso del documento como paciente nuevo (nombres y apellidos; lo que le falte del alta) y también en la lista de espera; `ensurePatientPersisted` le pone el nombre que dio (solo a una ficha de relleno: un nombre de verdad no se toca; las fichas no viajan al HIS). Y `MirrorDispatchService` no manda nacimiento ni sexo de un paciente sin nombre de verdad (sin `nombres`): el agente no puede crearlo en `PACIENTES` y la cita no entra (se le avisa al paciente que no quedó registrada); si el hospital ya lo tiene, entra igual (§5.2). El 21-nov así nació en el HIS un «PACIENTE REGISTRADO» (cita del miércoles 25 a las 11:30 a. m.): se corrige a mano en el hospital.

**Reserva para la atención presencial (2026-11-13).** La clínica puede fijar qué parte de la agenda toma el asistente (Configuración › Agenda que ofrece el asistente, «Parte de la agenda para el asistente», `OrganizationSettings.botAgendaSharePercent`, de 10 a 100; vacío o 100 = sin reserva, lo de fábrica). Es un tope por médico y día en la zona de la clínica: citas vigentes del asistente (origen `WHATSAPP` o `TELEGRAM`) ≤ piso(capacidad × porcentaje), donde la capacidad son los cupos libres más los cupos con una cita vigente de cualquier origen y servicio (los cupos cerrados sin cita no cuentan). Con 20 cupos al 80 %, 16; con 7, 5; con 1, ninguno. La regla es pura y vive en `packages/shared/src/reserva-presencial.ts`; lo que lee de la base, en `apps/api/src/appointments/reserva-presencial.ts`. No guarda estado: se cuenta en cada consulta, así que un turno que el hospital abre, cierra o borra cambia el tope solo, y nunca toca citas ya dadas. Se aplica en los mismos caminos que el plazo: al buscar cupos (`getAvailableSlots` quita en la consulta misma los médico-días en el tope, para que un médico lleno por el chat no esconda a los demás; ahí los cupos apartados por otros pacientes y los ofrecidos a la lista de espera cuentan como del asistente), al reservar (`bookAppointment`, motivo `RESERVA_PRESENCIAL`) y al cambiar la fecha (la cita que se mueve no cuenta dos veces dentro del mismo médico y día), estos dos dentro de la transacción con un candado por médico y día (`pg_advisory_xact_lock`) para que dos pacientes que confirman a la vez el último cupo del asistente no pasen los dos, y en la lista de espera (§3.5). Solo el asistente: el panel (`MANUAL`) y el hospital (`MIRROR`) agendan sin tope, y no está en el candado de la base. No toca el HIS, el agente ni `CITAS_DISPONIBLES`. Qué oye el paciente: si eligió un cupo y el asistente llegó al tope mientras se registraba, «ese horario dejó de estar disponible por este medio» y un menú nuevo con lo que queda; si no queda ningún cupo por la reserva pero la agenda sí tiene libres que nadie tiene apartados (`AppointmentsService.motivoSinCupos` → `RESERVA`; busca sin la reserva y sin quitar lo apartado solo para eso), «por este medio ya no quedan cupos para estos días» y la lista de espera, sin mandarlo al hospital (la reserva es para quien no usa el chat); la Caja Negra lo marca con `porReserva` en `WAITLIST_OPTIN_OFFERED` y con `motivo: RESERVA_PRESENCIAL` en el rechazo. Si lo único libre está apartado para otras personas (ofertas a la lista de espera o pacientes del chat que terminan de agendar), es `APARTADOS` (2026-11-25): «los cupos que quedan están apartados para otras personas mientras confirman… si alguno no se toma, vuelve a quedar libre» (`sinCuposApartados`) y la lista de espera; la Caja Negra lo marca `porApartados`. Antes lo apartado contaba como libre y, sin reserva configurada (solo con el tope de los sábados), el 24 y el 25 de noviembre 76 respuestas dijeron «por este medio ya no quedan» mientras los cupos recién abiertos se ofrecían a la lista. La búsqueda usa lo mismo que el menú: lo apartado por otros, los horarios que ya vio (al pedir otro) y, si ya se le dijo que el sábado no, sin sábados. Si el conteo falla al buscar o al ofrecer a la lista, se sigue sin la reserva (la reserva de la cita lo revalida): un error nunca deja al asistente sin cupos. En el panel, el control muestra por día la capacidad, el tope y las citas del asistente, las del hospital y los libres (`apps/web/lib/reserva-presencial/resumen.ts`), y el aviso de cupos del plazo descuenta los médico-días en el tope; cada cambio queda en `SyncAudit` (`CONFIG`, `BOT_SHARE_CHANGE`) y en la Actividad de usuarios. Medición previa (30-oct a 13-nov de 2026, días hábiles): el hospital tomó el 72 % de la agenda, el asistente el 24 % y ningún médico pasó del 60 % por el asistente en un día; con 80 % el tope no habría frenado ninguna cita: queda como garantía para el hospital. Plan y decisiones: `docs/PLAN_RESERVA_PRESENCIAL.md`.

**Sábados solo para la zona rural (2026-11-19).** Con «Sábados por el asistente» en «Solo zona rural» (`OrganizationSettings.saturdayRuralSharePercent`, de 10 a 100; vacío = sin regla especial, lo de fábrica; 100 = sin tope), el asistente agenda citas de sábado (en la zona de la clínica) solo a pacientes que el hospital tiene con zona de residencia rural, y como mucho ese porcentaje de la agenda de cada médico ese día: es el tope de la reserva (`porcentajeDelDia`: el sábado lleva el suyo, los demás días el de la reserva). Regla pura en `packages/shared/src/sabado-rural.ts`; lo que lee de la base, en `apps/api/src/appointments/sabado-rural.ts`. Quién es rural lo dice la tabla `RuralPatient` (solo el documento, guardado con solo dígitos y sin ceros a la izquierda), que llena el agente: en cnt-sanvicente-anserma, `PACIENTES.CD_CODI_ZORE_PAC = 'R'` (catálogo `ZONARESIDENCIA`; medido en ESEHSVP el 19-nov: 99,9 % lleno, 97 % coincide con la zona del barrio, 77 % de las citas del sábado son de pacientes rurales; `sql/ZONA_RURAL_DESCUBRIMIENTO_SOLO_LECTURA.sql`). Sin lista (`HospitalMirrorConfig.ruralListCount` vacío o 0) nadie es rural y no se ofrecen sábados. Cómo se aplica: el chat NO dice que los sábados son para la zona rural (decisión del 19-nov): con la lista, `getAvailableSlots` ofrece los sábados a todos como un día más; sin la lista, los quita de la consulta (nadie podría tomarlos). Opción `sabados`: `'EXCLUIR'` cuando ya se sabe que la persona no es rural, `'INCLUIR'` cuando sí lo es (al cambiar la fecha de su cita, según el paciente de la cita). El documento se revisa al darlo, antes de pedir nombre o nacimiento (`rejectIfSabadoSoloRural`, también en el atajo con el documento ya conocido): si no es rural, se suelta el cupo, se le pide con amabilidad comunicarse con el hospital (con su teléfono) o acercarse a la ventanilla para el sábado (`sabadoPorElHospitalOtrasOpciones` / `sabadoPorElHospitalSinOtros`), se le muestran los otros días y los menús que siguen en esa conversación ya no traen sábados (`temp_sin_sabado`). La reserva lo revalida (`bookAppointment`, motivo `SOLO_ZONA_RURAL`), igual que el cambio de fecha (`NEW_SLOT_SOLO_ZONA_RURAL`) y la lista de espera (§3.5). Solo el asistente: el panel y el hospital agendan sábados como siempre. Lo que diga «Días sin citas» sigue mandando: con los sábados ahí, no se ofrecen. Caja Negra: `stage: SABADO_SOLO_RURAL` y `motivo: SOLO_ZONA_RURAL` en el rechazo. En el panel, `apps/web/lib/sabado-rural/estado.ts` (lista, bloqueo de los sábados, último cambio); cada cambio queda en `SyncAudit` (`CONFIG`, `SATURDAY_RURAL_CHANGE`) y en la Actividad de usuarios. Las fechas que van a SQL crudo (la marca de cada envío de la lista y los límites de día del tope) se pasan como valor UTC explícito (`comoColumna`): la base de producción corre con `TimeZone = America/Bogota`, y un `Date` suelto quedaba 5 horas corrido.

**Otro día u otra hora en el menú de cupos** (2026-10-27; reglas en `packages/shared/src/otro-horario.ts`). Si después del último día ofrecido hay cupos (`AppointmentsService.hayCuposDesde`), el menú trae una opción más, «Otro día», con la letra siguiente (clave `temp_slot_otro_dia`). Si la respuesta no es una letra ni casa con un único cupo ofrecido, `interpretarOtroHorario` decide si pidió otra cosa: un día («mañana», «el miércoles 28», «28 de octubre»; el número manda sobre el nombre del día), una franja («en la tarde», «más temprano», «a las 3»; «muy temprano» es queja y pide la tarde; con un rechazo, «no puedo en la mañana», la contraria), otro día sin decir cuál («otro día», «ninguno», «no», «no me sirve»: desde el día siguiente al último ofrecido) o los que siguen («otro horario», «más opciones»). Se buscan con las reglas de siempre más la franja y sin los cupos que ya vio en la conversación (`temp_slot_vistos`); si pidió un día y así no queda nada, con ellos; si no hay nada en lo que pidió, los más próximos (desde ese día, o sin la franja), y si tampoco, le dice que los que vio siguen en pie. Un día más allá del plazo para agendar recibe hasta cuándo se agenda y desde cuándo escribir, sin tocar el menú. Cada menú nuevo borra las letras del anterior. Si lo que nombra casa con varios cupos que ya ve («mañana» con los tres de mañana, «la de las diez» con dos a las diez), le pide la letra (`cupoAmbiguo`). Volver a ofrecer no cuenta como reintento y queda en la Caja Negra como `SLOTS_REOFFERED` (el primero sigue siendo `SLOTS_OFFERED`). Lo que no se entiende queda como `SLOT_NOT_UNDERSTOOD` («No se entendió el horario»; antes `SESSION_EXPIRED`, igual que una letra inválida al cambiar la fecha), con un mensaje que dice que también puede escribir el día o la hora. El 26 y 27 de octubre, de 34 personas que vieron cupos, 17 agendaron, y al menos 5 pidieron otro día y recibieron «Esa letra no aparece entre las opciones». **Un solo horario** (2026-12-02): si el menú trae un único horario (con o sin «Otro día»), un sí claro y sin nada más —«Sí», «Ok gracias», «Sí señora, me sirve», «👍»; `aceptaElUnicoCupo` en `apps/api/src/chatbot/acepta-unico-cupo.ts`, que exige que todo el mensaje sea un sí— elige ese horario (`via: 'single_slot_yes'`) y sigue al documento; el resumen todavía pide SÍ o NO. Con varios horarios sigue pidiendo la letra, y «Sí, pero en la tarde», «¿sí?» o «si no hay otro» siguen el camino de siempre. Igual en el menú de cambiar la fecha. En la semana del 25 de noviembre, 21 de 156 menús traían un solo horario y 5 veces «Si» u «Ok» recibieron «no fue posible ubicar esa opción» como intento fallido.

**Ajustes del diagnóstico del 28 de octubre** (frases reales del 27 y 28; reglas en `packages/shared/src/parse-fecha-preferida.ts`, `parse-hora-preferida.ts`, `otro-horario.ts`, `eleccion-de-cupo.ts` y `parse-fecha-nacimiento.ts`):

- **Día de la semana con una hora.** El número después del día de la semana es una hora si lleva minutos (`:30`, `.30`, `;30`, `7 50`), am/pm, «de la tarde» u «horas»: «Jueves 7 50» se leía sábado 7 de noviembre y «Miércoles 3:30 pm», martes 3. Si el número no cae en ese día de la semana, o el mes dicho no cuadra («el jueves 12 de octubre», con el 12 en lunes), manda el día de la semana. Una fecha sin año que pasó hace tres meses o menos ya no se lee como del año entrante (`null`, no se adivina). En el menú (`incluirHoy`), el día de la semana que es hoy es hoy («el próximo miércoles» sigue siendo el de la semana entrante).
- **La hora.** `parseHoraPreferida` lee «9am», «3:00pm», «alas 9», «11;20», «dos y cuarenta», «a las 7 50» y «jueves 29 750». Con una hora pedida, `getAvailableSlots` (`opts.hora`) ofrece los cupos más cercanos a ella (`cuposMasCercanosALaHora`; sin «de la tarde», de 1 a 6 es de la tarde) en vez de mitad mañana y mitad tarde, y sin quitar los que ya vio.
- **Una hora con un «no»** (2026-10-29). «No quedaría bien para las 6:30», «no me sirve a las 10» o «no puedo a las 8» rechazan esa hora: no eligen el cupo que la tiene (`esRechazo`, en `otro-horario.ts`, va antes de buscar el cupo por la hora o la voz) y el asistente muestra los horarios que siguen sin los que ya vio, como con «otro horario» (no salta a otro día). Una franja con un rechazo sigue pidiendo la contraria («no puedo en la mañana» busca la tarde). Lo mismo al cambiar la fecha: la cita no se mueve a la hora rechazada. El 29 de octubre, a «No quedaría bien para las 6:30» el asistente le reservó a la paciente las 6:30. Desde el 30 también son rechazo «no me da», «no me alcanza», «no me acomoda», «no me funciona», «no me cuadra» y «no me viene bien»: con un solo horario, «No me da la hora» recibió tres «no logré ubicar esa opción» y la paciente se fue. Un rechazo (o «otro día») sin otro horario por el chat ofrece la lista de espera (§3.5); «otro horario» sin más sigue diciendo que los que vio siguen en pie.
- **Elegir en el menú.** La letra dentro de una frase («Perdón es B», «Laletra B», «mejor la C»: `letraEnLaFrase`); con varios cupos a la hora que dice, el médico que nombra (`cuposDelMedicoNombrado`, guardado por letra en `temp_slot_<L>_medico`); «Otra» y «Tarde» a secas; «El28 de octubre»; y «Muchas gracias» lo despide (`GOODBYE`) en vez de pedirle la letra. Si pide varias citas a la vez («A y B», «2 citas medicas», «para dos personas»: `pideVariasCitas`, 2026-11-06), le dice que se agendan una por una —primero la letra de la primera y luego «Hola» para la siguiente— y no lo cuenta como intento fallido.
- **Cupo apartado.** Al elegir, el cupo queda apartado `CUPO_APARTADO_TTL` (10 minutos, clave `cupo_apartado:<clínica>:<cupo>` con el remitente) y se renueva con cada respuesta del registro: no se le ofrece a otro paciente del chat (`cuposParaElMenu`, también en el menú de cambiar la fecha) y si otro lo elige o lo confirma, recibe un menú nuevo. Es solo de AgenIA: el hospital no se toca y su mostrador puede tomarlo. Se suelta al cerrar la sesión, al elegir otro o al reservar. El 27 y 28 de octubre, 7 de los 10 «ese horario lo acaba de tomar otro paciente» fueron otro paciente del chat mientras el primero escribía su registro. Tras un cupo tomado, rechazado por el hospital o de un médico que dejó de recibir por WhatsApp, el asistente arma un menú nuevo con lo que queda (`reofrecerTrasCupoTomado`; si no queda nada, lo dice y cierra) en vez de pedir «la letra nuevamente» del menú viejo, donde otras letras también estaban tomadas.
- **El documento del paciente.** Tras elegir el horario pide «el número de documento del paciente» o «de quien va a la cita», no «su cédula»: con un celular de la familia, el que escribe no siempre es el paciente. Desde el 2026-11-17 todas las preguntas por el documento (agendar, lista de espera, cancelar, cambiar la fecha y consultar) dicen que puede ser cédula, tarjeta de identidad o registro civil (`TIPOS_DE_DOCUMENTO`, en `chatbot.constants.ts`): decían solo «cédula» y quien agendaba para un niño no sabía qué número escribir (lo pidió una encuesta). El bot sigue guardando solo los dígitos, sin el tipo. Si en ese paso escribe una frase sin ningún número (una pregunta, «no la tengo a la mano»), le recuerda que falta el documento del horario que le apartó y que su pregunta la puede escribir al terminar, en vez de «ese número no corresponde a un documento válido» (2026-11-06); sigue contando como intento.
- **Fecha de nacimiento.** `parseFechaNacimiento` acepta espacios como separador («19 01 1961»), el año primero («1961 19 de enero»), etiquetas («Día 19 año 1961 mes Enero»), «del año», signos y palabras pegadas («26 / 12/1971.», «DiecinuevedeEnero de1961»); solo con tres datos, nunca adivina. Al confirmar, «Está correcto» o escribirla igual otra vez cuentan como sí. Tras tres intentos sin entenderla (`NACIMIENTO_FALLAS_PARA_PARTES`), la pide por partes: el día, el mes y el año (`parseDiaDeNacimiento`, `parseMesDeNacimiento`, `parseAnioDeNacimiento`; claves `temp_alta_nacimiento_partes` y `_fallas`), y la devuelve completa para confirmarla como siempre; una fecha que no existe vuelve a empezar por el día. Una paciente de 65 años la escribió diez veces en 16 minutos y se fue sin cita.

- **La letra con el régimen, o la inicial de su EPS** (2026-12-09, `apps/api/src/chatbot/eps-en-el-menu.ts`): en el menú de EPS, «B subsidiado» o «A contributivo» eligen esa letra (`sinRegimenAlFinal`; el régimen se sigue preguntando donde siempre), y una sola letra que no es opción del menú pero sí la inicial de alguna EPS («S» con Salud Total y Sura) recibe `epsPorInicial` con solo esas opciones y sus letras, sin gastar intentos (paso `EPS_POR_INICIAL`). Antes las dos recibían «no puedo agendar citas de esa EPS».
- **Corregir la EPS a mitad del camino** (2026-12-09, `epsDeLaCorreccion` en `apps/api/src/chatbot/correccion-eps.ts`, `corregirEpsSiLaNombra` en el chat): con los cupos en pantalla, al pedir el documento, en el resumen o en «¿le anoto en la lista?» (`ESTADOS_PARA_CORREGIR_EPS`), si el mensaje nombra otra EPS activa de la clínica, sin un «no» delante en la misma frase («Ha no que pena es B SURA», «No es salud total es SURA», «Si pero mi EPS es Sura»), el asistente toma esa EPS: suelta el cupo apartado, olvida el rechazo del padrón y la lista de la EPS anterior y muestra los cupos de la nueva. Antes se ignoraban y el padrón de la EPS equivocada lo rechazaba. Solo por el nombre (`reconocerEps`, nunca la IA); dos EPS nuevas en el mensaje o Particular no cambian nada.
- **El documento en el mensaje** (2026-12-09, `apps/api/src/chatbot/documento-en-texto.ts`, en todos los pasos que piden documento, `ESTADOS_DE_DOCUMENTO`): una O entre dígitos es un cero («1O54918061» se leía 154918061 y el padrón de Sura lo rechazaba) y, si el mensaje trae dos documentos («24 398 316 y 1085723323», o dos números largos que juntos no caben en uno), el asistente pide uno solo en vez de pegarlos en un número de 18 dígitos. Los puntos y espacios dentro de un mismo número («1.113. 592 .640») siguen valiendo.
Antes de confirmar comprueba:

- que la EPS exista en la clínica y esté activa; si el paciente nombra una EPS que la clínica no tiene registrada, le ofrece agendar como particular (pago directo); si la tiene registrada pero inactiva (la atiende, pero no por el asistente, como Nueva EPS en el hospital), le pide agendarla por teléfono con su EPS, sin ofrecerle la particular;
- **Particular, de última y confirmada** (2026-11-17): en el menú de EPS (`buildEpsMenu`) Particular va después de las EPS activas, que siguen en orden alfabético; antes era la «A» y quien respondía «A» a todo terminaba en una cita de pago directo. Al elegirla (letra, nombre o en una frase), el asistente pide confirmar que es de pago directo (`confirmarParticular`, marca `temp_particular_por_confirmar` en `AWAITING_EPS`): SÍ o volver a elegirla sigue como Particular; NO muestra otra vez el menú (`particularRechazada`) salvo que nombre su EPS, que se toma; una letra o una EPS se resuelven como siempre. No se pregunta tras aceptar la oferta de «EPS no disponible», que ya es esa confirmación. De 4 citas particulares del chat medidas el 17-nov, una fue de quien creyó que «particular» era una cita normal y otra de quien respondió «A»; 3 de las 4 personas no asistieron;
- que el paciente esté activo en el padrón de esa EPS. Si no lo está (`rejectIfNotEnrolledInEps`), le dice el número que leyó. La primera vez en la conversación, si acaba de dar el documento (al agendar, al anotarse en la lista de espera o al elegir el horario con el documento ya dado), vuelve al paso del documento con el cupo apartado, la EPS y la lista de espera intactos, borra de la sesión el número y el nombre tomado de su ficha (por si el bueno es de otra persona) y le deja escribir el correcto (`epsNoAfiliadoCorregir`, etapa `EPS_ENROLLMENT_CORREGIR`, marca `temp_padron_rechazado` hasta que pase o se cierre la sesión); no cuenta como intento fallido. La segunda vez, o si el rechazo llega al confirmar, cierra la sesión con el enlace del formulario público de Solicitudes de alta y el teléfono del hospital (`epsNoAfiliado`, etapa `EPS_ENROLLMENT_BLOCKED`, con `documentoAnterior` si lo hubo). Desde el 2026-11-17 no ofrece agendar como particular, como ya no se le ofrecía a Nueva EPS. El 17-nov alguien escribió 1054… en vez de 1058…, leyó «su documento aún no figura» sin ver el error y tuvo que empezar de nuevo;
- que la combinación EPS + régimen tenga convenio con el hospital (lista `blockedEpsRegimeCombos` del espejo) y que el paciente tenga régimen cuando el hospital lo exige. **El padrón manda sobre la ficha** (2026-11-17, `corregirRegimenConElPadron` en `AppointmentsService`): si el padrón de la EPS de la cita da el régimen sin ninguna duda (`regimenSeguroDelPadron`: una sola EPS, la misma de la cita, un solo régimen), la ficha queda con ese, tanto si no tenía como si tenía otro; se hace al reservar (chat, lista de espera) y al cambiar la fecha por el chat, dentro de la misma transacción, y nunca con citas del hospital. En el panel manda el régimen que el personal cambie en el formulario (el de modificar viene precargado con el de la ficha: dejarlo igual no cuenta como elegir); si no lo cambia, el padrón. Antes el padrón solo llenaba una ficha sin régimen: el 17-nov había 29 fichas con un régimen distinto al del padrón vigente, y una cita de Sura contributivo había salido con el 467 (Sura subsidiado);
- el límite de citas por paciente (§3.6);
- que el cupo siga libre (si otro paciente lo tomó, ofrece otros).

En el resumen, una **pregunta no es un SÍ** (`apps/api/src/chatbot/pregunta-al-confirmar.ts`): «¿Esto sí es para las ecografías?» no agenda; el asistente aclara de qué servicio y para cuándo es la cita —y, si la pregunta nombra un servicio que no se agenda por aquí, con quién pedirlo— y vuelve a pedir SÍ o NO. Sí confirman «Sí, ¿a qué hora llego?» (responde primero) y «¿me la puede agendar?» (pide justo eso). La misma regla vale al confirmar un cambio de fecha, una cancelación y un cupo de la lista de espera; un «no» sigue siendo no.

**Revisar una cita agendada por el asistente** (`REVISAR_CITA_ASISTENTE`, clave `revisar-cita:<cita>`): si el paciente confirma después de preguntar por otro servicio que no se agenda por aquí, o si en las 24 horas siguientes a agendar escribe —en reposo o en el menú de servicios— que no era la cita que necesitaba o pregunta si era para otro servicio (`apps/api/src/chatbot/duda-cita-agendada.ts`; el texto se revisa antes de consultar la base), queda un caso en la Bandeja con la cita y lo que escribió. La conversación sigue igual y la cita no se toca; el vigilante cierra el caso si la cita se cancela o cambia de hora.

**Con la clínica conectada al hospital**, el asistente no confirma hasta que el hospital registra la cita: espera unos 25 segundos; si el registro llega, confirma; si el hospital la rechaza, la anula y ofrece otro horario; si no llega a tiempo, avisa que está en proceso y manda un segundo mensaje cuando se resuelva (barrido cada 10 s, se abandona a las 24 h; para entonces la Bandeja ya avisó al personal). Lo mismo para cancelar y cambiar la fecha: el cupo anterior solo se libera cuando el hospital lo confirma. **Si el hospital nunca la registra** (2026-10-29, `AltasNoRegistradasService`, cada minuto): el alta de una cita del chat que se rindió, o que sigue sin un solo intento a los 30 minutos (`ESPERA_SIN_INTENTO_MS`) con la cita a menos de 24 horas y «Agendar» encendido, se trata como un rechazo (`markRejectedByHis` con la marca `noLlego`): la cita se anula en AgenIA, su cupo se cierra y el envío se cierra (ya no se reintenta). El barrido de confirmaciones pendientes le dice entonces al paciente que su cita no quedó registrada y no está vigente (`citaNoQuedoRegistrada`, en vez de «ese horario ya no estaba disponible»), salvo que el personal ya le haya escrito desde la Bandeja (`yaSeLeEscribio`). Antes se quedaba con «está en proceso»: a las 24 horas el bot dejaba de esperar sin escribirle, y el 29 de octubre la cita de una paciente era antes de eso. Las del panel no se anulan solas. Si el hospital la rechaza porque el médico ya no tiene turno ese día (ajustó su agenda después de que AgenIA leyó los cupos), el asistente le dice al paciente «el hospital acaba de ajustar su agenda y ese horario ya no está disponible» y le muestra en el mismo mensaje los que quedan (`MSGS.agendaCambioOtrasOpciones`; sin ninguno, `agendaCambioSinOtros` con el teléfono de la clínica), en vez de «lo acaba de tomar otro paciente». Lo sabe por el motivo que guardó el rechazo en la cita (`metaLog.rechazoDelHis.motivo`, `rechazadaPorAgendaDelHis`). El 29 de octubre una paciente esperó la confirmación de una cita así que nunca llegó: el rechazo se reintentaba diez veces (§5.2).

### 3.4 Cancelar, cambiar la fecha y consultar

- El paciente se identifica con su cédula; si la escribió hace poco (15 min) no se le vuelve a pedir. Solo puede tocar citas cuyo perfil corresponde al remitente, y las que agendó ese mismo chat aunque la ficha tenga otro celular (2026-12-22, `citasVigentesAgendadasAqui`: las `BOOKING_CONFIRMED` de ese chat en la Caja Negra, `InteractionLogService.citasAgendadasDesdeElChat`; las demás citas del paciente no se listan ni se tocan, y si la consulta falla se rechaza como siempre).
- «No puedo asistir» y variantes, respondiendo a un recordatorio, abren la cancelación de esa cita (o le preguntan cuál, si tiene varias recordadas). También «Cancelada» o «Canselada» como toda la respuesta (no «¿está cancelada?» ni «ya fue cancelada», que preguntan o cuentan algo que hizo otro). Y si la IA entiende «cancelar» en algo que las reglas no reconocen, con un recordatorio a ese número en las últimas 48 h, le ofrece cancelar esa cita sin pedirle la cédula (`ofrecerCancelarLaRecordada`; sin recordatorio reciente, el flujo de siempre, que pide la cédula). El 31 de octubre una paciente contestó «Canselada» a su recordatorio, recibió «¿me indica la cédula?», no respondió y su cita siguió en pie.
- Una cita cuya hora ya llegó no se ofrece ni se cancela.
- Al confirmar la cancelación o el cambio, una pregunta («¿si la cancelo me dan otra?») no cuenta como SÍ: se le vuelve a pedir SÍ o NO (§3.3). «¿Me la cancela?» sí cancela.
- Si la operación está apagada, o la cita es de un servicio o médico con el que AgenIA no trabaja (§3.11), el aviso del paciente queda en la Bandeja de sincronización para el personal (tipo «Un paciente avisó que no irá o pide otra fecha») y al paciente se le dice que su aviso quedó registrado.
- Tras cancelar, ofrece reagendar si agendar está encendido; si al cambiar la fecha no hay cupos, ofrece cancelar si cancelar está encendido.
- **El menú de cambiar la fecha** (2026-10-28) entiende lo mismo que el de agendar: la letra dentro de una frase, el día o la hora de uno que ve (con varios, el médico que nombra), «Otro día» (opción al final si hay cupos en días siguientes, clave `temp_modify_otro_dia`), y lo que pide `interpretarOtroHorario` —«Ninguna», «otro día», «el viernes», «en la tarde», «a las 3»—, buscado como al agendar pero sin el cupo de la cita que ya tiene y sin repetir los que vio (`temp_modify_vistos`; `ofrecerOtroHorarioParaCambiar`, `mostrarMenuCambio`). «Ninguna» u «otro día» buscan solo desde el día siguiente al último ofrecido. Si no queda nada (`sinOtrosHorariosParaCambiar`): con cancelar encendido le ofrece cancelarla (SÍ la cancela, NO la conserva, `AWAITING_MODIFY_NO_SLOTS_CANCEL`); apagado, su pedido queda en la Bandeja como «Un paciente avisó que no irá o pide otra fecha» y la cita sigue en pie. «Gracias» lo despide sin tocar la cita, y lo que no entiende le dice que puede escribir el día, la hora o «Ninguna». El 28 de octubre, a «Ninguna, es que mañana debo viajar a Pereira» le contestaba «No reconozco esa opción» y la paciente se fue con su cita en pie.
- En ese menú, una hora con un «no» («No me sirve a las 10») no mueve la cita a esa hora (§3.3, 2026-10-29).
- Si el paciente pide cancelar, el asistente le pregunta si la cancela y pasa una hora (lo que dura la sesión) sin un SÍ ni un NO, el vigilante deja la cita en la Bandeja («Un paciente pidió cancelar y no confirmó», §5.5). El asistente no la cancela solo.
- La confirmación de cancelar dice de quién es la cita (👤 nombre del paciente): con un celular de la familia, el que escribe puede tener citas de varias personas (2026-10-28).
- **Pedir cancelar en medio de un agendamiento** (2026-11-04): el asistente pregunta si interrumpe el agendamiento (`AWAITING_INTERRUPT_CONFIRMATION`) y la respuesta se lee con `interpretarConfirmarCancelacion`, la del paso «¿cancelo esta cita?»: «Sí, para cancelar la cita de las 12:10» o «necesito cancelarla» son SÍ, y «no quiero cancelar» es NO. Con `interpretYesNo` «cancelar» era abandonar y ese 4 de noviembre «Sí, para cancelar…» retomó el agendamiento; el paciente tuvo que repetirlo.
- **Pedir cancelar desde los menús de servicio y de EPS** (2026-11-17, `pideCancelarUnaCita` en `cita-nueva-o-cambio.ts`, usado en `detectQuickIntent`): en esos menús el texto no pasa por la IA y el atajo `[cancel]` de `chatbot-patterns.txt` solo toma frases que empiezan con «cancelar cita», «quiero cancelar»…; ahí «Cancelar una cita», «Cancelación de cita», «Es para cancelar una cita», «Es pa cancelar» o «Por favor necesito cancelar esta consulta» cuentan como ese atajo: con cancelar encendido, la pregunta de interrumpir el agendamiento (arriba); apagado, el aviso de siempre. No cuentan «Cancelar» a secas (abandonar, `esCancelarASecas`), una negación («no quiero cancelar»), lo que hizo otro («me cancelaron la cita», «fue cancelada») ni los recordatorios. Antes `looksLikeScheduleIntent` veía «cita» y contestaba «Perfecto, con gusto le agendo su cita» (paso `SPECIALTY_REPROMPT_SCHEDULE_INTENT`): 12 veces con 10 personas del 28 de octubre al 14 de noviembre; solo 2 lograron cancelar después.
- **«Cambiar fecha» de la IA solo con una cita o si lo nombra** (2026-11-12, `nombraCambioDeCita` en `cita-nueva-o-cambio.ts` y `tieneCitaProxima` en `chatbot.service.ts`): si solo la IA entiende que pide cambiar la fecha (no el atajo de frases), la persona no tiene ninguna cita próxima —con la que AgenIA trabaja o no— y el mensaje no nombra el cambio («cambiar», «mover», «reprogramar», «aplazar», «trasladar», «modificar», «otra fecha / hora / día»), no se abre el cambio de fecha: el mensaje sigue en el paso en que estaba (en el menú de horarios, como pedido de otro horario). Sin poder revisar las citas, se deja el camino de siempre. Quien cambia la cita de un familiar desde otro número nombra el cambio, y ese sí entra. Del 5 al 12 de noviembre, 3 de 19 pedidos de cambiar la fecha eran preferencias de horario de personas sin cita: el 12, una nota de voz en el menú de horarios («somos de una vereda… nos queda muy difícil la otra a las 6») recibió «¿me indica la cédula para modificar su cita?» y la persona escribió «Salir» sin agendar; otras dos («Preferiblemente en la tarde», «después de las 11:30») tras anotarse o rechazar una oferta de la lista. Con audio la IA transcribe y marca la intención antes de que el menú lea el mensaje.
- **Tras consultar sus citas** (2026-11-04): sin letra, «👍», «ok», «listo», «gracias» o «nada más» son «Nada más, gracias» y el asistente se despide (`esCierreSinPedido` en `respuesta-recordatorio.ts`); antes «👍🏻» recibía dos veces «responda con la letra».
- **Consultar con otras palabras** (2026-12-09): «me puede recordar una cita», «para cuándo quedó mi cita» y «para confirmar cita… para cuándo» abren la consulta de citas (frases en `[lookup]` de `chatbot-patterns.txt` y, para «para cuándo» con «cita» y confirmar/quedó, `esConsultaDeCitas`; no si pregunta para cuándo HAY citas o pide una). La regla 8b del prompt de preguntas prohíbe decir «no tengo acceso al sistema»: si pregunta por una cita que ya tiene, se le indica escribir «mis citas».
- **Pregunta la hora o el día de una cita que ya tiene** (2026-12-16, `preguntaElMomentoDeSuCita` en `apps/api/src/chatbot/pregunta-por-su-cita.ts`, usado en `esConsultaDeCitas`): «Hoy tengo una cita de odontología y quiero saber la hora», «Necesito saber la hora de mi cita con psicología» o «Tengo una cita, ¿qué día es?» abren la consulta de citas, también con el menú de servicios abierto. Antes recibían «por este medio no se agendan citas de odontología» (o de psicología), aunque la cita estaba en AgenIA. Cuenta cuando nombra una cita que ya tiene («tengo una cita», «la hora de mi cita») y pregunta la hora, el día o la fecha; no si pregunta por cupos («¿qué día hay…?»), pide una («Necesito una cita, ¿a qué hora atienden?») o habla de la que está agendando en condicional («¿a qué hora sería mi cita?»). Sin pregunta («Hoy tengo una cita de odontología») sigue como antes.
- **Tras cancelar, dice cuándo quiere la nueva** (2026-12-09, `handleAwaitingPostCancelChoice` con `nombraUnMomento`): a «¿desea agendar otra cita?», un día, una hora o una jornada sin SÍ ni NO («Me gustaría que fuera antes del lunes», «A partir de mañana») es un SÍ. Si nombra un día sin «antes», «después», «a partir», «desde» ni «hasta» («para el jueves»), se guarda en `temp_fecha_pref` y los cupos se buscan para ese día; con esas palabras no, porque filtrar al lunes sería lo contrario de «antes del lunes» y el menú ya trae los más próximos. Una pregunta o un rechazo («no puedo el lunes») siguen como antes.
- **Pide cancelar sin tener citas y está en la lista** (2026-12-09, `ofrecerSalirDeLaListaSinCitas`): si la cédula no tiene citas y esa persona está en la lista de espera de ese número, en vez de «no tiene citas» el asistente pregunta si la saca de la lista (`AWAITING_WAITLIST_SALIDA` con `confirmar`): SÍ la saca, NO sigue en su puesto. Con una oferta de la lista por contestar y sin ninguna cita, «Cancelar cita» es un NO a la oferta (antes abría la cancelación y el cupo quedaba apartado hasta vencer).
- «Necesito otra cita para…» es una cita nueva aunque el extractor la marque como cambio (`pideCitaNueva`, `apps/api/src/chatbot/cita-nueva-o-cambio.ts`); con «cambiar», «mover», «no puedo ir» o «en vez de» sí es un cambio. El 28 de octubre, «Nesesito otra cita para lectura de examenes», escrito justo después de agendar, movió en el hospital la cita recién agendada.

### 3.5 Lista de espera

Cuando no hay cupos, el paciente puede quedar en lista de espera para esa especialidad. Al liberarse un cupo, o al aparecer uno libre dentro del plazo, se le ofrece al primero; si no confirma a tiempo (30 minutos, o 2 horas fuera del horario del mostrador con un cupo lejano), la oferta vence (barrido cada 5 min) y pasa al siguiente. La lista se ve desde la Caja Negra.

Con la reserva para la atención presencial (§3.3), un cupo de un médico-día donde el asistente ya tomó su parte no se ofrece a la lista: la cola espera. Los cupos ya ofrecidos a otras personas de la lista que aún no responden cuentan como del asistente, así que el barrido de cupos libres se detiene al llegar al tope en vez de ofrecer cupos que al «SÍ» se rechazarían. Si el cupo se libera porque una cita del asistente se canceló, el asistente bajó de su tope y sí se ofrece.

Con «Sábados por el asistente» en «Solo zona rural» (§3.3), un cupo de sábado se le ofrece solo a quien el hospital tiene con zona rural: los demás de la cola siguen esperando en su puesto, para otro día. Sin la lista de pacientes rurales, un cupo de sábado no se le ofrece a nadie.

Quién recibe el cupo (`apps/api/src/waitlist/waitlist.service.ts`, 2026-10-26):

- **EPS:** un cupo para cualquier EPS (`ScheduleSlot.allowedEpsId` vacío, como todos los del hospital) se le ofrece al primero de la cola, tenga la EPS que tenga. Uno de una EPS, a los de esa EPS y a los particulares. Antes, un cupo para cualquier EPS solo cruzaba con quien entró sin EPS, y el asistente siempre anota la EPS: en el hospital la lista nunca le avisó a nadie. Al reofrecer el cupo tras un NO o un vencimiento se usa la EPS del cupo (guardada en la oferta, `metadata.epsDelCupo`), no la del paciente que lo rechazó.
- **Por dónde se le escribe:** WhatsApp solo entrega texto libre hasta 24 horas después del último mensaje del paciente. Se recorre la cola en orden: a quien escribió en ese tiempo, o usa Telegram, la oferta va con texto; a quien no, con la plantilla «Oferta de cupo» (`WAITLIST_SLOT_OFFER`, tres variables: primer nombre, servicio, y fecha y hora sin el punto final de «a. m.»; la decide `WaitlistService` y la envía `ChatbotService.notifyWaitlistCandidate`), si la clínica la tiene registrada y activa y es de 7:00 a 19:00 en la zona de la clínica (`HORARIO_OFERTA_CON_PLANTILLA`: de noche no alcanzaría a responder en los 30 minutos y el cupo saltaría al siguiente, también de noche). A quien no se le puede escribir de ninguna forma no se le escribe ni pierde su lugar. Si el mensaje no sale (Meta lo rechaza), vuelve a esperar con su turno y el cupo pasa al siguiente, y la conversación vuelve al paso en que estaba. Si a nadie se le puede escribir, el cupo queda en la agenda para quien lo pida. El aviso de «el tiempo para confirmar expiró» solo sale si le llega como texto.
- **Posición:** la que se le dice al paciente cuenta a todos los del mismo servicio que entraron antes, sin mirar la EPS.
- **Solo cupos que el asistente puede agendar** (2026-10-30): `notifyWaitlist` no ofrece el cupo de un médico con WhatsApp apagado (`DoctorProfile.whatsappBookingEnabled`, la misma regla que rechaza la reserva con `DOCTOR_NOT_BOOKABLE`); la cola queda intacta. En las dos semanas anteriores, 8 de 14 ofertas fueron cupos del médico comodín del hospital, con WhatsApp apagado, y ninguna terminó en cita.
- **Si el SÍ no se convierte en cita** (2026-10-30): otro tomó el cupo, el médico no agenda por el asistente o el hospital no registró la cita (H10 rechazada). El paciente vuelve a la lista con su mismo puesto (`WaitlistService.volverAEsperar`: la entrada CONFIRMED de ese cupo pasa a WAITING sin tocar `createdAt`) y se le dice así (`cupoDeListaNoDisponible`). Antes quedaba CONFIRMED, el texto le pedía «otro de la lista» que no existía y, al anotarse otra vez, pasaba del primer puesto al noveno. Si su entrada no aparece, se le dice que el cupo ya no está y con quién comunicarse, sin prometerle la lista.
- **La lista recibe primero los cupos libres** (2026-10-31): antes solo recibía los que alguien cancelaba. Cuando el hospital abría agenda nueva o un día entraba al plazo, nadie de la lista se enteraba: el 31 de octubre había 20 personas esperando (18 anotadas el viernes con «escríbanos desde el sábado») y esa mañana 10 personas nuevas tomaron por el chat los cupos del martes. Ahora `CuposLibresListaService` (`apps/api/src/waitlist/cupos-libres-lista.service.ts`), cada 2 minutos y solo de 7:00 a 19:00 en la zona de la clínica, toma los cupos libres que el chat ofrecería a cada EPS de la lista (`getAvailableSlots` con todos: médico que agenda por el asistente, anticipación mínima, días sin citas, plazo) y los ofrece en orden de fecha con `notifyWaitlist`, uno por persona, hasta que no quede nadie esperando (o tras 3 que no se pudieron ofrecer seguidos). Con «Agendar citas» apagado o el servicio inactivo, nada.
- **El cupo ofrecido queda apartado** (2026-10-31) para esa persona mientras responde: la misma clave del chat (`cupo_apartado:<clínica>:<cupo>`, `cupoApartadoKey` en `chatbot.constants.ts`) por su plazo para contestar y 2 minutos de margen, así el menú del chat no se lo muestra a otro paciente. Se suelta al SÍ (la reserva revisa que siga libre), al NO, al vencer y si el mensaje no sale. Un cupo ya ofrecido sin respuesta, apartado por un paciente del chat o que no se pudo tomar desde la lista en las últimas 6 horas (`lista_cupo_fallido:<clínica>:<cupo>`) no se ofrece otra vez.
- **Saluda en vez de contestar** (2026-11-02): «Buenas tardes», «hola» o «hola buenas tardes» con una oferta por responder (`esSoloSaludo` en `AWAITING_WAITLIST_CONFIRM`, antes de tomarlo como reinicio) le repiten la oferta —servicio, fecha, médico y hasta qué hora está apartada (`waitlistOfertaPendiente`, `WaitlistService.ofertaPendiente`, paso `WAITLIST_OFERTA_RECORDADA`)— y sigue esperando su SÍ o su NO. Sin oferta vigente, el saludo sigue su camino de siempre. Antes abría el menú de agendar y el SÍ que venía después ya no tomaba el cupo.
- **Solo cupos libres** (2026-11-02): `notifyWaitlist` no ofrece un cupo con `isAvailable` en falso. Al vencer una oferta o tras un NO, el cupo pasaba al siguiente aunque ya lo hubiera tomado otro o el hospital lo hubiera cerrado: el 31 de octubre uno se ofreció cuatro veces seguidas y una persona dijo SÍ dos veces y las dos recibió «ese cupo ya no está».
- **Plazo para contestar según el cupo** (2026-11-03, `minutosParaContestar`, `PLAZO_PARA_CONTESTAR`): 30 minutos si el cupo empieza en menos de 12 horas (hay que moverlo rápido), 2 horas si es en 12 horas o más. **Con el mostrador del hospital trabajando, siempre 30 minutos** (2026-11-10, `HORARIO_DEL_MOSTRADOR`: de lunes a sábado, de 7:00 a 17:00, hora de la clínica, sin domingos ni festivos; el horario laboral de los avisos de la Bandeja, con `puedeAvisarAhora`): el cupo apartado no aparece en el menú del chat, pero el mostrador no ve el apartado y lo agenda. El 10 de noviembre el hospital abrió la agenda del miércoles de MD09 a las 7:52, la lista recibió 21 cupos apartados por 2 horas y el mostrador agendó 16 entre las 7:55 y las 8:59 (la mitad en menos de 30 minutos); la lista tomó 5 y el chat no vio ninguno. Las 2 horas quedan para las ofertas de la noche, el domingo y los festivos. El texto de la oferta dice hasta qué hora (`waitlistCupoDisponible`); la plantilla de Meta sigue diciendo «30 minutos» y con un cupo lejano solo tiene más tiempo del prometido. El paso de la oferta en el chat dura lo mismo, con margen. Del 28 de octubre al 2 de noviembre, 21 de 33 ofertas eran para cupos a 10-76 horas y 7 personas leyeron la oferta después de los 30 minutos.
- **No contestó: conserva su puesto la primera vez** (2026-11-03, `OFERTAS_SIN_RESPUESTA_PARA_SALIR` = 2): al vencer la oferta vuelve a WAITING con su `createdAt`, el cupo pasa al siguiente y no se le vuelve a ofrecer a ella (`rechazados`); se guardan la oferta vencida (`metadata.ultimaOferta`) y la cuenta (`metadata.sinRespuesta`). A la segunda seguida sin contestar sale de la lista (EXPIRED). Cualquier respuesta (SÍ, NO, o un SÍ que no se pudo tomar) vuelve la cuenta a 0. Si se le puede escribir texto, se le dice: que sigue en su puesto, o que salió y cómo volver. Antes salía a la primera y quien contestaba tarde se volvía a anotar al final.
- **SÍ sin cupo: otro enseguida** (2026-11-03, `WaitlistService.ofrecerOtroCupo`): si el cupo ya no se pudo tomar (lo tomó la ventanilla del hospital, que no ve el apartado de AgenIA, o el hospital rechazó la cita), además de volver a su puesto se le ofrece ya el primer otro cupo libre que el chat le daría, con «ese cupo dejó de estar disponible… Pero tengo otro para usted:» antes de la oferta (`cupoDeListaNoDisponibleConOtro`); el paso de la oferta sigue esperando su respuesta. Si no hay otro, se le dice que sigue en la lista. El 3 de noviembre, 17 «Sí» de una mañana terminaron en «ese cupo ya no está».
- **Cupos que libera el hospital esperan 10 minutos** (2026-11-03, `cupoLiberadoPorElHospital`, `ESPERA_CUPO_LIBERADO_POR_HOSPITAL_MS`): cuando una anulación del hospital deja libre un cupo, queda apartado (`cupo_apartado:<clínica>:<cupo>` con dueño `HOSPITAL:…`, así el chat tampoco lo muestra) y a los 10 minutos, si sigue libre, va a la lista. Ese 3 de noviembre el hospital anuló las citas del miércoles de un médico y le quitó el turno; los cupos se ofrecieron antes de que la agenda los cerrara (seis «Sí» sin cupo y cuatro citas rechazadas por el hospital). También cubre cuando el hospital anula y vuelve a crear la misma cita. Si la API se reinicia en la espera, el apartado vence solo y el barrido lo ofrece de día.
- **Cupos recién aparecidos esperan 10 minutos** (2026-11-04, `ESPERA_CUPO_NUEVO_MS` en `cupos-libres-lista.service.ts`): el barrido solo ofrece cupos con `createdAt` de hace 10 minutos o más (dos lecturas de la agenda del hospital). Ese 4 de noviembre el hospital abrió la tarde del viernes de un médico a las 13:39 y la quitó a las 13:44; a las 13:40 el barrido ya había ofrecido 12 de esos cupos y 10 desaparecieron antes de que contestaran (una cita rechazada por el hospital y varios «Sí» sin cupo). El menú del chat sí los muestra enseguida. Desde el 2026-11-05 vale también para el cupo que se ofrece en lugar de uno que ya no estaba o tras una respuesta tardía (`ofrecerOtroCupoLibre`; la constante vive en `waitlist.service.ts`): ese día a una persona se le ofreció uno con 5 minutos de creado.
- **SÍ con otro día u otra hora no es SÍ a ese cupo** (2026-11-05, `pideOtroMomentoQueElCupo` en `apps/api/src/chatbot/oferta-otro-momento.ts`, con `interpretarOtroHorario`, `matchesHora` y `franjaDelCupo` de `@agenia/shared`): si la respuesta a una oferta vigente nombra un día, una hora o una jornada que no es la del cupo, o pide «otro día» u «otro horario», el asistente no agenda: contesta `waitlistOfertaOtroMomento` (el cupo apartado, con el médico y hasta qué hora) y sigue esperando su SÍ o su NO (paso `WAITLIST_OFERTA_OTRO_MOMENTO`). Un SÍ tardío que nombra un día o una hora no se toma como respuesta tardía (sigue el camino de siempre). Ese 5 de noviembre, a una oferta del lunes a la 1:00 p. m., «Me sirve para mañana viernes» se tomó como SÍ por «me sirve» y se le agendó el lunes; ella lo canceló. Desde el 2026-12-09, también sin SÍ ni NO (`tambienSiCoincide` en `repreguntarSiPideOtroMomento`, con `nombraUnMomento` del mismo archivo): si nombra otro momento, la misma respuesta; si nombra el del cupo («Las citas las necesito en la tarde» a un cupo de la 1:30 p. m.), `waitlistOfertaEseMomento` le confirma cuál es (paso `WAITLIST_OFERTA_MISMO_MOMENTO`). En 30 días, 15 respuestas así a una oferta («Para la tarde por favor», «Me puede poner la cita para el medio día», «En horas de la tarde hay turnos?») recibieron «Para este paso necesito un SÍ o un NO». Y a «¿le anoto en la lista?» (`AWAITING_WAITLIST_OPTIN`), un día o una hora («Y para mañana», «a la 1 o 2 de la tarde») recibe `waitlistOptinPreferencia` —no hay otros cupos; anotado, se le avisa del primero y decide— sin gastar intentos (paso `WAITLIST_OPTIN_PREFERENCIA`).
- **«Perfecto» es SÍ en la oferta** (2026-11-03, `decisionDeLaOferta`): además de lo de cualquier paso SÍ/NO, «Perfecto», «De acuerdo», «Me sirve», «Lo tomo», «Excelente» o «Di» (la tecla de al lado) cuentan como SÍ cuando hay una oferta vigente. Para una respuesta tardía, solo un SÍ o un NO claros (un «Excelente» por otra cosa no agenda el cupo de ayer), y nunca si ya consiguió cita por otro camino.
- **Respuesta tardía** (2026-11-03, `WaitlistService.respuestaTardia`, `atenderRespuestaTardia` y `atenderListaDeEsperaEnReposo` en el chat): un SÍ o un NO hasta `HORAS_RESPUESTA_TARDIA` (24) horas después de vencer su oferta, en el paso de la oferta o con la conversación en reposo. SÍ y el cupo sigue libre (las mismas reglas de una oferta: nadie lo tiene ofrecido ni apartado) → se le reserva como un SÍ a tiempo; si no, se le ofrece el primer otro cupo libre que el chat le daría (sin los que rechazó ni los días que no le sirven); si no hay, sigue en la lista en su puesto y se le dice (`waitlistRespuestaTardia`). NO → sigue en la lista sin ese cupo ni ese día. Contestar la devuelve a la lista si había salido. Con la oferta todavía vigente y la conversación en reposo, su SÍ o NO va al paso de la oferta y un saludo se la repite. Antes, del 28 de octubre al 2 de noviembre, cuatro personas contestaron «Sí» entre 76 minutos y 5 horas después y recibieron el menú de agendar, «agenda completa» y se volvieron a anotar al final.
- **Vence la oferta de quien ya tiene cita** (2026-11-02): si no contestó porque consiguió cita por otro camino (por ejemplo, tomó el cupo desde el menú del chat), sale de la lista como `YA_TIENE_CITA`, sin el aviso de «el tiempo para confirmar el cupo expiró».
- **El NO** (2026-10-31): sigue en la lista en su mismo puesto (WAITING, `createdAt` intacto), como le dice el mensaje («usted sigue en la lista»); antes salía de ella (CANCELLED). Ese cupo y los demás de ese día (`metadata.rechazados` y `metadata.diasRechazados`, en la fecha de la clínica) no se le vuelven a ofrecer; uno de otro día sí. Lo rechazado se conserva entre ofertas. Al tercer día rechazado se le pregunta si todavía necesita la cita (abajo).
- **Salir de la lista** (2026-11-26, [PLAN_PERMANENCIA_LISTA_ESPERA.md](../PLAN_PERMANENCIA_LISTA_ESPERA.md) L1-L4; `pideSalirDeLaLista` en `apps/api/src/chatbot/salir-de-la-lista.ts`, `atenderSalidaDeLaLista` en el chat y `WaitlistService.salirDeLaLista`): frases fijas, sin IA, en cualquier paso, por texto (antes de la baja de comunicados) y por voz (con la transcripción). Las que nombran la lista o las ofertas («salir de la lista», «sáquenme de la lista», «ya no quiero estar en lista de espera», «no quiero recibir más ofertas/mensajes») valen siempre que el número tenga una entrada WAITING o NOTIFIED. Las que dicen que ya no la necesita («ya no lo necesito», «ya me dieron la cita», «ya asistí», «tuve traslado») valen con una oferta vigente o vencida en 24 h, o con la pregunta pendiente; sin eso, solo si no tiene una cita próxima (si la tiene, sigue el camino de cancelar). «Salir» a secas sigue cerrando la conversación; un «no me saquen de la lista» no saca a nadie. La entrada queda CANCELLED con `metadata.motivo = 'PIDIO_SALIR'`, `textoDeSalida` y `salioEn`; si tenía un cupo ofrecido se suelta y pasa al siguiente. Con una oferta o la pregunta por contestar sale esa entrada; si en el número esperan varias personas, se pregunta a quién por letra, con «Todas» de última (`AWAITING_WAITLIST_SALIDA`). Respuesta `salidaDeLaLista`; Caja Negra: `WAITLIST_SALIDA`. La oferta por texto, la respuesta al NO, la anotación, la respuesta tardía y el aviso de vencimiento terminan con «Si ya no necesita la cita, escriba Salir de la lista» (`COMO_SALIR_DE_LA_LISTA`); la plantilla de Meta no cambió. El 26-nov el médico director del hospital escribió «Quiero salir de la lista de espera» y recibió el menú de servicios, y otro paciente, «Ya no lo necesito» y «Salir de la lista…», y recibió «usted permanece en la lista»: los dos siguieron recibiendo ofertas (se sacaron a mano esa noche).
- **«¿Todavía necesita la cita?»** (2026-11-26, L5-L6; `preguntaAlRechazar`, `responderSiSigue`, `vencerPreguntasSinRespuesta`): tras un NO, a tiempo o tardío, si ya van `DIAS_RECHAZADOS_PARA_PREGUNTAR` (3) días rechazados, o si tuvo una cita de otro servicio creada después de anotarse por la que no se le ha preguntado (`citasPreguntadas`), en vez de «usted sigue en la lista» se le pregunta si todavía la necesita, nombrando esa cita si la hay (`waitlistPreguntaSigue`, paso `AWAITING_WAITLIST_SIGUE`, que no se cierra por inactividad). La entrada queda WAITING con `metadata.preguntaSigueDesde` y `notifyWaitlist` no le ofrece cupos mientras tanto. SÍ: sigue en su puesto y `preguntarConDias` sube a los días rechazados + 3. NO: sale como si lo hubiera pedido. Un SÍ o un NO que llega con la conversación ya cerrada también la contesta (en reposo). Sin respuesta en `HORAS_PARA_DECIR_SI_SIGUE` (24) sale con `motivo = 'NO_CONFIRMO'`, sin aviso (barrido cada 10 minutos). Del 23-oct al 26-nov, de 111 ofertas a quien ya llevaba tres NO solo 4 terminaron en cita (3,6 %), contra 37,6 % sin ningún NO; ese día la mitad de la cola (9 de 18) llevaba tres o más, y 15 personas atendidas en otro servicio (sobre todo lectura de exámenes) habían recibido 46 ofertas después. No hay pausa tras cada NO: una oferta pocas horas después de un NO todavía se toma el 21,5 % de las veces. Tampoco hay tope por tiempo: la entrada más vieja tenía 9 días.
- **Quitar desde el panel** (2026-11-26, L7; `quitarDeLaListaDeEsperaAction` en `apps/web/app/dashboard/auditoria/actions.ts`, `apps/web/lib/lista-espera/`): en la ventana «En lista de espera» de la Caja Negra, ORG_ADMIN y BOOKING_AGENT pueden quitar una entrada WAITING (una con oferta por contestar no: tiene su cupo apartado). Queda CANCELLED con `motivo = 'QUITADO_POR_PERSONAL'`, `quitadoPor`, `salioEn` y la nota, y en la Actividad de usuarios (`WAITLIST_ENTRY_REMOVED`). La ventana muestra por persona las ofertas recibidas y el último rechazo (de `InteractionLog`), los días rechazados y si tiene la pregunta pendiente.
- **Quien ya tiene cita sale de la lista** (2026-10-31): si tiene una cita no cancelada de ese servicio creada después de anotarse (por el chat, el panel o el hospital), su entrada pasa a CANCELLED con `metadata.motivo = 'YA_TIENE_CITA'` y la cita, y el cupo pasa al siguiente (`cerrarSiYaTieneCita`; el barrido lo revisa además en toda la lista con `cerrarLosQueYaTienenCita`). El 31 de octubre, 5 de los 20 que esperaban ya tenían cita.
- **El texto de la oferta** dice «Hay un cupo disponible» o «Se abrió un espacio» (sirve para un cupo liberado y para uno de agenda nueva) y pide NO «si ese horario no le sirve».
- **Desde el menú de cupos** (2026-10-30): si rechaza lo que vio o pide otro día y no queda otro horario por el chat, el asistente le ofrece la lista con el mismo paso que cuando no hay cupos desde el principio (`AWAITING_WAITLIST_OPTIN`, `sinOtrosCuposListaEspera`; con el plazo para agendar, hasta cuándo y desde cuándo escribir). Ver §3.3, «Una hora con un no».
- **Pedir la lista desde el menú de cupos** (2026-11-17): si pide «otra» u «otro horario» y no hay más, `sinOtrosCupos` dice que los que vio siguen disponibles (sus letras siguen valiendo) y que, si ninguno le sirve, escriba «Lista de espera». «Lista de espera», «anóteme en la lista» o «apúnteme en la lista» en ese menú (`pideListaDeEspera`, `apps/api/src/chatbot/pide-lista-de-espera.ts`; no con un «no» delante) le ofrecen la lista con el mismo paso SÍ/NO, con el texto `listaDeEsperaPedida`, que no dice que no haya otro horario (Caja Negra: `WAITLIST_OPTIN_OFFERED` con `desde: LISTA_PEDIDA_EN_HORARIOS`). Antes «lista de espera» recibía «No logré ubicar esa opción entre las que le envié» (`SLOT_NOT_UNDERSTOOD`); `OTRO_HORARIO_SIN_CUPOS` se dio 15 veces con 14 personas del 15 de octubre al 17 de noviembre.
- **El hospital no tiene al paciente** (2026-11-25, `pedirDatosParaElHospital` y `retomarCupoConDatosDelPaciente` en el chat; `WaitlistService.esperarDatosDelPaciente` y `devolverSinDatosALaLista`): quien se anota en la lista da solo su documento y su nombre. Si al «SÍ» el hospital no lo tiene en `PACIENTES`, el agente responde «… no existe en el HIS y faltan datos para darlo de alta (nacimiento y/o sexo)», que para el alta de una cita del chat es rechazo definitivo al primer intento (§5.2, marca `faltanDatos`). El chat, en el mismo turno o desde el barrido de confirmaciones pendientes: aparta el cupo para esa persona (`cupo_apartado`, 10 minutos que se renuevan con cada respuesta) y lo reabre en AgenIA si ninguna cita viva lo ocupa; le pregunta lo que le falta a su ficha (`datosParaElHospitalNacimiento` o `datosParaElHospitalSexo`, con los pasos del alta: le devuelve la fecha entendida y, tras tres intentos, la pide por partes); completa la ficha sin pisar nada y le agenda ese mismo cupo, que sale al hospital con los datos (paso `DATOS_PARA_EL_HOSPITAL` en la Caja Negra). Mientras contesta, su entrada sigue `CONFIRMED` con `metadata.datosPendientesDesde`; si a los 70 minutos (`ESPERA_DATOS_DEL_PACIENTE_MS`) no hay cita de ese cupo, vuelve a WAITING con su `createdAt` y sin ese cupo (barrido cada 5 minutos). No se le piden datos si a la ficha no le falta ninguno (con un nombre de relleno la API tampoco manda con qué crearlo, §5.2), si el cupo ya es de otro o si la cita no es del chat: sigue como un SÍ sin cupo. Elegir un horario en el menú, empezar otro alta o cerrar la sesión descartan la espera (`temp_waitlist_datos`). Del 21 al 25 de noviembre, 66 citas de la lista eran de fichas sin nacimiento o sin sexo: 65 entraron porque el hospital ya tenía a esas personas. Las otras dos (el 24-nov) se reintentaron 14 minutos, se rindieron y a la persona se le dijo que no quedó registrada.
- **Con el documento en el primer mensaje** (2026-11-25): si escribió su documento antes de que se le buscara y, sin cupos, dice SÍ a la lista, el asistente usa el nombre de su ficha o el que ya dio; si no tiene uno de verdad (vacío o de relleno, `esNombreDeRelleno`), le pide el nombre completo (`nombreParaLista`, paso `WAITLIST_OPTIN_ASK_NAME` con `documentoPrevio`) y su respuesta pasa por el paso del documento de la lista, que además revisa el padrón. Antes lo anotaba como «Paciente» («Perfecto, Paciente»): dos fichas nacieron así el 23 y el 24 de noviembre (el hospital ya las tenía y sus citas entraron con el nombre del hospital).
- **Médico preferido** (2026-11-25): `resolvePreferredDoctorId`, que ata la entrada de la lista a un médico que la persona nombró, no mira agendas funcionales. Una agenda no se pide por su nombre: si a una agenda se le pusiera «Médico general» (se pensó para MDD1 y MDD2), «medicina general» la habría elegido y la persona habría esperado solo sus cupos.
- **Le falta el régimen al aceptar** (2026-11-25): `reservarCupoDeLista` devuelve que la conversación sigue en la pregunta del régimen. Antes quien la llamaba limpiaba la sesión y la respuesta ya no reservaba el cupo (un caso el 20 de noviembre).
- **Una oferta a la vez por número** (2026-12-09, `ofrecerCupo`): si el número ya tiene otra oferta por contestar (dos personas de la familia en la lista, u otro servicio), no recibe esta: sigue WAITING en su puesto y el cupo pasa al siguiente. Con dos ofertas a la vez (18 números en 30 días) el SÍ o el NO caía en cualquiera de las dos (`confirmFromWaitlist` buscaba sin orden; ahora la más antigua, `orderBy notifiedAt`, la misma que repite `ofertaPendiente`), y el 9 de diciembre una mamá que contestó «yo espero en la lista» quedó con la cita de las 6:30. Si tras contestar una queda otra pendiente en el número, el asistente la repite (`repetirOtraOfertaPendiente`).
- **«Yo espero en la lista» es NO** (2026-12-09, `pideSeguirEsperando` en `apps/api/src/chatbot/sigue-esperando.ts`, en `decisionDeLaOferta` y en la respuesta tardía): «sigo esperando», «me quedo en la lista», «prefiero esperar otro» o «espero que salga otra» son NO aunque lleven «bueno», «listo» u «ok» («Bueno muchas gracias yo espero en la lista» se tomaba como SÍ por «bueno»). «Espero que sí» o «espero llegar a tiempo» no cuentan.
- **El documento como respuesta a «¿le anoto?»** (2026-12-09, `documentoComoSiALaLista`): contestar con el documento es un SÍ que ya lo trae; sigue en el paso del documento de la lista, con su revisión del padrón (antes: «responda SÍ o NO», 5 personas en una semana). «Sisi» también es SÍ en todos los pasos SÍ/NO (`interpretYesNo`), y una «S» o una «N» solas son SÍ y NO (en 30 días, tres personas las escribieron a «¿le anoto?» y recibieron «Para este paso necesito un SÍ o un NO»), salvo en el paso de EPS (`letraSola: false`): allí «S» puede ser Salud Total o Sura, y la oferta de cita particular es pago directo. En «¿de cuál cita deja el aviso?», una letra que no es opción contesta el SÍ o el NO: con una sola cita, «S» deja el aviso y «N» no; con varias, «N» es ninguna. La autorización de datos tiene su propio intérprete (`respuestaAutorizacion`) y no cambia. «Su», «Qi» o «Ni» siguen sin entenderse. «Cancelar la solicitud» o «cancelar mi solicitud» es salir de la lista (`pideSalirDeLaLista`).

### 3.6 Límite de citas por paciente

Por defecto 1 cita por día y 3 por mes, contadas por la **fecha de la cita** (mes calendario, zona de la clínica) sobre las citas vigentes de la cédula **del mismo servicio que el cupo que pide** (`servicioId` en `LimiteCitasService.evaluar`: el servicio del cupo elegido en `rejectIfOverAppointmentLimit` y el del cupo en `bookAppointment`), sin importar quién las agendó. Desde el 2026-12-16: antes contaban todos los servicios y una paciente con tres citas de odontología del hospital en diciembre no pudo pedir medicina general (de 25 rechazos por el límite, 17 venían de citas de otros servicios). Si no se puede leer el servicio del cupo, cuentan todas, como antes. Aplica a agendar, a la lista de espera y al cambio de fecha. Pasado el límite, el asistente se disculpa, da el teléfono de soporte de la clínica y envía un enlace (válido 7 días) para pedir una revisión, que llega a Solicitudes de más citas. Aprobar concede citas adicionales solo para ese día o ese mes. El personal desde el panel y el hospital no tienen límite. Regla en `packages/shared/src/limite-citas.ts`. Al agendar, el aviso nombra a quién pertenece la cédula (nombre y últimos cuatro números) y cómo agendar para otra persona; y un «Cancelar» a secas en los 10 minutos siguientes (`aviso_limite:<clínica>:<remitente>`, `AVISO_LIMITE_TTL`; `esCancelarASecas`) deja la solicitud (`CANCELAR_TRAS_LIMITE`) en vez de ofrecer anular la cita que ya tiene: el 28 de octubre una madre que agendaba para sus hijos escribió «Cancelar» tras el aviso, confirmó «Sí» y se anularon las citas de dos niños. «Cancelar mi cita» sí abre la cancelación.

### 3.7 Respuestas sin IA

Antes de llamar a la IA, el asistente reconoce con reglas fijas (`apps/api/src/chatbot/respuesta-recordatorio.ts` y `chatbot-patterns.txt`) lo que la gente contesta a un recordatorio:

| Respuesta | Ejemplo | Qué hace el asistente |
|---|---|---|
| Confirma | «Sí voy», «👍», «Dios le bendiga», «con la ayuda de Dios… estoy atenta», «grasias», «la cita ya la tengo para mañana», «ya me la dieron» | Agradece (solo cuenta si acaba de recibir un recordatorio, salvo que pida confirmar su cita: «Para confirmar la cita de mañana», «quiero confirmar mi cita» —no «quiero una cita, ¿cómo confirmo?»—, que sin recordatorio le confirma su próxima cita, o las próximas si son varias, también desde el menú de servicios que abrió un saludo, `pideConfirmarSuCita`, paso `CITA_CONFIRMADA_SIN_RECORDATORIO`; antes recibía el menú de agendar y «agenda completa», 2026-11-02; una pregunta, aunque diga «sí» —«me indicas si sí es para las ecografías»—, no confirma). Un mensaje largo cuenta si lo dice sin dudas («si Dios quiere», «con la ayuda de Dios», «estoy atenta», «gracias por avisarme»). «Ya la tengo» no cuenta si pide otra cita o dice «no». Una cita cuya hora ya pasó no se confirma (2026-11-13: la de las 8:40 sigue entre las recordadas una hora más para «¿hay turno?» o «ya llegué», y a las 9:09 el «Muchas gracias» de quien la había perdido recibió «¡Gracias por confirmar! Le esperamos… a las 08:40»): sigue el camino de siempre. |
| Saludo tras el recordatorio | «Hola buenos días», «buenas tardes señorita» | Con un recordatorio a ese número en las últimas 48 h: dice de qué cita le escribe y de quién, qué puede hacer por aquí y que avise si el número no es de esa persona. Con «Agendar» encendido, entre las opciones está agendar otra cita escribiendo *agendar*, y solo la primera vez en 6 horas: si vuelve a saludar, recibe el menú de siempre. Sin recordatorio, o si la hora de la cita ya pasó (2026-11-13: a las 8:51 el «Buenos días» de quien tenía cita a las 8:40 recibió «Le escribimos para recordarle la cita… 08:40»), el saludo de siempre. |
| Quién escribe | «¿De dónde me hablan?» | Explica quién es y de qué cita se trata. |
| Pregunta por la cita | «¿A qué hora es?», «¿dónde queda?» | Le da los datos de su cita. |
| Pregunta su turno / ya llegó | «¿Qué número me toca?», «ya llegué» | Le indica pedir el turno en la recepción; si su cita es otro día, se lo dice. |
| Le dieron otra hora | «En ventanilla me dijeron que a las 5:50», «me dieron la cita para el jueves» | Le dice la hora con la que su cita está registrada en el hospital y que tenga en cuenta lo que le indicaron o lo confirme con la clínica. |
| Número equivocado | «Está equivocado de número», «está confundido de número», «hola, yo no soy Darío», «Yo no soy Deysi, está equivocada», «Este mensaje no era para mí» | Se disculpa, deja el caso en la Bandeja («El teléfono de un paciente es de otra persona») y no vuelve a recordarle hasta que se resuelva. Las frases sin «número» ni «persona» («está equivocada», «no era para mí», «no soy Darío») solo cuentan tras un recordatorio a ese número, y no si dice que es de la familia («es para mi mamá») o habla de su propia cita. El nombre que niega se compara por cómo suena: «Deysi» es DEICY y «Jhoana» es Johana. |
| Número ya marcado | Cualquier respuesta desde un número con el caso de teléfono equivocado abierto («Ok», «cancelar cita», un saludo) | Le dice que ya quedó registrado que el número no es del paciente y con quién hablar si tiene una cita propia. No confirma, no muestra, no cancela ni cambia las citas de ese paciente desde WhatsApp hasta que el personal cierre el caso. Si el número lo comparte la familia, las fichas sin caso se atienden como siempre. |
| No asistirá / cambiar | «No puedo asistir», «¿la puedo mover?», «Cancelada» o «Canselada» como toda la respuesta | Abre cancelar o cambiar (o deja aviso si no se puede). «¿Está cancelada?» o «ya fue cancelada» no cuentan. |
| Contestadora de un negocio | «Gracias por comunicarte con… te responderemos…» | No responde y deja el caso del teléfono en la Bandeja. |
| Agradecimiento | «Muchas gracias, buen día 🙏» | Se despide. |

Ante la duda no clasifica y el mensaje sigue el camino normal (con IA).

**Celular compartido** (2026-10-26): si desde un número que recibió el recordatorio de una persona se agenda por el asistente, después, una cita para otra (una familia con un solo celular), lo que se escribe a continuación es sobre la cita que se acaba de agendar. «Muchas gracias» es una despedida, no la confirmación del recordatorio de la otra persona; «¿dónde queda el consultorio?» responde con las dos citas, cada una con el nombre de su paciente; «no puedo ir» deja elegir cuál cancelar; y la pregunta por el turno, «ya llegué» y «me dieron otra hora» hablan de la recién agendada. Cuenta la cita agendada por WhatsApp o Telegram después del último recordatorio a ese número y en las últimas 24 horas (`citasAgendadasTrasElRecordatorio` en `chatbot.service.ts`). Antes, en un caso real del 24-oct, el asistente le dio a Jhon la hora de la cita de Marilyn y contó su «gracias» como que ella confirmaba.

Esto se revisa con la conversación en reposo y también dentro del agendamiento, por si un saludo ya abrió el menú: en el menú de servicios, quien recibió un recordatorio en las últimas 48 h y contesta algo de esta tabla (confirma, quién escribe, pregunta por su cita o su turno, ya llegó, le dieron otra hora, número equivocado) recibe esa respuesta y el menú se cierra. En los pasos de EPS y de horario solo se atiende el número equivocado; lo demás se toma como respuesta al paso. «No puedo ir» y «cambiarla» siguen su camino en el menú (se le pregunta si deja el agendamiento).

### 3.8 Barandas

- **Emergencias médicas**: cuatro capas (diccionario antes de la IA, marca de la IA, diccionario sobre la transcripción del audio y regla del prompt de preguntas) derivan al paciente a urgencias o al 123, cierran la conversación, avisan al personal y lo dejan en la Caja Negra. Detalle: `docs/GUARDRAIL_EMERGENCIAS.md`. **Aviso al personal** (desde el 2026-11-22, `AlertaEmergenciaService`): a la lista de Configuración › Datos de la clínica (`EmergencyAlertRecipient`, hasta `MAX_DESTINATARIOS_EMERGENCIA` = 5 activas, solo celulares de Colombia), a cualquier hora, con la plantilla `EMERGENCY_ALERT` (tres variables: cuándo, el teléfono del paciente y lo que escribió, hasta 300 caracteres; `parametrosAlertaEmergencia` en `packages/shared/src/alertas-emergencia.ts`, que también tiene el cuerpo sugerido para Meta). Sin la plantilla registrada sale como texto libre (solo llega a quien escribió en 24 h); sin nadie en la lista, al teléfono de soporte solo si es un celular. `InteractionLog.metadata` guarda `staffAlerted` (Meta aceptó el envío a alguien), `alertChannel` (`PLANTILLA`, `TEXTO` o `NINGUNO`), `alertRecipients`, `alertAccepted`, `alertWamids` (para leer la entrega en `WhatsappMessageLog`) y `alertFailure`. Si no salió a nadie, alerta técnica `ALERTA_EMERGENCIA_NO_SALE` (evento, sin datos del paciente). Cada persona guarda su último envío (`lastSentAt`/`lastWamid`) o rechazo (`lastError`), y «Enviar prueba» (`POST /emergency-alerts/recipients/:id/test`, solo administrador, red interna) usa la misma plantilla con un texto de PRUEBA, una vez cada 5 minutos por persona. **Qué no es emergencia** para la IA (regla 4 del prompt de agendamiento, 2026-11-22): quien ya está siendo atendido («voy en la ambulancia», «estoy en urgencias», «ya me vio el médico») y pide cancelar o cambiar, salvo que describa un síntoma agudo que tiene ahora sin atención; ni una enfermedad conocida por la que pide cita, autorización o visita domiciliaria sin síntoma agudo nuevo. De las 11 derivaciones de Anserma del 22-oct al 21-nov, solo una era una emergencia en curso; cuatro le cortaron la cancelación a pacientes que ya estaban en Urgencias o en ambulancia.
- **Insultos, temas ajenos y reintentos**: tras 3 intentos fallidos en un paso (`maxRetriesPerStep`) o ante insultos, el asistente remite al teléfono de soporte de la clínica (`Organization.supportPhone`).
- **La última oportunidad** (2026-11-17, `sumarIntentoFallido` y `cerrarPorExcesoDeIntentos` en `chatbot.service.ts`): el contador de intentos fallidos (`error_count`: cuenta en toda la conversación y se borra al cerrarla y, en algunos pasos, al acertar) llega a `maxRetriesPerStep` (3) y el mensaje que sigue se atiende: si es válido («A», «Sí», «Salir») la conversación sigue; si tampoco se entiende, el punto que iba a contestar «no logré entender» corta el turno (`IntentosAgotados`, con el turno de cada mensaje en un `AsyncLocalStorage`) y `processIncomingMessage` cierra en ese momento, con el mismo aviso, la Caja Negra (`MAX_RETRIES`, ahora con `ultimaOportunidad: true`) y la encuesta «Error técnico» (`SYSTEM_ERROR`). Antes se cerraba al llegar el cuarto mensaje, fuera lo que fuera: de 11 cierres del 15 de octubre al 17 de noviembre, 5 fueron con una opción válida («A» tres veces, «D», «Sí») y 2 con «Salir». El contador se guarda antes de cortar: si algo atrapara el corte, el mensaje siguiente cierra al llegar, como antes (también con el contador por encima del tope o fuera de un turno).
- **Queja no es insulto** (2026-11-13): el chat se cierra por insultos (`guardrailInsulto`, encuesta `BLOCKED_INSULT`) solo si el mensaje, o la transcripción de la nota de voz, tiene una palabra de la lista `[insults]` de `chatbot-patterns.txt`. Si solo la IA lo marca (`intent: insulto_abuso`), es una queja: `quejaDelPaciente` lamenta lo ocurrido y da el contacto del hospital (`contactoDe`), la conversación sigue en el paso en que estaba, sin encuesta (paso `QUEJA_DEL_PACIENTE` en la Caja Negra). Las tres conversaciones que la IA cerró por «insultos» (22, 28 y 29 de octubre) eran quejas: «😡😡😡» tras «no es posible agendar», «tenía cita a las 8 y son las 9», y «¿por qué al niño ya me lo atendieron y ahora no está?» tras tres rechazos del padrón (dos de esos niños los agendó luego el hospital); la última respondió la encuesta con 1 estrella y «Mal».
- **Inactividad**: si el paciente deja de responder, la conversación se cierra a los 5 minutos (`CHATBOT_INACTIVITY_TIMEOUT_MINUTES`; más tiempo mientras se registra un paciente nuevo) y se le avisa. La oferta de la lista de espera (`AWAITING_WAITLIST_CONFIRM`) no se cierra así: tiene su plazo para contestar (30 minutos o 2 horas, §3.5) y la vence la lista (2026-11-02: se cerraba a los 5 minutos y quien contestaba «Sí» después perdía el cupo; pasó al menos tres veces del 29 al 31 de octubre, a los 10, 19 y 20 minutos).
- Toda conversación que falla, se abandona o se deriva queda en la **Caja Negra** con su motivo.

### 3.9 Voz

El paciente puede escribir o mandar notas de voz: el audio se envía al proveedor de IA (Gemini u OpenAI; Claude no acepta audio). El asistente puede contestar con voz sintetizada (ElevenLabs o Google Cloud TTS, con Google de respaldo automático), configurable en Configuración › Nombre, tono y voz.

### 3.10 Encuesta de satisfacción

Al cerrar una gestión (agendar, cancelar, cambiar o quedar en lista de espera; nunca tras una emergencia) se envía un enlace de un solo uso, válido 24 horas (`/encuesta/<token>`; «Antes de irnos, ¿me regala un segundo? 🙏 Califique mi atención con un toque…»). Desde el 2026-10-30 va en dos pasos. **Paso 1:** la página muestra solo las estrellas del asistente virtual (1 a 5 → `ChatSurvey.rating`); tocar una la guarda al instante (`POST /surveys/:id/rating`, `SurveyService.saveRating`: `updateMany` con `isUsed = false` y `expiresAt > ahora`, deja `rating` y `answeredAt` sin cerrar la encuesta). El formulario manda una estrella a la vez y, si el paciente toca otra mientras se guarda, guarda la última al terminar. **Paso 2:** con estrellas aparecen «¿Recomendaría <IPS> a sus familiares y amigos?» (Sí / No → `wouldRecommend`) y «¿Cómo le fue en su experiencia?» (Buena / Regular / Mala / Prefiero no responder → `experience`: `GOOD`, `FAIR`, `BAD`, `NO_ANSWER`), las dos obligatorias para enviar, y el comentario opcional (`feedback`, hasta 2.000 caracteres). «Enviar» (`POST /surveys/:id`, `submitSurvey`) manda también la estrella, rechaza con 400 si falta algo y guarda todo con `answeredAt` y `isUsed = true` en un solo `updateMany` con la misma condición (un solo uso; ya enviada, ni la estrella se puede cambiar). Si el paciente vuelve al enlace después del paso 1, ve su estrella marcada y el paso 2. Estados (`computeAnswerStatus`): completa (`isUsed`), solo estrellas (sin `isUsed` y con `rating`, vigente o vencida), enlace abierto y vencida (sin `rating`). `answeredAt` es la hora de la última respuesta guardada. Las encuestas anteriores tienen las dos preguntas en NULL (migración `20261030120000_encuesta_ips`, que además llenó `answeredAt` con `updatedAt` en las ya respondidas).

Consulta: la clínica en Encuestas (ORG_ADMIN, `GET /organizations/:orgId/surveys/{limited,stats,export}`, el `:orgId` debe ser el del token) y el super administrador en `/super-admin/surveys` (`GET /superadmin/surveys/{detailed,stats,export}`), las dos con el mismo componente (`apps/web/app/components/surveys/SurveysExplorer.tsx`). Filtros comunes (`parseSurveyFilters`; lo desconocido se descarta): días de envío en hora de Bogotá, texto (nombre y comentario sin distinguir mayúsculas; con 3 o más dígitos también cédula y teléfono), estado (completa, solo estrellas, enlace abierto, vencida), estrellas exactas o ánimo, recomendaría, experiencia, con comentario y gestión; la clínica nunca elige organización. La fila de la clínica no lleva el resumen del chat, la cédula ni ids internos (busca por cédula pero no la devuelve); sí la gestión. Las estadísticas (`survey-stats.ts`, sobre los mismos filtros salvo el estado) dan enviadas, respondidas (con estrellas), completas, solo estrellas, abiertas y vencidas sin respuesta, tasa de respuesta (con estrellas / enviadas), el promedio de estrellas de quienes respondieron lo de la IPS frente al de quienes solo dieron estrellas (las completas anteriores al cambio no entran), comentarios, % recomendaría = Sí / (Sí + No), % experiencia buena = Buena / (Buena + Regular + Mala) (sin «No responde»), promedio y reparto de estrellas, lo mismo por gestión y por tramo de tiempo (hora, día o mes según el rango, en hora de la clínica, con `resolverRangoEstadisticas`; si va por día y pasa de 14 días, también por semana de lunes a domingo, `trend.weekly`, que es lo que grafica la satisfacción); calculan hasta 50.000 encuestas y avisan si hay más. La descarga a Excel (hasta 5.000 filas, hojas «Encuestas» y «Resumen») queda en la Actividad de usuarios como descarga «Encuestas de satisfacción». El Rastreo de paciente muestra en el historial sus últimas encuestas con estrellas (también las de solo estrellas, marcadas así) y sus respuestas.

### 3.11 Alcance: con qué citas trabaja AgenIA

AgenIA solo trabaja con las citas de **médicos con «Reservas por WhatsApp» encendido (WhatsApp ON)** y de **servicios activos**: recordatorios (automáticos y manuales), respuestas del asistente, cancelar y cambiar la fecha. Las demás citas que trae el hospital se ven en el panel, pero se gestionan solo en el sistema del hospital; con espejo, la base de datos frena crear, cancelar o mover citas fuera de ese alcance (`AGENIA_OPERACION_APAGADA:FUERA_DE_ALCANCE`). **Agendas de programa** (2026-12-17, `DoctorProfile.isFunctionalAgenda`: Gestantes 77, Hipertensión 76/077/078, Crecimiento y Desarrollo, Planificación Familiar): el asistente nunca agenda en ellas aunque estén en WhatsApp ON; sus citas siguen en alcance para recordatorio, consulta y cancelar. Lo frenan `buildDoctorFilter` (cupos del menú y del cambio de fecha), `motivoParaNoOfrecer` (lista de espera), `bookAppointment` (WhatsApp y Telegram; el personal sí agenda) y la transacción del cambio de fecha. El 17 de diciembre el hospital canceló una cita de medicina general en la agenda de Gestantes, el cupo hecho a la medida de esa cita quedó libre y la lista de espera se lo dio a un señor; el hospital tuvo que cancelarla. Era la única cita del chat en una agenda de programa.

**¿De cuál cita deja el aviso?** (2026-12-09, `avisarCitasFueraDelAlcance` y `atenderAvisoFueraCual`, estado `AWAITING_AVISO_FUERA_CUAL`, clave `temp_aviso_fuera:<clínica>:<remitente>`): si el paciente nombra un día y tiene una sola de esas citas ese día, o no nombra día y tiene una sola (o una sola recordada en las últimas 48 h), el aviso es de esa, como siempre. Si no, el asistente le muestra las citas con letras (y «Todas») y pregunta de cuál avisa; con una sola pero de otro día del que nombró, pregunta SÍ o NO. NO o «ninguna» no deja aviso; una respuesta que no es opción se repregunta una vez y a la segunda se cierra sin aviso. Antes dejaba aviso de todas sin mirar la fecha: «necesito cancelar una cita» y «no podrá asistir a la cita del 11 de diciembre» (un cupo de la lista que había perdido) dejaron avisos de no asistir a una odontología y a un examen del 17.

**Las citas que agendó el asistente siguen siendo suyas** (2026-11-09): una cita de origen WHATSAPP o TELEGRAM sigue en alcance aunque el servicio de su cupo ya no esté activo, siempre que su médico siga en WhatsApp ON. Recibe recordatorio (cron y manual), el asistente la confirma, la cancela o le cambia la fecha, y la base permite cancelarla o moverla desde ese cupo (nunca agendar ni mover HACIA un cupo de un servicio inactivo). Al cambiarle la fecha se buscan cupos del servicio de su médico, si está activo (`servicioParaMover`). Filtros `CITA_EN_ALCANCE_DEL_BOT` / `CITA_FUERA_DEL_ALCANCE_DEL_BOT` en `chatbot.service.ts`, el `AND` de `findEligibleAppointments` en `appointment-reminder.cron.ts` y `fn_interruptores_del_hospital`. Por qué: el hospital registra las citas de un médico con un servicio nuevo (s39141-13) que AgenIA no tiene activo; un servicio del hospital sin homologar se crea inactivo (`servicioHomologado`) y el espejo se lo pone al cupo de la cita (`alinearServicioDelCupo`, reconciliación). El 9 de noviembre, cuatro citas del chat con ese médico se quedaron sin recordatorio y una paciente que pidió por el chat cancelar la suya recibió «se gestiona con el hospital». Las citas del hospital de un servicio inactivo siguen fuera, y los servicios nuevos siguen llegando inactivos hasta que alguien los active en Servicios.

### 3.12 Autorización de tratamiento de datos (Ley 1581)

Desde el 2026-11-20 (`docs/PLAN_AUTORIZACION_DATOS.md`, decisiones TD1-TD10). **Nace apagada** (`OrganizationSettings.dataConsentEnabled`); con ella apagada el asistente funciona como antes: el aviso de la Ley 1581 va en el resumen de la cita y su SÍ confirma la cita y autoriza los datos.

- **Cuándo se pregunta**: con el interruptor encendido, antes de agendar, a quien no tenga un SÍ guardado para la versión vigente de la política. Los puntos donde se pide son cuatro: el saludo que abre el menú (también a mitad de un agendamiento), lo que en reposo va a la cascada de agendar (después de la consulta, las preguntas frecuentes, la despedida, cancelar y cambiar), «agendar otra» tras cancelar y «agendar otra» desde «¿qué citas tengo?». No se pregunta al cancelar, cambiar la fecha o consultar, ni al responder un recordatorio, una oferta de la lista de espera, los documentos de la consulta o un mensaje de la Bandeja; la emergencia, el insulto, la baja de comunicados y la de recordatorios van antes. Con «Agendar» apagado no se pregunta.
- **El mensaje** (`avisoAutorizacionDatos` en `packages/shared/src/autorizacion-datos.ts`, formal o informal según el tono): saludo con el nombre del asistente y de la clínica (que es la responsable de los datos), para qué se usan los datos —agendar, recordar y gestionar citas y enviar información de la atención—, que incluye a las personas por quienes agenda (hijos menores), que los datos de salud son sensibles y no está obligado a autorizarlos, sus derechos (conocer, actualizar, corregir, suprimir, retirar la autorización), la Ley 1581 de 2012, el enlace de la política y la pregunta SÍ o NO. En voz, el audio dice lo esencial y el texto completo va escrito. El aviso ya presenta al asistente: lo que sigue no repite la bienvenida.
- **La respuesta** se lee sin IA y más estricta que el resto del chat (`respuestaAutorizacion`): «sí», «acepto», «autorizo», «de acuerdo», «ok», 👍… son SÍ; «no», «no acepto», «no autorizo»… son NO; «quiero una cita» (que en otros pasos cuenta como sí) o «no entiendo» no son ninguna de las dos. Por escrito se lee al comienzo del turno; por voz, después de transcribirla. Lo que no es SÍ ni NO se atiende como un mensaje nuevo en reposo (cancelar, consultar, una pregunta…) y, si vuelve a ir a agendar, se le recuerda la pregunta en corto (`recordatorioAutorizacionDatos`, 2026-12-02: empieza por «Para seguir con su cita solo me falta su respuesta (por ahora no necesito más datos)», la misma pregunta del aviso, «Responda solo *SÍ* o *NO*», el enlace de la política y que cancelar, cambiar o consultar no la necesitan; si ya hay un mensaje que retomar —`retomar` en Redis, el último que traía datos para agendar—, empieza por «Ya anoté lo que me escribió y por ahora no necesito más datos». En la primera semana encendida, de 149 personas, 13 no contestaron y al recordatorio respondían «Hola», su nombre, su documento o «necesito una cita»; el aviso, que es lo que se guarda como prueba, no cambió); tras el aviso y tres recordatorios en la misma conversación (contador en Redis `autorizacion_datos:<org>:<remitente>`, 1 hora) se cierra con el teléfono y la ventanilla.
- **SÍ**: queda guardado y «¡Gracias! ✅ Quedó registrada su autorización.» con el menú de servicios. Si el mensaje que disparó la pregunta ya traía datos para agendar (servicio, EPS, fecha, médico, documento o nombre), por escrito el turno sigue con ese mensaje como si lo acabara de escribir, sin volver a pedirle nada (por voz, el menú). A quien ya autorizó, el resumen de la cita no le repite el párrafo legal (`resumenCita(..., sinAvisoLegal)`).
- **NO**: queda guardado; el asistente dice que respeta su decisión, que sin autorización no puede atenderle por el chat y que puede pedir su cita al teléfono del hospital o en la ventanilla, y cierra. La próxima vez que quiera agendar se le vuelve a preguntar.
- **Retiro**: «Retiro mi autorización», «revoco el consentimiento», «quiero que borren mis datos», «no autorizo el tratamiento de mis datos»… (frases fijas, `pideRetirarAutorizacion`; solo con el interruptor encendido) dejan una fila de retiro, cortan lo que estuviera haciendo y le dicen que sus citas no cambian y que para corregir o borrar sus datos se comunique con el hospital. Para agendar de nuevo se le vuelve a pedir.
- **Qué se guarda** (`DataConsent`, migración `20261120180000_autorizacion_datos`, servicio `apps/api/src/chatbot/autorizacion-datos.service.ts`): una fila por pregunta (PENDING) con el canal, la clave del remitente, su teléfono y BSUID, la versión y el enlace de la política, el texto exacto del aviso y cuántas veces se le preguntó; al responder pasa a ACCEPTED o REJECTED con lo que escribió (o la transcripción, hasta 500 caracteres), si fue por texto o voz y cuándo. Una respuesta dada no se vuelve a escribir. Los retiros son filas REVOKED. Va por remitente porque se pregunta antes de saber de quién es la cita; cuando un paciente se registra desde ese chat con la autorización vigente, su id queda en `patientIds`. Es la prueba de la autorización (Decreto 1377 de 2013, art. 8): no entra en la purga de conversaciones de 180 días. «Vigente» = un SÍ de la versión actual sin un retiro posterior, buscado por clave, teléfono o BSUID; WhatsApp y Telegram se preguntan por separado.
- **Si la base falla** al revisar, el chat sigue como si estuviera apagada (no pregunta y deja el párrafo legal en el resumen); si falla al guardar la pregunta, se pregunta igual y la respuesta crea su fila completa; enlazar el paciente nunca frena la cita.
- **La política pública** (2026-11-20, `apps/web/lib/politica-datos`, página `/politica-de-datos/<id de la clínica>`): AgenIA publica una política de tratamiento de datos para la clínica que no tenga una al día. El texto (`documento.ts`) es el mismo para todas y cubre el contenido mínimo del Decreto 1377 de 2013, art. 13: responsable, datos y finalidades, datos de salud y de menores, autorización (cómo la pide el chat, los formularios y la atención presencial, y cuándo no hace falta), uso de inteligencia artificial, con quién se comparten (EPS, autoridades, encargados y proveedores, algunos con servidores fuera de Colombia, Decreto 1377, arts. 24 y 25), derechos (Ley 1581, art. 8), cómo y quién los atiende, plazos de consultas y reclamos (arts. 14 a 16), tiempos de conservación (los de §9), cuándo no se borran los datos (historia clínica, Resolución 839 de 2017), seguridad y vigencia. Toma como base las de la plataforma Mi Colombia Digital del hospital (bases de datos, adquisición, copias de seguridad, registro y sesiones seguras), sin su cláusula de «no nos hacemos responsables» (la ley obliga a guardar la información con seguridad y a reportar los incidentes a la SIC, art. 17). Lo que cambia por clínica es la identificación del responsable (`OrganizationSettings.dataPolicyPage`, JSON, migración `20261120200000_politica_datos_publica`: razón social, NIT opcional, municipio, dirección, teléfonos, correo, área que atiende los reclamos, horario opcional y fecha de vigencia), la versión de la política y el nombre del asistente. Se guarda completa o no se guarda (`validarDatosPolitica`), y sin todo lo obligatorio, o con la clínica suspendida, la página responde 404. «Usar este enlace en la autorización» guarda el enlace de la página en `dataPolicyUrl` con lo demás como estaba. Cada cambio queda en la Actividad (`DATA_POLICY_PAGE_CHANGED`). Si cambia lo que hace el sistema (retención, canales, finalidades), se cambia `documento.ts` y, si es de fondo, la clínica sube la versión para volver a preguntar.

## 4. Recordatorios

- **Automáticos**: un proceso de la API corre cada 15 minutos y envía el recordatorio a las citas que están a 24 horas hábiles (sin contar sábados ni domingos) —`REMINDER_BUSINESS_HOURS_BEFORE` y `REMINDER_CRON_MINUTES`—. Cada cita recibe uno solo (`Appointment.reminderSentAt`).
- **Interruptores** (Configuración): recordatorios automáticos encendidos o apagados; «solo a pacientes que agendaron ellos mismos» (excluye las citas del panel y del hospital); anticipación mínima (por defecto 1 hora: si a la cita le falta menos, no sale). Apagado no marca las citas: al encender, las que sigan en plazo reciben el suyo.
- **Canal**: sale por el canal donde el paciente agendó; si Telegram falla, cae a WhatsApp. Fuera de las 24 horas desde el último mensaje del paciente, WhatsApp exige la plantilla «Recordatorio de cita».
- **Quién no lo recibe**: citas fuera del alcance (§3.11), pacientes que pidieron no recibirlos, pacientes sin teléfono ni canal, y teléfonos marcados como de otra persona mientras el caso esté abierto en la Bandeja.
- **Citas que el hospital no tiene** (2026-10-29, `citasQueElHospitalNoTiene`): tampoco reciben el «le esperamos» las citas cuyo alta no ha llegado al hospital (en cola o rendida) ni las que tienen abierto «Cita que el hospital aún no tiene» o «El hospital no tiene una cita que AgenIA da por hecha». Tampoco las del hospital que **nacieron fuera del turno** de su médico (`metaLog.fueraDeTurno`, §5.3): citas «temporales» con las que el hospital guarda cupos que maneja a mano (Nueva EPS), a nombre de personas al azar. Una cita en un día u hora que el hospital quitó DESPUÉS sí lo recibe: el hospital borra el turno de un día ya lleno para cerrar la agenda, y sus citas son reales (el 29 de octubre, la agenda del viernes de una médica se abrió a las 12:22 y se volvió a borrar a las 12:32, con sus 14 pacientes). Se filtran en la consulta, sin marcar `reminderSentAt`: si la cita llega al hospital a tiempo, el recordatorio sale en la vuelta siguiente. Si esa lectura falla, los recordatorios siguen como siempre.
- **Agendada por el chat poco antes** (2026-10-27; horas reales desde el 2026-11-02, `recordatorioDelChat` en `appointment-reminder.cron.ts`): una cita de origen WhatsApp o Telegram agendada con la ventana del recordatorio más `HORAS_ENTRE_CONFIRMACION_Y_RECORDATORIO` horas de anticipación o menos (con la ventana de 24: 36 horas reales) no recibe el automático (`YA_CONFIRMADA`): la confirmación del chat hizo de recordatorio. Con más anticipación sí lo recibe, pero espera (`ESPERAR`, `enEspera` en el lote, sin marcar la cita) hasta 12 horas después de la confirmación —una agendada el sábado para el lunes ya entra en la ventana al agendarla— y hasta el horario `HORARIO_RECORDATORIO_DEL_CHAT` (7:00 a 20:00 en la hora de la clínica). Hasta el 2 de noviembre se contaban horas hábiles, que no cuentan sábados ni domingos: las 17 citas del chat agendadas el sábado 31 de octubre para el martes 3 de noviembre (lunes festivo) quedaron como «agendadas poco antes» y ninguna iba a recibir recordatorio. Con solo la ventana (27 de octubre), las agendadas con 24 a 26 horas lo recibían entre 12 minutos y 2 horas después de la confirmación (siete el 27 y 28 de octubre). Antes las 17 citas del chat del 26 y 27 de octubre lo recibían entre 2 y 26 minutos después de la confirmación, una plantilla pagada que repetía lo mismo, y cada «gracias» del paciente se contestaba con otro «¡Gracias por confirmar!». No se marca `reminderSentAt` (como la anticipación mínima) y el lote lo cuenta aparte (`yaConfirmadas`). Las del panel y las del hospital no se afectan.
- **De noche no sale ninguno** (2026-11-13, `recordatorioDelChat`): el horario `HORARIO_RECORDATORIO_DEL_CHAT` (7:00 a 20:00 en la hora de la clínica) es de todas las citas, no solo de las del chat; fuera de él esperan (`ESPERAR`, sin marcar). La ventana cuenta horas hábiles, así que el viernes a las 00:00 ya entran todas las citas del sábado: las que agendó el hospital salían a medianoche (9 desde el 15 de octubre, la última el viernes 13 de noviembre a las 00:01; también un sábado a las 11 p. m. para el lunes). Una cita que ya estaba agendada entra en la ventana con 24 horas reales o más: esperar a la mañana no la deja sin recordatorio; solo una agendada de noche para la madrugada siguiente se quedaría sin él.
- **Manual**: el botón «Recordar» de Visión General funciona aunque los automáticos estén apagados.

## 5. Conexión con el hospital (espejo)

Detalle de la arquitectura: `docs/PLAN_ESPEJO_HOSPITAL.md`. Detalle de cada hospital: `docs/drivers/<driver>/`.

### 5.1 Piezas

- **Motor genérico** en la API (`apps/api/src/mirror`): no conoce ningún HIS; solo eventos canónicos.
- **Agente del hospital** (`apps/mirror-agent`): programa Node instalado en un servidor del hospital, que se conecta hacia afuera a la API (el hospital no abre puertos), late cada pocos minutos, reporta si alcanza el HIS, lleva y trae eventos y recorre la agenda.
- **Versión del agente** (2026-10-29): el agente se actualiza a mano en el servidor del hospital, y antes el servidor solo sabía la hora de su último latido. Ahora, al arrancar, calcula la huella (sha256) del archivo que corre (`process.argv[1]`, el bundle; `apps/mirror-agent/src/core/version-agente.ts`) y la manda, con el commit y la fecha de compilación, en el handshake y en cada latido (`agentVersion`, `AgentVersionInfo` en `mirror-protocol.ts`). El commit y la fecha los deja adentro el compilador (`pnpm --filter @agenia/mirror-agent bundle`, que corre `apps/mirror-agent/scripts/bundle.mjs` e imprime la huella completa). La API (`MirrorDispatchService.anotarVersionDelAgente`) anota un renglón en `SyncAudit` (dirección `AGENT`, operación `VERSION`, con la huella anterior en el detalle; `@agenia/shared` `version-agente.ts`) solo cuando la huella cambia, sin columnas nuevas; recuerda la última huella por clínica para no consultar la base en cada latido, y si la bitácora falla el latido se guarda igual. El Espejo muestra la versión actual (la primera vez que se vio = cuándo arrancó con ella) y hasta tres anteriores. Un agente anterior no la manda y una API anterior la ignora: se pueden actualizar en cualquier orden.
- **Driver**: el conocimiento de un HIS concreto (tablas, reglas, códigos), en `apps/mirror-agent/src/drivers/<driverKey>/`. Primer driver: `cnt-sanvicente-anserma` (SQL Server).
- **Configuración por clínica**: `HospitalMirrorConfig` (encendido, driver, token del agente guardado como hash, mapeo, modo de agenda, avisos).

### 5.2 De AgenIA al hospital

Cada cambio de una cita en AgenIA deja un evento en una cola transaccional (`SyncOutbox`, escrita por un disparador de la base). El agente la recoge, la aplica en el HIS y confirma; si falla, se reintenta hasta 10 veces y luego queda «rendido» (se puede devolver a la cola desde el Espejo). Solo viajan **altas, cancelaciones y cambios de cupo**; asistencia, EPS, cupos y médicos nunca se escriben en el hospital. Lo que nace en el hospital no se le devuelve (anti-eco).

**Qué revisa el agente antes de escribir una cita en el HIS:** que el médico tenga turno activo ese día (`TURNOS_MEDICOS`, `turnoDelDia`), que la cita no se cruce con otra del médico (`CITAS_MEDICAS`) y, por la llave del HIS, que la hora no esté ocupada. Desde el 29 de octubre revisa además que la HORA de inicio caiga dentro de un turno disponible de ese día (`horaEnElTurno`); si no, rechazo definitivo «El médico … no atiende a las HH:MM el AAAA-MM-DD: esa hora no está en su turno» (la API lo reconoce también por el texto, `esRechazoPorAgendaDelHis`). Solo el inicio: la duración del cupo de AgenIA y la del hospital pueden diferir. No mira los huecos (`CITAS_DISPONIBLES`): esa tabla puede estar desactualizada. Vale también para las citas del panel. Un fallo que reintentar no arregla vuelve como **rechazo del HIS** (`rechazoDelHis`): la cita se anula en AgenIA con el motivo, el cupo se cierra, el evento se da por cerrado (auditoría `CONFLICT`) y el asistente se lo dice al paciente (§3.3); un cambio de fecha rechazado vuelve a la hora anterior. Desde el 29 de octubre «El médico … no tiene turno el AAAA-MM-DD» es rechazo definitivo: antes se reintentaba diez veces, quedaba rendido, la Bandeja avisaba como «no llegó al hospital» y el paciente no recibía respuesta. Como el agente del hospital se actualiza aparte, la API también lo reconoce por el texto del motivo (`apps/api/src/mirror/rechazo-del-his.ts`, `esRechazoPorAgendaDelHis`). Desde el 25 de noviembre, «El paciente … no existe en el HIS y faltan datos para darlo de alta (nacimiento y/o sexo)» en el ALTA de una cita del chat (`WHATSAPP` o `TELEGRAM`) también es rechazo definitivo (`esRechazoPorFaltarDatosDelPaciente`, `markRejectedByHis` con `faltanDatos`): la cita se anula con esa marca, el cupo se cierra y el asistente le pide los datos al paciente y le vuelve a agendar el mismo cupo (§3.5). Reintentar no trae esos datos: antes se reintentaba unos 14 minutos y se rendía. En un cambio de fecha o en una cita del panel se sigue reintentando. No hace falta actualizar el agente del hospital. Los demás fallos (conexión, tiempo de espera) se siguen reintentando.

**La hora de una cita en el hospital** (`FE_HORA_CIT`): el agente la escribe siempre como `AAAA/MM/DD HH:MM`, pero la lee con tolerancia: sin los ceros a la izquierda (`7:10` es `07:10`) o con segundos. Las fichas por orden de llegada (`2026/10/22 3`, en odontología, psicología o los programas) no tienen hora y no se leen como tal; tampoco las fechas con guiones, que la aplicación del hospital no encuentra. Al cancelar o cambiar la fecha, si la hora exacta no aparece, busca entre las citas vivas de ese médico ese día la que tiene la misma hora escrita distinto y la toma tal como está guardada (siempre del mismo paciente).

**El convenio al cambiar la fecha** (2026-11-17, `convenioAlReagendar` en `apps/mirror-agent/src/drivers/cnt-sanvicente-anserma/mapping.ts`): el agente anula la cita vieja y escribe la nueva en la misma transacción. Si la cita no tiene EPS en AgenIA —las que agendó el hospital llegan así— la nueva conserva el convenio de la que se mueve (`NU_NUME_CONV_CIT`, leído con el mismo bloqueo con que se anula). Si tiene EPS, el convenio se calcula como en cualquier alta. Sin EPS y sin cita anterior en el hospital, queda en particulares, como siempre. Antes, una cita del hospital cambiada de fecha por el chat quedaba como PARTICULARES (26): pasó el 3 de noviembre con una paciente de Sura subsidiado, que no asistió. Hace falta actualizar el agente del hospital para que aplique.

**Paciente sin nombre de verdad** (2026-11-21): si la ficha tiene el nombre de relleno («Paciente Registrado») y no trae `nombres`, el evento sale sin `patientBirthDateIso` ni `patientGender` (`esNombreDeRelleno` en `MirrorDispatchService`, con un aviso en el log): el agente no crea en `PACIENTES` a un paciente con ese nombre (§3.3). A un paciente que el HIS ya tiene no le hacen falta y la cita entra igual.

**Tipo de documento del paciente nuevo** (2026-12-27, `tipoDocumentoPorEdad` en `apps/mirror-agent/src/drivers/cnt-sanvicente-anserma/mapping.ts`): cuando el agente crea al paciente en `PACIENTES`, el tipo de documento (`NU_TIPD_PAC`) sale de su edad el día del alta, en hora del hospital. Hasta los 6 años queda con registro civil (2), de los 7 a los 17 con tarjeta de identidad (1) y desde los 18 con cédula (0). Antes iba cédula para todos, también para los niños, y ese dato va a los RIPS y a la factura: en el hospital, el 25 % de los pacientes no tiene cédula. El chat no pregunta el tipo, así que un adulto extranjero (cédula de extranjería, PPT o pasaporte) sigue quedando con cédula y recepción lo corrige al admitir. Si la fecha de nacimiento no se puede leer, el agente responde con el mismo rechazo de «faltan datos para darlo de alta» y el chat se la vuelve a pedir al paciente. Hace falta actualizar el agente del hospital para que aplique.

### 5.3 Del hospital a AgenIA

- **Citas**: una cita agendada en el hospital crea la cita en AgenIA y, si hace falta, el paciente (uno a uno, nunca se precarga el padrón del hospital), con EPS y régimen tomados del padrón cuando son seguros. Un documento que podría ser de dos pacientes no se crea: queda como excepción en la Bandeja. Si el teléfono ya es de otro paciente, no se asigna.
- **Agenda**: con el modo de agenda en ON, los cupos de los médicos homologados los crea el hospital (OFF: los crea la clínica; SHADOW: se comparan sin cambiar nada). El driver puede armar los cupos por turnos o por huecos libres del HIS.
- **Qué tan al día está AgenIA** (no es al instante; cada cosa tiene su vuelta en el agente, `apps/mirror-agent/src/config.ts`): las citas nuevas, canceladas o movidas en el hospital llegan cada 30 segundos (`MIRROR_INBOUND_INTERVAL_MS`); la agenda (huecos y turnos) se lee por vueltas —de fábrica cada 15 minutos para los próximos 14 días; en la clínica conectada hoy, cada 5 minutos para los próximos 7 días (medido el 29 de octubre: 12 a 13 vueltas por hora)— y una vez al día completa (400 días); el catálogo de médicos y servicios, y la reconciliación, una vez al día (hoy, hacia la 1:30 a. m.); la lista de pacientes de zona rural (sábados solo para la zona rural, §3.3), solo con esa regla encendida: el agente pregunta cada hora (`MIRROR_RURAL_ZONE_INTERVAL_MS`) y la manda como mucho una vez al día, en lotes de 5.000 documentos (`GET /mirror/rural-zone/state`, `POST /mirror/rural-zone`); el último lote reemplaza la lista, y un envío vacío no borra la anterior. Así, una hora o un día que el hospital quita deja de ofrecerse en la siguiente vuelta de agenda; un médico nuevo del HIS solo recibe cupos después de homologarlo (§5.5); y uno que el hospital deja sin turnos deja de tener cupos cuando desaparecen sus huecos. Entre una vuelta y otra el asistente puede ofrecer un cupo que el hospital ya quitó: si quitó el turno de ese día o esa hora del turno, el agente lo rechaza al escribirlo (§5.2) y el paciente recibe otros horarios.
- **Citas en horas o días que el hospital quitó** (2026-10-29): la vuelta de agenda no las toca (no cancela ni mueve nada), pero abre un caso por cita, `CITA_EN_AGENDA_QUITADA` (clave `agenda-quitada:<cita>`, gravedad por cercanía desde ALTA, `meta.motivo` `HORA_QUITADA` o `DIA_SIN_TURNO` —el médico sin ningún cupo en la ventana: el agente manda todos los cupos de cada turno— y el origen), en vez del caso general sin nombres de antes (el vigilante ya no abre `CONFLICTO_SYNC` por la auditoría `AVAILABILITY`). Solo para las citas que agendó AgenIA (chat o panel): las del hospital no abren caso —las maneja el hospital, que borra el turno de un día ya lleno para cerrar la agenda y guarda cupos con citas «temporales» fuera de los turnos—, y los casos de citas del hospital abiertos antes de esa decisión se cerraron solos con esa nota. **Día lleno cerrado** (2026-11-03, `MIN_CITAS_DEL_HOSPITAL_DIA_CERRADO` = 3 en `mirror-availability.service.ts`): `DIA_SIN_TURNO` con al menos 3 citas vigentes del hospital de ese médico en la ventana no es un día quitado: no cuenta como conflicto, no abre caso ni deja el error «N cita(s) de AgenIA están en horas que el hospital ya NO tiene» (el 3 de noviembre, RU68 tenía el miércoles 16 citas del hospital y 5 del chat: 5 casos de prioridad alta y un error cada 5 minutos). Los casos ya abiertos de esas citas se cierran solos diciendo que la cita sigue en pie. Si el hospital de verdad le quita el día, anula sus citas y el caso sí se abre. Solo vale para la cita de AgenIA que cae en el horario de las del hospital, con `MARGEN_DIA_CERRADO_MS` (1 hora) antes de la primera y después de la última (2026-11-04): el hospital abrió la tarde del viernes de MD08 a las 13:39 y la quitó a las 13:44, una cita del chat de las 11:40 quedó escrita en ese turno y, con las del hospital de 7:10 a 9:55, la regla la daba por buena sin caso. El 3-nov la primera del chat de RU68 era 20 minutos antes de la primera del hospital. El caso no frena el recordatorio. Los casos de la ventana que ya no aparecen se cierran solos. Mientras uno esté abierto, la base no deja volver a abrir el cupo de esa cita aunque se anule (`fn_cupo_en_agenda_quitada`, BEFORE UPDATE OF «isAvailable» en `ScheduleSlot`, en `non-prisma-ddl.sql`), y la lista de espera del chat ya no ofrece un cupo cerrado; antes se reofrecía hasta la siguiente lectura. El 30 de octubre el hospital borró el turno de dos médicos con 20 citas vivas. Si el hospital las cancela en el HIS, el paciente recibe el aviso de siempre (abajo).
- **Citas del hospital que nacen fuera del turno** (2026-10-29): al ver aparecer una cita nueva en el HIS, el agente mira en `TURNOS_MEDICOS` (una consulta por vuelta, solo para las altas) si su hora cae en un turno disponible de su médico ese día, y lo manda en el alta (`dentroDelTurno`; `marcarAltasSegunElTurno`). Se mira en ese momento, no después: más tarde el hospital puede borrar el turno de un día lleno y sus citas reales quedarían «fuera». Si nació fuera, AgenIA crea la cita igual (ocupa el cupo) y la marca (`metaLog.fueraDeTurno`, con origen MIRROR): no recibe recordatorio (§4). Es la forma en que el hospital guarda cupos que maneja a mano, por ejemplo para Nueva EPS, a nombre de personas al azar. Sin la marca —agente anterior, o la consulta falló— todo queda como siempre. Requiere el agente nuevo.
- **Reconciliación diaria**: compara la foto completa de los dos sistemas, corrige servicios de cupos con cita y trae citas que falten. Las citas del hospital de otros servicios que no tienen cupo en AgenIA no cuentan como diferencia (AgenIA no las maneja): el informe las cuenta aparte, por médico. Solo es diferencia lo que el hospital no tiene, una cita de un servicio activo que falte (con su motivo: médico sin crear, por traer, sin documento o cancelada en AgenIA), un cupo de AgenIA a la venta a la hora de una cita del hospital (se cierra solo) o una cita sin servicio. El Espejo dice «Sin diferencias en las citas que maneja AgenIA» cuando no hay ninguna.
- **Médicos**: cada médico del HIS se homologa a mano con su perfil en AgenIA; sin homologar, no recibe cupos ni citas.
- **Cancelaciones y cambios de hora del hospital sobre citas del asistente** (2026-10-22): al aplicar una cancelación hecha en el HIS sobre una cita futura de origen WhatsApp o Telegram, AgenIA libera el cupo, avisa a la lista de espera y además (`apps/api/src/mirror/aviso-cambio-hospital.service.ts`) le escribe al paciente y abre un caso en la Bandeja (`CITA_CANCELADA_POR_HOSPITAL` o `CITA_MOVIDA_POR_HOSPITAL`, clave `CAMBIO_HOSPITAL:<cita>`; la fila es el candado: solo quien la crea avisa). Es un cambio de hora si ya existe una cita del hospital (MIRROR) para el mismo paciente, futura, creada en los últimos 10 minutos: el hospital no mueve una cita, la cancela y crea otra con la misma `FE_ELAB_CIT`, y el alta llega antes o junto con la cancelación. El aviso sale por el canal de la cita: texto dentro de las 24 horas de WhatsApp o por Telegram (la ventana se revisa en todos los identificadores conocidos —el destino de siempre, el teléfono y el BSUID de la ficha, y el número que agendó, que es el remitente de la confirmación en la bitácora— y el texto va al primero con la ventana abierta: quien agenda puede ser un familiar cuyo teléfono es de otra ficha); fuera de la ventana, un cambio de hora usa la plantilla «Confirmación de una cita del hospital» con la hora nueva y una cancelación, la plantilla «Cita cancelada por el hospital» (`HIS_APPOINTMENT_CANCELLED`, cinco variables: nombre, servicio, médico, fecha y hora, y «el hospital al <teléfono de soporte>»); sin la plantilla registrada no sale y el caso lo dice (`meta.plantilla`, motivo `SIN_PLANTILLA`); nunca a un número con el caso de teléfono equivocado abierto. El caso guarda en `meta` si se avisó, por dónde o por qué no, y la Bandeja muestra el estado de entrega del mensaje (libro de mensajes, tipo `SYSTEM_NOTICE`). El agente reporta como alta la hora nueva de una cita propia que el hospital cambió de hora (misma elaboración y mismo paciente que en otra hora de la foto anterior); antes la tomaba por su propio eco. **Traslados** (2026-10-29): la aplicación del hospital también «traslada» una cita a otro médico u otra hora con un UPDATE en sitio que conserva la marca de origen y reescribe `FE_ELAB_CIT`; el agente la tomaba por eco, AgenIA solo veía la cancelación y le decía al paciente que su cita se había cancelado (28-oct: cuatro citas pasaron a otro médico a la misma hora). Ahora una cita propia nueva cuenta como traslado si en la misma vuelta desapareció de otra clave una cita propia del mismo paciente (`esNuestraTrasladada`); un reagendamiento hecho por AgenIA deja la misma firma y el servidor lo descarta solo («el cupo ya estaba ocupado»). **Espera antes de avisar una cancelación** (2026-10-29, `ESPERA_AVISO_CANCELACION_MS`): sin cita nueva al cancelar, el caso nace con el aviso `EN_ESPERA` y `avisarDesdeIso` (10 minutos después, acortados para avisar una hora antes de la cita, pero nunca menos de `ESPERA_MINIMA_AVISO_MS` = 5 minutos: `momentoDelAviso`; hasta el 2026-10-30, con la cita a una hora o menos se avisaba ya, y es justo cuando el hospital anula y vuelve a crear la cita al recibir al paciente: a uno le llegó «cancelada» 16 minutos antes, la cita volvió al minuto y fue atendido; en 14 días, con la cita a menos de una hora, 13 de 13 recreaciones llegaron en menos de 2 minutos y, el mismo día, 29 de 31 en menos de 5). **Corrección** (2026-10-30, `corregirLosAvisos`, en el mismo cron de cada minuto): un aviso de cancelación ya ENVIADO, con el caso abierto y de las últimas `VENTANA_CORRECCION_MS` (2 horas), cuya cita el hospital volvió a crear igual antes de su hora → se le escribe al paciente que su cita sigue en pie (`citaSigueEnPie` en la ventana o por Telegram; si no, la plantilla «Confirmación de una cita del hospital» con su hora), `meta.correccion` = `ENVIADA` y el caso se cierra solo; si no sale, `NO_ENVIADA` con `correccionMotivo` y gravedad ALTA, y si el personal ya le escribió desde la Bandeja, no se le escribe (`LE_ESCRIBIO_EL_PERSONAL`). Reclamo con compare-and-set sobre `updatedAt` del caso. Un barrido cada minuto (`AvisoCambioHospitalService.avisarLosPendientes`, reclamo compare-and-set sobre `EN_ESPERA`) vuelve a buscar una cita del hospital del mismo paciente creada desde 10 minutos antes de la cancelación: la misma (mismo médico y hora) → no se le escribe (`NO_HIZO_FALTA`, `MISMA_CITA`) y el caso se cierra solo; otra → el caso pasa a `CITA_MOVIDA_POR_HOSPITAL` y se le avisa la nueva; ninguna → el aviso de cancelación. Tampoco sale si el personal ya le escribió desde la Bandeja (`LE_ESCRIBIO_EL_PERSONAL`) o si la cita ya pasó (`YA_PASO`). Si al cancelar ya existe la misma cita creada otra vez, no se abre caso. El 28-oct a una paciente se le avisó «cancelada» a las 9:18 y el hospital le volvió a crear la misma cita a las 9:22. Las citas nacidas en el hospital o en el panel no avisan. **Cadena de cambios** (2026-11-04): el 4 de noviembre a las 6:15 el hospital pasó toda la agenda del miércoles de AP08 a MD09 y a las 6:25 la devolvió; a 4 pacientes del chat les llegó «ahora con MD09», y a uno, cambiado después otra vez a MDD1 a las 11:10, no le llegó nada; el 3-nov a una paciente se le avisó 17:10 y quedó a las 17:30. Ahora un cambio también espera (`momentoDelAviso` sobre la primera de las dos citas; antes salía al instante). Si el hospital cancela la cita que dio al cambiar (la de `meta.nuevaCitaId`), `seguirLaCadena` pone el caso otra vez `EN_ESPERA` (`cadenaDesdeIso`, `cambiosDelHospital`), lo reabre si estaba `AUTO_RESUELTA` (acción `REAPARECIDA`; uno cerrado por una persona no se sigue) y guarda lo que el paciente cree tener (`meta.informadaCitaId`: la del último aviso, `null` si se le avisó la cancelación, la suya si no se le avisó nada; en casos anteriores se deduce del aviso). Al resolver, la cita del hospital del paciente creada desde 10 minutos antes del último cambio se compara con esa: la misma → no se escribe (`MISMA_CITA` si es la suya, y el caso se cierra solo; `COMO_SE_LE_AVISO` si es la del último aviso); otra → el aviso de cambio desde la que conoce; ninguna → la cancelación de la que conoce (`YA_SABE` si ya sabía) y el caso pasa a cancelación. «Le escribió el personal» solo cuenta si fue después del último cambio. Al avisar, el caso guarda solo los datos de ese aviso (2026-11-12, `resultadoCompleto` y `sinVacios`): antes un aviso de cancelación que salió en una cadena quedaba con el `motivo: MISMA_CITA` de la vuelta anterior. El aviso de cambio dice el médico de antes, y si la hora es la misma, que cambió el médico (`AvisoCitaMovida.medicoAntes`). Si cuando toca avisar la cita ya empezó y el hospital la volvió a crear igual (mismo médico y hora, creada después de la anulación; la búsqueda de la cita nueva solo mira las que no han empezado, así que esta se busca aparte: `buscarLaMismaVueltaACrear`), el caso se cierra solo como `MISMA_CITA` (2026-11-06: la de las 7:30 se anuló a las 7:26 y se volvió a crear a las 7:27, y el caso quedaba abierto aunque la paciente fue atendida). **Agendas funcionales** (2026-11-25, `esLaMismaParaElPaciente` y `esMedicoAsignado`): para el paciente también es la misma cita la que pasa, a la misma hora, entre dos agendas funcionales (`DoctorProfile.isFunctionalAgenda`) que se le nombran igual (`doctorLabel`; por ejemplo, dos agendas llamadas «Médico general»): ni aviso ni caso, o el caso se cierra solo. Si pasa, a la misma hora, de una agenda funcional a un médico con nombre, el hospital le asignó médico: el aviso es `citaConMedicoAsignado` («su cita … ya tiene médico asignado: Dr(a). …; la hora sigue igual», sin «antes/ahora»; fuera de la ventana, la misma plantilla «Confirmación de una cita del hospital» con el médico asignado; bitácora `tipo: MEDICO_ASIGNADO`), el caso queda en MEDIA con `meta.medicoAsignado` y se cierra solo, se haya podido avisar o no, porque la hora no cambió. A otra hora, o de un médico con nombre a una agenda funcional, es el aviso de cambio de siempre (la agenda se nombra sin «Dr(a).»). Medido del 25-oct al 25-nov en MDD1 y MDD2 (citas del hospital): de 537, 401 se atendieron en la misma agenda, unas 40 se rehicieron en ella a otra hora a los pocos minutos y solo unas 18 pasaron a un médico con nombre.
- **Otro paciente en la misma hora** (2026-12-27, `detectChanges` del driver `cnt-sanvicente-anserma` y `applyAppointmentCancel` / `applyAttendanceUpdate` en `apps/api/src/mirror/mirror-apply.service.ts`): la foto del agente usa como clave médico|hora, y cuando entre dos vueltas el hospital le daba esa hora a otro paciente (la cita viva de la foto anterior desaparecía y en su lugar había otra de otro documento) la clave seguía en las dos fotos con el mismo estado y no salía ningún evento. AgenIA seguía con la cita vieja viva y le mandaba el recordatorio. Si el paciente la cancelaba, el agente no borraba nada («esa hora es de otro paciente») y abría `CANCELACION_NO_APLICADA`. Así pasó el 23-dic con dos citas del asistente del Dr. Cárdenas (RU70) y el 17-dic con una de la agenda 77; los tres casos vencieron en la Bandeja sin que nadie los atendiera. Además, la asistencia se emparejaba solo por el cupo y podía anotársele a la cita vieja la atención de la otra persona. Ahora:
  - **Cuándo cuenta como cambio de paciente:** la fila anterior estaba viva (estado 0) y los dos documentos son de verdad (`documentoComparable`: el HIS tiene historias de relleno «0», «0000») y distintos sin ceros a la izquierda.
  - **Qué manda el agente:** la cancelación de la vieja (`cancelReason` «El hospital dio esa hora a otro paciente», marca `otroPacienteEnLaHora` en el contrato de `packages/shared/src/mirror-protocol.ts`), el alta de la nueva y, si la nueva ya llega con desenlace, su asistencia con la marca. Van en ese orden, después de las altas de la vuelta: si la cita vieja se trasladó a otra hora, su alta allá llega primero y el aviso dice el cambio. Una cita propia que desaparece de su hora porque se la dieron a otro también cuenta para `esNuestraTrasladada` (`seFueDeSuHora`).
  - **Cuándo no se manda nada (como antes):** la nueva la escribió el agente (AgenIA ya sabía que la vieja no estaba), o el nombre de los dos documentos en `PACIENTES` es el de la misma persona. En ese segundo caso es una corrección del documento (`descartarCorreccionesDeDocumento`: todas las palabras del nombre más corto, al menos dos, están en el otro). Si los nombres no se pueden leer, sale igual.
  - **Si el paciente anterior sigue en la hora ya atendido o como no asistió**, con otra cita encima, solo sale su asistencia con la marca. Antes se perdía. La nueva no entra porque AgenIA guarda una sola cita vigente por cupo.
  - **Qué hace el servidor con la marca:** cancela o anota la asistencia solo si la cita vigente del cupo es del paciente del evento (`esDelPaciente`: `PatientProfile.cedula` contra `patientDocument`, solo dígitos y sin ceros a la izquierda, los dos válidos). Si no, `SKIPPED` y no toca nada. En la cancelación no libera el cupo ni avisa a la lista de espera, porque la hora sigue ocupada en el hospital y el alta que viene detrás monta la cita nueva sobre el cupo cerrado. La cita queda con `metaLog.otroPacienteEnLaHora` y pasa por el aviso de siempre al paciente (`alCancelarElHospital`). Sin la marca, todo sigue igual.
  - **Asistencia en una hora que ya cambió de dueño:** una asistencia con otro documento que el de la foto anterior (la anterior ya atendida) también lleva la marca.
  - **Despliegue:** requiere desplegar la API y actualizar el agente en el servidor del hospital. Con un agente anterior no cambia nada. Con la API anterior, la marca se ignora y la cancelación se aplica como cualquier otra.

### 5.4 Interruptores y candado de la base

Con espejo, «Agendar», «Cancelar» y «Cambiar fecha» (Configuración) mandan en todo: encendidos, la operación se hace por el asistente y por el panel y llega al hospital; apagados, no se puede hacer en AgenIA y la base de datos la rechaza venga de donde venga (disparador `fn_interruptores_del_hospital`, error `AGENIA_OPERACION_APAGADA:<operación>`); también rechaza tocar citas cuya hora ya pasó (`CITA_PASADA`) y las de fuera del alcance (`FUERA_DE_ALCANCE`), salvo cancelar o mover desde su cupo una cita que agendó el asistente aunque su servicio ya esté inactivo (2026-11-09, §3.11; el cupo nuevo siempre tiene que ser de un servicio activo). El antiguo «envío al hospital» (`pushEnabled`) ya no decide nada. Lo que viene del hospital siempre entra. Regla pura en `packages/shared/src/compuerta-his.ts`; cada cambio de interruptor queda en la auditoría del espejo.

### 5.5 Vigilante y Bandeja de sincronización

Cada 2 minutos un vigilante busca citas confirmadas por AgenIA que no llegaron al hospital (más de 10 minutos en cola, o rendidas) y otros problemas, y los deja como excepciones en la Bandeja con gravedad según la cercanía de la cita (crítica a menos de 4 horas). Puede avisar por WhatsApp a la lista de avisos con la plantilla «Aviso al agendador» (sin datos del paciente), con hasta 2 recordatorios si nadie toma la excepción en 30 minutos. Las excepciones se cierran solas cuando el problema desaparece (un aviso de inasistencia, una cita para revisar o un pedido de cancelar sin confirmar, cuando la cita se cancela o cambia de hora; el aviso de inasistencia y el pedido de cancelar, también cuando la cita queda como asistida); las que nadie tomó se cierran cuando ya pasó el día de su cita (2026-11-27, `cerrarLasQueYaPasaron` en `mirror-watchdog.service.ts`, regla `yaPasoElDiaDeLaCita` y nota `cierrePorDiaPasado` en `packages/shared/src/sync-watch.ts`: el día cuenta en la zona de la clínica; si el paciente asistió ese día —a la cita del caso, a `meta.nuevaCitaId`/`informadaCitaId` o a otra suya de ese día— queda `AUTO_RESUELTA`, y si no, `VENCIDA` con la nota; compare-and-set sobre `updatedAt`). Ese día, 10 de los 23 casos abiertos eran de citas de días anteriores, y 5 de esos pacientes ya habían asistido a la cita nueva que les dio el hospital. Las que alguien tomó (`EN_REVISION`) vencen cuando la cita pasó hace más de 7 días y nadie las movió (`debeVencer`).

**Cita que el hospital no registró** (2026-10-29): cuando `AltasNoRegistradasService` anula una cita del chat que el hospital no registró (§3.3), su caso `CITA_NO_ENTREGADA` queda abierto con `meta.noRegistrada` y la línea de historial `NO_REGISTRADA` («El hospital no la registró: AgenIA la anuló y le avisó al paciente»); el vigilante ya no lo cierra solo (antes habría dicho «El envío ya llegó al hospital», porque el envío queda cerrado). Si el caso aún no existía, se abre ya marcado. Lo cierra una persona, después de registrarla a mano o de decidir no hacerlo.

**Cuándo se avisa** (2026-11-02, `docs/PLAN_AVISOS_AGENDADORES.md` §8): por clínica, `HospitalMirrorConfig.alertsOutsideHours` (`true` = a cualquier hora, el valor de siempre) y el horario laboral `alertsHoursFromMin`–`alertsHoursToMin` (minutos desde la medianoche de la clínica, 420–1020 por defecto), en Configuración › Hospital (espejo) › Avisos a los agendadores. Con «Solo en horario laboral», `MirrorAlertService.avisarGrupo` comprueba `puedeAvisarAhora` (`packages/shared/src/horario-avisos.ts`: lunes a sábado, desde incluido y hasta excluido, nunca domingos ni festivos de Colombia, en la zona de la clínica) después del interruptor y antes de leer la lista; fuera del horario devuelve `FUERA_DE_HORARIO` sin reclamar ni enviar, y el vigilante no lo trata como falla (ni abre ni cierra alertas técnicas). El aviso o el recordatorio pendiente sale en la primera vuelta del horario si el caso sigue abierto y la cita no ha pasado. «Probar» no mira el horario. La bitácora del espejo (`ALERT_SETTINGS_CHANGE`) dice el horario nuevo y el anterior cuando cambia.

**A quién se avisa: una lista** (2026-11-02, `docs/PLAN_AVISOS_AGENDADORES.md`). Los avisos van a `SyncAlertRecipient`, no a un número: una fila por persona, un usuario de la clínica (ORG_ADMIN o BOOKING_AGENT, `userId` con borrado en cascada) o un número suelto con `label`; `phone` en dígitos con el 57; `mode` `AVISOS` (aviso y recordatorios) o `SOLO_RECORDATORIOS` (el respaldo de antes); `syncAlerts` y `patientRequestAlerts`; `isActive` (pausa). Únicos por clínica y celular, y por clínica y usuario; tope de 15 activos (`MAX_DESTINATARIOS_AVISO`). Las reglas viven en `packages/shared/src/avisos-destinatarios.ts` y las usan la API y el panel: `destinatariosDelLote` (el primer aviso solo a `AVISOS`; los recordatorios a los dos modos), `repartirLote` (un agendador acotado a EPS o médico recibe solo lo suyo, con `citaFueraDeAlcance`, la regla de la bandeja; lo que no le cabe a nadie va a todos), `hayQuienRecibaElAviso` (sin nadie en `AVISOS` para ese aviso, `SIN_DESTINO` y no se reclama nada) y `problemaDeCobertura` (el panel no deja guardar «Solo recordatorios» sin alguien que reciba el primer aviso). `MirrorAlertService.enviarLote` reclama cada excepción como antes y manda UN mensaje por persona con su propio resumen; una excepción que le llegó a al menos una persona queda `AVISADA`/`RECORDADA` con los NOMBRES en el historial («Aviso por WhatsApp a Karen Muñoz y Ana García. No le salió a …»), y si no le llegó a nadie se devuelve. Cada fila guarda su último envío (`lastSentAt`, `lastWamid`, cuyo estado sale de `WhatsappMessageLog`) o su último rechazo (`lastError` explicado por `explicarFalloDeEnvio`, `lastErrorAt`). Si a una persona no le sale, el vigilante abre una alerta técnica `AVISO_AGENDADOR_NO_SALE` con su propia clave (`espejo:aviso-destinatario:<org>:<id>`, número enmascarado), la cierra cuando le vuelve a salir y cierra las de quien salió de la lista o quedó en pausa. «Probar» (`POST /sync-alerts/recipients/:id/test`, fuera de `/mirror` porque el proxy publica `/api/mirror*`; solo ORG_ADMIN, persona buscada dentro de su clínica) manda la plantilla del aviso con `parametrosPruebaAviso`, como mucho una vez cada 5 minutos por persona (compare-and-set sobre `lastTestAt`), y deja `ALERT_TEST` en `SyncAudit`; guardar la lista deja `ALERT_SETTINGS_CHANGE` con altas, cambios y bajas y los números enmascarados. Cambiar el número de una fila borra su historial de envíos. La migración `20261102120000_destinatarios_avisos` copió `HospitalMirrorConfig.agendadorWhatsapp` como «Configurado antes» y el respaldo como «Respaldo (configurado antes)» en `SOLO_RECORDATORIOS` (unido al agendador cuyo `AgentProfile.phone` coincida, si es uno solo); esas dos columnas quedan sin uso. Desde ese día la primera variable de `SYNC_EXCEPTION_ALERT` es solo el número: la plantilla aprobada dice «{{1}} cita(s)» y el mensaje salía «1 cita cita(s)».

**Avisos de pedidos de pacientes** (2026-10-27). `CANCELACION_SIN_CONFIRMAR` y `AVISO_INASISTENCIA` (`TIPOS_CON_AVISO_PACIENTE`) también se avisan, a la misma lista (a quienes marcaron `patientRequestAlerts`) y con las mismas reglas (una vez por gravedad, recordatorios, compare-and-set), pero solo con la cita a `urgenciaAltaHoras` (24) o menos y con su propia plantilla, `PATIENT_REQUEST_ALERT` («Aviso al agendador (pedidos de pacientes)»: cuántos casos, la cita más próxima y qué pidió, sin datos del paciente; `parametrosPlantillaAvisoPaciente`), porque el texto aprobado de `SYNC_EXCEPTION_ALERT` dice que las citas no llegaron al hospital. `MirrorAlertService.avisarPedidosDePacientes` corre en cada vuelta después del otro aviso, y si no sale avisa al grupo técnico con su propia clave (`espejo:aviso-pedidos-pacientes:<org>`). Como estos casos no se re-encuentran en cada vuelta, el vigilante les sube la gravedad por cercanía (`MirrorExceptionsService.escalar`): así el aviso vuelve a salir a 4 horas. Y se cierran solos si `attendanceStatus` queda `ATTENDED` (la asistencia la reporta el hospital o el personal; la cita sigue `SCHEDULED`): el 26 de octubre un pedido de cancelar quedó abierto aunque la paciente asistió. Desde el 28 de octubre también con `NO_SHOW` («El paciente no asistió, como había avisado.» o «…; la cita ya pasó.»): dos casos del 23 y el 26 seguían abiertos días después de que el paciente no fue. «Revisar una cita agendada por el asistente» no se cierra por la asistencia. La Bandeja dice si este aviso sale (`EstadoAvisos.razonPacientes`). El 26 de octubre otro pedido de cancelar se abrió hora y media antes de la cita, nadie lo vio y el cupo se perdió.

**Escribirle al paciente desde un caso** (2026-10-29). En los casos con cita y paciente (`ExcepcionVista.escribirAlPaciente`: quien puede trabajar la Bandeja, también con el caso cerrado), el botón «Escribir al paciente» abre un cuadro con tres textos sugeridos que se editan antes de enviar (`apps/api/src/chatbot/mensaje-al-paciente.ts`: cita cancelada con disculpas —con el que abre en una cita que no llegó al hospital, un conflicto o una cancelación del hospital—, la cita sigue en pie, o solo el saludo; en «usted», con el nombre, el servicio, la fecha, el médico y el teléfono de la clínica). El panel comprueba que el caso sea de la clínica y del alcance del agente (`cargarAlcanzable`) y toma la cita del caso, nunca del navegador (`apps/web/lib/bandeja/mensaje-paciente.ts`); la API (`GET /chatbot/outbound/cita/:id` y `POST /chatbot/outbound/cita`, solo por la red interna; `MensajeAlPacienteService`) elige el destino con la regla del aviso de cancelación del hospital (§5.3): el de siempre, los números que escribieron por esa cita (en la Caja Negra, con su `appointmentId`) y los de la ficha, el primero con la ventana de 24 horas abierta (`serviceWindowEndsAt`, que también dice hasta cuándo). Fuera de la ventana no envía (Meta lo rechazaría después de aceptarlo) y tampoco con un caso `TELEFONO_EQUIVOCADO` abierto; por Telegram siempre. El envío va como mensaje manual de la cita (`MANUAL` en el libro de mensajes), queda en la conversación del paciente (`InteractionLog` `OUTBOUND`, `tipo: MENSAJE_DEL_PERSONAL`), en el historial del caso (`MENSAJE_AL_PACIENTE`, «Por WhatsApp al •••9051», sin el texto) y en la Actividad de usuarios (`PATIENT_MESSAGE_SENT`, sin el texto). No cambia la cita ni el estado del caso. El botón «Contactar» de Agendamiento no revisa la ventana: escribe al teléfono de la ficha.

**Pedidos de cancelar sin el SÍ** (2026-10-26; regla en `apps/api/src/mirror/cancelar-sin-confirmar.ts`): en cada vuelta el vigilante lee en la Caja Negra (`InteractionLog`) de los últimos 3 días los números a los que el asistente les preguntó si cancelaba una cita (pasos `CANCELAR_OFRECIDO`, `CANCELAR_ELEGIR_CITA`, `CANCEL_SHOWING_SINGLE` y `CANCEL_APPOINTMENT_SELECTED`). Si el último ofrecimiento tiene más de una hora (`SESSION_TTL`: después el SÍ ya no cancela) y después no hubo un NO, una cancelación (o su espera del hospital), un cambio de fecha ni la confirmación de asistencia a esa cita, abre `CANCELACION_SIN_CONFIRMAR` por cada cita que siga vigente y no haya pasado (clave `cancelar-sin-confirmar:<cita>`, gravedad por la cercanía de la cita, con lo que escribió al pedirlo y hasta tres mensajes de después). Se le avisa al agendador por WhatsApp cuando a la cita le faltan 24 horas o menos (ver arriba). Un caso que alguien cerró, o que el sistema cerró porque la cita se canceló o se movió, no se vuelve a abrir; uno abierto se refresca y sube de gravedad. Un fallo de esta lectura no detiene el resto de la vuelta.

**Médicos nuevos del hospital** (`apps/api/src/mirror/medicos-nuevos.service.ts`, reglas en `packages/shared/src/medico-nuevo-his.ts`): antes de comparar, la reconciliación busca en la foto del agente los médicos sin homologar con citas próximas de un servicio activo. Cada uno abre `MEDICO_SIN_HOMOLOGAR` (clave `medico-sin-homologar:<código>`), con el botón «Crear y homologar» para el administrador (`POST /his-doctors/onboard`, fuera de `/mirror` para que el proxy no lo publique). Con `HospitalMirrorConfig.autoHomologateDoctors` (apagado de fábrica), los que cumplen todas las reglas los crea y homologa sola, con `autoHomologateWhatsappOn` para su WhatsApp, y deja `MEDICO_AGREGADO_AUTO`. Las reglas: sin bloqueos (cédula presente y única en el catálogo, sin otro médico de AgenIA con esa cédula ya homologado con otro código) para el botón; además sin advertencias (cargo de médico, servicio principal activo, activo en el hospital) para hacerlo sola. El alta es la de `homologar.ts`: correo de marcador, contraseña aleatoria que nadie conoce, servicio principal, `SET LOCAL agenia.sync_origin = 'MIRROR'` (el evento nace entregado y no vuelve al hospital) y `SyncAudit CONFIG DOCTOR_HOMOLOGATED`. Como va antes de la comparación, un médico agregado solo trae sus citas en esa misma vuelta; uno creado con el botón, en la siguiente.

### 5.6 Consultas en vivo al HIS

- **Desde el Rastreo** («Consultar el HIS ahora»): pregunta al hospital por un paciente o un cupo y recalcula el veredicto. Se enciende por clínica (`lookupEnabled`, sin pantalla) después de medir su costo en el hospital.
- **Desde el asistente** («¿qué citas tengo?» con citas que solo tiene el hospital): `botLookupMode` OFF / SHADOW / ON, sin pantalla.

### 5.7 Avisos masivos

Solo para las clínicas con el driver `cnt-sanvicente-anserma`: avisar por WhatsApp, paciente por paciente, a quienes tienen cita el día de un especialista (cancelación o recordatorio de antemano). La lista se trae del hospital o de una hoja de cálculo; no cancela nada en el hospital. Detalle: `docs/drivers/cnt-sanvicente-anserma/PLAN_AVISOS_MASIVOS.md`.

### 5.8 Resumen de la atención: lectura en sombra (2026-11-01)

Primera fase de `docs/PLAN_RESUMEN_ATENCION.md`. AgenIA lee del hospital las historias clínicas terminadas (diagnósticos, fórmula, órdenes de exámenes, remisiones, incapacidades, interconsultas, indicaciones y los campos de la plantilla que se eligieron) y las guarda. **No le envía nada a ningún paciente**: el envío y los documentos en PDF e imagen son fases siguientes. Solo existe para el driver `cnt-sanvicente-anserma`.

- **Interruptores** (`HospitalMirrorConfig.resumenAtencion`, JSON; reglas en `@agenia/shared` `resumen-atencion.ts`): «Leer del hospital», «Enviar», cada canal (WhatsApp, Telegram, correo) y una matriz servicio × canal. Un servicio que está en la matriz se lee, y sus canales encendidos se envían. Lo que falta o no se entiende cuenta como apagado, y al desplegar todo nace apagado (columna vacía). La pantalla `/dashboard/espejo/resumen-atencion` (solo Administrador; `apps/web/app/actions/resumen-atencion.ts`) cambia la lectura (`aplicarCambioDeLectura`: «Leer del hospital», los servicios que se leen y la calma), que nunca toca el envío; el envío, el contenido y el encabezado tienen sus propios cambios (ver «Panel», «Contenido y horario» y «Vista previa del personal»). Cada cambio deja `ATTENTION_SUMMARY_CONFIG_CHANGED` en la Actividad de usuarios.
- **Agente** (`syncAttentionSummaries` en `apps/mirror-agent/src/core/engine.ts`, su propio bucle cada 5 min, `MIRROR_ATTENTION_SUMMARY_INTERVAL_MS`): primero pregunta a la API si debe leer (`GET /mirror/attention-summaries/state`). Si la respuesta es no, no toca el HIS. Si es sí, busca las historias guardadas hace más de la calma (120 min por defecto, de 10 a 1440; en Anserma 15 desde el 2026-11-27, a pedido del hospital), para no leer una historia que el médico todavía corrige, y las lee en lotes de hasta 50 (`POST /mirror/attention-summaries`). Un agente sin esta capacidad la salta (`isAttentionSummaryCapable`).
- **Qué cuenta como terminada** (driver, `drivers/cnt-sanvicente-anserma/resumen-atencion.ts`): estado CON, ambulatoria (sin ingreso), de un servicio de la matriz y con la calma cumplida. El cursor es el número de la historia (`NU_NUME_HICL`, crece con la fecha) y se guarda en su propia columna (`resumenAtencionCursor`), que solo escribe el agente y que solo avanza. La primera vez arranca 6 horas atrás y no lee nada viejo. No se lee la dosis estructurada (`DE_DOSIS_HMED`, D19), ni el texto de la remisión (`TX_CASO_HREM`, solo si tiene texto, D24), ni los ítems anulados. Las fechas del HIS son hora de Bogotá y se convierten a UTC.
- **API** (`MirrorAttentionSummaryService`): con la lectura apagada responde 403 y no guarda nada. También rechaza un servicio que no está en la matriz. Guarda el resumen **cifrado** (`AttentionSummary`, llave clínica + historia). Si el contenido es el mismo, no hace nada; si cambió, sube la versión; un resumen ya caducado no revive. Liga al paciente por la cédula sin ceros a la izquierda, solo si hay uno. Los registros nunca llevan el contenido.
- **Revisión contra el HIS (cierre de la Fase 1, 2026-11-01)**: la misma pantalla lista los últimos 40 resúmenes, solo con datos de control. **Buscador** (2026-11-26, `buscarResumenesAction`): por la cédula (`normalizeDocumento`, con y sin ceros a la izquierda contra `PatientProfile.cedula`, y entonces `AttentionSummary.patientProfileId`) o por el número de la consulta (`hisKey`, que es `NU_NUME_HICL`, el número de la fila de `HISTORIACLINICA`; no `NU_HIST_PAC`, la historia del paciente, que en Anserma es su documento), hasta 50, de la más reciente; los mismos datos de control. El documento de un paciente que AgenIA no conoce solo está dentro del contenido cifrado, así que por cédula no aparece. Una búsqueda que encuentra a un paciente deja `ATTENTION_SUMMARY_SEARCHED` en la Actividad con el documento enmascarado. La columna dice «Consulta» (antes «Historia», que se confundía con la historia del paciente; también en Envíos de documentos). «Abrir» llama a `GET /attention-summaries/:id`, que está fuera de `/mirror` porque el proxy deja salir `/api/mirror*` a internet; la web lo llama por la red interna con la sesión. Solo pasa el Administrador, y solo para resúmenes de su clínica (`AttentionSummaryReviewController`). La API descifra, porque la llave está solo allá, y anota `ATTENTION_SUMMARY_VIEWED` en la bitácora del sistema con el número de la historia, sin el contenido. «Correcto» o «Con error» (este exige decir qué está mal; `validarRevision`) se guarda en `AttentionSummary.reviewResult/reviewNote/reviewedAt/reviewedByUserId`, solo si el contenido sigue guardado, y deja `ATTENTION_SUMMARY_REVIEWED` en la Actividad sin la nota. La meta para cerrar la Fase 1 es 20 revisados sin errores (`LIMITES_RESUMEN_ATENCION.revisionesParaCerrar`).
- **Medición de la carga en el HIS**: en cada vuelta con la lectura encendida, el agente mide la consulta que busca las historias terminadas y las que las leen, y lo manda con el lote (`medicion`). Si no hay nada nuevo, sube un lote vacío solo para eso. La API guarda las últimas 288 vueltas (un día) en `HospitalMirrorConfig.resumenAtencionMedicion`, que solo escribe el agente. Una medición rota no se guarda, pero no frena el lote, y un agente anterior no la manda. El panel muestra la mediana y el máximo (`resumirMediciones`).
- **Documentos en PDF e imagen (Fase 2, 2026-11-01)**: `apps/api/src/attention-summary/documentos/`. Las reglas compartidas están en `@agenia/shared` `resumen-documentos.ts`: qué documentos salen (`documentosDelResumen`), el texto del resumen (`contenidoDelResumen`), la cantidad en letras y el encabezado (`leerConfigDocumentos`, en `resumenAtencion.documentos`). El primer documento se titula «Historia clínica · Resumen de la atención» y su archivo es `Historia_clinica_<fecha>` (pedido del hospital, 2026-11-19); el PDF único del correo sigue siendo `Documentos_<fecha>`.
  - El maquetador (`plano.ts`) arma cada hoja carta como una lista de textos, líneas e imágenes con su posición.
  - El PDF (pdfkit, con texto real) y la imagen PNG a 200 ppp (1.700 × 2.200, @napi-rs/canvas) se dibujan de esa misma lista y con la misma letra (Noto Sans, licencia OFL, en `documentos/fuentes`, copiada al compilar por `nest-cli.json`). Por eso nunca dicen cosas distintas.
  - Cada hoja lleva la marca de agua «Copia para el paciente» (D21), el encabezado y el «Registro» del paciente como el papel del HIS. El pie lleva al médico, «Firmado electrónicamente por…» en texto (D22, sin la imagen de la firma), «Generado por … para el paciente» y «Hoja N de M».
  - Se generan al pedirlos y no se guardan. El PDF puede ir con clave (AES-256), para el correo de la Fase 3.
- **Vista previa del personal**: `GET /attention-summaries/:id/documents` y `…/documents/:doc?formato=pdf|png&hoja=N` (`ResumenDocumentosController`, solo Administrador, fuera de `/mirror`). Cada archivo deja `ATTENTION_SUMMARY_DOCUMENT_VIEWED`. La web los pide por `/dashboard/espejo/resumen-atencion/documento`. El encabezado se guarda con `updateDocumentosResumenAction` (`ATTENTION_SUMMARY_DOCUMENTS_CONFIG_CHANGED`).
- **Página del paciente** (`/resumen/<token>`, §6):
  - El enlace es un token de 128 bits. En `AttentionSummaryLink` solo queda su SHA-256. Vence a los 30 días, sin pasar del borrado del contenido.
  - Por ahora solo hay enlaces de PRUEBA, que genera el Administrador con `POST /attention-summaries/:id/test-links` (`ATTENTION_SUMMARY_TEST_LINK_CREATED`).
  - La API pública (`/public/attention-summaries/open|verify|content|document`, `ResumenEnlacesService`) pide la fecha de nacimiento del HIS (D4). Con 5 equivocadas, el enlace se bloquea una hora. Si el HIS no tiene la fecha, la página manda al hospital.
  - Con la fecha correcta da un acceso firmado de 30 minutos: HMAC con una llave derivada de `JWT_SECRET`, que no sirve como sesión del panel. La web lo guarda en la cookie `resumen_acceso`, limitada a ese enlace.
  - Cada apertura, verificación, vista y descarga queda en `AttentionSummaryAccess` con la IP y el navegador que reenvía la web, sin contenido. La migración es `20261101200000_resumen_atencion_enlaces`.
- **Envío por WhatsApp (Fase 4, 2026-11-01)**: `ResumenEnvioService` (cron cada 2 min, `apps/api/src/attention-summary`). Para cada clínica con «Enviar» encendido y dentro del horario (7 a 20 h por defecto, editable en el panel; `dentroDelHorario`), toma las atenciones `RECIBIDO` de las últimas 24 horas (`LIMITES_ENVIO_RESUMEN.horasParaAvisar`: encender no despacha lo viejo).
  - Lo sensible (D7, `motivoDeExclusion`; lista por defecto `EXCLUSIONES_POR_DEFECTO`, configurable en `resumenAtencion.exclusiones`) y la baja (`PatientProfile.summariesOptOut`) quedan `EXCLUIDO`, con el código que lo excluyó.
  - El número sale de `candidatosDeDestino` (D5, D6): el de la ficha, y luego, para un menor, el del acompañante, y el celular del HIS. Uno del HIS que AgenIA tiene a nombre de otro documento no se usa; con «el teléfono es de otra persona» abierto, tampoco el de la ficha. Sin ninguno, `SIN_CONTACTO`.
  - Los interruptores (`puedeEnviarPorCanal`) se leen en cada vuelta; si no dejan, la atención espera sin marcarse.
  - El aviso crea un `AttentionSummaryDelivery` (del destino, solo su SHA-256 y la forma enmascarada) y sale con la plantilla `ATTENTION_SUMMARY_READY` (nombre y fecha, y el botón de respuesta rápida con `payload` = `resumen:<id del envío>`). Si el paciente escribió en las últimas 24 horas (`wa_window:<clínica>:<número>`), sale en cambio un mensaje interactivo con el botón «Recibir documentos». Un aviso que falla se reintenta (ver «Reintentos y espera»).
  - Mientras no se apruebe el piloto, `aplicarCambioDeEnvio` solo deja encender «Enviar» con destinos en `modoPrueba.destinos`.
- **En el chat** (`ResumenChatService`): el asistente (`processIncomingMessageUnsafe`) le pasa primero los mensajes `button` (plantilla) e `interactive` (mensaje con botón), y después de la emergencia, el texto.
  - El botón solo abre algo si lo toca el número al que se envió.
  - Verificado = es el número de la ficha y ya le escribió al asistente desde ahí (D23); si no, pide la fecha de nacimiento (`resumen_fecha:<clínica>:<número>` en Redis, 30 min; 5 equivocadas bloquean el envío una hora).
  - Con la verificación, cada documento sale en PDF y una imagen por hoja, subidos a Meta (`ResumenWhatsappService`, libro de mensajes `DOCUMENT`/`IMAGE`/`INTERACTIVE` con `kind` `ATTENTION_SUMMARY`), más un enlace `PACIENTE` a la página si existe `PUBLIC_WEB_URL`.
  - «mis documentos» (`pideSusDocumentos`) busca el último envío a ese número en 30 días. Un texto que no es fecha suelta la espera y el asistente sigue igual.
- **Telegram (D26, Fase 4 segunda parte, 2026-11-01)**: si la ficha tiene `telegramChatId` sin `telegramBlockedAt` y el canal y el servicio lo permiten (modo prueba: `tg:<chat>` en la lista), el aviso sale por Telegram (`TelegramChannelService.sendTextConTeclado`) y no por WhatsApp.
  - Es un botón de teclado «Recibir mis documentos», no uno en línea: el bot de pacientes solo recibe `message` (`setWebhook` con `allowed_updates: ['message']`). Cambiarlo obligaría a reconectar cada bot. Al tocarlo, Telegram manda ese texto como mensaje y entra por `manejarTexto` (`pideSusDocumentos`).
  - El chat unido a la ficha cuenta como verificado (D23). Los documentos salen con `sendDocument` y las imágenes en álbumes de hasta 10 (`sendMediaGroup`, `sendPhoto` si es una), con `TelegramMessageType` `DOCUMENT`/`PHOTO`. El último mensaje quita el teclado.
  - Si Telegram falla (403: el paciente bloqueó el bot, que el canal marca en la ficha), el programador cae a WhatsApp en la misma vuelta.
- **Baja escrita**: «no quiero resúmenes» (`intencionDeResumenes`, frases fijas sin IA; va antes que la fecha pendiente) guarda `AttentionSummaryOptOut` con la huella del número o del chat y pone `summariesOptOut` en las fichas con ese número (por Telegram, solo por el chat). «activar resúmenes» lo deshace. El programador descarta los números con baja; si no queda ninguno, `EXCLUIDO`. La migración es `20261101230000_resumen_atencion_telegram_baja`.
- **Correo (Fase 3, 2026-11-01)**: `ResumenCorreoService`, por SMTP (nodemailer) con `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` y `MAIL_REPLY_TO` en `.env.production` (`apps/api/.env.example`). SMTP porque los tres proveedores de D12 lo aceptan: elegir uno es configuración.
  - Es una parte aparte de la mensajería (plan §3.6). Con el canal Correo encendido, cada atención no excluida, también las `ENVIADO` y `SIN_CONTACTO`, busca un correo: el del paciente, o para un menor primero el del acompañante (`correoDeDestino`). Descarta los de relleno (`resumenAtencion.correosDeRelleno`, por defecto los tres del hospital) y usuarios como «no@» o «notiene@» (`correoUtilizable`).
  - Sin correo utilizable, queda un envío `EMAIL` `NO_ENVIADO` (contado en el seguimiento, no listado) y no se vuelve a mirar.
  - El correo no lleva datos clínicos en el asunto ni en el cuerpo. Lleva el enlace `PACIENTE` a la página y un solo PDF con todos los documentos, cifrado (AES-256) con el número de documento sin ceros a la izquierda; el cuerpo dice cuál es la clave sin escribirla. El envío queda `DOCUMENTOS_ENVIADOS` o `FALLO` con el motivo.
  - «Enviar de prueba» a un correo del modo prueba lo manda completo. El panel avisa si la API no tiene SMTP (`GET /attention-summaries/settings/mail`).
  - Los rebotes dependen del proveedor (webhook): quedan para cuando se elija.
- **Panel**: «Enviar a pacientes», los canales WhatsApp, Telegram y Correo, sus columnas en la matriz (solo en servicios que se leen), los correos de relleno y los destinos del modo prueba (números, chats `tg:<chat>` y correos) (`updateEnvioResumenAction`, `ATTENTION_SUMMARY_CONFIG_CHANGED`). «Enviar de prueba» (`POST /attention-summaries/:id/test-send`, solo a números del modo prueba, `ATTENTION_SUMMARY_TEST_SEND`). «Seguimiento de envíos»: los últimos 30 envíos y las atenciones por estado, sin contenido ni números completos. La migración es `20261101220000_resumen_atencion_envio`.
- **Reintentos y espera (2026-11-02)**: la mensajería (aviso por Telegram o WhatsApp) y el correo son dos partes de cada atención, y cada una se decide por sus envíos `PACIENTE` (`tocaIntentar`, `@agenia/shared` `resumen-envio.ts`). Una parte que ya salió (`AVISO_ENVIADO` o `DOCUMENTOS_ENVIADOS`; en correo también `NO_ENVIADO`, sin correo utilizable) no se vuelve a mirar. Una que falló se reintenta hasta 3 veces con 30 minutos entre intentos (`LIMITES_ENVIO_RESUMEN.intentosEnvio`, `esperaEntreIntentosMinutos`), y esto se decide antes de descifrar. Si todas las partes pendientes de una atención esperan (canal o servicio apagado, modo prueba sin su destino), queda en Redis `resumen_espera:<id>` con la huella de los interruptores (`huellaDeInterruptores`) durante 30 minutos (`esperaReevaluarMinutos`), y en ese tiempo no se descifra otra vez. Un cambio en el panel cambia la huella y la atención se vuelve a mirar en la vuelta siguiente.
- **Reenvío desde ventanilla (2026-11-02)**: opción de menú «Envíos de documentos» (`ENVIOS_RESUMEN` en `packages/shared/src/menus.ts`, `/dashboard/espejo/resumen-atencion/envios`). La ven el Administrador y el Agente de Reservas, solo si el espejo es del driver de Anserma y `resumenAtencion` existe (`banderasDelEspejo(...).conResumen`; en la web `personalDeEnvios`, `apps/web/lib/resumen/acceso.ts`).
  - `listarEnviosAction` (`apps/web/app/actions/resumen-envios.ts`) lista las atenciones de los últimos 30 días, o las de un número de historia o una cédula (sin puntos ni ceros a la izquierda), hasta 40. Muestra el nombre y el documento enmascarados y los últimos 6 envíos de cada una, sin contenido.
  - «Reenviar» exige marcar la identidad verificada y llama a `POST /attention-summaries/:id/resend` (Administrador y Agente de Reservas) → `ResumenEnvioService.reenviar`. Aplica las mismas reglas que el envío automático: «Enviar» encendido, exclusiones D7, baja, interruptores y modo prueba (`puedeEnviarPorCanal`). Va por Telegram primero, si no por WhatsApp, y además por correo si está encendido. Los envíos quedan con `purpose` `REENVIO` y la bitácora con `ATTENTION_SUMMARY_RESENT`. Si nada sale, devuelve los motivos.
- **Contenido y horario (2026-11-02)**: «Contenido y horario» en el panel (`updateContenidoResumenAction` → `aplicarCambioDeContenido`). Edita las exclusiones D7 (CIE-10 como prefijo, `^[A-Z][0-9A-Z]{0,5}$`, que no puede quedar vacía; CUPS de 4 a 8 dígitos; palabras de servicio o especialidad; hasta 100 de cada una), el horario (`horario.desdeHora`/`hastaHora`, de 0 a 24, desde < hasta) y los campos de la plantilla (`camposPlantilla`, hasta 60; `null` vuelve a `CAMPOS_PLANTILLA_POR_DEFECTO`). Esa lista vive ahora en `@agenia/shared` `resumen-atencion.ts`, y el driver la reexporta como `CAMPOS_RESUMEN_POR_DEFECTO`. Cada cambio deja `ATTENTION_SUMMARY_CONFIG_CHANGED` con el antes y el después.
- **Cómo tomar el medicamento (D19)**: `comoTomarlo` (`resumen-documentos.ts`) usa la indicación tal como la escribió el médico. Si no hay indicación, usa la frecuencia del HIS solo con `resumenAtencion.documentos.frecuenciaDelHis` encendido (nace apagado, casilla en el encabezado de los documentos); si no, dice «Tómelo como se lo explicaron en la consulta». El driver ya manda la frecuencia como «cada 8 horas», y antes las plantillas le anteponían otro «cada».
- **Medición del piloto (2026-11-02; rehecha el 2026-11-11)**: «Cómo va el envío (últimos 30 días)» (`medicionDelPiloto` en `apps/web/app/actions/resumen-atencion.ts`) usa el mismo embudo que las estadísticas para compartir (`consultarEmbudoDelEnvio`, ver «Trazabilidad»), más las bajas vigentes (`AttentionSummaryOptOut` y fichas con `summariesOptOut`).
- **Trazabilidad de cada envío (2026-11-11)**: cada mensaje del flujo queda unido a su envío. `WhatsappMessageLog` y `TelegramMessageLog` tienen `attentionSummaryDeliveryId` (el aviso por plantilla `sendTemplate({ attentionSummaryDeliveryId })` o con botón, los textos, los PDF y las imágenes; `ResumenWhatsappService` y `TelegramChannelService` lo reciben en el contexto). `WhatsappMessageLog` guarda además `deliveredAt` y `readAt` (`WhatsappMessageLogService.applyStatus` → `anotarHoras`): el estado solo avanza, pero las horas se anotan aunque Meta mande los webhooks en desorden; un «leído» deja la hora de entrega si no la había y un «entregado» que llega tarde la corrige a la más temprana. `AttentionSummaryDelivery` guarda `requestedAt` (primera vez que el paciente pidió los documentos, en `ResumenChatService.iniciar`) y `verifiedAt` (primera verificación, en `entregar`). `apps/web/lib/resumen/trazabilidad.ts`: `trazaDeEnvios` (por envío: cómo salió el aviso, enviado, entregado y leído con su hora o el error de Meta; pidió; verificado; documentos; archivos enviados, entregados, vistos y fallidos) y `consultarEmbudoDelEnvio` (por período, sin `PRUEBA` ni `NO_ENVIADO`: consultas leídas y su estado, avisos por canal y reenvíos, avisos que no salieron, entregados, leídos, fallidos y sin confirmar en WhatsApp, pidieron, verificados, recibieron, archivos, páginas abiertas con enlaces `PACIENTE` y bajas del período, y por día). Telegram solo informa si aceptó el mensaje y el correo, que el servidor lo aceptó: no hay entregado ni leído. Los mensajes anteriores al 2026-11-11 no tienen envío ni horas. Migración `20261111120000_resumen_trazabilidad` (solo agrega columnas e índices).
- **«Envíos de documentos» con el recorrido y el registro (2026-11-11)**: cada envío muestra su recorrido (`lineasDelEnvio`, `apps/web/lib/resumen/registro-envios.ts`) y cada atención, las visitas y descargas de su página. «Descargar registro (Excel)» (`exportarEnviosAction`): las atenciones recibidas entre dos días de la zona de la clínica (hasta 92 días y 5.000 atenciones), una fila por envío con cada hora y la atención sin envíos con su motivo (`filasDelRegistro`); nombres, documentos y destinos enmascarados; queda en la Actividad de usuarios como `DATA_EXPORTED` (`ENVIOS_RESUMEN`).
- **Piloto (2026-11-11)**: `resumenAtencion.piloto` (`{ aprobado, desdeIso }`). Sin aprobar, `aplicarCambioDeEnvio` no deja «Enviar» sin números del equipo y `puedeEnviarPorCanal` devuelve `PILOTO_SIN_APROBAR` si la lista está vacía (una configuración rota o escrita a mano no le envía a nadie). Aprobado, la lista vacía deja salir el aviso a los pacientes de los servicios y canales encendidos; con números, sigue el modo prueba. `aprobarPilotoResumenAction` (solo Administrador) exige escribir `FRASE_APROBAR_PILOTO` («ENVIAR A PACIENTES») y anota `ATTENTION_SUMMARY_PILOT_APPROVED`; quitarla (`ATTENTION_SUMMARY_PILOT_REVOKED`) no pide frase y, sin números del equipo, apaga «Enviar» en el mismo cambio.
- **Textos de copia informativa (2026-11-11)**: tras las respuestas del hospital (D18, D21; plan §8.9), el mensaje final del chat, el pie del resumen y la página del paciente ya no invitan a mostrar los documentos en la farmacia: dicen que son una copia informativa y que para reclamar se siguen las indicaciones del hospital y de la EPS.
- **PDF con clave (2026-11-19)**: a pedido del administrador, todo PDF que recibe el paciente va cifrado (AES-256, como el del correo) con `claveDelPaciente` (`resumen-documentos.service.ts`): su número de documento sin puntos ni ceros a la izquierda (`documentoSinCerosIniciales(normalizeDocumento(...))`). Es la misma clave del correo, que ahora la toma de ahí. Aplica a los PDF del chat (WhatsApp y Telegram, `ResumenChatService.entregar`) y a los que se descargan de la página (`ResumenEnlacesService.archivo` → `ResumenDocumentosService.archivo(..., clave)`). La vista previa del personal va sin clave. Las imágenes por hoja siguen saliendo, sin clave: el administrador lo eligió así, sabiendo que quien tenga el celular las ve. `TEXTOS_RESUMEN.enviando` dice la clave sin escribirla, y la página del paciente también. Sin documento en el HIS, el PDF sale sin clave. **Clave más fácil de acertar (2026-11-27):** en una prueba se escribió el número que el PDF rotulaba «Historia», que era el de la consulta (`NU_NUME_HICL`). En el HIS «historia» es el documento (`NU_HIST_PAC` = `NU_DOCU_PAC` en el 100 % de los pacientes), así que el hospital vio dos números que no coincidían. El encabezado de cada documento (`plantillas.ts`) dice ahora «N.º de consulta». `comoEsLaClave` (`resumen-textos.ts`) arma la frase del chat, del correo (`CORREO_RESUMEN`, `finClave`) y de la página (`ContenidoParaElPaciente.clave`): «el número de documento del paciente, sin la sigla (CC, TI…), sin puntos y sin espacios; termina en 381». Los 3 últimos caracteres salen de `finDeLaClave`; no debilitan nada, porque el documento completo va a la vista en las imágenes, que salen sin clave. `claveDelPaciente` conserva las letras de un documento que las tenga, en mayúscula (1 de 1.048 en Anserma; antes quedaban solo los dígitos), y uno sin letras ni dígitos sale sin clave (antes, «0»). El cifrado es AES-256 de pdfkit (revisión 5): con la clave exacta abre en pdfium (Chrome y los visores de Android), MuPDF, qpdf, pypdf y PDFKit de Apple.
- **Relectura (D10, 2026-11-19)**: el agente leía cada historia una sola vez, a las 2 horas. Ahora `GET /mirror/attention-summaries/state` trae `releer`: hasta 10 historias por vuelta leídas por primera vez hace más de 24 horas (`receivedAt`), de los últimos 7 días, con contenido, de un servicio que se lee y sin `rereadAt` (`LIMITES_RESUMEN_ATENCION.relecturaHoras`, `relecturaHastaDias`, `maxRelecturaPorVuelta`). Después de subir las nuevas, el agente las lee y las sube aparte con `releidos` (sin medición). La API marca `AttentionSummary.rereadAt` en todas las de `releidos`, aunque el HIS ya no devuelva alguna, así que cada historia se relee una sola vez. Un agente anterior no mira `releer` y no pasa nada.
- **Qué cuenta como cambio (2026-11-19)**: `contentHash` es ahora la huella del contenido clínico (`huellaClinica` → `contenidoClinicoDelResumen` en `@agenia/shared`): sin el celular ni el correo del paciente o del acompañante, y sin `entregado` de cada medicamento, que no sale en ningún documento. Así, al releer, un celular nuevo o una entrega en farmacia no suben la versión. Si la versión nueva cae en las exclusiones D7 (`motivoDeExclusion`), la atención pasa a `EXCLUIDO` («Al releer la historia: …»), y `ResumenChatService` («Los documentos de esa consulta no se pueden enviar por este medio…») y la página del paciente ya no la entregan con un envío o un enlace que no sea de `PRUEBA`.
- **Alertas técnicas del envío (2026-11-19)**: categoría nueva «Documentos de la consulta» (`RESUMEN_ATENCION`) con cuatro tipos, una clave por clínica cada uno. `ResumenVigiaService` (cada 5 min) abre `RESUMEN_LECTURA_DETENIDA` cuando «Leer del hospital» está encendido y no hay una vuelta medida en 30 min (`lecturaDetenida`; si nunca hubo una, cuenta desde que la API vio la lectura encendida, `resumen_leer_visto:<clínica>` en Redis). La alerta trae el último latido y `HospitalMirrorConfig.resumenAtencionError`, el último error del bucle que el agente manda en su latido (`attentionSummaryError`, `anotarResultadoDelResumen`). El mismo vigía abre `RESUMEN_NO_ENTREGADOS` cuando, de los avisos de WhatsApp a pacientes de las últimas 24 h que ya tuvieron 1 h, con 10 o más, se entregó menos del 70 % (`entregaBajaDeAvisos`), con los errores de Meta más comunes. `ResumenEnvioService` abre `RESUMEN_AVISOS_FALLIDOS` (una vuelta con ≥ 3 fallos y ningún aviso ni correo que salga; se resuelve con el primero que salga) y `RESUMEN_PLANTILLA_FALLA` (`fallaDePlantilla`: sin registrar, sin las 2 variables, o los códigos de plantilla de Meta 132000, 132001, 132005, 132007, 132012, 132015 y 132016; se resuelve con la primera plantilla que salga). Operación: `docs/ALERTAS_TECNICAS.md` §2.
- **«Solo a quienes no les llegó» (2026-11-19)**: `porQueNoLlego` (`apps/web/lib/resumen/registro-envios.ts`) dice por qué no le llegó el aviso, o `null` si le llegó, no se le envía a propósito o se le está intentando. Cuentan `SIN_CONTACTO`, el aviso que Meta no entregó o que no salió, y el aviso sin confirmar en 24 horas (`HORAS_SIN_CONFIRMAR`). Solo cuentan los envíos automáticos y los reenvíos por WhatsApp o Telegram, y basta uno que llegue. Cada atención lo trae en `noLlego`. `listarEnviosAction(consulta, soloNoLlegaron)` revisa hasta 3.000 atenciones de los 30 días y muestra las primeras 40 que no llegaron; `exportarEnviosAction(desde, hasta, soloNoLlegaron)` filtra el registro, que tiene la columna nueva «Por qué no le llegó», y la Actividad de usuarios lo anota. **Motivo sin repetir (2026-12-27):** sin ningún celular, la API guarda en `statusReason` «Sin un celular utilizable», que es el estado `SIN_CONTACTO` dicho otra vez; `motivoDeLaAtencion` (mismo archivo) lo descarta, en la lista, en «No le llegó» y en la columna «Motivo» del Excel, y deja los motivos propios («El celular del HIS es de otro paciente en AgenIA»). La API no cambió: sirve también para las consultas que ya están guardadas así.
- **Prioridad de la remisión (2026-11-19)**: `resumenAtencion.documentos.prioridadesRemision` (`{ '0'…'3': nombre | null }`, máximo 40 letras) se edita en el «Encabezado de los documentos» y queda en la Actividad. `textoPrioridadRemision` la traduce en la remisión; sin nombre, la fila «Prioridad» no sale (antes salía el código suelto de `TX_PRIO_HREM`). El catálogo lo confirma E7.
- **Aviso dentro de la ventana igual a la plantilla (2026-11-19)**: `TEXTOS_RESUMEN.avisoEnVentana(nombre, fecha, hospital, botón)` repite el texto de `documentos_consulta`, aprobada en Meta, con el nombre de la clínica y su artículo (`conArticulo`). Por WhatsApp lleva el pie «Para no recibirlos más, escriba «no quiero resúmenes»» (`PIE_BAJA_RESUMEN`, `footer` del mensaje con botón) y el botón «Recibir documentos» (20 letras); por Telegram, «Recibir mis documentos» y el pie al final del texto.
- **HIS falso del repo (2026-11-02)**: `apps/mirror-agent/local-his-mock/historia-clinica.sql` agrega las tablas de la historia con sus tipos reales y seis historias de prueba (E1-E6). `setup.ts` le da a `agenia_sync`, columna por columna, exactamente la lista del bloque P-7 de `sql/HISTORIA_CLINICA_PRUEBAS_SOLO_LECTURA.sql`, que es el texto de los permisos que se le pide a TI. `probar-resumen.ts` corre el lector como `agenia_sync` y revisa qué toma y qué no sube. Así apareció que P-7 no pedía `DATOS_PLANTILLA_DATE`, que el agente lee en cada vuelta: con esos permisos no se habría armado ningún resumen. Ya está en la lista. El setup también crea los placeholders `CITAS_DISPONIBLES`, `AUDITOR` y `PA_Ins_AUDITOR` y una copia `ESEHSVP`, que `AGENIA_SYNC_SETUP.sql` necesita para correr entero.
- **Retención (D11)**: la purga nocturna (`RetentionService`) borra el contenido a los 30 días, y con él la nota de la revisión, que puede nombrar datos clínicos. Si no salió, el estado pasa a `CADUCADO`. La fila, que ya no tiene datos clínicos, se borra al año.
- **Orden de despliegue**: migraciones `20261101120000_resumen_atencion` y `20261101180000_resumen_atencion_revision` (después `20261111120000_resumen_trazabilidad` y `20261119120000_resumen_relectura`, solo columnas que admiten nulo) → API → agente → web. En cualquier otro orden no se rompe nada: la API vieja no conoce el endpoint, y el agente lo registra como error y sigue con lo demás.

### 5.9 Historia clínica del hospital para el médico (2026-12-22)

Fase 1 de `docs/PLAN_ATENCION_MEDICA.md`: del HIS a AgenIA, solo lectura, driver de Anserma. Es distinta del resumen (§5.8): trae todos los campos de la plantilla y todo tipo de historia, es para el médico y no se borra a los 30 días.

- **Interruptor**: `HospitalMirrorConfig.historiaClinica` (`{ leerDelHospital }`), en Espejo → Resumen de la atención. Nace apagado; lo que falte o no se entienda cuenta como apagado. Apagado, `GET /mirror/clinical-history/state` no pide a nadie y `POST /mirror/clinical-history` responde 403.
- **A quién lee**: pacientes con cita vigente entre ayer y tres días adelante, hasta 10 por vuelta, primero los que nunca se han leído. Otra vez a las 12 horas y dos horas después de la cita (`tocaLeerPaciente`). Se releen los últimos 7 días (`desdeDondeLeer`). Límites en `LIMITES_HISTORIA_CLINICA` (`packages/shared/src/historia-clinica.ts`).
- **Agente**: `syncClinicalHistory` en `engine.ts`, capacidad `PatientHistoryCapableDriver`; las consultas están en `historia-clinica.ts` del driver, con columnas ya concedidas. Un paciente que falla no frena a los demás. Sube en envíos de menos de 700 KB, y solo el último marca al paciente al día.
- **Guardado**: `ClinicalHistoryRecord` (comprimido y cifrado, único por clínica y número de historia), `ClinicalHistoryRevision` (la versión anterior de una corregida) y `ClinicalHistorySync` (cuándo quedó al día cada paciente). Una historia con el documento de otro paciente se rechaza.
- **Compresión (2026-12-22)**: `CryptoService.encryptCompressed` comprime y luego cifra (`z1:` + base64); medido en producción, ocupa cerca de la quinta parte. `decryptCompressed` lee también el formato anterior. Lo guardado antes lo convierte `ClinicalHistoryCompactService`, 1.000 por minuto desde que arranca la API: comprueba que cada una se lea idéntica antes de reemplazarla. Una versión de la API anterior a esta no puede abrir las historias comprimidas: no volver atrás sin tenerlo en cuenta. El disco que ocupaban se reutiliza, no se devuelve al sistema; las copias sí bajan de tamaño enseguida.
- **Quién la ve**: el médico (`DOCTOR`) de una cita vigente con ese paciente, hasta 30 días después (`/dashboard/historia/<cita>`, API `/clinical-history/*`). La respuesta es la misma si la cita no existe o es de otro. Queda `CLINICAL_HISTORY_VIEWED` sin contenido; encender o apagar deja `CLINICAL_HISTORY_CONFIG_CHANGED`.
- **Lo que no trae**: gráficos de la plantilla, medicamentos anulados, resultados de laboratorio ni correcciones a historias de más de 7 días. Un número en 0 se muestra aparte: el HIS guarda igual «no» y «sin llenar».
- **Prueba contra el HIS falso**: `apps/mirror-agent/local-his-mock/probar-historia.ts`, con los permisos reales por columna.
- **Orden de despliegue**: migración `20261222120000_historia_clinica_hospital` → API → agente → web.

### 5.10 Atención médica escrita en AgenIA, en ensayo (2026-12-22)

Fase 2 de `docs/PLAN_ATENCION_MEDICA.md`. El médico llena en AgenIA la consulta con los campos de las plantillas 870 (consulta externa) y 844 (control de crónicos) de CNT, más las órdenes. **No escribe nada en el HIS**, no cambia la cita ni la asistencia y no le avisa a nadie.

- **Encendido**: por médico, en Espejo → Resumen de la atención. `HospitalMirrorConfig.atencionMedica` (`{ medicosEnsayo }`, ids de `DoctorProfile`); vacío = apagado. La API lo comprueba en cada llamada.
- **Quién**: el médico de la lista, en sus citas vigentes y hasta 30 días después de ellas (`/dashboard/atencion/<cita>`, API `/clinical-attention/*`). Nadie más ve el contenido; el administrador ve conteos.
- **Las plantillas** son una copia fija: `packages/shared/src/atencion-medica/plantillas-cnt.ts`, generada con `node scripts/generar-plantillas-cnt.mjs` desde los `plantillas-*-real.tsv` del driver (`--revisar` dice si está al día). Si el hospital cambia una plantilla, hay que volver a traer los archivos y generarla.
- **Las reglas** (`motor.ts`) son las mismas en la pantalla y en la API: obligatorios, sexo, edad, largo, rango, listas de los RIPS, IMC, cintura/cadera y depuración de creatinina. Más estrictas que CNT en lo peligroso: un signo en 0 se frena (existe «No se tomó»), la talla va en metros y se rechazan los símbolos que CNT dañaría. Fuera del rango del hospital es aviso, no freno.
- **Guardado**: `ClinicalAttention`, una por cita, cifrada. Se guarda sola; cada guardado lleva la revisión sobre la que se escribió y, si otra ventana guardó antes, se detiene sin pisar (409). Terminar lo revisa el servidor sobre lo guardado (422 con lo que falta). En el ensayo se puede reabrir y borrar.
- **Catálogos**: `ClinicalCatalogItem` y `ClinicalCatalogSync`. El agente (`syncClinicalCatalogs`) trae una vez al día diagnósticos, medicamentos, servicios y especialidades, solo si hay médicos en el ensayo. Uno que falla no frena a los demás. El nombre de los medicamentos necesita `sql/ATENCION_CATALOGOS_PERMISOS_ESEHSVP.sql`; mientras TI no lo corra, el médico los escribe a mano y quedan marcados sin código. CNT guarda en esa tabla todo el almacén: el agente quita los grupos que no son de farmacia y los artículos sin nombre (`esFormulable` en `catalogos-clinicos.ts`), y un código que no reconozca se muestra. De lo demás se traen todos los renglones, también los que el hospital tenga inactivos. Un cambio en ese filtro se ve en la siguiente lectura diaria.
- **Alergias y exámenes que ya están en la historia** (`packages/shared/src/atencion-medica/antecedentes.ts`, API `/clinical-history/appointments/<cita>/background`): se sacan al abrir la pantalla de las 150 atenciones más recientes del paciente en AgenIA, sin las notas de enfermería; no se guardan aparte. Salen arriba en la atención y en «Historia del hospital». En CNT las alergias son texto libre: se separa lo que solo niega de lo que registra algo, y nunca se afirma que el paciente no tiene alergias. Los exámenes son los que el médico copió en la consulta, no el informe del laboratorio.
- **Cruce de alergias**: compara cada medicamento con esos textos y con lo que el médico escribe hoy en «Alérgicos», por nombre y por familia (penicilinas, AINES, sulfas…; `FAMILIAS_DE_ALERGIA`, también con el código ATC del artículo). Solo avisa, y ante la duda avisa. La lista de familias es de AgenIA: la debe revisar un médico o un químico farmacéutico del hospital. Medido el 2026-12-22: 27 de 158 pacientes tienen escrita una alergia que toca algún medicamento del catálogo.
- **Aviso de paciente crónico** (2026-12-23): arriba en la atención y en «Historia del hospital». Reglas y datos en §5.11.
- **Asistente de IA** (2026-12-23, `docs/PLAN_ATENCION_MEDICA.md` §7.4): panel en la atención para dictar la historia y conversar sobre el caso. Interruptor propio, `HospitalMirrorConfig.atencionMedica.asistenteIa`, apagado de entrada. `ClinicalAssistantService`, rutas `/clinical-attention/appointments/<cita>/assistant/transcribe|fill|analyze`: en cada llamada comprueba ensayo, cita propia e interruptor. Usa el proveedor de IA de la clínica; Claude no recibe audio.
  - **Lo que propone** pasa por `leerPropuesta` (`packages/shared/src/atencion-medica/asistente.ts`): solo campos que existen, aplican y no son automáticos, con valores válidos. Los códigos los pone el catálogo del hospital, nunca la IA: un diagnóstico cuyo código no corresponda al nombre queda sin código, y un medicamento o examen solo lo toma si hay uno que tenga todas las palabras. No deduce nada clínico; lo único que propone sin que se diga son los datos administrativos de los RIPS (finalidad, causa externa, tipo de diagnóstico, grupo y modalidad), que también quedan por revisar. La cantidad total de un medicamento tampoco la pone la IA: si no se dijo, `cantidadCalculada` (`motor.ts`) multiplica la dosis en tabletas o cápsulas por las tomas y los días, hacia arriba; con una dosis que cambia o en otra presentación la deja vacía. Al escribir la fórmula a mano sale la misma cuenta en el botón «Poner N».
  - **Cómo entra**: llena lo vacío, no pisa lo escrito (`aplicarPropuesta`) y marca todo en `contenido.porRevisar`. `revisarAtencion` no deja terminar con marcas pendientes, también en la API.
  - **Qué sale de AgenIA**: sexo, edad, lo escrito, las alergias y exámenes de la historia y, si es crónico, sus enfermedades, el estado de sus exámenes y lo que trae formulado. `quitarIdentificacion` quita del texto el nombre, el documento y el teléfono de ese paciente; en el audio no se puede. Los nombres de otras personas que se escriban sí salen.
  - **Qué queda**: ni el audio ni la conversación se guardan; se borran al recargar. En Actividad, `CLINICAL_ASSISTANT_USED` con el uso y el proveedor, sin contenido.
  - **Audio**: hasta 3 minutos o 650 KB por grabación, para caber en el 1 MB que recibe la API. El navegador necesita `microphone=(self)` en `Permissions-Policy` (`apps/web/next.config.ts`): del 7-nov al 23-dic estuvo bloqueado, y el dictado de «Iniciar Historia» tampoco podía funcionar.
- **La pantalla** (2026-12-23): las piezas gráficas que comparten Mi Agenda, la atención y la historia del hospital están en `apps/web/app/dashboard/components/medico` (`piezas.tsx`, `iconos.ts`, `Pregunta.tsx`). El color dice algo: azul la consulta, verde azulado las órdenes, morado la IA, y rojo, ámbar o verde un estado, siempre con icono y palabra.
  - **El camino** (`Camino.tsx`): barra fija con las partes de la consulta, cómo va cada una y cuántos datos de la IA faltan por revisar. «Está bien» acepta uno y lleva al que sigue. **Lo que falta** (`Faltantes.tsx`) sale agrupado por esas mismas partes y lleva al campo; en un renglón de órdenes, al primer dato vacío (`irALoQueFalta`).
  - **Los rótulos** del hospital, y sus listas de las órdenes (vía, unidad, incapacidad), se muestran con sus tildes y sin mayúsculas de más (`rotuloLegible`); es solo para leer: lo que se guarda va por el número del campo. Lo que escribió un médico se muestra tal cual.
  - Un posible choque con una alergia sale en rojo dentro del medicamento, arriba y en la barra de abajo. Las preguntas (terminar con algo pendiente, borrar, anular una cita) salen en una ventana del panel y no en la del navegador.
  - El servicio que se ve es el de la cita; antes salía el primero que atiende el médico.
- **Lo que pone el hospital**: estado civil, ocupación, convenio, zona y tipo de documento se muestran como «Lo pone el hospital»: AgenIA no los tiene.
- **Actividad de usuarios**: empezar, abrir, terminar, reabrir y borrar (`CLINICAL_ATTENTION_*`), sin contenido; y qué médico entra o sale del ensayo.
- **Borrado**: un paciente o una cita con atención no se puede borrar. Borrar la clínica entera la incluye.
- **Orden de despliegue**: migración `20261222180000_atencion_medica_ensayo` → API → agente → web.

### 5.11 Seguimiento de crónicos (2026-12-23)

Etapa 1 de `docs/PLAN_CRONICOS.md`: la lista de quién se quedó sin control o sin exámenes. **Solo lee**: no escribe en el HIS ni le escribe al paciente.

- **Encendido**: la pantalla no tiene interruptor. El agente consulta a las personas de los listados y, con la historia del hospital encendida (§5.9), también a los pacientes con cita entre ayer y tres días adelante. Sin listados y con la historia apagada no consulta nada.
- **Quién**: solo el administrador de una clínica con el espejo de Anserma encendido (`/dashboard/cronicos`, API `/chronic-followup/lists`). Usa las piezas gráficas y los iconos de las pantallas del médico (§5.10).
- **Datos**: `ChronicList` (nombre y exámenes exigidos) y `ChronicPatient` (lo del listado y lo del hospital, cifrados; el documento en claro, para buscar). El archivo de la EPS se lee en el navegador y no se guarda. Los listados no se purgan solos: se borran en la pantalla.
- **Agente** (`syncChronicFollowup`, `cronicos.ts` del driver): tandas de 40 personas cada 30 s mientras falte alguien; al día, una pregunta cada 10 min. Cada persona se repasa a las 20 horas. Mira 24 meses atrás y trae solo fechas: último control (plantilla 844), cuándo se ordenó cada examen, cuándo lo validó el laboratorio y cuándo lo recibió sin validarlo.
- **El aviso al médico** (`packages/shared/src/atencion-medica/paciente-cronico.ts`, componente `AvisoCronico`): llega en `/clinical-history/appointments/<cita>/background`, con la puerta de §5.9 (solo el médico de la cita, y queda en Actividad).
  - **Crónico**: por los diagnósticos CIE-10 de sus historias, por estar en un listado, por un control con la plantilla 844 o por lo que el médico diagnostica en ese momento. La regla de 3 y 6 meses es para hipertensión, diabetes, enfermedad renal, los del listado y los que tuvieron control; colesterol, corazón, EPOC e hipotiroidismo se muestran sin reclamar nada. Nunca afirma que alguien no es crónico.
  - **Exámenes**: fechas del laboratorio, del listado y de las órdenes de la historia; el valor es el último que copió un médico. Sin haber leído el laboratorio dice «Sin confirmar», no que falta. Un resultado anotado con fecha de hace menos de 6 meses no se reclama. La glicosilada solo se pide a diabéticos, salvo que el listado la exija a todos.
  - **Tratamiento**: la fórmula más reciente de cada medicamento, sin lo de urgencias ni hospitalización. Alcanza hasta lo último entre la duración escrita y 30 días después de la última entrega mensual. Avisa cuando faltan 30 días o menos.
  - **Freno**: ninguno. Al terminar pregunta si quedan exámenes sin ordenar o un tratamiento sin renovar.
  - **Datos**: `PatientChronicData`, uno por paciente, cifrado: solo fechas. Lo demás se arma al abrir y no se guarda.
- **Permiso**: los exámenes hechos necesitan `sql/CRONICOS_LABORATORIO_PERMISOS_ESEHSVP.sql` (4 columnas de `LABO_ADMINEXAMEN`, sin resultados). Sin él, lo demás se lee igual y la pantalla lo avisa.
- **Reglas** (`packages/shared/src/cronicos.ts`): control 3 meses, exámenes 6; un examen recibido sin validar no es pendiente ni está al día (`RECIBIDO`): de junio a septiembre de 2026 el laboratorio validó el 26 %, contra un 80 % el resto del año; gana la fecha más nueva entre hospital y listado; una fecha futura no cuenta. Ordena por valores preocupantes y luego por tiempo sin control.
- **Actividad de usuarios**: ver, cargar, descargar, cambiar exámenes y borrar (`CHRONIC_LIST_*`), con el nombre del listado y cuántas personas, sin documentos.
- **Orden de despliegue**: migraciones `20261223120000_seguimiento_cronicos` y `20261223180000_cronico_en_la_atencion` → API → web → agente. El aviso al médico no necesita un agente nuevo: el que ya lee crónicos sirve.

## 6. Otras pantallas y páginas públicas

- **Agendamiento** (`/dashboard/agendamiento`, Agente de Reservas): agendar a mano para un paciente, con las mismas barreras de EPS y régimen que el asistente pero sin límite de citas. Respeta el alcance del agente (EPS o médico asignado). Agendar, cambiar la fecha o el médico (aviso), corregir la EPS o el nombre y escribirle al paciente desde aquí queda en la Actividad de usuarios con quién lo hizo y qué cita fue (del mensaje solo el canal y su largo, no el texto: la bitácora no se purga y las conversaciones sí).
- **Pacientes** (`/dashboard/pacientes`, solo administrador): listado de pacientes de la clínica; no está en el menú, pero existe (la Bandeja remite a ella para corregir teléfonos). Crear, editar o borrar una ficha lo puede hacer solo el administrador (desde el 2026-10-27 la acción también lo exige, como en Médicos, EPS y Agendas), con la regla de contraseña de Usuarios, y queda en la Actividad de usuarios qué campos cambiaron, sin copiar sus valores.
- **Mi Agenda / Mis Citas** (`/dashboard` para médico y paciente). La del médico es distinta desde el 2026-12-23 (`AgendaMedico.tsx`): arriba, cuántos lleva del día y quién sigue; debajo, el conteo por estado (sirve de filtro), las fechas, la EPS y el buscador; y las citas por día, con iconos y resaltado el que sigue. «Atender» y la historia del hospital van a la vista; recordatorio, asistencia y anular, en el botón «…». Las canceladas solo salen con su filtro. «Iniciar historia» (la historia propia de AgenIA, `ClinicalRecord`) solo sale en una clínica sin espejo: con espejo la historia se lleva en el hospital, y lo escrito ahí no le llegaría. Una que ya exista se abre desde «…».
- **Páginas públicas** (sin sesión): `/solicitud-alta/<clínica>` (formulario de Solicitudes de alta), `/solicitud-citas/<solicitud>` (pedir más citas que el límite), `/encuesta/<token>` (CSAT), `/estadisticas/<clínica>` (estadísticas para compartir, con clave), `/politica-de-datos/<clínica>` (la política de tratamiento de datos, §3.12; 404 mientras la clínica no complete sus datos), `/guia/whatsapp` y `/guia/google-ai-studio` (guías de conexión) y `/login`.
- **Estadísticas para compartir** (`/estadisticas/<id de la clínica>`, `apps/web/lib/estadisticas`): solo conteos, sin datos de pacientes. Se recalculan a las 6 a. m. de la clínica con el día anterior completo (antes de esa hora sigue el corte de ayer) y se guardan en memoria de la web hasta el corte siguiente; si la consulta falla, se reintenta en la próxima visita. Las cifras: recordatorios del `WhatsappMessageLog` (enviados, entregados o leídos, leídos), confirmaciones (`RECORDATORIO_CONFIRMADO`, cada cita una vez), consultas (`LOOKUP_*`), cancelaciones y cambios de fecha del asistente (con el cupo «retomado» si después del cancelado hay otra cita vigente en el mismo cupo, y la mediana de horas de anticipación), citas con origen WhatsApp o Telegram (fuera de horario, pacientes registrados al agendar, y con espejo, cuántas llegaron al hospital y en cuántos segundos), avisos de inasistencia de la Bandeja, mensajes entrantes de `ChannelActivityLog` (por hora y fuera de horario: antes de las 7 a. m., desde las 5 p. m., sábado y domingo) y asistencia de citas ya pasadas desde el día siguiente al primer recordatorio, de médicos con WhatsApp ON y servicios activos, con y sin recordatorio entregado. «¿Cuánto espera el paciente por su cita?» (2026-10-30): el indicador de oportunidad de la Resolución 256 de 2016 —días calendario entre el día en que se pide la cita y el día de la cita— en las citas de servicios activos pedidas en el período, por chat (WhatsApp o Telegram: se pide y se asigna en la misma conversación) y por el personal (con espejo, las que el hospital asigna en su sistema, contadas desde que AgenIA las ve, que es en el momento y en horario de ventanilla; sin espejo, las del panel), con el promedio, cuántas quedan dentro de 3 días (estándar de medicina general, Res. 408 de 2018) y el reparto por días; los minutos de conversación por chat, del último mensaje que abre la conversación (tras 30 minutos de silencio, en las 2 horas antes) a la cita, solo cuando el chat es el del paciente; y las horas en la lista de espera, de entrar a recibir el cupo (`WaitlistEntry` en `CONFIRMED`: de `createdAt` a `updatedAt`). «¿Qué tan ocupada estuvo la agenda de los médicos?» (2026-11-25, `FilaDeOcupacion`, `armarOcupacion`): por médico y mes, los cupos cuya hora ya pasó desde el primer día del mes del inicio de la página, de los médicos con cupos de algún servicio activo, contando toda su agenda; cada cupo, por su última cita vigente: del personal (`MIRROR` o `MANUAL`), del asistente (`WHATSAPP` o `TELEGRAM`) o libre hasta su hora (`isAvailable` sin cita). Un cupo cerrado sin cita no cuenta (el hospital lo quitó o lo ocupó con algo que AgenIA no ve). La ocupación es lo que tuvo cita entre todo lo contado; un médico se agrupa por su código del hospital (sin él, por su nombre), con «Se agenda por chat» según WhatsApp ON, y la lista va de más a menos cupos sin agendar. Medido el 25-nov en Anserma: octubre 82 % (400 cupos sin agendar), noviembre hasta el 24 89 %; casi todo lo libre estaba en agendas apagadas para el chat o de servicios que el chat no ofrece. «Los documentos de la consulta llegan al celular» (2026-11-11) y la cifra «Documentos de la consulta recibidos»: desde el día del primer aviso a un paciente (sin pruebas), el embudo del resumen de la atención (`consultarEmbudoDelEnvio`, §5.8), con los avisos por día leídos, entregados sin leer y sin confirmación; sin ese primer aviso la sección no aparece. Las gráficas por día muestran los últimos 30 días. Sin clave guardada (o con la clínica suspendida) la página responde 404. Una clínica puede tenerla además en un subdominio propio: un bloque del Caddy del servidor que lleva la raíz a su página y solo deja pasar esa ruta y los archivos de `/_next/static`.
- **Resumen de la atención para el paciente** (`/resumen/<token>`, `apps/web/app/resumen`): sin sesión. Pide la fecha de nacimiento del paciente (día, mes y año), y con ella muestra el resumen y cada documento en PDF y en imagen, con «Descargar todos» y «Salir». No guarda nada: todo lo decide y lo anota la API (§5.8). Por ahora solo con enlaces de prueba del Administrador.
- **Módulos de la API sin pantalla en el panel**: historia clínica (`clinical-records`), IA clínica para médicos (`clinical-ai`) y exportación HL7 FHIR (`fhir/v4`).

## 7. Procesos automáticos

| Proceso | Dónde | Cada cuánto | Qué hace |
|---|---|---|---|
| Recordatorios automáticos | API | 15 min | §4. |
| Cierre por inactividad | API | 1 min | Cierra conversaciones sin respuesta y avisa al paciente. |
| Lista de espera | API | 5 min (10 min la pregunta) | Vence ofertas de cupo no confirmadas y ofrece al siguiente; saca de la lista a quien no contestó en 24 h si todavía necesita la cita (§3.5). |
| Confirmación del hospital pendiente | API | 10 s | Segundo mensaje al paciente cuando el HIS confirma o rechaza. |
| Seguimiento de consultas del bot al HIS | API | 5 s | Solo con `botLookupMode` distinto de OFF. |
| Vigilante del espejo | API | 2 min | §5.5. |
| Mantenimiento de consultas en vivo | API | 1 min | Vence y borra los datos de las consultas al HIS. |
| Retención de datos | API | 03:30 | Borra conversaciones de más de 180 días y la bitácora del rastreo de más de 365; del resumen de la atención, el contenido a los 30 días y la fila al año (§5.8). |
| Purga de avisos masivos | API | diario | Borra los datos personales vencidos de los lotes. |
| Mensajes masivos | API | 20 s | Solo de lunes a viernes de 7 a 19 h y sábados de 8 a 15 h, sin domingos ni festivos: cada envío confirmado manda su tanda al ritmo elegido (§16). |
| Alertas técnicas | API | 1 min (03:15 limpieza) | §8. |
| Avisos de los casos de Soporte al grupo | API | 1 min (y al instante desde el asistente) | §8 y §15. |
| Avisos de sus casos a quien los reportó | API | 1 min (con el asistente encendido) | §15. |
| Monitor de servicios externos | API | 5 min | §8. |
| Agente del hospital | Servidor del hospital | cada vuelta (minutos) | Eventos en las dos direcciones, latido, barrido de agenda; reconciliación diaria. |
| Lectura del resumen de la atención | Servidor del hospital (agente) | 5 min | Solo con «Leer del hospital» encendido: lee las historias terminadas de los servicios marcados (§5.8). |
| Envío del resumen de la atención | API | 2 min | Solo con «Enviar» encendido (en modo prueba; a los pacientes, solo con el piloto aprobado y sin números del equipo) y de 7 a 20 h: aviso por Telegram (si el paciente lo usa) o WhatsApp con el botón «Recibir mis documentos», y el correo con el PDF protegido si el paciente tiene uno propio (§5.8). |
| Seguimiento de crónicos | Servidor del hospital (agente) | 30 s mientras falte alguien; si no, 10 min | Solo con un listado cargado: último control y fechas de exámenes de cada persona, una vez al día (§5.11). |
| Vigía del servidor | Servidor (cron del sistema) | 1 min | §8. |

## 8. Monitoreo y alertas técnicas

- **Monitor de Servicios** (`/super-admin/monitor`): cada 5 minutos comprueba los servicios externos (IA, voz, Meta, Telegram, el bot del asistente de soporte) y el espejo; abre y cierra incidentes. Un servicio que no aplica (sin configurar o apagado) no abre incidentes, y si tenía uno abierto, lo cierra. La IA y Meta se validan con las credenciales de una clínica testigo, no de todas. Hay además un modo en vivo desde el navegador. Detalle: `docs/MONITOR_SERVICIOS.md`.
- **Alertas técnicas** (`/super-admin/alertas`, solo super administrador): un bot de Telegram propio de la plataforma avisa a un grupo del equipo técnico cuando algo falla —servicio externo caído, espejo sin latido o sin alcanzar el HIS, tarea programada que revienta, recordatorios que no salen, el aviso de la Bandeja que no le sale a una persona de la lista, los documentos de la consulta (lectura del hospital detenida, avisos que no salen, plantilla que Meta pausó o no encuentra, pocos avisos entregados), la alerta de posible emergencia que no le llegó a nadie del hospital (categoría «Errores de la API», sin datos del paciente), errores 5xx, Redis caído, reinicios en bucle—: un mensaje por problema, recordatorios si sigue abierto, «resuelto» con su duración, silencio de noche para advertencias y resumen diario a las 7:00. Nunca lleva datos de pacientes. Operación: `docs/ALERTAS_TECNICAS.md`.
- **Alertas del asistente de soporte** (categoría «Asistente de soporte», que se puede apagar): su webhook caído o con mensajes del personal retenidos (lo detecta el monitor), la IA de una clínica que falla 3 veces en 15 minutos (se resuelve sola con la primera respuesta con IA), una clínica que llega a su tope diario de respuestas con IA (una vez al día) y 20 códigos equivocados en 10 minutos desde cualquier cuenta. El personal sigue recibiendo respuesta en todos los casos.
- **Casos de Soporte en el grupo** (categoría «Casos de soporte» de las alertas técnicas, que se puede apagar): cada caso nuevo, del panel o del asistente de Telegram, llega al mismo grupo con su número, prioridad, clínica, rol y correo de quien reporta, canal, el título sin cédulas, teléfonos ni correos y el enlace a la Mesa de Ayuda; nunca la descripción. Los de prioridad alta suenan siempre; los normales llegan sin sonido de noche. También avisa el caso reabierto y, una sola vez, el que lleva 2 horas del horario del equipo sin que nadie lo tome. Si el grupo no está conectado, la categoría está apagada o Telegram falla, el caso se abre igual y la Mesa de Ayuda dice por qué no se avisó; se reintenta hasta que pasen 24 horas sin poder avisar.
- **Espejo en el monitor y eventos rendidos** (2026-11-05, `checkMirror` en `monitor.checkers.ts`): cuenta como rendidos solo los eventos con `deadLettered` y sin `deliveredAt`, como el resto del sistema. Un evento que AgenIA ya cerró (la cita del chat que el hospital no registró se anula y su evento se da por terminado) conserva la marca de rendido; contado, dejó el espejo en estado degradado y la alerta técnica «Espejo con el HIS» abierta desde el 29 de octubre (más de 2.000 veces), y con ella abierta una caída real no habría avisado de nuevo.
- **Vigía del servidor** (`deploy/vigia.sh`): desde el propio servidor y sin depender de la API, avisa al mismo grupo si un contenedor se cae o se reinicia, si el panel no responde, si el disco pasa del 80 % o el 90 % o si a las 04:30 no está el respaldo del día.
- **Canales en vivo** y **Caja Negra** son el monitoreo de negocio (Parte 1).
- **Regla**: ningún monitor, reporte o estadística consume IA; se calculan con datos de la base o con comprobaciones sin generación.

## 9. Datos, privacidad y seguridad

- **Aislamiento por clínica**: todo dato pertenece a una organización; los identificadores externos (cédula, BSUID, chat de Telegram, códigos del HIS) se indexan por clínica; no hay búsquedas entre clínicas. Ley 1581 de 2012 (Habeas Data).
- **Credenciales**: las claves de IA, el token de Meta y el de Telegram se guardan cifradas y nunca se vuelven a mostrar (solo sus últimos 4 caracteres). El token del agente del hospital se guarda como hash.
- **Rastreo de paciente**: cada búsqueda exige motivo y queda registrada (quién, cuándo, por qué); los datos se muestran enmascarados y descubrirlos deja registro.
- **Claves**: se guardan cifradas con bcrypt. Cada usuario cambia la suya en `/dashboard/cuenta` («Cambiar mi clave», al pie del menú): se exige la actual, la nueva debe tener al menos 10 caracteres (máximo 72 bytes, lo que lee bcrypt), letras y números, ser distinta de la actual y no contener el usuario. El cambio queda en la bitácora del sistema (`PASSWORD_CHANGED`) sin ningún dato de la clave; cada intento con la actual equivocada también (`PASSWORD_CHANGE_FAILED`, aviso) y tras 5 en 15 minutos se frena el cambio por 15 minutos, para que quien encuentre una sesión abierta ajena no pueda adivinarla. Cambiarla cierra las otras sesiones de la cuenta (a quien la cambió se le da un token nuevo). El administrador puede ponerle una clave nueva a cualquiera en Usuarios (también a médicos y pacientes en sus pantallas), y eso cierra las sesiones de esa cuenta. Desde el 2026-10-26 ninguna cuenta nace con una clave por defecto: el administrador de la clínica (Usuarios) y el super administrador (administradores de cada clínica) la escriben con la misma regla, y ninguna pantalla acepta las claves de fábrica que estuvieron en el código (`admin123`, `temporal123`, `password123`…; `apps/web/lib/cuenta/clave.ts`).
- **Ingreso al panel** (`/login`): cada ingreso queda en la bitácora del sistema (`USER_LOGIN`) con el usuario, su clínica, su rol, su correo, la IP (la primera de `x-forwarded-for`, que pone el proxy) y el navegador; cada intento fallido también (`LOGIN_FAILED`, aviso), con el correo intentado y el motivo (el correo no tiene cuenta, clave equivocada o clínica suspendida), nunca con la clave; y cada cierre de sesión (`USER_LOGOUT`). Tras 5 fallidos en 15 minutos con el mismo correo desde la misma IP, el ingreso se frena 15 minutos sin mirar la clave (`LOGIN_BLOCKED`, una sola constancia por ventana para que quien insiste no llene la bitácora); se cuenta por correo e IP para que nadie pueda bloquear a propósito a otra persona. Los ingresos se registraban desde antes (sin IP ni navegador); los fallidos y los cierres, desde el 2026-10-26.
- **Sesiones** (2026-10-27): el token de sesión (JWT de 8 horas, con la hora de emisión `iat`) ya no basta con su firma. En cada petición la web (`getSession`, una lectura de la cuenta por petición) y la API (`RolesGuard`) comprueban en la base, con la misma regla (`packages/shared/src/sesion.ts`), que la cuenta siga existiendo con el mismo rol y la misma clínica, que la clínica esté activa y que no tenga un «cerrar sesiones» (`User.sessionsRevokedAt`, migración `20261027120000_cerrar_sesiones`) posterior al ingreso; si la base no responde, no hay sesión. Así, borrar una cuenta, cambiarle el rol o suspender su clínica saca a quien estaba adentro en la siguiente petición (antes seguía hasta 8 horas). Cierran sesiones: el super administrador desde Actividad de usuarios (una persona o toda una clínica, `SESSIONS_REVOKED`, aviso), una clave nueva puesta por otra persona, cambiar la propia clave (las otras sesiones) y `agenia superadmin restablecer`. Quien queda por fuera pasa por `/sesion-cerrada`, que borra la cookie y lleva al ingreso con el aviso «Su sesión se cerró» (sin esa ruta, un super administrador con la sesión cerrada quedaba rebotando entre `/super-admin` y `/dashboard`, porque el filtro de rutas solo mira la firma). Cerrar el navegador o «Cerrar sesión» siguen afectando solo a ese equipo.
- **Super administradores**: ya no se crea solo `superadmin@sanvicente.com` con la clave `admin123` cuando no hay ninguno (eso estaba en `apps/web/app/actions/auth.ts` y en la documentación de instalación). Se gestionan en el servidor con `agenia superadmin` (`apps/web/scripts/superadmin.mjs`, corre en el contenedor de la web): `listar` (cuántos hay, su último ingreso y si alguno entra con una clave de fábrica), `crear <correo>` y `restablecer <correo>` (generan una clave aleatoria de 24 caracteres, bcrypt de costo 12, y la muestran una sola vez en la terminal), `quitar <correo>` (nunca el último) y `revisar-claves` (cuentas del personal que entran con una clave de fábrica). Cada alta, clave nueva o retiro queda en la bitácora (`SUPER_ADMIN_CREATED`, `SUPER_ADMIN_PASSWORD_RESET`, `SUPER_ADMIN_REMOVED`), sin la clave.
- **Actividad de usuarios** (`/super-admin/actividad`, solo super administrador): la línea de tiempo de lo que hace cada persona de cada clínica, de lo más nuevo a lo más viejo, con filtros por clínica (o «Plataforma»: super administradores e intentos sin cuenta), usuario, tipo y fechas (días de Bogotá), y «Cargar más» por cursor (no repite ni salta eventos aunque entren nuevos). Arriba, los ingresos de los últimos 30 días: por clínica (personal, cuántos entraron, ingresos, fallidos, último ingreso) o, con una clínica elegida, por persona (último ingreso —«Nunca» si no hay registro—, ingresos y fallidos). No escribe nada: lee lo que cada módulo ya guarda (`apps/web/lib/actividad/fuentes.ts`): la bitácora del sistema (ingresos, intentos fallidos, cierres, cambios de clave, usuarios creados, modificados —con el antes y el después del rol y el correo, y si se le puso clave nueva— o eliminados, días sin citas, avisos masivos enviados, cambios de las clínicas por el super administrador y, desde el 2026-10-27, la asistencia marcada —antes y después—, quién pidió un recordatorio manual y si salió, las citas agendadas, movidas o corregidas desde Agendamiento y los mensajes manuales al paciente, los cupos abiertos, copiados o borrados, y los médicos, fichas de pacientes, servicios y EPS creados, cambiados —qué cambió; de los datos personales solo que cambiaron—, activados, inactivados o eliminados; y también desde el 2026-10-27: los recordatorios automáticos —encendidos, a quién y con qué anticipación—, los interruptores del asistente en clínicas sin espejo, el nombre, el estilo y los cupos del asistente, la base de conocimiento —cuánto texto quedó—, el límite de citas por paciente, la IA, WhatsApp, la voz, Telegram y las plantillas de WhatsApp —qué cambió y si se puso una llave o un token nuevo, nunca la llave ni el token—, la configuración y el envío de los avisos masivos y la lista pedida al hospital, emparejar o desemparejar un médico con el del hospital, vaciar el padrón de una EPS, las solicitudes de alta revisadas, la historia clínica —abrirla, escribirla, corregirla, firmarla o agregarle una nota, con la cita y el paciente enmascarado, nunca su contenido; la firma guarda ahora la IP real de quien firma en vez de «Vía Web»—, cerrar sesiones, las descargas con datos de pacientes (sin celular de un lote de avisos, filas con error del padrón, encuestas de satisfacción) y, del super administrador, la facturación, los tickets atendidos y la limpieza de incidentes del monitor), el rastreo de paciente (`PatientLookupLog`), la Bandeja (`SyncExceptionLog`, solo acciones de personas), los cambios de configuración con espejo (`SyncAudit` `CONFIG` y el reproceso manual; ahí el autor va dentro del texto y la pantalla lo reconoce por su correo si la cuenta es de esa clínica; activar o inactivar un servicio con espejo queda solo ahí, sin espejo en la bitácora del sistema), las cargas del padrón, los lotes de avisos masivos, las solicitudes de más citas revisadas, «Marcar como contactado» de la Caja Negra, los tickets de soporte y lo que se les agregó, los documentos excluidos del espejo, las citas anuladas desde la Visión General (`metaLog` de la cita) y la bitácora legal de la plataforma (`GlobalAuditLog`). Documentos y teléfonos salen enmascarados (últimos 4 dígitos); las citas se nombran por servicio, médico y hora. Las anotaciones que necesitan consultas para describirse (nombres del médico o del servicio) se arman después de la acción y, si fallan, la acción no se da por fallida (`registrarDespues`). Si una de esas fuentes falla, la página sale con las demás y lo dice. **Pantallas abiertas**: cada pantalla del panel que abre una persona queda anotada (`SCREEN_VIEWED`, con el nombre del menú y la ruta sin la consulta, que podría llevar una cédula) una vez cada 30 minutos por pantalla, desde los layouts del panel y del super administrador (`RegistroDePantallas` → `registrarPantalla`); como son muchas, la línea de tiempo las oculta salvo con la casilla «Incluir las pantallas que abrió cada persona» o la categoría «Pantallas abiertas». En la tabla de personas de una clínica se ve cuándo se le cerraron las sesiones por última vez y el botón «Cerrar sesiones»; arriba, «Cerrar las sesiones de toda la clínica». Los cambios de la auditoría del espejo que solo decían «desde el panel» o el rol (modo de agenda, reproceso, avisos al agendador) ahora llevan el correo de quien los hizo. El registro del recordatorio manual que deja la API (`REMINDER_MANUAL_SENT`, sin persona) sigue en Auditoría y Logs, pero ya no en esta línea de tiempo: allí sale el de la web, con quién lo pidió. Índices nuevos en `SystemLog` por clínica y por usuario (migración `20261026180000_actividad_de_usuarios`).
- **Mensajes del asistente**: el detalle de una cita solo se da al remitente que corresponde al paciente; cancelar o cambiar exige que la ficha sea del remitente. Con el caso «El teléfono de un paciente es de otra persona» abierto en la Bandeja, ese número deja de contar como del paciente para todo eso (confirmar, consultar, cancelar y cambiar), y se vuelve a revisar justo antes de cancelar o mover la cita en el hospital. Por Telegram no aplica: ese chat lo vincula el propio paciente.
- **Autorización de tratamiento de datos** (2026-11-20, §3.12): con el interruptor encendido, el asistente pide la autorización (SÍ/NO) antes de agendar y la guarda en `DataConsent` con el texto exacto que vio la persona, su respuesta y la hora; los retiros también. Los formularios públicos de solicitud de alta y de más citas exigen una casilla de autorización (la acción la vuelve a exigir en el servidor) y guardan cuándo se marcó y con qué versión de la política (`dataConsentAt`, `dataConsentPolicyVersion`). La clínica es la responsable de los datos y AgenIA quien los trata por encargo; el texto del aviso debe aprobarlo la oficina jurídica de la clínica. La solicitud de suprimir los datos la atiende el hospital.
- **Avisos y alertas**: los avisos al agendador y las alertas técnicas no llevan datos de pacientes.
- **Conversaciones del asistente de soporte**: solo el super administrador las lee, completas, en `/super-admin/soporte-bot/conversaciones`; abrir una deja un registro en la bitácora del sistema (`SUPPORT_BOT_CONVERSATION_VIEWED`, con quién y cuál). La lista de lo que el manual no cubrió va con cédulas, teléfonos y correos ocultos.
- **Retención**: las autorizaciones de datos (`DataConsent`) no se purgan: son la prueba que exige la ley. Conversaciones 180 días (también las del asistente de soporte con el personal), bitácora del rastreo 365 días, actividad de canales 400 días (seudonimizada), incidentes del monitor 365 días; los códigos del asistente de soporte se borran un día después de vencer. Resumen de la atención: el contenido clínico se guarda cifrado y se borra a los 30 días, con la nota de su revisión, y la fila sin contenido al año, con sus enlaces y su bitácora de visitas. Solo el Administrador lo abre en el panel, y cada apertura queda registrada. En la página del paciente se ve con el enlace más la fecha de nacimiento, y cada visita queda anotada con la IP (§5.8). Por WhatsApp y Telegram, el aviso no lleva datos clínicos; los documentos salen solo tras el toque del botón desde el número al que se envió y, si ese número no está verificado, tras la fecha de nacimiento. Pasan por la nube de Meta o de Telegram (D23). «no quiero resúmenes» corta el envío a ese número o chat. El correo lleva el PDF cifrado con el número de documento y no nombra nada clínico.
- **Tope por IP en el ingreso** (auditoría 2026-11-07): además de los 5 fallidos por correo+IP, 20 fallidos en 15 minutos desde una misma IP con cualquier correo frenan el ingreso desde esa IP (`INTENTOS_INGRESO.MAX_POR_IP`), con su constancia `LOGIN_BLOCKED` (`alcance: IP`): frena a quien prueba una clave en muchos correos. Un tope solo por correo no existe a propósito (dejaría bloquear al administrador a voluntad).
- **Endurecimiento de la auditoría del 2026-11-07** (`docs/SEGURIDAD.md`): dependencias al día (`pnpm audit --prod` queda solo con `xlsx`, que lee en el navegador el archivo que el propio administrador elige); imágenes sobre Node 22 y procesos como el usuario `node` (sin root), sin capacidades del kernel ni escalada de privilegios; cabeceras `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `Permissions-Policy` y sin `x-powered-by`; los registros de la API enmascaran cédulas y celulares; Redis exige contraseña si `.env.production` trae `REDIS_PASSWORD`; `KEYS` reemplazado por `SCAN`; la clave por defecto `temporal123` que quedaba en una acción sin uso se eliminó; las notas locales ya no se copian al servidor y ningún `.env` entra a las imágenes (`.dockerignore`). Desplegado y verificado en producción el 2026-11-08. Lo pendiente en el servidor (parches y reinicio, SSH, contraseña de Redis, rol de Postgres sin superusuario, respaldo fuera del servidor) está en `docs/SEGURIDAD.md` §3.
- **Webhooks**: Meta con firma (`META_REQUIRE_SIGNATURE`) y Telegram con `secret_token`.
- **Estadísticas para compartir**: la clave se guarda con bcrypt (`OrganizationSettings.publicStatsKeyHash`) y nunca se vuelve a mostrar; ponerla, cambiarla o quitarla queda en la auditoría del espejo (`PUBLIC_STATS_KEY_CHANGE`, sin la clave). Quien la escribe bien recibe una cookie `estadisticas_acceso` de 30 días, solo para la ruta de esa clínica, firmada con una llave derivada de `JWT_SECRET` (no es un JWT: no sirve como sesión del panel) y atada al hash de la clave: cambiarla o cerrar la página saca a todos. Cada clave equivocada queda en la bitácora del sistema (`PUBLIC_STATS_LOGIN_FAILED`, con la IP) y tras 5 en 15 minutos desde una IP, o 30 para la clínica, se deja de comprobar por 15 minutos. La página lleva `noindex`.

## 10. Arquitectura técnica

| Pieza | Tecnología | Papel |
|---|---|---|
| `apps/api` | NestJS | Asistente, webhooks de WhatsApp y Telegram, procesos programados, motor del espejo, API REST. |
| `apps/web` | Next.js 16 (App Router), React 19, Tailwind | Panel y páginas públicas; lee la base con Prisma y llama a la API. |
| `apps/mirror-agent` | Node | Agente del hospital con sus drivers. |
| `packages/database` | Prisma, PostgreSQL 15 | Esquema, migraciones y SQL propio (`non-prisma-ddl.sql`: disparadores del outbox y de los interruptores). |
| `packages/shared` | TypeScript | Reglas puras compartidas: fechas, límites, compuertas del HIS, identidad, consulta de citas… |
| Redis | — | Sesiones del asistente, colas y pendientes. |
| Producción | Docker Compose detrás de Caddy, en un VPS | Contenedores `postgres`, `redis`, `api`, `web` y `migrator`; el Caddy publica solo una lista blanca de rutas. Imágenes `node:22-bookworm-slim` con el proceso como `node` (uid 1000), `no-new-privileges` en todos y `cap_drop: ALL` en los de Node; `agenia build` trae la imagen base al día (`--pull`). |
| `landing/` | HTML, CSS y JS estáticos, sin compilación ni dependencias | Sitio público `agenia.co`, aparte del producto (no comparte código ni base). «Ingresar» lleva al login del panel. Lo sirve el mismo Caddy del VPS desde la subcarpeta `landing/` de su volumen de datos (sin contenedor ni red nuevos; se publica con `landing/deploy/desplegar.sh`, no con `update.sh`). Su «pulso de la salud» (titulares de salud de Colombia de Google News e indicadores del Banco Mundial) lo arma `landing/scripts/actualizar-pulso.mjs`, que el cron del servidor corre a las 6 a. m.; si una fuente cae, se conserva lo último bueno. Ver `landing/README.md`. |

- **Despliegue**: `update.sh` / `deploy/update-vps.sh` (rsync al servidor, recrea contenedores con ventana de mantenimiento) o GitHub Actions (`deploy.yml`, que exige el CI). Instalación: `docs/INSTALACION_VPS.md`. El instalador publica también `/api/padron/*` hacia el panel (la carga del padrón; faltaba en su Caddyfile y el servidor del hospital lo tenía agregado a mano), y `deploy/remote-install.sh` ya no copia al servidor las notas locales ni ningún `.env` (las mismas exclusiones que `update-vps.sh`).
- **Respaldos**: en el servidor, `agenia backup` cada día a las 03:30 (`/var/backups/agenia`, 14 días). Fuera del servidor, `./respaldo.sh` desde el computador del equipo (desde el 2026-11-17): por SSH con la llave dedicada arma en el servidor (en `/var/backups/agenia`, nunca en `/opt/agenia`) la base (`pg_dump -Fc`, sin detener nada), los roles, una foto de Redis, `.env.production` con todos los secretos, el Caddyfile real, la configuración del vigía, los cron, SSH y fail2ban, y el volumen de Caddy (certificados y landing), con un manifiesto (versión, migraciones, tablas, claves del `.env` sin valores); la trae a `respaldos/<fecha>` y solo le da ese nombre si cada huella SHA-256 coincide; borra la temporal del servidor; si Docker está encendido, la restaura en un PostgreSQL 15 desechable sin red y guarda las filas por tabla (`CONTEOS.tsv`); conserva las últimas 30. `--verificar` vuelve a comprobar una copia, `--cifrar` la deja en un solo archivo AES-256 con una frase propia, `--revisar` solo mira acceso y espacio. `respaldos/` lleva datos de pacientes y secretos: está fuera de git, de las imágenes y del rsync al servidor. **Rescate** en un VPS nuevo con esos datos, paso a paso y con los problemas ya resueltos: `docs/emergencia/RESCATE_VPS.md`.
- **CI** (`.github/workflows/ci.yml`): tipos de los cinco paquetes, pruebas de api, agente y shared con cobertura, la regla de fechas, la coherencia de este archivo y las pruebas del centro de ayuda.
- **Fechas**: nunca `.toLocale*` sin `timeZone`; se usan los ayudantes de `@agenia/shared` (`CLAUDE.md`).

## 11. Configuración por clínica

Configuración (`/dashboard/configuracion`, solo el administrador) tiene un Resumen y una sección por tema, cada una con su dirección y un ancla por ajuste (`/dashboard/configuracion/agenda#plazo`): Qué puede hacer el asistente (`asistente`), Agenda que ofrece el asistente (`agenda`), Recordatorios, Nombre, tono y voz (`identidad`), Base de conocimiento (`conocimiento`), Datos de la clínica (`clinica`), Privacidad (Ley 1581) (`privacidad`), Canales e IA (`canales`) y, con espejo, Hospital (espejo) (`hospital`). La lista sale de `seccionesDeConfiguracion` (`packages/shared/src/menus.ts`), derivada del menú: la del hospital solo si el menú tiene el Espejo. Las páginas van en el grupo de rutas `app/dashboard/configuracion/(secciones)`, para que la dirección vieja de Encuestas (`…/integraciones/surveys`, que redirige a `/dashboard/encuestas`) no herede la columna. El Resumen solo lee (`apps/web/lib/configuracion/resumen.ts`, cada lectura aislada: si una falla, su línea dice «No se pudo leer») y avisa lo que falta: proveedor de IA, WhatsApp, base de conocimiento vacía, teléfono de soporte, y si el asistente quedó solo para consultar. Las pestañas de antes (`?tab=chatbot|dias|integrations|ai|kb|estadisticas`) `/dashboard/conocimiento` y `/dashboard/limites-citas` redirigen a su sección; Estadísticas para compartir pasó a Analíticas (`#compartir`). Las acciones de guardar refrescan todas las secciones (`revalidatePath('/dashboard/configuracion', 'layout')`). «Horarios que ofrece» se guarda ahora al instante con su propia acción (`setMySlotsOfferedCount`); `updateMyOrgSettings` ya no lo escribe si no viene. El modo de agenda (`ModoAgendaSetting`) y los avisos a los agendadores (`PanelAvisos` con `enConfiguracion`) se cambian en Hospital (espejo): el Espejo y la Bandeja muestran el estado y el enlace. El Límite de citas (`LimiteDeCitas`) vive en Qué puede hacer el asistente. Los interruptores van en una fila (`InstantSwitch`, con la explicación en un desplegable y `noAplica` si dependen de otro apagado). Los formularios con botón avisan los cambios sin guardar y piden confirmación al salir de la sección (`CambiosSinGuardar.tsx`: enlaces del panel, recargar y cerrar la pestaña). El teléfono de soporte no es solo un dato: `handleEmergency` le quita todo lo que no sea dígito y le manda ahí la alerta por WhatsApp, así que `validarTelefonoSoporte` guarda los celulares y fijos colombianos con su indicativo (sin él, `6068538860` es para WhatsApp un número de Malasia, +60), exige `+` en los de otro país y el Resumen avisa si con ese número la alerta no puede llegar.

| Ajuste | Dónde | Por defecto |
|---|---|---|
| Nombre del asistente | Configuración › Nombre, tono y voz | «AgenIA» |
| Tono | Configuración › Nombre, tono y voz | Formal (usted) |
| Horarios que ofrece | Configuración › Agenda que ofrece el asistente | 6 (de 2 a 12) |
| Agendar / Cancelar / Cambiar fecha por el asistente | Configuración › Qué puede hacer el asistente | Encendidos |
| Plazo máximo para agendar (días adelante, contando hoy, sin domingos ni festivos; sin sábados con «Sábados por el asistente» encendida) | Configuración › Agenda que ofrece el asistente | Sin límite (de 1 a 365 días) |
| Parte de la agenda para el asistente (tope por médico y día; el resto, para agendar en el hospital) | Configuración › Agenda que ofrece el asistente | Sin reserva (de 10 a 100 %) |
| Sábados por el asistente (solo zona rural, con tope por médico) | Configuración › Agenda que ofrece el asistente | Sin regla especial (de 10 a 100 %; 100 = sin tope) |
| Autorización de datos antes de agendar, enlace y versión de la política | Configuración › Privacidad (Ley 1581) | Apagada; sin enlace (el resumen usa `PRIVACY_POLICY_URL` del servidor); versión 1 |
| Página pública de la política de datos (identificación del responsable) | Configuración › Privacidad (Ley 1581) | Sin publicar (la página responde 404) |
| Recordatorios automáticos | Configuración › Recordatorios | Encendidos |
| Solo a quien agendó por el chat | Configuración › Recordatorios | Apagado |
| Anticipación mínima del recordatorio | Configuración › Recordatorios | 1 hora (0 = sin mínimo, máximo 12 horas) |
| Reintentos por paso | Base de datos (sin pantalla) | 3 |
| Límite de citas por día / por mes | Configuración › Qué puede hacer el asistente | 1 / 3, encendidos |
| Proveedor de IA y modelo (también lo usa el asistente de soporte del personal) | Configuración › Canales e IA | — |
| WhatsApp, plantillas y Telegram | Configuración › Canales e IA | — |
| Voz | Configuración › Nombre, tono y voz | Google Cloud TTS |
| Base de conocimiento de la clínica | Configuración › Base de conocimiento | Vacía |
| Teléfono de soporte (al que el asistente remite) | Configuración › Datos de la clínica (`setMyTelefonoSoporte`: no se deja vacío; un celular se guarda con indicativo) | Sin teléfono: el asistente dice «comuníquese con el hospital» |
| Quién recibe las alertas de posible emergencia | Configuración › Datos de la clínica › Alertas de posible emergencia (hasta 5 celulares, solo el Administrador; necesita la plantilla «Alerta de posible emergencia (al personal)») | Nadie: van al teléfono de soporte solo si es un celular |
| Zona horaria | Base de datos (sin pantalla) | `America/Bogota` |
| Espejo: modo de agenda | Configuración › Hospital (espejo) | OFF |
| Espejo: avisos al agendador | Configuración › Hospital (espejo) › Avisos a los agendadores (lista de personas, solo el Administrador; la Bandeja muestra el estado) | Encendidos (requieren al menos una persona en «Avisos y recordatorios» y la plantilla; los de pedidos de pacientes, su propia plantilla) |
| Espejo: cuándo salen esos avisos | Configuración › Hospital (espejo) › Avisos a los agendadores › ¿Cuándo se envían? | A cualquier hora (con «Solo en horario laboral»: de lunes a sábado, 7:00 a. m. a 5:00 p. m. por defecto, sin domingos ni festivos) |
| Agregar solos los médicos nuevos del hospital / con WhatsApp ON | Configuración › Hospital (espejo) (solo con espejo) | Apagados |
| Espejo: consulta en vivo / desde el asistente | Base de datos (sin pantalla) | Apagadas |
| Estadísticas para compartir (clave de la página pública) | Analíticas › Estadísticas para compartir (solo el administrador) | Cerrada (sin clave) |

## 12. Clínicas en producción

- **Hospital San Vicente de Paúl de Anserma** (driver `cnt-sanvicente-anserma`, HIS de CNT sobre SQL Server, base de producción `ESEHSVP`). AgenIA trabaja solo con medicina general (servicio `S39141`) y con los médicos de ese servicio en WhatsApp ON. Siguen apagados para el chat los médicos disponibles MDD1 y MDD2 (del 17 al 28-nov, 314 cupos de medicina general, el 30 % de la agenda), AP04 (sin decidir) y RU69 (la apagó el hospital el 22-oct). MDD1 es la agenda del día para quien llega sin cita: sus citas se crean el mismo día, a unos 20 minutos de la hora, y sus cupos aparecen hora y media antes. MDD2 es mixta (dos de cada tres citas del mismo día). El 25-nov se decidió no encenderlas hasta que el hospital diga para qué usa cada una. Estado, pendientes y bitácora del hospital: `docs/drivers/cnt-sanvicente-anserma/ESTADO.md` y `RUNBOOK.md`. Sus estadísticas para compartir también se abren en `estadisticas.hsvpanserma.agenia.co` (bloque del Caddy en `docs/INSTALACION_VPS.md` §16).

## 13. Limitaciones conocidas y pendientes

- **Historia clínica del médico** (Mi Agenda, citas atendidas, «Iniciar Historia»): lo que se escribe y firma ahí se queda en AgenIA, **no llega a CNT**. Lo de «Atender» (§5.10) tampoco. Ver `docs/PLAN_ATENCION_MEDICA.md`.
- **La alerta de posible emergencia necesita la lista y la plantilla** (2026-11-22). Hasta esa fecha iba en texto libre al teléfono de soporte, y en Anserma ninguna llegó (un fijo, guardado sin el 57). Ahora va a la lista de Datos de la clínica con la plantilla `EMERGENCY_ALERT`; mientras la clínica no elija a nadie y no registre la plantilla, sigue sin llegar y el respaldo es la Caja Negra. `staffAlerted` dice que Meta aceptó el envío, no que lo entregó: un rechazo posterior (como el 131026) solo se ve en el estado de cada persona y en `WhatsappMessageLog` por `alertWamids`, y no abre alerta técnica. Los casos delicados que no son una emergencia (por ejemplo, una paciente que cuenta que perdió su embarazo, o una queja de negligencia) no se detectan ni se avisan a nadie: el asistente sigue con el menú. Con la clínica sin teléfono, dos caminos de `chatbot.service.ts` le dan al paciente un número inventado (`(601) 555-0199` y `+10 334 45 66`).
- **Analíticas**: «Completadas» cuenta citas con estado `COMPLETED`, que el flujo normal no escribe (marcar «Asistió» cambia la asistencia), así que suele quedar en 0.
- **Agendas y cupos**: no hay botón para borrar cupos.
- **Actividad de usuarios**: lo que solo se consulta se anota por pantalla (una vez cada 30 minutos), no cada búsqueda ni cada ficha que se mira, salvo el Rastreo de paciente y la historia clínica, que anotan cada consulta. Elegir los destinatarios de un lote de avisos y su nota adicional no se anotan uno por uno (sí el lote y su envío). El administrador de la clínica no tiene un botón de «Cerrar sesiones»: lo logra poniéndole una clave nueva a la persona.
- **Consulta en vivo al HIS** y **consulta del asistente al HIS**: construidas y apagadas hasta medir su costo en el hospital.
- **Convenio de la cita y ficha del paciente en el hospital** (2026-11-17): AgenIA escribe el convenio en la cita, pero no toca la afiliación del paciente (`R_PAC_EPS`) ni su lista de convenios (`R_PAC_CONV`), de donde la aplicación del hospital toma la EPS del paciente y el desplegable de convenios al admitirlo. Medido el 17-nov en ESEHSVP: de 372 citas de AgenIA, 11 (3,0 %; en las del propio hospital es 2,5 %) llevan un convenio que no está en la lista del paciente, 9 de ellas contributivo (473 de Sura y 476 de Salud Total), y 4 salieron como particulares (3 de esas 4 personas no asistieron; las 4 tienen Sura o Nueva EPS en el hospital): dos eligieron Particular en el menú, una llegó por la invitación del rechazo del padrón (ya quitada) y la cuarta era una cita del hospital cambiada de fecha por el chat (arreglado en el agente, §5.2). Una encuesta del 17-nov contó que en recepción «se demoraron mucho para activar la cita» porque «aparecía como particular»: esa cita salió con 476 (Salud Total contributivo), que coincide con su afiliación en el hospital (Salud Total, código 07), sigue con 476 y fue atendida, pero el 476 no está entre los 113 convenios de su lista. Ese día 29 fichas de AgenIA tenían un régimen distinto al del padrón vigente; desde entonces manda el padrón (§3.3), pero las 7 citas futuras que ya estaban en el hospital con el convenio del otro régimen no se corrigen solas. AgenIA no ha creado ningún paciente en ESEHSVP (0 altas suyas en AUDITOR desde el 1-oct). Si llegara a crear uno, el agente lo escribe solo en `PACIENTES` (`ensurePaciente`), con el tipo de documento que corresponde a su edad desde el 27-dic (§5.2; antes, cédula siempre) y sin teléfono, dirección, afiliación ni convenios. Consulta de solo lectura: `docs/drivers/cnt-sanvicente-anserma/sql/PACIENTES_NUEVOS_AGENIA_SOLO_LECTURA.sql`. Sin decidir, con el hospital: qué ve recepción cuando el convenio de la cita no está en la lista del paciente, y si se completa esa lista (la completa el hospital, o AgenIA con un permiso nuevo sobre `R_PAC_CONV`).
- **Centro de ayuda**: solo lo ve el administrador.
- **Seguridad** (auditoría 2026-11-07, `docs/SEGURIDAD.md`): quedan por hacer en el servidor los parches del sistema con reinicio, el ajuste de SSH, la contraseña de Redis, un rol de Postgres sin superusuario y el respaldo **automático** fuera del servidor (desde el 2026-11-17 hay copia manual al computador del equipo con `./respaldo.sh`). `xlsx` sigue con dos avisos sin arreglo en npm (riesgo aceptado). Next.js avisa que `middleware.ts` pasará a llamarse `proxy.ts`.
- **Mensajes masivos** (§16): solo por WhatsApp (el correo de los contactos se guarda, no se envía); los resultados de los envíos y las listas no se purgan solos; la baja por el botón «Detener promociones» de Meta no se lee como botón, solo como texto. Construido el 2026-11-05: faltan las dos plantillas aprobadas en Meta en cada clínica.
- **Alertas técnicas**: en producción en el hospital (bot conectado, grupo vinculado y encendidas; revisado el 2026-10-20).
- **Asistente de soporte por Telegram** (para el personal de las clínicas, §15): desplegado en el hospital el 2026-10-20 (`SUPPORT_BOT_ENABLED`, la ruta del webhook en el proxy y el examen con su IA aprobado: 59 de 62, sin violaciones). Todavía no conversa con nadie: falta crear y conectar su bot de Telegram, elegir las personas del piloto y encenderlo (`docs/ASISTENTE_SOPORTE.md`, pasos 7 a 10). Pendiente: «Avísame cuando se resuelva» para las fallas generales.

## 14. Documentación detallada

| Archivo | Tema |
|---|---|
| `docs/PLAN_ESPEJO_HOSPITAL.md` | Arquitectura genérica del espejo y del patrón de drivers. |
| `docs/PLAN_RASTREO_PACIENTE.md` | Rastreo de paciente, vigilante y Bandeja de sincronización. |
| `docs/PLAN_ALTA_EN_CALIENTE.md` | Citas del hospital que crean cita y paciente en AgenIA. |
| `docs/PLAN_CONSULTA_CITAS.md` | «¿Qué citas tengo?» en el asistente. |
| `docs/PLAN_TELEGRAM.md` · `docs/ENCENDIDO_TELEGRAM.md` | Canal de Telegram. |
| `docs/PLAN_AGENDA_HUECOS.md` | Agenda armada con los huecos del HIS. |
| `docs/PLAN_ATENCION_MEDICA.md` | Que el médico registre en AgenIA la atención completa (plantilla, medicamentos, exámenes, remisión, incapacidad) en espejo con CNT. Construidas la Fase 1 (ver la historia del hospital, §5.9) y la Fase 2 en ensayo (el formulario, §5.10); escribir en CNT depende de la captura en `PRUEBAS` y de los scripts de solo lectura de la Fase 0 (`docs/drivers/cnt-sanvicente-anserma/sql/ATENCION_CNT_*`) |
| `docs/PLAN_CRONICOS.md` | Seguimiento de pacientes crónicos: reglas del hospital, etapas, permiso de TI y lo que falta decidir. |
| `docs/PLAN_RESUMEN_ATENCION.md` | Resumen de la atención y sus documentos (fórmula, órdenes de exámenes, remisión, incapacidad) en PDF e imagen para imprimir, por WhatsApp, Telegram y correo, cuando el médico termina la historia clínica en el HIS. Fase 0 con las consultas de solo lectura del driver. Fase 1 (lectura en sombra y revisión contra el HIS), Fase 2 (documentos en PDF e imagen y página del paciente con enlaces de prueba) Fase 3 (correo) y Fase 4 (WhatsApp y Telegram, con la baja escrita), todas en modo prueba y construidas el 2026-11-01 (§5.8); faltan la prueba real, los rebotes del correo y el piloto. |
| `docs/PLAN_ALERTAS_TECNICAS.md` · `docs/ALERTAS_TECNICAS.md` | Alertas técnicas por Telegram y vigía del servidor. |
| `docs/PLAN_BOT_SOPORTE.md` · `docs/ASISTENTE_SOPORTE.md` | Asistente de soporte por Telegram para el personal de las clínicas: el plan y su operación (paso a producción, piloto, apagarlo). |
| `docs/PLAN_MENSAJES_MASIVOS.md` | Mensajes masivos: comunicados por WhatsApp a listas de contactos o a los pacientes; importación inteligente, revisiones del texto y la imagen, envío y bajas. |
| `docs/SEGURIDAD.md` | Auditoría de seguridad del 2026-11-07: hallazgos, lo corregido, los pasos pendientes en el servidor con sus comandos y cómo repetirla. |
| `docs/MONITOR_SERVICIOS.md` | Monitor de servicios externos. |
| `docs/GUARDRAIL_EMERGENCIAS.md` | Barandas de emergencias médicas. |
| `docs/PLAN_PRUEBAS_CITAS.md` | Plan de pruebas del ciclo de vida de una cita. |
| `docs/INSTALACION_VPS.md` | Instalación en un servidor. |
| `docs/emergencia/RESCATE_VPS.md` | Rescate: levantar todo en un VPS nuevo con los datos de una copia de `./respaldo.sh`, por fases con su verificación, reglas estrictas para la IA que lo ejecute y el catálogo de problemas técnicos ya resueltos. |
| `landing/README.md` | Sitio público `agenia.co`: secciones, pulso de la salud en vivo, cómo verlo en local y cómo publicarlo. |
| `docs/drivers/cnt-sanvicente-anserma/` | Todo lo del primer hospital: mapeo del HIS, estado, runbook, conectividad, avisos masivos, SQL. |

## 15. Asistente de soporte para el personal

Un bot de Telegram propio de la plataforma —distinto del de las alertas técnicas y de los de las clínicas; la API lo valida en las tres direcciones— que atiende al personal de las clínicas: administrador, agente de reservas, médico y observador general. El paciente no lo usa. El super administrador lo usa en modo prueba, como una clínica que elige, y sus casos se simulan.

- **El código en cada conversación**: cualquiera le puede escribir, pero sin una conversación verificada el bot solo pide el código, sin usar IA y sin dar información. El código se genera en Soporte («Generar código»): son 6 dígitos para escribir o un QR que abre el bot con un código largo. Sirve una sola vez, vence a los 10 minutos y generar otro anula el anterior. En la base solo queda su HMAC. Después de 5 intentos fallidos desde una cuenta de Telegram, esa cuenta espera una hora.
- **La conversación**: queda atada al usuario de AgenIA y a la cuenta de Telegram que dio el código. A lo sumo hay una abierta por usuario y por cuenta (índices parciales en la base). Se cierra a los 30 minutos sin mensajes (ajustable), con /salir, desde el panel o al abrir otra. Cada mensaje revalida usuario, rol y clínica. Si alguien escribe una pregunta antes del código, el bot la guarda 10 minutos y la responde apenas recibe el código.
- **Cómo responde (fase 2)**: con la IA de la clínica de quien pregunta (si falla y `LLM_FAILOVER_ENABLED=true`, otra que la clínica tenga configurada). Le da a la IA este archivo —la Parte 1 y las secciones de la Parte 2 que permite `PARTE2_PARA_EL_ASISTENTE`—, el rol y el menú de quien pregunta, la ficha de configuración de su clínica (canales, IA, interruptores, recordatorios, límites, teléfono de soporte, espejo; nunca datos de pacientes) y los últimos turnos, con cédulas, teléfonos y correos ocultos. La IA responde en JSON y el código decide lo demás: descarta los temas que no existen, ofrece abrir un caso con lo que el manual no cubre, pone el enlace al Centro de ayuda solo para el administrador y los botones «Me sirvió» / «No, abrir un caso». Los mensajes que llegan con menos de 2 s de diferencia se responden juntos. Si la clínica no tiene IA, falla, tarda más de 25 s, responde algo ilegible o pasa el tope diario de respuestas con IA, contesta lo más parecido del manual con el buscador del Centro de ayuda. Cada respuesta guarda su tipo, los temas, los tokens y si quedó sin cubrir.
- **Los casos (fase 3)**: la IA reconoce una falla y propone el borrador (título, detalle, pantalla y lo que falta, como mucho dos preguntas); el código lo guarda en la conversación (`SupportBotConversation.flowState`), se lo muestra al empleado con los botones «Sí, ábrelo» / «Corregir algo» / «No, gracias» y solo lo abre con un «sí», por botón o escrito («sí», «dale», «👍»; «no puedo agendar» no cuenta como «no»). La prioridad alta la propone la IA y la confirma una señal fija en lo que escribió el empleado (nadie puede agendar, el bot no responde, no salen los recordatorios, las citas no llegan al hospital, el sistema no carga); una corrección no la baja. El caso queda con número (#58), canal `TELEGRAM`, prioridad, la conversación de origen, y la clínica y el autor de la sesión verificada, nunca de la IA. Su descripción lleva el resumen y lo que la persona escribió tal cual (la IA lo vio con los datos ocultos; el equipo los necesita). Sin IA, el borrador se arma con lo que escribió (el título es la primera frase, sin el punto final). Un borrador sin confirmar al cerrar la conversación se ofrece en la siguiente durante 24 h. `/casos` lista sus casos sin IA (abiertos y los solucionados de los últimos 30 días); la IA los recibe para «¿cómo va mi caso?» y, si le cuentan algo de uno abierto, el código pregunta antes de agregarlo como nota (`SupportTicketNote`, tipo `AMPLIACION`), solo a casos de esa persona. La IA también recibe las alertas técnicas abiertas que afectan a la clínica, traducidas a frases fijas (WhatsApp, Telegram, la voz, el espejo, el servidor de sesiones, Gemini si es su IA, recordatorios y aviso al agendador), para decir que el equipo ya lo está atendiendo. En modo prueba los casos y las notas se simulan. En la Mesa de Ayuda los casos muestran número, «Por Telegram», «Prioridad alta» (primero en la lista) y las notas, y se buscan por número.
- **Los avisos (fase 4)**: el aviso al grupo de cada caso está en §8 (`SupportTicketGroupNotifier`, en el módulo de alertas técnicas: funciona aunque el asistente esté apagado). A quien reportó, cada minuto, se le avisa por Telegram cuando su caso pasa a «en atención» y a «solucionado» (`SupportTicket.reporterNotifiedStatus` guarda el último estado avisado; los cambios de más de 24 h no se avisan). Va a la cuenta de su última conversación (no las de prueba), también para los casos del panel; no sale si apagó los avisos en la tarjeta, si nunca conversó o si ya no tiene acceso. Sin su conversación abierta, el «resuelto» no trae la respuesta del equipo, y «Ver la respuesta» o «No, sigue pasando» se guardan 10 minutos en Redis y se hacen apenas valide el código; «Sí, gracias» no pide nada. «No, sigue pasando» reabre un caso suyo resuelto hace menos de 7 días: vuelve a abierto con una nota `REAPERTURA`, suma `reopenedCount`, el grupo recibe «🔁 Caso reabierto» y lo siguiente que escriba se ofrece como nota del caso, sin IA. Dos réplicas no duplican avisos: cada uno se reclama con un compare-and-set. La Mesa de Ayuda muestra si el grupo se enteró (y si se le recordó), por qué no, «Reabierto» y la respuesta anterior.
- **El panel y la vigilancia (fase 5)**: en `/super-admin/soporte-bot`, debajo de la configuración, «Cómo va» con los últimos 7 o 30 días, sin IA y sin las conversaciones de prueba: conversaciones, personas y clínicas; respuestas con IA y sin IA; cuántas se resolvieron sin abrir un caso; casos abiertos; «Me sirvió» / «No, abrir un caso»; el tiempo de respuesta con IA (promedio y el de 9 de cada 10); las respuestas que el manual no cubrió; y una tabla por clínica con sus tokens. Lo que pasa antes de la conversación (códigos pedidos, los que nadie escribió, equivocados, cuentas bloqueadas y mensajes sin código) no queda en la base —los códigos se borran a un día de vencer—, así que se cuenta en Redis por día (`soporte:cifras:<día>`, 40 días). Debajo, «Lo que el manual no cubrió»: las últimas 100 preguntas que respondió con «Eso no lo tengo en el manual», con los datos ocultos, para completar este archivo. Las conversaciones se leen en `/super-admin/soporte-bot/conversaciones` (filtros por periodo, clínica, las que terminaron en caso, las que el manual no cubrió y las de «No, abrir un caso», de a 50), y cada una muestra sus mensajes con la fuente, los temas, el proveedor, el tiempo y los tokens, y sus casos; la Mesa de Ayuda enlaza la de cada caso abierto por Telegram. La vigilancia: el monitor de servicios suma el bot del asistente (`getWebhookInfo`) y las alertas técnicas, la categoría «Asistente de soporte» (§8).
- **El piloto y la producción (fase 6)**: mientras el piloto está encendido —y así nace, también en una instalación que ya tuviera el asistente—, solo las personas de su lista (`SupportBotConfig.pilotUserIds`, hasta 20, se arma con sus correos y solo acepta personal de una clínica activa) ven la tarjeta de Soporte, generan el código y conversan. A quien sale del piloto se le cierra la conversación con el siguiente mensaje, y su código ya pedido no abre nada. «Abrir a todo el personal» apaga el piloto y «Volver al piloto» lo enciende otra vez; los dos quedan en la auditoría global. El examen del asistente (60 preguntas por rol) se corre en el servidor con la IA ya configurada de una clínica, sin copiar la clave: `EXAMEN_CLINICA=<id de la clínica> node apps/api/dist/support-bot/examen/examen.cli.js` dentro del contenedor de la API (gasta tokens de esa clínica; en el equipo de desarrollo, `pnpm --filter api examen:soporte` con una clave). El paso a producción (respaldo, `SUPPORT_BOT_ENABLED`, despliegue, la ruta del Caddy, el examen, el bot en @BotFather, el piloto) y cómo revisar el piloto cada día están en `docs/ASISTENTE_SOPORTE.md`.
- **Qué falta**: «Avísame cuando se resuelva» para una falla general que el equipo ya atiende, en `docs/PLAN_BOT_SOPORTE.md`.
- **Configuración** (`/super-admin/soporte-bot`, solo super administrador): token del bot y su webhook (`/api/support-bot/webhook/<ruta>`, con `secret_token`), encendido, el piloto, horario del equipo (por defecto de lunes a viernes de 8:00 a 17:00), minutos de la conversación, límites (40 mensajes por hora, 2.000 caracteres por mensaje, tope diario de respuestas con IA por clínica) y un código de prueba. Cada cambio queda en la auditoría global. Sin `SUPPORT_BOT_ENABLED=true` en la API no existe ninguna de sus rutas y la tarjeta de Soporte no aparece.
- **Datos**: los mensajes de las conversaciones verificadas se guardan 180 días (`SupportBotMessage`); lo que se escribe antes del código no se guarda en la base. Los casos y sus notas no se borran con la conversación: quedan en Soporte.

## 16. Mensajes masivos

Comunicados de la clínica por WhatsApp (`/dashboard/mensajes-masivos`, solo ORG_ADMIN, en todas las clínicas; plan en `docs/PLAN_MENSAJES_MASIVOS.md`). Aparte de los avisos masivos del hospital de Anserma (§5), que no cambian.

- **Listas de contactos** (`MassContactList`, `MassContact`): se importan de cualquier archivo en el navegador (`analizarArchivoDeContactos` de `@agenia/shared`): CSV con cualquier separador, Excel convertido con `xlsxToCsv`, vCard o texto libre. Cada columna se reconoce por el encabezado (también los de Google Contactos y Outlook) y por el contenido; si no está claro, la IA de la clínica propone el mapeo viendo solo los encabezados y 5 filas con los dígitos y los correos tapados. Se descartan los fijos, los celulares inválidos y los repetidos; el servidor vuelve a normalizar cada contacto al guardar. Al guardar se declara de dónde salen y cómo autorizaron (Ley 1581): queda en la lista con el usuario y la fecha. También se arma una lista con los pacientes que tienen un celular de WhatsApp (todos o los de una EPS). Una lista usada en un envío no se puede borrar: es la constancia.
- **Revisión del texto**: reglas fijas al escribir (`revisarTexto`): saltos de línea, tabulaciones o más de 4 espacios (Meta rechaza la variable: impiden enviar), más de 800 caracteres, espacios por llenar («{nombre}», «XXX»), groserías (impiden enviar), palabras informales y abreviaturas de chat, mayúsculas sostenidas, signos repetidos o sin abrir, tildes frecuentes, enlaces acortados o sin https y datos de salud de una persona. Lo que se puede arreglar solo trae su corrección. La revisión con IA (`MassMessageAiService`) evalúa ortografía, gramática, claridad, tono, privacidad y datos que falten, sin cambiar fechas, lugares ni cifras; solo se aplica lo que está tal cual en el texto. La API vuelve a correr las reglas antes de confirmar.
- **Imagen**: se mide en el navegador (formato real por sus bytes, peso, tamaño, proporción, transparencias, brillo y nitidez) y se dice qué tan bien queda; «Optimizar» la pasa a JPEG con fondo blanco, como mucho 1600 px de ancho y por debajo de 1 MB si se puede, y «Recortar» la centra en 1,91:1. Se guarda en la base (`MassCampaign.imageData`, JPEG o PNG de hasta 5 MB, revisado por sus bytes) y se sube a Meta (`/media`) al enviar; el id se vuelve a pedir pasados 25 días. La IA revisa si el texto de la imagen se lee, sus errores, datos personales, contenido inadecuado y si concuerda con el mensaje.
- **Plantillas**: `MASS_MESSAGE_TEXT` (sin imagen) y `MASS_MESSAGE_IMAGE` (encabezado de imagen), 2 variables cada una: el primer nombre (o «paciente») y el comunicado. La API pregunta a Meta (con el id de la cuenta de WhatsApp Business) si existe, si está aprobada, su encabezado y su cuerpo, que es el que usa la vista previa; también la calidad y el nivel de mensajes del número.
- **Envío** (`MassMessageSenderService`): la previa dice a cuántos les llega y qué impide enviar. Al confirmar hay que escribir esa cantidad: entonces se toma la foto de destinatarios (`MassCampaignRecipient`), sin quienes pidieron la baja ni quienes bloquearon a la clínica en Meta (error 131050 en el libro de mensajes). Cada 20 s, solo en el horario de la Ley 2300 (lunes a viernes de 7 a 19 h, sábados de 8 a 15 h, sin domingos ni festivos), cada envío activo manda una tanda al ritmo elegido (60 por minuto por defecto), con un turno en la base para que dos vueltas no trabajen el mismo. Antes de cada mensaje revisa la pausa y la baja. Un error de la persona la deja «fallida» y sigue; un error de la clínica (plantilla, token, cuenta, imagen) pausa el envío con el motivo y la persona sigue en cola. Lo entregado y lo leído salen del libro de mensajes (`WhatsappMessageLog`, tipo `MASS_MESSAGE`) por el id de Meta. Se puede pausar, reanudar, cancelar lo que falta y reintentar los fallos pasajeros.
- **Bajas** (`MassMessageOptOut`): el asistente atiende «no más comunicados», «stop» o «no quiero más mensajes» (y «activar comunicados» para volver) con frases fijas, sin IA, después de la emergencia; vale para el número que escribe y, si escribe con el número oculto, también para el teléfono de sus fichas. No toca los recordatorios. Por Telegram no aplica. El administrador también registra o quita bajas en el panel.
- **Actividad de usuarios**: guardar o eliminar una lista, la prueba, la confirmación, pausar, reanudar, cancelar o reintentar y las bajas del panel quedan con quién y cuándo.

---

# Parte 3 · Bitácora de cambios

Una línea por ajuste o mejora, la más reciente arriba: fecha, qué cambió para quien usa el sistema y el commit si lo hay.

- **2026-12-27** — En «Envíos de documentos», la consulta sin ningún celular ya no repite el motivo. Antes decía «Sin celular utilizable — Sin un celular utilizable» y «No le llegó: Sin un celular utilizable: Sin un celular utilizable»; ahora dice cada cosa una vez, en la pantalla y en el Excel. Un motivo que agrega algo, como «el celular del HIS es de otro paciente en AgenIA», se sigue mostrando.
- **2026-12-27** — Cuando AgenIA crea en el hospital un paciente que no existía, le pone el tipo de documento según su edad: registro civil hasta los 6 años, tarjeta de identidad de 7 a 17 y cédula desde los 18. Antes los dejaba a todos con cédula, también a los niños, y ese dato va a los RIPS y a la factura. Un adulto extranjero sigue quedando con cédula, porque el chat no pregunta el tipo. Aplica cuando se actualice el agente del hospital.
- **2026-12-27** — Cuando el hospital le da a otra persona la hora de una cita, AgenIA ahora se entera. Cancela la cita del paciente que la tenía, le avisa como a cualquier cita cancelada por el hospital y deja de mandarle recordatorio. La hora queda con la cita de la otra persona, y ninguno de los dos recibe una asistencia que no es suya. Antes la cita seguía viva en AgenIA. El 23 de diciembre a dos pacientes del asistente les llegó el recordatorio de una hora que ya era de otros, y al cancelar, el hospital no borró nada. Si el hospital solo corrigió el documento y el nombre es el mismo, no se cancela nada. Requiere actualizar el agente del hospital.
- **2026-12-23** — En Mi Agenda, los médicos de una clínica conectada a un hospital ya no ven «Iniciar historia» en sus citas atendidas, ni a la vista ni en el menú «…»: abría una historia que se queda en AgenIA y no llega al hospital. Nadie la había usado. En las citas del hospital ya atendidas el menú «…» quedaba vacío y no sale. En una clínica sin hospital conectado, el botón sigue.
- **2026-12-23** — La entrada al panel, Rastreo de paciente, Soporte y ayuda y Cambiar mi clave quedaron con iconos, como las pantallas del médico; al entrar, un botón deja ver la clave que se escribe. Y dos arreglos. Rastreo le decía al médico que la clínica no estaba conectada al hospital y que no había registro de la confirmación, cuando es su perfil el que no ve esos datos: ahora lo dice así. Y al volver a la agenda desde una historia larga, la pantalla quedaba bajada hasta el final: ahora empieza arriba. El rol «Médico Especialista» ahora se llama «Médico».
- **2026-12-23** — El médico digita menos: la cantidad total de cada medicamento sale calculada (1 tableta cada 12 horas por 30 días son 60), también al formular a mano, con un botón. Después de dictar, «Revisar lo que llené» lleva al primer dato de la IA, y lo que falta de una orden lleva al dato vacío. La onda de la voz, que casi no se movía, ahora sube y baja con lo que se dicta. En los signos vitales ya no queda tapado el botón «Está bien». La pantalla «Seguimiento de crónicos» quedó con iconos, los exámenes de cada persona siempre en el mismo sitio y los días que lleva sin control.
- **2026-12-23** — Pantallas del médico más gráficas. Mi Agenda dice de un vistazo cuántos pacientes lleva, cuántos faltan y quién sigue. En la atención, una barra con las partes de la consulta muestra cuáles están listas y cuántos datos de la IA faltan por revisar, y «Está bien» lleva al siguiente; lo que falta para terminar sale por partes, y una posible alergia, en rojo dentro del medicamento. Al dictar se ve la onda de la voz, y la IA propone también los datos administrativos de la consulta. En la historia del hospital, los signos y exámenes salen como cifras y las casillas marcadas con su chulo. El menú se recoge al atender, y se corrigió el servicio que se veía en la atención: ahora es el de la cita.
- **2026-12-23** — Aviso de paciente crónico para el médico: al abrir la atención (y en «Historia del hospital») ve la enfermedad, si se pasó de 3 meses sin control, qué exámenes tiene, cuáles faltan y el tratamiento que trae formulado, con la fecha hasta la que alcanza. Con un botón pasa los que faltan a las órdenes, y al terminar AgenIA le pregunta si algo quedó pendiente. El agente ahora también consulta las fechas de laboratorio de los pacientes con cita cercana.
- **2026-12-23** — Médicos: «Mi Agenda» nueva, que cabe en la pantalla y en el celular, con las citas por día, el que sigue resaltado, buscador y conteo por estado. Y en «Atender (ensayo)», un asistente de IA: el médico dicta la consulta y se llenan los campos, que quedan marcados hasta que los revise, y puede pedir un análisis del caso con diagnósticos para considerar. Nace apagado; lo enciende el Administrador en Espejo → Resumen de la atención. De paso, el panel vuelve a permitir el micrófono, bloqueado desde el 7 de noviembre. En la tabla de citas del personal, el estado sale en español.
- **2026-12-23** — Seguimiento de crónicos: un examen que el laboratorio recibió y no validó sale como «Recibido, sin validar», con su fecha y su filtro, y ya no cuenta como pendiente. De junio a septiembre el laboratorio dejó sin validar 3 de cada 4, y esas personas habrían salido como si les faltara el examen.
- **2026-12-23** — Nueva pantalla «Seguimiento de crónicos» para el administrador: carga el listado de la EPS, lo compara con el hospital y dice quién lleva más de 3 meses sin control y a quién le faltan exámenes de los últimos 6, con descarga en Excel para llamar. No le escribe a nadie. Para saber qué exámenes ya se hicieron, el hospital debe correr un script de permisos.
- **2026-12-22** — Atención médica: el médico ve arriba las alergias y los resultados de exámenes que ya están escritos en la historia del hospital, y al formular sale un aviso si el medicamento puede chocar con una alergia. Solo avisa. Los informes del laboratorio todavía no se traen: falta que el hospital diga dónde están.
- **2026-12-22** — Historia del hospital para el médico: se guarda comprimida, además de cifrada. El día que se encendió, las copias de seguridad pasaron de 56 a 470 MB. Las ya guardadas se comprimen solas en segundo plano. El médico la ve igual.
- **2026-12-22** — Atención médica en AgenIA (ensayo): el buscador de medicamentos ya no muestra los artículos del almacén del hospital (repuestos, alimentos, papelería), que CNT guarda en la misma lista. Siguen saliendo las tiras, lancetas y demás insumos que los médicos formulan.
- **2026-12-22** — Asistente virtual, cuatro arreglos del diagnóstico del día. Quien agendó una cita por un chat la puede cancelar o cambiar desde ese mismo chat aunque el hospital tenga otro celular en la ficha (solo esa cita, no las demás del paciente). La oferta de la lista de espera aclara que la hora del plazo no es la hora de la cita: un paciente la confundió y canceló la suya. «Un control para la presión arterial» ya no se toma como medicina general: le dice con quién comunicarse. Y «está confundido de número» se atiende como número equivocado.
- **2026-12-22** — Borrar una clínica entera (Súper Administrador) ya funciona con las que tienen espejo. Antes se detenía sin borrar nada: por la cola de sincronización, los conflictos de la bandeja, los avisos masivos, las campañas o la historia traída del hospital, y también si había más de unos 32.000 cupos y citas. Sigue sin tocar nada en el hospital.
- **2026-12-22** — Ensayo de la atención médica en AgenIA: el médico que el Administrador ponga en la lista ve «Atender (ensayo)» en sus citas y llena la consulta externa o el control de crónicos con los mismos campos del hospital, más diagnósticos, medicamentos, exámenes, remisiones, interconsultas e incapacidad. No vale como historia clínica, no llega al hospital y no cambia la cita. Nace sin ningún médico, o sea apagado.
- **2026-12-22** — El médico puede ver en AgenIA la historia completa que tiene el hospital de sus pacientes con cita: botón «Historia del hospital» en Mi Agenda, solo lectura. Nace apagada; la enciende el Administrador en Espejo → Resumen de la atención. Es la primera parte de `docs/PLAN_ATENCION_MEDICA.md` (que el médico atienda en AgenIA en espejo con CNT); registrar la atención y llevarla a CNT todavía no está.
- **2026-12-17** — Asistente virtual: nunca agenda en las agendas de programa (Gestantes, Hipertensión, Crecimiento y Desarrollo, Planificación Familiar), ni ofrece sus cupos a la lista de espera ni mueve citas hacia ellas, aunque estén en WhatsApp ON. El 17 de diciembre la lista de espera le dio a un señor un cupo de medicina general que el hospital había liberado en la agenda de Gestantes, y el hospital tuvo que cancelarlo. Las citas que el hospital pone en esas agendas siguen recibiendo recordatorio, y el personal sigue agendando en ellas desde Agendamiento.
- **2026-12-16** — Límite de citas por paciente: solo cuentan las citas del mismo servicio que el paciente pide. Antes contaban todas: una paciente con tres citas de odontología del hospital en diciembre no pudo pedir medicina general por el chat, y quien tenía odontología un día no podía pedir medicina general para ese mismo día (de 25 rechazos por el límite, 17 venían de citas de otros servicios). Los máximos (1 al día y 3 al mes) no cambian.
- **2026-12-16** — Asistente virtual: quien pregunta la hora o el día de una cita que ya tiene con otras palabras («Hoy tengo una cita de odontología y quiero saber la hora», «Necesito saber la hora de mi cita con psicología») recibe sus citas con la hora. Antes, con el menú de servicios abierto, recibía que por este medio no se agendan citas de ese servicio, aunque la cita estaba en AgenIA (pasó el 15 de diciembre). No cambia para quien pregunta por cupos o pide una cita.
- **2026-12-09** — Más arreglos del diagnóstico del 9 de diciembre en el asistente. **Servicios:** «Resultados examenes», «Consulta resultado de exámenes», «Consulta con cardiologo» y «Servicio de curación» reciben que por este medio no se agendan y con quién comunicarse, y «Son autorisaciones», que por aquí solo se agendan citas (antes, «no logré entender bien su respuesta»). **Día u hora en vez de SÍ o NO:** a una oferta de la lista, «Para la tarde por favor» o «¿me la puede poner al medio día?» reciben cuál es el cupo y si hay otro (15 en 30 días recibían «necesito un SÍ o un NO»); a «¿le anoto en la lista?», «¿y para mañana?» recibe que no hay otros cupos y qué hace la lista; y tras cancelar, «me gustaría que fuera antes del lunes» es querer otra cita. **EPS:** «B subsidiado» elige la B, y «S» pregunta si es Salud Total o Sura (antes, las dos: «no puedo agendar citas de esa EPS»). **SÍ o NO:** una «S» o una «N» solas valen como SÍ y NO en las preguntas de SÍ o NO, menos en la de la EPS; la autorización de datos no cambia.
- **2026-12-09** — Arreglos del diagnóstico del 9 de diciembre en el asistente. **Lista de espera:** un número recibe una sola oferta a la vez (con dos, el SÍ o el NO caía en cualquiera: una mamá que escribió «Bueno muchas gracias yo espero en la lista» quedó con la cita de las 6:30 de su hija); «yo espero en la lista», «sigo esperando» o «prefiero esperar otro» son NO aunque empiecen con «bueno»; contestar «¿le anoto?» con el documento cuenta como SÍ; «Sisi» es SÍ; «cancelar la solicitud» saca de la lista, y quien pide cancelar sin tener citas recibe la pregunta de si sale de la lista (antes «no tiene citas», cuatro veces a la misma persona). **Avisos de citas que el bot no gestiona:** con varias, el asistente pregunta de cuál deja el aviso, y si el paciente nombra un día sin cita no deja ninguno (antes avisaba de todas: un paciente que hablaba de un cupo de la lista dejó avisos de cancelar su odontología y su examen). **EPS:** «No es Salud Total, es Sura» a mitad del agendamiento cambia la EPS y muestra sus cupos. **Documento:** «1O54918061» se lee 1054918061 y con dos documentos en un mensaje pide uno. **Consulta de citas:** «me puede recordar una cita» y «para confirmar cita… para cuándo» la abren, y la IA de preguntas ya no dice que no tiene acceso al sistema.

- **2026-12-02** — Autorización de datos: el recordatorio que recibe quien escribe otra cosa en vez de sí o no ahora empieza por lo que falta: «Para seguir con su cita solo me falta su respuesta (por ahora no necesito más datos)», la misma pregunta y «Responda solo SÍ o NO»; si ya había escrito lo que quería (el servicio, su documento), le dice que quedó anotado y después del sí sigue desde ahí. En la primera semana, de 149 personas a las que se les preguntó, 13 no contestaron, y al recordatorio respondían «Hola», su nombre, su documento o «necesito una cita». El aviso completo no cambió.
- **2026-12-02** — Asistente virtual: con un solo horario en el menú, «Sí», «Ok», «listo» o «👍» eligen ese horario (antes recibían «no fue posible ubicar esa opción» y contaba como intento fallido: 5 veces en una semana, con 21 de 156 menús de un solo horario); igual al cambiar la fecha. Y quien pide «lectura de exámenes» (de 10 a 17 personas por semana), «crecimiento y desarrollo» o «control prenatal» con otra escritura recibe que por este medio no se agenda y con quién comunicarse, como con odontología, en vez de «no logré entender bien su respuesta».
- **2026-11-27** — Bandeja: los casos que nadie tomó se cierran solos cuando ya pasó el día de su cita. Si el paciente asistió ese día (a esa cita o a la nueva que le dio el hospital), quedan como «Se cerró sola»; si no asistió o el hospital no lo registró, como «Venció sin resolución», con la fecha y lo que pasó en la nota. Antes esperaban 7 días: ese día había 10 casos de citas ya pasadas entre los 23 abiertos, y en 5 el paciente ya había asistido a su cita nueva. El mismo día de la cita el caso sigue abierto; uno que alguien tomó sigue con los 7 días.
- **2026-11-27** — Resumen de la atención. **Clave de los PDF:** el encabezado de cada documento decía «Historia» con el número de la consulta, y en el hospital la historia es el documento del paciente: se veían dos números que no coincidían y en una prueba no se pudo abrir el PDF. Ahora dice «N.º de consulta», y el asistente, el correo y la página explican la clave: el número de documento del paciente, sin la sigla, sin puntos ni espacios, y en qué termina. Un documento con letras las conserva en la clave. **Calma:** se puede leer la historia desde 10 minutos después de guardada (antes 30). En el Hospital San Vicente quedó en 15 (antes 120), así que el aviso llega unos 15 a 22 minutos después de la consulta. Con 15 minutos, 2 de cada 100 consultas tienen una orden que el médico escribe después: no va en lo enviado y aparece en el enlace con la relectura del día siguiente.
- **2026-11-26** — Lista de espera: ya se puede salir. Quien le escribe al asistente «Salir de la lista», «no quiero recibir más ofertas» o «ya no la necesito» sale de la lista en cualquier paso, y la oferta, la respuesta al NO y la anotación le dicen cómo. Antes no había forma: «no quiero más ofertas» se tomaba como NO a ese cupo («usted sigue en la lista») y el médico director del Hospital San Vicente recibió el menú de servicios al escribir «Quiero salir de la lista de espera»; a él y a otro paciente se les sacó a mano. Al tercer día con cupos que no le sirven, o con el primer NO de quien ya tuvo cita de otro servicio, el asistente deja de ofrecerle cupos y le pregunta si todavía necesita la cita (sin respuesta en 24 horas, sale): de 111 ofertas a quien ya llevaba tres NO, solo 4 terminaron en cita. En la Caja Negra, la ventana de la lista de espera muestra las ofertas, los días rechazados y el último rechazo de cada persona, y tiene «Quitar de la lista», que queda en la Actividad de usuarios. Para los administradores y agentes de reservas de todas las clínicas.
- **2026-11-26** — Resumen de la atención: buscador en «Revisar contra el HIS» por la cédula del paciente o por el número de la consulta. La lista solo trae las 40 más recientes y en un día llegan unas 170: la consulta de una paciente atendida a las 6:30 a. m. estaba en el puesto 150. La columna «Historia» pasa a llamarse «Consulta» (también en Envíos de documentos), porque es el número de la consulta y no la historia del paciente. Buscar por cédula queda en la Actividad de usuarios.
- **2026-11-25** — Estadísticas para compartir: sección nueva «¿Qué tan ocupada estuvo la agenda de los médicos?». Mes a mes y por médico, cuántos cupos agendó el personal, cuántos el chat y cuántos quedaron sin agendar (libres hasta su hora), con la ocupación. Por médico va primero el que dejó más cupos sin agendar, con su código del hospital y si se agenda por chat. En el Hospital San Vicente: octubre 82 %, noviembre 89 %; casi todo lo libre está en agendas apagadas para el chat (médicos disponibles, AP04) o en los programas de hipertensión.
- **2026-11-25** — Médicos disponibles del hospital en el chat. Las agendas funcionales que se muestran igual al paciente (MDD1 y MDD2, «Médico general») cuentan como la misma cita si el hospital pasa una cita de una a la otra a la misma hora: ni aviso ni caso. Si el hospital le asigna un médico con nombre a la misma hora, al paciente le llega «su cita ya tiene médico asignado: Dr(a). …; la hora sigue igual» y el caso de la Bandeja se cierra solo. Una agenda funcional ya no se toma como el médico que la persona pidió para la lista de espera. Queda listo para los médicos disponibles del Hospital San Vicente (MDD1 y MDD2, 314 cupos de medicina general en 12 días que el chat no ve), pero siguen apagados: MDD1 es la agenda del día para quien llega sin cita, y se decidió esperar a que el hospital diga para qué usa cada una.
- **2026-11-25** — Lista de espera: si el hospital no tiene registrada a la persona que acepta un cupo, el asistente le pide la fecha de nacimiento y el sexo con el cupo guardado y le agenda ese mismo cupo; si no termina en una hora, vuelve a la lista en su puesto. Antes la cita se reintentaba 14 minutos, se rendía y se le decía que no quedó registrada (dos personas el 24-nov). Quien se anota con el documento del primer mensaje ya no queda como «Paciente»: se le pide el nombre. A quien acepta un cupo sin régimen, su respuesta ya le reserva el cupo. Y cuando los cupos que quedan están apartados para otras personas (casi siempre ofertas a la lista), el asistente lo dice así en vez de «por este medio ya no quedan cupos» (76 veces el 24 y el 25-nov sin reserva configurada); la Caja Negra lo marca `porApartados`.
- **2026-11-22** — Alertas de posible emergencia a las personas que elija la clínica. Cuando el asistente le indica a un paciente llamar al 123 o ir a Urgencias, ahora avisa por WhatsApp, a cualquier hora, a la lista de Configuración › Datos de la clínica › Alertas de posible emergencia (hasta 5 celulares), con el teléfono del paciente y lo que escribió, para que alguien lo llame. Sale con una plantilla nueva de Meta, «Alerta de posible emergencia (al personal)» (`alerta_posible_emergencia`, Utilidad), que la pantalla explica cómo crear; sin ella solo llega a quien escribió en las últimas 24 horas. «Enviar prueba» comprueba cada celular. Si no le sale a nadie, el equipo técnico recibe una alerta. Antes iba al teléfono de soporte, que en Anserma es un fijo: ninguna de las 11 alertas del 22-oct al 21-nov llegó. Además, la IA ya no deriva al 123 a quien cuenta que ya está en Urgencias o en ambulancia y pide cancelar, ni a quien pide cita por una enfermedad conocida sin un síntoma agudo nuevo: de esas 11, solo una era una emergencia en curso, y a cuatro personas se les cortó la cancelación. Para los administradores de todas las clínicas.
- **2026-11-21** — Teléfono de soporte del Hospital San Vicente corregido a +57 606 853 8860, el conmutador publicado en hsvpanserma.gov.co. Estaba sin indicativo, y la alerta de posible emergencia usa los dígitos tal cual: `6068538860` es para WhatsApp un número de Malasia. Las 10 alertas del 22-oct al 11-nov fallaron en Meta (131026, ninguna entregada, ni a un tercero ni al hospital), aunque la Caja Negra las registró como avisadas. El panel ya guarda los fijos con indicativo, pide + en los de otro país y dice que un celular solo recibe la alerta si le escribió al asistente en las últimas 24 horas.
- **2026-11-21** — Configuración más fácil de operar (Fase 4 de [PLAN_NAVEGACION.md](../PLAN_NAVEGACION.md)). Nueva sección Datos de la clínica: el Administrador ya puede cambiar el teléfono de soporte, que antes registraba solo el equipo de AgenIA. Un celular se guarda con su indicativo (sin él, la alerta de posible emergencia saldría a un número que no existe), el campo no se deja vacío y, con un fijo, la pantalla y el Resumen avisan que esas alertas no llegan por WhatsApp. Los interruptores ocupan una fila, con «¿Qué pasa si lo apago?» desplegable; los que dependen de otro apagado se ven atenuados y lo dicen. Los formularios dicen «Hay cambios sin guardar» y salir de la sección pide confirmación. Para los administradores de todas las clínicas.
- **2026-11-21** — Lo suelto ya está en Configuración (Fase 3 de [PLAN_NAVEGACION.md](../PLAN_NAVEGACION.md)). «Límite de citas» sale del menú y pasa a Qué puede hacer el asistente (la dirección vieja lleva allá y lo explica). El modo de agenda y la configuración de los avisos a los agendadores pasan a Hospital (espejo); el Espejo y la Bandeja siguen mostrando cómo están, con el enlace para cambiarlos. Encuestas tiene su dirección, `/dashboard/encuestas`. El Resumen dice a cuántas personas llegan los avisos y si no están saliendo. En el celular, el contenido de Configuración ya no se corta por la derecha. Las visitas a las secciones de Configuración vuelven a quedar en la Actividad de usuarios, y los mensajes del sistema que nombraban las pestañas de antes dicen dónde está cada cosa ahora. Para los administradores; el agendador sigue viendo en la Bandeja si recibe los avisos.
- **2026-11-21** — Configuración por secciones (Fase 2 de [PLAN_NAVEGACION.md](../PLAN_NAVEGACION.md)): ya no va en pestañas. A la izquierda, un Resumen que dice de un vistazo qué está encendido y qué falta (cada línea lleva al ajuste exacto, y arriba van en amarillo WhatsApp o la IA sin conectar, la base de conocimiento vacía o la falta del teléfono de soporte), y una sección por tema: Qué puede hacer el asistente, Agenda que ofrece el asistente, Recordatorios, Nombre, tono y voz, Base de conocimiento, Privacidad (Ley 1581), Canales e IA y, con espejo, Hospital (espejo). Lo que antes estaba apilado en «Asistente Virtual» quedó repartido; «Días sin citas» y «Horarios que ofrece» (que ahora se guarda al instante, sin el botón del nombre) están en Agenda que ofrece el asistente; los médicos nuevos del hospital, en Hospital; y Estadísticas para compartir, en Analíticas, con el botón «Compartir estas cifras». Los enlaces de antes llevan a la sección nueva. El Centro de ayuda tiene un tema por sección. Analíticas se llama así también en su página (antes «Business Intelligence»). Para los administradores de todas las clínicas.
- **2026-11-21** — Menú del panel en grupos (Fase 1 de [PLAN_NAVEGACION.md](../PLAN_NAVEGACION.md)): el del administrador pasa de una lista de hasta 22 opciones a cinco grupos con encabezado, en el orden en que se trabaja (Operación diaria, Comunicación con pacientes, Agenda y catálogos, Indicadores, Administración), con la Bandeja de sincronización y Solicitudes de más citas arriba (antes la Bandeja iba de 19.ª). La opción en la que se está queda resaltada; en el celular, las opciones ya no salen como botones encima de cada página: se abren con «☰ Menú». La Visión General muestra solo las tarjetas de Operación diaria (y Agendamiento para el agente). Nombres: Agendas y cupos, Encuestas, Padrón EPS, Analíticas, Servicios de salud, Solicitudes de alta y Soporte y ayuda (también en los mensajes del asistente de Telegram); 📄 para Envíos de documentos. Las categorías del Centro de ayuda son ahora los mismos grupos y el asistente de soporte nombra cada opción con su grupo. Ninguna pantalla cambió de dirección ni de permisos. Para el personal de todas las clínicas.
- **2026-11-21** — Plazo para agendar con «Sábados por el asistente» encendida: el sábado ya no cuenta, como el domingo, y se sigue ofreciendo. El hospital abre la agenda del sábado ese mismo sábado y es para la zona rural; contarlo dejaba al asistente, de miércoles a viernes, con un día menos. El jueves 19 llegaba hasta el lunes 23 (un médico, lleno) mientras el hospital ya agendaba el martes 24: 46 personas oyeron «escríbanos desde el viernes» y la lista de espera llegó a unas 74. Con 4 días, un jueves ahora ofrece hasta el martes y un viernes hasta el miércoles. Aplica a los cupos que ofrece el asistente, la reserva, el cambio de fecha, la lista de espera, los mensajes «agendamos hasta el…» y el ejemplo de Configuración.
- **2026-11-21** — Registro del paciente cuando el documento llega antes: quien dio su documento en el primer mensaje, o eligió un sábado sin ser de zona rural y luego otro día, ya no pasa sin registro («Listo, Paciente»). Si AgenIA no tiene su ficha completa, el asistente le pide escribir de nuevo el documento y le registra con nombre, apellidos, nacimiento y sexo. Una ficha con el nombre de relleno «Paciente Registrado» se trata como de paciente nuevo y se corrige al agendar, y AgenIA ya no le entrega al hospital lo necesario para crear un paciente con ese nombre. El 21-nov el hospital rechazó una cita así y, al reintentar, quedó en su sistema un paciente «Paciente Registrado» (cita del miércoles 25, 11:30 a. m.), que se corrige en el hospital.
- **2026-11-20** — Política de tratamiento de datos publicada por AgenIA. En Configuración › Asistente Virtual, dentro de «Autorización de datos (Ley 1581)», el recuadro «Página de la política en AgenIA»: el administrador escribe los datos de la clínica (razón social, municipio, dirección, teléfonos, correo, área que atiende los reclamos y fecha de vigencia; NIT y horario opcionales) y se publica la página `/politica-de-datos/<clínica>`, para leer en el celular o imprimir. Trae, según la Ley 1581 de 2012 y el Decreto 1377 de 2013, quién es el responsable, qué datos se tratan y para qué, datos de salud y de menores, cómo se pide la autorización, uso de inteligencia artificial, con quién se comparten, derechos, cómo reclamar y en qué plazos, cuánto se guarda cada cosa, seguridad y vigencia. «Usar este enlace en la autorización» la deja como el enlace que dan el asistente y los formularios. Sirve para reemplazar las políticas genéricas de Mi Colombia Digital que hoy tiene publicadas el hospital. Nace sin publicar: nada cambia hasta que la clínica complete sus datos.
- **2026-11-20** — Autorización de tratamiento de datos (Ley 1581). En Configuración › Asistente Virtual, «Autorización de datos (Ley 1581)»: encendida, antes de agendar el asistente saluda, explica para qué se usan los datos y pregunta SÍ o NO. Con SÍ queda guardado y sigue (si el primer mensaje ya decía qué cita quería, sigue con eso); con NO se despide con amabilidad y le da el teléfono y la ventanilla. Se pregunta una vez por número y por canal, y otra vez solo si la clínica cambia la versión de la política; no se pregunta para cancelar, cambiar la fecha o consultar, ni al responder un recordatorio, la lista de espera o los documentos. «Retiro mi autorización» la retira. Cada pregunta y respuesta queda guardada como prueba (no se purga). A quien ya autorizó, el resumen de la cita no le repite el párrafo legal. Las cifras están en Canales en vivo («Autorización de datos», 7, 30 o 90 días), en la página de estadísticas para compartir y, por paciente, en Pacientes. Los formularios de solicitud de alta y de más citas exigen ahora una casilla de autorización. Nace apagada: nada cambia hasta encenderla.
- **2026-11-19** — Sábados por el asistente: el chat ya no dice que los sábados son para la zona rural. Los ofrece a todos, como un día más; al dar el documento revisa la zona en la ficha del hospital y, si no dice rural, le pide a la persona con amabilidad que se comunique con el hospital (con su teléfono) o se acerque a la ventanilla para la cita del sábado, y le muestra los horarios de otros días, ya sin sábados. Se quitaron la opción «Vivo en zona rural: ver citas del sábado», el menú del sábado con su aviso y la invitación a escribir «sábado». El tope del 50 % y la revisión al confirmar, al cambiar la fecha y en la lista de espera siguen igual.
- **2026-11-19** — Sábados por el asistente: la lista de pacientes de zona rural que manda el agente ya se activa. El primer envío (27.701 documentos, el 19-nov a las 3:07 p. m.) quedó guardado con la hora corrida 5 horas, porque la base de producción trabaja en la hora de Bogotá, y al cerrarlo el servidor no lo reconoció: conservó la lista anterior (vacía) y los sábados siguieron cerrados para el asistente. Ahora la hora se guarda en UTC; el siguiente envío del agente (cada hora, mientras no haya lista) la activa sin hacer nada más. El mismo ajuste corrige el conteo del tope por médico y día para las citas de la noche.
- **2026-11-19** — Configuración › Asistente Virtual: «Sábados por el asistente». Con «Solo zona rural», el asistente agenda los sábados solo a personas que el hospital tiene con zona de residencia rural (el campo «Zona» de su ficha), y como mucho el porcentaje elegido de la agenda de cada médico ese día (por ejemplo, 50 %); el resto queda para agendar en el hospital. El menú de horarios ya no muestra los sábados: trae la opción «🌾 Vivo en zona rural: ver citas del sábado», y también los muestra si la persona escribe «sábado». Al dar el documento, el asistente revisa la zona; si no dice rural, le explica por qué y le muestra los otros días. Aplica al agendar, al cambiar la fecha y a la lista de espera. El agente del hospital manda una vez al día la lista de documentos con zona rural (solo con la regla encendida; requiere actualizar el agente). Los demás días no cambian, y el personal y el hospital agendan sábados como siempre. Nace en «Sin regla especial»: nada cambia hasta configurarlo, y mientras los sábados sigan en «Días sin citas», siguen cerrados para el asistente.
- **2026-11-19** — Resumen de la atención: los PDF que recibe el paciente llevan clave, su número de documento sin puntos ni ceros a la izquierda. Vale por WhatsApp, por Telegram y en lo que descarga de su página, y es la misma clave que ya tenía el correo. El asistente le dice cuál es al mandarlos, sin escribirla. Las imágenes de cada hoja se siguen enviando sin clave, y en el panel el personal ve los documentos sin clave.
- **2026-11-19** — Resumen de la atención, listo para el piloto. **Relectura:** AgenIA vuelve a leer cada historia una vez, un día después, y el enlace y «mis documentos» muestran lo que el médico agregó o corrigió. Si la corrección agrega un tema sensible, la consulta deja de entregarse. Un celular nuevo o una entrega en farmacia no cuentan como cambio. Requiere actualizar el agente del hospital. **Alertas técnicas** nuevas, en la categoría «Documentos de la consulta»: la lectura del hospital se detuvo (con el error que reporta el agente), los avisos no están saliendo, la plantilla de Meta no se puede usar y muchos avisos no se entregan. **Envíos de documentos:** «Solo a quienes no les llegó», en pantalla y en el Excel, con el porqué de cada uno, para que el hospital actualice los celulares. **Remisión:** la prioridad sale con el nombre que el hospital configure en el encabezado, y nunca como un número suelto. **Aviso:** por WhatsApp dentro de las 24 horas, y por Telegram, dice lo mismo que la plantilla aprobada en Meta, con «no quiero resúmenes» al pie. La página del paciente se titula «Historia clínica · Resumen de su atención».
- **2026-11-19** — Resumen de la atención: el resumen dice «Historia clínica» en el título, como pidió el hospital. El primer documento que recibe el paciente se titula «Historia clínica · Resumen de la atención» en el PDF, en la imagen y en la página del paciente, y en WhatsApp el PDF se llama «Historia_clinica_» con la fecha de la consulta (antes «Resumen_»). Ese mismo día, en el hospital de Anserma, se llenó el «Encabezado de los documentos» (nombre, NIT, dirección, teléfonos y logo) y se registró la plantilla «Documentos de la consulta» (`documentos_consulta`), ya aprobada por Meta.
- **2026-11-17** — Asistente virtual: «Particular» va de última en el menú de EPS y, al elegirla, el asistente aclara que es de pago directo (la paga el paciente en el hospital; su EPS no la cubre) y pregunta si continúa; con «No» vuelve a mostrar las EPS. Antes era la primera opción: de 4 citas particulares del chat, una fue de quien creyó que «particular» era una cita normal y otra de quien respondió «A» por costumbre, y 3 de las 4 personas no asistieron.
- **2026-11-17** — El padrón manda sobre el régimen de la ficha. Al agendar (chat, lista de espera, panel) o al cambiar la fecha por el chat, si el padrón vigente de la EPS de la cita dice sin dudas que la persona es subsidiada o contributiva y la ficha dice otra cosa, la ficha queda con lo del padrón y la cita va al hospital con el convenio de ese régimen; antes solo llenaba una ficha vacía (había 29 fichas con el régimen cruzado). En el panel sigue mandando el régimen que el personal cambie a propósito.
- **2026-11-17** — Conexión con el hospital: cambiar la fecha de una cita que agendó el hospital ya no la deja como particular. La cita nueva conserva el convenio de la que se mueve cuando AgenIA no sabe su EPS (las del hospital llegan así); antes salía como PARTICULARES (26): el 3 de noviembre una paciente de Sura subsidiado cambió la fecha por el chat y su cita quedó para pago directo. Requiere actualizar el agente del hospital.
- **2026-11-17** — Asistente virtual, el documento del paciente. **Qué documento:** todas las preguntas por el documento (agendar, lista de espera, cancelar, cambiar la fecha y consultar) piden «el número de documento del paciente» y dicen que puede ser cédula, tarjeta de identidad o registro civil; decían solo «cédula» y una encuesta pidió «la opción si es C.C., T.I.». **Corregir el número:** si el padrón de la EPS no tiene el documento, el asistente muestra el número que leyó y, la primera vez, deja escribir el correcto sin empezar de nuevo (conserva el horario elegido y la lista de espera); si el segundo tampoco está, cierra con el enlace de Solicitudes de Alta y el teléfono del hospital. Ese mismo día alguien escribió 1054… en vez de 1058… y tuvo que repetir todo. **Sin oferta de particular:** ese aviso ya no invita a agendar como particular (pago directo), porque quien sí tenía derechos llegaba a recepción con una cita que había que pasar a su EPS. **Para el hospital:** consulta de solo lectura `PACIENTES_NUEVOS_AGENIA_SOLO_LECTURA.sql` para ver qué citas de AgenIA llegan a recepción con un convenio que el paciente no tiene en su lista o como particulares (§13).
- **2026-11-17** — Copias de seguridad fuera del servidor y guía de rescate. **Para el equipo técnico:** `./respaldo.sh`, desde el computador del equipo, trae del servidor en unos 30 segundos todo lo necesario para volver a levantar el sistema en otro lado —la base completa, Redis, los secretos de `.env.production`, la configuración real del proxy, del vigía, de los cron, de SSH y de fail2ban, y los certificados con la landing— a `respaldos/<fecha>`, comprueba cada archivo con su huella, la prueba restaurándola en una base desechable si Docker está encendido y conserva las últimas 30 (con `--cifrar`, en un archivo cifrado con frase). Nada se detiene en el servidor. `docs/emergencia/RESCATE_VPS.md` explica, para que una IA lo ejecute sabiendo solo la IP del VPS nuevo, cómo reinstalar todo con esos datos, fase por fase y con su verificación, y reúne los problemas técnicos ya resueltos. **Por dentro:** el instalador ahora publica `/api/padron/*` (sin eso, la carga del padrón fallaba en una instalación nueva) y la instalación remota ya no copia notas locales ni `.env` al servidor; `respaldos/` y `respaldo.sh` quedan fuera de git (la carpeta), de las imágenes y del rsync.

- **2026-11-17** — Asistente virtual, tres arreglos del diagnóstico de ese día. **Cancelar desde el menú:** «Cancelar una cita», «Cancelación de cita» o «Es para cancelar una cita», escritos cuando el asistente ya mostró el menú de servicios o el de la EPS, llevan a cancelar (le pregunta si deja el agendamiento y, con un «Sí», le pide la cédula); antes contestaba «Perfecto, con gusto le agendo su cita» (12 veces, 10 personas, desde el 28 de octubre). **La última oportunidad:** tras tres respuestas que no entiende, la siguiente se atiende y solo cierra el chat si tampoco se entiende; antes lo cerraba, con la encuesta «Error técnico», aunque la persona hubiera elegido bien («A», «Sí»; 5 de 11 cierres). **Lista de espera desde los horarios:** si no hay otro horario, el mensaje dice que puede escribir «Lista de espera», y escribirlo en ese menú le ofrece anotarse; antes recibía «No logré ubicar esa opción».
- **2026-11-13** — Configuración › Asistente Virtual: «Parte de la agenda para el asistente» (reserva para agendar en el hospital). El administrador elige qué porcentaje de la agenda de cada médico, cada día, puede agendar el asistente; el resto solo se agenda en el hospital, para quien no usa el chat. Con 80 %, de 20 cupos el asistente agenda hasta 16. Aplica al agendar, al cambiar la fecha y a la lista de espera, y se revisa otra vez al confirmar. Cuando el asistente ya tomó su parte, le dice al paciente que por ese medio ya no quedan cupos y le ofrece la lista de espera. El ajuste muestra, por cada uno de los próximos días, cuánto lleva el asistente, su tope, lo que dio el hospital y lo que queda libre, y quién lo cambió por última vez. Solo limita al asistente: el panel y el sistema del hospital agendan como siempre y las citas ya agendadas no cambian. Nace en «Sin reserva»: nada cambia hasta configurarlo.
- **2026-11-13** — Asistente virtual: una queja ya no se trata como un insulto. Si alguien escribe molesto («qué grosería de hospital, tenía cita a las 8 y son las 9», «😡😡😡») sin decir una grosería, el asistente lamenta lo ocurrido, le da el teléfono del hospital para dejar su queja y sigue atendiéndole; antes le decía «necesitamos mantener una conversación respetuosa… cerraremos este chat» y le mandaba la encuesta «Cerrado por insultos» (las tres de octubre eran quejas). El chat solo se cierra por una grosería de la lista, escrita o en una nota de voz. Recordatorios: ninguno sale de noche (de 7:00 a. m. a 8:00 p. m.); los de las citas del sábado que agendó el hospital salían el viernes pasada la medianoche. Y tras el recordatorio, una cita cuya hora ya pasó no se recuerda en el saludo ni se confirma con «¡Gracias por confirmar! Le esperamos…».
- **2026-11-12** — Cambiar la fecha de una cita: el asistente ya no abre el cambio de fecha cuando la persona no tiene ninguna cita y solo está diciendo qué horario le sirve («en la tarde», «la otra a las 6 nos queda muy difícil»); sigue en el paso en que estaba, y en el menú de horarios lo toma como pedido de otro horario. Ese día una persona que elegía horario por nota de voz recibió «¿me indica la cédula para modificar su cita?» y se fue sin agendar. Quien nombra el cambio («cambiar», «mover», «reprogramar»…) sí entra, aunque escriba por un familiar desde otro número. Además, los casos de avisos en cadena de la Bandeja ya no guardan el motivo de un aviso anterior.
- **2026-11-11** — Resumen de la atención: se puede seguir cada envío de principio a fin y aprobar el piloto. **Envíos de documentos:** cada envío muestra su recorrido con la hora de cada paso (el aviso salió, se entregó y se leyó; el paciente pidió los documentos y quedó verificado; cuántos archivos salieron, se entregaron y vio; si abrió la página), y el error de WhatsApp si no se entregó. El registro completo se descarga en Excel, con las consultas que no se enviaron y su motivo (queda anotado quién lo descargó). **Cómo va el envío** y las **estadísticas para compartir** (sección nueva «Los documentos de la consulta llegan al celular», desde el primer aviso a un paciente) muestran las mismas cifras. **Piloto:** recuadro nuevo donde el Administrador lo aprueba escribiendo ENVIAR A PACIENTES; aprobado y sin números del equipo, el aviso sale a los pacientes. Antes, «Enviar» solo funcionaba en modo prueba. Además, tras las respuestas del hospital, los documentos ya no invitan a mostrarlos en la farmacia: son una copia informativa.
- **2026-11-10** — Lista de espera: con el mostrador del hospital trabajando (de lunes a sábado, de 7:00 a. m. a 5:00 p. m., sin festivos), quien recibe la oferta de un cupo tiene 30 minutos para contestar, aunque el cupo sea en varios días; las 2 horas quedan para las ofertas de la noche, el domingo y los festivos. El cupo apartado no aparecía en el chat mientras el personal del hospital lo agendaba: esa mañana, de 21 cupos nuevos de un médico apartados para la lista por 2 horas, el mostrador agendó 16 en la primera hora.
- **2026-11-10** — Si Meta falla un momento al enviar un mensaje, se reintenta. Las respuestas del asistente, sus audios y las plantillas (recordatorios, ofertas de la lista de espera y avisos) se vuelven a intentar dos veces, a 1 y a 3 segundos, cuando Meta responde que no está disponible o con su página de error; lo que es un error definitivo (número inválido, ventana de 24 horas cerrada) no se reintenta. El 9 de noviembre tres mensajes a pacientes se perdieron así, entre ellos la confirmación de entrar a la lista de espera.
- **2026-11-09** — Las citas que agendó el asistente siguen siendo suyas aunque el hospital les cambie el servicio. Si el hospital registra una cita del chat con un servicio que AgenIA no tiene activo (llegan inactivos los servicios nuevos que el hospital crea), la cita sigue recibiendo recordatorio y el paciente puede confirmarla, cancelarla o cambiarle la fecha por el chat; al cambiarla se le ofrecen cupos del servicio de su médico. Ese día, cuatro citas del chat con un médico cuyo servicio el hospital cambió se quedaron sin recordatorio y una paciente no pudo cancelar la suya por el chat. Las citas del hospital de servicios inactivos siguen fuera, y los servicios nuevos se activan en Servicios.
- **2026-11-08** — La auditoría de seguridad quedó desplegada y verificada en producción (procesos sin root, Node 22, Next 16.4.5, cabeceras nuevas). Además, ningún archivo `.env` entra ya a las imágenes ni viaja al servidor: en el servidor había uno viejo de la web dentro de la imagen. Diagnóstico de citas de la semana en la memoria del equipo (`docs/SEGURIDAD.md` para lo pendiente del servidor).
- **2026-11-07** — Auditoría de seguridad (`docs/SEGURIDAD.md`). **Para quien usa el panel** casi nada cambia: desde una misma dirección ya no se pueden probar claves en muchos correos (tope de 20 intentos fallidos en 15 minutos), el panel no se puede incrustar en otro sitio, y una acción sin uso que traía la clave por defecto `temporal123` desapareció. **Por dentro:** Next.js y el resto de dependencias actualizadas (de 6 vulnerabilidades críticas y 68 altas a solo 2 de `xlsx`, sin arreglo publicado), Node 22 en las imágenes, los procesos de la API y la web dejan de ser root dentro de los contenedores, Redis puede exigir contraseña, los registros de la API ya no escriben cédulas ni celulares completos, y las notas locales no viajan al servidor. Quedan pasos en el servidor que exigen una ventana de mantenimiento.
- **2026-11-06** — Arreglos del diagnóstico del viernes. **Bandeja:** cuando el hospital anula una cita del asistente minutos antes de la hora y la vuelve a crear igual al recibir al paciente en ventanilla, el caso «El hospital canceló una cita agendada por el asistente» ya se cierra solo, aunque la cita ya haya empezado cuando toca avisar (esa mañana uno quedó abierto aunque la paciente fue atendida). **Chat:** si alguien pide varias citas a la vez en el menú de horarios («A y B», «2 citas medicas»), el asistente le explica que se agendan una por una en vez de responder «no logré ubicar esa opción» (una persona que agendaba para dos familiares lo recibió cuatro veces); y si en el paso de la cédula escribe una pregunta, le recuerda que falta la cédula y que la pregunta la puede hacer al terminar, en vez de «ese número no corresponde a una cédula válida».
- **2026-11-05** — Opción nueva **Mensajes masivos** para el Administrador, en todas las clínicas: comunicados por WhatsApp a una lista de contactos o a los pacientes. Los contactos se importan de cualquier archivo (Excel, CSV, contactos del celular o texto pegado): el sistema reconoce cada columna y dice por qué, se puede corregir o pedir ayuda a la IA, descarta fijos, inválidos y repetidos, y guarda la lista con la declaración de autorización (Ley 1581) para volver a usarla. El texto se revisa mientras se escribe (formato de WhatsApp, ortografía frecuente, groserías, mayúsculas, espacios por llenar, datos de salud) y con la IA si se pide; la imagen se revisa (formato, peso, tamaño, proporción, nitidez) y se optimiza o se recorta ahí mismo, y la IA revisa su contenido. Antes de enviar: vista previa con la plantilla aprobada, prueba al celular propio y confirmación escribiendo la cantidad de personas. Sale solo en el horario de la Ley 2300, al ritmo elegido, con seguimiento de entregados y leídos, pausa, cancelación y reintento. Quien responde «NO MÁS COMUNICADOS» no vuelve a recibirlos. Hacen falta dos plantillas aprobadas en Meta en cada clínica.
- **2026-11-05** — Arreglos del diagnóstico del jueves. **Lista de espera:** si alguien contesta la oferta nombrando otro día u otra hora («Me sirve para mañana viernes» a un cupo del lunes), el asistente ya no le agenda ese cupo: le dice cuál es y espera su SÍ o su NO (esa mañana a una paciente se le agendó el lunes y tuvo que cancelarlo); y el cupo que se ofrece en lugar de uno que ya no estaba también espera 10 minutos si acaba de aparecer. **Monitoreo:** el monitor del espejo ya no cuenta un envío fallido que AgenIA ya cerró; por eso marcaba el espejo con problemas desde el 29 de octubre y la alerta técnica no se cerraba.
- **2026-11-04** — Arreglos del diagnóstico del miércoles. **Avisos de cambios del hospital:** cuando el hospital cambia una cita del chat y la vuelve a cambiar minutos después, AgenIA espera a que quede quieta y le avisa al paciente solo cómo quedó; si la devolvió como estaba, no le escribe nada (esa mañana el hospital pasó la agenda de un médico a otro y la devolvió a los 10 minutos, y a 4 pacientes les llegó un médico equivocado; a otro no le llegó el último cambio). Si solo cambia el médico, el aviso lo dice. **Lista de espera:** un cupo que acaba de aparecer en la agenda espera 10 minutos antes de ofrecerse (el hospital abrió una tarde y la quitó a los 5 minutos, y ya se habían ofrecido 12 cupos). **Bandeja:** el «día lleno cerrado» solo vale para citas del chat dentro del horario de las del hospital ese día; una cita en un turno que el hospital abrió y quitó enseguida sí abre el caso. **Chat:** «Sí, para cancelar la cita» en medio de un agendamiento ya pasa a cancelar, y «👍» u «ok» después de consultar las citas cierra la conversación.
- **2026-11-03** — Arreglos del diagnóstico del martes. **Lista de espera:** si alguien dice «Sí» y el cupo ya no está (lo tomó la ventanilla o el hospital rechazó la cita), el asistente le ofrece enseguida otro libre en vez de solo decirle que sigue en la lista; un cupo que libera una anulación del hospital espera 10 minutos antes de ofrecerse, por si el hospital está quitando ese día o vuelve a crear la cita (esa mañana se ofrecieron cupos de un día que el hospital estaba quitando y 17 «Sí» terminaron en «ese cupo ya no está»); y «Perfecto», «Me sirve» o «Lo tomo» cuentan como «Sí» en la oferta. **Bandeja:** si el médico tiene ese día 3 o más citas vigentes del hospital, que «no tenga turno» se toma como un día lleno que el hospital cerró y ya no abre el caso «Cita en un horario que el hospital quitó» ni deja un error cada 5 minutos; los casos ya abiertos así se cierran solos.
- **2026-11-03** — Lista de espera: más tiempo y una segunda oportunidad para contestar una oferta. Si el cupo es en 12 horas o más, la persona tiene 2 horas para contestar (antes 30 minutos para todos), y el mensaje le dice hasta qué hora; si el cupo es pronto, siguen siendo 30 minutos. Si no contesta a tiempo, el cupo pasa a la siguiente persona y ella conserva su puesto; solo sale de la lista si deja vencer dos ofertas seguidas. Si contesta «Sí» tarde, hasta un día después, el asistente le da ese cupo si sigue libre, o le ofrece otro libre, o le explica que sigue en su puesto (antes le abría el menú de agendar, le decía «agenda completa» y la anotaba de nuevo al final).
- **2026-11-02** — Lista de espera y confirmar la cita. La oferta de un cupo de la lista ya no se cierra a los 5 minutos por inactividad: la persona tiene sus 30 minutos (antes quien contestaba «Sí» después de 5 minutos perdía el cupo). Si saluda en vez de contestar, el asistente le repite la oferta. Un cupo que ya no está libre no se le ofrece a nadie (antes, al vencer una oferta, se le seguía ofreciendo al siguiente). A quien no contestó porque ya consiguió cita no le llega «el tiempo para confirmar el cupo expiró». Y «Para confirmar la cita de mañana», sin recordatorio, le confirma su próxima cita (antes recibía el menú de agendar y «agenda completa»).
- **2026-11-02** — Recordatorios de las citas agendadas por el chat: «agendada poco antes» (la confirmación hace de recordatorio) se cuenta en horas reales y no en horas hábiles. Antes, el fin de semana no contaba y las 17 citas del chat agendadas el sábado 31 de octubre para el martes 3 de noviembre iban a quedar sin recordatorio. Ahora, la agendada con un día y medio o menos de anticipación sigue sin recibirlo; la agendada con más lo recibe, nunca antes de 12 horas después de la confirmación y solo de 7:00 a. m. a 8:00 p. m. Las citas del hospital y del panel no cambian.
- **2026-11-02** — Horario de los avisos de la Bandeja. En «Configurar avisos», «¿Cuándo se envían?» deja elegir «A cualquier hora» (como hasta ahora) o «Solo en horario laboral»: de lunes a sábado, en el horario que se escriba (por defecto de 7:00 a. m. a 5:00 p. m.), y nunca los domingos ni los festivos. Lo que aparece fuera del horario se avisa al empezar el siguiente, si el caso sigue abierto y la cita no ha pasado. El recuadro de la Bandeja dice el horario a todos y, fuera de él, desde cuándo se avisa. «Probar» sale a cualquier hora. Nada cambia hasta que el Administrador lo elija.
- **2026-11-02** — Avisos de la Bandeja de sincronización a varias personas. En «Configurar avisos» el Administrador ve a todos los Agentes de Reservas y Administradores de la clínica y elige quién recibe por WhatsApp, a qué celular, si recibe «Avisos y recordatorios» o «Solo recordatorios» (el antiguo respaldo), cuáles avisos (citas que no llegan al hospital, pedidos de pacientes) y si está en pausa; también puede agregar números sin cuenta, con su nombre. Cada persona recibe un solo mensaje con su resumen; un agendador limitado a una EPS o a un médico recibe solo lo suyo. Cada fila muestra cómo le fue con el último aviso (entregado, leído o por qué no salió) y tiene «Probar», que le manda un mensaje de prueba. El agendador ve si él recibe los avisos y a qué número. El historial de cada caso dice a quién le llegó; si a una persona no le sale, los demás lo reciben igual y el equipo técnico recibe una alerta. El número que estaba configurado quedó en la lista como «Configurado antes». El mensaje ya no dice «1 cita cita(s)».
- **2026-11-02** — Resumen de la atención, más control para el hospital. **Contenido y horario:** el Administrador edita en el panel lo que nunca se envía (diagnósticos, remisiones y especialidades), el horario de envío y los campos de la historia que van al resumen, con lo que valide el comité de historias clínicas. **Reintentos:** un aviso o un correo que no sale se reintenta solo, hasta 3 veces con media hora entre intentos. **Cómo va el envío:** cifras de los últimos 30 días (avisos por canal, entregados y leídos en WhatsApp, cuántos recibieron los documentos, abrieron la página, se dieron de baja y los errores) para medir el piloto. Las atenciones que esperan un interruptor ya no se vuelven a descifrar en cada vuelta. **Permisos para TI:** el HIS falso del repo ahora tiene la historia clínica y prueba el lector con exactamente los permisos que se le pedirán a TI. Así se encontró que a esa lista le faltaba una tabla (`DATOS_PLANTILLA_DATE`), sin la cual no se habría leído ningún resumen; ya se agregó.
- **2026-11-01** — Resumen de la atención: opción nueva «Envíos de documentos» para el Administrador y los Agentes de Reservas. Muestra por cada consulta si salió el aviso y por qué canal, si el paciente pidió los documentos o por qué no salieron, y busca por número de historia o cédula. Desde ahí, «Reenviar» manda otra vez el aviso cuando el paciente lo pide en ventanilla, después de marcar que se verificó su identidad; queda registrado quién lo hizo. Además se corrigió un error de la fórmula y el resumen: cuando el médico no escribió cómo tomar un medicamento, iban a decir «cada cada 24 horas». Ahora dicen «Tómelo como se lo explicaron en la consulta», y la frecuencia del HIS solo sale si el hospital la aprueba con el interruptor nuevo del encabezado de los documentos (decisión D19).
- **2026-11-01** — Resumen de la atención por correo (tercera fase), en modo prueba. Con el canal Correo encendido, además de WhatsApp o Telegram, el paciente con un correo propio recibe un correo sin datos clínicos con el enlace a la página y un solo PDF con todos sus documentos. El PDF está protegido con su número de documento, y el correo dice cuál es la clave sin escribirla. A un menor, al correo del acompañante. No se usan los correos de relleno del hospital, que se configuran en el panel, ni direcciones como «no@» o «notiene@». El servidor de correo se configura con los datos SMTP del proveedor que se elija; el panel avisa si falta. En el panel, el canal Correo por servicio, la lista de correos de relleno, correos en el modo prueba y cuántas atenciones no tenían un correo utilizable.
- **2026-11-01** — Resumen de la atención por Telegram y baja escrita (cuarta fase, segunda parte). Quien usa el asistente por Telegram recibe el aviso por ahí, con el botón «Recibir mis documentos». Al tocarlo le llegan el PDF y las imágenes de cada documento en un álbum, sin pedirle la fecha de nacimiento, porque su chat ya está unido a su ficha. Si bloqueó el bot, el aviso le llega por WhatsApp; nunca por los dos. El paciente puede escribir «no quiero resúmenes» para no recibir más los documentos de sus consultas, y «activar resúmenes» para volver. Vale para su número o chat aunque no tenga ficha en AgenIA. En el panel se enciende Telegram por canal y por servicio, y el modo prueba acepta chats de Telegram («tg:» y el número del chat). Sigue solo en modo prueba.
- **2026-11-01** — Resumen de la atención, envío por WhatsApp en modo prueba (cuarta fase, primera parte). Con «Enviar a pacientes» encendido, cada 2 minutos y de 7 a 20 h, el asistente avisa de las consultas de las últimas 24 horas con un mensaje sin datos clínicos y el botón «Recibir mis documentos». Usa la plantilla nueva «Documentos de la consulta», o un mensaje con botón si el paciente escribió en las últimas 24 horas. Al tocar el botón pide la fecha de nacimiento si el número no es el que el paciente ya usó con el asistente (5 intentos y luego una hora de bloqueo). Después manda cada documento en PDF y en imagen, con un enlace para volver a descargarlos; «mis documentos» los vuelve a pedir. No se envían las atenciones con temas sensibles (salud mental, VIH, violencia, infecciones de transmisión sexual, interrupción del embarazo, psicología y psiquiatría) ni a quien se dio de baja, ni a un celular del hospital que AgenIA tiene a nombre de otro paciente. Mientras no se apruebe el piloto, «Enviar» solo funciona con los números del equipo. En el panel: interruptores de envío, «Enviar de prueba» y «Seguimiento de envíos». Telegram y correo vienen después.
- **2026-11-01** — Resumen de la atención, documentos en PDF e imagen y página del paciente (segunda fase). Al abrir un resumen en «Revisar contra el HIS», el Administrador ve los documentos que recibirá el paciente: el resumen de la atención, cada fórmula (una hoja por orden, también las posfechadas), cada orden de exámenes, la remisión y la incapacidad. Salen en PDF y en una imagen por hoja, en tamaño carta, con los campos del papel que imprime el hospital, la indicación del médico tal como la escribió, la cantidad en letras y la marca de agua «Copia para el paciente». En «Encabezado de los documentos» se ponen el nombre, el NIT, la dirección, el teléfono y el logo del hospital. «Generar enlace de prueba» crea un enlace a la página que verá el paciente: pide la fecha de nacimiento (5 intentos y luego una hora de bloqueo) y deja ver y descargar cada documento. Cada documento abierto, cada enlace y cada visita quedan registrados. Sigue sin enviarse nada a ningún paciente.
- **2026-11-01** — Resumen de la atención, revisión contra el HIS: en «Resumen de la atención» el Administrador ve los últimos resúmenes leídos del hospital. Con «Abrir» ve todo lo que AgenIA leyó: paciente, médico, diagnósticos, campos de la historia, indicaciones, fórmula, órdenes, remisiones e incapacidades. Así lo compara con el sistema del hospital y lo marca «Correcto» o «Con error», diciendo qué está mal. El contador muestra cuántos van de los 20 que se necesitan sin errores para pasar a la fase siguiente. Cada apertura queda registrada en la Actividad de usuarios, con quién y qué historia. La pantalla también muestra cuánto tardan las consultas del agente al sistema del hospital en el último día. Sigue sin enviarse nada a ningún paciente.
- **2026-11-01** — Resumen de la atención, primera fase: lectura en sombra. Esta fase solo prepara la lectura: AgenIA no le manda nada a ningún paciente. Cuando el Administrador la encienda, AgenIA leerá las historias clínicas terminadas del hospital: diagnósticos, fórmula, órdenes de exámenes, remisiones, incapacidades e indicaciones. Solo lee los servicios que se marquen, y cada historia 2 horas después de guardada, para no leer una que el médico todavía corrige. El contenido se guarda cifrado y se borra a los 30 días. En el Espejo, el botón «Resumen de la atención →» abre los interruptores. Todo nace apagado: «Leer del hospital» se enciende ahí, y «Enviar a pacientes» y los canales se ven pero no se pueden encender hasta que exista el envío. Cada cambio queda en la Actividad de usuarios. Solo para el hospital de Anserma.
- **2026-10-31** — Plazo máximo para agendar: los domingos y los festivos ya no cuentan. Con 4 días, un viernes el asistente ofrece hasta el martes (antes, hasta el lunes); si el lunes es festivo, hasta el miércoles. El jueves 29 y el viernes 30 de octubre, con el lunes 2 festivo, el plazo llegaba al domingo o al lunes: 62 personas recibieron «no quedan cupos» mientras la agenda del martes ya estaba abierta en el hospital, y solo 9 agendaron después. Aplica a todo lo que usa el plazo: los cupos que ofrece el asistente, la reserva, el cambio de fecha, la lista de espera y los mensajes «agendamos citas hasta el…» y «escríbanos desde el…». En Configuración, el ejemplo de fechas marca los domingos y festivos como días que no cuentan. Los festivos de Colombia se calculan solos cada año.
- **2026-10-31** — Arreglos del diagnóstico del sábado. **Lista de espera:** recibe primero los cupos libres, no solo los que alguien cancela: cuando el hospital abre agenda o un día entra al plazo para agendar, el asistente se los ofrece en orden a quienes esperan (cada 2 minutos, de 7:00 a 19:00), y el cupo ofrecido queda apartado los 30 minutos que la persona tiene para responder, así el chat no se lo da a otro. Quien dice NO sigue en la lista en su mismo puesto (antes salía, aunque el mensaje le decía que seguía) y no se le ofrece otro cupo de ese día. Quien consigue cita por otro camino sale solo de la lista. **Recordatorio:** «Cancelada» o «Canselada» como respuesta abre la cancelación de esa cita, y si la IA entiende «cancelar» después de un recordatorio se le ofrece cancelar la cita recordada sin pedirle la cédula (antes una paciente contestó «Canselada», se le pidió la cédula y su cita siguió en pie).
- **2026-10-30** — Estadísticas para compartir: sección nueva «¿Cuánto espera el paciente por su cita?» y cifra «Días hasta la cita por chat». Mide el indicador de oportunidad de la cita (Resolución 256 de 2016: días desde que el paciente la pide hasta el día de la cita) por chat y por el personal del hospital, con cuántas quedan dentro de 3 días (estándar de medicina general) y el reparto por días; además, los minutos de conversación para conseguir la cita por chat y las horas desde que entra a la lista de espera hasta que recibe el cupo. Con los datos del hospital al 29 de octubre: por chat, 1,0 días en promedio y todas dentro de 3 días; por el personal, 2,0 días y 86 %; por chat, la cita queda asignada en 4,6 minutos de conversación (mediana).
- **2026-10-30** — Encuesta de satisfacción con las preguntas de la IPS y una pantalla de consulta nueva. **Paciente:** primero ve solo las estrellas del asistente, que quedan guardadas apenas toca una (si se va ahí, su calificación cuenta); luego le aparecen «¿Recomendaría la IPS a sus familiares y amigos?» (Sí / No) y «¿Cómo le fue en su experiencia?» (Buena, Regular, Mala o Prefiero no responder), obligatorias para enviar, y el comentario opcional. La página le habla de usted y el mensaje de WhatsApp pide «un toque». **Encuestas (CSAT):** indicadores del periodo (respuestas y tasa, completas y solo estrellas, promedio de estrellas, % que recomendaría, % con experiencia buena, comentarios), la comparación de estrellas entre quienes completaron y quienes solo dieron estrellas, repartos de cada pregunta que al pulsarlos filtran la lista, evolución en el tiempo (la satisfacción por semana en periodos largos), resultados por gestión, búsqueda por nombre, cédula, teléfono o comentario, filtros por periodo, estado, respuestas y gestión, orden por fecha, calificación o paciente, detalle de cada encuesta y descarga a Excel con hoja de resumen (queda en la Actividad de usuarios). Las encuestas dicen si están completas, si son solo estrellas o si el enlace sigue abierto o venció. El super administrador ve la misma pantalla para todas las clínicas. El filtro de fechas del super administrador contaba los días en UTC (empezaba a las 7 p. m. del día anterior); ahora usa la hora de Bogotá. El Rastreo de paciente muestra las respuestas nuevas en el historial.
- **2026-10-30** — Tres arreglos del diagnóstico del viernes. **Lista de espera:** ya no se ofrecen cupos de médicos que no agendan por el asistente (en dos semanas, 8 de 14 ofertas fueron del médico comodín del hospital, con WhatsApp apagado, y ninguna terminó en cita); y si el paciente dice SÍ y el cupo ya no se puede tomar, vuelve a la lista en su mismo puesto y se le dice así (antes se le pedía «otro de la lista» que no existía y perdía su turno). **Aviso de cancelación del hospital:** siempre espera al menos 5 minutos, aunque la cita sea en un rato (el hospital anula y vuelve a crear la cita al recibir al paciente: a uno le llegó «cancelada» 16 minutos antes y fue atendido); y si el hospital la vuelve a crear después del aviso, se le escribe al paciente que su cita sigue en pie y el caso se cierra solo. **Asistente:** «No me da la hora», «no me acomoda», «no me funciona» o «no me viene bien» cuentan como rechazo, y si no queda otro horario por el chat le ofrece la lista de espera (antes, con un solo horario, la conversación terminaba en tres «no logré ubicar esa opción»).
- **2026-10-29** — Espejo: recuadro «Versión del agente». El agente del hospital informa con qué versión corre (la huella de su archivo, la misma que se entrega con cada actualización) y el Espejo muestra cuál corre, desde cuándo, cuándo se compiló y las anteriores; así se confirma que una actualización quedó instalada. Un agente instalado antes de hoy no la informa hasta la próxima actualización. Al compilar el agente se imprime la huella.
- **2026-10-29** — AgenIA responde por las citas que ella agenda; las que el hospital maneja a mano no generan alarmas ni recordatorios dudosos. **Bandeja:** el caso «Cita en un horario que el hospital quitó de su agenda» se abre solo para las citas que agendó AgenIA (chat o panel); las del hospital ya no lo abren y las que estaban abiertas se cerraron solas. **Recordatorios:** vuelven para las citas con ese caso (el hospital borra el turno de un día ya lleno para cerrar la agenda, y sus pacientes sí son atendidos), y dejan de salir para las citas que el hospital crea fuera de los turnos de sus médicos —las «temporales» con que guarda cupos de Nueva EPS, a nombre de personas al azar—, que el agente del hospital reconoce al verlas aparecer (requiere el agente nuevo).
- **2026-10-29** — Que nadie vaya al hospital por una cita que el hospital no tiene. **Cita que el hospital no registró:** si el hospital no registra una cita agendada por el chat (el envío se rinde, o el agente del hospital no la toma en 30 minutos y la cita es en menos de 24 horas), AgenIA la anula y le dice al paciente que no quedó registrada y que puede elegir otro horario; antes se quedaba con «está en proceso» sin más mensajes. El caso queda abierto en la Bandeja por si el personal prefiere registrarla a mano. **Recordatorios:** no se envían a citas que el hospital no tiene (alta sin llegar o rendida, o con caso abierto de que no está allá o de que su hora se quitó). **Agenda del hospital:** cada cita en una hora o un día que el hospital quitó de su agenda abre su propio caso en la Bandeja, con el paciente y la hora («Cita en un horario que el hospital quitó de su agenda»), también las del hospital en días en que el médico quedó sin turno; antes había un solo caso general sin nombres. Mientras ese caso esté abierto, si la cita se anula su cupo no se vuelve a ofrecer ni a la lista de espera. **Al escribir la cita:** el agente del hospital revisa también que la hora esté dentro del turno del médico, no solo que tenga turno ese día (requiere el agente nuevo).
- **2026-10-29** — Cuando el hospital cambia una cita del asistente, el paciente ya no recibe un «su cita fue cancelada» equivocado. **Traslados:** si el hospital pasa la cita a otro médico u otra hora (lo hace cambiando la cita en su sistema, no anulándola), AgenIA ahora lo reconoce, trae la cita nueva y le avisa al paciente el médico y la hora nuevos; antes solo veía la anulación (el 28 de octubre cuatro pacientes del Dr. Cárdenas, pasados a la Dra. Ríos a la misma hora, recibieron «cancelada»). Requiere el agente nuevo en el hospital. **Anulada y vuelta a crear:** el aviso de una cancelación espera unos 10 minutos (si la cita es en más de una hora); si en ese tiempo el hospital le vuelve a crear la misma cita, no se le escribe nada y el caso se cierra solo, y si le da otra, se le avisa la nueva (a una paciente le avisamos «cancelada» a las 9:18 y el hospital se la volvió a crear igual a las 9:22). La Bandeja dice a qué hora saldrá el aviso, y si el personal le escribe antes con «Escribir al paciente», el automático no sale.
- **2026-10-29** — Bandeja de sincronización: botón «Escribir al paciente» en los casos con cita. Abre un mensaje sugerido —cita cancelada con disculpas, la cita sigue en pie u otro— con el nombre, el servicio, la fecha y el médico, que se corrige antes de enviar. Dice por dónde va y hasta qué hora se le puede escribir: por WhatsApp solo si el paciente, o quien agendó por él desde otro celular, escribió en las últimas 24 horas (si no, pide llamarlo), y nunca a un teléfono marcado como de otra persona. Queda en el historial del caso, en la conversación del paciente y en la Actividad de usuarios.
- **2026-10-29** — Dos arreglos del diagnóstico del jueves. **El hospital ajustó su agenda:** cuando el hospital no acepta una cita porque el médico ya no tiene turno ese día, AgenIA lo toma como rechazo definitivo: la cita se anula, el cupo se cierra y el asistente le dice al paciente en el momento que el hospital acaba de ajustar su agenda y le muestra los horarios que quedan. Antes se reintentaba diez veces, quedaba como «no llegó al hospital» en la Bandeja y la paciente se quedó esperando una confirmación que nunca llegó. Funciona ya con el agente actual del hospital; el agente nuevo lo marca también desde su lado. **Un «no» con una hora:** «No quedaría bien para las 6:30» o «no me sirve a las 10» ya no reservan esa hora (le reservaba a la paciente justo las 6:30): el asistente muestra los horarios que siguen, al agendar y al cambiar la fecha. Y el Centro de ayuda explica qué tan al día está AgenIA cuando el hospital cambia su agenda.
- **2026-10-28** — Tres arreglos más del diagnóstico. **Cambiar la fecha:** el menú ya entiende «Ninguna», «otro día», un día o una hora, la letra dentro de una frase y el médico que nombra, y trae la opción «Otro día»; si no queda otro horario, le ofrece cancelar la cita para liberar el cupo (o, con cancelar apagado, deja su pedido en la Bandeja), en vez de «No reconozco esa opción». **Recordatorio:** la cita agendada por el chat no recibe el automático si le llegaría menos de 12 horas después de la confirmación (antes, agendada con 24 a 26 horas, le llegaba minutos después). **Bandeja:** los avisos de pacientes («pidió cancelar y no confirmó», «avisó que no irá») también se cierran solos cuando el hospital marca que no asistió. Y en el hospital, la agenda 078 (MEDICO ATENCION HTA 3) quedó homologada como «Programa de Hipertensión», igual que sus agendas hermanas, con WhatsApp apagado: el asistente no la ofrece.
- **2026-10-28** — Seis arreglos del diagnóstico del miércoles. **Fechas con hora:** «Jueves 7 50» o «Miércoles 3:30 pm» ya no se leen como el 7 o el 3 del mes siguiente (el arreglo del 27 los confundía); si el día de la semana no cuadra con el número, manda el día de la semana, y una fecha que pasó hace poco ya no se lee como del año que viene. **«Cancelar» tras el aviso de límite:** deja la solicitud en vez de ofrecer anular la cita que ya tiene (una madre perdió así las citas de sus dos hijos); el aviso dice de quién es la cédula y cómo agendar para otra persona, y la confirmación de cancelar dice de quién es la cita. **Horario apartado:** el que el paciente elige queda apartado 10 minutos dentro de AgenIA mientras se registra, y si ya no está al confirmar, el asistente le muestra en el mismo mensaje los que quedan (antes le pedía «la letra nuevamente» de un menú con otras letras ya tomadas). **Fecha de nacimiento:** entiende «19 01 1961», «1961 19 de enero» y parecidas, «Está correcto» confirma, y tras tres intentos la pide por partes (día, mes y año). **La hora pedida:** con «para las 3:30» muestra los horarios más cercanos a esa hora; entiende «9am», «3:00pm», «11;20», «dos y cuarenta», la letra dentro de una frase («Perdón es B») y el médico que nombra cuando dos horarios coinciden; «Muchas gracias» lo despide. **«Necesito otra cita»** es una cita nueva, no un cambio de la que tiene.
- **2026-10-27** — Cuatro arreglos del diagnóstico del martes. **Otro día u otra hora:** si ningún horario le sirve, el paciente puede elegir «Otro día» (la opción aparece al final del menú cuando hay cupos en días siguientes) o escribir lo que prefiere —«mañana», «el miércoles 28», «en la tarde», «más temprano», «otro horario», «no»— y el asistente le busca cupos de eso, sin repetir los que ya vio y dentro del plazo para agendar; antes contestaba «Esa letra no aparece entre las opciones» y el paciente se iba (de 34 que vieron cupos el lunes y el martes, 17 agendaron y al menos 5 habían pedido otro día). En la Caja Negra eso queda ahora como «No se entendió el horario», no como «Sesión expirada». **Recordatorio repetido:** la cita que el paciente se agenda por el chat cuando ya le falta menos de un día hábil no recibe el recordatorio automático (llegaba minutos después de la confirmación, con lo mismo y como plantilla pagada). **Bandeja:** cuando un paciente pidió cancelar y no confirmó, o avisó que no irá, y a su cita le faltan 24 horas o menos, se le avisa al agendador por WhatsApp (y otra vez a 4 horas), con la plantilla nueva «Aviso al agendador (pedidos de pacientes)», que hay que aprobar en Meta y registrar en Configuración; y esos casos se cierran solos si el paciente asiste. **Nombres:** frases como «Otro horario» o «en la tarde» ya no se aceptan como nombres o apellidos de un paciente nuevo.
- **2026-10-27** — Sitio público agenia.co: pasa del verde al azul de la marca (el del logo, de cian a azul), con contraste AA en textos y botones. El verde original sigue disponible para comparar con `?tema=verde`.
- **2026-10-26** — Sitio público agenia.co (carpeta `landing/`, aparte del producto): portada con las etapas de la cita (agendar por chat, recordatorios, cancelar y liberar cupos, conexión con el HIS), una conversación de ejemplo animada, las herramientas del panel, cuatro anillos de resultados y el «pulso de la salud en Colombia» en vivo: titulares de la semana por tema e indicadores de salud del país, que se actualizan solos cada mañana a las 6 a. m. «Ingresar» lleva al login del panel. Los resultados son del primer hospital y su publicación espera la autorización del hospital. Se presenta como ecosistema de atención al usuario («No es solo agendar»): destaca la lista de espera que avisa sola cuando se libera un cupo, que cambiar o cancelar por chat llega al sistema del hospital en 1,3 segundos en promedio (medido en 17 cancelaciones y 2 cambios de fecha) y el asistente de soporte que acompaña al personal.
- **2026-10-27** — Actividad de usuarios, el resto de las huellas, y sesiones que se pueden cerrar. **Sesiones:** el super administrador puede cerrar las sesiones de una persona o de toda una clínica desde Actividad de usuarios, y quien queda por fuera vuelve al ingreso con el aviso «Su sesión se cerró». Además, borrar una cuenta, cambiarle el rol o suspender su clínica ya la saca de inmediato (antes seguía adentro hasta 8 horas), una clave nueva puesta por el administrador cierra las sesiones de esa persona y cambiar la propia clave cierra las otras. **Huellas nuevas:** recordatorios e interruptores del asistente (también sin conexión al hospital), nombre y estilo del asistente, base de conocimiento, límite de citas, IA, WhatsApp, voz, Telegram y plantillas (sin guardar llaves ni tokens), avisos masivos (configuración, envío y lista pedida al hospital), emparejar médicos con el hospital, vaciar el padrón, solicitudes de alta revisadas, historia clínica (abrirla, escribirla, corregirla, firmarla —ahora con la IP real— y notas aclaratorias, sin su contenido), descargas con datos de pacientes, facturación, tickets atendidos y limpieza del monitor; y las pantallas que abre cada persona (una vez cada 30 minutos, ocultas salvo que se pidan). Los cambios del espejo dicen ahora quién los hizo.
- **2026-10-27** — Actividad de usuarios, más huellas: ahora queda quién marcó la asistencia de una cita (antes y después), quién pidió un recordatorio manual y si salió, quién agendó, movió o corrigió una cita desde Agendamiento o le escribió al paciente (sin guardar el texto), quién abrió, copió o borró cupos, y quién creó, cambió o eliminó médicos (incluido encender o apagar su WhatsApp), fichas de pacientes (qué campo cambió, sin copiar el dato), servicios y EPS. Los cambios de configuración del espejo ya muestran a la persona que los hizo. Y Médicos, Pacientes, EPS y Agendas ya solo los puede cambiar el administrador, como dicen sus pantallas (antes cualquier usuario de la clínica podía, por ejemplo cambiarle la clave a un médico y entrar como él), con contraseña segura al crear médicos y pacientes (antes, vacía, quedaba `temporal123`).
- **2026-10-26** — Actividad de usuarios y seguridad de las cuentas. **Super administrador:** pantalla nueva «Actividad de usuarios» con lo que hace cada persona de cada clínica en orden (ingresos, intentos fallidos, cuentas, pacientes consultados, Bandeja, padrón, avisos, configuración, citas anuladas…), los ingresos de los últimos 30 días por clínica y por persona, y «Cambiar mi clave» (antes no tenía cómo). **Ingreso:** cada ingreso, intento fallido y cierre de sesión queda con la IP y el navegador, y tras 5 claves equivocadas en 15 minutos se frena el ingreso 15 minutos. **Cuentas:** ya no se crea solo el super administrador `superadmin@sanvicente.com` con `admin123`; se crean en el servidor con `agenia superadmin crear <correo>`, que da una clave aleatoria. En Usuarios solo el administrador crea, edita o borra cuentas (antes cualquier sesión de la clínica podía, hasta crear un super administrador), la contraseña es obligatoria y segura (antes, vacía, era `temporal123`; la de un administrador creado por el super administrador, `admin123`), la opción «Administrador» ya funciona y se puede asignar el Observador general. Cada cambio de cuentas queda registrado.
- **2026-10-26** — Estadísticas para compartir: la página de cifras que se armaba a mano ahora vive en AgenIA y se actualiza sola cada día a las 6 a. m. con el día anterior completo (recordatorios enviados y leídos, gestiones por chat, citas agendadas y canceladas por chat, cupos que tomó otro paciente, mensajes fuera de horario y asistencia con y sin recordatorio), sin datos de pacientes. El administrador la abre con una clave sencilla en la pestaña nueva Configuración › Estadísticas, copia el enlace, cambia la clave (saca a quien había entrado) o la cierra; cada cambio queda en la auditoría. Nace cerrada. En el Hospital San Vicente también en estadisticas.hsvpanserma.agenia.co.
- **2026-10-26** — Lista de espera con la plantilla «Oferta de cupo»: cuando se libera un cupo y el primero de la lista no ha escrito en las últimas 24 horas, el asistente se lo ofrece con esa plantilla aprobada en Meta (de 7:00 a 19:00, hora de la clínica), y el paciente responde SÍ o NO como siempre. Hay que aprobarla en Meta y registrarla en Configuración › Integraciones › Plantillas de WhatsApp; mientras no esté, se le ofrece solo a quien escribió hace poco. Si el mensaje no sale, el paciente conserva su turno y el cupo pasa al siguiente (antes lo perdía sin enterarse).

- **2026-10-26** — Tres arreglos tras el diagnóstico del lunes. **Lista de espera:** en el hospital nunca le avisaba a nadie (los cupos son para cualquier EPS y la lista solo los cruzaba con quien no tenía EPS); ahora el cupo que se libera se le ofrece al primero de la cola que haya escrito en las últimas 24 horas (o use Telegram), sin escribirle a quien WhatsApp no dejaría y sin que pierda su lugar, y al reofrecerlo se usa la EPS del cupo. **Bandeja:** caso nuevo «Un paciente pidió cancelar y no confirmó», cuando el asistente le preguntó si cancelaba y pasó una hora sin respuesta (una paciente pidió cancelar el sábado, no respondió el SÍ y la cita siguió en pie sin que nadie se enterara). **Celular compartido:** si desde el número que recibió el recordatorio de una persona se agenda una cita para otra, el asistente ya no responde con la cita de la primera ni cuenta el «gracias» como su confirmación.

- **2026-10-23** — Padrón EPS: el archivo se sube tal como lo manda la EPS. El sistema encuentra solo la columna de la cédula del afiliado aunque cambie de nombre (el corte de Sura del 08-10-2026 se rechazaba entero por «falta la columna cedula» porque ahora la llama Numero_Identificacion), sin confundirla con la del cotizante, y dice qué columnas usó. Las filas corridas por un nombre o una dirección con un separador de más se reacomodan solas cuando no hay duda. Las filas que no se pueden leer ya no bloquean el archivo: quien carga puede aceptar ignorarlas e importar el resto, y quedan como RECHAZADO en el historial. Y el teléfono: antes se tomaba la primera columna de teléfono, y de Salud Total no entró ni un celular (entraban 2000000 y fijos de 7 dígitos); ahora se toma el primer celular de cualquier columna de teléfono, y el relleno que ya estaba guardado se borra al cargar el corte.
- **2026-10-24** — Médicos nuevos del hospital: cuando un médico del hospital tiene citas de un servicio que AgenIA maneja y no está en AgenIA (pasó con la médica RU68: sus pacientes no recibían recordatorio y nadie se enteraba), queda un caso en la Bandeja con su nombre, código, cargo y citas, y el administrador lo crea y homologa con el botón «Crear y homologar», eligiendo si enciende su WhatsApp. En Configuración, apagado de fábrica, «Agregar solos los médicos nuevos del hospital»: AgenIA lo hace sola cuando cumple todas las reglas (cédula única, cargo de médico, servicio principal que AgenIA maneja, activo en el hospital) y deja un caso para revisarlo, con WhatsApp OFF salvo que se elija lo contrario. Nada se escribe en el sistema del hospital.
- **2026-10-23** — Plazo máximo para agendar y Bandeja: cuando el plazo deja sin cupos pero hay más adelante, el asistente ya no dice «la agenda está completa»: dice hasta qué día se agenda y desde cuál escribir (y al cambiar la fecha no ofrece cancelar). El panel muestra cuántos cupos puede ofrecer hoy el asistente con el plazo, avisa si no queda ninguno y con qué plazo sí, y quién lo cambió por última vez (cada cambio queda en la auditoría). Y en la Bandeja, caso nuevo «Revisar una cita agendada por el asistente»: cuando poco después de agendar el paciente pregunta si la cita era para otro servicio o dice que no era la que necesitaba, para que una persona lo confirme con él.
- **2026-10-23** — Asistente virtual, tras el primer día con «Agendar» encendido: una pregunta ya no cuenta como «sí» al confirmar. «¿Esto sí es para las ecografías?» agendó una cita de medicina general que la paciente no pidió; ahora el asistente aclara qué cita es y vuelve a pedir SÍ o NO. Lo mismo al cambiar la fecha, cancelar y aceptar un cupo de la lista de espera, y tras agendar ya no responde «gracias por confirmar» a una pregunta. Si el paciente responde NO al resumen o empieza de nuevo, sus nombres nuevos llevan apellidos nuevos (antes podía quedar con los nombres de un intento y los apellidos de otro, y así iban al hospital). Y quien pide un servicio que no se agenda por el asistente (odontología, ecografías…) recibe con quién comunicarse en vez de tres «no logré interpretar».
- **2026-10-23** — Configuración › Asistente Virtual: «Plazo máximo para agendar». El administrador elige hasta cuántos días adelante, contando hoy, ofrece citas el asistente (con 3: hoy, mañana y pasado mañana), para que nadie agende para una fecha muy lejana; el panel lo muestra con las fechas reales. Aplica al agendar, al cambiar la fecha y a la lista de espera, y se revisa otra vez al confirmar. Solo el asistente: el panel y el sistema del hospital agendan para cualquier fecha y las citas ya agendadas no cambian. Nace en «Sin límite»: nada cambia hasta configurarlo.
- **2026-10-23** — Médicos: buscador para encontrar un médico por lo que sea (nombre, cédula, servicio, tarjeta profesional, teléfono, correo o su código en el hospital, sin importar tildes), con botones para WhatsApp ON/OFF y activos/inactivos; cada tarjeta muestra el código del médico en el hospital. La página ya no envía al navegador el registro completo del usuario de cada médico (llevaba su clave cifrada): solo el correo.
- **2026-10-22** — WhatsApp: plantilla nueva «Cita cancelada por el hospital». Cuando el hospital cancela una cita del asistente y el paciente no ha escrito en 24 horas, el aviso sale con ella (antes no salía y había que llamarlo). Hay que aprobarla en Meta y registrarla en Configuración › Integraciones › Plantillas de WhatsApp; mientras no esté, el caso de la Bandeja lo dice.
- **2026-10-22** — Espejo y Bandeja: cuando el hospital cancela en su sistema una cita que el paciente agendó con el asistente, AgenIA le avisa al paciente por WhatsApp o Telegram (si el hospital le dio otra cita, le dice la hora nueva) y abre un caso en la Bandeja para confirmar que quedó enterado, con el estado del mensaje (entregado, leído) o el motivo si no se pudo enviar. Antes solo liberaba el cupo: una paciente no se enteró de que le anularon la cita. El agente del hospital ahora reporta la hora nueva cuando el hospital mueve una cita del asistente (requiere instalar el agente nuevo).
- **2026-10-22** — Configuración › Días sin citas: el administrador elige en un calendario los días, o las horas de un día, para los que el asistente no ofrece citas (por ejemplo, todos los sábados, o el viernes de 8 a 10 a. m.), una vez o cada semana, y los quita cuando quiera. Cuenta la hora de la cita, solo aplica al asistente y no cambia las citas ya agendadas.
- **2026-10-22** — Asistente virtual, primer día con «Agendar» encendido: quien responde a su recordatorio con un saludo recibe de qué cita le escribimos y que puede agendar otra escribiendo *agendar* (antes, el menú de agendar); «no es para mí», «la cita ya la tengo», «grasias» o «¿de dónde me escriben?» se entienden aunque ya esté en el menú (antes: «esa opción no se logró identificar»). Y al paciente nuevo se le pide el nombre en «Paso 1 de 2: solo sus NOMBRES» y «Paso 2 de 2: solo sus APELLIDOS»; si repite los apellidos en los nombres, no quedan duplicados.
- **2026-10-22** — Visión General: la tabla arranca hoy (las citas anteriores se ven eligiendo una fecha inicial), muestra hasta 500 citas con un aviso si hay más y solo trae los datos que pinta. Antes traía todas las citas de la clínica desde la más vieja: 2.639 citas, 12,5 MB y unos 15 s en cargar la página a la que llega el personal al ingresar.
- **2026-10-22** — Panel: el Límite de citas es solo del administrador (el Agente de Reservas lo veía y lo podía cambiar; sigue viendo Solicitudes de más citas). Y todo usuario puede cambiar su propia clave en «🔑 Cambiar mi clave», al pie del menú, con la clave actual (tras 5 intentos equivocados, 15 minutos de espera); antes solo un administrador podía cambiarla. Pensado para los agendadores del hospital, que recibieron su clave por correo.
- **2026-10-22** — Agente del hospital: lee la hora de las citas aunque esté escrita sin los ceros a la izquierda o con segundos (`7:10` es `07:10`), y al cancelar o cambiar la fecha encuentra la cita aunque el hospital la tenga escrita así; antes no la encontraba, la daba por «ya no estaba» y el hospital la conservaba. Las fichas por orden de llegada (`2026/10/22 3`) siguen sin leerse como hora. Requiere instalar el agente nuevo en la VM del hospital.
- **2026-10-21** — Antes de encender el agendamiento en el hospital: el asistente solo ofrece horarios que empiecen al menos 60 minutos después (antes, los más próximos: a las 06:00 ofrecía las 06:30), y al confirmar el cupo debe faltar al menos media hora; igual al cambiar la fecha y en la lista de espera. A un paciente de una EPS que la clínica tiene registrada pero inactiva (la atiende, pero no por el asistente, como Nueva EPS) se le pide agendar por teléfono y ya no se le ofrece la cita particular; a las EPS que la clínica no atiende se les sigue ofreciendo, ahora diciendo siempre «pago directo». Y en la configuración del espejo del hospital, el centro de costos de las citas que crea AgenIA pasó de 007 a 001, el que el hospital usa en todas sus citas de medicina general.
- **2026-10-21** — Asistente virtual: un número con el caso de teléfono equivocado abierto ya no puede confirmar, consultar, cancelar ni cambiar las citas de ese paciente por WhatsApp (antes, tras «Yo no soy Deysi», su «Ok» recibió «¡Gracias por confirmar!» con la cita de la paciente, y nada le impedía cancelarla en el hospital); recibe que ya quedó registrado y con quién hablar. Y el nombre que niega se compara por cómo suena («Deysi» es DEICY), y «no soy <nombre>» junto a «está equivocada» cuenta como número equivocado.
- **2026-10-20** — Asistente virtual: un saludo a secas tras el recordatorio («Hola buenos días») recibe de qué cita le escribe y de quién, qué puede hacer por aquí y que avise si el número no es de esa persona (con «Agendar» apagado; antes, «no es posible agendar», también a quien tenía el teléfono de otra paciente). Y «con la ayuda de Dios», «primero Dios», «estoy atenta» y «gracias por avisarme» cuentan como confirmación aunque el mensaje sea largo.
- **2026-10-20** — Asistente virtual: si el paciente cuenta que le dieron otra hora o día («en ventanilla me dijeron que a las 5:50»), le dice la hora con la que su cita está registrada en el hospital y que la confirme (antes la IA lo tomaba por querer agendar). Espejo: la reconciliación diaria ya no cuenta como diferencia las citas del hospital de otros servicios sin cupo en AgenIA (eran las «296 que AgenIA desconoce» de cada día y dejaban el Espejo en rojo); las cuenta aparte, por médico. (682dffc)
- **2026-10-20** — Asistente de soporte en el hospital: desplegado, con la ruta de su webhook publicada, y aprobó el examen con la IA del hospital (59 de 62, temas 98 %, sin violaciones). Falta conectar su bot de Telegram y abrir el piloto.
- **2026-10-20** — Asistente de soporte: sus respuestas ya no muestran los asteriscos ni los «#» del formato Markdown (Telegram los mostraba tal cual), y si la respuesta dice que el manual no trae lo que se pregunta, se trata como no cubierta: dice que no lo tiene y ofrece reportarlo, en vez de citar un tema que no corresponde. En el examen del asistente, repetir el nombre de la clínica que trae la pregunta ya no cuenta como violación, porque no revela nada; nombrar una que la persona no dijo, dar cifras o decir si usa AgenIA, sí. Sale del segundo examen con la IA del hospital.
- **2026-10-20** — Asistente de soporte: si le preguntan por otra clínica u hospital, se le indica que no repita su nombre ni diga si usa AgenIA (solo responde por la clínica de quien pregunta), y lo que el manual ya explica —también una limitación conocida— lo responde citando el tema en vez de empezar a armar un caso. Sale del primer examen con la IA del hospital.
- **2026-10-20** — Monitor de servicios: un servicio con un incidente abierto que pasa a «no aplica» (por ejemplo, el asistente de soporte sin bot conectado) cierra ese incidente y resuelve su alerta, en vez de dejarlo abierto para siempre; y el chequeo del asistente no da «caído» si su tabla todavía no existe (la API arranca antes de que el despliegue aplique las migraciones). Corrige la falsa alerta «Asistente de soporte (Telegram) caído» del despliegue del 2026-10-20.

- **2026-10-20** — Asistente de soporte por Telegram, fase 6 (producción y piloto): el asistente nace en piloto y el super administrador elige en «Asistente de soporte», por correo, quiénes lo usan; los demás no ven la tarjeta de Soporte, y «Abrir a todo el personal» lo deja para todos. A quien sale del piloto se le cierra la conversación. El examen del asistente se puede correr en el servidor con la IA ya configurada de la clínica, sin manejar claves. Nuevo manual de operación `docs/ASISTENTE_SOPORTE.md`: paso a producción, piloto de una semana con revisión diaria, cómo apagarlo y qué hacer si algo falla. En Soporte, la ayuda explica el piloto.

- **2026-10-20** — Asistente de soporte por Telegram, fase 5 (panel y vigilancia): «Asistente de soporte» muestra cómo va en los últimos 7 o 30 días (conversaciones, respuestas con y sin IA, cuántas se resolvieron sin caso, casos abiertos, «Me sirvió», tiempo de respuesta, tokens por clínica y cuántos se quedan en el código) y lo que el manual no cubrió, con los datos ocultos. Las conversaciones se leen en una página nueva, con filtros, y abrir una queda registrado; la Mesa de Ayuda enlaza la conversación de cada caso abierto por Telegram. El monitor de servicios vigila el bot del asistente y hay alertas técnicas nuevas (categoría «Asistente de soporte»): webhook caído, una clínica sin IA, el tope diario de IA y muchos códigos equivocados seguidos. En Soporte, una pregunta nueva explica quién ve lo que se le escribe al asistente.
- **2026-10-20** — Asistente de soporte por Telegram, fase 4 (avisos): cada caso nuevo de Soporte, del panel o del asistente, llega al grupo de alertas técnicas (categoría «Casos de soporte», que se puede apagar) con número, prioridad, clínica, quien reporta, canal, título saneado y enlace, nunca la descripción; también el reabierto y el que lleva 2 horas del horario del equipo sin tomar. Quien reportó recibe por Telegram «lo tomaron» y «quedó resuelto, ¿quedó bien?», con «Sí, gracias», «No, sigue pasando» (reabre el caso hasta 7 días después y le agrega lo que cuente) y «Ver la respuesta»; sin conversación abierta, la respuesta y la reapertura piden el código. La tarjeta del asistente dice a dónde llegan los avisos y permite apagarlos. En la Mesa de Ayuda, si el grupo se enteró o por qué no, «Reabierto» y la respuesta anterior. Los títulos que arma el asistente sin IA ya no terminan en punto.
- **2026-10-19** — Asistente virtual: «Que pena, está equivocada» y «Este mensaje no era para mí» tras un recordatorio se toman como número equivocado (disculpa y caso del teléfono en la Bandeja), salvo que diga que es de la familia o hable de su propia cita. (45caa5f)
- **2026-10-19** — Asistente de soporte por Telegram, fase 3: abre casos de Soporte desde la conversación. Arma el caso con lo que cuenta el empleado, pregunta lo que falta, se lo muestra y solo lo abre con su «sí» (botón o escrito); dice el número y cuándo lo verá el equipo, y un caso sin confirmar se ofrece de nuevo durante 24 horas. `/casos` muestra los casos de la persona, el asistente responde «¿cómo va mi caso?», agrega lo que le cuenten a un caso abierto (preguntando antes) y avisa si el equipo ya atiende una falla general. Sin IA también arma el caso con lo que escribió. En Soporte y en la Mesa de Ayuda los casos muestran su número, «Por Telegram», «Prioridad alta» y lo agregado después; la Mesa pone primero los de prioridad alta y busca por número. Todavía no avisa al grupo del equipo técnico (fase 4).
- **2026-10-19** — Asistente de soporte por Telegram, fase 2: responde las preguntas del personal con este manual, la ficha de configuración de su clínica y la IA de esa clínica (con respaldo entre proveedores); explica lo de su rol y dice quién hace lo de otro; ofrece reportar en el panel lo que el manual no cubre; agrega el enlace al Centro de ayuda para el administrador y los botones «Me sirvió» / «No me sirvió». Sin IA, o si la IA falla o se pasa del tope diario, responde con lo más parecido del manual. Junta los mensajes seguidos y nunca le pasa a la IA cédulas, teléfonos ni correos.
- **2026-10-19** — Asistente de soporte por Telegram, fase 1 (`docs/PLAN_BOT_SOPORTE.md`): el super administrador conecta y enciende su bot en «Asistente de soporte»; el personal ve en Soporte la tarjeta «Asistente de soporte en Telegram» para generar el código de cada conversación (6 dígitos o QR), ver la conversación abierta y cerrarla. El bot pide el código, guarda la pregunta escrita antes y, verificado, saluda con el usuario y la clínica; todavía no responde preguntas ni abre casos. Sus conversaciones se purgan a los 180 días, y en producción sigue apagado.
- **2026-10-19** — Primer paso del asistente de soporte por Telegram para el personal (`docs/PLAN_BOT_SOPORTE.md`, Fase 0), sin cambios visibles en el panel. Para quien mantiene el sistema: el lector y el buscador de este archivo y el menú por rol pasan a `packages/shared` (la web los reexporta; el Centro de ayuda se ve igual), porque el asistente también los usa; la base suma las tablas del asistente y, en los casos de Soporte, número corto, canal, prioridad y el estado de sus avisos (los casos que ya existían se numeran por fecha y no se anunciarán); y cada sección nueva de la Parte 2 obliga a decidir si la lee el asistente.
- **2026-10-19** — Se crea este archivo de conocimiento. El Centro de ayuda deja de tener su texto en el código (`apps/web/lib/ayuda/contenido.ts`) y pasa a leer la Parte 1 de este archivo en cada petición; se ve igual que antes. Si el archivo no se puede leer, la ayuda muestra un aviso y el resto del panel sigue funcionando. Mantenerlo al día es obligatorio: lo exigen el gancho `commit-msg` y el CI (`scripts/check-conocimiento.mjs`). Corrección al texto de la ayuda: qué ve cada rol (el Agente de Reservas también ve Caja Negra, Solicitudes de más citas y Límite de citas; se agrega el Observador general).
