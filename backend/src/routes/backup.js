import express from "express";
import { pool } from "../db/connection.js";

const router = express.Router();

// Map DB row (snake_case) → API shape (camelCase).
// Backup exports use the same shape as the items API.
function mapItem(row) {
  return {
    id: row.id,
    section: row.section,
    type: row.type,
    title: row.title,
    note: row.note,
    status: row.status,
    tags: row.tags ?? [],
    details: row.details ?? {},
    amount: row.amount,
    currency: row.currency,
    dueDate:
      row.due_date instanceof Date
        ? row.due_date.toISOString().slice(0, 10)
        : row.due_date,
    isPinned: row.is_pinned,
    isArchived: row.is_archived,
    recurrence: row.recurrence,
    recurrenceInterval: row.recurrence_interval,
    lastRolledAt: row.last_rolled_at
      ? new Date(row.last_rolled_at).toISOString()
      : null,
    attachments: row.attachments ?? [],
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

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

// ─── EXPORT BACKUP ──────────────────────────

router.get("/", async (req, res) => {
  try {
    const [itemsResult, checkinsResult] = await Promise.all([
      pool.query("SELECT * FROM hub_items ORDER BY id ASC"),
      pool.query("SELECT * FROM habit_checkins ORDER BY id ASC"),
    ]);

    const items = itemsResult.rows.map(mapItem);
    const checkins = checkinsResult.rows.map(mapCheckin);

    res.json({
      format: "life-hub-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      itemCount: items.length,
      checkinCount: checkins.length,
      items,
      checkins,
    });
  } catch (err) {
    console.error("Backup export failed:", err);
    res.status(500).json({ error: "Could not create backup." });
  }
});

// ─── IMPORT BACKUP ──────────────────────────

router.post("/", async (req, res) => {
  const mode = req.query.mode === "merge" ? "merge" : "replace";
  const confirmed = req.query.confirmed === "true";
  const body = req.body ?? {};

  if (!Array.isArray(body.items) || !Array.isArray(body.checkins)) {
    return res.status(400).json({ error: "This backup file is not valid." });
  }

  if (body.items.length > 5000 || body.checkins.length > 30000) {
    return res.status(400).json({ error: "This backup file is too large." });
  }

  if (mode === "replace" && !confirmed) {
    return res.status(400).json({
      error:
        "Confirmation required. Add ?confirmed=true to replace all data, or ?mode=merge to add alongside existing entries.",
    });
  }

  // Use a transaction so partial imports don't leave the DB in a broken state
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    if (mode === "replace") {
      // Cascade deletes checkins + revisions automatically
      await client.query("DELETE FROM habit_checkins");
      await client.query("DELETE FROM hub_items");
    }

    // For merge mode, build a set of existing signatures to dedupe against
    let existingSignatures = new Set();
    if (mode === "merge") {
      const { rows: existing } = await client.query(
        "SELECT section, title, created_at FROM hub_items",
      );
      existingSignatures = new Set(
        existing.map((i) => {
          const createdDay =
            i.created_at instanceof Date
              ? i.created_at.toISOString().slice(0, 10)
              : String(i.created_at).slice(0, 10);
          return `${i.section}|${i.title.toLowerCase()}|${createdDay}`;
        }),
      );
    }

    // Maps old ID (from backup) → new ID (in this DB)
    // Used to relink checkins to the newly inserted habits
    const idMap = new Map();

    let restoredItems = 0;
    let skippedDuplicates = 0;

    for (const raw of body.items) {
      const title =
        typeof raw.title === "string" ? raw.title.trim().slice(0, 240) : "";
      const section =
        typeof raw.section === "string" ? raw.section.trim().slice(0, 40) : "";
      if (!title || !section) continue;

      // Dedupe in merge mode
      if (mode === "merge") {
        const createdAtDay =
          typeof raw.createdAt === "string" ? raw.createdAt.slice(0, 10) : "";
        const sig = `${section}|${title.toLowerCase()}|${createdAtDay}`;
        if (existingSignatures.has(sig)) {
          skippedDuplicates += 1;
          continue;
        }
        existingSignatures.add(sig);
      }

      const type =
        typeof raw.type === "string" ? raw.type.slice(0, 40) : "entry";
      const note =
        typeof raw.note === "string" ? raw.note.slice(0, 5000) : null;
      const status =
        typeof raw.status === "string" ? raw.status.slice(0, 40) : "active";
      const tags = Array.isArray(raw.tags)
        ? raw.tags.filter((t) => typeof t === "string").slice(0, 12)
        : [];
      const details =
        raw.details &&
        typeof raw.details === "object" &&
        !Array.isArray(raw.details)
          ? raw.details
          : {};
      const amount =
        raw.amount !== null &&
        raw.amount !== undefined &&
        Number.isFinite(Number(raw.amount))
          ? Number(raw.amount).toFixed(2)
          : null;
      const currency =
        typeof raw.currency === "string"
          ? raw.currency.slice(0, 8).toUpperCase()
          : "USD";
      const dueDate =
        typeof raw.dueDate === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(raw.dueDate)
          ? raw.dueDate
          : null;
      const isPinned = raw.isPinned === true;
      const isArchived = raw.isArchived === true;
      const attachments = Array.isArray(raw.attachments) ? raw.attachments : [];

      const { rows } = await client.query(
        `INSERT INTO hub_items
          (section, type, title, note, status, tags, details, amount, currency,
           due_date, is_pinned, is_archived, attachments)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING id`,
        [
          section,
          type,
          title,
          note,
          status,
          tags,
          JSON.stringify(details),
          amount,
          currency,
          dueDate,
          isPinned,
          isArchived,
          JSON.stringify(attachments),
        ],
      );

      if (typeof raw.id === "number") {
        idMap.set(raw.id, rows[0].id);
      }
      restoredItems += 1;
    }

    let restoredCheckins = 0;

    for (const raw of body.checkins) {
      const oldHabitId = typeof raw.habitId === "number" ? raw.habitId : null;
      const newHabitId = oldHabitId != null ? idMap.get(oldHabitId) : null;
      const date =
        typeof raw.checkedDate === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(raw.checkedDate)
          ? raw.checkedDate
          : null;

      if (!newHabitId || !date) continue;

      // Avoid duplicate check-ins in merge mode
      if (mode === "merge") {
        const existing = await client.query(
          `SELECT id FROM habit_checkins
           WHERE habit_id = $1 AND checked_date = $2`,
          [newHabitId, date],
        );
        if (existing.rows.length > 0) continue;
      }

      await client.query(
        `INSERT INTO habit_checkins (habit_id, checked_date)
         VALUES ($1, $2)`,
        [newHabitId, date],
      );
      restoredCheckins += 1;
    }

    await client.query("COMMIT");

    res.json({
      ok: true,
      mode,
      restoredItems,
      restoredCheckins,
      skippedDuplicates,
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Backup import failed:", err);
    res.status(400).json({ error: "Could not restore this backup." });
  } finally {
    client.release();
  }
});

export default router;