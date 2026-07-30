import express from "express";
import { pool } from "../db/connection.js";
import { parseId } from "../utils/validation.js";

const router = express.Router();

function mapCheckin(row) {
  return {
    id: row.id,
    habitId: row.habit_id,
    checkedDate: row.checked_date,
    details: row.details ?? {},
    createdAt: new Date(row.created_at).toISOString(),
  };
}

// ─── LIST ──────────────────────────

router.get("/", async (req, res) => {
  try {
    const habitId = req.query.habitId ? Number(req.query.habitId) : null;
    let sql = "SELECT * FROM habit_checkins";
    const params = [];

    if (habitId && Number.isSafeInteger(habitId) && habitId > 0) {
      sql += " WHERE habit_id = $1";
      params.push(habitId);
    }
    sql += " ORDER BY checked_date DESC";

    const { rows } = await pool.query(sql, params);
    res.json({ checkins: rows.map(mapCheckin) });
  } catch (err) {
    console.error("List checkins failed:", err);
    res.status(500).json({ error: "Could not load check-ins." });
  }
});

// ─── TOGGLE / CREATE CHECKIN ──────────────────────────
// If a check-in exists for this habit + date → delete it (uncheck).
// Otherwise → create it (check) with optional details payload.
//
// You can also update an existing check-in's details by sending
// `updateOnly: true` — in that case, no toggle happens, just details merge.

router.post("/", async (req, res) => {
  try {
    const body = req.body ?? {};
    const habitId = Number(body.habitId);
    const checkedDate =
      typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : "";
    const updateOnly = body.updateOnly === true;

    if (!Number.isSafeInteger(habitId) || habitId < 1 || !checkedDate) {
      return res
        .status(400)
        .json({ error: "A habit and date are required." });
    }

    // Clean details payload
    const details = {};
    if (typeof body.note === "string" && body.note.trim()) {
      details.note = body.note.trim().slice(0, 500);
    }
    if (
      body.unitCount !== undefined &&
      body.unitCount !== null &&
      Number.isFinite(Number(body.unitCount))
    ) {
      details.unitCount = Math.max(0, Number(body.unitCount));
    }

    const existing = await pool.query(
      `SELECT id, details FROM habit_checkins
       WHERE habit_id = $1 AND checked_date = $2`,
      [habitId, checkedDate],
    );

    // ─── UPDATE-ONLY MODE (add/update note on existing check-in) ───
    if (updateOnly) {
      if (existing.rows.length === 0) {
        return res
          .status(404)
          .json({ error: "No check-in exists for that date." });
      }
      const merged = { ...(existing.rows[0].details ?? {}), ...details };
      const { rows } = await pool.query(
        `UPDATE habit_checkins SET details = $1
         WHERE id = $2 RETURNING *`,
        [JSON.stringify(merged), existing.rows[0].id],
      );
      return res.json({ checked: true, checkin: mapCheckin(rows[0]) });
    }

    // ─── TOGGLE MODE ───
    if (existing.rows.length > 0) {
      await pool.query("DELETE FROM habit_checkins WHERE id = $1", [
        existing.rows[0].id,
      ]);
      return res.json({ checked: false, habitId, date: checkedDate });
    }

    // New check-in
    const { rows } = await pool.query(
      `INSERT INTO habit_checkins (habit_id, checked_date, details)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [habitId, checkedDate, JSON.stringify(details)],
    );

    res.json({ checked: true, checkin: mapCheckin(rows[0]) });
  } catch (err) {
    console.error("Toggle checkin failed:", err);
    res.status(400).json({ error: "Could not update check-in." });
  }
});

// ─── DELETE (explicit) ──────────────────────────
// Rarely used, but handy for admin fixups.

router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id." });

  try {
    const result = await pool.query(
      "DELETE FROM habit_checkins WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Check-in not found." });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete checkin failed:", err);
    res.status(500).json({ error: "Could not delete." });
  }
});

export default router;