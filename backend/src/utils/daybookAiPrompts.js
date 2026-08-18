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

export function buildWordOfDayPrompt(excludedWords, language) {
  return [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\n${DAYBOOK_SYSTEM_PROMPTS.vocabHelper}\n\nReturn JSON:
{ "word": "...", "pronunciation": "...", "meaning": "...", "example": "...", "etymology": "...", "wordType": "noun|verb|adjective|etc" }
Pick a word that's:
1. Useful and interesting (not obscure academic jargon)
2. NOT in the excluded list below — pick something COMPLETELY DIFFERENT
3. Appropriate for an intermediate-to-advanced learner
4. A real word with practical value

CRITICAL: You MUST pick a different word every time. Never repeat a word from the excluded list.`,
    },
    {
      role: "user",
      content: `Suggest a word of the day.
Language: ${language || "english"}
DO NOT suggest any of these words (I already know them or they were recently suggested): ${excludedWords.slice(0, 100).join(", ") || "none yet"}`,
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

// ─── Cooking-specific message builder ─────────────

export function buildCookingChatMessages(context, conversationHistory, userMessage) {
  const { item, linkedItems, siblings } = context;
  const d = item.details ?? {};

  const ingredients = (d.ingredients ?? []).join(", ") || "none listed";
  const cookSummary = d._cookHistorySummary;
  const cookHistoryText = cookSummary
    ? `Cooked ${cookSummary.totalCooks} times. Avg quality: ${cookSummary.avgQuality ?? "N/A"}/5.
Last cook: ${cookSummary.lastCook?.date ?? "?"} — "${cookSummary.lastCook?.note ?? "no notes"}" (${cookSummary.lastCook?.quality ?? "?"}★)
Recent cooks: ${cookSummary.recentCooks.map((c) => `[${c.date}] ${c.note} (${c.quality}★)`).join("; ")}`
    : "no cook history";

  const methodText = d.method
    ? `Method:\n${d.method.slice(0, 800)}`
    : "no method recorded";

  const contextBlock = `
RECIPE: "${item.title}"
Status: ${item.status} | Difficulty: ${d.difficulty ?? "not set"} | Rating: ${d.rating ?? 0}/5
Cuisine: ${d.cuisine ?? "not set"} | Servings: ${d.servings ?? "?"}
Prep time: ${d.prepTime ?? "?"}min | Cook time: ${d.cookTime ?? "?"}min
Ingredients: ${ingredients}
${methodText}
Cook history: ${cookHistoryText}
Next action: ${d.nextAction ?? "none"}
Notes: ${item.note ?? "none"}

OTHER RECIPES: ${siblings.map((s) => `${s.title} (${s.status})`).join("; ") || "none"}
`.trim();

  const messages = [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\n${DAYBOOK_SYSTEM_PROMPTS.cookingAdvisor}\n\n--- USER'S DATA ---\n${contextBlock}`,
    },
  ];

  if (conversationHistory.summary) {
    messages.push({ role: "system", content: `Previous conversation summary: ${conversationHistory.summary}` });
  }

  for (const msg of (conversationHistory.messages ?? []).slice(-10)) {
    messages.push({ role: msg.role, content: msg.content });
  }

  messages.push({ role: "user", content: userMessage });
  return messages;
}

// ─── Hobby-specific message builder ─────────────

export function buildHobbyChatMessages(context, conversationHistory, userMessage) {
  const { item, linkedItems, siblings, goals } = context;
  const d = item.details ?? {};

  const practiceLog = d._practiceLogSummary;
  const practiceSummary = practiceLog
    ? `${practiceLog.totalSessions} sessions, last: ${practiceLog.lastSession?.date ?? "never"}`
    : "no sessions logged";

  const achievements = (d.achievements ?? [])
    .map((a) => `${a.text} [${a.done ? "✓" : " "}]`)
    .join(", ") || "none";

  const contextBlock = `
HOBBY: "${item.title}"
Status: ${item.status} | Intensity: ${d.intensity ?? "regular"} | Category: ${d.category ?? "other"}
Enjoyment: ${d.enjoymentRating ?? 0}/5
Frequency goal: ${d.frequencyGoal ?? "none"}
Location: ${d.location ?? "none"}
Equipment: ${(d.equipment ?? []).join(", ") || "none"}
Practice: ${practiceSummary}
Achievements: ${achievements}
Next action: ${d.nextAction ?? "none"}
Notes: ${item.note ?? "none"}

OTHER HOBBIES: ${siblings.map((s) => `${s.title} (${s.status})`).join("; ") || "none"}
GOALS: ${goals.map((g) => `${g.title} (${g.status})`).join("; ") || "none"}
LINKED: ${linkedItems.map((l) => `${l.title} [${l.linkType}]`).join("; ") || "none"}
`.trim();

  const messages = [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\n${DAYBOOK_SYSTEM_PROMPTS.hobbyCoach}\n\n--- USER'S DATA ---\n${contextBlock}`,
    },
  ];

  if (conversationHistory.summary) {
    messages.push({ role: "system", content: `Previous conversation summary: ${conversationHistory.summary}` });
  }

  for (const msg of (conversationHistory.messages ?? []).slice(-10)) {
    messages.push({ role: msg.role, content: msg.content });
  }

  messages.push({ role: "user", content: userMessage });
  return messages;
}

