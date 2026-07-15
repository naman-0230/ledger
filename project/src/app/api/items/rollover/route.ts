import { db } from "@/db";
import { hubItems } from "@/db/schema";
import { and, eq, isNotNull, lte, sql } from "drizzle-orm";
import { rollForwardToFuture } from "@/lib/recurrence";
import type { RecurrenceUnit } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const today = new Date().toISOString().slice(0, 10);

    // Find items that: are recurring, have a due date in the past, aren't archived
    const dueItems = await db
      .select()
      .from(hubItems)
      .where(
        and(
          eq(hubItems.isArchived, false),
          isNotNull(hubItems.recurrence),
          isNotNull(hubItems.dueDate),
          lte(hubItems.dueDate, today),
        ),
      );

    let rolled = 0;

    for (const item of dueItems) {
      if (!item.recurrence || !item.dueDate) continue;
      const nextDate = rollForwardToFuture(
        item.dueDate,
        item.recurrence as RecurrenceUnit,
        item.recurrenceInterval ?? 1,
      );
      if (nextDate === item.dueDate) continue;

      await db
        .update(hubItems)
        .set({
          dueDate: nextDate,
          lastRolledAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(hubItems.id, item.id));

      rolled += 1;
    }

    return Response.json({ ok: true, rolled });
  } catch (error) {
    return Response.json({ error: "Rollover failed." }, { status: 500 });
  }
}