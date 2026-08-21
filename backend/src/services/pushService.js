import webpush from "web-push";
import { pool } from "../db/connection.js";

// Configure VAPID once
const VAPID_PUBLIC = process.env.VAPID_PUBLIC_KEY;
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY;
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || "mailto:you@example.com";

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
}

/**
 * Check if we're in DND period (Pulse-only — reads pulse_settings)
 */
async function isInDNDPeriod() {
  const settings = await pool.query(
    `SELECT key, value FROM pulse_settings 
     WHERE key IN ('notify_dnd_enabled', 'notify_dnd_start', 'notify_dnd_end', 'notify_manual_silence_until')`
  );
  const s = {};
  for (const row of settings.rows) s[row.key] = row.value;

  // Manual silence check
  if (s.notify_manual_silence_until) {
    const until = new Date(s.notify_manual_silence_until);
    if (until > new Date()) return { silenced: true, reason: "manual" };
  }

  // DND hours check
  if (s.notify_dnd_enabled !== true) return { silenced: false };

  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const start = s.notify_dnd_start || "22:00";
  const end = s.notify_dnd_end || "07:00";

  // Handle overnight window (e.g., 22:00 → 07:00)
  const overnight = start > end;
  if (overnight) {
    if (currentTime >= start || currentTime < end) {
      return { silenced: true, reason: "dnd_hours" };
    }
  } else {
    if (currentTime >= start && currentTime < end) {
      return { silenced: true, reason: "dnd_hours" };
    }
  }

  return { silenced: false };
}

/**
 * Check if a given notification type is enabled by user (Pulse-only — reads pulse_settings)
 */
async function isTypeEnabled(triggerType) {
  const map = {
    urgent_email: "notify_priority_urgent",
    high_action: "notify_priority_high",
    priority_urgent: "notify_priority_urgent",
    priority_high: "notify_priority_high",
    priority_normal: "notify_priority_normal",
    priority_low: "notify_priority_low",
    priority_promotional: "notify_priority_promotional",
    snooze_resurface: "notify_snooze_resurface",
    bill_due: "notify_bill_due",
    morning_digest: "notify_morning_digest",
    evening_digest: "notify_evening_digest",
    test: null,
    grouped: null, // grouped is filtered upstream in notifyNewEmails
  };

  const settingKey = map[triggerType];
  if (settingKey === null) return true;
  if (settingKey === undefined) return true;

  const result = await pool.query(
    `SELECT value FROM pulse_settings WHERE key = $1`,
    [settingKey]
  );
  return result.rows[0]?.value !== false;
}

/**
 * Send a push notification to all active subscribers of a given app.
 *
 * `app` scopes which subscriptions get targeted ('pulse' | 'daybook').
 * DND / type-enabled checks are Pulse-specific (they read pulse_settings),
 * so they're skipped automatically for any app other than 'pulse', or
 * whenever bypassChecks is true.
 */
export async function sendPush({
  triggerType,
  title,
  body,
  url = "/",
  icon = "/icons/icon-192.png",
  badge = "/icons/icon-192.png",
  tag,           // dedupe key
  requireInteraction = false,
  actions = [],
  emailId = null,
  threadId = null,
  data = {},
  bypassChecks = false,
  app = "pulse",
}) {
  // Skip if VAPID not configured
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
    console.warn("[push] VAPID keys not configured, skipping");
    return { sent: 0, skipped: "no_vapid" };
  }

  if (!bypassChecks && app === "pulse") {
    // DND check
    const dnd = await isInDNDPeriod();
    if (dnd.silenced) {
      console.log(`[push] Silenced (${dnd.reason})`);
      return { sent: 0, skipped: dnd.reason };
    }

    // Type-enabled check
    const enabled = await isTypeEnabled(triggerType);
    if (!enabled) {
      console.log(`[push] Trigger ${triggerType} disabled by user`);
      return { sent: 0, skipped: "disabled" };
    }
  }

  // Get all active subscriptions for this app
  const subs = await pool.query(
    `SELECT id, endpoint, p256dh_key, auth_key FROM pulse_push_subs WHERE is_active = TRUE AND app = $1`,
    [app]
  );

  if (subs.rows.length === 0) {
    return { sent: 0, skipped: "no_subscribers" };
  }

  const payload = JSON.stringify({
    title,
    body: body || "",
    url,
    icon,
    badge,
    tag,
    requireInteraction,
    actions,
    data: { ...data, emailId, threadId, triggerType },
  });

  let sent = 0;
  let errors = 0;

  await Promise.all(
    subs.rows.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh_key,
              auth: sub.auth_key,
            },
          },
          payload
        );
        sent++;
        // Update last_used_at
        await pool.query(
          `UPDATE pulse_push_subs SET last_used_at = NOW() WHERE id = $1`,
          [sub.id]
        );
      } catch (err) {
        errors++;
        // 410 Gone means subscription expired → deactivate
        if (err.statusCode === 410 || err.statusCode === 404) {
          await pool.query(
            `UPDATE pulse_push_subs SET is_active = FALSE WHERE id = $1`,
            [sub.id]
          );
          console.log(`[push] Deactivated expired subscription ${sub.id}`);
        } else {
          console.error(`[push] Send failed for sub ${sub.id}:`, err.message);
        }
      }
    })
  );

  // Log the notification
  await pool.query(
    `INSERT INTO pulse_notification_log (
      trigger_type, email_id, thread_id, title, body, data,
      sent_to_count, errors, app
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      triggerType,
      emailId,
      threadId,
      title,
      body || null,
      JSON.stringify(data),
      sent,
      errors,
      app,
    ]
  );

  return { sent, errors };
}