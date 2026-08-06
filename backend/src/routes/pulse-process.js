import express from "express";
import {
  processEmail,
  processAllPending,
  reprocessEmail,
} from "../services/emailProcessor.js";
import { getUsageStats } from "../utils/aiUsageTracker.js";
import { pool } from "../db/connection.js";

const router = express.Router();

// ─── POST /pulse/process/email/:id ──────────────────────────
// Process a single email
router.post("/email/:id", async (req, res) => {
  try {
    const result = await processEmail(parseInt(req.params.id, 10));
    res.json(result);
  } catch (err) {
    console.error("Process error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/process/reprocess/:id ──────────────────────────
// Force re-process an email
router.post("/reprocess/:id", async (req, res) => {
  try {
    const result = await reprocessEmail(parseInt(req.params.id, 10));
    res.json(result);
  } catch (err) {
    console.error("Reprocess error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/process/pending ──────────────────────────
// Process all unprocessed emails
router.post("/pending", async (req, res) => {
  try {
    const { limit = 20 } = req.body;
    const result = await processAllPending({ limit });
    res.json(result);
  } catch (err) {
    console.error("Process pending error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /pulse/process/stats ──────────────────────────
// AI usage stats
router.get("/stats", async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const stats = await getUsageStats({ days: parseInt(days, 10) });

    // Also get quick counts
    const counts = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE ai_processed_at IS NOT NULL) as processed,
         COUNT(*) FILTER (WHERE ai_processed_at IS NULL) as pending,
         COUNT(*) as total
       FROM pulse_emails`
    );

    res.json({
      period_days: parseInt(days, 10),
      stats,
      emails: counts.rows[0],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;