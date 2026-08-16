import cron from "node-cron";
import { pool } from "../db/connection.js";
import { syncAccountEmails } from "./gmail.js";
import { processAllPending } from "./emailProcessor.js";
import { generateDigest } from "./digestGenerator.js";
import { runTimeMaintenance } from "./timeDecay.js";

// State (in-memory; resets on server restart)
let state = {
  enabled: true,
  intervalMinutes: 10,
  lastRunAt: null,
  lastRunDuration: 0,
  lastRunResult: null,
  isRunning: false,
  nextRunAt: null,
  totalRuns: 0,
  totalNewEmails: 0,
  totalErrors: 0,
};

let cronTask = null;

/**
 * Run one sync cycle: sync all accounts, process pending, regenerate digest
 */
export async function runAutoSync({ maxPerAccount = 15 } = {}) {
  if (state.isRunning) {
    console.log("⏭️  Auto-sync skipped (already running)");
    return { skipped: true };
  }

  state.isRunning = true;
  const start = Date.now();
  const result = {
    startedAt: new Date().toISOString(),
    accounts: [],
    totalNewEmails: 0,
    processed: 0,
    errors: [],
  };

  try {
    console.log("🔄 Auto-sync starting...");

    // Get all active accounts
    const accounts = await pool.query(
      `SELECT id, email_address FROM pulse_accounts WHERE is_active = TRUE`
    );

    if (accounts.rows.length === 0) {
      console.log("⚠️  No active accounts to sync");
      result.reason = "No active accounts";
      return result;
    }

    // Sync each account
    for (const acc of accounts.rows) {
      try {
        const r = await syncAccountEmails(acc.id, maxPerAccount);
        result.accounts.push({
          email: acc.email_address,
          newCount: r.newCount,
          checked: r.totalChecked,
        });
        result.totalNewEmails += r.newCount;
      } catch (err) {
        console.error(`❌ Sync failed for ${acc.email_address}:`, err.message);
        result.errors.push({
          email: acc.email_address,
          error: err.message,
        });
        state.totalErrors++;
      }
    }

    // Process all pending (new + any leftover from previous failures)
    let processedEmailIds = [];
    try {
      const processResult = await processAllPending({ limit: 50 });
      result.processed = processResult.succeeded;
      processedEmailIds = (processResult.results || [])
        .filter((r) => r.success)
        .map((r) => r.id);
      if (processResult.failed > 0) {
        console.log(`⚠️  ${processResult.failed} emails failed processing`);
      }
    } catch (err) {
      console.error("❌ Process pending failed:", err.message);
      result.errors.push({ operation: "process", error: err.message });
    }

      // Regenerate today's digest with the fresh data
      try {
        await generateDigest(null, true);
      } catch (err) {
        console.error("❌ Digest regeneration failed:", err.message);
      }
    

        // Refresh sender stats materialized view (for pattern insights)
    try {
      const { refreshSenderStats } = await import("./memoryService.js");
      await refreshSenderStats();
    } catch (err) {
      console.error("❌ Sender stats refresh failed:", err.message);
    }

    // Fire notifications for newly-processed important emails
    if (processedEmailIds.length > 0) {
      try {
        const { notifyNewEmails } = await import("./notificationTriggers.js");
        const notifResult = await notifyNewEmails(processedEmailIds);
        if (notifResult.sent > 0) {
          console.log(`🔔 Sent ${notifResult.sent} push notifications`);
        }
      } catch (err) {
        console.error("❌ Notify new emails failed:", err.message);
      }
    }

    // Run time maintenance every cycle (decay + snooze resurface)
    try {
      const maint = await runTimeMaintenance();
      if (maint.decayed || maint.resurfaced) {
        console.log(`⏱️  Time maintenance: ${maint.decayed} decayed, ${maint.resurfaced} resurfaced`);
        result.decayed = maint.decayed;
        result.resurfaced = maint.resurfaced;
      }
      // Notify about resurfaced snoozed items
      if (maint.resurfaced > 0) {
        try {
          const { notifyResurfaced } = await import("./notificationTriggers.js");
          await notifyResurfaced();
        } catch (err) {
          console.error("❌ Notify resurfaced failed:", err.message);
        }
      }
    } catch (err) {
      console.error("❌ Time maintenance failed:", err.message);
    }

        // Renew Gmail watch subscriptions expiring within 24h
    try {
      const { renewExpiringWatches } = await import("./gmailWatch.js");
      const renewResult = await renewExpiringWatches();
      if (renewResult.renewed > 0) {
        console.log(`👀 Renewed ${renewResult.renewed} Gmail watches`);
        result.watchesRenewed = renewResult.renewed;
      }
    } catch (err) {
      console.error("❌ Watch renewal failed:", err.message);
    }

        // Run digest scheduler (evening/weekly/monthly at appropriate times)
    try {
      const { runDigestScheduler } = await import("./digestScheduler.js");
      const digestResult = await runDigestScheduler();
      if (digestResult.length > 0) {
        console.log(`📊 Auto-digests generated: ${digestResult.map(r => r.type).join(", ")}`);
        result.digestsGenerated = digestResult;

        // Send push notifications for auto-generated digests
        for (const dg of digestResult) {
          try {
            const { pool } = await import("../db/connection.js");
            const { notifyDigest } = await import("./notificationTriggers.js");

            if (dg.type === "morning") {
              const digest = await pool.query(
                `SELECT * FROM pulse_digests
                 WHERE digest_type = 'daily' AND period_start = CURRENT_DATE`
              );
              if (digest.rows.length > 0) {
                await notifyDigest("morning", digest.rows[0]);
              }
            } else if (dg.type === "evening") {
              const digest = await pool.query(
                `SELECT * FROM pulse_digests
                 WHERE digest_type = 'evening' AND period_start = CURRENT_DATE`
              );
              if (digest.rows.length > 0) {
                await notifyDigest("evening", digest.rows[0]);
              }
            }
          } catch (err) {
            console.error("Digest notification failed:", err.message);
          }
        }
        console.log(`📊 Auto-digests generated: ${digestResult.map(r => r.type).join(", ")}`);
        result.digestsGenerated = digestResult;
      }
    } catch (err) {
      console.error("❌ Digest scheduler failed:", err.message);
    }

    // Monthly cleanup (runs once per day, checks if it's the 1st)
    try {
      const now = new Date();
      if (now.getDate() === 1 && now.getHours() === 3) {
        const retentionResult = await pool.query(
          `SELECT value FROM pulse_settings WHERE key = 'data_retention_months'`
        );
        const months = parseInt(retentionResult.rows[0]?.value || 0, 10);
        if (months > 0) {
          const cutoff = new Date();
          cutoff.setMonth(cutoff.getMonth() - months);
          const deleted = await pool.query(
            `DELETE FROM pulse_emails
             WHERE received_at < $1
               AND is_archived = FALSE
               AND is_starred = FALSE
             RETURNING id`,
            [cutoff]
          );
          if (deleted.rows.length > 0) {
            console.log(`🗑️  Auto-cleanup: deleted ${deleted.rows.length} old emails`);
          }
        }
      }
    } catch (err) {
      console.error("❌ Auto-cleanup failed:", err.message);
    }

    state.totalNewEmails += result.totalNewEmails;
    state.totalRuns++;

    console.log(
      `✅ Auto-sync done. ${result.totalNewEmails} new, ${result.processed} processed, ${result.errors.length} errors`
    );

    return result;
  } finally {
    state.isRunning = false;
    state.lastRunAt = new Date().toISOString();
    state.lastRunDuration = Date.now() - start;
    state.lastRunResult = result;
    if (state.enabled) {
      state.nextRunAt = new Date(
        Date.now() + state.intervalMinutes * 60 * 1000
      ).toISOString();
    }
  }
}

