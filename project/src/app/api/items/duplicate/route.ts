import { db } from "@/db";
import { hubItems } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { id?: unknown };
    const id = Number(body.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      return Response.json({ error: "Invalid item id." }, { status: 400 });
    }

    const [source] = await db.select().from(hubItems).where(eq(hubItems.id, id));
    if (!source) return Response.json({ error: "Item not found." }, { status: 404 });

    const [copy] = await db
      .insert(hubItems)
      .values({
        section: source.section,
        type: source.type,
        title: `${source.title} (copy)`,
        note: source.note,
        status: "active",
        tags: source.tags,
        details: source.details,
        amount: source.amount,
        currency: source.currency,
        dueDate: null, // don't copy due date — user should set fresh one
        isPinned: false,
        isArchived: false,
      })
      .returning();

    return Response.json({ item: copy }, { status: 201 });
  } catch {
    return Response.json({ error: "Could not duplicate." }, { status: 400 });
  }
}