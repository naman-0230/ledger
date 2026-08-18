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
      const dueDate = item.due_date;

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

      // ─── Person birthdays in ≤3 days (persistent until dismissed) ───
      if (item.type === "person") {
        const birthday = item.details?.birthday;
        if (birthday) {
          const days = daysToNextBirthday(birthday);
          if (days !== null && days >= 0 && days <= 3) {
            // Compute upcoming age (for milestone escalation)
            const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthday);
            let upcomingAge = null;
            let isMilestone = false;
            if (match) {
              const birthYear = Number(match[1]);
              const today = new Date();
              const bdayThisYear = new Date(today.getFullYear(), Number(match[2]) - 1, Number(match[3]));
              const nextYear = bdayThisYear >= new Date(today.getFullYear(), today.getMonth(), today.getDate())
                ? today.getFullYear()
                : today.getFullYear() + 1;
              upcomingAge = nextYear - birthYear;
              // Milestone: any age divisible by 10 (10, 20, 30, 40…) or 25/50/75/100
              isMilestone =
                upcomingAge > 0 &&
                (upcomingAge % 10 === 0 || [25, 50, 75, 100].includes(upcomingAge));
            }

            notifications.push({
              id: `bday-${item.id}`,
              kind: "birthday",
              title: `🎂 ${item.title}'s birthday`,
              subtitle:
                days === 0
                  ? isMilestone
                    ? `🎉 Turns ${upcomingAge} today!`
                    : "🎉 Today!"
                  : days === 1
                    ? isMilestone
                      ? `Turns ${upcomingAge} tomorrow`
                      : "Tomorrow"
                    : `In ${days} days${upcomingAge ? ` · turns ${upcomingAge}` : ""}`,
              itemId: item.id,
              urgency: isMilestone || days === 0 ? "urgent" : days <= 1 ? "urgent" : "soon",
              daysUntil: days,
              // Include year so frontend can key dismissal per-year
              year: new Date().getFullYear() + (daysToNextBirthday(birthday) < 0 ? 1 : 0),
            });
          }
        }
      }

      // ─── Person anniversaries in ≤3 days ───
      if (item.type === "person") {
        const anniversary = item.details?.anniversary;
        if (anniversary) {
          const days = daysToNextBirthday(anniversary);
          if (days !== null && days >= 0 && days <= 3) {
            const label = item.details?.anniversaryLabel || "anniversary";
            const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(anniversary);
            let years = null;
            if (match) {
              const today = new Date();
              const annivThisYear = new Date(today.getFullYear(), Number(match[2]) - 1, Number(match[3]));
              const nextYear = annivThisYear >= new Date(today.getFullYear(), today.getMonth(), today.getDate())
                ? today.getFullYear()
                : today.getFullYear() + 1;
              years = nextYear - Number(match[1]);
            }

            notifications.push({
              id: `anniv-${item.id}`,
              kind: "birthday",
              title: `💝 ${item.title}'s ${label}`,
              subtitle:
                days === 0
                  ? years > 0
                    ? `🎉 ${years} years today!`
                    : "🎉 Today!"
                  : days === 1
                    ? "Tomorrow"
                    : `In ${days} days${years > 0 ? ` · ${years} years` : ""}`,
              itemId: item.id,
              urgency: days === 0 ? "urgent" : days <= 1 ? "urgent" : "soon",
              daysUntil: days,
              year: new Date().getFullYear() + (daysToNextBirthday(anniversary) < 0 ? 1 : 0),
            });
          }
        }
      }

            // ─── Person important dates (showOnCalendar) in ≤3 days ───
      if (item.type === "person") {
        const impDates = item.details?.importantDates ?? [];
        for (const impDate of impDates) {
          if (!impDate.showOnCalendar || !impDate.date) continue;
          const days = daysToNextBirthday(impDate.date);
          if (days !== null && days >= 0 && days <= 3) {
            const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(impDate.date);
            let years = null;
            if (match) {
              const today = new Date();
              const dateThisYear = new Date(today.getFullYear(), Number(match[2]) - 1, Number(match[3]));
              const nextYear = dateThisYear >= new Date(today.getFullYear(), today.getMonth(), today.getDate())
                ? today.getFullYear()
                : today.getFullYear() + 1;
              years = nextYear - Number(match[1]);
            }

            notifications.push({
              id: `imp-${item.id}-${impDate.id ?? impDate.label}`,
              kind: "birthday",
              title: `⭐ ${item.title} · ${impDate.label}`,
              subtitle:
                days === 0
                  ? years > 0
                    ? `🎉 ${years} years today!`
                    : "🎉 Today!"
                  : days === 1
                    ? "Tomorrow"
                    : `In ${days} days${years > 0 ? ` · ${years} years` : ""}`,
              itemId: item.id,
              urgency: days === 0 ? "urgent" : "soon",
              daysUntil: days,
              year: new Date().getFullYear() + (daysToNextBirthday(impDate.date) < 0 ? 1 : 0),
            });
          }
        }
      }

            // ─── Travel document expirations ≤90 days ───
      if (item.section === "travel" && item.type === "document") {
        const expDate = item.details?.expirationDate;
        if (expDate) {
          const days = dateDistance(expDate);
          if (days !== null && days >= 0 && days <= 90) {
            notifications.push({
              id: `travel-doc-${item.id}`,
              kind: "reminder",
              title: `📄 ${item.title} expiring`,
              subtitle:
                days === 0
                  ? "⚠️ Expires today"
                  : days === 1
                    ? "⚠️ Expires tomorrow"
                    : days <= 7
                      ? `⚠️ Expires in ${days} days`
                      : days <= 30
                        ? `Expires in ${days} days`
                        : `Expires in ${days} days`,
              itemId: item.id,
              urgency: days <= 7 ? "urgent" : days <= 30 ? "soon" : "info",
              daysUntil: days,
            });
          } else if (days !== null && days < 0 && days >= -30) {
            // Expired within last 30 days — still show as urgent (grace period)
            notifications.push({
              id: `travel-doc-${item.id}`,
              kind: "reminder",
              title: `⚠️ ${item.title} EXPIRED`,
              subtitle: `Expired ${Math.abs(days)} days ago`,
              itemId: item.id,
              urgency: "urgent",
              daysUntil: days,
            });
          }
        }
      }



      // ─── Upcoming trips ≤7 days ───
      if (item.section === "travel" && item.type === "trip") {
        const startDate = item.details?.startDate ?? item.due_date;
        if (startDate && (item.status === "booked" || item.status === "planning")) {
          const days = dateDistance(startDate);
          if (days !== null && days >= 0 && days <= 7) {
            notifications.push({
              id: `trip-upcoming-${item.id}`,
              kind: "reminder",
              title: `✈️ ${item.title}`,
              subtitle:
                days === 0
                  ? "🎉 Departure today!"
                  : days === 1
                    ? "Departure tomorrow"
                    : `Trip starts in ${days} days`,
              itemId: item.id,
              urgency: days <= 1 ? "urgent" : "soon",
              daysUntil: days,
            });
          }
        }
      }

      // ─── Trip return reflection nudge ───
      // If trip is "booked" and endDate has passed, nudge to mark finished + add reflection
      if (item.section === "travel" && item.type === "trip" && item.status === "booked") {
        const endDate = item.details?.endDate;
        if (endDate) {
          const daysSinceEnd = dateDistance(endDate);
          if (daysSinceEnd !== null && daysSinceEnd < 0 && daysSinceEnd >= -14) {
            // Trip ended within last 14 days — nudge to reflect
            notifications.push({
              id: `trip-reflect-${item.id}`,
              kind: "reminder",
              title: `📝 Reflect on ${item.title}`,
              subtitle: `Trip ended ${Math.abs(daysSinceEnd)} day${Math.abs(daysSinceEnd) === 1 ? "" : "s"} ago — add reflection?`,
              itemId: item.id,
              urgency: "soon",
              daysUntil: daysSinceEnd,
            });
          }
        }
      }

            // ─── Vault document/warranty/insurance expirations ───
      if (item.section === "vault" && item.type !== "external") {
        const d = item.details ?? {};
        const expDate = d.expirationDate ?? d.warrantyEndDate ?? d.renewalDate;
        if (expDate) {
          const days = dateDistance(expDate);
          const reminderDays = Number(d.renewalReminderDays ?? 60);

          // Trigger if within reminder window
          if (days !== null && days >= 0 && days <= reminderDays) {
            const typeLabel = {
              document: "Document",
              warranty: "Warranty",
              insurance: "Insurance",
            }[item.type] ?? "Vault item";

            const typeEmoji = {
              document: "📄",
              warranty: "📦",
              insurance: "🛡️",
            }[item.type] ?? "🔐";

            notifications.push({
              id: `vault-exp-${item.id}`,
              kind: "reminder",
              title: `${typeEmoji} ${item.title}`,
              subtitle:
                days === 0
                  ? `${typeLabel} expires today!`
                  : days === 1
                    ? `${typeLabel} expires tomorrow`
                    : days <= 7
                      ? `${typeLabel} expires in ${days} days`
                      : `${typeLabel} expires in ${days} days`,
              itemId: item.id,
              urgency:
                days <= 7
                  ? "urgent"
                  : days <= 30
                    ? "soon"
                    : "info",
              daysUntil: days,
            });
          }

          // Also catch recently expired (within 30 days grace)
          if (days !== null && days < 0 && days >= -30) {
            notifications.push({
              id: `vault-exp-${item.id}`,
              kind: "reminder",
              title: `⚠️ ${item.title} EXPIRED`,
              subtitle: `Expired ${Math.abs(days)} days ago — renew or archive`,
              itemId: item.id,
              urgency: "urgent",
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

      // ─── Media reminders ───
      if (item.section === "media" && item.details?.reminderDate) {
        const reminderDate = item.details.reminderDate;
        const days = dateDistance(reminderDate);

        if (days !== null && days >= 0 && days <= 7) {
          const reminderNote =
            item.details.reminderNote ?? "Media reminder";

          notifications.push({
            id: `media-reminder-${item.id}`,
            kind: "reminder",
            title: `${item.title} — ${reminderNote}`,
            subtitle:
              days === 0
                ? "Today!"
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

        // ─── AI usage nudges ───
    try {
      const { getDaybookUsageState } = await import("../services/daybookAi.js");
      const aiState = await getDaybookUsageState();

      if (aiState.level === "paused") {
        notifications.push({
          id: "ai-paused",
          kind: "reminder",
          title: "🤖 AI paused for today",
          subtitle: `Daily limit reached (${aiState.percentage}%). Resets at midnight.`,
          urgency: "urgent",
        });
      } else if (aiState.level === "skip_optional") {
        notifications.push({
          id: "ai-near-limit",
          kind: "reminder",
          title: "🤖 AI near daily limit",
          subtitle: `${aiState.percentage}% used. Optional AI calls paused.`,
          urgency: "soon",
        });
      } else if (aiState.level === "fallback") {
        notifications.push({
          id: "ai-fallback",
          kind: "reminder",
          title: "🤖 AI using faster model",
          subtitle: `${aiState.percentage}% of daily limit used. Switched to lighter model to conserve.`,
          urgency: "info",
        });
      }
    } catch {
      // Silent — don't break notifications if AI tracking fails
    }

    // ─── Over-budget alerts ───
    // Check each active budget
    try {
      const now = new Date();
      const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      const monthEnd = `${lastDay.getFullYear()}-${String(lastDay.getMonth() + 1).padStart(2, "0")}-${String(lastDay.getDate()).padStart(2, "0")}`;

      const { rows: budgets } = await pool.query(
        `SELECT b.*, c.name AS cat_name
         FROM finance_budgets b
         LEFT JOIN finance_categories c ON c.id = b.category_id
         WHERE b.is_archived = FALSE AND b.period = 'monthly'`,
      );

      for (const b of budgets) {
        const { rows: spendRows } = await pool.query(
          `SELECT COALESCE(SUM(amount), 0) AS spent
           FROM hub_items
           WHERE section = 'finance'
             AND is_archived = FALSE
             AND type = 'expense'
             AND is_refund = FALSE
             AND category_id = $1
             AND due_date >= $2
             AND due_date <= $3`,
          [b.category_id, monthStart, monthEnd],
        );

        const spent = Number(spendRows[0]?.spent ?? 0);
        const budgetAmt = Number(b.amount);
        const pct =
          budgetAmt > 0 ? Math.round((spent / budgetAmt) * 100) : 0;

        if (pct >= 90) {
          notifications.push({
            id: `budget-${b.id}`,
            kind: "reminder",
            title: `${b.cat_name ?? "Budget"} at ${pct}%`,
            subtitle:
              pct >= 100
                ? `Over budget by ₹${(spent - budgetAmt).toFixed(0)}`
                : `₹${(budgetAmt - spent).toFixed(0)} remaining`,
            urgency: pct >= 100 ? "urgent" : "soon",
          });
        }
      }
    } catch (budgetErr) {
      console.warn("Budget notification check failed:", budgetErr.message);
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
    res.status(500).json({
      error: "Could not compute notifications.",
    });
  }
});

export default router;