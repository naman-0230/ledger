import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import speakeasy from "speakeasy";
import QRCode from "qrcode";
import rateLimit from "express-rate-limit";
import { pool } from "../db/connection.js";

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET;
const SESSION_DAYS = parseInt(process.env.SESSION_DAYS || "30", 10);
const APP_NAME = process.env.AUTH_APP_NAME || "DaybookPulse";

// Rate limiter: 5 attempts per 15 min per IP
const loginLimiter = rateLimit({
  windowMs: 20 * 60 * 1000,
  max: 5,
  message: { error: "Too many login attempts. Try again in 15 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
});

// ─── GET /auth/status ──────────────────────────
// Check if setup is complete
router.get("/status", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, totp_verified FROM auth_user LIMIT 1`
    );
    if (result.rows.length === 0) {
      return res.json({ setup: false });
    }
    return res.json({
      setup: true,
      totpVerified: result.rows[0].totp_verified,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ─── POST /auth/setup ──────────────────────────
// One-time setup: create master password and TOTP
router.post("/setup", async (req, res) => {
  try {
    const { password, setupToken } = req.body;

    if (!password || password.length < 8) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters" });
    }

    // If auth is already set up, block completely
    const existing = await pool.query(`SELECT id FROM auth_user LIMIT 1`);
    if (existing.rows.length > 0) {
      const { logSecurityEvent } = await import("../services/securityLog.js");
      await logSecurityEvent({
        eventType: "setup_attempt_when_exists",
        severity: "critical",
        req,
        details: {},
      });
      return res.status(400).json({ error: "Already set up. Use login." });
    }

    // Even for first-time setup, require SETUP_TOKEN env var if defined
    const expectedSetupToken = process.env.SETUP_TOKEN;
    if (expectedSetupToken && setupToken !== expectedSetupToken) {
      const { logSecurityEvent } = await import("../services/securityLog.js");
      await logSecurityEvent({
        eventType: "setup_wrong_token",
        severity: "critical",
        req,
        details: {},
      });
      return res.status(403).json({ error: "Setup token required" });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Generate TOTP secret
    const secret = speakeasy.generateSecret({
      name: `${APP_NAME} (You)`,
      length: 32,
    });

    // Save user
    await pool.query(
      `INSERT INTO auth_user (password_hash, totp_secret, totp_verified)
       VALUES ($1, $2, FALSE)`,
      [passwordHash, secret.base32]
    );

    // Generate QR code as data URL
    const qrDataUrl = await QRCode.toDataURL(secret.otpauth_url);

    res.json({
      message: "Setup created. Scan QR in Google Authenticator, then verify.",
      qr: qrDataUrl,
      secret: secret.base32, // backup code, save this somewhere safe
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ─── POST /auth/verify-setup ──────────────────────────
// Verify TOTP after setup to confirm authenticator is working
router.post("/verify-setup", async (req, res) => {
  try {
    const { totpCode } = req.body;

    const result = await pool.query(
      `SELECT id, totp_secret FROM auth_user LIMIT 1`
    );
    if (result.rows.length === 0) {
      return res.status(400).json({ error: "Not set up yet" });
    }

    const user = result.rows[0];
    const valid = speakeasy.totp.verify({
      secret: user.totp_secret,
      encoding: "base32",
      token: totpCode,
      window: 1,
    });

    if (!valid) {
      return res.status(400).json({ error: "Invalid code" });
    }

    await pool.query(
      `UPDATE auth_user SET totp_verified = TRUE WHERE id = $1`,
      [user.id]
    );

    res.json({ message: "Setup verified. You can now log in." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ─── POST /auth/login ──────────────────────────
router.post("/login", loginLimiter, async (req, res) => {
  try {
    const { password, totpCode, deviceLabel } = req.body;
    const ip = req.ip;

    if (!password || !totpCode) {
      return res
        .status(400)
        .json({ error: "Password and TOTP code required" });
    }

    const result = await pool.query(
      `SELECT id, password_hash, totp_secret, totp_verified FROM auth_user LIMIT 1`
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: "Not set up yet" });
    }

    const user = result.rows[0];

    if (!user.totp_verified) {
      return res
        .status(400)
        .json({ error: "Setup not verified. Verify TOTP first." });
    }

    // Check password
    const passwordOk = await bcrypt.compare(password, user.password_hash);

    // Check TOTP
    const totpOk = speakeasy.totp.verify({
      secret: user.totp_secret,
      encoding: "base32",
      token: totpCode,
      window: 1,
    });

    // Log attempt
    await pool.query(
      `INSERT INTO auth_login_attempts (ip_address, success)
       VALUES ($1, $2)`,
      [ip, passwordOk && totpOk]
    );

    if (!passwordOk || !totpOk) {
      const { logSecurityEvent } = await import("../services/securityLog.js");
      await logSecurityEvent({
        eventType: "login_failed",
        severity: "warn",
        req,
        details: {
          password_correct: passwordOk,
          totp_correct: totpOk,
        },
      });
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // Create token
    const token = jwt.sign(
      { uid: user.id, iat: Math.floor(Date.now() / 1000) },
      JWT_SECRET,
      { expiresIn: `${SESSION_DAYS}d` }
    );

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

    await pool.query(
      `INSERT INTO auth_sessions (token_hash, device_label, expires_at)
       VALUES ($1, $2, $3)`,
      [tokenHash, deviceLabel || "Unknown device", expiresAt]
    );

    const { logSecurityEvent } = await import("../services/securityLog.js");
    await logSecurityEvent({
      eventType: "login_success",
      severity: "info",
      req,
      details: { device: deviceLabel || "Unknown" },
    });

    res.json({ token, expiresAt });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ─── POST /auth/logout ──────────────────────────
router.post("/logout", async (req, res) => {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7)
      : null;

    if (token) {
      const tokenHash = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");
      await pool.query(
        `DELETE FROM auth_sessions WHERE token_hash = $1`,
        [tokenHash]
      );
    }

    res.json({ message: "Logged out" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ─── GET /auth/sessions ──────────────────────────
// List active sessions (for Security Center)
router.get("/sessions", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, device_label, created_at, last_used_at, expires_at
       FROM auth_sessions
       WHERE expires_at > NOW()
       ORDER BY last_used_at DESC`
    );
    res.json({ sessions: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ─── DELETE /auth/sessions/:id ──────────────────────────
router.delete("/sessions/:id", async (req, res) => {
  try {
    await pool.query(`DELETE FROM auth_sessions WHERE id = $1`, [
      req.params.id,
    ]);
    res.json({ message: "Session revoked" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;