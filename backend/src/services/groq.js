import Groq from "groq-sdk";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const DEFAULT_MODEL = process.env.AI_MODEL || "llama-3.3-70b-versatile";
const FAST_MODEL = process.env.AI_MODEL_FAST || "llama-3.1-8b-instant";

/**
 * Send a chat completion request to Groq
 * @param {Array} messages - [{ role: 'system'|'user'|'assistant', content: string }]
 * @param {Object} options - { model, temperature, maxTokens, json }
 * @returns {Promise<{ content: string, usage: object }>}
 */
export async function groqChat(messages, options = {}) {
  const {
    model = DEFAULT_MODEL,
    temperature = 0.3,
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

    return {
      content: response.choices[0]?.message?.content || "",
      usage: {
        promptTokens: response.usage?.prompt_tokens || 0,
        completionTokens: response.usage?.completion_tokens || 0,
        totalTokens: response.usage?.total_tokens || 0,
      },
      model,
    };
  } catch (err) {
    // If rate limited on main model, try fast model
    if (err.status === 429 && model === DEFAULT_MODEL) {
      console.warn("⚠️  Rate limited on main model, falling back to fast model");
      return groqChat(messages, { ...options, model: FAST_MODEL });
    }
    throw err;
  }
}

export { DEFAULT_MODEL, FAST_MODEL };