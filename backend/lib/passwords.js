const { randomBytes, scrypt: callback, timingSafeEqual, createHash } = require("node:crypto");
const scrypt = require("node:util").promisify(callback);
const options = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${(await scrypt(password, salt, 64, options)).toString("hex")}`;
}
async function verifyPassword(password, stored) {
  if (typeof stored !== "string") return false;
  if (stored.startsWith("scrypt$")) {
    const parts = stored.split("$");
    if (parts.length !== 3 || !/^[a-f0-9]{32}$/.test(parts[1]) || !/^[a-f0-9]{128}$/.test(parts[2])) return false;
    return timingSafeEqual(await scrypt(password, parts[1], 64, options), Buffer.from(parts[2], "hex"));
  }
  // Existing plaintext accounts are upgraded after successful login.
  const digest = value => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(password), digest(stored));
}
module.exports = { hashPassword, verifyPassword };
