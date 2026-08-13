import express from "express";
import { getUsageState, getTodayUsage } from "../services/usageTracker.js";
import { pool } from "../db/connection.js";

const router = express.Router();

// GET /pulse/usage/state — current usage + level
router.get("/state", async (req, res) => {
  try {
    const state = await getUsageState();
    res.json(state);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /pulse/usage/history — last N days
router.get("/history", async (req, res) => {
  try {
    const { days = 14 } = req.query;
    const result = await pool.query(
      `SELECT usage_date, total_calls, total_tokens, prompt_tokens, completion_tokens, errors
       FROM pulse_ai_usage_daily
       WHERE usage_date > CURRENT_DATE - INTERVAL '${parseInt(days, 10)} days'
       ORDER BY usage_date DESC`
    );
    res.json({ history: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /pulse/usage/by-operation — breakdown by operation
router.get("/by-operation", async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const result = await pool.query(
      `SELECT 
         operation,
         app_source,
         COUNT(*) as calls,
         SUM(total_tokens) as total_tokens,
         AVG(total_tokens)::INTEGER as avg_tokens,
         AVG(duration_ms)::INTEGER as avg_duration_ms,
         SUM(CASE WHEN success THEN 0 ELSE 1 END) as failures
       FROM pulse_ai_usage
       WHERE created_at > NOW() - INTERVAL '${parseInt(days, 10)} days'
       GROUP BY operation, app_source
       ORDER BY total_tokens DESC NULLS LAST`
    );
    res.json({ breakdown: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /pulse/usage/projection — projected daily usage
router.get("/projection", async (req, res) => {
  try {
    const now = new Date();
    const hoursIntoDay = now.getHours() + now.getMinutes() / 60;
    const today = await getTodayUsage();
    const projectedDaily = hoursIntoDay > 0
      ? Math.round(today.total_tokens * (24 / hoursIntoDay))
      : 0;
    
    res.json({
      current: today.total_tokens,
      hoursElapsed: hoursIntoDay,
      projectedDaily,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;