/**
 * Start the cron job
 */
export async function startAutoSync(intervalMinutes) {
  stopAutoSync();

  // Load persisted interval if not provided
  if (intervalMinutes === undefined || intervalMinutes === null) {
    try {
      const { pool } = await import("../db/connection.js");
      const result = await pool.query(
        `SELECT value FROM pulse_settings WHERE key = 'sync_interval_minutes'`
      );
      intervalMinutes = result.rows[0]?.value || 10;
    } catch {
      intervalMinutes = 10;
    }
  }

  state.intervalMinutes = intervalMinutes;
  state.enabled = true;

  // Cron expression: every N minutes
  const expression = `*/${intervalMinutes} * * * *`;

  cronTask = cron.schedule(expression, async () => {
    try {
      await runAutoSync();
    } catch (err) {
      console.error("❌ Cron auto-sync error:", err);
    }
  });

  state.nextRunAt = new Date(
    Date.now() + intervalMinutes * 60 * 1000
  ).toISOString();

  console.log(`⏰ Auto-sync scheduled every ${intervalMinutes} minutes`);
}

/**
 * Stop the cron job
 */
export function stopAutoSync() {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
  }
  state.enabled = false;
  state.nextRunAt = null;
  console.log("⏸️  Auto-sync stopped");
}

/**
 * Get current auto-sync status
 */
export function getAutoSyncStatus() {
  return {
    ...state,
    intervalExpression: state.enabled
      ? `*/${state.intervalMinutes} * * * *`
      : null,
  };
}

/**
 * Change interval on the fly
 */
export async function setInterval(intervalMinutes) {
  if (intervalMinutes < 1 || intervalMinutes > 60) {
    throw new Error("Interval must be between 1 and 60 minutes");
  }
  // Persist to settings so it survives restarts
  const { pool } = await import("../db/connection.js");
  await pool.query(
    `INSERT INTO pulse_settings (key, value) VALUES ('sync_interval_minutes', $1::jsonb)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [JSON.stringify(intervalMinutes)]
  );
  await startAutoSync(intervalMinutes);
}