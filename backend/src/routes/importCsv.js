import express from "express";
import { pool } from "../db/connection.js";

const router = express.Router();

// ─── POST /import/csv ──────────────────────────

router.post("/csv", async (req, res) => {
  try {
    const body = req.body ?? {};
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const mapping = body.mapping;
    const currency =
      typeof body.currency === "string"
        ? body.currency.slice(0, 8).toUpperCase()
        : "INR";
    const accountId =
      body.accountId && Number.isSafeInteger(Number(body.accountId))
        ? Number(body.accountId)
        : null;
    const autoCategories = body.autoCategories ?? {};
    const skipDuplicates = body.skipDuplicates !== false; // default true

    if (rows.length === 0 || !mapping) {
      return res.status(400).json({ error: "No rows or mapping provided." });
    }
    if (rows.length > 2000) {
      return res
        .status(400)
        .json({ error: "Too many rows (max 2000 per import)." });
    }
    if (!mapping.date || !mapping.description || !mapping.amount) {
      return res
        .status(400)
        .json({ error: "Missing required column mapping." });
    }

    // Load categories for auto-categorization
    const { rows: catRows } = await pool.query(
      "SELECT id, name FROM finance_categories WHERE is_archived = FALSE",
    );
    const categoryLookup = new Map();
    for (const c of catRows) {
      categoryLookup.set(c.name.toLowerCase(), c.id);
    }

    // Build auto-categorization map from user patterns
    // autoCategories = { "amazon": "Shopping", "swiggy": "Restaurants", ... }
    const autoCatMap = new Map();
    for (const [pattern, catName] of Object.entries(autoCategories)) {
      const catId = categoryLookup.get(catName.toLowerCase());
      if (catId) {
        autoCatMap.set(pattern.toLowerCase(), catId);
      }
    }

    // For dupe detection: load existing transaction titles + dates + amounts
    let existingSignatures = new Set();
    if (skipDuplicates) {
      const { rows: existingRows } = await pool.query(
        `SELECT title, due_date, amount FROM hub_items
         WHERE section = 'finance' AND is_archived = FALSE
         AND type IN ('income', 'expense')`,
      );
      existingSignatures = new Set(
        existingRows.map(
          (r) =>
            `${(r.title ?? "").toLowerCase().trim()}|${r.due_date ?? ""}|${r.amount ?? ""}`,
        ),
      );
    }

    let imported = 0;
    let skipped = 0;
    let duplicates = 0;

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      for (const raw of rows) {
        const dateStr =
          typeof raw[mapping.date] === "string"
            ? String(raw[mapping.date])
            : "";
        const description =
          typeof raw[mapping.description] === "string"
            ? String(raw[mapping.description]).trim()
            : "";
        const amountStr =
          typeof raw[mapping.amount] === "string"
            ? String(raw[mapping.amount])
            : "";
        const categoryCol = mapping.category
          ? String(raw[mapping.category] ?? "").trim()
          : "";

        if (!description || !amountStr) {
          skipped += 1;
          continue;
        }

        const validDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : null;

        const amount = Number(amountStr);
        if (!Number.isFinite(amount)) {
          skipped += 1;
          continue;
        }

        // Determine income vs expense
        let type = "expense";
        if (mapping.type === "auto") {
          type = amount >= 0 ? "income" : "expense";
        } else if (mapping.type && typeof raw[mapping.type] === "string") {
          const t = String(raw[mapping.type]).toLowerCase();
          type =
            t.includes("income") ||
            t.includes("credit") ||
            t.includes("deposit")
              ? "income"
              : "expense";
        }

        // Duplicate detection
        if (skipDuplicates) {
          const sig = `${description.toLowerCase()}|${validDate ?? ""}|${Math.abs(amount).toFixed(2)}`;
          if (existingSignatures.has(sig)) {
            duplicates += 1;
            continue;
          }
          existingSignatures.add(sig);
        }

        // Auto-categorize: check description against patterns
        let categoryId = null;
        const descLower = description.toLowerCase();

        // First try: exact category column match
        if (categoryCol) {
          categoryId = categoryLookup.get(categoryCol.toLowerCase()) ?? null;
        }

        // Second try: auto-categorization patterns
        if (!categoryId) {
          for (const [pattern, catId] of autoCatMap.entries()) {
            if (descLower.includes(pattern)) {
              categoryId = catId;
              break;
            }
          }
        }

        const details = {
          importedFromCsv: true,
          originalCategory: categoryCol || undefined,
        };
        const tags = categoryCol ? [categoryCol.toLowerCase()] : [];

        await client.query(
          `INSERT INTO hub_items
            (section, type, title, status, amount, currency, due_date,
             details, tags, category_id, account_id)
           VALUES ('finance', $1, $2, 'active', $3, $4, $5, $6, $7, $8, $9)`,
          [
            type,
            description.slice(0, 240),
            Math.abs(amount).toFixed(2),
            currency,
            validDate,
            JSON.stringify(details),
            tags,
            categoryId,
            accountId,
          ],
        );

        imported += 1;
      }

      await client.query("COMMIT");
      res.json({ ok: true, imported, skipped, duplicates });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("CSV import failed:", err);
    res.status(400).json({ error: "CSV import failed." });
  }
});

// ─── GET /import/csv/mappings ──────────────────────────
// Saved column mappings per bank

router.get("/csv/mappings", async (req, res) => {
  try {
    // Store mappings in a simple key-value approach using localStorage on frontend
    // Backend just needs the import endpoint — mappings are client-side
    res.json({ note: "Mappings are stored client-side in localStorage." });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

// ─── POST /import/csv/export — Export ledger as CSV ──────────────────────────

router.post("/csv/export", async (req, res) => {
  try {
    const body = req.body ?? {};
    const dateFrom = body.dateFrom ?? null;
    const dateTo = body.dateTo ?? null;

    let sql = `
      SELECT h.*, c.name AS category_name, a.name AS account_name
      FROM hub_items h
      LEFT JOIN finance_categories c ON c.id = h.category_id
      LEFT JOIN finance_accounts a ON a.id = h.account_id
      WHERE h.section = 'finance'
        AND h.is_archived = FALSE
        AND h.type IN ('income', 'expense')
    `;
    const params = [];
    let idx = 1;

    if (dateFrom) {
      sql += ` AND h.due_date >= $${idx}`;
      params.push(dateFrom);
      idx += 1;
    }
    if (dateTo) {
      sql += ` AND h.due_date <= $${idx}`;
      params.push(dateTo);
      idx += 1;
    }

    sql += " ORDER BY h.due_date DESC, h.id DESC";

    const { rows } = await pool.query(sql, params);

    // Build CSV
    const header = "Date,Type,Description,Amount,Currency,Category,Account,Note,Refund";
    const csvRows = rows.map((r) => {
      const date = r.due_date ?? "";
      const type = r.type;
      const desc = `"${(r.title ?? "").replace(/"/g, '""')}"`;
      const amount = r.amount ?? "";
      const currency = r.currency ?? "";
      const category = `"${(r.category_name ?? "").replace(/"/g, '""')}"`;
      const account = `"${(r.account_name ?? "").replace(/"/g, '""')}"`;
      const note = `"${(r.note ?? "").replace(/"/g, '""')}"`;
      const refund = r.is_refund ? "Yes" : "";
      return `${date},${type},${desc},${amount},${currency},${category},${account},${note},${refund}`;
    });

    const csv = [header, ...csvRows].join("\n");

    res.json({
      csv,
      rowCount: rows.length,
      exportedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("CSV export failed:", err);
    res.status(500).json({ error: "Export failed." });
  }
});

export default router;