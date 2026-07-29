import express from "express";
import { pool } from "../db/connection.js";

const router = express.Router();

// Map DB row (snake_case) → API shape (camelCase)
function mapCheckin(row) {
  return {
    id: row.id,
    habitId: row.habit_id,
    checkedDate:
      row.checked_date instanceof Date
        ? row.checked_date.toISOString().slice(0, 10)
        : row.checked_date,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

// ─── LIST ──────────────────────────

router.get("/", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT * FROM habit_checkins ORDER BY checked_date DESC",
    );
    res.json({ checkins: rows.map(mapCheckin) });
  } catch (err) {
    console.error("List checkins failed:", err);
    res.status(500).json({ error: "Could not load check-ins." });
  }
});

// ─── TOGGLE CHECKIN ──────────────────────────
// If a check-in exists for this habit + date → delete it (uncheck).
// Otherwise → create it (check).

router.post("/", async (req, res) => {
  try {
    const body = req.body ?? {};
    const habitId = Number(body.habitId);
    const checkedDate =
      typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : "";

    if (!Number.isSafeInteger(habitId) || habitId < 1 || !checkedDate) {
      return res
        .status(400)
        .json({ error: "A habit and date are required." });
    }

    // Look for existing check-in
    const existing = await pool.query(
      `SELECT id FROM habit_checkins
       WHERE habit_id = $1 AND checked_date = $2`,
      [habitId, checkedDate],
    );

    if (existing.rows.length > 0) {
      // Toggle OFF — delete the check-in
      await pool.query("DELETE FROM habit_checkins WHERE id = $1", [
        existing.rows[0].id,
      ]);
      return res.json({ checked: false, habitId, date: checkedDate });
    }

    // Toggle ON — create the check-in
    const { rows } = await pool.query(
      `INSERT INTO habit_checkins (habit_id, checked_date)
       VALUES ($1, $2)
       RETURNING *`,
      [habitId, checkedDate],
    );

    res.json({ checked: true, checkin: mapCheckin(rows[0]) });
  } catch (err) {
    console.error("Toggle checkin failed:", err);
    res.status(400).json({ error: "Could not update check-in." });
  }
});

export default router;