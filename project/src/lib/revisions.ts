import { db } from "@/db";
import { itemRevisions } from "@/db/schema";
import type { HubItem } from "./types";

const TRACKED_FIELDS: Array<keyof HubItem> = [
  "title",
  "note",
  "status",
  "tags",
  "amount",
  "currency",
  "dueDate",
  "isPinned",
  "isArchived",
  "recurrence",
];

export async function recordRevision(
  itemId: number,
  action: "create" | "update" | "archive" | "restore",
  before: Partial<HubItem> | null,
  after: Partial<HubItem>,
): Promise<void> {
  const changedFields: Record<string, { from: unknown; to: unknown }> = {};

  if (before) {
    for (const field of TRACKED_FIELDS) {
      const b = before[field];
      const a = after[field];
      if (JSON.stringify(b) !== JSON.stringify(a)) {
        changedFields[field] = { from: b, to: a };
      }
    }
    if (Object.keys(changedFields).length === 0) return; // nothing changed
  }

  try {
    await db.insert(itemRevisions).values({
      itemId,
      changedFields,
      action,
    });
  } catch {
    // silent — history is nice-to-have, don't break saves
  }
}