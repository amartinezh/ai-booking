-- =============================================================================
-- PERMISO DE LECTURA DEL NOMBRE DE LOS MEDICAMENTOS · base ESEHSVP
-- (docs/PLAN_ATENCION_MEDICA.md, Fase 2)
--
-- QUÉ HACE: le da al usuario agenia_sync permiso de SOLO LECTURA sobre tres
-- columnas más de dbo.ARTICULO: el nombre, la concentración y la forma
-- farmacéutica. Es para que el médico busque los medicamentos en AgenIA.
-- agenia_sync ya lee de esa tabla el código, el CUM y el Invima.
--
-- QUÉ NO HACE: no escribe, no borra ni cambia datos; no da acceso a precios,
-- costos ni existencias; no hay datos de pacientes en esa tabla.
--
-- QUIÉN Y DÓNDE: TI, en SQL Server Management Studio, conectado al servidor del
-- HIS con un usuario administrador. Se abre este archivo y se ejecuta completo
-- (F5). Se puede correr dos veces. Para deshacerlo:
-- ATENCION_CATALOGOS_PERMISOS_REVERSA.sql.
-- =============================================================================
USE ESEHSVP;
GO
SET NOCOUNT ON;
DECLARE @problema nvarchar(400) = NULL;
IF DB_NAME() <> N'ESEHSVP'
    SET @problema = N'Esta ventana no está en la base ESEHSVP.';
ELSE IF DATABASE_PRINCIPAL_ID(N'agenia_sync') IS NULL
    SET @problema = N'No existe el usuario agenia_sync en ESEHSVP.';
ELSE IF IS_SRVROLEMEMBER(N'sysadmin') <> 1 AND IS_MEMBER(N'db_owner') <> 1
    SET @problema = N'Su usuario no es administrador de ESEHSVP (sysadmin o db_owner).';
ELSE IF COL_LENGTH(N'dbo.ARTICULO', N'NO_NOMB_ARTI') IS NULL
     OR COL_LENGTH(N'dbo.ARTICULO', N'DE_CTRA_ARTI') IS NULL
     OR COL_LENGTH(N'dbo.ARTICULO', N'DE_FOFA_ARTI') IS NULL
    SET @problema = N'Falta alguna columna en dbo.ARTICULO. Avísenle a AgenIA antes de seguir.';
ELSE IF EXISTS (SELECT 1 FROM sys.database_permissions
                 WHERE grantee_principal_id = DATABASE_PRINCIPAL_ID(N'agenia_sync')
                   AND major_id = OBJECT_ID(N'dbo.ARTICULO')
                   AND permission_name = N'SELECT' AND state = 'D')
    SET @problema = N'agenia_sync tiene un DENY sobre dbo.ARTICULO. Avísenle a AgenIA: no se quita sin revisarlo.';

IF @problema IS NOT NULL
BEGIN
    RAISERROR(N'%s No se cambió nada.', 16, 1, @problema);
    RETURN;
END

GRANT SELECT (NO_NOMB_ARTI, DE_CTRA_ARTI, DE_FOFA_ARTI) ON dbo.ARTICULO TO agenia_sync;

-- Prueba como agenia_sync, sin leer datos (TOP (0)).
DECLARE @resultado nvarchar(400);
EXECUTE AS USER = N'agenia_sync';
BEGIN TRY
    EXEC sys.sp_executesql N'DECLARE @n int; SELECT @n = COUNT(*) FROM (SELECT TOP (0) CD_CODI_ARTI, NO_NOMB_ARTI, DE_CTRA_ARTI, DE_FOFA_ARTI FROM dbo.ARTICULO) x;';
    SET @resultado = N'✓ Listo: agenia_sync lee el nombre de los medicamentos. Envíenle a AgenIA una captura de este resultado.';
END TRY
BEGIN CATCH
    SET @resultado = N'⚠ No quedó: ' + ERROR_MESSAGE();
END CATCH;
REVERT;
SELECT @resultado AS resumen;
GO
