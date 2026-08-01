import express from "express";
import { pool } from "../db/connection.js";
import {
  cleanAmount,
  cleanDate,
  cleanDetails,
  cleanInterval,
  cleanRecurrence,
  cleanTags,
  parseId,
} from "../utils/validation.js";
import { recordRevision } from "../utils/revisions.js";
import { rollForwardToFuture } from "../utils/recurrence.js";
import attachmentsRouter from "./attachments.js";

const router = express.Router();

// ─── Row mapper ──────────────────────────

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
    dueDate: row.due_date, // already a "YYYY-MM-DD" string thanks to pg type parser
    isPinned: row.is_pinned,
    isArchived: row.is_archived,
    recurrence: row.recurrence,
    recurrenceInterval: row.recurrence_interval,
    lastRolledAt: row.last_rolled_at
      ? new Date(row.last_rolled_at).toISOString()
      : null,
    attachments: row.attachments ?? [],
    // Round 1 additions
    areaId: row.area_id,
    parentGoalId: row.parent_goal_id,
    waitingFor: row.waiting_for,
    scheduledTime: row.scheduled_time,
    // Finance Round 1 additions
    accountId: row.account_id,
    categoryId: row.category_id,
    isRefund: row.is_refund,
    // Timestamps
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

// ─── Validation helpers ──────────────────────────

// Clean a foreign-key id: must be a positive integer, otherwise null.
// Handles "", "0", 0, null, undefined, NaN — all resolve to null.
function cleanForeignId(value) {
  if (value === null || value === "" || value === undefined) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

// ═══════════════════════════════════════════════════════
//  SPECIFIC ROUTES FIRST (must come before /:id)
// ═══════════════════════════════════════════════════════

// ─── ATTACHMENTS (nested router) ──────────────────────────

router.use("/:id/attachments", attachmentsRouter);

// ─── ROLLOVER ──────────────────────────

router.post("/rollover", async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);

    const { rows } = await pool.query(
      `SELECT * FROM hub_items
       WHERE is_archived = FALSE
         AND recurrence IS NOT NULL
         AND due_date IS NOT NULL
         AND due_date <= $1`,
      [today],
    );

    let rolled = 0;

    for (const row of rows) {
      const dueDate = row.due_date;

      const nextDate = rollForwardToFuture(
        dueDate,
        row.recurrence,
        row.recurrence_interval ?? 1,
      );

      if (nextDate === dueDate) continue;

      await pool.query(
        `UPDATE hub_items
         SET due_date = $1, last_rolled_at = NOW()
         WHERE id = $2`,
        [nextDate, row.id],
      );

      rolled += 1;
    }

    res.json({ ok: true, rolled });
  } catch (err) {
    console.error("Rollover failed:", err);
    res.status(500).json({ error: "Rollover failed." });
  }
});

// ─── BULK ACTIONS ──────────────────────────

