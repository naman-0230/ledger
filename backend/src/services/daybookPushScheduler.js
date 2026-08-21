import cron from "node-cron";
import { pool } from "../db/connection.js";
import { computeDaybookNotifications } from "./daybookNotifications.js";
import { sendPush } from "./pushService.js";

let cronTask = null;

/**
 * Runs once per cron tick: computes current notifications, filters to
 * urgent/soon (skips low-priority "info" ones to avoid spamming push),
 * and pushes any that haven't already been sent today.
 */
export async function runDaybookPushCheck() {
  const { notifications, mode } = await computeDaybookNotifications();
  if (mode === "off") return { sent: 0, skipped: "notif_mode_off" };

  const today = new Date().toISOString().slice(0, 10);
  const pushable = notifications.filter((n) => n.urgency !== "info");

  let sent = 0;
  for (const n of pushable) {
    const dedupeKey = `${n.id}::${today}`;

    // Atomic dedupe: only proceeds if this key hasn't been inserted before
    const inserted = await pool.query(
      `INSERT INTO daybook_push_sent (notification_id) VALUES ($1)
       ON CONFLICT (notification_id) DO NOTHING
       RETURNING id`,
      [dedupeKey]
    );
    if (inserted.rows.length === 0) continue; // already sent today

    try {
      await sendPush({
        triggerType: `daybook_${n.kind}`,
        title: n.title,
        body: n.subtitle,
        url: n.itemId ? `/?item=${n.itemId}` : "/",
        tag: n.id,
        requireInteraction: n.urgency === "urgent",
        emailId: null,
        threadId: null,
        data: { itemId: n.itemId, kind: n.kind },
        bypassChecks: true, // Daybook has its own notif_mode filtering already applied above
        app: "daybook",
      });
      sent++;
    } catch (err) {
      console.error(`[daybook-push] Failed to push ${n.id}:`, err.message);
    }
  }

  // Housekeeping: drop dedupe rows older than 60 days
  try {
    await pool.query(
      `DELETE FROM daybook_push_sent WHERE sent_at < NOW() - INTERVAL '60 days'`
    );
  } catch (err) {
    console.error("[daybook-push] Cleanup failed:", err.message);
  }

  return { sent, checked: pushable.length };
}

export function startDaybookPushScheduler(intervalMinutes = 15) {
  stopDaybookPushScheduler();

  const expression = `*/${intervalMinutes} * * * *`;
  cronTask = cron.schedule(expression, async () => {
    try {
      const result = await runDaybookPushCheck();
      if (result.sent > 0) {
        console.log(`🔔 [daybook-push] Sent ${result.sent} push notifications`);
      }
    } catch (err) {
      console.error("❌ [daybook-push] Cron error:", err);
    }
  });

  console.log(`⏰ Daybook push scheduler running every ${intervalMinutes} minutes`);
}

export function stopDaybookPushScheduler() {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
  }
}