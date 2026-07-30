import express from "express";
import { pool } from "../db/connection.js";
import { parseId } from "../utils/validation.js";

const router = express.Router();

function mapTemplate(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    tasks: row.tasks ?? [],
    areaId: row.area_id,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

// ─── LIST ──────────────────────────

router.get("/", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT * FROM task_templates ORDER BY updated_at DESC",
    );
    res.json({ templates: rows.map(mapTemplate) });
  } catch (err) {
    console.error("List templates failed:", err);
    res.status(500).json({ error: "Could not load templates." });
  }
});

// ─── GET ONE ──────────────────────────

router.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid template id." });

  try {
    const { rows } = await pool.query(
      "SELECT * FROM task_templates WHERE id = $1",
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Template not found." });
    }
    res.json({ template: mapTemplate(rows[0]) });
  } catch (err) {
    console.error("Get template failed:", err);
    res.status(500).json({ error: "Could not load template." });
  }
});

// ─── CREATE ──────────────────────────

router.post("/", async (req, res) => {
  try {
    const input = req.body ?? {};
    const name =
      typeof input.name === "string" ? input.name.trim().slice(0, 80) : "";
    if (!name) return res.status(400).json({ error: "Name is required." });

    const description =
      typeof input.description === "string"
        ? input.description.trim().slice(0, 500) || null
        : null;

    const tasks = Array.isArray(input.tasks)
      ? input.tasks
          .filter((t) => t && typeof t === "object")
          .map((t) => ({
            title: String(t.title ?? "").slice(0, 240),
            note: t.note ? String(t.note).slice(0, 2000) : null,
            priority: ["low", "normal", "high"].includes(t.priority)
              ? t.priority
              : "normal",
            timeOfDay: ["morning", "afternoon", "evening", "anytime"].includes(
              t.timeOfDay,
            )
              ? t.timeOfDay
              : "anytime",
            dayOffset: Number.isSafeInteger(Number(t.dayOffset))
              ? Number(t.dayOffset)
              : 0,
            tags: Array.isArray(t.tags)
              ? t.tags.filter((tag) => typeof tag === "string").slice(0, 12)
              : [],
          }))
          .filter((t) => t.title.trim().length > 0)
      : [];

    const areaId = Number.isSafeInteger(Number(input.areaId))
      ? Number(input.areaId)
      : null;

    const { rows } = await pool.query(
      `INSERT INTO task_templates (name, description, tasks, area_id)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [name, description, JSON.stringify(tasks), areaId],
    );

    res.status(201).json({ template: mapTemplate(rows[0]) });
  } catch (err) {
    console.error("Create template failed:", err);
    res.status(400).json({ error: "Could not create template." });
  }
});

// ─── UPDATE ──────────────────────────

router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id." });

  try {
    const input = req.body ?? {};
    const updates = {};

    if (typeof input.name === "string") {
      const name = input.name.trim().slice(0, 80);
      if (!name) return res.status(400).json({ error: "Name cannot be empty." });
      updates.name = name;
    }
    if ("description" in input) {
      updates.description =
        typeof input.description === "string"
          ? input.description.trim().slice(0, 500) || null
          : null;
    }
    if (Array.isArray(input.tasks)) {
      updates.tasks = JSON.stringify(
        input.tasks
          .filter((t) => t && typeof t === "object")
          .map((t) => ({
            title: String(t.title ?? "").slice(0, 240),
            note: t.note ? String(t.note).slice(0, 2000) : null,
            priority: ["low", "normal", "high"].includes(t.priority)
              ? t.priority
              : "normal",
            timeOfDay: ["morning", "afternoon", "evening", "anytime"].includes(
              t.timeOfDay,
            )
              ? t.timeOfDay
              : "anytime",
            dayOffset: Number.isSafeInteger(Number(t.dayOffset))
              ? Number(t.dayOffset)
              : 0,
            tags: Array.isArray(t.tags)
              ? t.tags.filter((tag) => typeof tag === "string").slice(0, 12)
              : [],
          }))
          .filter((t) => t.title.trim().length > 0),
      );
    }
    if ("areaId" in input) {
      updates.area_id = Number.isSafeInteger(Number(input.areaId))
        ? Number(input.areaId)
        : null;
    }

    if (Object.keys(updates).length === 0) {
      const { rows } = await pool.query(
        "SELECT * FROM task_templates WHERE id = $1",
        [id],
      );
      if (rows.length === 0)
        return res.status(404).json({ error: "Template not found." });
      return res.json({ template: mapTemplate(rows[0]) });
    }

    const setClauses = [];
    const params = [];
    let idx = 1;
    for (const [col, val] of Object.entries(updates)) {
      setClauses.push(`${col} = $${idx}`);
      params.push(val);
      idx += 1;
    }
    params.push(id);

    const { rows } = await pool.query(
      `UPDATE task_templates SET ${setClauses.join(", ")} WHERE id = $${idx} RETURNING *`,
      params,
    );
    if (rows.length === 0)
      return res.status(404).json({ error: "Template not found." });

    res.json({ template: mapTemplate(rows[0]) });
  } catch (err) {
    console.error("Update template failed:", err);
    res.status(400).json({ error: "Could not update template." });
  }
});

// ─── DELETE ──────────────────────────

router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id." });

  try {
    const result = await pool.query(
      "DELETE FROM task_templates WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rowCount === 0)
      return res.status(404).json({ error: "Template not found." });
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete template failed:", err);
    res.status(500).json({ error: "Could not delete template." });
  }
});

// ─── SPAWN — create hub_items from a template ──────────────────────────

router.post("/:id/spawn", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id." });

  try {
    const { rows: tplRows } = await pool.query(
      "SELECT * FROM task_templates WHERE id = $1",
      [id],
    );
    if (tplRows.length === 0)
      return res.status(404).json({ error: "Template not found." });

    const template = mapTemplate(tplRows[0]);
    const body = req.body ?? {};

    // Base date for offset calculations
    const baseDate = body.baseDate ?? new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(baseDate)) {
      return res.status(400).json({ error: "Invalid baseDate." });
    }
    const areaOverride = Number.isSafeInteger(Number(body.areaId))
      ? Number(body.areaId)
      : template.areaId;

    const client = await pool.connect();
    const created = [];
    try {
      await client.query("BEGIN");
      for (const tpl of template.tasks) {
        const dueDate = addDays(baseDate, tpl.dayOffset ?? 0);

        const { rows } = await client.query(
          `INSERT INTO hub_items
            (section, type, title, note, status, tags, details, currency,
             due_date, area_id)
           VALUES ('plan', 'task', $1, $2, 'active', $3, $4, 'USD', $5, $6)
           RETURNING *`,
          [
            tpl.title,
            tpl.note,
            tpl.tags ?? [],
            JSON.stringify({
              priority: tpl.priority,
              timeOfDay: tpl.timeOfDay,
              spawnedFromTemplate: template.id,
            }),
            dueDate,
            areaOverride,
          ],
        );
        created.push(rows[0].id);
      }
      await client.query("COMMIT");
      res.status(201).json({ ok: true, created: created.length, ids: created });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("Spawn template failed:", err);
    res.status(400).json({ error: "Could not spawn tasks." });
  }
});

// ─── Helper: add days to ISO date string ─────────────

function addDays(baseIso, n) {
  const d = new Date(`${baseIso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export default router;