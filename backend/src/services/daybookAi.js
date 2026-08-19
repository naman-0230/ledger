import Groq from "groq-sdk";
import { pool } from "../db/connection.js";

// ─── Separate Groq instance for Daybook AI ─────────────
const groq = new Groq({
  apiKey: process.env.DAYBOOK_AI_KEY || process.env.GROQ_API_KEY,
});

const DEFAULT_MODEL = process.env.DAYBOOK_AI_MODEL || process.env.AI_MODEL || "llama-3.3-70b-versatile";
const FAST_MODEL = process.env.DAYBOOK_AI_MODEL_FAST || process.env.AI_MODEL_FAST || "llama-3.1-8b-instant";
const DAILY_LIMIT = parseInt(process.env.DAYBOOK_AI_DAILY_LIMIT || "500000", 10);

// Thresholds (percentage of daily limit)
const WARN_THRESHOLD = 0.7;       // 70% — just tracking
const FALLBACK_THRESHOLD = 0.8;   // 80% — switch to fast model
const SKIP_THRESHOLD = 0.95;      // 95% — skip optional calls
const PAUSE_THRESHOLD = 1.0;      // 100% — pause all

// ─── Usage tracking ─────────────

async function recordDaybookUsage({ totalTokens = 0, promptTokens = 0, completionTokens = 0, isError = false, model = "" }) {
  const today = new Date().toISOString().slice(0, 10);
  try {
    await pool.query(
      `INSERT INTO daybook_ai_usage (
        usage_date, total_calls, total_tokens, prompt_tokens, completion_tokens, errors
      ) VALUES ($1, 1, $2, $3, $4, $5)
      ON CONFLICT (usage_date) DO UPDATE
        SET total_calls = daybook_ai_usage.total_calls + 1,
            total_tokens = daybook_ai_usage.total_tokens + $2,
            prompt_tokens = daybook_ai_usage.prompt_tokens + $3,
            completion_tokens = daybook_ai_usage.completion_tokens + $4,
            errors = daybook_ai_usage.errors + $5,
            updated_at = NOW()`,
      [today, totalTokens, promptTokens, completionTokens, isError ? 1 : 0],
    );
  } catch (err) {
    console.warn("Daybook AI usage tracking failed:", err.message);
  }
}

export async function getDaybookUsageToday() {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const result = await pool.query(
      `SELECT * FROM daybook_ai_usage WHERE usage_date = $1`,
      [today],
    );
    if (result.rows.length === 0) {
      return { total_calls: 0, total_tokens: 0, prompt_tokens: 0, completion_tokens: 0, errors: 0 };
    }
    return result.rows[0];
  } catch {
    return { total_calls: 0, total_tokens: 0 };
  }
}

export async function getDaybookUsageHistory(days = 7) {
  try {
    const result = await pool.query(
      `SELECT usage_date, total_calls, total_tokens, prompt_tokens, completion_tokens, errors
       FROM daybook_ai_usage
       ORDER BY usage_date DESC
       LIMIT $1`,
      [days],
    );
    return result.rows;
  } catch {
    return [];
  }
}

// ─── Usage state (thresholds) ─────────────

export async function getDaybookUsageState() {
  const usage = await getDaybookUsageToday();
  const ratio = DAILY_LIMIT > 0 ? usage.total_tokens / DAILY_LIMIT : 0;

  let level = "normal";
  if (ratio >= PAUSE_THRESHOLD) level = "paused";
  else if (ratio >= SKIP_THRESHOLD) level = "skip_optional";
  else if (ratio >= FALLBACK_THRESHOLD) level = "fallback";
  else if (ratio >= WARN_THRESHOLD) level = "warn";

  return {
    usage,
    limit: DAILY_LIMIT,
    ratio,
    level,
    percentage: Math.round(ratio * 100),
    thresholds: {
      warn: WARN_THRESHOLD,
      fallback: FALLBACK_THRESHOLD,
      skipOptional: SKIP_THRESHOLD,
      pause: PAUSE_THRESHOLD,
    },
  };
}

// ─── Smart model picker ─────────────

async function pickDaybookModel({ optional = false } = {}) {
  const state = await getDaybookUsageState();

  if (state.level === "paused") return null;
  if (optional && state.level === "skip_optional") return null;
  if (state.level === "fallback" || state.level === "skip_optional") return FAST_MODEL;

  // Check user's model preference from settings
  try {
    const result = await pool.query(
      "SELECT value FROM daybook_settings WHERE key = 'ai_default_model'",
    );
    if (result.rows.length > 0 && result.rows[0].value === "fast") {
      return FAST_MODEL;
    }
  } catch {
    // Silent — use default
  }

  return DEFAULT_MODEL;
}

// ─── Chat function ─────────────

export async function daybookChat(messages, options = {}) {
  const {
    temperature = 0.4,
    maxTokens = 2048,
    json = false,
    optional = false,
  } = options;

  // Pick model based on usage state
  const model = await pickDaybookModel({ optional });
  if (model === null) {
    throw new Error("AI paused — daily token limit reached. Try again tomorrow.");
  }

  try {
    const response = await groq.chat.completions.create({
      messages,
      model,
      temperature,
      max_tokens: maxTokens,
      ...(json && { response_format: { type: "json_object" } }),
    });

    const usage = {
      promptTokens: response.usage?.prompt_tokens || 0,
      completionTokens: response.usage?.completion_tokens || 0,
      totalTokens: response.usage?.total_tokens || 0,
    };

    await recordDaybookUsage({ ...usage, model });

    return {
      content: response.choices[0]?.message?.content || "",
      usage,
      model,
    };
  } catch (err) {
    if (err.status === 429 && model === DEFAULT_MODEL) {
      console.warn("⚠️ Daybook AI rate limited, falling back to fast model");
      return daybookChat(messages, { ...options, model: FAST_MODEL });
    }
    await recordDaybookUsage({ isError: true });
    throw err;
  }
}