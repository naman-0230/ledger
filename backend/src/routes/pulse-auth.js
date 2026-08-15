import express from "express";
import {
  getAuthUrl,
  exchangeCodeForTokens,
  getEmailFromTokens,
} from "../services/gmail.js";
import { pool } from "../db/connection.js";

const router = express.Router();

// ─── GET /pulse/auth/connect ──────────────────────────
// Returns the URL to redirect user to for Google authorization
router.get("/connect", (req, res) => {
  try {
    const url = getAuthUrl();
    res.json({ url });
  } catch (err) {
    console.error("Auth URL error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /pulse/auth/callback ──────────────────────────
// Google redirects here after user authorizes
// This is a PUBLIC endpoint (Google calls it directly)
router.get("/callback", async (req, res) => {
  try {
    const { code, error } = req.query;

    if (error) {
      return res.send(`
        <html><body style="font-family:sans-serif;padding:40px">
          <h2>❌ Authorization denied</h2>
          <p>${error}</p>
        </body></html>
      `);
    }

    if (!code) {
      return res.status(400).send("Missing authorization code");
    }

    // Exchange code for tokens
    const tokens = await exchangeCodeForTokens(code);

    if (!tokens.refresh_token) {
      return res.send(`
        <html><body style="font-family:sans-serif;padding:40px">
          <h2>⚠️ No refresh token received</h2>
          <p>Please go to <a href="https://myaccount.google.com/permissions">Google Account Permissions</a>, 
          remove Pulse access, then try connecting again.</p>
        </body></html>
      `);
    }

    // Get email address
    const email = await getEmailFromTokens(tokens);
    const expiresAt = new Date(tokens.expiry_date || Date.now() + 3600 * 1000);

    // Upsert account
    const existing = await pool.query(
      `SELECT id FROM pulse_accounts WHERE email_address = $1`,
      [email]
    );

    const { encrypt } = await import("../utils/encryption.js");
    const encryptedAccess = encrypt(tokens.access_token);
    const encryptedRefresh = encrypt(tokens.refresh_token);

    if (existing.rows.length > 0) {
      await pool.query(
        `UPDATE pulse_accounts
         SET access_token = $1,
             refresh_token = $2,
             token_expires_at = $3,
             is_active = TRUE
         WHERE email_address = $4`,
        [encryptedAccess, encryptedRefresh, expiresAt, email]
      );
    } else {
      await pool.query(
        `INSERT INTO pulse_accounts (
          email_address, provider, access_token, refresh_token, token_expires_at
        ) VALUES ($1, 'gmail', $2, $3, $4)`,
        [email, encryptedAccess, encryptedRefresh, expiresAt]
      );
    }

        // Start watch for real-time notifications (fire-and-forget)
    try {
      const { startWatch } = await import("../services/gmailWatch.js");
      const acc = await pool.query(
        `SELECT id FROM pulse_accounts WHERE email_address = $1`,
        [email]
      );
      if (acc.rows.length > 0) {
        startWatch(acc.rows[0].id).catch((err) => {
          console.error(`Watch start failed for ${email}:`, err.message);
        });
      }
    } catch (err) {
      console.error("Watch startup failed:", err.message);
    }

    res.send(`
      <html><body style="font-family:sans-serif;padding:40px;text-align:center">
        <h2>✅ Connected!</h2>
        <p><strong>${email}</strong> is now linked to Pulse.</p>
        <p style="color:#666;margin-top:20px">You can close this window.</p>
      </body></html>
    `);
  } catch (err) {
    console.error("OAuth callback error:", err);
    res.status(500).send(`
      <html><body style="font-family:sans-serif;padding:40px">
        <h2>❌ Connection failed</h2>
        <p>${err.message}</p>
      </body></html>
    `);
  }
});

// ─── GET /pulse/auth/accounts ──────────────────────────
// List connected accounts
router.get("/accounts", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email_address, provider, is_active, last_synced_at, created_at,
              watch_active, watch_expiration
       FROM pulse_accounts
       ORDER BY created_at DESC`
    );
    res.json({ accounts: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── DELETE /pulse/auth/accounts/:id ──────────────────────────
router.delete("/accounts/:id", async (req, res) => {
  try {
    await pool.query(`DELETE FROM pulse_accounts WHERE id = $1`, [
      req.params.id,
    ]);
    res.json({ message: "Account disconnected" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;