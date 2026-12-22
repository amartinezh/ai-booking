/* =============================================================================
   ATENCIÓN MÉDICA EN AGENIA → QUÉ ESCRIBE CNT CUANDO UN MÉDICO GUARDA
   SOLO LECTURA · Base: PRUEBAS (en cualquier otra base se detiene sin leer nada)
   =============================================================================
   Plan: docs/PLAN_ATENCION_MEDICA.md, Fase 0, script 2.

   La foto del ANTES y el DESPUÉS de una atención real hecha en la aplicación de
   CNT. Dice qué tablas tocó, qué filas nuevas dejó y con qué sentencias. Eso es
   lo que AgenIA tiene que reproducir para que una atención suya sea igual.

   ANTES DE EMPEZAR
     · Nadie más debe usar PRUEBAS mientras dura: lo de otros se mezclaría.
     · Paciente de PRUEBA (primer apellido con «PRUEBA»), con una cita de hoy Y CON
       EL CARGO YA HECHO por admisión, como cualquier paciente que llega. Eso va
       ANTES del primer F5: así la captura muestra solo lo que escribe el médico.
     · SSMS con un usuario administrador (sysadmin, o VIEW SERVER STATE).

   SIEMPRE SE CORRE COMPLETO, CON F5, Y SIEMPRE EN LA MISMA VENTANA:
     1. F5 → dice «FOTO TOMADA».
     2. En la aplicación de CNT conectada a PRUEBAS, hacer UN caso y guardar.
     3. F5 otra vez → sale lo que CNT escribió y termina en «C-5 · FIN».
        Guardar el resultado con el nombre del caso (p. ej. caso-2.rpt).
     4. Para el caso siguiente, volver al punto 1.
   Si en el punto 3 todavía no hay ninguna historia guardada, lo dice y la foto
   sigue sirviendo: se hace el caso y se vuelve a dar F5. No cerrar la ventana
   entre un F5 y el otro: la foto vive en ella.

   Un caso por foto; si se mezclan, no se sabe qué tabla corresponde a qué:

     caso 1  consulta externa (870) con TODOS los campos de la plantilla llenos,
             un diagnóstico principal y uno relacionado. Sin órdenes.
     caso 2  lo mismo, con un medicamento de la farmacia por 90 días.
     caso 3  con un medicamento externo.
     caso 4  con un laboratorio y un procedimiento.
     caso 5  con una remisión.
     caso 6  con una incapacidad y una indicación.
     caso 7  una nota o evolución sobre la consulta del caso 1.
     caso 8  corregir o anular un medicamento del caso 2, si CNT lo permite.
     caso 9  control de crónicos (844) con todos los campos llenos.
   Anotar por caso la hora, el médico y si CNT obligó a llenar algo.

   QUÉ HACE Y QUÉ NO HACE
     · Solo lee. Escribe únicamente en tablas temporales (#).
     · Si aparece una historia nueva de un paciente que no es de PRUEBA, no
       muestra ninguna fila ni sentencia.
   ============================================================================= */

USE PRUEBAS;
GO
SET NOEXEC OFF;
SET NOCOUNT ON;
SET LOCK_TIMEOUT 10000;
SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;
GO
IF DB_NAME() <> N'PRUEBAS' OR OBJECT_ID(N'dbo.HISTORIACLINICA') IS NULL
   OR ISNULL(HAS_PERMS_BY_NAME(NULL, NULL, 'VIEW SERVER STATE'), 0) <> 1
BEGIN
    RAISERROR(N'Solo corre en PRUEBAS, con un usuario que vea dbo.HISTORIACLINICA y tenga VIEW SERVER STATE. No se tomó la foto.', 16, 1);
    SET NOEXEC ON;
END;
GO
-- ¿Primer F5 (no hay foto) o segundo (ya la hay)?
IF OBJECT_ID('tempdb..#primera') IS NOT NULL DROP TABLE #primera;
IF OBJECT_ID('tempdb..#reloj') IS NULL
BEGIN
    IF OBJECT_ID('tempdb..#foto') IS NOT NULL DROP TABLE #foto;
    IF OBJECT_ID('tempdb..#proc') IS NOT NULL DROP TABLE #proc;
    CREATE TABLE #primera (x int);
