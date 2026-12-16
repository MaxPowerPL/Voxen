const crypto = require("crypto");

function parseHash(storedHash) {
  const parts = String(storedHash || "").split("$");
  if (parts.length !== 5 || parts[1] !== "scrypt") return null;
  const params = {};
  for (const part of parts[2].split(",")) {
    const [key, value] = part.split("=");
    params[key] = Number(value);
  }
  return {
    n: params.N || 16384,
    r: params.r || 8,
    p: params.p || 1,
    salt: Buffer.from(parts[3], "base64"),
    hash: Buffer.from(parts[4], "base64")
  };
}

function hashPassword(password) {
  const salt = crypto.randomBytes(32);
  const hash = crypto.scryptSync(password, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024
  });
  return `$scrypt$N=16384,r=8,p=1$${salt.toString("base64")}$${hash.toString("base64")}`;
}

function verifyPassword(password, storedHash) {
  const parsed = parseHash(storedHash);
  if (!parsed) return false;
  const computed = crypto.scryptSync(password, parsed.salt, parsed.hash.length, {
    N: parsed.n,
    r: parsed.r,
    p: parsed.p,
    maxmem: 32 * 1024 * 1024
  });
  return crypto.timingSafeEqual(computed, parsed.hash);
}

module.exports = { hashPassword, verifyPassword, parseHash };
