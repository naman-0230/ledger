import { db } from "@/db";
import { habitCheckins } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const checkins = await db.select().from(habitCheckins);
  return Response.json({ checkins });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { habitId?: unknown; date?: unknown };
    const habitId = Number(body.habitId);
    const checkedDate =
      typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : "";

    if (!Number.isSafeInteger(habitId) || habitId < 1 || !checkedDate) {
      return Response.json({ error: "A habit and date are required." }, { status: 400 });
    }

    const existing = await db
      .select({ id: habitCheckins.id })
      .from(habitCheckins)
      .where(and(eq(habitCheckins.habitId, habitId), eq(habitCheckins.checkedDate, checkedDate)));

    if (existing[0]) {
      await db.delete(habitCheckins).where(eq(habitCheckins.id, existing[0].id));
      return Response.json({ checked: false, habitId, date: checkedDate });
    }

    const [checkin] = await db
      .insert(habitCheckins)
      .values({ habitId, checkedDate })
      .returning();
    return Response.json({ checked: true, checkin });
  } catch {
    return Response.json({ error: "Could not update check-in." }, { status: 400 });
  }
}