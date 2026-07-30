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

// Fields inside `details` we specifically want to track for history
const TRACKED_DETAIL_FIELDS = ["progress"];

export async function recordRevision(itemId, action, before, after) {
  const changedFields = {};

  if (before) {
    // Track top-level field changes
    for (const field of TRACKED_FIELDS) {
      const b = before[field];
      const a = after[field];
      if (JSON.stringify(b) !== JSON.stringify(a)) {
        changedFields[field] = { from: b, to: a };
      }
    }

    // Track specific details.* changes (like progress)
    for (const df of TRACKED_DETAIL_FIELDS) {
      const b = before.details?.[df];
      const a = after.details?.[df];
      if (JSON.stringify(b) !== JSON.stringify(a)) {
        changedFields[df] = { from: b, to: a };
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
  }
}