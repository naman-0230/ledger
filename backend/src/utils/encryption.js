import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const ENC_PREFIX = "enc:v1:"; // marks encrypted values unambiguously

function getKey() {
  const key = process.env.ENCRYPTION_KEY;
  if (!key) {
    throw new Error("ENCRYPTION_KEY not set in environment");
  }
  if (key.length !== 64) {
    throw new Error("ENCRYPTION_KEY must be 64 hex characters (32 bytes)");
  }
  return Buffer.from(key, "hex");
}

/**
 * Encrypt a string. Returns "enc:v1:<base64>" so we can detect it later.
 */
export function encrypt(plaintext) {
  if (plaintext === null || plaintext === undefined) return null;
  if (typeof plaintext !== "string") plaintext = String(plaintext);

  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf-8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  const combined = Buffer.concat([iv, authTag, encrypted]);
  return ENC_PREFIX + combined.toString("base64");
}

/**
 * Decrypt a value produced by encrypt(). Returns plaintext.
 */
export function decrypt(ciphertext) {
  if (ciphertext === null || ciphertext === undefined) return null;
  if (!isEncrypted(ciphertext)) {
    // Not encrypted, return as-is (backward compat during migration)
    return ciphertext;
  }

  const key = getKey();
  const base64Part = ciphertext.slice(ENC_PREFIX.length);
  const combined = Buffer.from(base64Part, "base64");

  const iv = combined.subarray(0, IV_LENGTH);
  const authTag = combined.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const encrypted = combined.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return decrypted.toString("utf-8");
}

/**
 * Definitive check based on unambiguous prefix
 */
export function isEncrypted(str) {
  return typeof str === "string" && str.startsWith(ENC_PREFIX);
}