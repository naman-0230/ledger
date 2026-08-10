import { pool } from "../db/connection.js";

/**
 * Compact summary for Daybook home widget
 */
export async function getPulseSummary() {
  const [urgent, unread, today, digest] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) as count FROM pulse_threads
       WHERE ai_priority = 'urgent'
         AND is_archived = FALSE
         AND is_snoozed = FALSE`
    ),
    pool.query(
      `SELECT COUNT(*) as count FROM pulse_threads
       WHERE unread_count > 0
         AND is_archived = FALSE
         AND is_snoozed = FALSE`
    ),
    pool.query(
      `SELECT COUNT(*) as count FROM pulse_emails
       WHERE received_at::date = CURRENT_DATE`
    ),
    pool.query(
      `SELECT summary, urgent_count, important_count, total_count
       FROM pulse_digests
       WHERE digest_date = CURRENT_DATE
       LIMIT 1`
    ),
  ]);

  // Get up to 3 latest urgent threads for preview
  const urgentPreview = await pool.query(
    `SELECT t.id, t.subject, t.ai_summary, t.last_email_at,
            e.from_name, e.from_email
     FROM pulse_threads t
     LEFT JOIN pulse_emails e ON t.latest_email_id = e.id
     WHERE t.ai_priority = 'urgent'
       AND t.is_archived = FALSE
       AND t.is_snoozed = FALSE
     ORDER BY t.last_email_at DESC
     LIMIT 3`
  );

  return {
    urgentCount: parseInt(urgent.rows[0].count, 10),
    unreadCount: parseInt(unread.rows[0].count, 10),
    todayCount: parseInt(today.rows[0].count, 10),
    digest: digest.rows[0] || null,
    urgentPreview: urgentPreview.rows,
  };
}