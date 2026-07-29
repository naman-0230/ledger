import { ArrowUpRight, DollarSign } from "lucide-react";
import { Link } from "react-router-dom";
import { dateDistance, formatMoney } from "../../lib/utils";

// Only renders if there's something actually due:
// - IOUs with dueDate today or tomorrow
// - Subscriptions renewing in next 3 days
// - Income/expense scheduled for today (rare but possible)
export default function FinanceAlertCard({ items, onView }) {
  const today = new Date().toISOString().slice(0, 10);

  const alerts = [];

  for (const item of items) {
    if (item.section !== "finance") continue;
    if (item.isArchived) continue;

    // IOU due soon and not settled
    if (item.type === "iou" && item.status !== "settled" && item.dueDate) {
      const days = dateDistance(item.dueDate);
      if (days !== null && days >= 0 && days <= 2) {
        const direction = item.details?.direction ?? "they-owe";
        alerts.push({
          id: `iou-${item.id}`,
          kind: "iou",
          days,
          text:
            direction === "they-owe"
              ? `${item.title} owes you ${formatMoney(item.amount, item.currency)}`
              : `You owe ${item.title} ${formatMoney(item.amount, item.currency)}`,
          subtitle: days === 0 ? "settle today" : days === 1 ? "settle tomorrow" : `in ${days} days`,
        });
      }
    }

    // Subscription renewing very soon
    if (item.type === "subscription" && item.dueDate) {
      const days = dateDistance(item.dueDate);
      if (days !== null && days >= 0 && days <= 3) {
        alerts.push({
          id: `sub-${item.id}`,
          kind: "subscription",
          days,
          text: `${item.title} renews`,
          subtitle:
            days === 0
              ? `today · ${formatMoney(item.amount, item.currency)}`
              : days === 1
                ? `tomorrow · ${formatMoney(item.amount, item.currency)}`
                : `in ${days} days · ${formatMoney(item.amount, item.currency)}`,
        });
      }
    }

    // Income / expense scheduled for today
    if ((item.type === "income" || item.type === "expense") && item.dueDate === today) {
      alerts.push({
        id: `tx-${item.id}`,
        kind: "transaction",
        days: 0,
        text: item.title,
        subtitle: `${item.type === "income" ? "expected income" : "expected spend"} · ${formatMoney(item.amount, item.currency)}`,
      });
    }
  }

  if (alerts.length === 0) return null;

  alerts.sort((a, b) => a.days - b.days);

  return (
    <section className="finance-alert-card card-shell">
      <div className="panel-head compact">
        <div>
          <span className="eyebrow">Money moving today</span>
          <h2>Watch this</h2>
        </div>
        <button className="text-link" onClick={() => onView("finance")}>
          Ledger <ArrowUpRight size={13} />
        </button>
      </div>

      <div className="finance-alert-list">
        {alerts.map((alert) => (
          <div key={alert.id} className={`finance-alert-row urgency-${alert.days === 0 ? "urgent" : "soon"}`}>
            <span className="finance-alert-glyph">
              <DollarSign size={13} />
            </span>
            <div>
              <strong>{alert.text}</strong>
              <small>{alert.subtitle}</small>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}