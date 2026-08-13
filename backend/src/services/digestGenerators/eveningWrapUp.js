import { pool } from "../../db/connection.js";
import { rawChat } from "../aiProvider.js";
import { withTracking } from "../../utils/aiUsageTracker.js";

/**
 * Evening wrap-up: what happened today + what's pending
 */
export async function generateEveningWrapUp(date = null) {
  const targetDate = date || new Date().toISOString().slice(0, 10);

  // What arrived today
  const arrived = await pool.query(
    `SELECT id, from_name, from_email, subject, ai_summary, ai_priority, ai_category
     FROM pulse_emails
     WHERE received_at::date = $1
       AND is_archived = FALSE
       AND ai_processed_at IS NOT NULL
     ORDER BY 
       CASE ai_priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 ELSE 3 END,
       received_at DESC`,
    [targetDate]
  );

  // What user actioned
  const actioned = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE replied_at::date = $1) as replies_sent,
       COUNT(*) FILTER (WHERE is_archived = TRUE AND updated_at::date = $1) as archived,
       (SELECT COUNT(*) FROM hub_items 
        WHERE 'pulse' = ANY(tags) 
          AND created_at::date = $1) as pushed_to_daybook
     FROM pulse_emails`,
    [targetDate]
  );

  // What's still pending action
  const pending = await pool.query(
    `SELECT id, subject, from_name, ai_priority
     FROM pulse_emails
     WHERE ai_action_needed = TRUE
       AND replied_at IS NULL
       AND is_archived = FALSE
       AND is_snoozed = FALSE
       AND ai_priority IN ('urgent', 'high')
     ORDER BY received_at DESC
     LIMIT 5`
  );

  // Tomorrow's events (from extracted events)
  const tomorrow = new Date(targetDate);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().slice(0, 10);

  const tomorrowEvents = await pool.query(
    `SELECT DISTINCT ON (event->>'title')
       event->>'title' as title,
       event->>'time' as time,
       from_name
     FROM pulse_emails,
          jsonb_array_elements(extracted_events) as event
     WHERE event->>'date' = $1
       AND is_archived = FALSE
     ORDER BY event->>'title', event->>'time'
     LIMIT 5`,
    [tomorrowStr]
  );

  const arrivedCount = arrived.rows.length;
  const stats = actioned.rows[0];

  if (arrivedCount === 0) {
    // Nothing to wrap up
    const data = {
      arrived: 0,
      replies_sent: parseInt(stats.replies_sent, 10),
      archived: parseInt(stats.archived, 10),
      pushed_to_daybook: parseInt(stats.pushed_to_daybook, 10),
      pending: [],
      tomorrow_events: tomorrowEvents.rows,
    };
    return {
      digest_type: "evening",
      period_start: targetDate,
      period_end: targetDate,
      summary: "Quiet day. Nothing arrived.",
      data,
    };
  }

  // AI narrative
  const context = {
    date: targetDate,
    arrived_count: arrivedCount,
    urgent_count: arrived.rows.filter((e) => e.ai_priority === "urgent").length,
    replies_sent: parseInt(stats.replies_sent, 10),
    archived: parseInt(stats.archived, 10),
    pushed_to_daybook: parseInt(stats.pushed_to_daybook, 10),
    still_pending: pending.rows.length,
    tomorrow_event_count: tomorrowEvents.rows.length,
  };

  const messages = [
    {
      role: "system",
      content: `You write a short evening summary (3-4 sentences) of what happened in the user's inbox today.
Style: warm, reflective, direct. No greeting or sign-off.
Focus on what got done and what's still pending.
If there are tomorrow's events, mention them briefly.`,
    },
    {
      role: "user",
      content: `Write today's wrap-up:\n${JSON.stringify(context, null, 2)}`,
    },
  ];

  const result = await withTracking("evening_wrap_up", "pulse", () =>
    rawChat(messages, { temperature: 0.5, maxTokens: 300, optional: true })
  );

  const data = {
    arrived: arrivedCount,
    urgent_count: context.urgent_count,
    replies_sent: context.replies_sent,
    archived: context.archived,
    pushed_to_daybook: context.pushed_to_daybook,
    pending: pending.rows,
    tomorrow_events: tomorrowEvents.rows,
  };

  return {
    digest_type: "evening",
    period_start: targetDate,
    period_end: targetDate,
    summary: result.content.trim(),
    data,
  };
}