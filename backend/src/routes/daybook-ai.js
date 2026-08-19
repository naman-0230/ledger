import express from "express";
import { daybookChat, getDaybookUsageToday, getDaybookUsageState, getDaybookUsageHistory } from "../services/daybookAi.js";
import {
  buildItemContext,
  buildSectionContext,
  getConversationHistory,
  saveConversation,
} from "../services/aiContextBuilder.js";
import {
  buildSkillChatMessages,
  buildKnowledgeChatMessages,
  buildCookingChatMessages,
  buildHobbyChatMessages,
  buildTravelChatMessages,
  buildGenericChatMessages,
  buildRoadmapPrompt,
  buildWordOfDayPrompt,
  buildFlashcardGenerationPrompt,
  buildRecipeSuggestionPrompt,
  buildItineraryPrompt,
  buildPackingListPrompt,
  buildReviewHintPrompt,
} from "../utils/daybookAiPrompts.js";
import { pool } from "../db/connection.js";

const router = express.Router();

// Map item types to their system prompt key + message builder
const TYPE_CONFIG = {
  skill:      { promptKey: "skillCoach",        builder: buildSkillChatMessages },
  knowledge:  { promptKey: "knowledgeTutor",    builder: buildKnowledgeChatMessages },
  cooking:    { promptKey: "cookingAdvisor",     builder: buildCookingChatMessages },
  hobby:      { promptKey: "hobbyCoach",        builder: buildHobbyChatMessages },
  trip:       { promptKey: "travelPlanner",     builder: buildTravelChatMessages },
  vocabulary: { promptKey: "vocabHelper",       builder: null },
  flashcard:  { promptKey: "flashcardGenerator", builder: null },
};

// ─── POST /ai/daybook/chat ──────────────────────────
// Main conversational endpoint. Item-aware, persistent memory.
router.post("/chat", async (req, res) => {
  try {
    const { message, itemId, section, contextType } = req.body;

    if (!message || !section || !contextType) {
      return res.status(400).json({ error: "message, section, and contextType required" });
    }

    // Build context from user's data
    let context;
    if (itemId) {
      context = await buildItemContext(itemId);
      if (!context) {
        return res.status(404).json({ error: "Item not found" });
      }
    } else {
      // Section-level chat (no specific item)
      const sectionCtx = await buildSectionContext(section, contextType);
      context = {
        item: { title: `${section} overview`, section, type: contextType, details: {} },
        linkedItems: [],
        siblings: sectionCtx.items,
        goals: [],
      };
    }

    // Fetch persistent conversation history
    const convoHistory = await getConversationHistory(section, itemId, contextType);

    // Build messages with context + history
    const config = TYPE_CONFIG[contextType];
    let messages;

    if (config?.builder) {
      messages = config.builder(context, convoHistory, message);
    } else {
      messages = buildGenericChatMessages(
        context,
        convoHistory,
        message,
        config?.promptKey ?? "base",
      );
    }

    // Call AI
    const result = await daybookChat(messages, {
      temperature: 0.5,
      maxTokens: 1500,
    });

    // Save to persistent conversation
    const updatedMessages = [
      ...(convoHistory.messages ?? []),
      { role: "user", content: message, timestamp: new Date().toISOString() },
      { role: "assistant", content: result.content, timestamp: new Date().toISOString() },
    ];

    await saveConversation(section, itemId, contextType, updatedMessages);

    res.json({
      reply: result.content,
      usage: result.usage,
      model: result.model,
      conversationLength: updatedMessages.length,
    });
  } catch (err) {
    console.error("Daybook AI chat error:", err);
    res.status(500).json({ error: err.message || "AI request failed" });
  }
});

