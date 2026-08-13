import { pool } from "../db/connection.js";

/**
 * Get or create the thread row for a given email
 * Aggregates thread-level metadata from all emails in the thread
 */
export async function upsertThreadFromEmail(emailId) {
  // Get the email
  const emailResult = await pool.query(
    `SELECT * FROM pulse_emails WHERE id = $1`,
    [emailId]
  );

  if (emailResult.rows.length === 0) {
    throw new Error("Email not found");
  }

  const email = emailResult.rows[0];
  const { account_id, thread_id: gmailThreadId } = email;

  // Get all emails in this thread
  const threadEmails = await pool.query(
    `SELECT id, from_email, from_name, subject, received_at,
            is_read, has_attachments, ai_priority, ai_category,
            ai_action_needed, extracted_tasks, extracted_events
     FROM pulse_emails
     WHERE account_id = $1 AND thread_id = $2
     ORDER BY received_at ASC`,
    [account_id, gmailThreadId]
  );

  const emails = threadEmails.rows;
  const firstEmail = emails[0];
  const latestEmail = emails[emails.length - 1];

  // Aggregate metadata
  const participants = [...new Set(emails.map((e) => e.from_email).filter(Boolean))];
  const unreadCount = emails.filter((e) => !e.is_read).length;
  const hasAttachments = emails.some((e) => e.has_attachments);

  // Aggregate tasks + events (flatten from all messages)
  const allTasks = emails.flatMap((e) => e.extracted_tasks || []);
  const allEvents = emails.flatMap((e) => e.extracted_events || []);

  // Priority: take the highest of any message in thread
  const priorityRank = { urgent: 1, high: 2, normal: 3, low: 4, promotional: 5 };
  const highestPriority = emails
    .filter((e) => e.ai_priority)
    .sort((a, b) => (priorityRank[a.ai_priority] || 6) - (priorityRank[b.ai_priority] || 6))[0]
    ?.ai_priority || "normal";

  // Category: use most common
  const categoryCounts = {};
  emails.forEach((e) => {
    if (e.ai_category) {
      categoryCounts[e.ai_category] = (categoryCounts[e.ai_category] || 0) + 1;
    }
  });
  const topCategory = Object.entries(categoryCounts)
    .sort((a, b) => b[1] - a[1])[0]?.[0] || "other";

  // Action needed: true if any message needs action
  const actionNeeded = emails.some((e) => e.ai_action_needed === true);

  // Upsert thread
  const upsertResult = await pool.query(
    `INSERT INTO pulse_threads (
      account_id, gmail_thread_id, subject, participants,
      message_count, unread_count, has_attachments,
      first_email_at, last_email_at, latest_email_id,
      ai_category, ai_priority, ai_action_needed,
      all_tasks, all_events
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::jsonb, $15::jsonb)
    ON CONFLICT (account_id, gmail_thread_id) DO UPDATE
      SET subject = EXCLUDED.subject,
          participants = EXCLUDED.participants,
          message_count = EXCLUDED.message_count,
          unread_count = EXCLUDED.unread_count,
          has_attachments = EXCLUDED.has_attachments,
          last_email_at = EXCLUDED.last_email_at,
          latest_email_id = EXCLUDED.latest_email_id,
          ai_category = EXCLUDED.ai_category,
          ai_priority = EXCLUDED.ai_priority,
          ai_action_needed = EXCLUDED.ai_action_needed,
          all_tasks = EXCLUDED.all_tasks,
          all_events = EXCLUDED.all_events,
          updated_at = NOW()
    RETURNING id`,
    [
      account_id,
      gmailThreadId,
      firstEmail.subject,
      participants,
      emails.length,
      unreadCount,
      hasAttachments,
      firstEmail.received_at,
      latestEmail.received_at,
      latestEmail.id,
      topCategory,
      highestPriority,
      actionNeeded,
      JSON.stringify(allTasks),
      JSON.stringify(allEvents),
    ]
  );

  const pulseThreadId = upsertResult.rows[0].id;

  // Link ALL emails in this thread to this pulse_thread_id
  await pool.query(
    `UPDATE pulse_emails
     SET pulse_thread_id = $1
     WHERE account_id = $2 AND thread_id = $3`,
    [pulseThreadId, account_id, gmailThreadId]
  );

  return {
    pulseThreadId,
    messageCount: emails.length,
    unreadCount,
    priority: highestPriority,
  };
}

