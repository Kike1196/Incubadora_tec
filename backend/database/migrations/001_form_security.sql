-- Apply to isolated/staging MySQL 8 first. Production execution is not automated.
-- Additive migration preserving existing rows. Password hashes need 168 characters.
ALTER TABLE usuarios MODIFY contrasena VARCHAR(255) NOT NULL;
CREATE TABLE IF NOT EXISTS sesiones (
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  id_usuario INT NOT NULL,
  expira DATETIME NOT NULL,
  INDEX idx_sesiones_expira (expira),
  CONSTRAINT fk_sesiones_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB;
-- Rollback: drop sesiones only with application offline (revokes all sessions).
-- Keep password width; hashes cannot be reverted to plaintext.
