import { db } from "@/db";
import { itemRevisions } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_: NextRequest, context: RouteContext) {
  const idParam = (await context.params).id;
  const id = Number(idParam);
  if (!Number.isSafeInteger(id) || id < 1) {
    return Response.json({ error: "Invalid id." }, { status: 400 });
  }

  const revisions = await db
    .select()
    .from(itemRevisions)
    .where(eq(itemRevisions.itemId, id))
    .orderBy(desc(itemRevisions.createdAt))
    .limit(50);

  return Response.json({ revisions });
}