/**
 * Get thread with all its emails
 */
export async function getThreadWithEmails(pulseThreadId) {
  const threadResult = await pool.query(
    `SELECT * FROM pulse_threads WHERE id = $1`,
    [pulseThreadId]
  );

  if (threadResult.rows.length === 0) {
    throw new Error("Thread not found");
  }

  const emailsResult = await pool.query(
    `SELECT e.id, e.from_email, e.from_name, e.to_emails, e.subject, e.snippet,
            e.body_text, e.body_html, e.body_cleaned, e.received_at, e.is_read,
            e.ai_summary, e.ai_priority, e.ai_category, e.ai_sentiment,
            e.ai_action_needed, e.ai_reply_draft, e.ai_model_used,
            e.extracted_tasks, e.extracted_events, e.extracted_amounts,
            e.has_attachments, e.is_automated, e.detected_language,
            e.replied_at, e.message_id_header,
            e.linked_task_ids, e.linked_event_ids,
            e.linked_finance_ids, e.linked_subscription_ids,
            e.linked_trip_ids, e.linked_person_ids,
            e.matched_topic_ids,
            COALESCE(
              (SELECT array_agg(t.topic ORDER BY t.topic)
               FROM pulse_topics t
               WHERE t.id = ANY(e.matched_topic_ids)),
              '{}'::text[]
            ) as matched_topic_names,
            EXISTS(
              SELECT 1 FROM hub_items h
              WHERE h.section = 'people'
                AND h.type = 'person'
                AND h.status = 'active'
                AND LOWER(h.details->'contact'->>'email') = LOWER(e.from_email)
            ) as sender_exists_in_daybook,
            COALESCE(
              (SELECT jsonb_agg(
                 jsonb_build_object(
                   'id', a.id,
                   'filename', a.filename,
                   'mime_type', a.mime_type,
                   'size_bytes', a.size_bytes
                 )
                 ORDER BY a.id
               )
               FROM pulse_attachments a
               WHERE a.email_id = e.id),
              '[]'::jsonb
            ) as attachments
     FROM pulse_emails e
     WHERE e.pulse_thread_id = $1
     ORDER BY e.received_at ASC`,
    [pulseThreadId]
  );

  return {
    thread: threadResult.rows[0],
    emails: emailsResult.rows,
  };
}

/**
 * Rebuild thread AI summary using thread context
 * Called when a new email arrives in an existing thread
 */
