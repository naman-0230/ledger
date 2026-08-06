import express from "express";
import {
  summarize,
  extractTasks,
  categorize,
  generateReply,
  askQuestion,
  generateInsight,
} from "../services/aiProvider.js";

const router = express.Router();

// ─── POST /ai/summarize ──────────────────────────
router.post("/summarize", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: "text required" });
    const result = await summarize(text);
    res.json(result);
  } catch (err) {
    console.error("AI summarize error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /ai/extract-tasks ──────────────────────────
router.post("/extract-tasks", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: "text required" });
    const result = await extractTasks(text);
    res.json(result);
  } catch (err) {
    console.error("AI extract-tasks error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /ai/categorize ──────────────────────────
router.post("/categorize", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: "text required" });
    const result = await categorize(text);
    res.json(result);
  } catch (err) {
    console.error("AI categorize error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /ai/reply ──────────────────────────
router.post("/reply", async (req, res) => {
  try {
    const { original, intent } = req.body;
    if (!original) return res.status(400).json({ error: "original required" });
    const result = await generateReply(original, intent || "");
    res.json(result);
  } catch (err) {
    console.error("AI reply error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /ai/ask ──────────────────────────
router.post("/ask", async (req, res) => {
  try {
    const { question, context } = req.body;
    if (!question || !context)
      return res.status(400).json({ error: "question and context required" });
    const result = await askQuestion(question, context);
    res.json(result);
  } catch (err) {
    console.error("AI ask error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /ai/insight ──────────────────────────
router.post("/insight", async (req, res) => {
  try {
    const { data } = req.body;
    if (!data) return res.status(400).json({ error: "data required" });
    const result = await generateInsight(data);
    res.json(result);
  } catch (err) {
    console.error("AI insight error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /ai/health ──────────────────────────
router.get("/health", (req, res) => {
  res.json({
    provider: process.env.AI_PROVIDER || "groq",
    model: process.env.AI_MODEL || "llama-3.3-70b-versatile",
    ready: !!process.env.GROQ_API_KEY,
  });
});

export default router;