// ─── POST /ai/daybook/roadmap ──────────────────────────
// One-shot: generate a skill roadmap
router.post("/roadmap", async (req, res) => {
  try {
    const { skillTitle, level, category } = req.body;
    if (!skillTitle) return res.status(400).json({ error: "skillTitle required" });

    const messages = buildRoadmapPrompt(skillTitle, level, category);
    const result = await daybookChat(messages, {
      temperature: 0.4,
      maxTokens: 1000,
      json: true,
    });

    let parsed;
    try {
      parsed = JSON.parse(result.content);
    } catch {
      parsed = { steps: [] };
    }

    res.json({
      steps: (parsed.steps ?? []).map((s, i) => ({
        id: `ai_${Date.now().toString(36)}_${i}`,
        step: s.step ?? s.description ?? "",
        done: false,
      })),
      usage: result.usage,
      model: result.model,
    });
  } catch (err) {
    console.error("Daybook AI roadmap error:", err);
    res.status(500).json({ error: err.message || "Roadmap generation failed" });
  }
});

// ─── POST /ai/daybook/word-of-day ──────────────────────────
router.post("/word-of-day", async (req, res) => {
  try {
    const { language, recentlySuggested = [] } = req.body;

    // Fetch existing vocab words to avoid duplicates
    const { rows } = await pool.query(
      `SELECT title FROM hub_items
       WHERE section = 'grow' AND type = 'vocabulary' AND is_archived = FALSE`,
    );
    const existingWords = rows.map((r) => r.title.toLowerCase());

    // Combine existing words + recently suggested (from client cache) to avoid repeats
    const allExcluded = [
      ...existingWords,
      ...recentlySuggested.map((w) => w.toLowerCase()),
    ];

    const messages = buildWordOfDayPrompt(allExcluded, language || "english");
    const result = await daybookChat(messages, {
      temperature: 0.9,  // Higher temperature for variety
      maxTokens: 500,
      json: true,
    });

    let parsed;
    try {
      parsed = JSON.parse(result.content);
    } catch {
      parsed = { word: "serendipity", meaning: "The occurrence of happy accidents", example: "It was pure serendipity that they met." };
    }

    res.json({
      ...parsed,
      usage: result.usage,
      model: result.model,
    });
  } catch (err) {
    console.error("Daybook AI word-of-day error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /ai/daybook/flashcards ──────────────────────────
router.post("/flashcards", async (req, res) => {
  try {
    const { topic, count, deck } = req.body;
    if (!topic) return res.status(400).json({ error: "topic required" });

    // Fetch existing cards to avoid duplicates
    const { rows } = await pool.query(
      `SELECT title FROM hub_items
       WHERE section = 'grow' AND type = 'flashcard' AND is_archived = FALSE
       ${deck ? "AND details->>'deck' = $1" : ""}
       LIMIT 100`,
      deck ? [deck] : [],
    );
    const existingFronts = rows.map((r) => r.title);

    const messages = buildFlashcardGenerationPrompt(topic, count || 10, existingFronts);
    const result = await daybookChat(messages, {
      temperature: 0.5,
      maxTokens: 2000,
      json: true,
    });

    let parsed;
    try {
      parsed = JSON.parse(result.content);
    } catch {
      parsed = { cards: [] };
    }

    res.json({
      cards: parsed.cards ?? [],
      usage: result.usage,
      model: result.model,
    });
  } catch (err) {
    console.error("Daybook AI flashcards error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /ai/daybook/recipe ──────────────────────────
router.post("/recipe", async (req, res) => {
  try {
    const { cuisines = [], ingredients = [], difficulty } = req.body;

    const messages = buildRecipeSuggestionPrompt(cuisines, ingredients, difficulty);
    const result = await daybookChat(messages, {
      temperature: 0.6,
      maxTokens: 1500,
      json: true,
    });

    let parsed;
    try {
      parsed = JSON.parse(result.content);
    } catch {
      parsed = {};
    }

    res.json({
      recipe: parsed,
      usage: result.usage,
      model: result.model,
    });
  } catch (err) {
    console.error("Daybook AI recipe error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /ai/daybook/itinerary ──────────────────────────
router.post("/itinerary", async (req, res) => {
  try {
    const { destination, days, purpose, interests = [] } = req.body;
    if (!destination) return res.status(400).json({ error: "destination required" });

    const messages = buildItineraryPrompt(destination, days || 5, purpose, interests);
    const result = await daybookChat(messages, {
      temperature: 0.5,
      maxTokens: 3000,
      json: true,
    });

    let parsed;
    try {
      parsed = JSON.parse(result.content);
    } catch {
      parsed = { days: [] };
    }

    res.json({
      itinerary: parsed,
      usage: result.usage,
      model: result.model,
    });
  } catch (err) {
    console.error("Daybook AI itinerary error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /ai/daybook/packing ──────────────────────────
router.post("/packing", async (req, res) => {
  try {
    const { destination, days, season, tripType } = req.body;
    if (!destination) return res.status(400).json({ error: "destination required" });

    const messages = buildPackingListPrompt(destination, days || 7, season, tripType);
    const result = await daybookChat(messages, {
      temperature: 0.4,
      maxTokens: 1500,
      json: true,
    });

    let parsed;
    try {
      parsed = JSON.parse(result.content);
    } catch {
      parsed = { items: [] };
    }

    res.json({
      items: parsed.items ?? [],
      usage: result.usage,
      model: result.model,
    });
  } catch (err) {
    console.error("Daybook AI packing error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /ai/daybook/review-hint ──────────────────────────
// Called when user presses "Again" during spaced repetition
router.post("/review-hint", async (req, res) => {
  try {
    const { word, meaning, previousAttempt } = req.body;
    if (!word || !meaning) {
      return res.status(400).json({ error: "word and meaning required" });
    }

    const messages = buildReviewHintPrompt(word, meaning, previousAttempt);
    const result = await daybookChat(messages, {
      temperature: 0.7,
      maxTokens: 300,
    });

    res.json({
      hint: result.content.trim(),
      usage: result.usage,
      model: result.model,
    });
  } catch (err) {
    console.error("Daybook AI review-hint error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /ai/daybook/conversation ──────────────────────────
// Fetch conversation history for an item
router.get("/conversation", async (req, res) => {
  try {
    const { section, itemId, contextType } = req.query;
    if (!section || !contextType) {
      return res.status(400).json({ error: "section and contextType required" });
    }

    const convo = await getConversationHistory(
      section,
      itemId ? Number(itemId) : null,
      contextType,
    );

    res.json(convo);
  } catch (err) {
    console.error("Fetch conversation error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── DELETE /ai/daybook/conversation ──────────────────────────
// Clear conversation for an item (start fresh)
router.delete("/conversation", async (req, res) => {
  try {
    const { section, itemId, contextType } = req.body;

    // Special case: clear ALL conversations
    if (section === "all" || contextType === "all") {
      const result = await pool.query("DELETE FROM daybook_ai_conversations");
      return res.json({ ok: true, deleted: result.rowCount });
    }

    if (!section || !contextType) {
      return res.status(400).json({ error: "section and contextType required" });
    }

    const conditions = ["section = $1", "context_type = $2"];
    const params = [section, contextType];

    if (itemId) {
      conditions.push("item_id = $3");
      params.push(Number(itemId));
    } else {
      conditions.push("item_id IS NULL");
    }

    const result = await pool.query(
      `DELETE FROM daybook_ai_conversations WHERE ${conditions.join(" AND ")}`,
      params,
    );

    res.json({ ok: true, deleted: result.rowCount });
  } catch (err) {
    console.error("Clear conversation error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /ai/daybook/usage ──────────────────────────
router.get("/usage", async (req, res) => {
  try {
    const usage = await getDaybookUsageToday();
    res.json({ usage });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /ai/daybook/usage/state ──────────────────────────
// Full usage state with thresholds + history
router.get("/usage/state", async (req, res) => {
  try {
    const state = await getDaybookUsageState();
    const history = await getDaybookUsageHistory(7);
    res.json({ ...state, history });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;