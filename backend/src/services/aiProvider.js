import { groqChat } from "./groq.js";
import {
  buildSummarizePrompt,
  buildExtractTasksPrompt,
  buildCategorizePrompt,
  buildReplyPrompt,
  buildQuestionPrompt,
  buildInsightPrompt,
} from "../utils/aiPrompts.js";

const PROVIDER = process.env.AI_PROVIDER || "groq";

/**
 * Route chat to the correct provider
 */
async function chat(messages, options = {}) {
  switch (PROVIDER) {
    case "groq":
      return groqChat(messages, options);
    // Future providers:
    // case "openai": return openaiChat(messages, options);
    // case "gemini": return geminiChat(messages, options);
    default:
      throw new Error(`Unknown AI provider: ${PROVIDER}`);
  }
}

// ─── Public API used by routes ──────────────────────────

export async function summarize(text) {
  const result = await chat(buildSummarizePrompt(text), {
    temperature: 0.3,
    maxTokens: 300,
  });
  return {
    summary: result.content.trim(),
    usage: result.usage,
    model: result.model,
  };
}

export async function extractTasks(text) {
  const result = await chat(buildExtractTasksPrompt(text), {
    temperature: 0.1,
    maxTokens: 800,
    json: true,
  });
  let parsed;
  try {
    parsed = JSON.parse(result.content);
  } catch {
    parsed = { tasks: [] };
  }
  return {
    tasks: parsed.tasks || [],
    usage: result.usage,
    model: result.model,
  };
}

export async function categorize(text) {
  const result = await chat(buildCategorizePrompt(text), {
    temperature: 0.1,
    maxTokens: 200,
    json: true,
  });
  let parsed;
  try {
    parsed = JSON.parse(result.content);
  } catch {
    parsed = { category: "other", confidence: 0, reason: "Parse error" };
  }
  return {
    ...parsed,
    usage: result.usage,
    model: result.model,
  };
}

export async function generateReply(originalMessage, userIntent = "") {
  const result = await chat(buildReplyPrompt(originalMessage, userIntent), {
    temperature: 0.7,
    maxTokens: 500,
  });
  return {
    reply: result.content.trim(),
    usage: result.usage,
    model: result.model,
  };
}

export async function askQuestion(question, context) {
  const result = await chat(buildQuestionPrompt(question, context), {
    temperature: 0.2,
    maxTokens: 500,
  });
  return {
    answer: result.content.trim(),
    usage: result.usage,
    model: result.model,
  };
}

export async function generateInsight(data) {
  const result = await chat(buildInsightPrompt(data), {
    temperature: 0.4,
    maxTokens: 300,
  });
  return {
    insight: result.content.trim(),
    usage: result.usage,
    model: result.model,
  };
}

// ─── Raw access (advanced usage) ──────────────────────────

export async function rawChat(messages, options = {}) {
  return chat(messages, options);
}