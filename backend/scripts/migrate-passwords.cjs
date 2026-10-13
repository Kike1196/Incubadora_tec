// Run only against a deliberately configured staging/local database first.
// Default mode reports a count, never credentials or hashes. --apply explicitly enables updates.
const { query, pool } = require("../config/database");
const { hashPassword } = require("../lib/passwords");
async function migrate(execute = query) {
  let last = 0;
  let count = 0;
  while (true) {
    const rows = await execute("SELECT id_usuario, contrasena FROM usuarios WHERE id_usuario > ? ORDER BY id_usuario LIMIT 100", [last]);
    if (!rows.length) break;
    for (const row of rows) {
      last = row.id_usuario;
      if (/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(row.contrasena)) continue;
      const result = await execute("UPDATE usuarios SET contrasena=? WHERE id_usuario=? AND contrasena=?", [await hashPassword(row.contrasena), row.id_usuario, row.contrasena]);
      count += result.affectedRows;
    }
  }
  return count;
}
if (require.main === module) {
  (async () => {
    if (process.argv.includes("--apply")) console.log(`Cuentas migradas: ${await migrate()}`);
    else {
      const rows = await query("SELECT COUNT(*) AS total FROM usuarios WHERE contrasena NOT REGEXP ?", ["^scrypt\\$[a-f0-9]{32}\\$[a-f0-9]{128}$"]);
      console.log(`Cuentas pendientes de migrar: ${rows[0].total}. Sin modificaciones (usa --apply para ejecutar).`);
    }
  })().catch(error => { console.error("No se pudo migrar", { code: error.code || error.name }); process.exitCode = 1; }).finally(() => pool.end());
}
module.exports = { migrate };
