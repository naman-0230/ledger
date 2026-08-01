import express from "express";
import { pool } from "../db/connection.js";
import { parseId } from "../utils/validation.js";

const router = express.Router();

function mapBudget(row) {
  return {
    id: row.id,
    categoryId: row.category_id,
    amount: row.amount,
    currency: row.currency,
    period: row.period,
    rollover: row.rollover,
    isArchived: row.is_archived,
    // Joined fields (if present)
    categoryName: row.category_name ?? null,
    categoryColor: row.category_color ?? null,
    categoryIsIncome: row.category_is_income ?? false,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

// ─── LIST (with category info + current spend) ──────────────────────

router.get("/", async (req, res) => {
  try {
    const includeArchived = req.query.archived === "true";
    const period = req.query.period ?? "monthly";

    // Determine the date range for the current period
    const now = new Date();
    let periodStart;
    let periodEnd;

    if (period === "yearly") {
      periodStart = `${now.getFullYear()}-01-01`;
      periodEnd = `${now.getFullYear()}-12-31`;
    } else {
      // monthly
      periodStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      periodEnd = `${lastDay.getFullYear()}-${String(lastDay.getMonth() + 1).padStart(2, "0")}-${String(lastDay.getDate()).padStart(2, "0")}`;
    }

    // Get budgets with category info
    const budgetSql = `
      SELECT b.*, c.name AS category_name, c.color AS category_color, c.is_income AS category_is_income
      FROM finance_budgets b
      LEFT JOIN finance_categories c ON c.id = b.category_id
      ${includeArchived ? "" : "WHERE b.is_archived = FALSE"}
      ORDER BY b.id ASC
    `;
    const { rows: budgetRows } = await pool.query(budgetSql);

    // Get spending per category for the current period
    const spendSql = `
      SELECT category_id,
        SUM(CASE
          WHEN type = 'expense' AND is_refund = FALSE THEN COALESCE(amount, 0)
          WHEN type = 'income' AND is_refund = TRUE THEN COALESCE(amount, 0)
          ELSE 0
        END) AS spent
      FROM hub_items
      WHERE section = 'finance'
        AND is_archived = FALSE
        AND (type = 'expense' OR (type = 'income' AND is_refund = TRUE))
        AND due_date >= $1
        AND due_date <= $2
        AND category_id IS NOT NULL
      GROUP BY category_id
    `;
    const { rows: spendRows } = await pool.query(spendSql, [
      periodStart,
      periodEnd,
    ]);

    const spendMap = new Map();
    for (const row of spendRows) {
      spendMap.set(row.category_id, Number(row.spent));
    }

    const budgets = budgetRows.map((row) => {
      const budget = mapBudget(row);
      budget.spent = spendMap.get(budget.categoryId) ?? 0;
      budget.remaining = Math.max(0, Number(budget.amount) - budget.spent);
      budget.percentUsed =
        Number(budget.amount) > 0
          ? Math.round((budget.spent / Number(budget.amount)) * 100)
          : 0;
      budget.periodStart = periodStart;
      budget.periodEnd = periodEnd;
      return budget;
    });

    res.json({ budgets, periodStart, periodEnd });
  } catch (err) {
    console.error("List budgets failed:", err);
    res.status(500).json({ error: "Could not load budgets." });
  }
});

// ─── CREATE ──────────────────────────

router.post("/", async (req, res) => {
  try {
    const input = req.body ?? {};
    const categoryId = Number(input.categoryId);
    if (!Number.isSafeInteger(categoryId) || categoryId < 1) {
      return res.status(400).json({ error: "Category is required." });
    }

    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: "Amount must be positive." });
    }

    const currency =
      typeof input.currency === "string"
        ? input.currency.slice(0, 8).toUpperCase()
        : "INR";
    const period =
      input.period === "yearly" ? "yearly" : "monthly";
    const rollover = input.rollover === true;

    // Check if a budget already exists for this category + period
    const existing = await pool.query(
      "SELECT id FROM finance_budgets WHERE category_id = $1 AND period = $2 AND is_archived = FALSE",
      [categoryId, period],
    );
    if (existing.rows.length > 0) {
      return res.status(400).json({
        error: "A budget already exists for this category and period. Edit the existing one.",
      });
    }

    const { rows } = await pool.query(
      `INSERT INTO finance_budgets (category_id, amount, currency, period, rollover)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [categoryId, amount.toFixed(2), currency, period, rollover],
    );

    res.status(201).json({ budget: mapBudget(rows[0]) });
  } catch (err) {
    console.error("Create budget failed:", err);
    res.status(400).json({ error: "Could not create budget." });
  }
});

// ─── UPDATE ──────────────────────────

router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id." });

  try {
    const input = req.body ?? {};
    const updates = {};

    if ("amount" in input) {
      const n = Number(input.amount);
      if (Number.isFinite(n) && n > 0) updates.amount = n.toFixed(2);
    }
    if ("currency" in input && typeof input.currency === "string") {
      updates.currency = input.currency.slice(0, 8).toUpperCase();
    }
    if ("period" in input) {
      updates.period = input.period === "yearly" ? "yearly" : "monthly";
    }
    if (typeof input.rollover === "boolean") {
      updates.rollover = input.rollover;
    }
    if (typeof input.isArchived === "boolean") {
      updates.is_archived = input.isArchived;
    }

    if (Object.keys(updates).length === 0) {
      const { rows } = await pool.query(
        "SELECT * FROM finance_budgets WHERE id = $1",
        [id],
      );
      if (rows.length === 0) return res.status(404).json({ error: "Not found." });
      return res.json({ budget: mapBudget(rows[0]) });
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
      `UPDATE finance_budgets SET ${setClauses.join(", ")}
       WHERE id = $${idx} RETURNING *`,
      params,
    );
    if (rows.length === 0) return res.status(404).json({ error: "Not found." });
    res.json({ budget: mapBudget(rows[0]) });
  } catch (err) {
    console.error("Update budget failed:", err);
    res.status(400).json({ error: "Could not update." });
  }
});

// ─── DELETE ──────────────────────────

router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id." });

  try {
    const result = await pool.query(
      "DELETE FROM finance_budgets WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rowCount === 0) return res.status(404).json({ error: "Not found." });
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete budget failed:", err);
    res.status(500).json({ error: "Could not delete." });
  }
});

export default router;