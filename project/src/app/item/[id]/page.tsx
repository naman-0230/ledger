import { notFound } from "next/navigation";
import { db } from "@/db";
import { hubItems } from "@/db/schema";
import { eq } from "drizzle-orm";
import ItemDetail from "@/app/components/detail/ItemDetail";
import type { HubItem, RecurrenceUnit } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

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

export default async function ItemDetailPage({ params }: Params) {
  const { id } = await params;
  const itemId = Number(id);
  if (!Number.isSafeInteger(itemId) || itemId < 1) notFound();

  const [item] = await db.select().from(hubItems).where(eq(hubItems.id, itemId));
  if (!item) notFound();

  const relatedItems = await db.select().from(hubItems).where(eq(hubItems.section, item.section));

  return <ItemDetail item={serialize(item)} relatedItems={relatedItems.map(serialize)} />;
}