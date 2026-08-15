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
  const now = new Date();
  const hour = now.getHours();
  const day = now.getDay();
  const dateOfMonth = now.getDate();

  const settingsResult = await pool.query(
    `SELECT key, value FROM pulse_settings WHERE key LIKE 'digest_%'`
  );
  const settings = {};
  for (const row of settingsResult.rows) {
    settings[row.key] = row.value;
  }

  const morningHour = settings.digest_morning_hour ?? 8;
  const eveningHour = settings.digest_evening_hour ?? 20;
  const weeklyDay = settings.digest_weekly_day ?? 0;
  const weeklyHour = settings.digest_weekly_hour ?? 18;
  const monthlyDay = settings.digest_monthly_day ?? 1;
  const monthlyHour = settings.digest_monthly_hour ?? 9;

  const results = [];

  // Morning briefing (daily digest at morningHour)
  if (hour === morningHour) {
    try {
      const today = now.toISOString().slice(0, 10);
      const existing = await pool.query(
        `SELECT id FROM pulse_digests
         WHERE digest_type = 'daily' AND period_start = $1`,
        [today]
      );
      if (existing.rows.length === 0) {
        const { generateDigest } = await import("./digestGenerator.js");
        const digest = await generateDigest(today, true);
        results.push({ type: "morning", generated: true, digest });
      } else {
        // Already exists — still trigger notification if not sent today
        results.push({ type: "morning", generated: false, digest: existing.rows[0] });
      }
    } catch (err) {
      console.error("Morning digest failed:", err.message);
    }
  }

  // Evening wrap-up (every day at eveningHour)
  if (hour === eveningHour) {
    try {
      const today = now.toISOString().slice(0, 10);
      // Check if today's evening digest already exists
      const existing = await pool.query(
        `SELECT id FROM pulse_digests
         WHERE digest_type = 'evening' AND period_start = $1`,
        [today]
      );
      if (existing.rows.length === 0) {
        const digest = await generateEveningWrapUp();
        await saveDigest(digest);
        results.push({ type: "evening", generated: true });
      }
    } catch (err) {
      console.error("Evening digest failed:", err.message);
    }
  }

  // Weekly digest (weeklyDay at weeklyHour)
  if (day === weeklyDay && hour === weeklyHour) {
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

  // Monthly digest (monthlyDay at monthlyHour)
  if (dateOfMonth === monthlyDay && hour === monthlyHour) {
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