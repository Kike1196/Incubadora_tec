const fs = require("node:fs/promises");
const path = require("node:path");
const net = require("node:net");
const { spawn } = require("node:child_process");
const mysql = require("mysql2/promise");
const { randomBytes } = require("node:crypto");
const backend = path.resolve(__dirname, "..");
const executable = process.env.TEST_MYSQLD || "C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqld.exe";
let server;
let directory;
let connection;
let dbOptions;
function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { windowsHide: true, ...options });
    child.once("error", reject);
    child.once("exit", code => code === 0 ? resolve() : reject(new Error(`El proceso de pruebas terminó con código ${code}.`)));
  });
}
(async () => {
  directory = await fs.mkdtemp(path.join(backend, ".test-mysql-"));
  const data = path.join(directory, "data");
  await fs.mkdir(data);
  await run(executable, ["--no-defaults", "--initialize-insecure", `--datadir=${data}`, `--log-error=${path.join(directory, "initialize.log")}`], { stdio: "ignore" });
  const port = await new Promise(resolve => { const probe = net.createServer(); probe.listen(0, "127.0.0.1", () => { const value = probe.address().port; probe.close(() => resolve(value)); }); });
  server = spawn(executable, ["--no-defaults", `--datadir=${data}`, "--bind-address=127.0.0.1", `--port=${port}`, "--mysqlx=OFF", `--log-error=${path.join(directory, "server.log")}`], { windowsHide: true, stdio: "ignore" });
  server.once("error", error => { console.error(error.message); });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error("El MySQL aislado no pudo iniciar.");
    try { connection = await mysql.createConnection({ host: "127.0.0.1", port, user: "root", multipleStatements: true }); break; }
    catch { await new Promise(resolve => setTimeout(resolve, 200)); }
  }
  if (!connection) throw new Error("No se pudo conectar al MySQL aislado.");
  const [[row]] = await connection.query("SELECT @@datadir AS directory");
  if (path.resolve(row.directory).toLowerCase() !== path.resolve(data).toLowerCase()) throw new Error("El servidor no corresponde al directorio de pruebas; no se ejecutará SQL.");
  const password = randomBytes(24).toString("hex");
  dbOptions = { host: "127.0.0.1", port, user: "root", password };
  await connection.query("ALTER USER 'root'@'localhost' IDENTIFIED BY ?", [password]);
  await connection.query(await fs.readFile(path.join(backend, "database/schema.sql"), "utf8"));
  await connection.query(await fs.readFile(path.join(backend, "database/migrations/002_form_integrity.sql"), "utf8"));
  await connection.end(); connection = null;
  await run(process.execPath, ["--test", "tests/integration.test.js"], { cwd: backend, stdio: "inherit", env: { ...process.env, TEST_DB_ISOLATED: "1", TEST_DB_DIRECTORY: data, DB_HOST: "127.0.0.1", DB_PORT: String(port), DB_USER: "root", DB_PASSWORD: password, DB_NAME: "incubadora", NODE_ENV: "test" } });
})().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(async () => {
  if (connection) await connection.end();
  if (server && server.exitCode === null) {
    const done = new Promise(resolve => server.once("exit", resolve));
    try {
      const shutdown = await mysql.createConnection(dbOptions);
      await shutdown.query("SHUTDOWN").catch(() => {});
      await shutdown.end().catch(() => {});
    } catch { server.kill(); }
    const timeout = setTimeout(() => { if (server.exitCode === null) server.kill(); }, 10000);
    await done; clearTimeout(timeout);
  }
  // Delete only the freshly generated test directory inside this workspace.
  if (directory && path.resolve(directory).startsWith(path.join(backend, ".test-mysql-"))) await fs.rm(directory, { recursive: true, force: true, maxRetries: 15, retryDelay: 500 });
}).catch(error => { console.error("No se pudo limpiar el entorno de pruebas:", error.code || error.message); process.exitCode = 1; });
