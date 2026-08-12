import { pool } from "../db/connection.js";
import { rawChat } from "./aiProvider.js";
import { withTracking } from "../utils/aiUsageTracker.js";
import { generateAutoSummary } from "../utils/senderClassifier.js";
import { regenerateThreadSummary, upsertThreadFromEmail } from "./threadService.js";
import { applyRules } from "./rulesEngine.js";
import { lookupPersonContext, findRelevantTopics, bumpTopicHit } from "./memoryService.js";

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
function buildMasterPrompt(emailText, memoryLines = []) {
  const memorySection = memoryLines.length > 0
    ? `\n\nKnown context about this email (user's memory):\n${memoryLines.join("\n")}\n\nUse this context to inform priority and category. Sender being a known person often means higher priority.\n`
    : "";

  return [
    {
      role: "system",
      content: `You are an email intelligence assistant.${memorySection}
You analyze one email and return structured JSON with these fields:

- summary: 2-3 sentence plain-language summary
- category: one of [work, personal, finance, travel, promotional, urgent, social, newsletter, security, other]
- priority: one of [urgent, high, normal, low, promotional]
- sentiment: one of [positive, neutral, needs_attention, negative]
- action_needed: true or false
- reply_draft: a suggested reply (empty string if no reply needed)
- tasks: array of { title, due_date (YYYY-MM-DD or null), priority (high/medium/low) }
- events: array of { title, date (YYYY-MM-DD), time (HH:MM 24h or null), location (or null) }
- amounts: array of { amount (number), currency (3-letter code), context (short string) }

- finance: object or null. If email is about a bill, payment, receipt, refund:
  { type: "bill"|"receipt"|"refund"|"transfer", amount: number, currency: "INR"|"USD"|etc,
    merchant: "vendor name", due_date: "YYYY-MM-DD or null", category_hint: "Utilities"|"Shopping"|"Food"|"Travel"|"Other" }

- subscription: object or null. If email is about a recurring subscription:
  { service_name: "Netflix", amount: number, currency: "INR"|"USD",
    renewal_date: "YYYY-MM-DD or null", cadence: "monthly"|"yearly"|"weekly"|"other" }

- travel: object or null. If email is a travel booking/confirmation:
  { type: "flight"|"train"|"hotel"|"bus"|"cab"|"other",
    booking_ref: "PNR or ref number or null",
    from_location: "string or null", to_location: "string or null",
    depart_date: "YYYY-MM-DD or null", depart_time: "HH:MM or null",
    arrive_date: "YYYY-MM-DD or null", arrive_time: "HH:MM or null",
    provider: "IndiGo, Marriott, etc" }

Rules:
- Priority "urgent": deadline within 24 hours OR explicit urgent language
- Priority "promotional": ads, marketing, newsletters
- Only include tasks that are actionable for the recipient
- Only extract finance data for REAL bills/receipts (not ads promising discounts)
- Only extract subscription for confirmed active subscriptions
- Only extract travel for real bookings with actual dates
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

    // ── APPLY USER RULES FIRST (before AI) ──
  const ruleResult = await applyRules({
    fromEmail: email.from_email,
    subject: email.subject,
    labels: email.labels,
  });

  if (ruleResult.matched && ruleResult.actions.skip_ai) {
    // Rule says skip AI entirely
    const actions = ruleResult.actions;
    await pool.query(
      `UPDATE pulse_emails
       SET ai_summary = $1,
           ai_category = $2,
           ai_priority = $3,
           ai_sentiment = 'neutral',
           ai_action_needed = FALSE,
           ai_processed_at = NOW(),
           ai_model_used = 'user-rule',
           is_archived = COALESCE($4, is_archived)
       WHERE id = $5`,
      [
        `Auto-handled by rule (${ruleResult.rule.match_pattern})`,
        actions.set_category || "other",
        actions.set_priority || "low",
        actions.auto_archive,
        emailId,
      ]
    );

    return {
      emailId,
      skipped: true,
      reason: `Matched user rule: ${ruleResult.rule.match_pattern}`,
      byRule: true,
    };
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

  // ── FETCH MEMORY CONTEXT ──
  const personContext = await lookupPersonContext(email.from_email);
  const relevantTopics = await findRelevantTopics(
    (email.body_cleaned || email.body_text || email.snippet || "") +
    " " + (email.subject || "")
  );

  // Bump topic hit counters + collect matched topic IDs
  const matchedTopicIds = [];
  for (const t of relevantTopics) {
    if (t.source === "pulse_topic") {
      await bumpTopicHit(t.id);
      matchedTopicIds.push(t.id);
    }
  }

  // Build memory injection
  const memoryLines = [];
  if (personContext) memoryLines.push(`- ${personContext}`);
  for (const t of relevantTopics) memoryLines.push(`- ${t.text}`);

  const messages = buildMasterPrompt(emailText, memoryLines);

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
    // Structured extractions (nullable objects)
  const financeData = parsed.finance || null;
  const subscriptionData = parsed.subscription || null;
  const travelData = parsed.travel || null;

  // Merge finance/subscription/travel into extracted_amounts as structured JSONB
  const enrichedAmounts = {
    amounts,
    finance: financeData,
    subscription: subscriptionData,
    travel: travelData,
  };

  // If rule matched but didn't skip AI, apply its overrides
  let finalPriority = priority;
  let finalCategory = category;
  let finalTags = [];
  if (ruleResult.matched && !ruleResult.actions.skip_ai) {
    if (ruleResult.actions.set_priority) finalPriority = ruleResult.actions.set_priority;
    if (ruleResult.actions.set_category) finalCategory = ruleResult.actions.set_category;
    if (ruleResult.actions.add_tags?.length) finalTags = ruleResult.actions.add_tags;
  }

  // Also apply topic priority boost if AI didn't already mark urgent
  // Apply topic priority boost: promote if current is lower than boost target
  const priorityRank = { urgent: 5, high: 4, normal: 3, low: 2, promotional: 1 };
  for (const t of relevantTopics) {
    if (t.priorityBoost) {
      const currentRank = priorityRank[finalPriority] || 3;
      const boostRank = priorityRank[t.priorityBoost] || 3;
      if (boostRank > currentRank) {
        finalPriority = t.priorityBoost;
      }
    }
  }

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
         extracted_amounts = $10,
         matched_topic_ids = $11
     WHERE id = $12`,
    [
      summary,
      finalCategory,
      finalPriority,
      sentiment,
      actionNeeded,
      replyDraft,
      aiResult.model,
      JSON.stringify(tasks),
      JSON.stringify(events),
      JSON.stringify(enrichedAmounts),
      matchedTopicIds,
      emailId,
    ]
  );

  // Auto-push tasks to Daybook if setting is on
  try {
    const settingResult = await pool.query(
      `SELECT value FROM pulse_settings WHERE key = 'auto_push_tasks' LIMIT 1`
    );
    const autoPushEnabled = settingResult.rows[0]?.value === true;
    if (autoPushEnabled && tasks.length > 0) {
      const { pushEmailToDaybook } = await import("./daybookBridge.js");
      await pushEmailToDaybook(emailId);
    }
  } catch (err) {
    console.error("Auto-push tasks failed:", err.message);
  }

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
    category: finalCategory,
    priority: finalPriority,
    sentiment,
    actionNeeded,
    replyDraft,
    tasks,
    events,
    amounts,
    finance: financeData,
    subscription: subscriptionData,
    travel: travelData,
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