END;
GO
IF OBJECT_ID('tempdb..#primera') IS NULL SET NOEXEC ON;   -- ya hay foto: se salta tomarla
GO
CREATE TABLE #foto (id int NOT NULL PRIMARY KEY, tabla sysname COLLATE DATABASE_DEFAULT NOT NULL, filas bigint NOT NULL,
                    ins bigint NOT NULL, upd bigint NOT NULL, del bigint NOT NULL,
                    testigo sysname COLLATE DATABASE_DEFAULT NULL, maximo decimal(38, 0) NULL);

INSERT #foto (id, tabla, filas, ins, upd, del, testigo)
SELECT t.object_id, t.name, ISNULL(f.filas, 0), ISNULL(o.ins, 0), ISNULL(o.upd, 0), ISNULL(o.del, 0),
       -- Columna que crece con cada fila nueva: la identidad o la primera de un índice, si es entera.
       COALESCE((SELECT TOP (1) c.name FROM sys.identity_columns c WHERE c.object_id = t.object_id),
                (SELECT TOP (1) c.name
                   FROM sys.indexes i
                   JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.key_ordinal = 1
                   JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
                   JOIN sys.types ty ON ty.user_type_id = c.user_type_id AND ty.name IN ('int', 'bigint', 'numeric', 'decimal')
                  WHERE i.object_id = t.object_id AND i.is_disabled = 0 AND i.has_filter = 0
                  ORDER BY i.is_primary_key DESC, CASE WHEN i.type = 1 THEN 0 ELSE 1 END, i.index_id))
  FROM sys.tables t
  OUTER APPLY (SELECT SUM(ps.row_count) AS filas FROM sys.dm_db_partition_stats ps
                WHERE ps.object_id = t.object_id AND ps.index_id IN (0, 1)) f
  OUTER APPLY (SELECT SUM(x.leaf_insert_count) AS ins, SUM(x.leaf_update_count) AS upd,
                      SUM(x.leaf_delete_count + x.leaf_ghost_count) AS del
                 FROM sys.dm_db_index_operational_stats(DB_ID(), t.object_id, NULL, NULL) x WHERE x.index_id IN (0, 1)) o
 WHERE t.schema_id = SCHEMA_ID('dbo') AND t.is_ms_shipped = 0 AND t.name NOT LIKE 'INTER[_]RES%';

DECLARE @id int, @q nvarchar(max), @m decimal(38, 0);
DECLARE c CURSOR LOCAL FAST_FORWARD FOR SELECT id FROM #foto WHERE testigo IS NOT NULL AND filas > 0;
OPEN c; FETCH NEXT FROM c INTO @id;
WHILE @@FETCH_STATUS = 0
BEGIN
    SELECT @q = N'SELECT @m = MAX(CAST(x.v AS decimal(38,0))) FROM (SELECT TOP (1) ' + QUOTENAME(testigo) + N' AS v FROM dbo.' + QUOTENAME(tabla)
              + N' WHERE ' + QUOTENAME(testigo) + N' IS NOT NULL ORDER BY ' + QUOTENAME(testigo) + N' DESC) x', @m = NULL FROM #foto WHERE id = @id;
    BEGIN TRY
        EXEC sp_executesql @q, N'@m decimal(38,0) OUTPUT', @m = @m OUTPUT;
        UPDATE #foto SET maximo = @m WHERE id = @id;
    END TRY
    BEGIN CATCH
        UPDATE #foto SET testigo = NULL WHERE id = @id;   -- sin permiso o bloqueada: se informa sin filas
    END CATCH;
    FETCH NEXT FROM c INTO @id;
END;
CLOSE c; DEALLOCATE c;

SELECT x.object_id AS id, SUM(x.execution_count) AS veces INTO #proc
  FROM sys.dm_exec_procedure_stats x WHERE x.database_id = DB_ID() GROUP BY x.object_id;
SELECT GETDATE() AS desde INTO #reloj;
GO
SET NOEXEC OFF;
GO
IF DB_NAME() <> N'PRUEBAS' OR OBJECT_ID('tempdb..#reloj') IS NULL SET NOEXEC ON;   -- no pasó las comprobaciones
GO
IF OBJECT_ID('tempdb..#primera') IS NOT NULL
BEGIN
    SELECT N'FOTO TOMADA. Haz UN caso en la aplicación de CNT, guárdalo y da F5 otra vez en esta misma ventana.' AS siguiente, desde FROM #reloj;
    SET NOEXEC ON;
