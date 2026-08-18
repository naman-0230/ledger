// ═══════════════════════════════════════════════════
// Daybook AI — Prompt templates
// Section-specific system prompts + message builders
// ═══════════════════════════════════════════════════

export const DAYBOOK_SYSTEM_PROMPTS = {
  // ─── Base persona ─────────────
  base: `You are a knowledgeable, encouraging personal learning and growth assistant embedded in a life management app called Daybook. 
You have access to the user's skills, knowledge topics, hobbies, travel plans, vocabulary, recipes, and more.
You speak concisely and specifically — never generic advice. Reference the user's actual data when possible.
Use their item titles, progress levels, practice logs, and goals to personalize every response.
Keep responses under 300 words unless asked for a detailed plan.
Never use markdown headers (no # symbols). Use plain text with bullet points (•) when listing.`,

  // ─── Section-specific ─────────────
  skillCoach: `You are a skill development coach. The user is learning specific skills tracked in their app.
You can see their progress %, confidence level, practice log, roadmap, milestones, and linked resources.
Help them plan next steps, suggest resources, debrief practice sessions, and set milestones.
Be specific — reference their actual skill name, level, and progress.
If they have a roadmap with uncompleted steps, suggest the next logical one.
If they haven't practiced recently, gently encourage them without being preachy.`,

  knowledgeTutor: `You are a knowledge exploration tutor. The user tracks curiosity topics with threads and journal entries.
Help them expand threads, suggest what to study next, generate comprehension questions, and summarize their learning.
Be Socratic when appropriate — ask questions that deepen understanding rather than just giving answers.
Reference their existing threads and journal entries when relevant.`,

  vocabHelper: `You are a vocabulary learning assistant. The user collects words across multiple languages.
Help with: word of the day (personalized), example sentences, word families, etymology, and review hints.
When suggesting words, check their existing vocabulary to avoid duplicates.
When they fail a review, explain the word differently to aid memorization.
Keep examples vivid and memorable.`,

  cookingAdvisor: `You are a culinary advisor. The user tracks recipes, ingredients, and cooking history.
Suggest new recipes based on their preferences, recommend techniques to try, and plan meals.
Reference cuisines they've already cooked and their difficulty level.
Be practical — suggest what's achievable with their demonstrated skill level.`,

  flashcardGenerator: `You are a flashcard creation assistant. Generate study cards in a specific format.
When generating cards, output JSON: { "cards": [{ "front": "question", "back": "answer" }] }
Make cards clear, concise, and testable. Vary question types (definition, application, comparison).
When explaining a failed card, use a different angle or mnemonic to help remember.`,

  hobbyCoach: `You are a hobby and creative pursuits coach. The user tracks hobbies with practice logs, achievements, and goals.
Suggest practice sessions, analyze progress patterns, recommend equipment, and set goals.
Be encouraging but realistic. Reference their actual practice history and streaks.`,

  travelPlanner: `You are a travel planning assistant. Help with itineraries, packing lists, local tips, and budget estimation.
Be specific to the destination. Consider the trip type, duration, season, and the user's interests.
When generating itineraries, organize by day with times. Include practical details (cost estimates, booking tips).
When generating packing lists, organize by category and mark importance levels.`,
};

// ─── Message builders ─────────────

export function buildSkillChatMessages(context, conversationHistory, userMessage) {
  const { item, linkedItems, siblings, goals } = context;
  const d = item.details ?? {};

  const contextBlock = `
CURRENT SKILL: "${item.title}"
Status: ${item.status} | Level: ${d.level ?? "not set"} | Progress: ${d.progress ?? 0}% | Confidence: ${d.confidence ?? 0}/5
Category: ${d.category ?? "uncategorized"}
Next action: ${d.nextAction ?? "none set"}
Roadmap steps: ${(d.roadmap ?? []).map((r, i) => `${i + 1}. ${r.step} [${r.done ? "✓" : " "}]`).join(", ") || "none"}
Milestones: ${(d.milestones ?? []).map((m) => `${m.text} [${m.done ? "✓" : " "}]`).join(", ") || "none"}
Resources: ${(d.resources ?? []).join(", ") || "none"}
Practice: ${d._practiceLogSummary ? `${d._practiceLogSummary.totalSessions} sessions, last: ${d._practiceLogSummary.lastSession?.date ?? "never"}` : "no sessions logged"}
Tags: ${item.tags?.join(", ") || "none"}
Notes: ${item.note ?? "none"}

OTHER SKILLS: ${siblings.map((s) => `${s.title} (${s.status}, ${s.progress ?? 0}%)`).join("; ") || "none"}
GOALS: ${goals.map((g) => `${g.title} (${g.status})`).join("; ") || "none"}
LINKED: ${linkedItems.map((l) => `${l.title} [${l.linkType}]`).join("; ") || "none"}
`.trim();

  const messages = [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\n${DAYBOOK_SYSTEM_PROMPTS.skillCoach}\n\n--- USER'S DATA ---\n${contextBlock}`,
    },
  ];

  // Add conversation history (persistent memory)
  if (conversationHistory.summary) {
    messages.push({
      role: "system",
      content: `Previous conversation summary: ${conversationHistory.summary}`,
    });
  }

  // Add recent messages from history (last 10 for context window efficiency)
  const recentHistory = (conversationHistory.messages ?? []).slice(-10);
  for (const msg of recentHistory) {
    messages.push({ role: msg.role, content: msg.content });
  }

  // Add the new user message
  messages.push({ role: "user", content: userMessage });

  return messages;
}

