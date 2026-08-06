import { pool } from "../db/connection.js";

/**
 * Record an AI usage event
 */
export async function trackUsage({
  appSource,
  operation,
  model,
  promptTokens = 0,
  completionTokens = 0,
  totalTokens = 0,
  durationMs = 0,
  success = true,
  errorMessage = null,
}) {
  try {
    await pool.query(
      `INSERT INTO pulse_ai_usage (
        app_source, operation, model,
        prompt_tokens, completion_tokens, total_tokens,
        duration_ms, success, error_message
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        appSource,
        operation,
        model,
        promptTokens,
        completionTokens,
        totalTokens,
        durationMs,
        success,
        errorMessage,
      ]
    );
  } catch (err) {
    console.error("Failed to track AI usage:", err.message);
  }
}

/**
 * Wrap an AI call with tracking + timing
 */
export async function withTracking(operation, appSource, fn) {
  const start = Date.now();
  try {
    const result = await fn();
    await trackUsage({
      appSource,
      operation,
      model: result.model || result.usage?.model,
      promptTokens: result.usage?.promptTokens,
      completionTokens: result.usage?.completionTokens,
      totalTokens: result.usage?.totalTokens,
      durationMs: Date.now() - start,
      success: true,
    });
    return result;
  } catch (err) {
    await trackUsage({
      appSource,
      operation,
      model: null,
      durationMs: Date.now() - start,
      success: false,
      errorMessage: err.message,
    });
    throw err;
  }
}

/**
 * Get usage stats
 */
export async function getUsageStats({ days = 7 } = {}) {
  const result = await pool.query(
    `SELECT
       app_source,
       operation,
       COUNT(*) as call_count,
       SUM(total_tokens) as total_tokens,
       SUM(prompt_tokens) as prompt_tokens,
       SUM(completion_tokens) as completion_tokens,
       AVG(duration_ms)::INTEGER as avg_duration_ms,
       SUM(CASE WHEN success = FALSE THEN 1 ELSE 0 END) as failures
     FROM pulse_ai_usage
     WHERE created_at > NOW() - INTERVAL '${parseInt(days, 10)} days'
     GROUP BY app_source, operation
     ORDER BY total_tokens DESC NULLS LAST`
  );
  return result.rows;
}