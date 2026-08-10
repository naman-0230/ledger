import express from "express";
import { syncAccountEmails } from "../services/gmail.js";
import { pool } from "../db/connection.js";

const router = express.Router();

// ─── POST /pulse/emails/sync/:accountId ──────────────────────────
// Fetch new emails from Gmail for a specific account
router.post("/sync/:accountId", async (req, res) => {
  try {
    const { accountId } = req.params;
    const { maxResults = 20 } = req.body;
    const result = await syncAccountEmails(
      parseInt(accountId, 10),
      maxResults
    );
    res.json(result);
  } catch (err) {
    console.error("Sync error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/emails/sync-all ──────────────────────────
// Sync all active accounts
router.post("/sync-all", async (req, res) => {
  try {
    const { maxResults = 20 } = req.body;
    const accounts = await pool.query(
      `SELECT id, email_address FROM pulse_accounts WHERE is_active = TRUE`
    );

    const results = [];
    for (const acc of accounts.rows) {
      try {
        const r = await syncAccountEmails(acc.id, maxResults);
        results.push({ email: acc.email_address, ...r });
      } catch (err) {
        results.push({
          email: acc.email_address,
          error: err.message,
        });
      }
    }
    res.json({ results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /pulse/emails ──────────────────────────
// List emails with filters
router.get("/", async (req, res) => {
  try {
    const {
      accountId,
      category,
      priority,
      isArchived = "false",
      limit = 50,
      offset = 0,
    } = req.query;

    const conditions = [];
    const values = [];
    let paramIndex = 1;

    if (accountId) {
      conditions.push(`account_id = $${paramIndex++}`);
      values.push(accountId);
    }
    if (category) {
      conditions.push(`ai_category = $${paramIndex++}`);
      values.push(category);
    }
    if (priority) {
      conditions.push(`ai_priority = $${paramIndex++}`);
      values.push(priority);
    }
    conditions.push(`is_archived = $${paramIndex++}`);
    values.push(isArchived === "true");

    const whereClause = conditions.length
      ? "WHERE " + conditions.join(" AND ")
      : "";

    values.push(parseInt(limit, 10));
    values.push(parseInt(offset, 10));

    const result = await pool.query(
      `SELECT id, account_id, gmail_id, thread_id, pulse_thread_id, from_email, from_name,
              subject, snippet, received_at, labels, is_read, has_attachments,
              ai_summary, ai_category, ai_priority, ai_action_needed,
              ai_processed_at, ai_model_used,
              is_automated, automated_reason, detected_language,
              extracted_tasks, extracted_events, extracted_amounts,
              linked_task_ids, linked_event_ids,
              linked_finance_ids, linked_subscription_ids, linked_trip_ids, linked_person_ids
       FROM pulse_emails
       ${whereClause}
       ORDER BY received_at DESC
       LIMIT $${paramIndex++} OFFSET $${paramIndex++}`,
      values
    );

    res.json({ emails: result.rows, count: result.rows.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /pulse/emails/:id ──────────────────────────
router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM pulse_emails WHERE id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Email not found" });
    }

    const email = result.rows[0];

    // Fetch attachments for this email
    const attachments = await pool.query(
      `SELECT id, filename, mime_type, size_bytes, ai_summary
       FROM pulse_attachments
       WHERE email_id = $1
       ORDER BY id`,
      [req.params.id]
    );

    email.attachments = attachments.rows;

    res.json({ email });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;