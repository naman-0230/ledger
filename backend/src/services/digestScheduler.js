import { pool } from "../db/connection.js";
import { generateEveningWrapUp } from "./digestGenerators/eveningWrapUp.js";
import { generateWeeklyDigest } from "./digestGenerators/weeklyDigest.js";
import { generateMonthlyDigest } from "./digestGenerators/monthlyDigest.js";

/**
 * Store or update a digest
 */
async function saveDigest(digest) {
  const { digest_type, period_start, period_end, summary, data } = digest;

  const upsert = await pool.query(
    `INSERT INTO pulse_digests (
       digest_type, digest_date, period_start, period_end, 
       summary, total_count, urgent_count, important_count, data
     ) VALUES ($1, $2, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (digest_type, period_start) DO UPDATE
       SET summary = EXCLUDED.summary,
           total_count = EXCLUDED.total_count,
           urgent_count = EXCLUDED.urgent_count,
           important_count = EXCLUDED.important_count,
           data = EXCLUDED.data,
           period_end = EXCLUDED.period_end,
           created_at = NOW()
     RETURNING *`,
    [
      digest_type,
      period_start,
      period_end,
      summary,
      data.totals?.total || data.arrived || 0,
      data.totals?.urgent || data.urgent_count || 0,
      (data.totals?.urgent || 0) + (data.totals?.high || 0),
      JSON.stringify(data),
    ]
  );

  return upsert.rows[0];
}

/**
 * Run scheduler — check if any digest is due right now
 * Called from autoSync every cycle
 */
export async function runDigestScheduler() {
  // Load settings (includes user_timezone)
  const settingsResult = await pool.query(
    `SELECT key, value FROM pulse_settings 
     WHERE key LIKE 'digest_%' OR key = 'user_timezone'`
  );
  const settings = {};
  for (const row of settingsResult.rows) {
    settings[row.key] = row.value;
  }

  const timezone = settings.user_timezone || "UTC";

  // Get "now" in user's timezone
  const now = new Date();
  const localFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "numeric",
    minute: "numeric",
    hour12: false,
    weekday: "long",
    day: "numeric",
  });

  const parts = localFormatter.formatToParts(now);
  const partsObj = {};
  for (const p of parts) partsObj[p.type] = p.value;

  const localHour = parseInt(partsObj.hour, 10);
  const dayOfMonth = parseInt(partsObj.day, 10);
  const weekdayName = partsObj.weekday;
  const weekdayMap = {
    Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3,
    Thursday: 4, Friday: 5, Saturday: 6,
  };
  const day = weekdayMap[weekdayName];

  // User-configured hours (interpreted in user's TZ)
  const morningHour = settings.digest_morning_hour ?? 8;
  const eveningHour = settings.digest_evening_hour ?? 20;
  const weeklyDay = settings.digest_weekly_day ?? 0;
  const weeklyHour = settings.digest_weekly_hour ?? 18;
  const monthlyDay = settings.digest_monthly_day ?? 1;
  const monthlyHour = settings.digest_monthly_hour ?? 9;

  const results = [];

  // Helper: get "today's date" in user's timezone
  const localDateFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const todayLocal = localDateFmt.format(now); // YYYY-MM-DD

  console.log(
    `[digest-scheduler] TZ=${timezone} localHour=${localHour} day=${day} dateOfMonth=${dayOfMonth}`
  );

  // Morning briefing
  if (localHour === morningHour) {
    try {
      const existing = await pool.query(
        `SELECT id FROM pulse_digests
         WHERE digest_type = 'daily' AND period_start = $1`,
        [todayLocal]
      );
      if (existing.rows.length === 0) {
        const { generateDigest } = await import("./digestGenerator.js");
        const digest = await generateDigest(todayLocal, true);
        results.push({ type: "morning", generated: true, digest });
      } else {
        // Check if notification already sent
        const notif = await pool.query(
          `SELECT id FROM pulse_notification_log
           WHERE trigger_type = 'morning_digest' 
             AND created_at::date = $1::date
           LIMIT 1`,
          [todayLocal]
        );
        if (notif.rows.length === 0) {
          results.push({ type: "morning", generated: false, digest: existing.rows[0] });
        }
      }
    } catch (err) {
      console.error("Morning digest failed:", err.message);
    }
  }

  // Evening wrap-up
  if (localHour === eveningHour) {
    try {
      const existing = await pool.query(
        `SELECT id FROM pulse_digests
         WHERE digest_type = 'evening' AND period_start = $1`,
        [todayLocal]
      );
      if (existing.rows.length === 0) {
        const digest = await generateEveningWrapUp(todayLocal);
        await saveDigest(digest);
        results.push({ type: "evening", generated: true });
      } else {
        const notif = await pool.query(
          `SELECT id FROM pulse_notification_log
           WHERE trigger_type = 'evening_digest'
             AND created_at::date = $1::date
           LIMIT 1`,
          [todayLocal]
        );
        if (notif.rows.length === 0) {
          results.push({ type: "evening", generated: false, digest: existing.rows[0] });
        }
      }
    } catch (err) {
      console.error("Evening digest failed:", err.message);
    }
  }

  // Weekly digest
  if (day === weeklyDay && localHour === weeklyHour) {
    try {
      const digest = await generateWeeklyDigest();
      const existing = await pool.query(
        `SELECT id FROM pulse_digests
         WHERE digest_type = 'weekly' AND period_start = $1`,
        [digest.period_start]
      );
      if (existing.rows.length === 0) {
        await saveDigest(digest);
        results.push({ type: "weekly", generated: true });
      }
    } catch (err) {
      console.error("Weekly digest failed:", err.message);
    }
  }

  // Monthly digest
  if (dayOfMonth === monthlyDay && localHour === monthlyHour) {
    try {
      const digest = await generateMonthlyDigest();
      const existing = await pool.query(
        `SELECT id FROM pulse_digests
         WHERE digest_type = 'monthly' AND period_start = $1`,
        [digest.period_start]
      );
      if (existing.rows.length === 0) {
        await saveDigest(digest);
        results.push({ type: "monthly", generated: true });
      }
    } catch (err) {
      console.error("Monthly digest failed:", err.message);
    }
  }

  return results;
}

export { saveDigest };