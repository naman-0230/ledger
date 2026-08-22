import dotenv from "dotenv";
dotenv.config();
import express from "express";
import cors from "cors";
import { pool } from "./db/connection.js";
import { requireAuth } from "./middleware/auth.js";

import areasRouter from "./routes/areas.js";
import itemsRouter from "./routes/items.js";
import checkinsRouter from "./routes/checkins.js";
import notificationsRouter from "./routes/notifications.js";
import backupRouter from "./routes/backup.js";
import importCsvRouter from "./routes/importCsv.js";
import newsRouter from "./routes/news.js";
import templatesRouter from "./routes/templates.js";
import reflectionRouter from "./routes/reflection.js";
import financeCategoriesRouter from "./routes/finance-categories.js";
import financeAccountsRouter from "./routes/finance-accounts.js";
import financeBudgetsRouter from "./routes/finance-budgets.js";
import financeGoalsRouter from "./routes/finance-goals.js";
import mediaSearchRouter from "./routes/media-search.js";
import itemLinksRouter from "./routes/item-links.js";
import authRouter from "./routes/auth.js";
import aiRouter from "./routes/ai.js";
import daybookAiRouter from "./routes/daybook-ai.js";
import pulseAuthRouter from "./routes/pulse-auth.js";
import pulseEmailsRouter from "./routes/pulse-emails.js";
import pulseProcessRouter from "./routes/pulse-process.js";
import pulseDigestRouter from "./routes/pulse-digest.js";
import pulseBridgeRouter from "./routes/pulse-bridge.js";
import pulseSettingsRouter from "./routes/pulse-settings.js";
import pulseAutosyncRouter from "./routes/pulse-autosync.js";
import pulseThreadsRouter from "./routes/pulse-threads.js";
import pulseActionsRouter from "./routes/pulse-actions.js";
import pulsePushRouter from "./routes/pulse-push.js";
import pulseSummaryRouter from "./routes/pulse-summary.js";
import pulseLinkbackRouter from "./routes/pulse-linkback.js";
import pulseRulesRouter from "./routes/pulse-rules.js";
import pulseTopicsRouter from "./routes/pulse-topics.js";
import pulseFeedbackRouter from "./routes/pulse-feedback.js";
import pulseMemoryRouter from "./routes/pulse-memory.js";
import pulseNudgesRouter from "./routes/pulse-nudges.js";
import pulseUsageRouter from "./routes/pulse-usage.js";
import pulseNudgesDismissRouter from "./routes/pulse-nudges-dismiss.js";
import pulseAttachmentsRouter from "./routes/pulse-attachments.js";
import pulsePushSubsRouter from "./routes/pulse-push-subs.js";
import pulsePubsubRouter from "./routes/pulse-pubsub.js";
import pulseSecurityViewRouter from "./routes/pulse-security-view.js";
import pulseSearchRouter from "./routes/pulse-search.js";
import pulseBackupRouter from "./routes/pulse-backup.js";
import daybookSettingsRouter from "./routes/daybook-settings.js";
import { startAutoSync } from "./services/autoSync.js";
import daybookPushSubsRouter from "./routes/daybook-push-subs.js";
import { startDaybookPushScheduler } from "./services/daybookPushScheduler.js";
import daybookPushDebugRouter from "./routes/daybook-push-debug.js";

import helmet from "helmet";
import {
  readLimiter,
  writeLimiter,
  aiLimiter,
  healthLimiter,
  authLimiter,
  webhookLimiter,
} from "./middleware/rateLimit.js";

import pulseSecurityMigrateRouter from "./routes/pulse-security-migrate.js";





const app = express();
const PORT = process.env.PORT || 4000;

// ─── Trust proxy (needed for rate limiter + real IP) ──────────────────────────
app.set("trust proxy", 1);

// Strict CORS: only exact matches, no wildcards
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  process.env.PULSE_URL,
  process.env.DAYBOOK_URL,
].filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    // Allow requests with no origin (server-to-server, curl, Postman)
    if (!origin) return cb(null, true);
    if (allowedOrigins.includes(origin)) return cb(null, true);
    // Block everything else including preview deployments
    console.warn("CORS blocked origin:", origin);
    // Import inline to avoid circular dep
    import("./services/securityLog.js").then(({ logSecurityEvent }) => {
      logSecurityEvent({
        eventType: "cors_blocked",
        severity: "warn",
        details: { origin },
      });
    });
    cb(new Error("Not allowed by CORS"));
  },
  credentials: true,
}));

