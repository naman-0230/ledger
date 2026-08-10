import { pool } from "../db/connection.js";
import { upsertThreadFromEmail } from "./threadService.js";

/**
 * Downgrade priority of emails/tasks whose deadline has passed
 * Rule: urgent → normal, high → low, if deadline is in the past
 * Only affects emails not already decayed
 */
export async function decayPastDeadlines() {
  // Fetch candidates: extracted tasks or events with past due dates, still with priority > low
  const candidates = await pool.query(
    `SELECT id, ai_priority, extracted_tasks, extracted_events, original_priority
     FROM pulse_emails
     WHERE ai_priority IN ('urgent', 'high')
       AND decay_processed_at IS NULL
       AND (
         jsonb_array_length(extracted_tasks) > 0
         OR jsonb_array_length(extracted_events) > 0
       )`
  );

  let decayed = 0;
  const now = new Date();

  for (const row of candidates.rows) {
    const tasks = row.extracted_tasks || [];
    const events = row.extracted_events || [];

    // Check if ALL deadlines are in the past
    const allDates = [
      ...tasks.map((t) => t.due_date).filter(Boolean),
      ...events.map((e) => e.date).filter(Boolean),
    ];

    if (allDates.length === 0) continue;

    const allPast = allDates.every((d) => {
      const date = new Date(d);
      return !isNaN(date.getTime()) && date < now;
    });

    if (!allPast) continue;

    // All deadlines passed → decay
    const newPriority = row.ai_priority === "urgent" ? "normal" : "low";

    await pool.query(
      `UPDATE pulse_emails
       SET ai_priority = $1,
           original_priority = COALESCE(original_priority, $2),
           decay_processed_at = NOW()
       WHERE id = $3`,
      [newPriority, row.ai_priority, row.id]
    );

    decayed++;
  }

  // Refresh affected threads
  if (decayed > 0) {
    const affectedThreads = await pool.query(
      `SELECT DISTINCT pulse_thread_id FROM pulse_emails
       WHERE decay_processed_at IS NOT NULL
         AND decay_processed_at > NOW() - INTERVAL '5 minutes'
         AND pulse_thread_id IS NOT NULL`
    );
    for (const t of affectedThreads.rows) {
      const anyEmail = await pool.query(
        `SELECT id FROM pulse_emails WHERE pulse_thread_id = $1 LIMIT 1`,
        [t.pulse_thread_id]
      );
      if (anyEmail.rows.length > 0) {
        try {
          await upsertThreadFromEmail(anyEmail.rows[0].id);
        } catch {}
      }
    }
  }

  return { decayed };
}

/**
 * Resurface snoozed emails whose time has come
 */
export async function resurfaceSnoozed() {
  const now = new Date();

  // Find threads whose snooze expired
  const expired = await pool.query(
    `SELECT id FROM pulse_threads
     WHERE is_snoozed = TRUE
       AND snoozed_until IS NOT NULL
       AND snoozed_until <= $1`,
    [now]
  );

  let resurfaced = 0;
  for (const t of expired.rows) {
    await pool.query(
      `UPDATE pulse_threads
       SET is_snoozed = FALSE,
           snoozed_until = NULL,
           resurfaced_at = NOW()
       WHERE id = $1`,
      [t.id]
    );
    await pool.query(
      `UPDATE pulse_emails
       SET is_snoozed = FALSE,
           snoozed_until = NULL,
           resurfaced_at = NOW()
       WHERE pulse_thread_id = $1`,
      [t.id]
    );
    resurfaced++;
  }

  return { resurfaced };
}

/**
 * Clear the "resurfaced" badge after 24 hours
 */
export async function clearStaleResurfaced() {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const result = await pool.query(
    `UPDATE pulse_threads
     SET resurfaced_at = NULL
     WHERE resurfaced_at IS NOT NULL
       AND resurfaced_at < $1
     RETURNING id`,
    [cutoff]
  );

  await pool.query(
    `UPDATE pulse_emails
     SET resurfaced_at = NULL
     WHERE resurfaced_at IS NOT NULL
       AND resurfaced_at < $1`,
    [cutoff]
  );

  return { cleared: result.rows.length };
}

/**
 * Run all time-decay + snooze operations
 * Called from auto-sync
 */
export async function runTimeMaintenance() {
  const decay = await decayPastDeadlines();
  const resurface = await resurfaceSnoozed();
  const stale = await clearStaleResurfaced();

  return {
    decayed: decay.decayed,
    resurfaced: resurface.resurfaced,
    resurfacedCleared: stale.cleared,
  };
}