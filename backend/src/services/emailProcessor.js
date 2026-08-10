import { pool } from "../db/connection.js";
import { rawChat } from "./aiProvider.js";
import { withTracking } from "../utils/aiUsageTracker.js";
import { generateAutoSummary } from "../utils/senderClassifier.js";
import { regenerateThreadSummary, upsertThreadFromEmail } from "./threadService.js";

/**
 * Truncate long email bodies to fit context comfortably
 */
function prepareEmailText(email, maxChars = 6000) {
  // Prefer cleaned body, fall back to raw text, then snippet
  const bodyToUse =
    email.body_cleaned ||
    email.body_text ||
    email.snippet ||
    "";

  const parts = [
    `From: ${email.from_name || ""} <${email.from_email}>`,
    `Subject: ${email.subject || "(no subject)"}`,
    `Date: ${new Date(email.received_at).toISOString()}`,
    ``,
    bodyToUse.slice(0, maxChars),
  ];
  return parts.join("\n");
}

/**
 * Master prompt: extract everything in one AI call
 * Cheaper and faster than multiple calls
 */
function buildMasterPrompt(emailText) {
  return [
    {
      role: "system",
      content: `You are an email intelligence assistant.
You analyze one email and return structured JSON with:

- summary: 2-3 sentence plain-language summary
- category: one of [work, personal, finance, travel, promotional, urgent, social, newsletter, security, other]
- priority: one of [urgent, high, normal, low, promotional]
- sentiment: one of [positive, neutral, needs_attention, negative]
- action_needed: true or false
- reply_draft: a suggested reply (empty string if no reply needed)
- tasks: array of { title, due_date (YYYY-MM-DD or null), priority (high/medium/low) }
- events: array of { title, date (YYYY-MM-DD), time (HH:MM 24h or null), location (or null) }
- amounts: array of { amount (number), currency (3-letter code), context (short string) }

Rules:
- Priority "urgent": deadline within 24 hours OR explicit urgent language
- Priority "promotional": ads, marketing, newsletters
- Only include tasks that are actionable for the recipient
- Only include events with a clear date
- Reply_draft: keep under 4 sentences, no "Dear" or signature
- Return ONLY valid JSON. No markdown, no explanation.`,
    },
    {
      role: "user",
      content: `Analyze this email:\n\n${emailText}`,
    },
  ];
}

/**
 * Process a single email through AI
 */
