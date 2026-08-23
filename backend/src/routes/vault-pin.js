import express from "express";
import bcrypt from "bcrypt";
import speakeasy from "speakeasy";
import { requireAuth } from "../middleware/auth.js";
import {
  hashPin, verifyPinHash, makeUnlockToken,
  getPinRow, bumpAttempt, resetAttempts, isLocked,
  UNLOCK_MINUTES_EXPORT,
} from "../utils/vaultPin.js";
import { pool } from "../db/connection.js";
import { decrypt } from "../utils/encryption.js"; // ADDED

const router = express.Router();
router.use(requireAuth);
const PIN_REGEX = /^\d{4,8}$/;

router.get("/status", async (req, res) => {
  const row = await getPinRow(req.userId);
  res.json({
    hasPin: !!row?.vault_pin_hash,
    locked: isLocked(row),
    lockedUntil: row?.vault_pin_locked_until ?? null,
    unlockMinutes: UNLOCK_MINUTES_EXPORT,
  });
});

router.post("/set", async (req, res) => {
  const { pin, currentPin } = req.body || {};
  if (!PIN_REGEX.test(pin || "")) return res.status(400).json({ error: "PIN must be 4–8 digits" });

  const row = await getPinRow(req.userId);
  if (row?.vault_pin_hash) {
    if (!currentPin || !(await verifyPinHash(row.vault_pin_hash, currentPin))) {
      await bumpAttempt(req.userId);
      return res.status(401).json({ error: "Current PIN wrong" });
    }
  }

  const hash = await hashPin(pin);
  await pool.query(
    `UPDATE auth_user SET vault_pin_hash = $1, vault_pin_created_at = NOW(), vault_pin_attempts = 0, vault_pin_locked_until = NULL WHERE id = $2`,
    [hash, req.userId]
  );
  res.json({ ok: true });
});

router.post("/unlock", async (req, res) => {
  const { pin } = req.body || {};
  if (!PIN_REGEX.test(pin || "")) return res.status(400).json({ error: "Invalid PIN format" });

  const row = await getPinRow(req.userId);
  if (!row?.vault_pin_hash) return res.status(400).json({ error: "No PIN set" });
  if (isLocked(row)) return res.status(423).json({ error: "locked", until: row.vault_pin_locked_until });

  const ok = await verifyPinHash(row.vault_pin_hash, pin);
  if (!ok) {
    const updated = await bumpAttempt(req.userId);
    return res.status(401).json({ error: "Wrong PIN", attempts: updated.vault_pin_attempts, locked: !!updated.vault_pin_locked_until });
  }

  await resetAttempts(req.userId);
  const token = makeUnlockToken(req.userId);
  res.json({ token, expiresInMinutes: UNLOCK_MINUTES_EXPORT });
});

// ─── RESET (decrypts TOTP secret for verification) ───
router.post("/reset", async (req, res) => {
  const { password, totpCode } = req.body || {};
  const { rows } = await pool.query(
    `SELECT password_hash, totp_secret FROM auth_user WHERE id = $1`,
    [req.userId]
  );
  const user = rows[0];

  const passwordOk = await bcrypt.compare(password, user.password_hash);
  const decryptedSecret = decrypt(user.totp_secret); // Safe: falls back to plaintext if not encrypted
  const totpOk = speakeasy.totp.verify({
    secret: decryptedSecret,
    encoding: "base32",
    token: totpCode,
    window: 1,
  });

  if (!passwordOk || !totpOk) return res.status(401).json({ error: "Verification failed" });

  await pool.query(
    `UPDATE auth_user SET vault_pin_hash = NULL, vault_pin_created_at = NULL, vault_pin_attempts = 0, vault_pin_locked_until = NULL WHERE id = $1`,
    [req.userId]
  );
  res.json({ ok: true });
});

export default router;