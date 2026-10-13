const { test } = require("node:test");
const assert = require("node:assert/strict");
const v = require("../lib/validation");
const { hashPassword, verifyPassword } = require("../lib/passwords");
const { decode, detect } = require("../lib/uploads");
const fs = require("node:fs");
const path = require("node:path");

test("strict integers reject coercions, infinities and out of range values", () => {
  for (const value of [true, false, "false", "1e2", "01", "-1", " ", "", null, undefined, [], {}, NaN, Infinity, -1, 1.2, 999999999999]) assert.throws(() => v.integer(value, "id"), { status: 400 });
  assert.equal(v.integer("20", "id"), 20);
  assert.equal(v.integer(0, "dependientes", 0), 0);
});
test("text, Unicode, email and person limits", () => {
  assert.equal(v.text("  Juan Pérez  ", "nombre", 100), "Juan Pérez");
  for (const value of [" ", {}, [], 10]) assert.throws(() => v.text(value, "nombre", 100));
  assert.equal(v.email("  JUAN@Example.COM "), "juan@example.com");
  assert.throws(() => v.email("bad@@example.com"));
  assert.throws(() => v.text("😀".repeat(101), "nombre", 100));
  const person = v.person({ nombre: "Zoë", apellido: "O’Neill-García", correo: "zoe@example.com", ingresos: "0.10", dependientes_eco: "0", cp: "01234" });
  assert.equal(person.cp, "01234");
  assert.equal(person.ingresos, 0.1);
  assert.equal(person.dependientes_eco, 0);
  assert.throws(() => v.person({ nombre: "Juan7", apellido: "Pérez", correo: "a@b.com" }));
});
test("valid dates, clock ranges, decimal precision and allowlists", () => {
  assert.equal(v.date("2024-02-29", "fecha"), "2024-02-29");
  for (const date of ["2025-02-29", "2026-04-31", "2026-13-01", "2026-01-00", "bad", "0000-01-01"]) assert.throws(() => v.date(date, "fecha"));
  assert.equal(v.time("08:05", "hora"), "08:05:00");
  for (const time of ["8:05", "25:00", "12:60", false]) assert.throws(() => v.time(time, "hora"));
  for (const money of ["1.001", "1e9", "-1", Infinity, true, 100000000]) assert.throws(() => v.money(money, "ingresos"));
  assert.throws(() => v.choice("SUPER_ADMIN", "estatus", v.projectStates));
  assert.throws(() => v.shape({ nombre: "Juan", rol: "ADMIN" }, ["nombre"]));
  assert.throws(() => v.shape([], []));
});
test("salted password hashes preserve spaces and verify legacy accounts", async () => {
  const value = "  passphrase  ";
  const first = await hashPassword(value);
  const second = await hashPassword(value);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword(value, first), true);
  assert.equal(await verifyPassword(value.trim(), first), false);
  assert.equal(await verifyPassword(value, value), true);
  assert.equal(await verifyPassword("wrong", value), false);
  assert.equal(await verifyPassword(value, "scrypt$bad$bad"), false);
  assert.equal(v.password(value), value);
});
test("upload content verification rejects malformed base64, spoofed archives and oversize files", () => {
  for (const value of ["!!!!", " ", "abcd===", Buffer.from("<script>bad</script>").toString("base64"), Buffer.from("PK\u0003\u0004not a docx").toString("base64")]) assert.throws(() => decode(value));
  assert.equal(decode(""), null);
  assert.throws(() => decode("A".repeat(14 * 1024 * 1024)), { status: 413 });
  const pdf = Buffer.from("%PDF-1.7\n1 0 obj <<>> endobj\n%%EOF");
  assert.equal(detect(decode(pdf.toString("base64"))).ext, "pdf");
  const maximum = Buffer.alloc(10 * 1024 * 1024, 32);
  maximum.write("%PDF-1.7\n");
  maximum.write("%%EOF", maximum.length - 5);
  assert.equal(decode(maximum.toString("base64")).length, maximum.length);
  const template = fs.readFileSync(path.join(__dirname, "../../frontend/documentos/Formato_20de_20_Registro.docx"));
  // The existing .docx-named template actually contains an OLE Word (.doc) document.
  assert.equal(detect(template).ext, "doc");
});
