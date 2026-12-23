# Seguimiento de pacientes crónicos

Pedido del hospital (carpeta «Triaje», 2026-12-23): saber qué pacientes con hipertensión, diabetes o enfermedad renal se quedaron sin control o sin exámenes, y buscarlos. Nueva EPS lo exige y manda un listado (el «Anexo 5»).

**Reglas que dio el hospital:**

- Nadie pasa más de **3 meses** sin control de crónicos.
- Los exámenes se repiten como máximo cada **6 meses**.
- Un examen **ordenado** no es un examen **hecho**: hay que distinguirlos.
- Con eso, una lista para que la auxiliar llame y, después, un mensaje al paciente.

## 1. Etapas

| Etapa | Qué es | Estado |
|---|---|---|
| 1 | Pantalla con la lista y descarga en Excel. Solo lee | **Construida** (2026-12-23) |
| 2 | Permiso de TI para saber qué exámenes se hizo cada uno | **Concedido** el 2026-12-23 |
| 2b | Aviso al médico que lo está atendiendo (§6) | **Construida** (2026-12-23) |
| 3 | Mensaje al paciente (plantilla aprobada por Meta) y aviso a quien hace el seguimiento | Sin empezar. Depende de §5 |

## 2. Cómo funciona la etapa 1

1. El administrador carga el listado (Excel o CSV). Se lee en el navegador; al servidor llegan solo documento, nombre, celular, diagnósticos, fechas de control, presión, filtración renal y los 8 exámenes.
2. El agente del hospital pregunta por tandas de 40 personas cada 30 segundos (799 personas, unos 10 minutos) y las repasa una vez al día. Trae **fechas**, ningún resultado ni texto de la historia.
3. La pantalla calcula el estado de cada persona a la fecha de hoy y lo cruza con las citas de AgenIA.

**De dónde sale cada fecha:** gana la más nueva entre el hospital y el listado. Una fecha futura no cuenta.

| Dato | En el hospital |
|---|---|
| Último control | Historia con la plantilla 844 «CONTROL CRÓNICOS». Una consulta externa (870) no cuenta |
| Examen ordenado | `HIST_ORDEN` + `HIST_PROC` |
| Examen hecho | `LABO_ADMINEXAMEN`, validado (`FE_VALI_LADEX`) |
| Examen recibido | `LABO_ADMINEXAMEN`, sin validar |

**Estados de un examen:** al día (hecho hace menos de 6 meses), recibido sin validar (no cuenta como pendiente), ordenado sin hacer, vencido, sin registro.

**Orden de la lista:** primero los atrasados con un valor preocupante en el listado, después los que llevan más tiempo sin control. No se usa el «riesgo» de la EPS: en el Anexo 5 sale ALTO para casi todo el que no tiene control registrado.

**«Revisar primero»:** presión de 180/110 o más, glicosilada de 9 o más en diabéticos, filtración menor de 60 sin enfermedad renal en el listado. Son valores del listado, no un diagnóstico. **Los umbrales los debe confirmar un médico del hospital.**

**Seguridad:** solo el administrador; datos cifrados (el documento no, para poder buscar); ver, cargar, descargar, cambiar y borrar queda en la Actividad de usuarios. Borrar el último listado apaga la lectura.

**Código:** `packages/shared/src/cronicos.ts` (reglas), `apps/api/src/mirror/chronic-followup.*`, `apps/mirror-agent/src/drivers/cnt-sanvicente-anserma/cronicos.ts`, `apps/web/app/dashboard/cronicos`.

## 3. Permiso de TI

`docs/drivers/cnt-sanvicente-anserma/sql/CRONICOS_LABORATORIO_PERMISOS_ESEHSVP.sql`: lectura de 4 columnas de `LABO_ADMINEXAMEN` (documento, código, fecha, validación). No da acceso a los resultados. Reversa: `CRONICOS_LABORATORIO_PERMISOS_REVERSA.sql`.

Sin el permiso, la pantalla funciona y lo avisa: los exámenes hechos salen solo del listado.

**Corrido el 2026-12-23.** El permiso quedó como se esperaba (C-0). Exámenes validados de 2026:

| Meses | Exámenes | Validados |
|---|---|---|
| Enero a mayo | 40.760 | 81 % |
| Junio a septiembre | 35.575 | 26 % |
| Octubre a diciembre | 25.951 | 82 % |

Los no validados figuran casi todos como «Recibido» (38.682 en 12 meses). Por eso «recibido sin validar» es un estado aparte. Falta el resultado C-3 (códigos de los exámenes).

## 4. Orden de despliegue

1. Migración `20261223120000_seguimiento_cronicos`, API y web.
2. Agente del hospital. Sin él se puede cargar el listado, pero todos quedan «sin consultar».
3. TI corre el script de §3, antes o después: el agente empieza a usarlo solo.

## 5. Lo que falta decidir con el hospital

- **Los exámenes exigidos.** Hoy vienen marcados 8: creatinina, glicemia, glicosilada, colesterol total, HDL, LDL, triglicéridos y microalbuminuria. Se cambian en la pantalla.
- **Si son los mismos para todos.** La glicosilada, por ejemplo, es de diabéticos; hoy se exige a todo el listado.
- **El Anexo 5 en Excel.** Solo se ha visto en PDF, con los encabezados cortados. El lector se probó con sus 861 filas y los encabezados completados a mano.
- **Los exámenes que no llegan a CNT.** El hospital dijo que el laboratorio usa «Nobilis» y que algunos exámenes no pasan a CNT. Esos saldrían como no hechos aunque estén hechos. Hay que saber cuáles son.
- **Qué es «Recibido»** en el laboratorio: ¿la muestra se procesó? ¿Por qué casi no se validó de junio a septiembre?
- **Quién llama.** Hoy la pantalla es solo del administrador.
- **Las otras EPS:** si mandan un listado parecido.
- **Autorización para escribirle al paciente** y qué texto (etapa 3).

## 6. El aviso al médico (2026-12-23)

Al abrir «Atender (ensayo)» o «Historia del hospital», el médico ve si el paciente es crónico, cómo va su control, qué exámenes tiene o le faltan y el tratamiento que trae. Puede pasar los que faltan a las órdenes. Al terminar, AgenIA pregunta si algo quedó pendiente; no impide.

Las reglas están en `docs/conocimiento/AGENIA.md` §5.11 y en `packages/shared/src/atencion-medica/paciente-cronico.ts`.

**Lo debe confirmar un médico del hospital:**

- Qué enfermedades siguen la regla de 3 y 6 meses. Hoy: hipertensión (I10 a I15), diabetes (E10 a E14) y enfermedad renal (N18).
- La glicosilada solo a diabéticos.
- Con qué código se ordena cada examen. AgenIA usa el CUPS sin prefijo ni sufijo si está en el catálogo; el hospital también tiene «I…», «…AD» y «…HD».
- Avisar del tratamiento cuando faltan 30 días o menos.
