/* =============================================================================
   ATENCIÓN MÉDICA EN AGENIA → CÓMO ES POR DENTRO UNA ATENCIÓN DE CNT (2.ª corrida)
   SOLO LECTURA · Base: ESEHSVP (en cualquier otra base se detiene sin leer nada)
   =============================================================================
   Plan: docs/PLAN_ATENCION_MEDICA.md, Fase 0, script 1 de 2.

   La 1.ª corrida (2026-12-22) trajo las columnas y las llaves
   (atencion-esquema-real.tsv) y se cortó antes de lo demás. Esta trae SOLO lo
   que faltó, va más rápido y parte los textos largos en renglones de 240
   caracteres: SSMS corta en 256 al guardar en archivo.

     A-3  disparadores: qué más se mueve solo cuando se guarda.
     A-4  procedimientos que escriben la atención, con su código.
     A-5  las plantillas en uso y cada campo: tipo, grupo y posición.
     A-6  qué tan lleno viene cada campo y en qué tabla se guarda su valor.
     A-7  las listas desplegables que ya se conocen, con su contenido.
     A-8  otras tablas pequeñas (solo nombre y columnas).

   QUÉ HACE Y QUÉ NO HACE
     · Solo lee. Escribe únicamente en tablas temporales (#). No ejecuta
       procedimientos del HIS.
     · No muestra pacientes ni textos clínicos: solo estructura, catálogos y conteos.

   CÓMO: TI, en SSMS, con un usuario administrador. F5 con todo y ESPERAR a que
   diga «A-9 · FIN»: sin esa línea, quedó incompleto. Guardar todo el resultado.
   ============================================================================= */
USE ESEHSVP;
GO
SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;
SET NOCOUNT ON;
SET LOCK_TIMEOUT 10000;
GO
IF DB_NAME() <> N'ESEHSVP' OR OBJECT_ID(N'dbo.HISTORIACLINICA') IS NULL
BEGIN
    RAISERROR(N'Este script solo corre en ESEHSVP y con un usuario que vea dbo.HISTORIACLINICA. No se leyó nada.', 16, 1);
    SET NOEXEC ON;
END;
GO
IF OBJECT_ID('tempdb..#t') IS NOT NULL DROP TABLE #t;
IF OBJECT_ID('tempdb..#n') IS NOT NULL DROP TABLE #n;
IF OBJECT_ID('tempdb..#largo') IS NOT NULL DROP TABLE #largo;
CREATE TABLE #t (id int NOT NULL PRIMARY KEY, nombre sysname COLLATE DATABASE_DEFAULT NOT NULL);
INSERT #t
SELECT t.object_id, t.name FROM sys.tables t
 WHERE t.schema_id = SCHEMA_ID('dbo')
   AND (t.name IN ('HISTORIACLINICA','LABORATORIO','R_LABO_DIAG','REGISTRO','MOVI_CARGOS','FORMULAS','CONEXIONES','CITAS_MEDICAS')
        OR t.name LIKE 'HIST[_]%' OR t.name LIKE 'DATOS[_]PLANTILLA%');
CREATE TABLE #n (n int NOT NULL PRIMARY KEY);
INSERT #n SELECT TOP (2000) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) - 1 FROM sys.all_columns a CROSS JOIN sys.all_columns b;
CREATE TABLE #largo (bloque varchar(5) COLLATE DATABASE_DEFAULT NOT NULL, nombre nvarchar(260) COLLATE DATABASE_DEFAULT NOT NULL,
                     texto nvarchar(max) COLLATE DATABASE_DEFAULT NULL);

-- A-3 · disparadores
INSERT #largo SELECT 'A-3', #t.nombre + N' ← ' + tr.name + CASE WHEN tr.is_disabled = 1 THEN N' (apagado)' ELSE N'' END, m.definition
  FROM sys.triggers tr JOIN #t ON #t.id = tr.parent_id JOIN sys.sql_modules m ON m.object_id = tr.object_id;
-- A-4 · los que se llaman como la aplicación los llama: PA_Ins_, PA_Upd_, PA_Del_ + tabla
INSERT #largo SELECT 'A-4', p.name, m.definition
  FROM sys.procedures p JOIN sys.sql_modules m ON m.object_id = p.object_id
  JOIN #t ON p.name IN (N'PA_Ins_' + #t.nombre, N'PA_Upd_' + #t.nombre, N'PA_Del_' + #t.nombre);

