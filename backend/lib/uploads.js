const { inflateRawSync } = require("node:zlib");
const { HttpError } = require("./errors");
const MAX_FILE = 10 * 1024 * 1024;
// Inspect the ZIP directory and selected bounded entries, rather than assuming every ZIP is DOCX.
function isDocx(buffer) {
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0 || end + 22 > buffer.length) return false;
  const count = buffer.readUInt16LE(end + 10);
  const size = buffer.readUInt32LE(end + 12);
  let offset = buffer.readUInt32LE(end + 16);
  if (!count || count > 2000 || offset + size !== end || end + 22 + buffer.readUInt16LE(end + 20) !== buffer.length) return false;
  const names = new Set();
  let expanded = 0;
  let contentTypes = "";
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || buffer.readUInt32LE(offset) !== 0x02014b50) return false;
    const flags = buffer.readUInt16LE(offset + 8);
    const method = buffer.readUInt16LE(offset + 10);
    const compressed = buffer.readUInt32LE(offset + 20);
    const unpacked = buffer.readUInt32LE(offset + 24);
    const length = buffer.readUInt16LE(offset + 28);
    const extra = buffer.readUInt16LE(offset + 30);
    const comment = buffer.readUInt16LE(offset + 32);
    const local = buffer.readUInt32LE(offset + 42);
    if (offset + 46 + length + extra + comment > end) return false;
    const name = buffer.subarray(offset + 46, offset + 46 + length).toString("utf8");
    expanded += unpacked;
    if ((flags & 1) || ![0, 8].includes(method) || expanded > 50 * 1024 * 1024 || /(^\/|\\|(^|\/)\.\.(\/|$)|vbaProject|embeddings\/|activeX\/)/i.test(name) || names.has(name)) return false;
    names.add(name);
    if (local + 30 > buffer.length || buffer.readUInt32LE(local) !== 0x04034b50) return false;
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    if (start + compressed > end) return false;
    if (name === "[Content_Types].xml") {
      if (unpacked > 65536) return false;
      const data = buffer.subarray(start, start + compressed);
      const xml = method === 8 ? inflateRawSync(data, { maxOutputLength: 65536 }) : data;
      if (xml.length !== unpacked) return false;
      contentTypes = xml.toString("utf8");
    }
    offset += 46 + length + extra + comment;
  }
  return offset === end && names.has("word/document.xml") && names.has("_rels/.rels") && /application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document\.main\+xml/.test(contentTypes) && !/macroEnabled/i.test(contentTypes);
}
function detect(buffer) {
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-" && buffer.subarray(-2048).includes(Buffer.from("%%EOF"))) return { ext: "pdf", mime: "application/pdf" };
  if (buffer.subarray(0, 8).toString("hex") === "d0cf11e0a1b11ae1" && buffer.includes(Buffer.from("WordDocument", "utf16le"))) return { ext: "doc", mime: "application/msword" };
  try {
    if (isDocx(buffer)) return { ext: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
  } catch { /* malformed ZIP is rejected */ }
  throw new HttpError(400, "El archivo debe ser un documento PDF, DOC o DOCX válido.", "archivoBase64");
}
function decode(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new HttpError(400, "El archivo debe enviarse como base64.", "archivoBase64");
  if (value.length > Math.ceil(MAX_FILE / 3) * 4) throw new HttpError(413, "El archivo supera el máximo de 10 MB.", "archivoBase64");
  if (value.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) throw new HttpError(400, "La codificación del archivo no es válida.", "archivoBase64");
  const buffer = Buffer.from(value, "base64");
  if (!buffer.length || buffer.toString("base64") !== value) throw new HttpError(400, "El archivo está vacío o mal codificado.", "archivoBase64");
  if (buffer.length > MAX_FILE) throw new HttpError(413, "El archivo supera el máximo de 10 MB.");
  detect(buffer);
  return buffer;
}
module.exports = { decode, detect, MAX_FILE };
