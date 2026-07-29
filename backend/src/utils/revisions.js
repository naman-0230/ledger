import { pool } from "../db/connection.js";

const TRACKED_FIELDS = [
  "title",
  "note",
  "status",
  "tags",
  "amount",
  "currency",
  "dueDate",
  "isPinned",
  "isArchived",
  "recurrence",
];

// Records a revision. Silent on failure — history is nice-to-have, never breaks saves.
export async function recordRevision(itemId, action, before, after) {
  const changedFields = {};

  if (before) {
    for (const field of TRACKED_FIELDS) {
      const b = before[field];
      const a = after[field];
      if (JSON.stringify(b) !== JSON.stringify(a)) {
        changedFields[field] = { from: b, to: a };
      }
    }
    if (Object.keys(changedFields).length === 0) return; // nothing changed
  }

  try {
    await pool.query(
      `INSERT INTO item_revisions (item_id, changed_fields, action)
       VALUES ($1, $2, $3)`,
      [itemId, JSON.stringify(changedFields), action],
    );
  } catch (err) {
    console.warn("⚠️  Failed to record revision:", err.message);
    // silent — don't break saves
  }
}