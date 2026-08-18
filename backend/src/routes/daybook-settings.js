import express from "express";
import { pool } from "../db/connection.js";

const router = express.Router();

// ─── GET /daybook-settings ──────────────────────────
// Returns all settings as a flat object
router.get("/", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT key, value FROM daybook_settings ORDER BY key",
    );
    const settings = {};
    for (const row of rows) {
      settings[row.key] = row.value;
    }
    res.json({ settings });
  } catch (err) {
    console.error("Load settings failed:", err);
    res.status(500).json({ error: "Could not load settings." });
  }
});

// ─── PUT /daybook-settings/:key ──────────────────────────
// Upsert a single setting
router.put("/:key", async (req, res) => {
  try {
    const key = req.params.key;
    const { value } = req.body;

    if (!key || key.length > 100) {
      return res.status(400).json({ error: "Invalid key." });
    }

    await pool.query(
      `INSERT INTO daybook_settings (key, value, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE
         SET value = $2, updated_at = NOW()`,
      [key, JSON.stringify(value)],
    );

    res.json({ ok: true, key, value });
  } catch (err) {
    console.error("Save setting failed:", err);
    res.status(400).json({ error: "Could not save setting." });
  }
});

// ─── DELETE /daybook-settings/:key ──────────────────────────
router.delete("/:key", async (req, res) => {
  try {
    await pool.query("DELETE FROM daybook_settings WHERE key = $1", [
      req.params.key,
    ]);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: "Could not delete setting." });
  }
});

export default router;