// Security headers via helmet
app.use(helmet({
  contentSecurityPolicy: false, // We'll customize CSP separately
  crossOriginEmbedderPolicy: false, // Would break external images (Gmail attachments etc.)
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

// Custom CSP - allows what Pulse needs, blocks everything else
app.use((req, res, next) => {
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: https: blob:",
      "connect-src 'self' https:",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ")
  );
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.use(express.json({ limit: "50mb" }));

// ─── Public routes ──────────────────────────
app.get("/", (req, res) => {
  res.json({
    name: "Daybook Backend",
    status: "ok",
    time: new Date().toISOString(),
  });
});

app.use("/health", healthLimiter);
app.use("/", healthLimiter);

app.get("/health", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() as time");
    res.json({
      status: "ok",
      db: "connected",
      dbTime: result.rows[0].time,
    });
  } catch (err) {
    res.status(500).json({
      status: "error",
      db: "disconnected",
      error: err.message,
    });
  }
});


app.use("/auth", authLimiter, authRouter);
// Auth routes are public
app.use("/auth", authRouter);

app.use("/daybook/push", daybookPushDebugRouter); // before requireAuth

// ─── Auth middleware (protects everything below) ──────────────────────────
app.use(requireAuth);

// Read-heavy Daybook routes
app.use("/areas", readLimiter, areasRouter);
app.use("/templates", readLimiter, templatesRouter);
app.use("/reflection", readLimiter, reflectionRouter);
app.use("/finance/categories", readLimiter, financeCategoriesRouter);
app.use("/finance/accounts", readLimiter, financeAccountsRouter);
app.use("/finance/budgets", readLimiter, financeBudgetsRouter);
app.use("/finance/goals", readLimiter, financeGoalsRouter);
app.use("/media", readLimiter, mediaSearchRouter);
app.use("/item-links", readLimiter, itemLinksRouter);
app.use("/items", writeLimiter, itemsRouter);
app.use("/checkins", writeLimiter, checkinsRouter);
app.use("/notifications", readLimiter, notificationsRouter);
app.use("/backup", writeLimiter, backupRouter);
app.use("/import", writeLimiter, importCsvRouter);
app.use("/news", readLimiter, newsRouter);

// Pulse routes with appropriate limits
app.use("/ai", aiLimiter, aiRouter);
app.use("/ai/daybook", aiLimiter, daybookAiRouter);
app.use("/daybook-settings", readLimiter, daybookSettingsRouter);

app.use("/pulse/auth", authLimiter, pulseAuthRouter);
app.use("/pulse/emails", readLimiter, pulseEmailsRouter);
app.use("/pulse/process", aiLimiter, pulseProcessRouter);
app.use("/pulse/digest", aiLimiter, pulseDigestRouter);
app.use("/pulse/bridge", writeLimiter, pulseBridgeRouter);
app.use("/pulse/settings", readLimiter, pulseSettingsRouter);
app.use("/pulse/autosync", writeLimiter, pulseAutosyncRouter);
app.use("/pulse/threads", readLimiter, pulseThreadsRouter);
app.use("/pulse/actions", writeLimiter, pulseActionsRouter);
app.use("/pulse/push", writeLimiter, pulsePushRouter);
app.use("/pulse/summary", readLimiter, pulseSummaryRouter);
app.use("/pulse/link-back", writeLimiter, pulseLinkbackRouter);
app.use("/pulse/rules", writeLimiter, pulseRulesRouter);
app.use("/pulse/topics", writeLimiter, pulseTopicsRouter);
app.use("/pulse/feedback", writeLimiter, pulseFeedbackRouter);
app.use("/pulse/memory", readLimiter, pulseMemoryRouter);
app.use("/pulse/nudges", readLimiter, pulseNudgesRouter);
app.use("/pulse/nudges/dismiss", writeLimiter, pulseNudgesDismissRouter);
app.use("/pulse/usage", readLimiter, pulseUsageRouter);
app.use("/pulse/push", writeLimiter, pulsePushSubsRouter);
app.use("/pulse/pubsub", webhookLimiter, pulsePubsubRouter);
app.use("/pulse/attachments", readLimiter, pulseAttachmentsRouter);
app.use("/pulse/search", aiLimiter, pulseSearchRouter);
app.use("/pulse/backup", readLimiter, pulseBackupRouter);

app.use("/pulse/security", readLimiter, pulseSecurityViewRouter);

app.use("/pulse/security", writeLimiter, pulseSecurityMigrateRouter);
app.use("/daybook/push", writeLimiter, daybookPushSubsRouter);

// ─── 404 fallback ──────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: "Not found", path: req.path });
});

// ─── Error handler ──────────────────────────
app.use((err, req, res, next) => {
  console.error("❌ Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

// ─── Start ──────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 Backend running at http://localhost:${PORT}`);
  console.log(`   Auth:            http://localhost:${PORT}/auth/status`);
  console.log(`   Health:          http://localhost:${PORT}/health`);
  console.log(`   Pulse Settings:  http://localhost:${PORT}/pulse/settings`);
  console.log(`   Auto-sync:       http://localhost:${PORT}/pulse/autosync/status`);

  // Start auto-sync on server boot (uses persisted interval from DB)
  const AUTO_SYNC_ENABLED = process.env.AUTO_SYNC_ENABLED !== "false";

  if (AUTO_SYNC_ENABLED) {
    // Don't await — non-blocking
    startAutoSync().then(() => {
      console.log("⏰ Auto-sync started with persisted interval");
    }).catch((err) => {
      console.error("Auto-sync start failed:", err.message);
    });
  } else {
    console.log("⏸️  Auto-sync disabled via env");
  }
  const DAYBOOK_PUSH_ENABLED = process.env.DAYBOOK_PUSH_ENABLED !== "false";
  if (DAYBOOK_PUSH_ENABLED) {
    startDaybookPushScheduler(
      parseInt(process.env.DAYBOOK_PUSH_INTERVAL_MINUTES || "15", 10)
    );
  } else {
    console.log("⏸️  Daybook push scheduler disabled via env");
  }
});
