import { pool } from "../db/connection.js";
import { rawChat } from "./aiProvider.js";
import { withTracking } from "../utils/aiUsageTracker.js";

/**
 * Get emails for a specific date (defaults to today)
 */
async function getEmailsForDate(date) {
  const result = await pool.query(
    `SELECT id, from_name, from_email, subject, snippet,
            ai_summary, ai_category, ai_priority, ai_action_needed,
            extracted_tasks, extracted_events, received_at
     FROM pulse_emails
     WHERE received_at::date = $1::date
       AND is_archived = FALSE
       AND ai_processed_at IS NOT NULL
     ORDER BY
       CASE ai_priority
         WHEN 'urgent' THEN 1
         WHEN 'high' THEN 2
         WHEN 'normal' THEN 3
         WHEN 'low' THEN 4
         WHEN 'promotional' THEN 5
         ELSE 6
       END,
       received_at DESC`,
    [date]
  );
  return result.rows;
}

/**
 * Bucket emails by priority + category
 */
function bucketEmails(emails) {
  const buckets = {
    urgent: [],
    high: [],
    normal: [],
    low: [],
    promotional: [],
  };
  const byCategory = {};

  for (const e of emails) {
    const p = e.ai_priority || "normal";
    if (buckets[p]) buckets[p].push(e);

    const c = e.ai_category || "other";
    if (!byCategory[c]) byCategory[c] = [];
    byCategory[c].push(e);
  }

  return { buckets, byCategory };
}

/**
 * Build a concise data payload for AI to write the digest summary
 */
function buildDigestContext(emails, buckets, byCategory) {
  const summarize = (list) =>
    list.map((e) => ({
      from: e.from_name || e.from_email,
      subject: e.subject,
      summary: e.ai_summary,
      action_needed: e.ai_action_needed,
    }));

  return {
    total: emails.length,
    counts: {
      urgent: buckets.urgent.length,
      high: buckets.high.length,
      normal: buckets.normal.length,
      low: buckets.low.length,
      promotional: buckets.promotional.length,
    },
    urgent_items: summarize(buckets.urgent).slice(0, 5),
    high_items: summarize(buckets.high).slice(0, 5),
    categories: Object.fromEntries(
      Object.entries(byCategory).map(([k, v]) => [k, v.length])
    ),
    total_tasks: emails.reduce(
      (acc, e) => acc + (e.extracted_tasks?.length || 0),
      0
    ),
    total_events: emails.reduce(
      (acc, e) => acc + (e.extracted_events?.length || 0),
      0
    ),
  };
}

/**
 * Ask AI to write a natural-language digest overview
 */
async function generateDigestNarrative(context) {
  const messages = [
    {
      role: "system",
      content: `You write short, useful daily email briefings.
Style: 3-4 sentences, direct, warm but professional.
Highlight what needs attention today. Mention counts naturally.
No greeting. No sign-off. No filler. No emojis in the narrative.`,
    },
    {
      role: "user",
      content: `Write a briefing for this data:\n${JSON.stringify(context, null, 2)}`,
    },
  ];

  const result = await withTracking("digest_narrative", "pulse", () =>
    rawChat(messages, { temperature: 0.5, maxTokens: 300, optional: true })
  );

  return result.content.trim();
}

/**
 * Generate or fetch cached digest for a date
 */
export async function generateDigest(date = null, force = false) {
  const targetDate = date || new Date().toISOString().slice(0, 10);

  // Check cache
  if (!force) {
    const cached = await pool.query(
      `SELECT * FROM pulse_digests WHERE digest_date = $1 AND digest_type = 'daily'`,
      [targetDate]
    );
    if (cached.rows.length > 0) {
      // Check if any new emails arrived since digest was generated
      const cachedAt = cached.rows[0].created_at;
      const newSince = await pool.query(
        `SELECT COUNT(*) as count FROM pulse_emails
         WHERE received_at::date = $1
           AND ai_processed_at > $2`,
        [targetDate, cachedAt]
      );
      if (parseInt(newSince.rows[0].count, 10) === 0) {
        // No new emails since cache → return cached
        return { ...cached.rows[0], cached: true };
      }
      // Otherwise fall through to regenerate
    }
  }

  const emails = await getEmailsForDate(targetDate);

  if (emails.length === 0) {
    return {
      digest_date: targetDate,
      summary: "No emails today so far.",
      urgent_count: 0,
      important_count: 0,
      total_count: 0,
      data: { emails: [], buckets: {}, byCategory: {} },
      cached: false,
    };
  }

  const { buckets, byCategory } = bucketEmails(emails);
  const context = buildDigestContext(emails, buckets, byCategory);
  const narrative = await generateDigestNarrative(context);

  const importantCount = buckets.urgent.length + buckets.high.length;

  const dataPayload = {
    narrative,
    context,
    urgent: buckets.urgent.map((e) => ({
      id: e.id,
      from: e.from_name || e.from_email,
      subject: e.subject,
      summary: e.ai_summary,
    })),
    high: buckets.high.map((e) => ({
      id: e.id,
      from: e.from_name || e.from_email,
      subject: e.subject,
      summary: e.ai_summary,
    })),
    categories: byCategory,
  };

  // Upsert cache — use the composite unique index (digest_type, period_start)
  const upsert = await pool.query(
    `INSERT INTO pulse_digests (
       digest_type, digest_date, period_start, period_end,
       summary, urgent_count, important_count, total_count, data
     ) VALUES ('daily', $1, $1, $1, $2, $3, $4, $5, $6)
     ON CONFLICT (digest_type, period_start) DO UPDATE
       SET summary = EXCLUDED.summary,
           urgent_count = EXCLUDED.urgent_count,
           important_count = EXCLUDED.important_count,
           total_count = EXCLUDED.total_count,
           data = EXCLUDED.data,
           created_at = NOW()
     RETURNING *`,
    [
      targetDate,
      narrative,
      buckets.urgent.length,
      importantCount,
      emails.length,
      JSON.stringify(dataPayload),
    ]
  );

  return { ...upsert.rows[0], cached: false };
}