SELECT l.bloque, l.nombre, #n.n + 1 AS parte,
       REPLACE(REPLACE(REPLACE(SUBSTRING(l.texto, #n.n * 240 + 1, 240), CHAR(13), ''), CHAR(10), N'¶'), CHAR(9), ' ') AS texto
  FROM #largo l JOIN #n ON #n.n * 240 < LEN(l.texto)
 ORDER BY l.bloque, l.nombre, #n.n;

-- A-4b · otros procedimientos que mencionan esas tablas (solo nombres)
SELECT 'A-4b' AS bloque, OBJECT_NAME(d.referencing_id) AS objeto, d.referenced_entity_name AS tabla
  FROM sys.sql_expression_dependencies d JOIN #t ON #t.nombre = d.referenced_entity_name
 WHERE OBJECT_NAME(d.referencing_id) NOT LIKE '%INTER[_]RES%'
 GROUP BY d.referencing_id, d.referenced_entity_name
 ORDER BY 3, 2;

-- Plantillas usadas en los últimos 7 días
IF OBJECT_ID('tempdb..#h') IS NOT NULL DROP TABLE #h;
SELECT h.NU_AUTO_DAPL_HICL AS dapl, r.NU_NUME_PLHI_RPET AS plantilla, r.NU_NUME_RPET AS rpet, h.TX_TIPO_HICL AS tipo, h.TX_CODSER_HICL AS servicio
  INTO #h
  FROM dbo.HISTORIACLINICA h
  JOIN dbo.DATOS_PLANTILLA d ON d.NU_AUTO_DAPL = h.NU_AUTO_DAPL_HICL
  JOIN dbo.R_PLAN_ESP_TIAT r ON r.NU_NUME_RPET = d.NU_NUME_RPET_DAPL
 WHERE h.FE_FECH_HICL >= DATEADD(day, -7, GETDATE()) AND h.TX_TIPO_HICL IN ('CON', 'EVC', 'CPN', 'HPN');

SELECT 'A-5a' AS bloque, x.tipo, x.servicio, x.usos, r.NU_NUME_RPET AS rpet, r.CD_CODI_ESP_RPET AS esp, r.NU_TIAT_RPET AS tiat, r.NU_ESTA_RPET AS esta_rpet,
       pl.NU_NUME_PLHI AS plantilla, pl.TX_CODI_PLHI AS codigo, pl.TX_DESC_PLHI AS nombre, pl.TX_TIPO_PLHI AS tipo_pl, pl.NU_ESTA_PLHI AS esta_pl,
       pl.NU_COEX_PLHI AS coex, pl.TX_RESOL_PLHI AS resol, pl.NU_WIDTH_PLHI AS ancho, pl.NU_HEIGHT_PLHI AS alto
  FROM (SELECT rpet, tipo, servicio, COUNT(*) AS usos FROM #h GROUP BY rpet, tipo, servicio) x
  JOIN dbo.R_PLAN_ESP_TIAT r ON r.NU_NUME_RPET = x.rpet
  JOIN dbo.PLANTILLA_HIST pl ON pl.NU_NUME_PLHI = r.NU_NUME_PLHI_RPET
 ORDER BY x.usos DESC;

SELECT 'A-5b' AS bloque, rc.NU_NUME_PLHI_RPC AS plantilla, rc.NU_INDI_RPC AS indice, c.NU_TIPO_COHI AS tipo, c.NU_ESTMAN_COHI AS estman,
       rc.NU_INGR_RPC AS ingr, rc.NU_TOP_RPC AS arriba, rc.NU_LEFT_RPC AS izq, rc.NU_WIDTH_RPC AS ancho, rc.NU_HEIGHT_RPC AS alto,
       c.NU_ACTIVIDAD_AR_COHI AS act4505, c.NU_CODIGO_2175_COHI AS res2175, c.NU_NUME_COHI AS concepto,
       g.CD_CODI_GRHI AS grupo, c.CD_CODI_COHI AS campo
  FROM dbo.R_PLAN_CONC rc
  JOIN dbo.CONCEPTO_HIST c ON c.NU_NUME_COHI = rc.NU_NUME_COHI_RPC
  LEFT JOIN dbo.GRUPO_HIST g ON g.NU_NUME_GRHI = rc.NU_NUME_GRHI_RPC
 WHERE rc.NU_NUME_PLHI_RPC IN (SELECT plantilla FROM #h)
 ORDER BY 2, 3;

SELECT 'A-6' AS bloque, v.plantilla, v.indi AS indice, v.clase, COUNT(*) AS filas, SUM(v.lleno) AS llenas, MAX(v.largo) AS largo_maximo
  FROM (SELECT #h.plantilla, t.NU_INDI_DPTE AS indi, 'TEXT' AS clase, CASE WHEN LTRIM(ISNULL(t.TX_DESC_DPTE, '')) <> '' THEN 1 ELSE 0 END AS lleno, DATALENGTH(t.TX_DESC_DPTE) AS largo
          FROM #h JOIN dbo.DATOS_PLANTILLA_TEXT t ON t.NU_AUTO_DAPL_DPTE = #h.dapl
        UNION ALL
        SELECT #h.plantilla, t.NU_INDI_DPME, 'MEMO', CASE WHEN DATALENGTH(t.TX_DESC_DPME) > 0 THEN 1 ELSE 0 END, DATALENGTH(t.TX_DESC_DPME)
          FROM #h JOIN dbo.DATOS_PLANTILLA_MEMO t ON t.NU_AUTO_DAPL_DPME = #h.dapl
        UNION ALL
        SELECT #h.plantilla, t.NU_INDI_DPNU, 'NUME', CASE WHEN ISNULL(t.NU_DESC_DPNU, 0) <> 0 THEN 1 ELSE 0 END, NULL
          FROM #h JOIN dbo.DATOS_PLANTILLA_NUME t ON t.NU_AUTO_DAPL_DPNU = #h.dapl
        UNION ALL
        SELECT #h.plantilla, t.NU_INDI_DPDA, 'DATE', CASE WHEN t.FE_DESC_DPDA > '19000101' THEN 1 ELSE 0 END, NULL
          FROM #h JOIN dbo.DATOS_PLANTILLA_DATE t ON t.NU_AUTO_DAPL_DPDA = #h.dapl) v
 GROUP BY v.plantilla, v.indi, v.clase
 ORDER BY 2, 3, 4;

-- A-7 · contenido de las listas a las que apuntan las llaves de la atención
DELETE #largo;
DECLARE @tabla sysname, @cols nvarchar(max), @q nvarchar(max), @x nvarchar(max);
DECLARE c CURSOR LOCAL FAST_FORWARD FOR
    SELECT name FROM sys.tables WHERE schema_id = SCHEMA_ID('dbo') AND name IN
      ('CAUSAEXTERNA','DIAGNOSTICO_ETIOLOGICO','R_FICO_FICOF','R_PRAT_PRATF','R_TIPROC_TIPROCF','TIPOPROCEDI','TIPODIAGNOSTICO',
       'MOTIVO_REMISION','AREA_CORPORAL','PARENTESCO','VIA_ADMINISTRACION','INV_CONFIG_MED','PAC_CONFIG_HIS','ESPECIALIDADES');
OPEN c; FETCH NEXT FROM c INTO @tabla;
WHILE @@FETCH_STATUS = 0
BEGIN
    SET @cols = STUFF((SELECT ', ' + QUOTENAME(co.name) FROM sys.columns co JOIN sys.types ty ON ty.user_type_id = co.user_type_id
                        WHERE co.object_id = OBJECT_ID(N'dbo.' + QUOTENAME(@tabla)) AND ty.name NOT IN ('image', 'binary', 'varbinary', 'timestamp')
                        ORDER BY co.column_id FOR XML PATH('')), 1, 2, '');
    SET @x = NULL;
    SET @q = N'SET @x = (SELECT TOP (1500) ' + @cols + N' FROM dbo.' + QUOTENAME(@tabla) + N' FOR JSON PATH)';
    BEGIN TRY EXEC sp_executesql @q, N'@x nvarchar(max) OUTPUT', @x = @x OUTPUT; END TRY
    BEGIN CATCH SET @x = N'ERROR: ' + ERROR_MESSAGE(); END CATCH;
    INSERT #largo VALUES ('A-7', @tabla, @x);
    FETCH NEXT FROM c INTO @tabla;
END;
CLOSE c; DEALLOCATE c;
SELECT l.bloque, l.nombre, #n.n + 1 AS parte, SUBSTRING(l.texto, #n.n * 240 + 1, 240) AS texto
  FROM #largo l JOIN #n ON #n.n * 240 < LEN(l.texto)
 ORDER BY l.nombre, #n.n;

SELECT 'A-8' AS bloque, t.name AS tabla, SUM(ps.row_count) AS filas,
       LEFT(STUFF((SELECT ', ' + c.name FROM sys.columns c WHERE c.object_id = t.object_id ORDER BY c.column_id FOR XML PATH('')), 1, 2, ''), 240) AS columnas
  FROM sys.tables t
  JOIN sys.dm_db_partition_stats ps ON ps.object_id = t.object_id AND ps.index_id IN (0, 1)
 WHERE t.schema_id = SCHEMA_ID('dbo') AND t.name NOT LIKE 'INTER[_]RES%'
 GROUP BY t.name, t.object_id
HAVING SUM(ps.row_count) BETWEEN 1 AND 500
   AND (SELECT COUNT(*) FROM sys.columns c WHERE c.object_id = t.object_id) <= 8
 ORDER BY t.name;

SELECT 'A-9 · FIN' AS bloque, GETDATE() AS hora;
DROP TABLE #h; DROP TABLE #t; DROP TABLE #n; DROP TABLE #largo;
GO
SET NOEXEC OFF;
GO