export async function regenerateThreadSummary(pulseThreadId) {
  const { rawChat } = await import("./aiProvider.js");
  const { withTracking } = await import("../utils/aiUsageTracker.js");

  const { thread, emails } = await getThreadWithEmails(pulseThreadId);

  if (emails.length === 0) {
    return { skipped: true, reason: "No emails" };
  }

  // Skip if only rule-based emails (nothing worth summarizing)
  const nonRuleBased = emails.filter((e) => e.ai_model_used !== "rule-based");
  if (nonRuleBased.length === 0) {
    // Use the last rule-based summary
    await pool.query(
      `UPDATE pulse_threads
       SET ai_summary = $1, ai_last_processed = NOW()
       WHERE id = $2`,
      [emails[emails.length - 1].ai_summary || "", pulseThreadId]
    );
    return { skipped: true, reason: "Rule-based only" };
  }

  // If single email thread, just use its summary
  if (emails.length === 1) {
    await pool.query(
      `UPDATE pulse_threads
       SET ai_summary = $1, ai_last_processed = NOW()
       WHERE id = $2`,
      [emails[0].ai_summary || "", pulseThreadId]
    );
    return { threadId: pulseThreadId, singleMessage: true };
  }

  // Multi-message thread: send condensed history to AI
  const messagesText = emails
    .map((e, i) => {
      const from = e.from_name || e.from_email;
      const date = new Date(e.received_at).toISOString().slice(0, 10);
      const body = (e.body_cleaned || e.body_text || e.snippet || "").slice(0, 800);
      return `[Message ${i + 1}] From: ${from} · ${date}\n${body}`;
    })
    .join("\n\n---\n\n");

  const prompt = [
    {
      role: "system",
      content: `You summarize email threads.
Return valid JSON only:
{
  "summary": "2-4 sentence summary of the whole conversation and its current state",
  "current_status": "brief note on where the thread stands right now",
  "action_needed": true|false,
  "next_step": "what should the recipient do next, or null"
}
No markdown, no explanation.`,
    },
    {
      role: "user",
      content: `Summarize this email thread (${emails.length} messages):\n\n${messagesText}`,
    },
  ];

  const result = await withTracking("thread_summary", "pulse", () =>
    rawChat(prompt, {
      temperature: 0.3,
      maxTokens: 500,
      json: true,
      optional: true,
    })
  );

  let parsed;
  try {
    parsed = JSON.parse(result.content);
  } catch {
    parsed = { summary: "", current_status: "", action_needed: false, next_step: null };
  }

  await pool.query(
    `UPDATE pulse_threads
     SET ai_summary = $1,
         ai_action_needed = $2,
         ai_last_processed = NOW()
     WHERE id = $3`,
    [
      parsed.summary || "",
      Boolean(parsed.action_needed),
      pulseThreadId,
    ]
  );

  return {
    threadId: pulseThreadId,
    summary: parsed.summary,
    messageCount: emails.length,
  };
}

/**
 * Backfill: group existing emails into threads (non-destructive)
 */
export async function backfillThreads({ limit = 1000 } = {}) {
  // Find distinct (account_id, thread_id) pairs not yet in pulse_threads
  const distinctThreads = await pool.query(
    `SELECT DISTINCT e.account_id, e.thread_id
     FROM pulse_emails e
     LEFT JOIN pulse_threads pt
       ON pt.account_id = e.account_id AND pt.gmail_thread_id = e.thread_id
     WHERE pt.id IS NULL
       AND e.thread_id IS NOT NULL
     LIMIT $1`,
    [limit]
  );

  let created = 0;
  let updated = 0;

  for (const { account_id, thread_id } of distinctThreads.rows) {
    // Get first email of this thread
    const firstEmail = await pool.query(
      `SELECT id FROM pulse_emails
       WHERE account_id = $1 AND thread_id = $2
       ORDER BY received_at ASC LIMIT 1`,
      [account_id, thread_id]
    );

    if (firstEmail.rows.length > 0) {
      try {
        await upsertThreadFromEmail(firstEmail.rows[0].id);
        created++;
      } catch (err) {
        console.error(`Backfill error for thread ${thread_id}:`, err.message);
      }
    }
  }

  // Also refresh existing threads (in case new emails came in)
  const existingThreads = await pool.query(
    `SELECT id, account_id, gmail_thread_id FROM pulse_threads LIMIT $1`,
    [limit]
  );

  for (const t of existingThreads.rows) {
    const anyEmail = await pool.query(
      `SELECT id FROM pulse_emails
       WHERE account_id = $1 AND thread_id = $2
       ORDER BY received_at DESC LIMIT 1`,
      [t.account_id, t.gmail_thread_id]
    );
    if (anyEmail.rows.length > 0) {
      try {
        await upsertThreadFromEmail(anyEmail.rows[0].id);
        updated++;
      } catch (err) {
        console.error(`Update thread ${t.id} failed:`, err.message);
      }
    }
  }

  return { created, updated };
}