export async function processEmail(emailId) {
  // Fetch email
  const result = await pool.query(
    `SELECT * FROM pulse_emails WHERE id = $1`,
    [emailId]
  );
  if (result.rows.length === 0) {
    throw new Error(`Email ${emailId} not found`);
  }

  const email = result.rows[0];

  // Skip if already processed
  if (email.ai_processed_at) {
    return { skipped: true, reason: "Already processed" };
  }
    // Skip if it's our own sent message
  if (email.ai_model_used === "self-sent") {
    return { skipped: true, reason: "Own sent message" };
  }

  // Skip AI for auto-classified emails (newsletters, marketing, etc.)
  if (email.skipped_ai) {
    const autoSummary = generateAutoSummary({
      fromName: email.from_name,
      fromEmail: email.from_email,
      subject: email.subject,
      reason: email.skip_reason,
    });

    // Determine priority from skip reason
    let priority = "low";
    if (email.skip_reason?.includes("promo") ||
        email.skip_reason?.includes("marketing")) {
      priority = "promotional";
    }

    await pool.query(
      `UPDATE pulse_emails
       SET ai_summary = $1,
           ai_category = 'promotional',
           ai_priority = $2,
           ai_sentiment = 'neutral',
           ai_action_needed = FALSE,
           ai_processed_at = NOW(),
           ai_model_used = 'rule-based',
           extracted_tasks = '[]'::jsonb,
           extracted_events = '[]'::jsonb,
           extracted_amounts = '[]'::jsonb
       WHERE id = $3`,
      [autoSummary, priority, emailId]
    );

    // Update thread aggregation for skipped email too
    try {
      const emailRow = await pool.query(
        `SELECT pulse_thread_id FROM pulse_emails WHERE id = $1`,
        [emailId]
      );
      if (emailRow.rows[0]?.pulse_thread_id) {
        await upsertThreadFromEmail(emailId);
      }
    } catch (err) {
      console.error("Thread refresh (skipped) failed:", err.message);
    }

    return {
      emailId,
      skipped: true,
      reason: `auto-classified: ${email.skip_reason}`,
      summary: autoSummary,
      priority,
      tokensSaved: Math.ceil((email.body_cleaned || email.body_text || "").length / 4),
    };
  }

  const emailText = prepareEmailText(email);
  const messages = buildMasterPrompt(emailText);

  // Call AI with tracking
  const aiResult = await withTracking("email_process", "pulse", () =>
    rawChat(messages, {
      temperature: 0.2,
      maxTokens: 1500,
      json: true,
    })
  );

  // Parse response
  let parsed;
  try {
    parsed = JSON.parse(aiResult.content);
  } catch (err) {
    throw new Error(`AI returned invalid JSON: ${err.message}`);
  }

  // Sanitize + defaults
  const summary = String(parsed.summary || "").trim();
  const category = String(parsed.category || "other").toLowerCase();
  const priority = String(parsed.priority || "normal").toLowerCase();
  const sentiment = String(parsed.sentiment || "neutral").toLowerCase();
  const actionNeeded = Boolean(parsed.action_needed);
  const replyDraft = String(parsed.reply_draft || "").trim();
  const tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
  const events = Array.isArray(parsed.events) ? parsed.events : [];
  const amounts = Array.isArray(parsed.amounts) ? parsed.amounts : [];

  // Update email row
  await pool.query(
    `UPDATE pulse_emails
     SET ai_summary = $1,
         ai_category = $2,
         ai_priority = $3,
         ai_sentiment = $4,
         ai_action_needed = $5,
         ai_reply_draft = $6,
         ai_processed_at = NOW(),
         ai_model_used = $7,
         extracted_tasks = $8,
         extracted_events = $9,
         extracted_amounts = $10
     WHERE id = $11`,
    [
      summary,
      category,
      priority,
      sentiment,
      actionNeeded,
      replyDraft,
      aiResult.model,
      JSON.stringify(tasks),
      JSON.stringify(events),
      JSON.stringify(amounts),
      emailId,
    ]
  );

  // Update thread aggregation now that AI results are in
  try {
    const emailRow = await pool.query(
      `SELECT pulse_thread_id FROM pulse_emails WHERE id = $1`,
      [emailId]
    );
    const pulseThreadId = emailRow.rows[0]?.pulse_thread_id;
    if (pulseThreadId) {
      await upsertThreadFromEmail(emailId);
      // Regenerate thread summary if multi-message
      const countCheck = await pool.query(
        `SELECT message_count FROM pulse_threads WHERE id = $1`,
        [pulseThreadId]
      );
     
        await regenerateThreadSummary(pulseThreadId);
      
    }
  } catch (err) {
    console.error("Thread refresh after processing failed:", err.message);
  }

  return {
    emailId,
    summary,
    category,
    priority,
    sentiment,
    actionNeeded,
    replyDraft,
    tasks,
    events,
    amounts,
    usage: aiResult.usage,
  };
}

/**
 * Process all unprocessed emails
 */
export async function processAllPending({ limit = 20 } = {}) {
  const result = await pool.query(
    `SELECT id FROM pulse_emails
     WHERE ai_processed_at IS NULL
     ORDER BY received_at DESC
     LIMIT $1`,
    [limit]
  );

  const results = [];
  for (const row of result.rows) {
    try {
      const r = await processEmail(row.id);
      results.push({ id: row.id, success: true, ...r });
    } catch (err) {
      console.error(`Failed to process email ${row.id}:`, err.message);
      results.push({ id: row.id, success: false, error: err.message });
    }
  }

  return {
    total: result.rows.length,
    succeeded: results.filter((r) => r.success).length,
    failed: results.filter((r) => !r.success).length,
    results,
  };
}

/**
 * Re-process an email (force, even if already processed)
 */
export async function reprocessEmail(emailId) {
  await pool.query(
    `UPDATE pulse_emails SET ai_processed_at = NULL WHERE id = $1`,
    [emailId]
  );
  return processEmail(emailId);
}