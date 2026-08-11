import express from "express";
import { pool } from "../db/connection.js";

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const { emailId, field, aiValue, userValue, note } = req.body;
    if (!emailId || !field || !userValue) {
      return res.status(400).json({ error: "emailId, field, userValue required" });
    }

    // Log the feedback
    await pool.query(
      `INSERT INTO pulse_ai_feedback (email_id, field, ai_value, user_value, note)
       VALUES ($1, $2, $3, $4, $5)`,
      [emailId, field, aiValue || null, userValue, note || null]
    );

    // Apply the user's override to the email
    const allowedFields = {
      priority: "ai_priority",
      category: "ai_category",
      sentiment: "ai_sentiment",
      action_needed: "ai_action_needed",
    };
    const column = allowedFields[field];
    if (column) {
      await pool.query(
        `UPDATE pulse_emails SET ${column} = $1 WHERE id = $2`,
        [userValue, emailId]
      );
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/stats", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT field, ai_value, user_value, COUNT(*) as count
       FROM pulse_ai_feedback
       WHERE created_at > NOW() - INTERVAL '30 days'
       GROUP BY field, ai_value, user_value
       ORDER BY count DESC
       LIMIT 20`
    );
    res.json({ stats: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;