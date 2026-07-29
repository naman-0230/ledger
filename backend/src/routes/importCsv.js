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
        : "USD";

    if (rows.length === 0 || !mapping) {
      return res.status(400).json({ error: "No rows or mapping provided." });
    }
    if (rows.length > 2000) {
      return res
        .status(400)
        .json({ error: "Too many rows (max 2000 per import)." });
    }
    if (!mapping.date || !mapping.description || !mapping.amount) {
      return res.status(400).json({ error: "Missing required column mapping." });
    }

    let imported = 0;
    let skipped = 0;

    // Use a transaction so partial failures don't leave garbage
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
        const category = mapping.category
          ? String(raw[mapping.category] ?? "").trim()
          : "";

        if (!description || !amountStr) {
          skipped += 1;
          continue;
        }

        // Date must be YYYY-MM-DD (frontend already normalized)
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

        const details = {
          category: category || undefined,
          importedFromCsv: true,
        };
        const tags = category ? [category.toLowerCase()] : [];

        await client.query(
          `INSERT INTO hub_items
            (section, type, title, status, amount, currency, due_date, details, tags)
           VALUES ('finance', $1, $2, 'active', $3, $4, $5, $6, $7)`,
          [
            type,
            description.slice(0, 240),
            Math.abs(amount).toFixed(2),
            currency,
            validDate,
            JSON.stringify(details),
            tags,
          ],
        );

        imported += 1;
      }

      await client.query("COMMIT");
      res.json({ ok: true, imported, skipped });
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

export default router;