import { db } from "@/db";
import { hubItems } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { recordRevision } from "@/lib/revisions";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

function getId(value: string): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function GET(_: NextRequest, context: RouteContext) {
  const id = getId((await context.params).id);
  if (!id) return Response.json({ error: "Invalid item." }, { status: 400 });

  const [item] = await db.select().from(hubItems).where(eq(hubItems.id, id));
  if (!item) return Response.json({ error: "Item not found." }, { status: 404 });
  return Response.json({ item });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const id = getId((await context.params).id);
  if (!id) return Response.json({ error: "Invalid item." }, { status: 400 });

  try {
    const input = (await request.json()) as Record<string, unknown>;
    const updates: Record<string, unknown> = { updatedAt: new Date() };

    if (typeof input.title === "string") updates.title = input.title.trim().slice(0, 240);
    if (typeof input.note === "string") updates.note = input.note.trim().slice(0, 5000) || null;
    if (input.note === null) updates.note = null;
    if (typeof input.status === "string") updates.status = input.status.trim().slice(0, 40) || "active";
    if (typeof input.type === "string") updates.type = input.type.trim().slice(0, 40) || "entry";
    if (typeof input.section === "string") updates.section = input.section.trim().slice(0, 40);
    if (typeof input.currency === "string") updates.currency = input.currency.slice(0, 8).toUpperCase();
    if (typeof input.isPinned === "boolean") updates.isPinned = input.isPinned;
    if (typeof input.isArchived === "boolean") updates.isArchived = input.isArchived;
    if (Array.isArray(input.tags)) {
      updates.tags = input.tags
        .filter((tag): tag is string => typeof tag === "string")
        .map((tag) => tag.trim())
        .filter(Boolean)
        .slice(0, 12);
    }
    if (input.details && typeof input.details === "object" && !Array.isArray(input.details)) {
      updates.details = input.details as Record<string, unknown>;
    }
    if (input.dueDate === null || (typeof input.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.dueDate))) {
      updates.dueDate = input.dueDate;
    }
    if (input.amount === null || input.amount === "" || input.amount === undefined) {
      if ("amount" in input) updates.amount = null;
    } else if (Number.isFinite(Number(input.amount))) {
      updates.amount = Number(input.amount).toFixed(2);
    }

    if (input.recurrence === null || typeof input.recurrence === "string") {
      const val = input.recurrence;
      if (val === null || (typeof val === "string" && ["daily", "weekly", "monthly", "yearly"].includes(val))) {
        updates.recurrence = val;
      }
    }
    if (typeof input.recurrenceInterval === "number" && Number.isSafeInteger(input.recurrenceInterval)) {
      updates.recurrenceInterval = Math.max(1, Math.min(99, input.recurrenceInterval));
    }

    // Fetch BEFORE state for revision tracking
    const [before] = await db.select().from(hubItems).where(eq(hubItems.id, id));
    if (!before) return Response.json({ error: "Item not found." }, { status: 404 });

    const [item] = await db.update(hubItems).set(updates).where(eq(hubItems.id, id)).returning();

    // Record what changed
    await recordRevision(
      id,
      "update",
      {
        title: before.title,
        note: before.note,
        status: before.status,
        tags: before.tags,
        amount: before.amount,
        currency: before.currency,
        dueDate: before.dueDate,
        isPinned: before.isPinned,
        isArchived: before.isArchived,
        recurrence: before.recurrence as never,
      },
      {
        title: item.title,
        note: item.note,
        status: item.status,
        tags: item.tags,
        amount: item.amount,
        currency: item.currency,
        dueDate: item.dueDate,
        isPinned: item.isPinned,
        isArchived: item.isArchived,
        recurrence: item.recurrence as never,
      },
    );

    return Response.json({ item });
  } catch {
    return Response.json({ error: "Could not update this entry." }, { status: 400 });
  }
}

export async function DELETE(_: NextRequest, context: RouteContext) {
  const id = getId((await context.params).id);
  if (!id) return Response.json({ error: "Invalid item." }, { status: 400 });

  const [item] = await db
    .update(hubItems)
    .set({ isArchived: true, updatedAt: new Date() })
    .where(eq(hubItems.id, id))
    .returning();

  if (!item) return Response.json({ error: "Item not found." }, { status: 404 });

  await recordRevision(id, "archive", null, { isArchived: true });

  return Response.json({ item });
}