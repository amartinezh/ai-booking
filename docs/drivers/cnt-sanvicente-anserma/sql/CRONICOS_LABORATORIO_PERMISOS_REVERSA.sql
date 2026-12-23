-- =============================================================================
-- REVERSA de CRONICOS_LABORATORIO_PERMISOS_ESEHSVP.sql · base ESEHSVP
-- Quita el permiso de lectura de agenia_sync sobre las 4 columnas de
-- LABO_ADMINEXAMEN. No toca ningún otro permiso. AgenIA deja de saber qué
-- exámenes se hizo cada paciente crónico; lo demás sigue igual.
-- TI, en SSMS, conectado a ESEHSVP con un usuario administrador.
-- =============================================================================
USE ESEHSVP;
GO
IF DB_NAME() <> N'ESEHSVP' OR DATABASE_PRINCIPAL_ID(N'agenia_sync') IS NULL
    RAISERROR(N'No está en ESEHSVP o no existe agenia_sync. No se cambió nada.', 16, 1);
ELSE
BEGIN
    REVOKE SELECT (NU_HIST_PAC_LADEX, CD_CODI_SER_LADEX, FE_FECHA_LADEX, FE_VALI_LADEX)
        ON dbo.LABO_ADMINEXAMEN FROM agenia_sync;
    PRINT N'Reversa aplicada.';
END
GO
