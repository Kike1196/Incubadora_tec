const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { Script } = require("node:vm");
const root = path.resolve(__dirname, "../..");
function files(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (["node_modules", ".git"].includes(entry.name) || entry.name.startsWith(".test-mysql-")) return [];
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? files(file) : [file];
  });
}
let checked = 0;
for (const file of [...files(path.join(root, "backend")), ...files(path.join(root, "frontend"))]) {
  if (/\.(js|cjs)$/.test(file)) {
    const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    if (result.status !== 0) throw new Error(result.stderr);
    checked++;
  }
  if (file.endsWith(".html")) {
    const html = fs.readFileSync(file, "utf8");
    for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (/\bsrc=|application\/ld\+json/.test(match[1]) || !match[2].trim()) continue;
      new Script(match[2], { filename: path.relative(root, file) });
      checked++;
    }
  }
}
console.log(`Sintaxis válida: ${checked} archivos/bloques JavaScript.`);
