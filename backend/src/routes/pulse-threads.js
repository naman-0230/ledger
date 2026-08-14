import express from "express";
import { pool } from "../db/connection.js";
import {
  upsertThreadFromEmail,
  getThreadWithEmails,
  regenerateThreadSummary,
  backfillThreads,
} from "../services/threadService.js";

const router = express.Router();

// ─── GET /pulse/threads ──────────────────────────
// List threads (like inbox, but grouped)
router.get("/", async (req, res) => {
  try {
    const {
      accountId,
      category,
      priority,
      limit = 50,
      offset = 0,
    } = req.query;

    const conditions = [];
    const values = [];
    let paramIndex = 1;

    if (accountId) {
      conditions.push(`t.account_id = $${paramIndex++}`);
      values.push(accountId);
    }
    if (category) {
      conditions.push(`t.ai_category = $${paramIndex++}`);
      values.push(category);
    }
    if (priority) {
      conditions.push(`t.ai_priority = $${paramIndex++}`);
      values.push(priority);
    }

    // Handle view type: 'inbox' (default), 'snoozed', 'archived', 'starred', 'all'
    const view = req.query.view || "inbox";
    if (view === "inbox") {
      conditions.push(`t.is_archived = FALSE`);
      conditions.push(`t.is_snoozed = FALSE`);
    } else if (view === "snoozed") {
      conditions.push(`t.is_snoozed = TRUE`);
    } else if (view === "archived") {
      conditions.push(`t.is_archived = TRUE`);
    } else if (view === "starred") {
      conditions.push(`t.is_starred = TRUE`);
      conditions.push(`t.is_archived = FALSE`);
    }
    // "all" = no view filter

    const whereClause = conditions.length
      ? "WHERE " + conditions.join(" AND ")
      : "";

    values.push(parseInt(limit, 10));
    values.push(parseInt(offset, 10));

    const result = await pool.query(
      `SELECT t.*,
              e.from_email as latest_from_email,
              e.from_name as latest_from_name,
              e.snippet as latest_snippet,
              e.ai_summary as latest_ai_summary,
              e.replied_at as latest_replied_at,
              acc.email_address as account_email
       FROM pulse_threads t
       LEFT JOIN pulse_emails e ON t.latest_email_id = e.id
       LEFT JOIN pulse_accounts acc ON acc.id = t.account_id
       ${whereClause}
       ORDER BY t.last_email_at DESC
       LIMIT $${paramIndex++} OFFSET $${paramIndex++}`,
      values
    );

    res.json({ threads: result.rows, count: result.rows.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /pulse/threads/:id ──────────────────────────
router.get("/:id", async (req, res) => {
  try {
    const result = await getThreadWithEmails(parseInt(req.params.id, 10));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/threads/:id/regenerate ──────────────────────────
router.post("/:id/regenerate", async (req, res) => {
  try {
    const result = await regenerateThreadSummary(parseInt(req.params.id, 10));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/threads/backfill ──────────────────────────
// One-time: group existing emails into threads
router.post("/backfill", async (req, res) => {
  try {
    const { limit = 1000 } = req.body;
    const result = await backfillThreads({ limit });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/threads/backfill-summaries ──────────────────────────
// Populate thread summaries for existing threads that don't have one
router.post("/backfill-summaries", async (req, res) => {
  try {
    const { limit = 500 } = req.body;

    const threads = await pool.query(
      `SELECT id FROM pulse_threads
       WHERE (ai_summary IS NULL OR ai_summary = '')
       ORDER BY last_email_at DESC
       LIMIT $1`,
      [limit]
    );

    let updated = 0;
    for (const t of threads.rows) {
      try {
        await regenerateThreadSummary(t.id);
        updated++;
      } catch (err) {
        console.error(`Backfill summary failed for thread ${t.id}:`, err.message);
      }
    }

    res.json({ total: threads.rows.length, updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;