router.post("/bulk", async (req, res) => {
  try {
    const body = req.body ?? {};
    const rawIds = Array.isArray(body.ids) ? body.ids : [];
    const ids = rawIds
      .map((v) => Number(v))
      .filter((n) => Number.isSafeInteger(n) && n > 0)
      .slice(0, 200);

    if (ids.length === 0) {
      return res.status(400).json({ error: "No items selected." });
    }

    const action = body.action;
    let affected = 0;

    switch (action) {
      case "archive": {
        const result = await pool.query(
          `UPDATE hub_items SET is_archived = TRUE
           WHERE id = ANY($1::int[])
           RETURNING id`,
          [ids],
        );
        affected = result.rowCount;
        break;
      }

      case "restore": {
        const result = await pool.query(
          `UPDATE hub_items SET is_archived = FALSE
           WHERE id = ANY($1::int[])
           RETURNING id`,
          [ids],
        );
        affected = result.rowCount;
        break;
      }

      case "pin": {
        const result = await pool.query(
          `UPDATE hub_items SET is_pinned = TRUE
           WHERE id = ANY($1::int[])
           RETURNING id`,
          [ids],
        );
        affected = result.rowCount;
        break;
      }

      case "unpin": {
        const result = await pool.query(
          `UPDATE hub_items SET is_pinned = FALSE
           WHERE id = ANY($1::int[])
           RETURNING id`,
          [ids],
        );
        affected = result.rowCount;
        break;
      }

      case "tag": {
        const tag =
          typeof body.tag === "string" ? body.tag.trim().slice(0, 30) : "";
        if (!tag) {
          return res.status(400).json({ error: "Tag required." });
        }
        const { rows: existing } = await pool.query(
          `SELECT id, tags FROM hub_items WHERE id = ANY($1::int[])`,
          [ids],
        );
        for (const item of existing) {
          const currentTags = item.tags ?? [];
          const newTags = currentTags.includes(tag)
            ? currentTags
            : [...currentTags, tag].slice(0, 12);
          await pool.query(
            `UPDATE hub_items SET tags = $1 WHERE id = $2`,
            [newTags, item.id],
          );
          affected += 1;
        }
        break;
      }

      case "delete": {
        const result = await pool.query(
          `DELETE FROM hub_items
           WHERE id = ANY($1::int[])
           RETURNING id`,
          [ids],
        );
        affected = result.rowCount;
        break;
      }

      case "set-category": {
        const categoryId = body.categoryId === null
          ? null
          : Number.isSafeInteger(Number(body.categoryId)) && Number(body.categoryId) > 0
            ? Number(body.categoryId)
            : null;

        const result = await pool.query(
          `UPDATE hub_items SET category_id = $1
           WHERE id = ANY($2::int[])
           RETURNING id`,
          [categoryId, ids],
        );
        affected = result.rowCount;
        break;
      }

      case "set-account": {
        const accountId = body.accountId === null
          ? null
          : Number.isSafeInteger(Number(body.accountId)) && Number(body.accountId) > 0
            ? Number(body.accountId)
            : null;

        const result = await pool.query(
          `UPDATE hub_items SET account_id = $1
           WHERE id = ANY($2::int[])
           RETURNING id`,
          [accountId, ids],
        );
        affected = result.rowCount;
        break;
      }

      default:
        return res.status(400).json({ error: "Unknown action." });
    }

    res.json({ ok: true, affected });
  } catch (err) {
    console.error("Bulk action failed:", err);
    res.status(400).json({ error: "Bulk action failed." });
  }
});

// ─── DUPLICATE ──────────────────────────

router.post("/duplicate", async (req, res) => {
  try {
    const body = req.body ?? {};
    const id = Number(body.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({ error: "Invalid item id." });
    }

    const { rows: sourceRows } = await pool.query(
      "SELECT * FROM hub_items WHERE id = $1",
      [id],
    );
    if (sourceRows.length === 0) {
      return res.status(404).json({ error: "Item not found." });
    }
    const source = sourceRows[0];

    const { rows } = await pool.query(
      `INSERT INTO hub_items
        (section, type, title, note, status, tags, details, amount, currency,
         due_date, is_pinned, is_archived, area_id, parent_goal_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING *`,
      [
        source.section,
        source.type,
        `${source.title} (copy)`,
        source.note,
        "active",
        source.tags ?? [],
        JSON.stringify(source.details ?? {}),
        source.amount,
        source.currency,
        null, // don't copy due date — user sets a fresh one
        false,
        false,
        source.area_id,
        source.parent_goal_id,
      ],
    );

    const item = mapItem(rows[0]);
    await recordRevision(item.id, "create", null, {
      title: item.title,
      status: item.status,
    });

    res.status(201).json({ item });
  } catch (err) {
    console.error("Duplicate failed:", err);
    res.status(400).json({ error: "Could not duplicate." });
  }
});

// ─── PROGRESS HISTORY ──────────────────────────
// Extracts progress-value snapshots for a goal from item_revisions.
// Returns [{ date, value }] sorted oldest → newest.

