/* =============================================================================
   ATENCIÓN MÉDICA EN AGENIA → REGLAS DE CADA CAMPO Y QUÉ CAMBIA EL MÉDICO EN EL CARGO
   SOLO LECTURA · Base: ESEHSVP (en cualquier otra base se detiene sin leer nada)
   =============================================================================
   Plan: docs/PLAN_ATENCION_MEDICA.md, Fase 0, script 4. El script 3 mostró que las
   reglas están en VALCONC_HIST1 / VALCONC_HIST2 y las opciones en VALCONC_CBO, pero
   no las listó porque pasan de 20.000 filas. Este trae solo las de las plantillas
   de los últimos 30 días.

     D-1  columnas de esas tres tablas.
     D-2  opciones de cada lista.
     D-3  reglas 1: obligatorio, mínimo, máximo, decimales… por campo.
     D-4  reglas 2: largo, fechas límite, valor por defecto… por campo.
     D-5  la prestación, antes y después de que el médico guarda: qué cambia.
     D-6  consultas con y sin cita: convenio, modalidad y quién hizo el cargo.
     D-7  valores de las columnas auxiliares de cada campo.

   Solo lee; escribe únicamente en tablas temporales (#). No muestra pacientes.
   D-5 a D-7 son conteos, y solo de grupos de 3 o más.

   CÓMO: TI, en SSMS, con un usuario administrador. Ctrl+Shift+F (a archivo) y F5
   con todo. Al final del archivo debe decir «D-8 · FIN»; si no, quedó incompleto.
   ============================================================================= */
USE ESEHSVP;
GO
SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;
SET NOCOUNT ON;
SET LOCK_TIMEOUT 10000;
GO
IF DB_NAME() <> N'ESEHSVP' OR OBJECT_ID(N'dbo.VALCONC_HIST1') IS NULL
BEGIN
    RAISERROR(N'Este script solo corre en ESEHSVP y con un usuario que vea dbo.VALCONC_HIST1. No se leyó nada.', 16, 1);
    SET NOEXEC ON;
END;
GO
IF OBJECT_ID('tempdb..#d') IS NOT NULL DROP TABLE #d;
IF OBJECT_ID('tempdb..#p') IS NOT NULL DROP TABLE #p;
IF OBJECT_ID('tempdb..#c') IS NOT NULL DROP TABLE #c;
SELECT h.NU_AUTO_DAPL_HICL AS dapl, r.NU_NUME_PLHI_RPET AS plantilla
  INTO #d
  FROM dbo.HISTORIACLINICA h
  JOIN dbo.DATOS_PLANTILLA d ON d.NU_AUTO_DAPL = h.NU_AUTO_DAPL_HICL
  JOIN dbo.R_PLAN_ESP_TIAT r ON r.NU_NUME_RPET = d.NU_NUME_RPET_DAPL
 WHERE h.FE_FECH_HICL >= DATEADD(day, -30, GETDATE());
SELECT plantilla, COUNT(*) AS usos INTO #p FROM #d GROUP BY plantilla;

-- D-1 · columnas
SELECT 'D-1' AS bloque, CAST(t.name AS varchar(20)) AS tabla, c.column_id AS orden, CAST(c.name AS varchar(30)) AS columna,
       CAST(ty.name AS varchar(16)) AS tipo, c.max_length AS bytes
  FROM sys.tables t JOIN sys.columns c ON c.object_id = t.object_id JOIN sys.types ty ON ty.user_type_id = c.user_type_id
 WHERE t.schema_id = SCHEMA_ID('dbo') AND t.name IN ('VALCONC_CBO', 'VALCONC_HIST1', 'VALCONC_HIST2')
 ORDER BY t.name, c.column_id;
