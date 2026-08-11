import express from "express";
import { pool } from "../db/connection.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM pulse_topics ORDER BY created_at DESC`
    );
    res.json({ topics: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      topic,
      description,
      keywords = [],
      priority_boost,
    } = req.body;
    if (!topic) return res.status(400).json({ error: "topic required" });

    const result = await pool.query(
      `INSERT INTO pulse_topics (topic, description, keywords, priority_boost)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [topic, description || null, keywords, priority_boost || null]
    );
    res.json({ topic: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { topic, description, keywords, priority_boost, is_active } = req.body;
    const result = await pool.query(
      `UPDATE pulse_topics
       SET topic = COALESCE($1, topic),
           description = $2,
           keywords = COALESCE($3, keywords),
           priority_boost = $4,
           is_active = COALESCE($5, is_active)
       WHERE id = $6 RETURNING *`,
      [topic, description, keywords, priority_boost, is_active, id]
    );
    res.json({ topic: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    await pool.query(`DELETE FROM pulse_topics WHERE id = $1`, [req.params.id]);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;