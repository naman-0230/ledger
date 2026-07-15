import { db } from "@/db";
import { hubItems } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import type { Notification } from "@/lib/types";
import { dateDistance } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await db
    .select()
    .from(hubItems)
    .where(and(eq(hubItems.isArchived, false)));

  const notifications: Notification[] = [];
  const today = new Date().toISOString().slice(0, 10);

  for (const item of items) {
    // Subscriptions renewing in ≤7 days
    if (item.type === "subscription" && item.dueDate) {
      const days = dateDistance(item.dueDate);
      if (days !== null && days >= 0 && days <= 7) {
        notifications.push({
          id: `sub-${item.id}`,
          kind: "subscription",
          title: item.title,
          subtitle: days === 0 ? "Renews today" : days === 1 ? "Renews tomorrow" : `Renews in ${days} days`,
          itemId: item.id,
          urgency: days <= 1 ? "urgent" : days <= 3 ? "soon" : "info",
          daysUntil: days,
        });
      }
    }

    // Person birthdays in ≤14 days (compute this year's occurrence)
    if (item.type === "person") {
      const birthday = (item.details as { birthday?: string })?.birthday;
      if (birthday) {
        const days = daysToNextBirthday(birthday);
        if (days !== null && days <= 14) {
          notifications.push({
            id: `bday-${item.id}`,
            kind: "birthday",
            title: `${item.title}'s birthday`,
            subtitle: days === 0 ? "🎉 Today!" : days === 1 ? "Tomorrow" : `In ${days} days`,
            itemId: item.id,
            urgency: days <= 1 ? "urgent" : days <= 7 ? "soon" : "info",
            daysUntil: days,
          });
        }
      }
    }

    // Tasks overdue (past due date, not completed)
    if (item.type === "task" && item.dueDate) {
      const days = dateDistance(item.dueDate);
      const isDone = ["done", "complete", "completed"].includes(item.status.toLowerCase());
      if (days !== null && days < 0 && !isDone) {
        notifications.push({
          id: `overdue-${item.id}`,
          kind: "overdue",
          title: item.title,
          subtitle: `Overdue by ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"}`,
          itemId: item.id,
          urgency: Math.abs(days) > 3 ? "urgent" : "soon",
          daysUntil: days,
        });
      }
    }

    // Unsettled IOUs older than 14 days
    if (item.type === "iou" && item.status !== "settled") {
      const created = new Date(item.createdAt).toISOString().slice(0, 10);
      const age = dateDistance(created);
      if (age !== null && age <= -14) {
        notifications.push({
          id: `iou-${item.id}`,
          kind: "iou",
          title: item.title,
          subtitle: `Unsettled for ${Math.abs(age)} days`,
          itemId: item.id,
          urgency: Math.abs(age) > 30 ? "urgent" : "soon",
        });
      }
    }
  }

  // Sort: urgent first, then soon, then info, and by days within
  notifications.sort((a, b) => {
    const order = { urgent: 0, soon: 1, info: 2 };
    if (order[a.urgency] !== order[b.urgency]) return order[a.urgency] - order[b.urgency];
    return (a.daysUntil ?? 999) - (b.daysUntil ?? 999);
  });

  return Response.json({
    notifications: notifications.slice(0, 25),
    fetchedAt: new Date().toISOString(),
  });
}

function daysToNextBirthday(birthdayIso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthdayIso);
  if (!match) return null;
  const month = Number(match[2]);
  const day = Number(match[3]);
  const today = new Date();
  const thisYear = new Date(today.getFullYear(), month - 1, day);
  const nextDate = thisYear >= new Date(today.getFullYear(), today.getMonth(), today.getDate())
    ? thisYear
    : new Date(today.getFullYear() + 1, month - 1, day);
  return Math.round((nextDate.valueOf() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).valueOf()) / 86_400_000);
}