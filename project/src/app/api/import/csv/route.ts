import { db } from "@/db";
import { hubItems } from "@/db/schema";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

type CsvImportInput = {
  rows?: unknown;
  mapping?: unknown;
  currency?: unknown;
};

type Mapping = {
  date: string;
  description: string;
  amount: string;
  category?: string;
  type?: string; // "auto" (from sign) or column name that has "income"/"expense"
};

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CsvImportInput;
    const rows = Array.isArray(body.rows) ? (body.rows as Array<Record<string, unknown>>) : [];
    const mapping = body.mapping as Mapping;
    const currency = typeof body.currency === "string" ? body.currency.slice(0, 8).toUpperCase() : "USD";

    if (rows.length === 0 || !mapping) {
      return Response.json({ error: "No rows or mapping provided." }, { status: 400 });
    }
    if (rows.length > 2000) {
      return Response.json({ error: "Too many rows (max 2000 per import)." }, { status: 400 });
    }
    if (!mapping.date || !mapping.description || !mapping.amount) {
      return Response.json({ error: "Missing required column mapping." }, { status: 400 });
    }

    let imported = 0;
    let skipped = 0;

    for (const raw of rows) {
      const dateStr = typeof raw[mapping.date] === "string" ? String(raw[mapping.date]) : "";
      const description = typeof raw[mapping.description] === "string" ? String(raw[mapping.description]).trim() : "";
      const amountStr = typeof raw[mapping.amount] === "string" ? String(raw[mapping.amount]) : "";
      const category = mapping.category ? String(raw[mapping.category] ?? "").trim() : "";

      if (!description || !amountStr) {
        skipped += 1;
        continue;
      }

      // Date must be YYYY-MM-DD by this point (parsed client-side)
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : null;

      const amount = Number(amountStr);
      if (!Number.isFinite(amount)) {
        skipped += 1;
        continue;
      }

      // Determine type: if mapping.type is "auto", use sign; else use column value
      let type: "income" | "expense" = "expense";
      if (mapping.type === "auto") {
        type = amount >= 0 ? "income" : "expense";
      } else if (mapping.type && typeof raw[mapping.type] === "string") {
        const t = String(raw[mapping.type]).toLowerCase();
        type = t.includes("income") || t.includes("credit") || t.includes("deposit") ? "income" : "expense";
      }

      await db.insert(hubItems).values({
        section: "finance",
        type,
        title: description.slice(0, 240),
        status: "active",
        amount: Math.abs(amount).toFixed(2),
        currency,
        dueDate: validDate,
        details: { category: category || undefined, importedFromCsv: true },
        tags: category ? [category.toLowerCase()] : [],
      });

      imported += 1;
    }

    return Response.json({ ok: true, imported, skipped });
  } catch {
    return Response.json({ error: "CSV import failed." }, { status: 400 });
  }
}