/* =============================================================================
   ¿DÓNDE ESTÁN LOS RESULTADOS DE LABORATORIO Y LAS ALERGIAS EN CNT?
   SOLO LECTURA · Base: ESEHSVP (en cualquier otra base se detiene sin leer nada)
   =============================================================================
   Plan: docs/PLAN_ATENCION_MEDICA.md §7.3

     L-1  tablas y vistas con nombre de resultado, laboratorio o alergia: filas.
     L-2  sus columnas.
     L-3  cuántas filas tiene cada una por año, según cada columna de fecha.
     L-4  qué procedimientos y vistas las usan (solo nombres).
     L-5  cuánto se usa la interpretación de exámenes, por año.
     L-6  FIN.

   QUÉ HACE Y QUÉ NO HACE
     · Solo lee. No crea nada fuera de tablas temporales (#) ni ejecuta
       procedimientos del HIS.
     · No muestra pacientes, resultados ni textos clínicos: solo nombres de tablas
       y columnas, y conteos.

   CÓMO: TI, en SSMS, con un usuario administrador. F5 con todo y ESPERAR a que
   diga «L-6 · FIN». Guardar todo el resultado en un archivo (.rpt).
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
IF OBJECT_ID('tempdb..#anio') IS NOT NULL DROP TABLE #anio;
CREATE TABLE #t (id int NOT NULL PRIMARY KEY, nombre sysname COLLATE DATABASE_DEFAULT NOT NULL,
                 tipo varchar(5) COLLATE DATABASE_DEFAULT NOT NULL, filas bigint NULL);
INSERT #t
SELECT o.object_id, o.name, CASE o.type WHEN 'U' THEN 'tabla' ELSE 'vista' END,
       (SELECT SUM(p.rows) FROM sys.partitions p WHERE p.object_id = o.object_id AND p.index_id IN (0, 1))
  FROM sys.objects o
 WHERE o.type IN ('U', 'V') AND o.schema_id = SCHEMA_ID('dbo')
   AND (o.name LIKE '%RESULT%' OR o.name LIKE 'LABO[_]%' OR o.name LIKE '%[_]LABO%' OR o.name LIKE '%ALERG%'
        OR o.name LIKE '%PROCINTER%' OR o.name LIKE '%INTERPRETA%' OR o.name LIKE '%ANALITO%')
   AND o.name NOT LIKE '%INTER[_]RES%';

-- L-1
SELECT 'L-1' AS bloque, tipo, nombre, filas FROM #t ORDER BY tipo, filas DESC, nombre;

-- L-2
SELECT 'L-2' AS bloque, #t.nombre AS tabla, c.column_id AS n, c.name AS columna, ty.name AS tipo, c.max_length AS largo
  FROM #t JOIN sys.columns c ON c.object_id = #t.id JOIN sys.types ty ON ty.user_type_id = c.user_type_id
 ORDER BY #t.nombre, c.column_id;

-- L-3 · una consulta por columna de fecha, solo en tablas con filas
CREATE TABLE #anio (tabla sysname COLLATE DATABASE_DEFAULT, columna sysname COLLATE DATABASE_DEFAULT, anio int NULL, filas bigint);
DECLARE @tabla sysname, @columna sysname, @sql nvarchar(max);
DECLARE c CURSOR LOCAL FAST_FORWARD FOR
  SELECT #t.nombre, c.name FROM #t JOIN sys.columns c ON c.object_id = #t.id
    JOIN sys.types ty ON ty.user_type_id = c.user_type_id
   WHERE #t.tipo = 'tabla' AND #t.filas BETWEEN 1 AND 5000000 AND ty.name IN ('datetime', 'datetime2', 'smalldatetime', 'date');
OPEN c;
FETCH NEXT FROM c INTO @tabla, @columna;
WHILE @@FETCH_STATUS = 0
BEGIN
    SET @sql = N'INSERT #anio SELECT @t, @c, YEAR(' + QUOTENAME(@columna) + N'), COUNT_BIG(*) FROM dbo.' + QUOTENAME(@tabla)
             + N' GROUP BY YEAR(' + QUOTENAME(@columna) + N')';
    BEGIN TRY
        EXEC sp_executesql @sql, N'@t sysname, @c sysname', @t = @tabla, @c = @columna;
    END TRY
    BEGIN CATCH
        PRINT N'L-3 · no se pudo contar ' + @tabla + N'.' + @columna + N': ' + ERROR_MESSAGE();
    END CATCH;
    FETCH NEXT FROM c INTO @tabla, @columna;
END;
CLOSE c; DEALLOCATE c;
SELECT 'L-3' AS bloque, tabla, columna, anio, filas FROM #anio ORDER BY tabla, columna, anio;

-- L-4
SELECT DISTINCT 'L-4' AS bloque, OBJECT_NAME(d.referencing_id) AS objeto, #t.nombre AS usa
  FROM sys.sql_expression_dependencies d JOIN #t ON #t.nombre = d.referenced_entity_name
 WHERE OBJECT_NAME(d.referencing_id) NOT LIKE '%INTER[_]RES%'
 ORDER BY usa, objeto;

-- L-5 · en SQL dinámico: si una columna se llama distinto, no daña lo demás
BEGIN TRY
    EXEC (N'SELECT ''L-5'' AS bloque, YEAR(i.FE_INTERPRETACION) AS anio, COUNT_BIG(*) AS interpretaciones,
                   COUNT(DISTINCT i.CD_CODI_MED_HPIN) AS medicos,
                   SUM(CASE WHEN DATALENGTH(i.TX_INTE_HPIN) > 6 THEN 1 ELSE 0 END) AS con_texto,
                   SUM(CASE WHEN p.NU_NUME_HPRO IS NULL THEN 1 ELSE 0 END) AS sin_examen
              FROM dbo.HIST_PROCINTER i LEFT JOIN dbo.HIST_PROC p ON p.NU_NUME_HPRO = i.NU_NUME_HPRO_HPIN
             GROUP BY YEAR(i.FE_INTERPRETACION) ORDER BY anio');
END TRY
BEGIN CATCH
    PRINT N'L-5 · no se pudo contar: ' + ERROR_MESSAGE();
END CATCH;

SELECT 'L-6 · FIN' AS bloque;
GO
SET NOEXEC OFF;
GO
