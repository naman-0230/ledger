import express from "express";
import { pool } from "../db/connection.js";

const router = express.Router();

// GET /pulse/backup/export — download all Pulse data as JSON
router.get("/export", async (req, res) => {
  try {
    const [
      emails,
      threads,
      accounts,
      settings,
      rules,
      topics,
      feedback,
      digests,
      memory,
    ] = await Promise.all([
      pool.query(
        `SELECT id, subject, from_email, from_name, ai_summary, ai_category,
                ai_priority, received_at, is_read, is_archived, is_snoozed,
                extracted_tasks, extracted_events, extracted_amounts,
                linked_task_ids, linked_event_ids, linked_finance_ids,
                linked_trip_ids, linked_person_ids, matched_topic_ids
         FROM pulse_emails ORDER BY received_at DESC`
      ),
      pool.query(`SELECT * FROM pulse_threads ORDER BY last_email_at DESC`),
      pool.query(
        `SELECT id, email_address, provider, is_active, last_synced_at, created_at
         FROM pulse_accounts ORDER BY id`
      ),
      pool.query(`SELECT key, value FROM pulse_settings ORDER BY key`),
      pool.query(`SELECT * FROM pulse_sender_rules ORDER BY id`),
      pool.query(`SELECT * FROM pulse_topics ORDER BY id`),
      pool.query(
        `SELECT * FROM pulse_ai_feedback ORDER BY created_at DESC LIMIT 500`
      ),
      pool.query(
        `SELECT digest_type, period_start, period_end, summary, urgent_count, total_count
         FROM pulse_digests ORDER BY period_start DESC LIMIT 100`
      ),
      pool.query(`SELECT * FROM pulse_ai_memory ORDER BY id LIMIT 500`),
    ]);

    const backup = {
      format: "pulse-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      counts: {
        emails: emails.rows.length,
        threads: threads.rows.length,
        accounts: accounts.rows.length,
        rules: rules.rows.length,
        topics: topics.rows.length,
        digests: digests.rows.length,
      },
      emails: emails.rows,
      threads: threads.rows,
      accounts: accounts.rows,
      settings: settings.rows,
      rules: rules.rows,
      topics: topics.rows,
      feedback: feedback.rows,
      digests: digests.rows,
      memory: memory.rows,
    };

    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="pulse-backup-${new Date().toISOString().slice(0, 10)}.json"`
    );
    res.json(backup);
  } catch (err) {
    console.error("Backup export failed:", err);
    res.status(500).json({ error: err.message });
  }
});

// POST /pulse/backup/cleanup — delete emails older than retention period
router.post("/cleanup", async (req, res) => {
  try {
    const retentionResult = await pool.query(
      `SELECT value FROM pulse_settings WHERE key = 'data_retention_months'`
    );
    const months = parseInt(retentionResult.rows[0]?.value || 0, 10);

    if (months <= 0) {
      return res.json({ deleted: 0, reason: "Retention disabled (keep all)" });
    }

    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - months);

    // Delete old emails (cascades to attachments via foreign key)
    const result = await pool.query(
      `DELETE FROM pulse_emails
       WHERE received_at < $1
         AND is_archived = FALSE
         AND is_starred = FALSE
       RETURNING id`,
      [cutoff]
    );

    const deletedCount = result.rows.length;

    // Refresh thread aggregation for affected threads
    if (deletedCount > 0) {
      await pool.query(
        `DELETE FROM pulse_threads
         WHERE id NOT IN (
           SELECT DISTINCT pulse_thread_id FROM pulse_emails
           WHERE pulse_thread_id IS NOT NULL
         )`
      );
    }

    res.json({
      deleted: deletedCount,
      cutoffDate: cutoff.toISOString(),
      retentionMonths: months,
    });
  } catch (err) {
    console.error("Cleanup failed:", err);
    res.status(500).json({ error: err.message });
  }
});

export default router;