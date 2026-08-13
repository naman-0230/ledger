import { pool } from "../../db/connection.js";
import { rawChat } from "../aiProvider.js";
import { withTracking } from "../../utils/aiUsageTracker.js";

function getMonthRange(anchorDate) {
  const d = new Date(anchorDate);
  const start = new Date(d.getFullYear(), d.getMonth(), 1);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

export async function generateMonthlyDigest(anchorDate = null) {
  const anchor = anchorDate || new Date().toISOString().slice(0, 10);
  const { start, end } = getMonthRange(anchor);

  const totals = await pool.query(
    `SELECT
       COUNT(*) as total,
       COUNT(*) FILTER (WHERE ai_priority = 'urgent') as urgent,
       COUNT(*) FILTER (WHERE ai_priority = 'high') as high,
       COUNT(*) FILTER (WHERE is_automated = TRUE) as automated,
       COUNT(*) FILTER (WHERE replied_at IS NOT NULL) as replied,
       COUNT(*) FILTER (WHERE is_archived = TRUE) as archived,
       COUNT(DISTINCT from_email) as unique_senders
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
     LIMIT 10`,
    [start, end]
  );

  // Financial summary from extracted amounts
  const finance = await pool.query(
    `SELECT 
       SUM((extracted_amounts->'finance'->>'amount')::NUMERIC) as total_billed,
       COUNT(*) FILTER (WHERE extracted_amounts->'finance'->>'type' = 'bill') as bills,
       COUNT(*) FILTER (WHERE extracted_amounts->'finance'->>'type' = 'receipt') as receipts
     FROM pulse_emails
     WHERE received_at::date >= $1
       AND received_at::date <= $2
       AND extracted_amounts->'finance' IS NOT NULL
       AND extracted_amounts->'finance'::text != 'null'`,
    [start, end]
  );

  // Compare with previous month
  const prevStart = new Date(start);
  prevStart.setMonth(prevStart.getMonth() - 1);
  const prevEnd = new Date(prevStart.getFullYear(), prevStart.getMonth() + 1, 0);

  const prevTotals = await pool.query(
    `SELECT COUNT(*) as total FROM pulse_emails
     WHERE received_at::date >= $1 AND received_at::date <= $2`,
    [prevStart.toISOString().slice(0, 10), prevEnd.toISOString().slice(0, 10)]
  );

  const currentTotal = parseInt(totals.rows[0].total, 10);
  const prevTotal = parseInt(prevTotals.rows[0].total, 10);
  const delta = prevTotal > 0 ? Math.round(((currentTotal - prevTotal) / prevTotal) * 100) : 0;

  if (currentTotal === 0) {
    return {
      digest_type: "monthly",
      period_start: start,
      period_end: end,
      summary: `Quiet month (${start} to ${end}). No emails.`,
      data: { totals: totals.rows[0] },
    };
  }

  const context = {
    month: `${start} to ${end}`,
    totals: totals.rows[0],
    finance: finance.rows[0],
    top_categories: byCategory.rows.slice(0, 5),
    top_senders: topSenders.rows.slice(0, 5),
    vs_previous_month: `${delta > 0 ? "+" : ""}${delta}%`,
  };

  const messages = [
    {
      role: "system",
      content: `You write a monthly email review (5-7 sentences).
Cover: total volume, top senders, category patterns, financial activity, comparison with prior month.
Style: reflective, analytical, useful for personal review. No greeting.`,
    },
    {
      role: "user",
      content: `Monthly digest data:\n${JSON.stringify(context, null, 2)}`,
    },
  ];

  const result = await withTracking("monthly_digest", "pulse", () =>
    rawChat(messages, { temperature: 0.5, maxTokens: 500, optional: true })
  );

  return {
    digest_type: "monthly",
    period_start: start,
    period_end: end,
    summary: result.content.trim(),
    data: {
      totals: totals.rows[0],
      byCategory: byCategory.rows,
      topSenders: topSenders.rows,
      finance: finance.rows[0],
      vsPreviousMonth: delta,
    },
  };
}