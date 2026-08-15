import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { logSecurityEvent } from "../services/securityLog.js";

/**
 * Factory to create rate limiters with logging
 */
function createLimiter({ windowMs, max, name, keyGenerator = null }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: keyGenerator || ((req) => ipKeyGenerator(req.ip)),
    handler: (req, res) => {
      logSecurityEvent({
        eventType: "rate_limited",
        severity: "warn",
        req,
        details: { limiter: name, limit: max, windowMs },
      });
      res.status(429).json({
        error: "Too many requests. Please slow down.",
      });
    },
  });
}

// Strict — login attempts
export const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 5,
  name: "login",
});

// Moderate — auth-related endpoints
export const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  name: "auth",
});

// Loose — read endpoints
export const readLimiter = createLimiter({
  windowMs: 1 * 60 * 1000, // 1 min
  max: 120,
  name: "read",
});

// Moderate — write endpoints
export const writeLimiter = createLimiter({
  windowMs: 1 * 60 * 1000,
  max: 60,
  name: "write",
});

// Strict — AI-triggering endpoints (protects your Groq quota)
export const aiLimiter = createLimiter({
  windowMs: 1 * 60 * 1000,
  max: 20,
  name: "ai",
});

// Very loose — health/status pings
export const healthLimiter = createLimiter({
  windowMs: 1 * 60 * 1000,
  max: 60,
  name: "health",
});

// Webhook — high volume expected from Google Pub/Sub
export const webhookLimiter = createLimiter({
  windowMs: 1 * 60 * 1000,
  max: 300,
  name: "webhook",
});