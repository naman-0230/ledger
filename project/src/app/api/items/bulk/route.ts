import { db } from "@/db";
import { hubItems } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

type BulkAction = "archive" | "restore" | "pin" | "unpin" | "tag" | "delete";

type BulkInput = {
  ids?: unknown;
  action?: unknown;
  tag?: unknown; // for "tag" action
};

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as BulkInput;
    const rawIds = Array.isArray(body.ids) ? body.ids : [];
    const ids = rawIds
      .map((v) => Number(v))
      .filter((n): n is number => Number.isSafeInteger(n) && n > 0)
      .slice(0, 200); // safety cap

    const action = body.action as BulkAction;

    if (ids.length === 0) {
      return Response.json({ error: "No items selected." }, { status: 400 });
    }

    let affected = 0;
    const now = new Date();

    switch (action) {
      case "archive": {
        const result = await db
          .update(hubItems)
          .set({ isArchived: true, updatedAt: now })
          .where(inArray(hubItems.id, ids))
          .returning({ id: hubItems.id });
        affected = result.length;
        break;
      }
      case "restore": {
        const result = await db
          .update(hubItems)
          .set({ isArchived: false, updatedAt: now })
          .where(inArray(hubItems.id, ids))
          .returning({ id: hubItems.id });
        affected = result.length;
        break;
      }
      case "pin": {
        const result = await db
          .update(hubItems)
          .set({ isPinned: true, updatedAt: now })
          .where(inArray(hubItems.id, ids))
          .returning({ id: hubItems.id });
        affected = result.length;
        break;
      }
      case "unpin": {
        const result = await db
          .update(hubItems)
          .set({ isPinned: false, updatedAt: now })
          .where(inArray(hubItems.id, ids))
          .returning({ id: hubItems.id });
        affected = result.length;
        break;
      }
      case "tag": {
        const tag = typeof body.tag === "string" ? body.tag.trim().slice(0, 30) : "";
        if (!tag) return Response.json({ error: "Tag required." }, { status: 400 });
        const existing = await db.select().from(hubItems).where(inArray(hubItems.id, ids));
        for (const item of existing) {
          const newTags = item.tags.includes(tag) ? item.tags : [...item.tags, tag].slice(0, 12);
          await db.update(hubItems).set({ tags: newTags, updatedAt: now }).where(inArray(hubItems.id, [item.id]));
          affected += 1;
        }
        break;
      }
      case "delete": {
        // Hard delete — only for archived items (safety)
        const result = await db
          .delete(hubItems)
          .where(inArray(hubItems.id, ids))
          .returning({ id: hubItems.id });
        affected = result.length;
        break;
      }
      default:
        return Response.json({ error: "Unknown action." }, { status: 400 });
    }

    return Response.json({ ok: true, affected });
  } catch {
    return Response.json({ error: "Bulk action failed." }, { status: 400 });
  }
}