GO
-- D-2 · opciones de las listas, en su orden. Con «|» a los lados para ver los espacios.
SELECT 'D-2' AS bloque, v.NU_NUME_PLHI_VACB AS plantilla, v.NU_NUME_COHI_VACB AS concepto, v.NU_AUTO_VACB AS orden,
       '|' + CAST(v.TX_DESC_VACB AS varchar(250)) + '|' AS opcion
  FROM dbo.VALCONC_CBO v
 WHERE v.NU_NUME_PLHI_VACB IN (SELECT plantilla FROM #p)
 ORDER BY v.NU_NUME_PLHI_VACB, v.NU_NUME_COHI_VACB, v.NU_AUTO_VACB;
GO
-- D-3 y D-4 · reglas por campo, con todas las columnas
SELECT 'D-3' AS bloque, v.* FROM dbo.VALCONC_HIST1 v
 WHERE v.NU_NUME_PLHI_VAHI1 IN (SELECT plantilla FROM #p) ORDER BY v.NU_NUME_PLHI_VAHI1, v.NU_NUME_COHI_VAHI1;
GO
SELECT 'D-4' AS bloque, v.* FROM dbo.VALCONC_HIST2 v
 WHERE v.NU_NUME_PLHI_VAHI2 IN (SELECT plantilla FROM #p) ORDER BY v.NU_NUME_PLHI_VAHI2, v.NU_NUME_COHI_VAHI2;
GO
-- Cargos de medicina general y crónicos de los últimos 7 días, con o sin historia
SELECT l.NU_NUME_LABO AS labo, m.NU_NUME_MOVI AS movi, MAX(h.NU_NUME_HICL) AS hicl
  INTO #c
  FROM dbo.MOVI_CARGOS m
  JOIN dbo.LABORATORIO l ON l.NU_NUME_MOVI_LABO = m.NU_NUME_MOVI
  LEFT JOIN dbo.HISTORIACLINICA h ON h.NU_NUME_LABO_HICL = l.NU_NUME_LABO AND h.TX_TIPO_HICL = 'CON'
 WHERE m.FE_FECH_MOVI >= DATEADD(day, -7, GETDATE()) AND l.CD_CODI_SER_LABO IN ('S39141', 'S39141-1')
 GROUP BY l.NU_NUME_LABO, m.NU_NUME_MOVI;
GO
-- D-5 · mismo dato en cargos sin historia todavía y con historia
SELECT 'D-5' AS bloque, CAST(x.columna AS varchar(26)) AS columna, CASE WHEN #c.hicl IS NULL THEN 'sin historia' ELSE 'con historia' END AS momento,
       LEFT(x.valor, 30) AS valor, COUNT(*) AS veces
  FROM #c
  JOIN dbo.LABORATORIO l ON l.NU_NUME_LABO = #c.labo
  JOIN dbo.MOVI_CARGOS m ON m.NU_NUME_MOVI = #c.movi
  LEFT JOIN dbo.CITAS_MEDICAS ci ON ci.NU_NUME_MOVI_CIT = #c.movi
  CROSS APPLY (VALUES
      ('ID_CODI_TIDI_LABO', ISNULL('[' + CAST(l.ID_CODI_TIDI_LABO AS varchar(60)) + ']', 'NULL')),
      ('ID_CODI_CAEX_LABO', ISNULL('[' + CAST(l.ID_CODI_CAEX_LABO AS varchar(60)) + ']', 'NULL')),
      ('TX_CODI_RFF_LABO', ISNULL('[' + CAST(l.TX_CODI_RFF_LABO AS varchar(60)) + ']', 'NULL')),
      ('NU_ESHI_LABO', ISNULL('[' + CAST(l.NU_ESHI_LABO AS varchar(60)) + ']', 'NULL')),
      ('NU_ESTA_LABO', ISNULL('[' + CAST(l.NU_ESTA_LABO AS varchar(60)) + ']', 'NULL')),
      ('ID_ESTA_ASIS_LABO', ISNULL('[' + CAST(l.ID_ESTA_ASIS_LABO AS varchar(60)) + ']', 'NULL')),
      ('DE_PRES_LABO', ISNULL('[' + CAST(l.DE_PRES_LABO AS varchar(60)) + ']', 'NULL')),
      ('NU_DIIN_LABO', ISNULL('[' + CAST(l.NU_DIIN_LABO AS varchar(60)) + ']', 'NULL')),
      ('ID_CODI_EMBA_LABO', ISNULL('[' + CAST(l.ID_CODI_EMBA_LABO AS varchar(60)) + ']', 'NULL')),
      ('TX_NOPOS_LABO', ISNULL('[' + CAST(l.TX_NOPOS_LABO AS varchar(60)) + ']', 'NULL')),
      ('NU_ESTA_MOVI', ISNULL('[' + CAST(m.NU_ESTA_MOVI AS varchar(60)) + ']', 'NULL')),
      ('TX_MODA_TECN_MOVI', ISNULL('[' + CAST(m.TX_MODA_TECN_MOVI AS varchar(60)) + ']', 'NULL')),
      ('NU_ESTA_CIT', CASE WHEN ci.NU_NUME_MOVI_CIT IS NULL THEN 'sin cita' ELSE ISNULL('[' + CAST(ci.NU_ESTA_CIT AS varchar(60)) + ']', 'NULL') END),
      ('MEDICO CARGO = REALIZA', CASE WHEN l.CD_CODI_MEDI_LABO = m.CD_CODI_MED_MOVI THEN 'igual' ELSE 'distinto' END),
      ('DIAGNOSTICOS', CASE WHEN EXISTS (SELECT 1 FROM dbo.R_LABO_DIAG d WHERE d.NU_NUME_LABO_RLAD = l.NU_NUME_LABO) THEN 'tiene' ELSE 'no tiene' END)
  ) x(columna, valor)
 GROUP BY x.columna, CASE WHEN #c.hicl IS NULL THEN 'sin historia' ELSE 'con historia' END, LEFT(x.valor, 30)
HAVING COUNT(*) >= 3
 ORDER BY 2, 3, 5 DESC;
GO
-- D-6 · consultas con y sin cita
SELECT 'D-6' AS bloque, y.servicio, y.cita, y.convenio, CAST(MAX(k.CD_CODI_CONV) AS varchar(30)) AS codigo_convenio, y.modalidad_cargo, y.modalidad_medico,
       COUNT(*) AS consultas, MIN(y.minutos) AS min_minutos, AVG(y.minutos) AS prom_minutos, MAX(y.minutos) AS max_minutos, COUNT(DISTINCT y.usuario) AS usuarios_cargo
  FROM (SELECT l.CD_CODI_SER_LABO AS servicio,
               CASE WHEN EXISTS (SELECT 1 FROM dbo.CITAS_MEDICAS ci WHERE ci.NU_NUME_MOVI_CIT = m.NU_NUME_MOVI) THEN 'con cita' ELSE 'sin cita' END AS cita,
               m.NU_NUME_CONV_MOVI AS convenio, m.TX_MODA_TECN_MOVI AS modalidad_cargo, t.TX_MODA_SERV_HTLA AS modalidad_medico,
               DATEDIFF(minute, m.FE_FECH_MOVI, h.FE_FECH_HICL) AS minutos, cx.USUARIO AS usuario
          FROM #c
          JOIN dbo.HISTORIACLINICA h ON h.NU_NUME_HICL = #c.hicl
          JOIN dbo.LABORATORIO l ON l.NU_NUME_LABO = #c.labo
          JOIN dbo.MOVI_CARGOS m ON m.NU_NUME_MOVI = #c.movi
          LEFT JOIN dbo.HIST_TEMLABO t ON t.NU_NUME_HICL_HTLA = h.NU_NUME_HICL
          LEFT JOIN dbo.CONEXIONES cx ON cx.NU_NUME_CONE = m.NU_NUME_CONE_MOVI) y
  LEFT JOIN dbo.CONVENIOS k ON k.NU_NUME_CONV = y.convenio
 GROUP BY y.servicio, y.cita, y.convenio, y.modalidad_cargo, y.modalidad_medico
HAVING COUNT(*) >= 3
 ORDER BY consultas DESC;
GO
-- D-7 · columnas auxiliares de cada campo
SELECT 'D-7' AS bloque, 'NUME' AS clase, t.NU_VALOR_VLDT_DPNU AS vldt, NULL AS riesgo, COUNT(*) AS filas
  FROM #d JOIN dbo.DATOS_PLANTILLA_NUME t ON t.NU_AUTO_DAPL_DPNU = #d.dapl GROUP BY t.NU_VALOR_VLDT_DPNU HAVING COUNT(*) >= 3
UNION ALL
SELECT 'D-7', 'TEXT', t.NU_VALOR_VLDT_DPTE, t.NU_RIESGO_RR_DPTE, COUNT(*)
  FROM #d JOIN dbo.DATOS_PLANTILLA_TEXT t ON t.NU_AUTO_DAPL_DPTE = #d.dapl GROUP BY t.NU_VALOR_VLDT_DPTE, t.NU_RIESGO_RR_DPTE HAVING COUNT(*) >= 3
UNION ALL
SELECT 'D-7', 'MEMO', t.NU_VALOR_VLDT_DPME, NULL, COUNT(*)
  FROM #d JOIN dbo.DATOS_PLANTILLA_MEMO t ON t.NU_AUTO_DAPL_DPME = #d.dapl GROUP BY t.NU_VALOR_VLDT_DPME HAVING COUNT(*) >= 3
 ORDER BY 2, 5 DESC;
GO
SELECT 'D-8 · FIN' AS bloque, GETDATE() AS hora, (SELECT COUNT(*) FROM #p) AS plantillas, (SELECT COUNT(*) FROM #c) AS cargos_mirados;
DROP TABLE #d; DROP TABLE #p; DROP TABLE #c;
GO
SET NOEXEC OFF;
GO
