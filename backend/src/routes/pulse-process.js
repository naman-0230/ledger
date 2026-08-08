import express from "express";
import {
  processEmail,
  processAllPending,
  reprocessEmail,
} from "../services/emailProcessor.js";
import { getUsageStats } from "../utils/aiUsageTracker.js";
import { pool } from "../db/connection.js";
import { cleanEmailBody } from "../utils/emailCleaner.js";
import { classifySender } from "../utils/senderClassifier.js";
import { detectLanguage } from "../utils/languageDetect.js";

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

// ─── POST /pulse/process/backfill ──────────────────────────
// Backfill body_cleaned, is_automated, detected_language for old emails
router.post("/backfill", async (req, res) => {
  try {
    const { limit = 100 } = req.body;

    const result = await pool.query(
      `SELECT id, body_text, body_html, subject, from_email, from_name, labels
       FROM pulse_emails
       WHERE body_cleaned IS NULL
       ORDER BY id DESC
       LIMIT $1`,
      [limit]
    );

    let updated = 0;
    for (const email of result.rows) {
      const bodyCleaned = cleanEmailBody({
        bodyText: email.body_text,
        bodyHtml: email.body_html,
        subject: email.subject,
      });

      const detectedLanguage = detectLanguage(
        bodyCleaned || email.body_text || ""
      );

      const classification = classifySender({
        fromEmail: email.from_email,
        fromName: email.from_name,
        subject: email.subject,
        labels: email.labels || [],
      });

      await pool.query(
        `UPDATE pulse_emails
         SET body_cleaned = $1,
             detected_language = $2,
             is_automated = $3,
             automated_reason = $4,
             skipped_ai = $5,
             skip_reason = $6
         WHERE id = $7`,
        [
          bodyCleaned,
          detectedLanguage,
          classification.isAutomated,
          classification.reason,
          classification.shouldSkipAI,
          classification.shouldSkipAI ? classification.reason : null,
          email.id,
        ]
      );

      updated++;
    }

    res.json({
      total: result.rows.length,
      updated,
    });
  } catch (err) {
    console.error("Backfill error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/process/reclassify ──────────────────────────
// Re-run classifier on ALL emails (useful after classifier changes)
router.post("/reclassify", async (req, res) => {
  try {
    const { limit = 500 } = req.body;

    const result = await pool.query(
      `SELECT id, subject, from_email, from_name, labels
       FROM pulse_emails
       ORDER BY id DESC
       LIMIT $1`,
      [limit]
    );

    let updated = 0;
    for (const email of result.rows) {
      const classification = classifySender({
        fromEmail: email.from_email,
        fromName: email.from_name,
        subject: email.subject,
        labels: email.labels || [],
      });

      await pool.query(
        `UPDATE pulse_emails
         SET is_automated = $1,
             automated_reason = $2,
             skipped_ai = $3,
             skip_reason = $4
         WHERE id = $5`,
        [
          classification.isAutomated,
          classification.reason,
          classification.shouldSkipAI,
          classification.shouldSkipAI ? classification.reason : null,
          email.id,
        ]
      );

      updated++;
    }

    res.json({
      total: result.rows.length,
      updated,
    });
  } catch (err) {
    console.error("Reclassify error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/process/redetect-language ──────────────────────────
// Re-run language detection on all emails (using new algorithm)
router.post("/redetect-language", async (req, res) => {
  try {
    const { limit = 500 } = req.body;

    const result = await pool.query(
      `SELECT id, body_cleaned, body_text, snippet
       FROM pulse_emails
       ORDER BY id DESC
       LIMIT $1`,
      [limit]
    );

    let updated = 0;
    for (const email of result.rows) {
      const text = email.body_cleaned || email.body_text || email.snippet || "";
      const lang = detectLanguage(text);

      await pool.query(
        `UPDATE pulse_emails SET detected_language = $1 WHERE id = $2`,
        [lang, email.id]
      );
      updated++;
    }

    res.json({ total: result.rows.length, updated });
  } catch (err) {
    console.error("Redetect language error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/process/reset-skipped ──────────────────────────
// For emails that were AI-processed BUT should have been skipped:
// clear their AI data and mark them as unprocessed so they get rule-based summary
router.post("/reset-skipped", async (req, res) => {
  try {
    const { limit = 500 } = req.body;

    // Find emails marked skipped_ai but processed by actual AI (not rule-based)
    const result = await pool.query(
      `SELECT id FROM pulse_emails
       WHERE skipped_ai = TRUE
         AND ai_processed_at IS NOT NULL
         AND (ai_model_used IS NULL OR ai_model_used != 'rule-based')
       ORDER BY id DESC
       LIMIT $1`,
      [limit]
    );

    let reset = 0;
    for (const row of result.rows) {
      // Clear AI data so processEmail re-runs and uses rule-based path
      await pool.query(
        `UPDATE pulse_emails
         SET ai_processed_at = NULL,
             ai_summary = NULL,
             ai_category = NULL,
             ai_priority = NULL,
             ai_sentiment = NULL,
             ai_action_needed = NULL,
             ai_reply_draft = NULL,
             ai_model_used = NULL,
             extracted_tasks = '[]'::jsonb,
             extracted_events = '[]'::jsonb,
             extracted_amounts = '[]'::jsonb
         WHERE id = $1`,
        [row.id]
      );
      reset++;
    }

    // Now re-process them (will use rule-based path since skipped_ai is true)
    let processed = 0;
    for (const row of result.rows) {
      try {
        const { processEmail } = await import("../services/emailProcessor.js");
        await processEmail(row.id);
        processed++;
      } catch (err) {
        console.error(`Failed to reprocess ${row.id}:`, err.message);
      }
    }

    res.json({
      found: result.rows.length,
      reset,
      processed,
    });
  } catch (err) {
    console.error("Reset skipped error:", err);
    res.status(500).json({ error: err.message });
  }
});

export default router;