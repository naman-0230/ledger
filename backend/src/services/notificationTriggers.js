import { pool } from "../db/connection.js";
import { sendPush } from "./pushService.js";

/**
 * When auto-sync processes new emails, check which ones warrant a notification.
 * Groups if 2+ urgent within 5 min window.
 */
export async function notifyNewEmails(newlyProcessedEmailIds = []) {
  if (newlyProcessedEmailIds.length === 0) return { notified: 0 };

  // Load per-priority settings
  const prefsResult = await pool.query(
    `SELECT key, value FROM pulse_settings
     WHERE key LIKE 'notify_priority_%'`
  );
  const priorityEnabled = {};
  for (const row of prefsResult.rows) {
    const priority = row.key.replace("notify_priority_", "");
    priorityEnabled[priority] = row.value === true;
  }

  // Get info about newly processed emails
  const emails = await pool.query(
    `SELECT e.id, e.subject, e.ai_priority, e.ai_action_needed, e.ai_summary,
            e.from_email, e.from_name, e.pulse_thread_id,
            acc.email_address as recipient_account
     FROM pulse_emails e
     LEFT JOIN pulse_accounts acc ON acc.id = e.account_id
     WHERE e.id = ANY($1)`,
    [newlyProcessedEmailIds]
  );

  // Filter by per-priority settings
  const notifiable = emails.rows.filter((e) => {
    const p = e.ai_priority || "normal";
    return priorityEnabled[p] === true;
  });

  if (notifiable.length === 0) return { notified: 0 };

  // Grouping check
  const groupWindowResult = await pool.query(
    `SELECT value FROM pulse_settings WHERE key = 'notify_group_window_minutes'`
  );
  const groupWindowMin = parseInt(groupWindowResult.rows[0]?.value || 5, 10);

  const recentNotifs = await pool.query(
    `SELECT COUNT(*) as count
     FROM pulse_notification_log
     WHERE trigger_type IN ('urgent_email', 'high_action', 'priority_notify', 'grouped')
       AND created_at > NOW() - INTERVAL '${groupWindowMin} minutes'`
  );

  const recentCount = parseInt(recentNotifs.rows[0].count, 10);
  const totalNow = notifiable.length;

  // Priority emoji + label
  const priorityMeta = {
    urgent: { emoji: "🔴", label: "Urgent" },
    high: { emoji: "🟠", label: "High priority" },
    normal: { emoji: "📧", label: "New email" },
    low: { emoji: "🔵", label: "Low priority" },
    promotional: { emoji: "🏷️", label: "Promotional" },
  };

  // Single notification path
  if (totalNow === 1 && recentCount === 0) {
    const e = notifiable[0];
    const meta = priorityMeta[e.ai_priority] || priorityMeta.normal;
    const title = `${meta.emoji} ${meta.label} from ${e.from_name || e.from_email}`;
    const bodyParts = [];
    if (e.subject) bodyParts.push(`"${e.subject}"`);
    if (e.ai_summary) bodyParts.push(e.ai_summary.slice(0, 120));
    if (e.recipient_account) bodyParts.push(`→ ${e.recipient_account}`);
    const body = bodyParts.join("\n");

    return sendPush({
      triggerType: `priority_${e.ai_priority}`,
      title,
      body,
      url: e.pulse_thread_id ? `/thread/${e.pulse_thread_id}` : "/inbox",
      tag: `email-${e.id}`,
      requireInteraction: e.ai_priority === "urgent",
      actions: [
        { action: "open", title: "Open" },
        { action: "snooze", title: "Snooze 2h" },
      ],
      emailId: e.id,
      threadId: e.pulse_thread_id,
    });
  }

  // Grouped notification
  const title = `📬 ${totalNow + recentCount} new email${totalNow + recentCount === 1 ? "" : "s"}`;
  const bodyLines = notifiable.slice(0, 3).map((e) => {
    const meta = priorityMeta[e.ai_priority] || priorityMeta.normal;
    const who = e.from_name || e.from_email;
    return `${meta.emoji} ${who}: ${e.subject || "(no subject)"}`;
  });
  if (notifiable.length > 3) bodyLines.push(`+ ${notifiable.length - 3} more`);

  return sendPush({
    triggerType: "grouped",
    title,
    body: bodyLines.join("\n"),
    url: "/inbox",
    tag: "grouped-emails",
    actions: [{ action: "open", title: "Open inbox" }],
  });
}

/**
 * Notify about snoozed emails that just resurfaced
 */
export async function notifyResurfaced() {
  const resurfaced = await pool.query(
    `SELECT id, subject, ai_priority
     FROM pulse_threads
     WHERE resurfaced_at IS NOT NULL
       AND resurfaced_at > NOW() - INTERVAL '15 minutes'
     LIMIT 10`
  );

  if (resurfaced.rows.length === 0) return { notified: 0 };

  const count = resurfaced.rows.length;
  const title =
    count === 1
      ? `⏰ Snoozed thread is back`
      : `⏰ ${count} snoozed threads back`;
  const body =
    count === 1
      ? resurfaced.rows[0].subject
      : resurfaced.rows.map((r) => `• ${r.subject}`).slice(0, 3).join("\n");

  return sendPush({
    triggerType: "snooze_resurface",
    title,
    body,
    url: "/inbox",
    tag: "resurfaced",
  });
}

/**
 * Notify about bills due tomorrow
 */
export async function notifyBillsDue() {
  const bills = await pool.query(
    `SELECT id, subject, extracted_amounts
     FROM pulse_emails
     WHERE (extracted_amounts->'finance'->>'due_date')::DATE = CURRENT_DATE + INTERVAL '1 day'
       AND cardinality(linked_finance_ids) = 0
       AND is_archived = FALSE`
  );

  if (bills.rows.length === 0) return { notified: 0 };

  const count = bills.rows.length;
  const title = `💰 ${count} bill${count === 1 ? "" : "s"} due tomorrow`;
  const bodyLines = bills.rows.slice(0, 3).map((b) => {
    const fin = b.extracted_amounts?.finance;
    const amt = fin?.amount || "";
    const cur = fin?.currency || "";
    const merchant = fin?.merchant || b.subject;
    return `• ${merchant} — ${cur}${amt}`;
  });

  return sendPush({
    triggerType: "bill_due",
    title,
    body: bodyLines.join("\n"),
    url: "/inbox?category=finance",
    tag: "bills-due-tomorrow",
  });
}

/**
 * Notify about digest generation
 */
export async function notifyDigest(digestType, digest) {
  const triggerType =
    digestType === "evening" ? "evening_digest" : "morning_digest";

  const { pool } = await import("../db/connection.js");
  
  // Get user's timezone for "today" check
  const tzResult = await pool.query(
    `SELECT value FROM pulse_settings WHERE key = 'user_timezone'`
  );
  const tz = tzResult.rows[0]?.value || "UTC";

  const localDateFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const todayLocal = localDateFmt.format(new Date());

  // Prevent duplicate: check if already sent today (in user's timezone)
  const alreadySent = await pool.query(
    `SELECT id FROM pulse_notification_log
     WHERE trigger_type = $1
       AND (created_at AT TIME ZONE $2)::date = $3::date
     LIMIT 1`,
    [triggerType, tz, todayLocal]
  );

  if (alreadySent.rows.length > 0) {
    return { sent: 0, skipped: "already_sent_today" };
  }

  const title =
    digestType === "evening" ? "🌙 Evening wrap-up" : "☀️ Morning briefing";
  const body = (digest.summary || "").slice(0, 200);

  return sendPush({
    triggerType,
    title,
    body,
    url: "/",
    tag: `digest-${digestType}`,
  });
}