router.get("/progress-history/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id." });

  try {
    // Get the current item + all its revisions
    const [itemResult, revResult] = await Promise.all([
      pool.query("SELECT * FROM hub_items WHERE id = $1", [id]),
      pool.query(
        `SELECT * FROM item_revisions
         WHERE item_id = $1
         ORDER BY created_at ASC`,
        [id],
      ),
    ]);

    if (itemResult.rows.length === 0) {
      return res.status(404).json({ error: "Item not found." });
    }

    const item = itemResult.rows[0];
    const history = [];

    // Seed with creation event if we can find it
    const createRev = revResult.rows.find((r) => r.action === "create");
    if (createRev) {
      history.push({
        date: new Date(createRev.created_at).toISOString(),
        value: 0, // goals start at 0
      });
    }

    // Extract every recorded change to details.progress
    // (Currently recordRevision tracks top-level fields, not details.
    // We approximate by reading the details snapshot from each rev where
    // any tracked field changed.)
    // Simpler approach: rely on item_revisions "update" entries and read
    // the details.progress from the current item as the latest point.

    // For now, we return the current progress plus creation baseline.
    // As users update goals and we enhance recordRevision (see note below),
    // this will grow richer.
    const currentProgress = Number(item.details?.progress ?? 0);
    history.push({
      date: new Date(item.updated_at).toISOString(),
      value: currentProgress,
    });

    // Also collect any intermediate revisions where we can infer progress
    // (falls back to current if we don't have detailed tracking yet)
    for (const rev of revResult.rows) {
      if (rev.action === "update" && rev.changed_fields?.progress) {
        history.push({
          date: new Date(rev.created_at).toISOString(),
          value: Number(rev.changed_fields.progress.to ?? 0),
        });
      }
    }

    // Deduplicate + sort
    const seen = new Set();
    const cleaned = history
      .filter((p) => {
        const key = `${p.date}-${p.value}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));

    res.json({ history: cleaned, current: currentProgress });
  } catch (err) {
    console.error("Progress history failed:", err);
    res.status(500).json({ error: "Could not load progress history." });
  }
});
// ─── HISTORY (revisions) ──────────────────────────

router.get("/history/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id." });

  try {
    const { rows } = await pool.query(
      `SELECT * FROM item_revisions
       WHERE item_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [id],
    );

    const revisions = rows.map((row) => ({
      id: row.id,
      itemId: row.item_id,
      action: row.action,
      changedFields: row.changed_fields ?? {},
      createdAt: new Date(row.created_at).toISOString(),
    }));

    res.json({ revisions });
  } catch (err) {
    console.error("History failed:", err);
    res.status(500).json({ error: "Could not load history." });
  }
});

// ═══════════════════════════════════════════════════════
//  GENERIC ROUTES
// ═══════════════════════════════════════════════════════

// ─── LIST ──────────────────────────

router.get("/", async (req, res) => {
  try {
    const section = req.query.section;
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const archived = req.query.archived === "true";

    const conditions = ["is_archived = $1"];
    const params = [archived];
    let paramIdx = 2;

    if (section && section !== "all") {
      conditions.push(`section = $${paramIdx}`);
      params.push(section);
      paramIdx += 1;
    }

    if (query) {
      const term = `%${query.slice(0, 120)}%`;
      conditions.push(`(title ILIKE $${paramIdx} OR note ILIKE $${paramIdx})`);
      params.push(term);
      paramIdx += 1;
    }

    const sql = `
      SELECT * FROM hub_items
      WHERE ${conditions.join(" AND ")}
      ORDER BY is_pinned DESC, updated_at DESC
    `;

    const { rows } = await pool.query(sql, params);
    res.json({ items: rows.map(mapItem) });
  } catch (err) {
    console.error("List items failed:", err);
    res.status(500).json({ error: "Could not load items." });
  }
});

// ─── CREATE ──────────────────────────

