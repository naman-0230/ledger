import express from "express";
import { pool } from "../db/connection.js";

const router = express.Router();

// ─── GET /pulse/settings ──────────────────────────
// List all settings as object
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT key, value FROM pulse_settings ORDER BY key`
    );
    const settings = {};
    for (const row of result.rows) {
      settings[row.key] = row.value;
    }
    res.json({ settings });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── PATCH /pulse/settings/:key ──────────────────────────
// Update a single setting
router.patch("/:key", async (req, res) => {
  try {
    const { key } = req.params;
    const { value } = req.body;

    if (value === undefined) {
      return res.status(400).json({ error: "value required" });
    }

    await pool.query(
      `INSERT INTO pulse_settings (key, value)
       VALUES ($1, $2::jsonb)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [key, JSON.stringify(value)]
    );

    res.json({ key, value });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── PUT /pulse/settings ──────────────────────────
// Bulk update (send object with multiple keys)
router.put("/", async (req, res) => {
  try {
    const { settings } = req.body;
    if (!settings || typeof settings !== "object") {
      return res.status(400).json({ error: "settings object required" });
    }

    for (const [key, value] of Object.entries(settings)) {
      await pool.query(
        `INSERT INTO pulse_settings (key, value)
         VALUES ($1, $2::jsonb)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [key, JSON.stringify(value)]
      );
    }

    res.json({ updated: Object.keys(settings) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;