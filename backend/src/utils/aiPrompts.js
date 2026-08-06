// ============================================
// AI Prompt Templates
// Centralised so we can tweak them in one place
// ============================================

export const SYSTEM_PROMPTS = {
  summarizer: `You are a precise summarization assistant. 
You produce clear, concise summaries in 2-3 sentences maximum.
Focus on what matters: actions, dates, decisions, and key facts.
No filler. No preamble. Just the summary.`,

  taskExtractor: `You extract actionable tasks from text.
Return valid JSON only, no markdown, no explanation.
Format: { "tasks": [{ "title": "...", "dueDate": "YYYY-MM-DD or null", "priority": "high|medium|low" }] }
If no tasks found, return { "tasks": [] }.
Only include real actionable items, not general statements.`,

  categorizer: `You categorize text into one of these categories:
work, personal, finance, travel, promotional, urgent, social, newsletter, other.
Return JSON only: { "category": "...", "confidence": 0.0-1.0, "reason": "..." }`,

  replyGenerator: `You draft polite, concise email replies.
Match the tone of the original message.
Keep it under 4 sentences unless the situation demands more.
No signature. No "Dear" salutation unless the original had one.`,

  questionAnswerer: `You answer questions based only on the context provided.
If the context does not contain the answer, say "I don't have that information."
Be concise and direct. No filler.`,

  insightGenerator: `You generate short, useful insights from data.
Focus on patterns, changes, and actionable observations.
Maximum 3 sentences.`,
};

export function buildSummarizePrompt(text) {
  return [
    { role: "system", content: SYSTEM_PROMPTS.summarizer },
    { role: "user", content: `Summarize this:\n\n${text}` },
  ];
}

export function buildExtractTasksPrompt(text) {
  return [
    { role: "system", content: SYSTEM_PROMPTS.taskExtractor },
    { role: "user", content: `Extract tasks from this text:\n\n${text}` },
  ];
}

export function buildCategorizePrompt(text) {
  return [
    { role: "system", content: SYSTEM_PROMPTS.categorizer },
    { role: "user", content: `Categorize this:\n\n${text}` },
  ];
}

export function buildReplyPrompt(originalMessage, userIntent = "") {
  const intentLine = userIntent
    ? `\n\nUser wants to convey: ${userIntent}`
    : "";
  return [
    { role: "system", content: SYSTEM_PROMPTS.replyGenerator },
    {
      role: "user",
      content: `Draft a reply to this message:${intentLine}\n\nOriginal:\n${originalMessage}`,
    },
  ];
}

export function buildQuestionPrompt(question, context) {
  return [
    { role: "system", content: SYSTEM_PROMPTS.questionAnswerer },
    {
      role: "user",
      content: `Context:\n${context}\n\nQuestion: ${question}`,
    },
  ];
}

export function buildInsightPrompt(data) {
  return [
    { role: "system", content: SYSTEM_PROMPTS.insightGenerator },
    {
      role: "user",
      content: `Generate an insight from this data:\n\n${JSON.stringify(data, null, 2)}`,
    },
  ];
}