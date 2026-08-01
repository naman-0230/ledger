import express from "express";
import { pool } from "../db/connection.js";
import { parseId } from "../utils/validation.js";

const router = express.Router();

function mapCategory(row) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    icon: row.icon,
    isIncome: row.is_income,
    sortOrder: row.sort_order,
    isArchived: row.is_archived,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

const ALLOWED_COLORS = [
  "ink", "blue", "violet", "rose", "amber", "emerald",
  "orange", "sky", "slate", "pink", "indigo", "lime",
  "cyan", "purple", "red", "teal", "acid",
];

function cleanName(v) {
  if (typeof v !== "string") return "";
  return v.trim().slice(0, 60);
}
function cleanColor(v) {
  return typeof v === "string" && ALLOWED_COLORS.includes(v) ? v : "slate";
}
function cleanIcon(v) {
  if (typeof v !== "string") return null;
  return v.trim().slice(0, 40) || null;
}

// ─── LIST ──────────────────────────

router.get("/", async (req, res) => {
  try {
    const includeArchived = req.query.archived === "true";
    const sql = includeArchived
      ? "SELECT * FROM finance_categories ORDER BY sort_order ASC, id ASC"
      : "SELECT * FROM finance_categories WHERE is_archived = FALSE ORDER BY sort_order ASC, id ASC";
    const { rows } = await pool.query(sql);
    res.json({ categories: rows.map(mapCategory) });
  } catch (err) {
    console.error("List categories failed:", err);
    res.status(500).json({ error: "Could not load categories." });
  }
});

// ─── CREATE ──────────────────────────

router.post("/", async (req, res) => {
  try {
    const input = req.body ?? {};
    const name = cleanName(input.name);
    if (!name) return res.status(400).json({ error: "Name is required." });

    const color = cleanColor(input.color);
    const icon = cleanIcon(input.icon);
    const isIncome = input.isIncome === true;

    const orderResult = await pool.query(
      "SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order FROM finance_categories",
    );
    const sortOrder = orderResult.rows[0].next_order;

    const { rows } = await pool.query(
      `INSERT INTO finance_categories (name, color, icon, is_income, sort_order)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name, color, icon, isIncome, sortOrder],
    );
    res.status(201).json({ category: mapCategory(rows[0]) });
  } catch (err) {
    console.error("Create category failed:", err);
    res.status(400).json({ error: "Could not create category." });
  }
});

// ─── UPDATE ──────────────────────────

router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id." });

  try {
    const input = req.body ?? {};
    const updates = {};

    if ("name" in input) {
      const name = cleanName(input.name);
      if (!name) return res.status(400).json({ error: "Name cannot be empty." });
      updates.name = name;
    }
    if ("color" in input) updates.color = cleanColor(input.color);
    if ("icon" in input) updates.icon = cleanIcon(input.icon);
    if (typeof input.isIncome === "boolean") updates.is_income = input.isIncome;
    if (typeof input.isArchived === "boolean") updates.is_archived = input.isArchived;
    if (typeof input.sortOrder === "number" && Number.isSafeInteger(input.sortOrder)) {
      updates.sort_order = input.sortOrder;
    }

    if (Object.keys(updates).length === 0) {
      const { rows } = await pool.query(
        "SELECT * FROM finance_categories WHERE id = $1",
        [id],
      );
      if (rows.length === 0) return res.status(404).json({ error: "Not found." });
      return res.json({ category: mapCategory(rows[0]) });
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
      `UPDATE finance_categories SET ${setClauses.join(", ")}
       WHERE id = $${idx} RETURNING *`,
      params,
    );
    if (rows.length === 0) return res.status(404).json({ error: "Not found." });
    res.json({ category: mapCategory(rows[0]) });
  } catch (err) {
    console.error("Update category failed:", err);
    res.status(400).json({ error: "Could not update category." });
  }
});

// ─── DELETE ──────────────────────────

router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id." });

  try {
    const result = await pool.query(
      "DELETE FROM finance_categories WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rowCount === 0) return res.status(404).json({ error: "Not found." });
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete category failed:", err);
    res.status(500).json({ error: "Could not delete." });
  }
});

// ─── REORDER ──────────────────────────

router.post("/reorder", async (req, res) => {
  try {
    const body = req.body ?? {};
    const ids = Array.isArray(body.ids) ? body.ids : [];
    const cleaned = ids
      .map((v) => Number(v))
      .filter((n) => Number.isSafeInteger(n) && n > 0);

    if (cleaned.length === 0) {
      return res.status(400).json({ error: "No ids provided." });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (let i = 0; i < cleaned.length; i++) {
        await client.query(
          "UPDATE finance_categories SET sort_order = $1 WHERE id = $2",
          [i + 1, cleaned[i]],
        );
      }
      await client.query("COMMIT");
      res.json({ ok: true, reordered: cleaned.length });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("Reorder failed:", err);
    res.status(400).json({ error: "Could not reorder." });
  }
});

export default router;