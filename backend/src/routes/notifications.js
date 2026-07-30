import express from "express";
import { pool } from "../db/connection.js";
import { dateDistance, daysToNextBirthday } from "../utils/dateHelpers.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const { rows: items } = await pool.query(
      "SELECT * FROM hub_items WHERE is_archived = FALSE",
    );

    const notifications = [];

    for (const item of items) {
      // Normalize date columns (Postgres returns Date objects for DATE fields)
      const dueDate =
        item.due_date instanceof Date
          ? item.due_date.toISOString().slice(0, 10)
          : item.due_date;

      // ─── Subscriptions renewing in ≤7 days ───
      if (item.type === "subscription" && dueDate) {
        const days = dateDistance(dueDate);
        if (days !== null && days >= 0 && days <= 7) {
          notifications.push({
            id: `sub-${item.id}`,
            kind: "subscription",
            title: item.title,
            subtitle:
              days === 0
                ? "Renews today"
                : days === 1
                  ? "Renews tomorrow"
                  : `Renews in ${days} days`,
            itemId: item.id,
            urgency: days <= 1 ? "urgent" : days <= 3 ? "soon" : "info",
            daysUntil: days,
          });
        }
      }

      // ─── Person birthdays in ≤7 days ───
      if (item.type === "person") {
        const birthday = item.details?.birthday;
        if (birthday) {
          const days = daysToNextBirthday(birthday);
          if (days !== null && days <= 7) {
            notifications.push({
              id: `bday-${item.id}`,
              kind: "birthday",
              title: `${item.title}'s birthday`,
              subtitle:
                days === 0
                  ? "🎉 Today!"
                  : days === 1
                    ? "Tomorrow"
                    : `In ${days} days`,
              itemId: item.id,
              urgency: days <= 1 ? "urgent" : days <= 3 ? "soon" : "info",
              daysUntil: days,
            });
          }
        }
      }
            // ─── Person anniversaries in ≤7 days ───
      if (item.type === "person") {
        const anniversary = item.details?.anniversary;
        if (anniversary) {
          const days = daysToNextBirthday(anniversary); // reuse the helper — same logic
          if (days !== null && days <= 7) {
            const label = item.details?.anniversaryLabel || "anniversary";
            notifications.push({
              id: `anniv-${item.id}`,
              kind: "birthday", // reuses birthday styling in the frontend
              title: `${item.title}'s ${label}`,
              subtitle:
                days === 0
                  ? "🎉 Today!"
                  : days === 1
                    ? "Tomorrow"
                    : `In ${days} days`,
              itemId: item.id,
              urgency: days <= 1 ? "urgent" : days <= 3 ? "soon" : "info",
              daysUntil: days,
            });
          }
        }
      }

      // ─── Overdue tasks ───
      if (item.type === "task" && dueDate) {
        const days = dateDistance(dueDate);
        const isDone = ["done", "complete", "completed"].includes(
          item.status.toLowerCase(),
        );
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

      // ─── Unsettled IOUs older than 14 days ───
      if (item.type === "iou" && item.status !== "settled") {
        const created =
          item.created_at instanceof Date
            ? item.created_at.toISOString().slice(0, 10)
            : String(item.created_at).slice(0, 10);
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

    // Sort: urgent first, then soon, then info; then by days
    const order = { urgent: 0, soon: 1, info: 2 };
    notifications.sort((a, b) => {
      if (order[a.urgency] !== order[b.urgency]) {
        return order[a.urgency] - order[b.urgency];
      }
      return (a.daysUntil ?? 999) - (b.daysUntil ?? 999);
    });

    res.json({
      notifications: notifications.slice(0, 25),
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Notifications failed:", err);
    res.status(500).json({ error: "Could not compute notifications." });
  }
});

export default router;