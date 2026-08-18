import Groq from "groq-sdk";
import { pool } from "../db/connection.js";

// ─── Separate Groq instance for Daybook AI ─────────────
// Uses DAYBOOK_AI_KEY to avoid competing with Pulse's quota
const groq = new Groq({
  apiKey: process.env.DAYBOOK_AI_KEY || process.env.GROQ_API_KEY,
});

const DEFAULT_MODEL = process.env.DAYBOOK_AI_MODEL || process.env.AI_MODEL || "llama-3.3-70b-versatile";
const FAST_MODEL = process.env.DAYBOOK_AI_MODEL_FAST || process.env.AI_MODEL_FAST || "llama-3.1-8b-instant";

// ─── Daily usage tracking (separate from Pulse) ─────────────

async function recordDaybookUsage({ totalTokens = 0, promptTokens = 0, completionTokens = 0, isError = false }) {
  const today = new Date().toISOString().slice(0, 10);
  try {
    // Reuse pulse_ai_usage_daily but with a different source marker
    // OR create a simple counter in memory. For simplicity, log to console + track in a lightweight way.
    // Since you want separate tracking, let's use a simple approach:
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
    // Don't let tracking failures break AI calls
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

// ─── Chat function ─────────────

export async function daybookChat(messages, options = {}) {
  const {
    model = DEFAULT_MODEL,
    temperature = 0.4,
    maxTokens = 2048,
    json = false,
  } = options;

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

    await recordDaybookUsage(usage);

    return {
      content: response.choices[0]?.message?.content || "",
      usage,
      model,
    };
  } catch (err) {
    // Rate limited → fall back to fast model
    if (err.status === 429 && model === DEFAULT_MODEL) {
      console.warn("⚠️ Daybook AI rate limited on main model, falling back to fast");
      return daybookChat(messages, { ...options, model: FAST_MODEL });
    }
    await recordDaybookUsage({ isError: true });
    throw err;
  }
}