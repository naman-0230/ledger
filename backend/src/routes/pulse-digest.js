import express from "express";
import { generateDigest } from "../services/digestGenerator.js";
import { generateEveningWrapUp } from "../services/digestGenerators/eveningWrapUp.js";
import { generateWeeklyDigest } from "../services/digestGenerators/weeklyDigest.js";
import { generateMonthlyDigest } from "../services/digestGenerators/monthlyDigest.js";
import { saveDigest } from "../services/digestScheduler.js";
import { pool } from "../db/connection.js";

const router = express.Router();

// ─── GET /pulse/digest/today ──────────────────────────
// Daily morning digest (unchanged)
router.get("/today", async (req, res) => {
  try {
    const digest = await generateDigest();
    res.json(digest);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /pulse/digest/evening ──────────────────────────
router.get("/evening", async (req, res) => {
  try {
    const { date, force } = req.query;
    const today = date || new Date().toISOString().slice(0, 10);

    // Check cache
    if (!force) {
      const cached = await pool.query(
        `SELECT * FROM pulse_digests
         WHERE digest_type = 'evening' AND period_start = $1`,
        [today]
      );
      if (cached.rows.length > 0) {
        return res.json({ ...cached.rows[0], cached: true });
      }
    }

    const digest = await generateEveningWrapUp(today);
    const saved = await saveDigest(digest);
    res.json({ ...saved, cached: false });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /pulse/digest/weekly ──────────────────────────
router.get("/weekly", async (req, res) => {
  try {
    const { date, force } = req.query;
    const anchor = date || new Date().toISOString().slice(0, 10);

    if (!force) {
      const preview = await generateWeeklyDigest(anchor);
      const cached = await pool.query(
        `SELECT * FROM pulse_digests
         WHERE digest_type = 'weekly' AND period_start = $1`,
        [preview.period_start]
      );
      if (cached.rows.length > 0) {
        return res.json({ ...cached.rows[0], cached: true });
      }
    }

    const digest = await generateWeeklyDigest(anchor);
    const saved = await saveDigest(digest);
    res.json({ ...saved, cached: false });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /pulse/digest/monthly ──────────────────────────
router.get("/monthly", async (req, res) => {
  try {
    const { date, force } = req.query;
    const anchor = date || new Date().toISOString().slice(0, 10);

    if (!force) {
      const preview = await generateMonthlyDigest(anchor);
      const cached = await pool.query(
        `SELECT * FROM pulse_digests
         WHERE digest_type = 'monthly' AND period_start = $1`,
        [preview.period_start]
      );
      if (cached.rows.length > 0) {
        return res.json({ ...cached.rows[0], cached: true });
      }
    }

    const digest = await generateMonthlyDigest(anchor);
    const saved = await saveDigest(digest);
    res.json({ ...saved, cached: false });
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
// List digests (all types)
router.get("/", async (req, res) => {
  try {
    const { limit = 30, type } = req.query;
    const params = [parseInt(limit, 10)];
    let where = "";
    if (type) {
      where = "WHERE digest_type = $2";
      params.push(type);
    }

    const result = await pool.query(
      `SELECT id, digest_type, digest_date, period_start, period_end,
              summary, urgent_count, important_count, total_count, created_at
       FROM pulse_digests
       ${where}
       ORDER BY period_start DESC
       LIMIT $1`,
      params
    );
    res.json({ digests: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /pulse/digest/:date ──────────────────────────
// Legacy: daily digest by date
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

export default router;