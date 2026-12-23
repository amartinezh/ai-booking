# Mock local del HIS — driver `cnt-sanvicente-anserma`

Simulador local (Docker) del SQL Server del Hospital San Vicente de Paul de
Anserma, para desarrollar y probar el driver **sin depender de la VM ni de la
red del hospital**. No es parte del motor genérico — vive dentro de
`apps/mirror-agent` porque es 100% específico de este driver, igual que
`docs/drivers/cnt-sanvicente-anserma/`.

## Por qué existe

El driver (`apps/mirror-agent/src/drivers/cnt-sanvicente-anserma/`) recibe
toda su configuración de conexión vía `driverConfig` — un JSON opaco que el
motor genérico nunca interpreta (ver `docs/PLAN_ESPEJO_HOSPITAL.md` §1.4).
Eso significa que **apuntar a un mock local o al hospital real es un cambio
de configuración, no de código**: mismo `connect()`, mismo esquema de
tablas, mismo `AGENIA_SYNC_SETUP.sql` — solo cambia `server`/`password`.

## Qué NO es

No es una réplica binaria del HIS. Es una reconstrucción best-effort del
esquema **confirmado** en `docs/drivers/cnt-sanvicente-anserma/MAPEO_HIS.md`
(columnas, tipos, PKs — donde Fase 0 ya cerró la pregunta). Tres tablas
(`CONSULTORIOS`, `R_ESP_SER`, `MUNICIPIOS`) son placeholders mínimos porque
su esquema real aún no se descubrió (bloque 21, pendiente). También lo son
`CITAS_DISPONIBLES`, `AUDITOR` y `PA_Ins_AUDITOR`: `AGENIA_SYNC_SETUP.sql`
les da permisos y, sin ellos, el setup fallaba con «Cannot find the object».

⚠️ **Cuando el mock es más permisivo que el HIS, no simplifica: miente.**
`PACIENTES` llegó a tener 13 columnas inventadas a partir de la lista de NOT
NULL del mapeo, con `NO_NOMB_PAC` como `varchar(60)`. En el hospital son 62
columnas y esa es `varchar(20)` — solo el primer nombre. El driver escribía
ahí el nombre completo y **en producción habría reventado el INSERT** con el
error 8152 para casi todos los pacientes; aquí pasaba sin ruido. Se corrigió
copiando el esquema real columna por columna (bloque 27a). Si una tabla del
mock se aparta del HIS, que sea a propósito y esté escrito. Motor: SQL
Server 2022 real bajo emulación amd64 (no Azure SQL Edge — esa imagen quedó
sin mantenimiento y revienta con SIGABRT al arrancar en Apple Silicon; el
hospital corre SQL Server 2017, pero para DDL/DML estándar la diferencia de
versión no importa aquí).

## Uso

```bash
# 1) Levantar el contenedor (una vez; el volumen persiste entre reinicios)
docker compose up -d mirror-his-mock

# 2) Crear/recrear PRUEBAS (y ESEHSVP, una copia) + correr AGENIA_SYNC_SETUP.sql
#    real sin modificar + la historia clínica con los permisos de P-7
#    (reintentable — recrea todo desde cero cada vez que corre; otro puerto: HIS_MOCK_PORT)
AGENIA_SYNC_PASSWORD='<misma que uses en provision-mirror-config.ts>' \
  pnpm --filter @agenia/database exec tsx ../../apps/mirror-agent/local-his-mock/setup.ts

# 3) Apuntar el HospitalMirrorConfig de dev a este mock (MIRROR_HIS_TARGET=local
#    es el default — ver packages/database/scripts/provision-mirror-config.ts)
AGENIA_SYNC_PASSWORD='<la misma>' \
  pnpm --filter @agenia/database exec tsx scripts/provision-mirror-config.ts

# 4) Habilitar temporalmente para probar (enabled=false es el default de fábrica)
docker exec agenia_db psql -U admin -d agenia -c \
  "UPDATE \"HospitalMirrorConfig\" SET enabled=true WHERE \"organizationId\"='<id>';"

# 5) Con la API corriendo (pnpm --filter api start:dev) y el token del paso 3:
cd apps/mirror-agent
MIRROR_API_URL='http://localhost:3001' \
MIRROR_AGENT_TOKEN='<token del paso 3>' \
MIRROR_DRIVER_KEY='cnt-sanvicente-anserma' \
npx ts-node src/index.ts
```

