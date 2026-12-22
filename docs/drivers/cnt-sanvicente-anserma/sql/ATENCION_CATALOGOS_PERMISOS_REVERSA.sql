-- =============================================================================
-- REVERSA de ATENCION_CATALOGOS_PERMISOS_ESEHSVP.sql · base ESEHSVP
--
-- Quita a agenia_sync la lectura del nombre, la concentración y la forma de los
-- medicamentos (dbo.ARTICULO). Conserva el código, el CUM y el Invima, que usa el
-- resumen de la atención. TI, en SSMS, con un usuario administrador.
-- =============================================================================
USE ESEHSVP;
GO
IF DB_NAME() <> N'ESEHSVP' OR DATABASE_PRINCIPAL_ID(N'agenia_sync') IS NULL
BEGIN
    RAISERROR(N'No está en ESEHSVP o no existe agenia_sync. No se cambió nada.', 16, 1);
    RETURN;
END
REVOKE SELECT (NO_NOMB_ARTI, DE_CTRA_ARTI, DE_FOFA_ARTI) ON dbo.ARTICULO FROM agenia_sync;
PRINT N'Reversa aplicada.';
GO
