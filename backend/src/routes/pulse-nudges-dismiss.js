import express from "express";
import { pool } from "../db/connection.js";

const router = express.Router();

// POST /pulse/nudges/dismiss — dismiss a nudge
router.post("/", async (req, res) => {
  try {
    const { nudge_id, reappear_after } = req.body;
    if (!nudge_id) return res.status(400).json({ error: "nudge_id required" });

    await pool.query(
      `INSERT INTO pulse_nudge_dismissals (nudge_id, reappear_after)
       VALUES ($1, $2)
       ON CONFLICT (nudge_id) DO UPDATE
         SET dismissed_at = NOW(), reappear_after = EXCLUDED.reappear_after`,
      [nudge_id, reappear_after || null]
    );
    res.json({ dismissed: nudge_id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /pulse/nudges/dismissed — list active dismissals
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT nudge_id, dismissed_at, reappear_after
       FROM pulse_nudge_dismissals
       WHERE reappear_after IS NULL OR reappear_after > NOW()`
    );
    res.json({ dismissed: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;