import jwt from "jsonwebtoken";
import crypto from "crypto";
import { pool } from "../db/connection.js";

const JWT_SECRET = process.env.JWT_SECRET;

const IS_PRODUCTION = process.env.NODE_ENV === "production";
const DEV_BYPASS_AUTH = process.env.DEV_BYPASS_AUTH === "true" && !IS_PRODUCTION;

if (process.env.DEV_BYPASS_AUTH === "true" && IS_PRODUCTION) {
  console.error("🔴 SECURITY: DEV_BYPASS_AUTH ignored in production");
}
if (DEV_BYPASS_AUTH) {
  console.warn("⚠️  DEV_BYPASS_AUTH is ON — all auth bypassed (dev only)");
}

// Routes that skip auth
const PUBLIC_ROUTES = [
  "/",
  "/health",
  "/auth/status",
  "/auth/setup",
  "/auth/login",
  "/auth/verify-setup",
];

// Prefixes that are public (for callbacks and cross-app widgets)
const PUBLIC_PREFIXES = [
  "/pulse/auth/callback",
  "/pulse/push/vapid-public",
  "/pulse/pubsub/webhook",
  "/daybook/push/vapid-public",
];

export async function requireAuth(req, res, next) {
  // Allow public routes & prefixes
  if (
    PUBLIC_ROUTES.includes(req.path) ||
    PUBLIC_PREFIXES.some((prefix) => req.path.startsWith(prefix))
  ) {
    return next();
  }

  // Dev bypass: skip auth entirely (only during development)
  if (DEV_BYPASS_AUTH) {
    req.userId = req.userId || "dev-user-id";
    req.sessionId = req.sessionId || "dev-session-id";
    return next();
  }

  // Allow OPTIONS for CORS preflight
  if (req.method === "OPTIONS") {
    return next();
  }

  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: "No token provided" });
  }

  try {
    // Verify JWT signature and extract payload
    const decoded = jwt.verify(token, JWT_SECRET);

    // Check session exists and not expired
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const result = await pool.query(
      `SELECT id, expires_at FROM auth_sessions
       WHERE token_hash = $1 AND expires_at > NOW()`,
      [tokenHash]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Session expired or invalid" });
    }

    // Update last_used_at
    await pool.query(
      `UPDATE auth_sessions SET last_used_at = NOW() WHERE id = $1`,
      [result.rows[0].id]
    );

    // Attach user ID and session ID for downstream routes
    req.userId = decoded.uid || decoded.userId || decoded.id || decoded.sub;
    req.sessionId = result.rows[0].id;

    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
}