import { pool } from "../db/connection.js";

const DEFAULTS = {
  ai_daily_token_limit: parseInt(process.env.PULSE_AI_DAILY_LIMIT || "500000", 10),
  ai_warn_threshold: 0.7,
  ai_fallback_threshold: 0.8,
  ai_skip_optional_threshold: 0.95,
  ai_pause_threshold: 1.0,
};

/**
 * Get current settings for cost control
 */
async function getSettings() {
  const result = await pool.query(
    `SELECT key, value FROM pulse_settings 
     WHERE key LIKE 'ai_%' OR key = 'budget_mode'`
  );
  const settings = { ...DEFAULTS };
  for (const row of result.rows) {
    settings[row.key] = row.value;
  }
  return settings;
}

/**
 * Get today's cumulative usage
 */
export async function getTodayUsage() {
  const today = new Date().toISOString().slice(0, 10);
  const result = await pool.query(
    `SELECT * FROM pulse_ai_usage_daily WHERE usage_date = $1`,
    [today]
  );
  if (result.rows.length === 0) {
    return { total_calls: 0, total_tokens: 0, prompt_tokens: 0, completion_tokens: 0, errors: 0 };
  }
  return result.rows[0];
}

/**
 * Record usage (called after every AI call)
 */
export async function recordUsage({ totalTokens = 0, promptTokens = 0, completionTokens = 0, isError = false }) {
  const today = new Date().toISOString().slice(0, 10);
  await pool.query(
    `INSERT INTO pulse_ai_usage_daily (
      usage_date, total_calls, total_tokens, prompt_tokens, completion_tokens, errors
    ) VALUES ($1, 1, $2, $3, $4, $5)
    ON CONFLICT (usage_date) DO UPDATE
      SET total_calls = pulse_ai_usage_daily.total_calls + 1,
          total_tokens = pulse_ai_usage_daily.total_tokens + $2,
          prompt_tokens = pulse_ai_usage_daily.prompt_tokens + $3,
          completion_tokens = pulse_ai_usage_daily.completion_tokens + $4,
          errors = pulse_ai_usage_daily.errors + $5,
          updated_at = NOW()`,
    [today, totalTokens, promptTokens, completionTokens, isError ? 1 : 0]
  );
}

/**
 * Get current usage state and threshold status
 * Returns: { usage, limit, ratio, level: 'normal'|'warn'|'fallback'|'skip_optional'|'paused' }
 */
export async function getUsageState() {
  const settings = await getSettings();
  const usage = await getTodayUsage();
  const limit = settings.ai_daily_token_limit;
  const ratio = limit > 0 ? usage.total_tokens / limit : 0;

  let level = "normal";
  if (ratio >= settings.ai_pause_threshold) level = "paused";
  else if (ratio >= settings.ai_skip_optional_threshold) level = "skip_optional";
  else if (ratio >= settings.ai_fallback_threshold) level = "fallback";
  else if (ratio >= settings.ai_warn_threshold) level = "warn";

  return {
    usage,
    limit,
    ratio,
    level,
    budgetMode: settings.budget_mode === true,
    thresholds: {
      warn: settings.ai_warn_threshold,
      fallback: settings.ai_fallback_threshold,
      skipOptional: settings.ai_skip_optional_threshold,
      pause: settings.ai_pause_threshold,
    },
  };
}

/**
 * Decide what model to use based on current state
 * Returns "fast" | "main" | null (null = paused, skip)
 */
export async function pickModel({ operation = "main", optional = false } = {}) {
  const state = await getUsageState();

  // Paused
  if (state.level === "paused") return null;

  // Optional operation (like digest) — skip if at skip_optional threshold
  if (optional && state.level === "skip_optional") return null;

  // Budget mode always uses fast
  if (state.budgetMode) return "fast";

  // Fallback threshold — use fast model
  if (state.level === "fallback" || state.level === "skip_optional") return "fast";

  return "main";
}

/**
 * Check if we should skip a specific operation entirely
 */
export async function shouldSkip({ operation, optional = false } = {}) {
  const state = await getUsageState();
  if (state.level === "paused") return true;
  if (optional && state.level === "skip_optional") return true;
  return false;
}