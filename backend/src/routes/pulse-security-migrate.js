import express from "express";
import { pool } from "../db/connection.js";
import { encrypt, decrypt, isEncrypted } from "../utils/encryption.js";

const router = express.Router();

/**
 * POST /pulse/security/migrate-tokens
 * Encrypt any tokens that aren't already encrypted (using new prefix format).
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
        const needsAccessEncrypt = !isEncrypted(acc.access_token);
        const needsRefreshEncrypt = !isEncrypted(acc.refresh_token);

        if (!needsAccessEncrypt && !needsRefreshEncrypt) {
          skipped++;
          continue;
        }

        const encAccess = needsAccessEncrypt
          ? encrypt(acc.access_token)
          : acc.access_token;
        const encRefresh = needsRefreshEncrypt
          ? encrypt(acc.refresh_token)
          : acc.refresh_token;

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

    res.json({ total: accounts.rows.length, encrypted, skipped, errors });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /pulse/security/reset-corrupt-tokens
 * EMERGENCY: nukes access tokens that can't be decrypted.
 * Forces re-auth for those accounts.
 */
router.post("/reset-corrupt-tokens", async (req, res) => {
  try {
    const accounts = await pool.query(
      `SELECT id, email_address, access_token, refresh_token FROM pulse_accounts`
    );

    const results = [];
    for (const acc of accounts.rows) {
      let accessOk = true;
      let refreshOk = true;

      // Test access token
      try {
        if (isEncrypted(acc.access_token)) {
          decrypt(acc.access_token);
        }
      } catch {
        accessOk = false;
      }

      // Test refresh token
      try {
        if (isEncrypted(acc.refresh_token)) {
          decrypt(acc.refresh_token);
        }
      } catch {
        refreshOk = false;
      }

      if (!accessOk || !refreshOk) {
        // Mark account inactive so user knows to reconnect
        await pool.query(
          `UPDATE pulse_accounts
           SET is_active = FALSE,
               watch_active = FALSE
           WHERE id = $1`,
          [acc.id]
        );
        results.push({
          email: acc.email_address,
          status: "needs_reconnect",
          accessOk,
          refreshOk,
        });
      } else {
        results.push({ email: acc.email_address, status: "ok" });
      }
    }

    res.json({ accounts: results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /pulse/security/token-status
 */
router.get("/token-status", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email_address, is_active, access_token, refresh_token FROM pulse_accounts`
    );

    const status = [];
    for (const acc of result.rows) {
      const accessEnc = isEncrypted(acc.access_token);
      const refreshEnc = isEncrypted(acc.refresh_token);

      let accessDecryptable = null;
      let refreshDecryptable = null;

      if (accessEnc) {
        try {
          decrypt(acc.access_token);
          accessDecryptable = true;
        } catch {
          accessDecryptable = false;
        }
      }
      if (refreshEnc) {
        try {
          decrypt(acc.refresh_token);
          refreshDecryptable = true;
        } catch {
          refreshDecryptable = false;
        }
      }

      status.push({
        id: acc.id,
        email: acc.email_address,
        is_active: acc.is_active,
        access_encrypted: accessEnc,
        access_decryptable: accessDecryptable,
        refresh_encrypted: refreshEnc,
        refresh_decryptable: refreshDecryptable,
      });
    }

    res.json({ accounts: status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;