/* =============================================================================
   ATENCIÓN MÉDICA EN AGENIA → LISTAS DEL FORMULARIO Y CÓMO QUEDA EL COBRO
   SOLO LECTURA · Base: ESEHSVP (en cualquier otra base se detiene sin leer nada)
   =============================================================================
   Plan: docs/PLAN_ATENCION_MEDICA.md, Fase 0, script 3. El de estructura ya dio
   los campos de cada plantilla; esto es lo que faltó para dibujarlos y para saber
   qué queda en las tablas de la prestación y del cargo.

     B-1  tablas que cuelgan de un campo de la plantilla (columna «…COHI…»).
     B-2  su contenido: opciones de las listas, fórmulas y campos que dependen de otros.
     B-3  qué valores se usan de verdad en cada lista (30 días, 3 veces o más).
     B-4  por tipo de campo: cuántos quedan vacíos, en 0 o con dato.
     B-5  consultas de los últimos 7 días: qué columnas llena CNT en cada tabla.
     B-6  si el cargo ya existía cuando el médico guardó, y si lo hizo otro usuario.

   QUÉ HACE Y QUÉ NO HACE
     · Solo lee. Escribe únicamente en tablas temporales (#). No ejecuta
       procedimientos del HIS.
     · No muestra pacientes ni textos clínicos. En B-5 solo salen valores de
       columnas con 12 valores distintos o menos, y repetidos 5 veces o más.

   CÓMO: TI, en SSMS, con un usuario administrador. Ctrl+Shift+F (a archivo) y F5
   con todo. Al final del archivo debe decir «B-7 · FIN»; si no, quedó incompleto.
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
IF OBJECT_ID('tempdb..#n') IS NOT NULL DROP TABLE #n;
IF OBJECT_ID('tempdb..#largo') IS NOT NULL DROP TABLE #largo;
IF OBJECT_ID('tempdb..#perfil') IS NOT NULL DROP TABLE #perfil;
IF OBJECT_ID('tempdb..#d') IS NOT NULL DROP TABLE #d;
IF OBJECT_ID('tempdb..#a') IS NOT NULL DROP TABLE #a;
IF OBJECT_ID('tempdb..#o') IS NOT NULL DROP TABLE #o;
CREATE TABLE #n (n int NOT NULL PRIMARY KEY);
INSERT #n SELECT TOP (8000) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) - 1 FROM sys.all_columns a CROSS JOIN sys.all_columns b;
CREATE TABLE #largo (nombre sysname COLLATE DATABASE_DEFAULT NOT NULL, texto nvarchar(max) COLLATE DATABASE_DEFAULT NULL);

-- B-1 · qué tablas cuelgan de un campo
SELECT 'B-1' AS bloque, t.name AS tabla, SUM(ps.row_count) AS filas,
       LEFT(STUFF((SELECT ', ' + c.name FROM sys.columns c WHERE c.object_id = t.object_id ORDER BY c.column_id FOR XML PATH('')), 1, 2, ''), 240) AS columnas
  FROM sys.tables t
  JOIN sys.dm_db_partition_stats ps ON ps.object_id = t.object_id AND ps.index_id IN (0, 1)
 WHERE t.schema_id = SCHEMA_ID('dbo') AND EXISTS (SELECT 1 FROM sys.columns c WHERE c.object_id = t.object_id AND c.name LIKE '%COHI%')
 GROUP BY t.name, t.object_id ORDER BY t.name;

-- B-2 · su contenido (las de más de 20.000 filas y las que ya se tienen no)
DECLARE @tabla sysname, @cols nvarchar(max), @q nvarchar(max), @x nvarchar(max);
DECLARE c CURSOR LOCAL FAST_FORWARD FOR
    SELECT t.name FROM sys.tables t
     WHERE t.schema_id = SCHEMA_ID('dbo') AND t.name NOT IN ('CONCEPTO_HIST', 'R_PLAN_CONC')
       AND EXISTS (SELECT 1 FROM sys.columns c WHERE c.object_id = t.object_id AND c.name LIKE '%COHI%')
       AND NOT EXISTS (SELECT 1 FROM sys.columns c WHERE c.object_id = t.object_id AND (c.name LIKE '%HIST[_]PAC%' OR c.name LIKE '%DAPL%' OR c.name LIKE '%HICL%'))
       AND (SELECT SUM(ps.row_count) FROM sys.dm_db_partition_stats ps WHERE ps.object_id = t.object_id AND ps.index_id IN (0, 1)) BETWEEN 1 AND 20000;
OPEN c; FETCH NEXT FROM c INTO @tabla;
WHILE @@FETCH_STATUS = 0
BEGIN
    SET @cols = STUFF((SELECT ', ' + QUOTENAME(co.name) FROM sys.columns co JOIN sys.types ty ON ty.user_type_id = co.user_type_id
                        WHERE co.object_id = OBJECT_ID(N'dbo.' + QUOTENAME(@tabla)) AND ty.name NOT IN ('image', 'binary', 'varbinary', 'timestamp')
                        ORDER BY co.column_id FOR XML PATH('')), 1, 2, '');
    SET @x = NULL;
    SET @q = N'SET @x = (SELECT ' + @cols + N' FROM dbo.' + QUOTENAME(@tabla) + N' FOR JSON PATH)';
    BEGIN TRY EXEC sp_executesql @q, N'@x nvarchar(max) OUTPUT', @x = @x OUTPUT; END TRY
    BEGIN CATCH SET @x = N'ERROR: ' + ERROR_MESSAGE(); END CATCH;
    INSERT #largo VALUES (@tabla, @x);
    FETCH NEXT FROM c INTO @tabla;
END;
CLOSE c; DEALLOCATE c;
-- Con «|» a los lados: los espacios del borde de un renglón no se pierden.
SELECT 'B-2' AS bloque, CAST(l.nombre AS varchar(40)) AS nombre, #n.n + 1 AS parte, N'|' + SUBSTRING(l.texto, #n.n * 230 + 1, 230) + N'|' AS texto
  FROM #largo l JOIN #n ON #n.n * 230 < LEN(l.texto)
 ORDER BY l.nombre, #n.n;

-- Atenciones de los últimos 30 días y su plantilla
SELECT h.NU_AUTO_DAPL_HICL AS dapl, r.NU_NUME_PLHI_RPET AS plantilla
  INTO #d
  FROM dbo.HISTORIACLINICA h
  JOIN dbo.DATOS_PLANTILLA d ON d.NU_AUTO_DAPL = h.NU_AUTO_DAPL_HICL
  JOIN dbo.R_PLAN_ESP_TIAT r ON r.NU_NUME_RPET = d.NU_NUME_RPET_DAPL
 WHERE h.FE_FECH_HICL >= DATEADD(day, -30, GETDATE()) AND h.TX_TIPO_HICL IN ('CON', 'EVC', 'CPN', 'HPN');

-- B-3 · valores usados en los campos de lista (9 y 99)
SELECT 'B-3' AS bloque, co.NU_NUME_COHI AS concepto, co.NU_TIPO_COHI AS tipo, COUNT(*) AS veces, LEFT(t.TX_DESC_DPTE, 200) AS valor
  FROM #d
  JOIN dbo.DATOS_PLANTILLA_TEXT t ON t.NU_AUTO_DAPL_DPTE = #d.dapl
  JOIN dbo.R_PLAN_CONC rc ON rc.NU_NUME_PLHI_RPC = #d.plantilla AND rc.NU_INDI_RPC = t.NU_INDI_DPTE
  JOIN dbo.CONCEPTO_HIST co ON co.NU_NUME_COHI = rc.NU_NUME_COHI_RPC
 WHERE co.NU_TIPO_COHI IN (9, 99)
 GROUP BY co.NU_NUME_COHI, co.NU_TIPO_COHI, LEFT(t.TX_DESC_DPTE, 200)
HAVING COUNT(*) >= 3
 ORDER BY 2, 4 DESC;

-- B-4 · vacío, cero o dato, y las columnas auxiliares
SELECT 'B-4' AS bloque, v.clase, co.NU_TIPO_COHI AS tipo, COUNT(*) AS filas, SUM(v.vacio) AS vacias, SUM(v.cero) AS en_cero,
       SUM(v.avr) AS con_avr, SUM(v.vldt) AS con_vldt, SUM(v.riesgo) AS con_riesgo
  FROM (SELECT #d.plantilla, t.NU_INDI_DPNU AS indi, 'NUME' AS clase, CASE WHEN t.NU_DESC_DPNU IS NULL THEN 1 ELSE 0 END AS vacio,
               CASE WHEN t.NU_DESC_DPNU = 0 THEN 1 ELSE 0 END AS cero, CASE WHEN t.NU_ID_AVR_DPNU IS NULL THEN 0 ELSE 1 END AS avr,
               CASE WHEN t.NU_VALOR_VLDT_DPNU IS NULL THEN 0 ELSE 1 END AS vldt, 0 AS riesgo
          FROM #d JOIN dbo.DATOS_PLANTILLA_NUME t ON t.NU_AUTO_DAPL_DPNU = #d.dapl
        UNION ALL
        SELECT #d.plantilla, t.NU_INDI_DPTE, 'TEXT', CASE WHEN LTRIM(ISNULL(t.TX_DESC_DPTE, '')) = '' THEN 1 ELSE 0 END, 0,
               CASE WHEN t.NU_ID_AVR_DPTE IS NULL THEN 0 ELSE 1 END, CASE WHEN t.NU_VALOR_VLDT_DPTE IS NULL THEN 0 ELSE 1 END,
               CASE WHEN t.NU_RIESGO_RR_DPTE IS NULL THEN 0 ELSE 1 END
          FROM #d JOIN dbo.DATOS_PLANTILLA_TEXT t ON t.NU_AUTO_DAPL_DPTE = #d.dapl) v
  JOIN dbo.R_PLAN_CONC rc ON rc.NU_NUME_PLHI_RPC = v.plantilla AND rc.NU_INDI_RPC = v.indi
  JOIN dbo.CONCEPTO_HIST co ON co.NU_NUME_COHI = rc.NU_NUME_COHI_RPC
 GROUP BY v.clase, co.NU_TIPO_COHI ORDER BY 2, 3;

-- B-5 · qué llena CNT en una consulta externa (870 y 844), columna por columna
SELECT h.NU_NUME_HICL AS hicl, h.NU_NUME_LABO_HICL AS labo, l.NU_NUME_MOVI_LABO AS movi, h.NU_AUTO_DAPL_HICL AS dapl,
       h.FE_FECH_HICL AS fecha, h.NU_NUME_CONE_HICL AS cone
  INTO #a
  FROM dbo.HISTORIACLINICA h
  JOIN dbo.DATOS_PLANTILLA d ON d.NU_AUTO_DAPL = h.NU_AUTO_DAPL_HICL
  JOIN dbo.R_PLAN_ESP_TIAT r ON r.NU_NUME_RPET = d.NU_NUME_RPET_DAPL
  LEFT JOIN dbo.LABORATORIO l ON l.NU_NUME_LABO = h.NU_NUME_LABO_HICL
 WHERE h.FE_FECH_HICL >= DATEADD(day, -7, GETDATE()) AND h.TX_TIPO_HICL = 'CON' AND r.NU_NUME_PLHI_RPET IN (870, 844);
SELECT o.NU_AUTO_HORD AS hord INTO #o FROM dbo.HIST_ORDEN o WHERE o.NU_NUME_HICL_HORD IN (SELECT hicl FROM #a);

CREATE TABLE #perfil (tabla sysname COLLATE DATABASE_DEFAULT NOT NULL, orden int NOT NULL, columna sysname COLLATE DATABASE_DEFAULT NOT NULL,
                      filas int NULL, con_dato int NULL, distintos int NULL, largo_maximo int NULL, valores nvarchar(max) COLLATE DATABASE_DEFAULT NULL);
DECLARE @donde nvarchar(400), @e nvarchar(2000);
DECLARE p CURSOR LOCAL FAST_FORWARD FOR
    SELECT v.tabla, v.donde FROM (VALUES
      (N'HISTORIACLINICA', N'NU_NUME_HICL IN (SELECT hicl FROM #a)'),
      (N'DATOS_PLANTILLA', N'NU_AUTO_DAPL IN (SELECT dapl FROM #a)'),
      (N'LABORATORIO', N'NU_NUME_LABO IN (SELECT labo FROM #a)'),
      (N'MOVI_CARGOS', N'NU_NUME_MOVI IN (SELECT movi FROM #a)'),
      (N'CITAS_MEDICAS', N'NU_NUME_MOVI_CIT IN (SELECT movi FROM #a WHERE movi > 0)'),
      (N'R_LABO_DIAG', N'NU_NUME_LABO_RLAD IN (SELECT labo FROM #a)'),
      (N'HIST_TEMLABO', N'NU_NUME_HICL_HTLA IN (SELECT hicl FROM #a)'),
      (N'HIST_ORDEN', N'NU_NUME_HICL_HORD IN (SELECT hicl FROM #a)'),
      (N'HIST_MEDI', N'NU_AUTO_HORD_HMED IN (SELECT hord FROM #o)'),
      (N'HIST_PROC', N'NU_AUTO_HORD_HPRO IN (SELECT hord FROM #o)'),
      (N'HIST_INDI', N'NU_NUME_HICL_HIND IN (SELECT hicl FROM #a)'),
      (N'HIST_INCA', N'NU_NUME_HICL_HINC IN (SELECT hicl FROM #a)'),
      (N'HIST_REMI', N'NU_NUME_HICL_HREM IN (SELECT hicl FROM #a)'),
      (N'HIST_ORTIAT', N'NU_NUME_HICL_HOTA IN (SELECT hicl FROM #a)')) v(tabla, donde)
     WHERE OBJECT_ID(N'dbo.' + v.tabla) IS NOT NULL;
OPEN p; FETCH NEXT FROM p INTO @tabla, @donde;
WHILE @@FETCH_STATUS = 0
BEGIN
    -- Una sola lectura de la tabla; el conteo de cada columna va sobre la copia temporal.
    SET @q = N'SELECT * INTO #x FROM dbo.' + QUOTENAME(@tabla) + N' WHERE ' + @donde + N';' + CAST(N'' AS nvarchar(max));
    SELECT @q = @q + CASE WHEN ty.name IN ('text', 'ntext', 'image', 'binary', 'varbinary', 'timestamp')
        THEN N' INSERT #perfil SELECT @t, ' + CAST(co.column_id AS nvarchar(9)) + N', N''' + co.name + N''', COUNT(*), SUM(CASE WHEN DATALENGTH(' + QUOTENAME(co.name)
             + N') > 0 THEN 1 ELSE 0 END), NULL, MAX(DATALENGTH(' + QUOTENAME(co.name) + N')), N''(texto largo)'' FROM #x;'
        ELSE N' INSERT #perfil SELECT @t, ' + CAST(co.column_id AS nvarchar(9)) + N', N''' + co.name + N''', COUNT(*), COUNT(' + QUOTENAME(co.name) + N'), COUNT(DISTINCT '
             + QUOTENAME(co.name) + N'), MAX(DATALENGTH(' + QUOTENAME(co.name) + N')), CASE WHEN COUNT(DISTINCT ' + QUOTENAME(co.name)
             + N') <= 12 THEN STUFF((SELECT N'' · '' + LEFT(CONVERT(nvarchar(60), y.v), 40) + N'' ×'' + CAST(y.c AS nvarchar(9)) FROM (SELECT ' + QUOTENAME(co.name)
             + N' AS v, COUNT(*) AS c FROM #x WHERE ' + QUOTENAME(co.name) + N' IS NOT NULL GROUP BY ' + QUOTENAME(co.name)
             + N' HAVING COUNT(*) >= 5) y ORDER BY y.c DESC FOR XML PATH('''')), 1, 3, N'''') END FROM #x;' END
      FROM sys.columns co JOIN sys.types ty ON ty.user_type_id = co.user_type_id
     WHERE co.object_id = OBJECT_ID(N'dbo.' + QUOTENAME(@tabla)) ORDER BY co.column_id;
    BEGIN TRY EXEC sp_executesql @q, N'@t sysname', @t = @tabla; END TRY
    BEGIN CATCH SET @e = N'ERROR: ' + ERROR_MESSAGE(); INSERT #perfil (tabla, orden, columna, valores) VALUES (@tabla, 0, N'(error)', @e); END CATCH;
    FETCH NEXT FROM p INTO @tabla, @donde;
END;
CLOSE p; DEALLOCATE p;
SELECT 'B-5' AS bloque, CAST(tabla AS varchar(20)) AS tabla, orden, CAST(columna AS varchar(30)) AS columna, filas, con_dato, distintos, largo_maximo, LEFT(valores, 240) AS valores
  FROM #perfil ORDER BY tabla, orden;

-- B-6 · ¿el cargo ya estaba cuando el médico guardó?
SELECT 'B-6' AS bloque,
       CASE WHEN a.labo IS NULL OR a.labo = 0 THEN 'sin prestacion' WHEN m.NU_NUME_MOVI IS NULL THEN 'sin cargo'
            WHEN CAST(m.FE_FECH_MOVI AS time) = '00:00' THEN 'cargo sin hora, dias de diferencia ' + CAST(DATEDIFF(day, m.FE_FECH_MOVI, a.fecha) AS varchar(9))
            WHEN DATEDIFF(second, m.FE_FECH_MOVI, a.fecha) < -60 THEN 'cargo despues de la historia'
            WHEN DATEDIFF(second, m.FE_FECH_MOVI, a.fecha) <= 60 THEN 'cargo en el mismo minuto'
            WHEN DATEDIFF(minute, m.FE_FECH_MOVI, a.fecha) <= 240 THEN 'cargo hasta 4 horas antes' ELSE 'cargo mucho antes' END AS momento,
       CASE WHEN m.NU_NUME_CONE_MOVI = a.cone THEN 'misma conexion' WHEN cm.USUARIO = ch.USUARIO THEN 'mismo usuario' ELSE 'otro usuario' END AS quien,
       COUNT(*) AS consultas
  FROM #a a
  LEFT JOIN dbo.MOVI_CARGOS m ON m.NU_NUME_MOVI = a.movi
  LEFT JOIN dbo.CONEXIONES cm ON cm.NU_NUME_CONE = m.NU_NUME_CONE_MOVI
  LEFT JOIN dbo.CONEXIONES ch ON ch.NU_NUME_CONE = a.cone
 GROUP BY CASE WHEN a.labo IS NULL OR a.labo = 0 THEN 'sin prestacion' WHEN m.NU_NUME_MOVI IS NULL THEN 'sin cargo'
            WHEN CAST(m.FE_FECH_MOVI AS time) = '00:00' THEN 'cargo sin hora, dias de diferencia ' + CAST(DATEDIFF(day, m.FE_FECH_MOVI, a.fecha) AS varchar(9))
            WHEN DATEDIFF(second, m.FE_FECH_MOVI, a.fecha) < -60 THEN 'cargo despues de la historia'
            WHEN DATEDIFF(second, m.FE_FECH_MOVI, a.fecha) <= 60 THEN 'cargo en el mismo minuto'
            WHEN DATEDIFF(minute, m.FE_FECH_MOVI, a.fecha) <= 240 THEN 'cargo hasta 4 horas antes' ELSE 'cargo mucho antes' END,
       CASE WHEN m.NU_NUME_CONE_MOVI = a.cone THEN 'misma conexion' WHEN cm.USUARIO = ch.USUARIO THEN 'mismo usuario' ELSE 'otro usuario' END
 ORDER BY consultas DESC;

SELECT 'B-7 · FIN' AS bloque, GETDATE() AS hora, (SELECT COUNT(*) FROM #a) AS consultas_miradas;
DROP TABLE #a; DROP TABLE #o; DROP TABLE #d; DROP TABLE #n; DROP TABLE #largo; DROP TABLE #perfil;
GO
SET NOEXEC OFF;
GO