router.post("/", async (req, res) => {
  try {
    const input = req.body;
    const title =
      typeof input.title === "string" ? input.title.trim().slice(0, 240) : "";
    const section =
      typeof input.section === "string"
        ? input.section.trim().slice(0, 40)
        : "";

    if (!title || !section) {
      return res
        .status(400)
        .json({ error: "A title and section are required." });
    }

    const type =
      typeof input.type === "string"
        ? input.type.trim().slice(0, 40) || "entry"
        : "entry";
    const note =
      typeof input.note === "string"
        ? input.note.trim().slice(0, 5000) || null
        : null;
    const status =
      typeof input.status === "string"
        ? input.status.trim().slice(0, 40) || "active"
        : "active";
    const currency =
      typeof input.currency === "string"
        ? input.currency.slice(0, 8).toUpperCase()
        : "USD";
    const tags = cleanTags(input.tags);
    const details = cleanDetails(input.details);
    const amount = cleanAmount(input.amount);
    const dueDate = cleanDate(input.dueDate);
    const isPinned = input.isPinned === true;
    const recurrence = cleanRecurrence(input.recurrence);
    const recurrenceInterval = cleanInterval(input.recurrenceInterval);

    // Round 1 fields — foreign keys must be positive ints or null
    const areaId = cleanForeignId(input.areaId);
    const parentGoalId = cleanForeignId(input.parentGoalId);
    const accountId = cleanForeignId(input.accountId);
    const categoryId = cleanForeignId(input.categoryId);
    const isRefund = input.isRefund === true;
    const waitingFor =
      typeof input.waitingFor === "string"
        ? input.waitingFor.trim().slice(0, 200) || null
        : null;
    const scheduledTime =
      typeof input.scheduledTime === "string" &&
        /^\d{2}:\d{2}$/.test(input.scheduledTime)
        ? input.scheduledTime
        : null;

    const { rows } = await pool.query(
      `INSERT INTO hub_items
        (section, type, title, note, status, tags, details, amount, currency,
         due_date, is_pinned, recurrence, recurrence_interval,
         area_id, parent_goal_id, waiting_for, scheduled_time,
         account_id, category_id, is_refund)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
               $14, $15, $16, $17, $18, $19, $20)
       RETURNING *`,
      [
        section, type, title, note, status, tags,
        JSON.stringify(details), amount, currency, dueDate, isPinned,
        recurrence, recurrenceInterval,
        areaId, parentGoalId, waitingFor, scheduledTime,
        accountId, categoryId, isRefund,
      ],
    );

    const item = mapItem(rows[0]);
    await recordRevision(item.id, "create", null, {
      title: item.title,
      status: item.status,
    });

    res.status(201).json({ item });
  } catch (err) {
    console.error("Create item failed:", err);
    res.status(400).json({ error: "Could not save this entry." });
  }
});

// ─── GET ONE ──────────────────────────

router.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid item." });

  try {
    const { rows } = await pool.query(
      "SELECT * FROM hub_items WHERE id = $1",
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Item not found." });
    }
    res.json({ item: mapItem(rows[0]) });
  } catch (err) {
    console.error("Get item failed:", err);
    res.status(500).json({ error: "Could not load item." });
  }
});

// ─── UPDATE ──────────────────────────

