import { db } from "@/db";
import { habitCheckins, hubItems } from "@/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

type ImportedItem = {
  id?: unknown;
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
  isArchived?: unknown;
  createdAt?: unknown;
};

type ImportedCheckin = { habitId?: unknown; checkedDate?: unknown };

export async function GET() {
  const [items, checkins] = await Promise.all([
    db.select().from(hubItems).orderBy(asc(hubItems.id)),
    db.select().from(habitCheckins).orderBy(asc(habitCheckins.id)),
  ]);

  return Response.json({
    format: "life-hub-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    itemCount: items.length,
    checkinCount: checkins.length,
    items,
    checkins,
  });
}

export async function POST(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const mode = url.searchParams.get("mode") === "merge" ? "merge" : "replace";
    const confirmed = url.searchParams.get("confirmed") === "true";

    const body = (await request.json()) as { items?: unknown; checkins?: unknown };

    if (!Array.isArray(body.items) || !Array.isArray(body.checkins)) {
      return Response.json({ error: "This backup file is not valid." }, { status: 400 });
    }

    if (body.items.length > 5000 || body.checkins.length > 30000) {
      return Response.json({ error: "This backup file is too large." }, { status: 400 });
    }

    if (mode === "replace" && !confirmed) {
      return Response.json(
        {
          error: "Confirmation required. Add ?confirmed=true to replace all data, or ?mode=merge to add alongside existing entries.",
        },
        { status: 400 },
      );
    }

    let restoredItems = 0;
    let restoredCheckins = 0;
    let skippedDuplicates = 0;

    await db.transaction(async (tx) => {
      if (mode === "replace") {
        await tx.delete(habitCheckins);
        await tx.delete(hubItems);
      }

      // For merge mode, build a set of existing "signatures" (title+section+createdAt-day) to dedupe against
      let existingSignatures: Set<string> = new Set();
      if (mode === "merge") {
        const existing = await tx.select().from(hubItems);
        existingSignatures = new Set(
          existing.map((i) => `${i.section}|${i.title.toLowerCase()}|${i.createdAt.toISOString().slice(0, 10)}`),
        );
      }

      const idMap = new Map<number, number>();

      for (const raw of body.items as ImportedItem[]) {
        const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 240) : "";
        const section = typeof raw.section === "string" ? raw.section.trim().slice(0, 40) : "";
        if (!title || !section) continue;

        // Dedupe in merge mode
        if (mode === "merge") {
          const createdAtDay = typeof raw.createdAt === "string" ? raw.createdAt.slice(0, 10) : "";
          const sig = `${section}|${title.toLowerCase()}|${createdAtDay}`;
          if (existingSignatures.has(sig)) {
            skippedDuplicates += 1;
            continue;
          }
          existingSignatures.add(sig);
        }

        const [created] = await tx
          .insert(hubItems)
          .values({
            section,
            type: typeof raw.type === "string" ? raw.type.slice(0, 40) : "entry",
            title,
            note: typeof raw.note === "string" ? raw.note.slice(0, 5000) : null,
            status: typeof raw.status === "string" ? raw.status.slice(0, 40) : "active",
            tags: Array.isArray(raw.tags)
              ? raw.tags.filter((t): t is string => typeof t === "string").slice(0, 12)
              : [],
            details:
              raw.details && typeof raw.details === "object" && !Array.isArray(raw.details)
                ? (raw.details as Record<string, unknown>)
                : {},
            amount:
              raw.amount !== null && raw.amount !== undefined && Number.isFinite(Number(raw.amount))
                ? Number(raw.amount).toFixed(2)
                : null,
            currency: typeof raw.currency === "string" ? raw.currency.slice(0, 8).toUpperCase() : "USD",
            dueDate:
              typeof raw.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.dueDate)
                ? raw.dueDate
                : null,
            isPinned: raw.isPinned === true,
            isArchived: raw.isArchived === true,
            attachments: Array.isArray((raw as { attachments?: unknown[] }).attachments)
              ? ((raw as { attachments: unknown[] }).attachments as never)
              : [],
          })
          .returning({ id: hubItems.id });

        if (typeof raw.id === "number") idMap.set(raw.id, created.id);
        restoredItems += 1;
      }

      for (const raw of body.checkins as ImportedCheckin[]) {
        const newHabitId = typeof raw.habitId === "number" ? idMap.get(raw.habitId) : undefined;
        const date =
          typeof raw.checkedDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.checkedDate)
            ? raw.checkedDate
            : null;
        if (newHabitId && date) {
          // For merge mode, avoid duplicate checkins
          if (mode === "merge") {
            const existing = await tx
              .select({ id: habitCheckins.id })
              .from(habitCheckins)
              .where(and(eq(habitCheckins.habitId, newHabitId), eq(habitCheckins.checkedDate, date)));
            if (existing.length > 0) continue;
          }
          await tx.insert(habitCheckins).values({ habitId: newHabitId, checkedDate: date });
          restoredCheckins += 1;
        }
      }
    });

    return Response.json({
      ok: true,
      mode,
      restoredItems,
      restoredCheckins,
      skippedDuplicates,
    });
  } catch {
    return Response.json({ error: "Could not restore this backup." }, { status: 400 });
  }
}