// ─── Travel-specific message builder ─────────────

export function buildTravelChatMessages(context, conversationHistory, userMessage) {
  const { item, linkedItems, siblings } = context;
  const d = item.details ?? {};

  const places = (d.placesToVisit ?? [])
    .map((p) => `${p.name} [${p.visited ? "visited" : "planned"}]${p.category ? ` (${p.category})` : ""}`)
    .join(", ") || "none";

  const bookings = (d.bookingReferences ?? [])
    .map((b) => `${b.label}: ${b.ref}`)
    .join(", ") || "none";

  const contextBlock = `
TRIP: "${item.title}"
Status: ${item.status} | Purpose: ${d.purpose ?? "not set"} | Type: ${d.tripType ?? "not set"}
Country: ${d.country ?? "?"} | City: ${d.city ?? "?"}
Dates: ${d.startDate ?? "?"} → ${d.endDate ?? "?"}
Transport: ${d.transport ?? "?"} | Accommodation: ${d.accommodation ?? "?"}
Budget: ${item.amount ?? "not set"} ${item.currency ?? ""}
Local currency: ${d.localCurrency ?? "?"} | Language: ${d.language ?? "?"} | Timezone: ${d.timezone ?? "?"}
Weather: ${d.weatherNotes ?? "not set"}
Visa: ${d.visaStatus ?? "not set"}
Places to visit: ${places}
Bookings: ${bookings}
Next action: ${d.nextAction ?? "none"}
Notes: ${item.note ?? "none"}

LINKED: ${linkedItems.map((l) => `${l.title} [${l.linkType}]`).join("; ") || "none"}
`.trim();

  const messages = [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\n${DAYBOOK_SYSTEM_PROMPTS.travelPlanner}\n\n--- USER'S DATA ---\n${contextBlock}`,
    },
  ];

  if (conversationHistory.summary) {
    messages.push({ role: "system", content: `Previous conversation summary: ${conversationHistory.summary}` });
  }

  for (const msg of (conversationHistory.messages ?? []).slice(-10)) {
    messages.push({ role: msg.role, content: msg.content });
  }

  messages.push({ role: "user", content: userMessage });
  return messages;
}

// ─── One-shot: Recipe suggestion ─────────────

export function buildRecipeSuggestionPrompt(cuisines, ingredients, difficulty) {
  return [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\n${DAYBOOK_SYSTEM_PROMPTS.cookingAdvisor}\n\nSuggest a recipe as JSON:
{ "title": "...", "cuisine": "...", "difficulty": "easy|medium|hard", "servings": N, "prepTime": N, "cookTime": N, "ingredients": ["..."], "method": "step-by-step..." }
Be specific and practical. Match the user's demonstrated skill level and preferences.`,
    },
    {
      role: "user",
      content: `Suggest a recipe I haven't tried.
Cuisines I've cooked: ${cuisines.join(", ") || "various"}
Ingredients I like: ${ingredients.join(", ") || "open to anything"}
Preferred difficulty: ${difficulty || "any"}`,
    },
  ];
}

// ─── One-shot: Travel itinerary ─────────────

export function buildItineraryPrompt(destination, days, purpose, interests) {
  return [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\n${DAYBOOK_SYSTEM_PROMPTS.travelPlanner}\n\nGenerate a day-by-day itinerary as JSON:
{ "days": [{ "dayNumber": 1, "items": [{ "time": "09:00", "title": "...", "category": "attraction|food|activity|transport|rest", "location": "...", "cost": N, "note": "..." }] }] }
Be specific to the destination. Include estimated costs in local currency. Mix activities, food, and rest.`,
    },
    {
      role: "user",
      content: `Generate a ${days}-day itinerary for ${destination}.
Trip purpose: ${purpose || "leisure"}
My interests: ${interests.join(", ") || "food, culture, sightseeing"}`,
    },
  ];
}

// ─── One-shot: Packing list ─────────────

export function buildPackingListPrompt(destination, days, season, tripType) {
  return [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\n${DAYBOOK_SYSTEM_PROMPTS.travelPlanner}\n\nGenerate a packing list as JSON:
{ "items": [{ "title": "...", "category": "clothing|tech|docs|toiletries|medical|gear|other", "importance": "must|important|nice", "quantity": N }] }
Be specific to the destination, season, and trip type. Prioritize essentials.`,
    },
    {
      role: "user",
      content: `Generate a packing list for: ${destination}
Duration: ${days} days
Season/weather: ${season || "unknown"}
Trip type: ${tripType || "leisure"}`,
    },
  ];
}

// ─── One-shot: Vocab review hint ─────────────

export function buildReviewHintPrompt(word, meaning, previousAttempt) {
  return [
    {
      role: "system",
      content: `${DAYBOOK_SYSTEM_PROMPTS.base}\n\n${DAYBOOK_SYSTEM_PROMPTS.vocabHelper}\n\nThe user just failed to recall this word during spaced repetition review. Explain it differently to help them remember. Use a mnemonic, visual image, etymological trick, or surprising connection. Keep it under 3 sentences. Be memorable, not textbook-ish.`,
    },
    {
      role: "user",
      content: `I couldn't remember this word:
Word: "${word}"
Meaning: "${meaning}"
${previousAttempt ? `My wrong guess: "${previousAttempt}"` : ""}
Help me remember it with a different angle.`,
    },
  ];
}