END;
GO
-- Segundo F5: qué cambió desde la foto
IF OBJECT_ID('tempdb..#cambio') IS NOT NULL DROP TABLE #cambio;
SELECT f.id, f.tabla, f.testigo, f.maximo, ISNULL(n.filas, 0) - f.filas AS filas_de_mas,
       ISNULL(o.ins, 0) - f.ins AS inserciones, ISNULL(o.upd, 0) - f.upd AS actualizaciones, ISNULL(o.del, 0) - f.del AS borrados
  INTO #cambio
  FROM #foto f
  OUTER APPLY (SELECT SUM(ps.row_count) AS filas FROM sys.dm_db_partition_stats ps
                WHERE ps.object_id = f.id AND ps.index_id IN (0, 1)) n
  OUTER APPLY (SELECT SUM(x.leaf_insert_count) AS ins, SUM(x.leaf_update_count) AS upd,
                      SUM(x.leaf_delete_count + x.leaf_ghost_count) AS del
                 FROM sys.dm_db_index_operational_stats(DB_ID(), f.id, NULL, NULL) x WHERE x.index_id IN (0, 1)) o;
DELETE #cambio WHERE filas_de_mas = 0 AND inserciones = 0 AND actualizaciones = 0 AND borrados = 0;
IF NOT EXISTS (SELECT 1 FROM #cambio WHERE tabla LIKE 'HIST%')
BEGIN
    SELECT N'TODAVÍA NO HAY NINGUNA HISTORIA GUARDADA desde la foto. Haz el caso en CNT (conectado a PRUEBAS), guárdalo y da F5 otra vez.' AS siguiente,
           desde AS foto_tomada, GETDATE() AS ahora, (SELECT COUNT(*) FROM #cambio) AS otras_tablas_que_cambiaron FROM #reloj;
    SET NOEXEC ON;
END;
GO
DECLARE @desde datetime = (SELECT desde FROM #reloj);
DECLARE @ajenas int = 0, @maxh decimal(38, 0) = (SELECT ISNULL(maximo, 0) FROM #foto WHERE tabla = 'HISTORIACLINICA');
SELECT @ajenas = COUNT(*)
  FROM dbo.HISTORIACLINICA h
  LEFT JOIN dbo.PACIENTES p ON p.NU_HIST_PAC = h.NU_HIST_PAC_HICL
 WHERE h.NU_NUME_HICL > @maxh AND UPPER(ISNULL(p.DE_PRAP_PAC, '')) NOT LIKE '%PRUEBA%';

-- 1) Qué tablas tocó
SELECT 'C-1' AS bloque, tabla, filas_de_mas, inserciones, actualizaciones, borrados, testigo,
       CASE WHEN testigo IS NULL AND filas_de_mas > 0 THEN 'sin columna testigo: sus filas no salen en C-2' ELSE '' END AS nota
  FROM #cambio ORDER BY tabla;

-- 2) Las filas nuevas, completas (una columna que no sale está en NULL)
IF OBJECT_ID('tempdb..#filas') IS NOT NULL DROP TABLE #filas;
CREATE TABLE #filas (tabla sysname COLLATE DATABASE_DEFAULT NOT NULL, filas nvarchar(max) COLLATE DATABASE_DEFAULT NULL);
IF @ajenas = 0
BEGIN
    DECLARE @id int, @tabla sysname, @testigo sysname, @max decimal(38, 0), @cols nvarchar(max), @q nvarchar(max), @x nvarchar(max);
    DECLARE c CURSOR LOCAL FAST_FORWARD FOR
        SELECT id, tabla, testigo, ISNULL(maximo, -1) FROM #cambio WHERE testigo IS NOT NULL AND (filas_de_mas > 0 OR inserciones > 0);
    OPEN c; FETCH NEXT FROM c INTO @id, @tabla, @testigo, @max;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        -- Las imágenes (firmas) no se muestran. Los caracteres de control romperían el XML: por eso JSON.
        SET @cols = STUFF((SELECT ', ' + QUOTENAME(co.name) FROM sys.columns co JOIN sys.types ty ON ty.user_type_id = co.user_type_id
                            WHERE co.object_id = @id AND ty.name NOT IN ('image', 'binary', 'varbinary', 'timestamp', 'geometry', 'geography', 'hierarchyid', 'sql_variant')
                            ORDER BY co.column_id FOR XML PATH('')), 1, 2, '');
        SET @x = NULL;
        SET @q = N'SET @x = (SELECT TOP (300) ' + @cols + N' FROM dbo.' + QUOTENAME(@tabla) + N' WHERE ' + QUOTENAME(@testigo)
               + N' > @max ORDER BY ' + QUOTENAME(@testigo) + N' FOR JSON PATH)';
        BEGIN TRY
            EXEC sp_executesql @q, N'@max decimal(38,0), @x nvarchar(max) OUTPUT', @max = @max, @x = @x OUTPUT;
        END TRY
        BEGIN CATCH
            SET @x = N'ERROR: ' + ERROR_MESSAGE();
        END CATCH;
        INSERT #filas VALUES (@tabla, @x);
        FETCH NEXT FROM c INTO @id, @tabla, @testigo, @max;
    END;
    CLOSE c; DEALLOCATE c;
END
ELSE
    RAISERROR(N'Hay %d historia(s) nueva(s) de pacientes que NO son de PRUEBA: no se muestran filas ni sentencias. Repetir sin nadie más en PRUEBAS.', 16, 1, @ajenas);
-- En renglones de 240 caracteres: SSMS corta en 256 al guardar en archivo.
IF OBJECT_ID('tempdb..#n') IS NOT NULL DROP TABLE #n;
SELECT TOP (4000) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) - 1 AS n INTO #n FROM sys.all_columns a CROSS JOIN sys.all_columns b;
SELECT 'C-2' AS bloque, f.tabla, #n.n + 1 AS parte, SUBSTRING(f.filas, #n.n * 240 + 1, 240) AS filas
  FROM #filas f JOIN #n ON #n.n * 240 < LEN(f.filas) ORDER BY f.tabla, #n.n;

-- 3) Qué procedimientos ejecutó la aplicación, y cuántas veces
SELECT 'C-3' AS bloque, OBJECT_NAME(x.object_id) AS procedimiento, SUM(x.execution_count) - ISNULL(MAX(p.veces), 0) AS veces
  FROM sys.dm_exec_procedure_stats x
  LEFT JOIN #proc p ON p.id = x.object_id
 WHERE x.database_id = DB_ID() AND x.last_execution_time >= @desde
 GROUP BY x.object_id
 ORDER BY 2;

