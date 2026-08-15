import express from "express";
import { pool } from "../db/connection.js";
import { encrypt, isEncrypted } from "../utils/encryption.js";

const router = express.Router();

/**
 * POST /pulse/security/migrate-tokens
 * One-time migration: encrypt all existing plaintext OAuth tokens
 */
router.post("/migrate-tokens", async (req, res) => {
  try {
    const accounts = await pool.query(
      `SELECT id, email_address, access_token, refresh_token FROM pulse_accounts`
    );

    let encrypted = 0;
    let skipped = 0;
    let errors = 0;

    for (const acc of accounts.rows) {
      try {
        // Skip if already encrypted
        if (isEncrypted(acc.access_token) && isEncrypted(acc.refresh_token)) {
          skipped++;
          continue;
        }

        const encAccess = isEncrypted(acc.access_token)
          ? acc.access_token
          : encrypt(acc.access_token);
        const encRefresh = isEncrypted(acc.refresh_token)
          ? acc.refresh_token
          : encrypt(acc.refresh_token);

        await pool.query(
          `UPDATE pulse_accounts
           SET access_token = $1, refresh_token = $2
           WHERE id = $3`,
          [encAccess, encRefresh, acc.id]
        );
        encrypted++;
      } catch (err) {
        errors++;
        console.error(`Migration failed for ${acc.email_address}:`, err.message);
      }
    }

    res.json({
      total: accounts.rows.length,
      encrypted,
      skipped,
      errors,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /pulse/security/token-status — see which are encrypted
 */
router.get("/token-status", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email_address, access_token, refresh_token FROM pulse_accounts`
    );

    const status = result.rows.map((acc) => ({
      id: acc.id,
      email: acc.email_address,
      access_encrypted: isEncrypted(acc.access_token),
      refresh_encrypted: isEncrypted(acc.refresh_token),
    }));

    res.json({ accounts: status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;