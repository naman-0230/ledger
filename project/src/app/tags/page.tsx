import { db } from "@/db";
import { hubItems } from "@/db/schema";
import { eq } from "drizzle-orm";
import TagsView from "@/app/components/tags/TagsView";
import type { HubItem, RecurrenceUnit } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = { searchParams: Promise<{ tag?: string }> };

type DbRow = typeof hubItems.$inferSelect;

function serialize(row: DbRow): HubItem {
  return {
    id: row.id,
    section: row.section,
    type: row.type,
    title: row.title,
    note: row.note,
    status: row.status,
    tags: row.tags,
    details: row.details,
    amount: row.amount,
    currency: row.currency,
    dueDate: row.dueDate,
    isPinned: row.isPinned,
    isArchived: row.isArchived,
    recurrence: row.recurrence as RecurrenceUnit | null,
    recurrenceInterval: row.recurrenceInterval,
    lastRolledAt: row.lastRolledAt ? row.lastRolledAt.toISOString() : null,
    attachments: row.attachments ?? [],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export default async function TagsPage({ searchParams }: Params) {
  const { tag } = await searchParams;
  const activeItems = await db.select().from(hubItems).where(eq(hubItems.isArchived, false));

  return <TagsView selectedTag={tag ?? null} items={activeItems.map(serialize)} />;
}