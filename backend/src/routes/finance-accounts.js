import express from "express";
import { pool } from "../db/connection.js";
import { parseId } from "../utils/validation.js";

const router = express.Router();

function mapAccount(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    color: row.color,
    icon: row.icon,
    currency: row.currency,
    openingBalance: row.opening_balance,
    sortOrder: row.sort_order,
    isArchived: row.is_archived,
    // These get computed at query time when we want them
    currentBalance: row.current_balance ?? null,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

const ALLOWED_TYPES = ["cash", "checking", "savings", "credit", "investment", "other"];
const ALLOWED_COLORS = [
  "ink", "blue", "violet", "rose", "amber", "emerald",
  "orange", "sky", "slate", "pink", "indigo", "lime",
  "cyan", "purple", "red", "teal", "acid",
];

function cleanName(v) {
  if (typeof v !== "string") return "";
  return v.trim().slice(0, 60);
}
function cleanType(v) {
  return typeof v === "string" && ALLOWED_TYPES.includes(v) ? v : "cash";
}
function cleanColor(v) {
  return typeof v === "string" && ALLOWED_COLORS.includes(v) ? v : "slate";
}
function cleanIcon(v) {
  if (typeof v !== "string") return null;
  return v.trim().slice(0, 40) || null;
}
function cleanCurrency(v) {
  return typeof v === "string" ? v.slice(0, 8).toUpperCase() : "INR";
}
function cleanBalance(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(2) : "0.00";
}

// ─── LIST ──────────────────────────
// Query param `withBalance=true` computes current balance = opening + all transactions

router.get("/", async (req, res) => {
  try {
    const includeArchived = req.query.archived === "true";
    const withBalance = req.query.withBalance === "true";

    let sql;
    if (withBalance) {
      // Compute current balance from opening_balance + income - expense per account
      sql = `
        SELECT a.*,
          a.opening_balance +
          COALESCE((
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
          ), 0) AS current_balance
        FROM finance_accounts a
        ${includeArchived ? "" : "WHERE a.is_archived = FALSE"}
        ORDER BY a.sort_order ASC, a.id ASC
      `;
    } else {
      sql = `SELECT * FROM finance_accounts
             ${includeArchived ? "" : "WHERE is_archived = FALSE"}
             ORDER BY sort_order ASC, id ASC`;
    }

    const { rows } = await pool.query(sql);
    res.json({ accounts: rows.map(mapAccount) });
  } catch (err) {
    console.error("List accounts failed:", err);
    res.status(500).json({ error: "Could not load accounts." });
  }
});

// ─── CREATE ──────────────────────────

router.post("/", async (req, res) => {
  try {
    const input = req.body ?? {};
    const name = cleanName(input.name);
    if (!name) return res.status(400).json({ error: "Name is required." });

    const type = cleanType(input.type);
    const color = cleanColor(input.color);
    const icon = cleanIcon(input.icon);
    const currency = cleanCurrency(input.currency);
    const openingBalance = cleanBalance(input.openingBalance);

    const orderResult = await pool.query(
      "SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order FROM finance_accounts",
    );
    const sortOrder = orderResult.rows[0].next_order;

    const { rows } = await pool.query(
      `INSERT INTO finance_accounts
        (name, type, color, icon, currency, opening_balance, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [name, type, color, icon, currency, openingBalance, sortOrder],
    );
    res.status(201).json({ account: mapAccount(rows[0]) });
  } catch (err) {
    console.error("Create account failed:", err);
    res.status(400).json({ error: "Could not create account." });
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
    if ("type" in input) updates.type = cleanType(input.type);
    if ("color" in input) updates.color = cleanColor(input.color);
    if ("icon" in input) updates.icon = cleanIcon(input.icon);
    if ("currency" in input) updates.currency = cleanCurrency(input.currency);
    if ("openingBalance" in input) updates.opening_balance = cleanBalance(input.openingBalance);
    if (typeof input.isArchived === "boolean") updates.is_archived = input.isArchived;
    if (typeof input.sortOrder === "number" && Number.isSafeInteger(input.sortOrder)) {
      updates.sort_order = input.sortOrder;
    }

    if (Object.keys(updates).length === 0) {
      const { rows } = await pool.query(
        "SELECT * FROM finance_accounts WHERE id = $1",
        [id],
      );
      if (rows.length === 0) return res.status(404).json({ error: "Not found." });
      return res.json({ account: mapAccount(rows[0]) });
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
      `UPDATE finance_accounts SET ${setClauses.join(", ")}
       WHERE id = $${idx} RETURNING *`,
      params,
    );
    if (rows.length === 0) return res.status(404).json({ error: "Not found." });
    res.json({ account: mapAccount(rows[0]) });
  } catch (err) {
    console.error("Update account failed:", err);
    res.status(400).json({ error: "Could not update account." });
  }
});

// ─── DELETE ──────────────────────────

router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id." });

  try {
    const result = await pool.query(
      "DELETE FROM finance_accounts WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rowCount === 0) return res.status(404).json({ error: "Not found." });
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete account failed:", err);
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
          "UPDATE finance_accounts SET sort_order = $1 WHERE id = $2",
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

// ─── TRANSFER between accounts ──────────────────────────
// Creates two linked hub_items: one expense (from) + one income (to).
// Both reference each other via details.transferId.

router.post("/transfer", async (req, res) => {
  try {
    const body = req.body ?? {};
    const fromAccountId = Number(body.fromAccountId);
    const toAccountId = Number(body.toAccountId);
    const amount = Number(body.amount);
    const currency =
      typeof body.currency === "string"
        ? body.currency.slice(0, 8).toUpperCase()
        : "INR";
    const note =
      typeof body.note === "string" ? body.note.trim().slice(0, 500) || null : null;
    const date =
      typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : new Date().toISOString().slice(0, 10);

    if (
      !Number.isSafeInteger(fromAccountId) ||
      fromAccountId < 1 ||
      !Number.isSafeInteger(toAccountId) ||
      toAccountId < 1
    ) {
      return res.status(400).json({ error: "Both accounts are required." });
    }
    if (fromAccountId === toAccountId) {
      return res
        .status(400)
        .json({ error: "Cannot transfer to the same account." });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: "Amount must be positive." });
    }

    // Verify both accounts exist
    const { rows: accounts } = await pool.query(
      "SELECT id, name FROM finance_accounts WHERE id = ANY($1::int[])",
      [[fromAccountId, toAccountId]],
    );
    if (accounts.length < 2) {
      return res.status(404).json({ error: "One or both accounts not found." });
    }

    const fromName =
      accounts.find((a) => a.id === fromAccountId)?.name ?? "Unknown";
    const toName =
      accounts.find((a) => a.id === toAccountId)?.name ?? "Unknown";

    const transferId = `txf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // Outgoing (expense from source account)
      const { rows: outRows } = await client.query(
        `INSERT INTO hub_items
          (section, type, title, amount, currency, due_date, status, note,
           account_id, details)
         VALUES ('finance', 'expense', $1, $2, $3, $4, 'active', $5, $6, $7)
         RETURNING id`,
        [
          `Transfer to ${toName}`,
          amount.toFixed(2),
          currency,
          date,
          note,
          fromAccountId,
          JSON.stringify({ isTransfer: true, transferId, transferTo: toAccountId }),
        ],
      );

      // Incoming (income to destination account)
      const { rows: inRows } = await client.query(
        `INSERT INTO hub_items
          (section, type, title, amount, currency, due_date, status, note,
           account_id, details)
         VALUES ('finance', 'income', $1, $2, $3, $4, 'active', $5, $6, $7)
         RETURNING id`,
        [
          `Transfer from ${fromName}`,
          amount.toFixed(2),
          currency,
          date,
          note,
          toAccountId,
          JSON.stringify({
            isTransfer: true,
            transferId,
            transferFrom: fromAccountId,
          }),
        ],
      );

      await client.query("COMMIT");

      res.status(201).json({
        ok: true,
        transferId,
        outId: outRows[0].id,
        inId: inRows[0].id,
      });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("Transfer failed:", err);
    res.status(400).json({ error: "Transfer failed." });
  }
});

export default router;