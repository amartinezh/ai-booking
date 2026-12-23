-- =============================================================================
-- PERMISO DE LECTURA DE LAS FECHAS DEL LABORATORIO · base ESEHSVP
-- (docs/PLAN_CRONICOS.md: pacientes crónicos sin control o sin exámenes)
--
-- QUÉ HACE: le da al usuario agenia_sync permiso de SOLO LECTURA (SELECT) sobre
-- 4 columnas de UNA tabla, LABO_ADMINEXAMEN: el documento del paciente, el código
-- del examen, su fecha y la fecha en que el laboratorio lo validó. Con eso AgenIA
-- sabe qué exámenes se hizo cada paciente y cuándo.
--
-- QUÉ NO HACE: no da acceso a los RESULTADOS de los exámenes (LABO_DATOS_RESU);
-- no escribe, no borra ni cambia datos ni tablas; no toca INTER_RES1888 ni
-- USUARIOS; no quita ningún permiso que agenia_sync ya tenga.
--
-- QUIÉN Y DÓNDE: TI, en SQL Server Management Studio, conectado al servidor del
-- HIS con un usuario administrador (sysadmin o db_owner de ESEHSVP).
--   · Consulta → Resultados a → Resultados en archivo (Ctrl+Mayús+F).
--   · Se ejecuta completo (F5) y se le envía el archivo a AgenIA.
-- Se puede correr dos veces: un GRANT repetido no cambia nada.
--
-- PARTES:
--   1) Comprobaciones. Si algo no cuadra, se detiene y NO cambia nada.
--   2) El permiso.
--   3) Prueba como agenia_sync, sin leer datos (TOP (0)).
--   4) Conteos para AgenIA: solo totales por año, por examen y por estado. NO
--      muestra pacientes, documentos ni resultados. Tarda cerca de un minuto.
-- Para deshacerlo: CRONICOS_LABORATORIO_PERMISOS_REVERSA.sql.
-- =============================================================================
USE ESEHSVP;
GO
SET NOCOUNT ON;
GO

-- 1) y 2) En un solo bloque: si una comprobación falla, no se da el permiso.
DECLARE @problema nvarchar(2000) = NULL;
DECLARE @agenia int = DATABASE_PRINCIPAL_ID(N'agenia_sync');

IF DB_NAME() <> N'ESEHSVP'
    SET @problema = N'Esta ventana está en la base «' + DB_NAME() + N'», no en ESEHSVP.';
ELSE IF @agenia IS NULL
    SET @problema = N'No existe el usuario agenia_sync en ESEHSVP.';
ELSE IF ISNULL(IS_SRVROLEMEMBER(N'sysadmin'), 0) <> 1 AND ISNULL(IS_MEMBER(N'db_owner'), 0) <> 1
    SET @problema = N'El usuario «' + SUSER_SNAME() + N'» no es administrador de ESEHSVP (sysadmin o db_owner).';
ELSE IF COL_LENGTH(N'dbo.LABO_ADMINEXAMEN', N'NU_HIST_PAC_LADEX') IS NULL
     OR COL_LENGTH(N'dbo.LABO_ADMINEXAMEN', N'CD_CODI_SER_LADEX') IS NULL
     OR COL_LENGTH(N'dbo.LABO_ADMINEXAMEN', N'FE_FECHA_LADEX') IS NULL
     OR COL_LENGTH(N'dbo.LABO_ADMINEXAMEN', N'FE_VALI_LADEX') IS NULL
    SET @problema = N'La tabla LABO_ADMINEXAMEN no tiene las columnas esperadas. Avísenle a AgenIA.';
ELSE IF EXISTS (SELECT 1 FROM sys.database_permissions p
                 WHERE p.grantee_principal_id = @agenia AND p.permission_name = N'SELECT' AND p.state = 'D'
                   AND p.major_id = OBJECT_ID(N'dbo.LABO_ADMINEXAMEN'))
    SET @problema = N'agenia_sync tiene un DENY de lectura sobre LABO_ADMINEXAMEN. Avísenle a AgenIA antes de seguir.';

IF @problema IS NOT NULL
BEGIN
    RAISERROR(N'%s No se cambió nada.', 16, 1, @problema);
    SET NOEXEC ON;   -- lo que sigue en el archivo tampoco se ejecuta
    RETURN;
END
PRINT N'1) Comprobaciones: todo en orden.';

BEGIN TRY
    GRANT SELECT (NU_HIST_PAC_LADEX, CD_CODI_SER_LADEX, FE_FECHA_LADEX, FE_VALI_LADEX)
        ON dbo.LABO_ADMINEXAMEN TO agenia_sync;
    PRINT N'2) Permiso aplicado.';
END TRY
BEGIN CATCH
    SET @problema = ERROR_MESSAGE();
    RAISERROR(N'No se aplicó el permiso: %s', 16, 1, @problema);
    SET NOEXEC ON;
END CATCH;
GO

-- 3) Prueba como agenia_sync (no lee datos: TOP (0))
DECLARE @pruebas TABLE (orden int IDENTITY, prueba nvarchar(100), consulta nvarchar(max), esperado nvarchar(20), resultado nvarchar(400));
INSERT @pruebas (prueba, consulta, esperado) VALUES
    (N'Fechas del laboratorio', N'DECLARE @n int; SELECT @n = COUNT(*) FROM (SELECT TOP (0) NU_HIST_PAC_LADEX, CD_CODI_SER_LADEX, FE_FECHA_LADEX, FE_VALI_LADEX FROM dbo.LABO_ADMINEXAMEN) x;', N'PUEDE'),
    (N'La tabla completa', N'DECLARE @n int; SELECT @n = COUNT(*) FROM (SELECT TOP (0) * FROM dbo.LABO_ADMINEXAMEN) x;', N'NO PUEDE'),
    (N'Los resultados', N'DECLARE @n int; SELECT @n = COUNT(*) FROM (SELECT TOP (0) TX_VALO_LADR FROM dbo.LABO_DATOS_RESU) x;', N'NO PUEDE');

