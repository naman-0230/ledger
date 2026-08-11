import express from "express";
import { pool } from "../db/connection.js";

const router = express.Router();

// List all rules
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM pulse_sender_rules ORDER BY created_at DESC`
    );
    res.json({ rules: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create rule
router.post("/", async (req, res) => {
  try {
    const {
      match_pattern,
      match_type = "exact",
      set_priority,
      set_category,
      skip_ai = false,
      auto_archive = false,
      add_tags = [],
      note,
    } = req.body;

    if (!match_pattern) {
      return res.status(400).json({ error: "match_pattern required" });
    }

    const result = await pool.query(
      `INSERT INTO pulse_sender_rules (
        match_pattern, match_type, set_priority, set_category,
        skip_ai, auto_archive, add_tags, note
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [
        match_pattern,
        match_type,
        set_priority || null,
        set_category || null,
        skip_ai,
        auto_archive,
        add_tags,
        note || null,
      ]
    );
    res.json({ rule: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update rule
router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const {
      match_pattern,
      match_type,
      set_priority,
      set_category,
      skip_ai,
      auto_archive,
      add_tags,
      note,
      is_active,
    } = req.body;

    const result = await pool.query(
      `UPDATE pulse_sender_rules
       SET match_pattern = COALESCE($1, match_pattern),
           match_type = COALESCE($2, match_type),
           set_priority = $3,
           set_category = $4,
           skip_ai = COALESCE($5, skip_ai),
           auto_archive = COALESCE($6, auto_archive),
           add_tags = COALESCE($7, add_tags),
           note = $8,
           is_active = COALESCE($9, is_active)
       WHERE id = $10
       RETURNING *`,
      [
        match_pattern,
        match_type,
        set_priority,
        set_category,
        skip_ai,
        auto_archive,
        add_tags,
        note,
        is_active,
        id,
      ]
    );
    res.json({ rule: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete rule
router.delete("/:id", async (req, res) => {
  try {
    await pool.query(`DELETE FROM pulse_sender_rules WHERE id = $1`, [req.params.id]);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;