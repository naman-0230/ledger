import express from "express";
import { generateDigest } from "../services/digestGenerator.js";
import { pool } from "../db/connection.js";

const router = express.Router();

// ─── GET /pulse/digest/today ──────────────────────────
router.get("/today", async (req, res) => {
  try {
    const digest = await generateDigest();
    res.json(digest);
  } catch (err) {
    console.error("Digest error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /pulse/digest/:date ──────────────────────────
// Format: YYYY-MM-DD
router.get("/:date", async (req, res) => {
  try {
    const { date } = req.params;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: "Date must be YYYY-MM-DD" });
    }
    const digest = await generateDigest(date);
    res.json(digest);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/digest/regenerate ──────────────────────────
router.post("/regenerate", async (req, res) => {
  try {
    const { date = null } = req.body;
    const digest = await generateDigest(date, true);
    res.json(digest);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /pulse/digest ──────────────────────────
// List recent digests
router.get("/", async (req, res) => {
  try {
    const { limit = 14 } = req.query;
    const result = await pool.query(
      `SELECT digest_date, summary, urgent_count, important_count, total_count, created_at
       FROM pulse_digests
       ORDER BY digest_date DESC
       LIMIT $1`,
      [parseInt(limit, 10)]
    );
    res.json({ digests: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;