DECLARE @i int = 1, @max int = (SELECT MAX(orden) FROM @pruebas), @sql nvarchar(max), @esperado nvarchar(20);
EXECUTE AS USER = N'agenia_sync';
WHILE @i <= @max
BEGIN
    SELECT @sql = consulta, @esperado = esperado FROM @pruebas WHERE orden = @i;
    BEGIN TRY
        EXEC sys.sp_executesql @sql;
        UPDATE @pruebas SET resultado = CASE WHEN @esperado = N'PUEDE' THEN N'OK' ELSE N'REVISAR: agenia_sync sí puede leer' END WHERE orden = @i;
    END TRY
    BEGIN CATCH
        UPDATE @pruebas SET resultado = CASE WHEN @esperado = N'NO PUEDE' AND ERROR_NUMBER() IN (229, 230) THEN N'OK (no tiene acceso)'
                                             ELSE N'FALLA: ' + ERROR_MESSAGE() END WHERE orden = @i;
    END CATCH;
    SET @i += 1;
END
REVERT;
SELECT 'C-0' AS bloque, CAST(prueba AS varchar(30)) AS prueba, CAST(esperado AS varchar(10)) AS agenia_sync, CAST(resultado AS varchar(200)) AS resultado
  FROM @pruebas ORDER BY orden;
GO

-- 4) Conteos: solo totales.
-- C-1 · ¿El laboratorio valida lo que hace? Por mes, los últimos 14.
SELECT 'C-1' AS bloque, CONVERT(char(7), FE_FECHA_LADEX, 23) AS mes, COUNT_BIG(*) AS examenes,
       SUM(CASE WHEN FE_VALI_LADEX > '19000102' THEN 1 ELSE 0 END) AS validados,
       SUM(CASE WHEN NU_HIST_PAC_LADEX IS NULL OR NU_HIST_PAC_LADEX = '' THEN 1 ELSE 0 END) AS sin_documento,
       SUM(CASE WHEN CD_CODI_SER_LADEX IS NULL OR CD_CODI_SER_LADEX = '' THEN 1 ELSE 0 END) AS sin_codigo
  FROM dbo.LABO_ADMINEXAMEN WITH (NOLOCK)
 WHERE FE_FECHA_LADEX >= DATEADD(month, -14, GETDATE())
 GROUP BY CONVERT(char(7), FE_FECHA_LADEX, 23)
 ORDER BY mes;
-- C-2 · Los estados, y si coinciden con la validación. Últimos 12 meses.
SELECT 'C-2' AS bloque, TX_ESTA_LADEX AS estado, CASE WHEN FE_VALI_LADEX > '19000102' THEN 'SI' ELSE 'NO' END AS validado, COUNT_BIG(*) AS examenes
  FROM dbo.LABO_ADMINEXAMEN WITH (NOLOCK)
 WHERE FE_FECHA_LADEX >= DATEADD(month, -12, GETDATE())
 GROUP BY TX_ESTA_LADEX, CASE WHEN FE_VALI_LADEX > '19000102' THEN 'SI' ELSE 'NO' END
 ORDER BY examenes DESC;
-- C-3 · Con qué códigos registra el laboratorio los exámenes de los crónicos. Últimos 12 meses.
SELECT 'C-3' AS bloque, l.CD_CODI_SER_LADEX AS codigo, CAST(MAX(s.NO_NOMB_SER) AS varchar(80)) AS examen, COUNT_BIG(*) AS examenes,
       SUM(CASE WHEN l.FE_VALI_LADEX > '19000102' THEN 1 ELSE 0 END) AS validados
  FROM dbo.LABO_ADMINEXAMEN l WITH (NOLOCK) LEFT JOIN dbo.SERVICIOS s ON s.CD_CODI_SER = l.CD_CODI_SER_LADEX
 WHERE l.FE_FECHA_LADEX >= DATEADD(month, -12, GETDATE())
   AND (s.NO_NOMB_SER LIKE '%CREATININ%' OR s.NO_NOMB_SER LIKE '%GLICEMIA%' OR s.NO_NOMB_SER LIKE '%GLUCOSA%'
        OR s.NO_NOMB_SER LIKE '%GLICOSILADA%' OR s.NO_NOMB_SER LIKE '%COLESTEROL%' OR s.NO_NOMB_SER LIKE '%TRIGLIC%'
        OR s.NO_NOMB_SER LIKE '%MICROALB%' OR s.CD_CODI_SER IS NULL)
 GROUP BY l.CD_CODI_SER_LADEX
 ORDER BY examenes DESC;
-- C-4 · Los índices de la tabla (para no cargar el servidor).
SELECT 'C-4' AS bloque, i.name AS indice, i.type_desc AS tipo, c.name AS columna, ic.key_ordinal AS orden
  FROM sys.indexes i JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
  JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
 WHERE i.object_id = OBJECT_ID(N'dbo.LABO_ADMINEXAMEN')
 ORDER BY i.name, ic.key_ordinal;
SELECT 'C-5 · FIN' AS bloque;
GO
SET NOEXEC OFF;
GO
