import express from "express";
import { searchEmails, askQuestion } from "../services/searchService.js";

const router = express.Router();

// GET /pulse/search?q=text
router.get("/", async (req, res) => {
  try {
    const { q, limit = 20, offset = 0 } = req.query;
    const result = await searchEmails(q, {
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10),
    });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// POST /pulse/search/ask { question }
router.post("/ask", async (req, res) => {
  try {
    const { question } = req.body;
    if (!question) return res.status(400).json({ error: "question required" });
    const result = await askQuestion(question);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;