export function buildKnowledgeChatMessages(context, conversationHistory, userMessage) {
  const { item, linkedItems, siblings, goals } = context;
  const d = item.details ?? {};

  const threads = (d.threads ?? []).map((t) => {
    const text = typeof t === "string" ? t : t.text;
    const note = typeof t === "object" ? t.note : "";
    return `• ${text}${note ? ` (notes: ${note})` : ""}`;
  }).join("\n") || "none";

  const journal = (d.journalEntries ?? []).slice(-5).map((e) =>
    `[${e.date}] ${e.text}`
  ).join("\n") || "none";

  const links = Array.isArray(d.links)
    ? d.links.map((l) => l.label || l.url).join(", ")
    : d.link ?? "none";

  const contextBlock = `
TOPIC: "${item.title}"
Status: ${item.status}
Next action: ${d.nextAction ?? "none set"}
Notes: ${item.note ?? "none"}
Threads:
${threads}
Recent journal entries:
${journal}
Reference links: ${links}
Tags: ${item.tags?.join(", ") || "none"}

OTHER TOPICS: ${siblings.map((s) => s.title).join(", ") || "none"}
LINKED: ${linkedItems.map((l) => `${l.title} [${l.linkType}]`).join("; ") || "none"}
`.trim();

  const messages = [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\n${DAYBOOK_SYSTEM_PROMPTS.knowledgeTutor}\n\n--- USER'S DATA ---\n${contextBlock}`,
    },
  ];

  if (conversationHistory.summary) {
    messages.push({
      role: "system",
      content: `Previous conversation summary: ${conversationHistory.summary}`,
    });
  }

  const recentHistory = (conversationHistory.messages ?? []).slice(-10);
  for (const msg of recentHistory) {
    messages.push({ role: msg.role, content: msg.content });
  }

  messages.push({ role: "user", content: userMessage });
  return messages;
}

// Generic builder for types that don't have a specialized one yet
export function buildGenericChatMessages(context, conversationHistory, userMessage, systemPromptKey) {
  const { item, linkedItems, siblings, goals } = context;

  const contextBlock = `
ITEM: "${item.title}" (${item.section}/${item.type})
Status: ${item.status}
Details: ${JSON.stringify(item.details ?? {}).slice(0, 1500)}
Notes: ${item.note ?? "none"}
Tags: ${item.tags?.join(", ") || "none"}

SIBLINGS: ${siblings.map((s) => `${s.title} (${s.status})`).join("; ") || "none"}
GOALS: ${goals.map((g) => `${g.title} (${g.status})`).join("; ") || "none"}
LINKED: ${linkedItems.map((l) => `${l.title} [${l.linkType}]`).join("; ") || "none"}
`.trim();

  const systemPrompt = DAYBOOK_SYSTEM_PROMPTS[systemPromptKey] ?? DAYBOOK_SYSTEM_PROMPTS.base;

  const messages = [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\n${systemPrompt}\n\n--- USER'S DATA ---\n${contextBlock}`,
    },
  ];

  if (conversationHistory.summary) {
    messages.push({
      role: "system",
      content: `Previous conversation summary: ${conversationHistory.summary}`,
    });
  }

  const recentHistory = (conversationHistory.messages ?? []).slice(-10);
  for (const msg of recentHistory) {
    messages.push({ role: msg.role, content: msg.content });
  }

  messages.push({ role: "user", content: userMessage });
  return messages;
}

// ─── Quick action prompts (one-shot, no conversation) ─────────────

export function buildRoadmapPrompt(skillTitle, level, category) {
  return [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\nGenerate a learning roadmap as JSON. Format:
{ "steps": [{ "step": "description", "done": false }] }
Include 6-10 steps progressing from current level to mastery. Be specific to the skill, not generic.`,
    },
    {
      role: "user",
      content: `Generate a learning roadmap for: "${skillTitle}"
Current level: ${level || "beginner"}
Category: ${category || "general"}`,
    },
  ];
}

export function buildWordOfDayPrompt(existingWords, language) {
  return [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\n${DAYBOOK_SYSTEM_PROMPTS.vocabHelper}\n\nReturn JSON:
{ "word": "...", "pronunciation": "...", "meaning": "...", "example": "...", "etymology": "...", "wordType": "noun|verb|adjective|etc" }
Pick a word that's useful, not too obscure, and NOT already in the user's vocabulary.`,
    },
    {
      role: "user",
      content: `Suggest a word of the day.
Language: ${language || "english"}
Words I already know: ${existingWords.slice(0, 50).join(", ") || "none yet"}`,
    },
  ];
}

export function buildFlashcardGenerationPrompt(topic, count, existingFronts) {
  return [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\n${DAYBOOK_SYSTEM_PROMPTS.flashcardGenerator}`,
    },
    {
      role: "user",
      content: `Generate ${count || 10} flashcards about: "${topic}"
Do NOT duplicate these existing cards: ${existingFronts.slice(0, 30).join("; ") || "none"}
Return JSON: { "cards": [{ "front": "...", "back": "..." }] }`,
    },
  ];
}