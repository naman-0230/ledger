import dotenv from "dotenv";
dotenv.config();
import express from "express";
import cors from "cors";
import { pool } from "./db/connection.js";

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

import { startAutoSync } from "./services/autoSync.js";

import { requireAuth } from "./middleware/auth.js";


const app = express();
const PORT = process.env.PORT || 4000;

// ─── Trust proxy (needed for rate limiter + real IP) ──────────────────────────
app.set("trust proxy", 1);

// ─── Middleware ──────────────────────────
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  process.env.PULSE_URL,
  process.env.DAYBOOK_URL,
].filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    // Allow requests with no origin (curl, Thunder Client, mobile apps)
    if (!origin) return cb(null, true);
    if (allowedOrigins.includes(origin)) return cb(null, true);
    // Allow all Vercel deploy URLs for your Pulse project
    if (/^https:\/\/pulse.*\.vercel\.app$/.test(origin)) return cb(null, true);
    console.log("CORS blocked origin:", origin);
    cb(new Error("Not allowed by CORS"));
  },
  credentials: true,
}));
app.use(express.json({ limit: "50mb" }));

// ─── Public routes ──────────────────────────
app.get("/", (req, res) => {
  res.json({
    name: "Daybook Backend",
    status: "ok",
    time: new Date().toISOString(),
  });
});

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

// Auth routes are public
app.use("/auth", authRouter);

// ─── Auth middleware (protects everything below) ──────────────────────────
app.use(requireAuth);

// ─── Protected routes ──────────────────────────
app.use("/ai", aiRouter);
app.use("/pulse/auth", pulseAuthRouter);
app.use("/pulse/emails", pulseEmailsRouter);
app.use("/pulse/process", pulseProcessRouter);
app.use("/pulse/digest", pulseDigestRouter);
app.use("/pulse/bridge", pulseBridgeRouter);
app.use("/pulse/threads", pulseThreadsRouter);
app.use("/pulse/actions", pulseActionsRouter);
app.use("/pulse/push", pulsePushRouter);
app.use("/pulse/summary", pulseSummaryRouter);
app.use("/pulse/push", pulsePushSubsRouter);
app.use("/pulse/link-back", pulseLinkbackRouter);
app.use("/pulse/settings", pulseSettingsRouter);
app.use("/pulse/autosync", pulseAutosyncRouter);
app.use("/pulse/rules", pulseRulesRouter);
app.use("/pulse/topics", pulseTopicsRouter);
app.use("/pulse/feedback", pulseFeedbackRouter);
app.use("/pulse/memory", pulseMemoryRouter);
app.use("/pulse/nudges", pulseNudgesRouter);
app.use("/pulse/usage", pulseUsageRouter);
app.use("/pulse/nudges/dismiss", pulseNudgesDismissRouter);
app.use("/pulse/attachments", pulseAttachmentsRouter);
app.use("/pulse/pubsub", pulsePubsubRouter);
app.use("/areas", areasRouter);
app.use("/templates", templatesRouter);
app.use("/reflection", reflectionRouter);
app.use("/finance/categories", financeCategoriesRouter);
app.use("/finance/accounts", financeAccountsRouter);
app.use("/finance/budgets", financeBudgetsRouter);
app.use("/finance/goals", financeGoalsRouter);
app.use("/media", mediaSearchRouter);
app.use("/item-links", itemLinksRouter);
app.use("/items", itemsRouter);
app.use("/checkins", checkinsRouter);
app.use("/notifications", notificationsRouter);
app.use("/backup", backupRouter);
app.use("/import", importCsvRouter);
app.use("/news", newsRouter);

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

  // Start auto-sync on server boot
  const AUTO_SYNC_MINUTES = parseInt(process.env.AUTO_SYNC_MINUTES || "10", 10);
  const AUTO_SYNC_ENABLED = process.env.AUTO_SYNC_ENABLED !== "false";

  if (AUTO_SYNC_ENABLED) {
    startAutoSync(AUTO_SYNC_MINUTES);
  } else {
    console.log("⏸️  Auto-sync disabled via env");
  }
});