Si ves `handshake OK, entrando al loop de sync.` seguido de errores tipo
`pendiente de Fase X`, es exitoso — esos métodos (`createAppointment`,
`detectChanges`...) siguen como stubs a propósito (ver ESTADO.md); lo que
esto valida es exactamente lo que `apps/mirror-agent/deploy/README.md` §5
pide validar contra la VM real: handshake HTTP + credenciales cifradas
correctamente descifradas + conexión SQL real.

No olvides volver `enabled=false` al terminar de probar (paso 4, en reversa).

## Historia clínica (resumen de la atención)

`historia-clinica.sql` agrega las tablas de la historia que lee el resumen de
la atención (`docs/PLAN_RESUMEN_ATENCION.md`): la cabecera
(`HISTORIACLINICA`), diagnósticos, órdenes, fórmula, exámenes, remisiones,
incapacidades, interconsultas, indicaciones, los campos de las plantillas 870
y 844, y sus catálogos. Columnas y tipos son los del HIS real (rondas 1 a 6 de
`docs/drivers/cnt-sanvicente-anserma/sql/HISTORIA_CLINICA_*`), solo las que
usa el resumen y algunas vecinas. `esquema-real.tsv` no las cubre (es el
volcado de las tablas de citas y no se toca), así que
`scripts/verificar-esquema-mock.mjs` las lista como «sin verificar».

Trae seis historias de hoy, con pacientes «PRUEBA»: el agente debe tomar E1
(adulto con todo: fórmula, posfechada, exámenes, remisión, incapacidad,
interconsulta), E2 (menor, con el celular del acudiente) y E3 (control de
crónicos con un diagnóstico que el envío excluye); nunca E4 (viene de
urgencias), E5 (evolución) ni E6 (recién guardada, sin la calma).

**Permisos como en el hospital:** `AGENIA_SYNC_SETUP.sql` deja a
`agenia_sync` sin acceso a la historia, a propósito. `setup.ts` le da después,
columna por columna, exactamente la lista del bloque P-7 de
`HISTORIA_CLINICA_PRUEBAS_SOLO_LECTURA.sql`, que es el texto que se le pide a
TI. Si el agente lee una columna fuera de esa lista, aquí falla igual que en
el hospital. Así apareció el 2026-11-02 que faltaba `DATOS_PLANTILLA_DATE`.

```bash
# Después del paso 2: el lector del resumen, conectado como agenia_sync
AGENIA_SYNC_PASSWORD='<la misma>' \
  pnpm --filter @agenia/database exec tsx ../../apps/mirror-agent/local-his-mock/probar-resumen.ts
# Historia clínica completa para el médico (docs/PLAN_ATENCION_MEDICA.md, Fase 1)
AGENIA_SYNC_PASSWORD='...' \
  pnpm --filter @agenia/database exec tsx ../../apps/mirror-agent/local-his-mock/probar-historia.ts
# Catálogos para la atención médica (Fase 2)
AGENIA_SYNC_PASSWORD='...' \
  pnpm --filter @agenia/database exec tsx ../../apps/mirror-agent/local-his-mock/probar-catalogos.ts
# Seguimiento de crónicos (docs/PLAN_CRONICOS.md)
AGENIA_SYNC_PASSWORD='...' \
  pnpm --filter @agenia/database exec tsx ../../apps/mirror-agent/local-his-mock/probar-cronicos.ts
```

Termina en «Todo bien.» o dice qué revisión falló.

## Cutover a producción (VM + hospital real)

Cuando la VM esté activa y `AGENIA_SYNC_SETUP.sql` haya corrido contra el
`PRUEBAS`/`ESEHSVP` real del hospital, el cambio es **solo de configuración**:

```bash
MIRROR_HIS_TARGET=hospital AGENIA_SYNC_PASSWORD='<password real de agenia_sync>' \
  pnpm --filter @agenia/database exec tsx scripts/provision-mirror-config.ts
```

Esto reescribe `driverConfig` (cifrado) apuntando a `192.168.1.16:1433` en
vez de `localhost:1433`, y genera un token de agente nuevo (pegar en el
`.env` de la VM — ver `apps/mirror-agent/deploy/README.md`). Cero cambios de
código en `apps/mirror-agent/src/` ni en `apps/api/src/mirror/`.

## Resetear desde cero

```bash
docker compose down -v mirror-his-mock   # borra también el volumen (todo el estado del mock)
docker compose up -d mirror-his-mock
pnpm --filter @agenia/database exec tsx ../../apps/mirror-agent/local-his-mock/setup.ts   # con AGENIA_SYNC_PASSWORD
```
