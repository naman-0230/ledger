import express from "express";
import { pool } from "../db/connection.js";
import { parseId } from "../utils/validation.js";

const router = express.Router();

function mapGoal(row) {
  return {
    id: row.id,
    title: row.title,
    targetAmount: row.target_amount,
    currency: row.currency,
    deadline: row.deadline,
    accountId: row.account_id,
    currentAmount: row.current_amount,
    note: row.note,
    status: row.status,
    milestones: row.milestones ?? [],
    progressHistory: row.progress_history ?? [],
    isArchived: row.is_archived,
    // Joined fields
    accountName: row.account_name ?? null,
    accountBalance: row.account_balance ?? null,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

// ─── LIST (with account balance for auto-progress) ──────────────────────

router.get("/", async (req, res) => {
  try {
    const includeArchived = req.query.archived === "true";

    const sql = `
      SELECT g.*,
        a.name AS account_name,
        a.opening_balance + COALESCE((
          SELECT SUM(
            CASE
              WHEN h.type = 'income' AND h.is_refund = FALSE THEN COALESCE(h.amount, 0)
              WHEN h.type = 'expense' AND h.is_refund = TRUE THEN COALESCE(h.amount, 0)
              WHEN h.type = 'expense' AND h.is_refund = FALSE THEN -COALESCE(h.amount, 0)
              WHEN h.type = 'income' AND h.is_refund = TRUE THEN -COALESCE(h.amount, 0)
              ELSE 0
            END
          )
          FROM hub_items h
          WHERE h.account_id = a.id
            AND h.is_archived = FALSE
            AND h.section = 'finance'
            AND h.type IN ('income', 'expense')
        ), 0) AS account_balance
      FROM finance_goals g
      LEFT JOIN finance_accounts a ON a.id = g.account_id
      ${includeArchived ? "" : "WHERE g.is_archived = FALSE"}
      ORDER BY g.status ASC, g.created_at DESC
    `;

    const { rows } = await pool.query(sql);

    const goals = rows.map((row) => {
      const goal = mapGoal(row);
      // If linked to account, auto-compute progress from account balance
      if (goal.accountId && goal.accountBalance !== null) {
        goal.currentAmount = Math.max(0, Number(goal.accountBalance));
      }
      goal.percentComplete =
        Number(goal.targetAmount) > 0
          ? Math.round(
              (Number(goal.currentAmount) / Number(goal.targetAmount)) * 100,
            )
          : 0;
      return goal;
    });

    res.json({ goals });
  } catch (err) {
    console.error("List finance goals failed:", err);
    res.status(500).json({ error: "Could not load goals." });
  }
});

// ─── CREATE ──────────────────────────

router.post("/", async (req, res) => {
  try {
    const input = req.body ?? {};
    const title =
      typeof input.title === "string" ? input.title.trim().slice(0, 240) : "";
    if (!title) return res.status(400).json({ error: "Title is required." });

    const targetAmount = Number(input.targetAmount);
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      return res.status(400).json({ error: "Target amount must be positive." });
    }

    const currency =
      typeof input.currency === "string"
        ? input.currency.slice(0, 8).toUpperCase()
        : "INR";
    const deadline =
      typeof input.deadline === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(input.deadline)
        ? input.deadline
        : null;
    const accountId =
      Number.isSafeInteger(Number(input.accountId)) && Number(input.accountId) > 0
        ? Number(input.accountId)
        : null;
    const currentAmount = Number.isFinite(Number(input.currentAmount))
      ? Math.max(0, Number(input.currentAmount))
      : 0;
    const note =
      typeof input.note === "string"
        ? input.note.trim().slice(0, 2000) || null
        : null;
    const milestones = Array.isArray(input.milestones) ? input.milestones : [];

    const { rows } = await pool.query(
      `INSERT INTO finance_goals
        (title, target_amount, currency, deadline, account_id, current_amount, note, milestones,
         progress_history)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        title,
        targetAmount.toFixed(2),
        currency,
        deadline,
        accountId,
        currentAmount.toFixed(2),
        note,
        JSON.stringify(milestones),
        JSON.stringify([
          {
            date: new Date().toISOString(),
            value: currentAmount,
          },
        ]),
      ],
    );

    res.status(201).json({ goal: mapGoal(rows[0]) });
  } catch (err) {
    console.error("Create finance goal failed:", err);
    res.status(400).json({ error: "Could not create goal." });
  }
});

// ─── UPDATE ──────────────────────────

router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id." });

  try {
    const input = req.body ?? {};
    const updates = {};

    if (typeof input.title === "string") {
      const title = input.title.trim().slice(0, 240);
      if (!title)
        return res.status(400).json({ error: "Title cannot be empty." });
      updates.title = title;
    }
    if ("targetAmount" in input) {
      const n = Number(input.targetAmount);
      if (Number.isFinite(n) && n > 0) updates.target_amount = n.toFixed(2);
    }
    if ("currency" in input && typeof input.currency === "string") {
      updates.currency = input.currency.slice(0, 8).toUpperCase();
    }
    if ("deadline" in input) {
      updates.deadline =
        typeof input.deadline === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(input.deadline)
          ? input.deadline
          : null;
    }
    if ("accountId" in input) {
      updates.account_id =
        input.accountId === null
          ? null
          : Number.isSafeInteger(Number(input.accountId)) &&
              Number(input.accountId) > 0
            ? Number(input.accountId)
            : null;
    }
    if ("currentAmount" in input) {
      const n = Number(input.currentAmount);
      if (Number.isFinite(n)) updates.current_amount = Math.max(0, n).toFixed(2);
    }
    if ("note" in input) {
      updates.note =
        typeof input.note === "string"
          ? input.note.trim().slice(0, 2000) || null
          : null;
    }
    if ("status" in input) {
      const valid = ["active", "achieved", "paused", "dropped"];
      if (valid.includes(input.status)) updates.status = input.status;
    }
    if (typeof input.isArchived === "boolean") {
      updates.is_archived = input.isArchived;
    }
    if (Array.isArray(input.milestones)) {
      updates.milestones = JSON.stringify(input.milestones);
    }

    if (Object.keys(updates).length === 0) {
      const { rows } = await pool.query(
        "SELECT * FROM finance_goals WHERE id = $1",
        [id],
      );
      if (rows.length === 0)
        return res.status(404).json({ error: "Not found." });
      return res.json({ goal: mapGoal(rows[0]) });
    }

    // If currentAmount changed, add to progress history
    if (updates.current_amount) {
      const { rows: existing } = await pool.query(
        "SELECT progress_history, current_amount FROM finance_goals WHERE id = $1",
        [id],
      );
      if (existing.length > 0) {
        const history = existing[0].progress_history ?? [];
        const oldAmount = Number(existing[0].current_amount);
        const newAmount = Number(updates.current_amount);
        if (Math.abs(oldAmount - newAmount) > 0.01) {
          history.push({
            date: new Date().toISOString(),
            value: newAmount,
          });
          updates.progress_history = JSON.stringify(history.slice(-100));
        }
      }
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
      `UPDATE finance_goals SET ${setClauses.join(", ")}
       WHERE id = $${idx} RETURNING *`,
      params,
    );
    if (rows.length === 0)
      return res.status(404).json({ error: "Not found." });

    res.json({ goal: mapGoal(rows[0]) });
  } catch (err) {
    console.error("Update finance goal failed:", err);
    res.status(400).json({ error: "Could not update." });
  }
});

// ─── DELETE ──────────────────────────

router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id." });

  try {
    const result = await pool.query(
      "DELETE FROM finance_goals WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rowCount === 0)
      return res.status(404).json({ error: "Not found." });
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete finance goal failed:", err);
    res.status(500).json({ error: "Could not delete." });
  }
});

export default router;