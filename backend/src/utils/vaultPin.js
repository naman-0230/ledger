import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { pool } from "../db/connection.js";

const SECRET = process.env.JWT_SECRET; // Reuse JWT secret for simplicity
const UNLOCK_MINUTES = Number(process.env.VAULT_UNLOCK_MINUTES || 10);
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export async function hashPin(pin) {
  return argon2.hash(pin, { type: argon2.argon2id });
}

export async function verifyPinHash(hash, pin) {
  try {
    return await argon2.verify(hash, pin);
  } catch {
    return false;
  }
}

export function makeUnlockToken(userId) {
  return jwt.sign({ sub: userId, scope: "vault" }, SECRET, { expiresIn: `${UNLOCK_MINUTES}m` });
}

export function verifyUnlockToken(token) {
  try {
    const payload = jwt.verify(token, SECRET);
    if (payload.scope !== "vault") return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getPinRow(userId) {
  const { rows } = await pool.query(
    `SELECT vault_pin_hash, vault_pin_attempts, vault_pin_locked_until FROM auth_user WHERE id = $1`,
    [userId]
  );
  return rows[0] || null;
}

export async function bumpAttempt(userId) {
  const { rows } = await pool.query(
    `UPDATE auth_user
       SET vault_pin_attempts = vault_pin_attempts + 1,
           vault_pin_locked_until = CASE
             WHEN vault_pin_attempts + 1 >= $2 THEN NOW() + ($3 || ' minutes')::interval
             ELSE vault_pin_locked_until
           END
     WHERE id = $1 RETURNING vault_pin_attempts, vault_pin_locked_until`,
    [userId, MAX_ATTEMPTS, String(LOCK_MINUTES)]
  );
  return rows[0];
}

export async function resetAttempts(userId) {
  await pool.query(
    `UPDATE auth_user SET vault_pin_attempts = 0, vault_pin_locked_until = NULL, vault_pin_last_used_at = NOW() WHERE id = $1`,
    [userId]
  );
}

export function isLocked(row) {
  if (!row?.vault_pin_locked_until) return false;
  return new Date(row.vault_pin_locked_until) > new Date();
}

export const UNLOCK_MINUTES_EXPORT = UNLOCK_MINUTES;