router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid item." });

  try {
    const input = req.body ?? {};
    const updates = {};

    if (typeof input.title === "string") {
      updates.title = input.title.trim().slice(0, 240);
    }
    if (input.note === null) {
      updates.note = null;
    } else if (typeof input.note === "string") {
      updates.note = input.note.trim().slice(0, 5000) || null;
    }
    if (typeof input.status === "string") {
      updates.status = input.status.trim().slice(0, 40) || "active";
    }
    if (typeof input.type === "string") {
      updates.type = input.type.trim().slice(0, 40) || "entry";
    }
    if (typeof input.section === "string") {
      updates.section = input.section.trim().slice(0, 40);
    }
    if (typeof input.currency === "string") {
      updates.currency = input.currency.slice(0, 8).toUpperCase();
    }
    if (typeof input.isPinned === "boolean") {
      updates.is_pinned = input.isPinned;
    }
    if (typeof input.isArchived === "boolean") {
      updates.is_archived = input.isArchived;
    }
    if (Array.isArray(input.tags)) {
      updates.tags = cleanTags(input.tags);
    }
    if (
      input.details &&
      typeof input.details === "object" &&
      !Array.isArray(input.details)
    ) {
      updates.details = JSON.stringify(input.details);
    }
    if (input.dueDate === null) {
      updates.due_date = null;
    } else if (
      typeof input.dueDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)
    ) {
      updates.due_date = input.dueDate;
    }
    if (
      input.amount === null ||
      input.amount === "" ||
      input.amount === undefined
    ) {
      if ("amount" in input) updates.amount = null;
    } else if (Number.isFinite(Number(input.amount))) {
      updates.amount = Number(input.amount).toFixed(2);
    }
    if (input.recurrence === null) {
      updates.recurrence = null;
    } else if (
      typeof input.recurrence === "string" &&
      ["daily", "weekly", "monthly", "yearly"].includes(input.recurrence)
    ) {
      updates.recurrence = input.recurrence;
    }
    if (
      typeof input.recurrenceInterval === "number" &&
      Number.isSafeInteger(input.recurrenceInterval)
    ) {
      updates.recurrence_interval = Math.max(
        1,
        Math.min(99, input.recurrenceInterval),
      );
    }

    // Round 1 fields — foreign keys with proper validation
    if ("areaId" in input) {
      updates.area_id = cleanForeignId(input.areaId);
    }
    if ("parentGoalId" in input) {
      updates.parent_goal_id = cleanForeignId(input.parentGoalId);
    }
    if ("waitingFor" in input) {
      if (input.waitingFor === null || input.waitingFor === "") {
        updates.waiting_for = null;
      } else if (typeof input.waitingFor === "string") {
        updates.waiting_for = input.waitingFor.trim().slice(0, 200);
      }
    }
    if ("scheduledTime" in input) {
      if (input.scheduledTime === null || input.scheduledTime === "") {
        updates.scheduled_time = null;
      } else if (
        typeof input.scheduledTime === "string" &&
        /^\d{2}:\d{2}$/.test(input.scheduledTime)
      ) {
        updates.scheduled_time = input.scheduledTime;
      }
    }
    if ("accountId" in input) {
      updates.account_id = cleanForeignId(input.accountId);
    }
    if ("categoryId" in input) {
      updates.category_id = cleanForeignId(input.categoryId);
    }
    if (typeof input.isRefund === "boolean") {
      updates.is_refund = input.isRefund;
    }

    if (Object.keys(updates).length === 0) {
      // Nothing to update; return existing item
      const { rows } = await pool.query(
        "SELECT * FROM hub_items WHERE id = $1",
        [id],
      );
      if (rows.length === 0) {
        return res.status(404).json({ error: "Item not found." });
      }
      return res.json({ item: mapItem(rows[0]) });
    }

    // Fetch BEFORE for revision tracking
    const beforeResult = await pool.query(
      "SELECT * FROM hub_items WHERE id = $1",
      [id],
    );
    if (beforeResult.rows.length === 0) {
      return res.status(404).json({ error: "Item not found." });
    }
    const before = mapItem(beforeResult.rows[0]);

    // Build UPDATE SQL dynamically
    const setClauses = [];
    const params = [];
    let paramIdx = 1;

    for (const [column, value] of Object.entries(updates)) {
      setClauses.push(`${column} = $${paramIdx}`);
      params.push(value);
      paramIdx += 1;
    }

    params.push(id);
    const sql = `
      UPDATE hub_items
      SET ${setClauses.join(", ")}
      WHERE id = $${paramIdx}
      RETURNING *
    `;

    const { rows } = await pool.query(sql, params);
    const item = mapItem(rows[0]);

    await recordRevision(id, "update", before, item);

    res.json({ item });
  } catch (err) {
    console.error("Update item failed:", err);
    res.status(400).json({ error: "Could not update this entry." });
  }
});

// ─── ARCHIVE (soft delete) ──────────────────────────

router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid item." });

  try {
    const { rows } = await pool.query(
      `UPDATE hub_items SET is_archived = TRUE
       WHERE id = $1
       RETURNING *`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Item not found." });
    }

    const item = mapItem(rows[0]);
    await recordRevision(id, "archive", null, { isArchived: true });
    res.json({ item });
  } catch (err) {
    console.error("Archive item failed:", err);
    res.status(500).json({ error: "Could not archive this entry." });
  }
});

// ─── HARD DELETE — truly removes from DB, no archive ──────────────────────
// Only used for finance transactions where mistakes need to be truly gone.

router.delete("/:id/hard", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid item." });

  try {
    const result = await pool.query(
      "DELETE FROM hub_items WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Item not found." });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("Hard delete failed:", err);
    res.status(500).json({ error: "Could not delete." });
  }
});

export default router;