-- 4) Las sentencias que escribieron, en orden
IF OBJECT_ID('tempdb..#sent') IS NOT NULL DROP TABLE #sent;
SELECT ROW_NUMBER() OVER (ORDER BY q.last_execution_time) AS orden, q.last_execution_time AS cuando, q.execution_count AS veces,
       OBJECT_NAME(s.objectid, s.dbid) AS dentro_de,
       CAST(SUBSTRING(s.text, q.statement_start_offset / 2 + 1,
                 (CASE q.statement_end_offset WHEN -1 THEN DATALENGTH(s.text) ELSE q.statement_end_offset END - q.statement_start_offset) / 2 + 1) AS nvarchar(max)) AS sentencia
  INTO #sent
  FROM sys.dm_exec_query_stats q
  CROSS APPLY sys.dm_exec_sql_text(q.sql_handle) s
  CROSS APPLY (SELECT CAST(a.value AS int) AS db FROM sys.dm_exec_plan_attributes(q.plan_handle) a WHERE a.attribute = 'dbid') a
 WHERE @ajenas = 0 AND a.db = DB_ID() AND q.last_execution_time >= @desde
   AND (s.text LIKE '%INSERT%' OR s.text LIKE '%UPDATE%' OR s.text LIKE '%DELETE%')
   AND s.text NOT LIKE '%#foto%' AND s.text NOT LIKE '%#filas%' AND s.text NOT LIKE '%#cambio%' AND s.text NOT LIKE '%#reloj%';
SELECT 'C-4' AS bloque, s.orden, s.cuando, s.veces, LEFT(s.dentro_de, 60) AS dentro_de, #n.n + 1 AS parte,
       REPLACE(REPLACE(REPLACE(SUBSTRING(s.sentencia, #n.n * 240 + 1, 240), CHAR(13), ''), CHAR(10), N'¶'), CHAR(9), ' ') AS sentencia
  FROM #sent s JOIN #n ON #n.n * 240 < LEN(s.sentencia) ORDER BY s.orden, #n.n;

-- 5) Comprobación
SELECT 'C-5 · FIN' AS bloque, @desde AS desde, GETDATE() AS hasta, @ajenas AS historias_ajenas,
       (SELECT COUNT(*) FROM #cambio) AS tablas_tocadas, (SELECT COUNT(*) FROM #filas) AS tablas_con_filas;
-- El próximo F5 toma una foto nueva.
DROP TABLE #reloj;
GO
SET NOEXEC OFF;
GO
