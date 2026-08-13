import { pool } from "../../db/connection.js";
import { rawChat } from "../aiProvider.js";
import { withTracking } from "../../utils/aiUsageTracker.js";

function getWeekRange(anchorDate) {
  // Week = Mon-Sun for the week containing anchorDate
  const d = new Date(anchorDate);
  const day = d.getDay(); // 0=Sun, 6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMon);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return {
    start: monday.toISOString().slice(0, 10),
    end: sunday.toISOString().slice(0, 10),
  };
}

export async function generateWeeklyDigest(anchorDate = null) {
  const anchor = anchorDate || new Date().toISOString().slice(0, 10);
  const { start, end } = getWeekRange(anchor);

  const totals = await pool.query(
    `SELECT
       COUNT(*) as total,
       COUNT(*) FILTER (WHERE ai_priority = 'urgent') as urgent,
       COUNT(*) FILTER (WHERE ai_priority = 'high') as high,
       COUNT(*) FILTER (WHERE is_automated = TRUE) as automated,
       COUNT(*) FILTER (WHERE replied_at IS NOT NULL) as replied,
       COUNT(*) FILTER (WHERE is_archived = TRUE) as archived
     FROM pulse_emails
     WHERE received_at::date >= $1
       AND received_at::date <= $2`,
    [start, end]
  );

  const byCategory = await pool.query(
    `SELECT ai_category, COUNT(*) as count
     FROM pulse_emails
     WHERE received_at::date >= $1
       AND received_at::date <= $2
       AND ai_category IS NOT NULL
     GROUP BY ai_category
     ORDER BY count DESC`,
    [start, end]
  );

  const topSenders = await pool.query(
    `SELECT 
       COALESCE(NULLIF(from_name, ''), from_email) as sender,
       from_email,
       COUNT(*) as count
     FROM pulse_emails
     WHERE received_at::date >= $1
       AND received_at::date <= $2
     GROUP BY from_email, from_name
     ORDER BY count DESC
     LIMIT 5`,
    [start, end]
  );

  const missed = await pool.query(
    `SELECT id, subject, from_name, from_email, ai_priority, received_at
     FROM pulse_emails
     WHERE received_at::date >= $1
       AND received_at::date <= $2
       AND ai_action_needed = TRUE
       AND replied_at IS NULL
       AND is_archived = FALSE
       AND ai_priority IN ('urgent', 'high')
     ORDER BY received_at DESC
     LIMIT 10`,
    [start, end]
  );

  // Compare with previous week
  const prevStart = new Date(start);
  prevStart.setDate(prevStart.getDate() - 7);
  const prevEnd = new Date(end);
  prevEnd.setDate(prevEnd.getDate() - 7);

  const prevTotals = await pool.query(
    `SELECT COUNT(*) as total,
            COUNT(*) FILTER (WHERE ai_priority = 'urgent') as urgent
     FROM pulse_emails
     WHERE received_at::date >= $1
       AND received_at::date <= $2`,
    [prevStart.toISOString().slice(0, 10), prevEnd.toISOString().slice(0, 10)]
  );

  const currentTotal = parseInt(totals.rows[0].total, 10);
  const prevTotal = parseInt(prevTotals.rows[0].total, 10);
  const delta = prevTotal > 0 ? Math.round(((currentTotal - prevTotal) / prevTotal) * 100) : 0;

  if (currentTotal === 0) {
    return {
      digest_type: "weekly",
      period_start: start,
      period_end: end,
      summary: `Quiet week (${start} to ${end}). No emails.`,
      data: { totals: totals.rows[0], byCategory: [], topSenders: [], missed: [] },
    };
  }

  const context = {
    week: `${start} to ${end}`,
    totals: totals.rows[0],
    top_categories: byCategory.rows.slice(0, 5),
    top_senders: topSenders.rows,
    missed_count: missed.rows.length,
    vs_previous_week: `${delta > 0 ? "+" : ""}${delta}%`,
  };

  const messages = [
    {
      role: "system",
      content: `You write a warm, insightful weekly email summary (4-5 sentences).
Highlight totals, patterns, top senders, and anything that fell through cracks.
Mention comparison with previous week if data available.
No greeting. Direct and useful.`,
    },
    {
      role: "user",
      content: `Weekly digest data:\n${JSON.stringify(context, null, 2)}`,
    },
  ];

  const result = await withTracking("weekly_digest", "pulse", () =>
    rawChat(messages, { temperature: 0.5, maxTokens: 400, optional: true })
  );

  return {
    digest_type: "weekly",
    period_start: start,
    period_end: end,
    summary: result.content.trim(),
    data: {
      totals: totals.rows[0],
      byCategory: byCategory.rows,
      topSenders: topSenders.rows,
      missed: missed.rows,
      vsPreviousWeek: delta,
    },
  };
}