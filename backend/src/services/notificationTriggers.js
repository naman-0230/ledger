import { pool } from "../db/connection.js";
import { sendPush } from "./pushService.js";

/**
 * When auto-sync processes new emails, check which ones warrant a notification.
 * Groups if 2+ urgent within 5 min window.
 */
export async function notifyNewEmails(newlyProcessedEmailIds = []) {
  if (newlyProcessedEmailIds.length === 0) return { notified: 0 };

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

  // Filter to notifiable
  const urgent = emails.rows.filter((e) => e.ai_priority === "urgent");
  const highAction = emails.rows.filter(
    (e) => e.ai_priority === "high" && e.ai_action_needed
  );

  const notifiable = [...urgent, ...highAction];
  if (notifiable.length === 0) return { notified: 0 };

  // Check if we've sent notifications in the last 5 min (grouping window)
  const groupWindowResult = await pool.query(
    `SELECT value FROM pulse_settings WHERE key = 'notify_group_window_minutes'`
  );
  const groupWindowMin = parseInt(groupWindowResult.rows[0]?.value || 5, 10);

  const recentNotifs = await pool.query(
    `SELECT COUNT(*) as count
     FROM pulse_notification_log
     WHERE trigger_type IN ('urgent_email', 'high_action', 'grouped')
       AND created_at > NOW() - INTERVAL '${groupWindowMin} minutes'`
  );

  const recentCount = parseInt(recentNotifs.rows[0].count, 10);
  const totalNow = notifiable.length;

  // Decide: single or grouped?
  if (totalNow === 1 && recentCount === 0) {
    // Single notification
    const e = notifiable[0];
    const isUrgent = e.ai_priority === "urgent";
    const emoji = isUrgent ? "🔴" : "🟠";
    const title = `${emoji} ${isUrgent ? "Urgent" : "Action needed"} from ${e.from_name || e.from_email}`;
    const bodyParts = [];
    if (e.subject) bodyParts.push(`"${e.subject}"`);
    if (e.ai_summary) bodyParts.push(e.ai_summary.slice(0, 120));
    if (e.recipient_account) bodyParts.push(`→ ${e.recipient_account}`);
    const body = bodyParts.join("\n");

    return sendPush({
      triggerType: isUrgent ? "urgent_email" : "high_action",
      title,
      body,
      url: e.pulse_thread_id ? `/thread/${e.pulse_thread_id}` : "/inbox",
      tag: `email-${e.id}`,
      requireInteraction: isUrgent,
      actions: [
        { action: "open", title: "Open" },
        { action: "snooze", title: "Snooze 2h" },
      ],
      emailId: e.id,
      threadId: e.pulse_thread_id,
    });
  } else {
    // Grouped
    const title = `📬 ${totalNow + recentCount} important email${totalNow + recentCount === 1 ? "" : "s"}`;
    const bodyLines = notifiable.slice(0, 3).map((e) => {
      const who = e.from_name || e.from_email;
      return `• ${who}: ${e.subject || "(no subject)"}`;
    });
    if (notifiable.length > 3) bodyLines.push(`+ ${notifiable.length - 3} more`);

    return sendPush({
      triggerType: "grouped",
      title,
      body: bodyLines.join("\n"),
      url: "/inbox?priority=urgent",
      tag: "grouped-urgent",
      actions: [{ action: "open", title: "Open inbox" }],
    });
  }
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