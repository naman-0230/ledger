import { db } from "@/db";
import { hubItems } from "@/db/schema";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

type ItemInput = {
  section?: unknown;
  type?: unknown;
  title?: unknown;
  note?: unknown;
  status?: unknown;
  tags?: unknown;
  details?: unknown;
  amount?: unknown;
  currency?: unknown;
  dueDate?: unknown;
  isPinned?: unknown;
  recurrence?: unknown;
  recurrenceInterval?: unknown;
};

function cleanTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((tag): tag is string => typeof tag === "string")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 12);
}

function cleanDate(value: unknown): string | null {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function cleanAmount(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num.toFixed(2) : null;
}

function cleanDetails(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function cleanRecurrence(value: unknown): "daily" | "weekly" | "monthly" | "yearly" | null {
  if (typeof value === "string" && ["daily", "weekly", "monthly", "yearly"].includes(value)) {
    return value as "daily" | "weekly" | "monthly" | "yearly";
  }
  return null;
}

function cleanInterval(value: unknown): number {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 && n < 100 ? n : 1;
}

export async function GET(request: NextRequest) {
  const section = request.nextUrl.searchParams.get("section");
  const query = request.nextUrl.searchParams.get("q")?.trim();
  const archived = request.nextUrl.searchParams.get("archived") === "true";

  const filters = [eq(hubItems.isArchived, archived)];
  if (section && section !== "all") filters.push(eq(hubItems.section, section));
  if (query) {
    const term = `%${query.slice(0, 120)}%`;
    filters.push(or(ilike(hubItems.title, term), ilike(hubItems.note, term))!);
  }

  const items = await db
    .select()
    .from(hubItems)
    .where(and(...filters))
    .orderBy(desc(hubItems.isPinned), desc(hubItems.updatedAt));

  return Response.json({ items });
}

export async function POST(request: NextRequest) {
  try {
    const input = (await request.json()) as ItemInput;
    const title = typeof input.title === "string" ? input.title.trim().slice(0, 240) : "";
    const section = typeof input.section === "string" ? input.section.trim().slice(0, 40) : "";

    if (!title || !section) {
      return Response.json({ error: "A title and section are required." }, { status: 400 });
    }

    const [item] = await db
      .insert(hubItems)
      .values({
        section,
        type: typeof input.type === "string" ? input.type.trim().slice(0, 40) || "entry" : "entry",
        title,
        note: typeof input.note === "string" ? input.note.trim().slice(0, 5000) || null : null,
        status: typeof input.status === "string" ? input.status.trim().slice(0, 40) || "active" : "active",
        tags: cleanTags(input.tags),
        details: cleanDetails(input.details),
        amount: cleanAmount(input.amount),
        currency: typeof input.currency === "string" ? input.currency.slice(0, 8).toUpperCase() : "USD",
        dueDate: cleanDate(input.dueDate),
        isPinned: input.isPinned === true,
        recurrence: cleanRecurrence(input.recurrence),
        recurrenceInterval: cleanInterval(input.recurrenceInterval),
      })
      .returning();

    return Response.json({ item }, { status: 201 });
  } catch {
    return Response.json({ error: "Could not save this entry." }, { status: 400 });
  }
}