-- MySQL >= 8.0.16. Run the preflight SELECTs first in staging; resolve invalid data explicitly.
-- Never remove duplicate rows automatically. DDL in MySQL is not transactional.
-- Existing deployments may have additional/different constraints: inspect SHOW CREATE TABLE first.
SELECT LOWER(TRIM(correo)) AS correo_normalizado, COUNT(*) AS total
  FROM persona GROUP BY correo_normalizado HAVING total > 1;
SELECT LOWER(TRIM(nombre_evento)) AS nombre_normalizado, COUNT(*) AS total
  FROM eventos GROUP BY nombre_normalizado HAVING total > 1;
ALTER TABLE persona
  ADD COLUMN correo_normalizado VARCHAR(150)
    GENERATED ALWAYS AS (LOWER(TRIM(correo))) STORED,
  ADD UNIQUE KEY uq_persona_correo_normalizado (correo_normalizado),
  ADD CONSTRAINT chk_persona_nombre CHECK (CHAR_LENGTH(TRIM(nombre)) > 0 AND CHAR_LENGTH(TRIM(apellido)) > 0),
  ADD CONSTRAINT chk_persona_ingresos CHECK (ingresos IS NULL OR ingresos >= 0),
  ADD CONSTRAINT chk_persona_dependientes CHECK (dependientes_eco IS NULL OR dependientes_eco >= 0);
ALTER TABLE eventos
  ADD COLUMN nombre_normalizado VARCHAR(150)
    GENERATED ALWAYS AS (LOWER(TRIM(nombre_evento))) STORED,
  ADD UNIQUE KEY uq_eventos_nombre_normalizado (nombre_normalizado),
  ADD CONSTRAINT chk_eventos_nombre CHECK (CHAR_LENGTH(TRIM(nombre_evento)) > 0);
ALTER TABLE proyecto ADD CONSTRAINT chk_proyecto_nombre CHECK (CHAR_LENGTH(TRIM(nombre_proyecto)) > 0);
ALTER TABLE tarea
  ADD CONSTRAINT chk_tarea_nombre CHECK (CHAR_LENGTH(TRIM(nombre_tarea)) > 0),
  ADD CONSTRAINT chk_tarea_estatus CHECK (estatus IN ('Pendiente', 'En curso', 'Completado'));
-- Existing schema already declares UNIQUE catalogs/email, PK association pairs,
-- foreign keys, progress 0..100 and positive tutoring/availability ranges.
-- Rollback (after application shutdown and backup): DROP CHECK / DROP INDEX / DROP COLUMN
-- only for the names added above. Existing records and indexes must be preserved.
