import { ArrowUpRight, DollarSign } from "lucide-react";
import { dateDistance, formatMoney } from "../../lib/utils";

/** True when a title looks like unsanitized seed / mash (e.g. "vdfbfnbtfhr"). */
function isGarbageTitle(title) {
  const t = (title || "").trim();
  if (!t) return true;
  if (/\s/.test(t)) return false; // real phrases have spaces
  if (t.length < 8) return false;
  const vowels = (t.match(/[aeiou]/gi) || []).length;
  // long single-token with almost no vowels → almost certainly junk
  return vowels < 2;
}

function safeTitle(title, fallback) {
  return isGarbageTitle(title) ? fallback : title.trim();
}

export default function FinanceAlertCard({ items, onView }) {
  const today = new Date().toISOString().slice(0, 10);

  const alerts = [];

  for (const item of items) {
    if (item.section !== "finance") continue;
    if (item.isArchived) continue;

    if (item.type === "iou" && item.status !== "settled" && item.dueDate) {
      const days = dateDistance(item.dueDate);
      if (days !== null && days >= 0 && days <= 2) {
        const direction = item.details?.direction ?? "they-owe";
        const who = safeTitle(item.title, "Someone");
        alerts.push({
          id: `iou-${item.id}`,
          kind: "iou",
          days,
          text:
            direction === "they-owe"
              ? `${who} owes you ${formatMoney(item.amount, item.currency)}`
              : `You owe ${who} ${formatMoney(item.amount, item.currency)}`,
          subtitle:
            days === 0
              ? "settle today"
              : days === 1
                ? "settle tomorrow"
                : `in ${days} days`,
        });
      }
    }

    if (item.type === "subscription" && item.dueDate) {
      const days = dateDistance(item.dueDate);
      if (days !== null && days >= 0 && days <= 3) {
        alerts.push({
          id: `sub-${item.id}`,
          kind: "subscription",
          days,
          text: `${safeTitle(item.title, "Subscription")} renews`,
          subtitle:
            days === 0
              ? `today · ${formatMoney(item.amount, item.currency)}`
              : days === 1
                ? `tomorrow · ${formatMoney(item.amount, item.currency)}`
                : `in ${days} days · ${formatMoney(item.amount, item.currency)}`,
        });
      }
    }

    if (
      (item.type === "income" || item.type === "expense") &&
      item.dueDate === today
    ) {
      const fallback =
        item.type === "income" ? "Scheduled income" : "Scheduled charge";
      // Prefer merchant / payee / category if title is junk
      const label =
        safeTitle(item.title, null) ||
        safeTitle(item.details?.merchant, null) ||
        safeTitle(item.details?.payee, null) ||
        safeTitle(item.details?.category, null) ||
        fallback;

      alerts.push({
        id: `tx-${item.id}`,
        kind: "transaction",
        days: 0,
        text: label,
        subtitle: `${
          item.type === "income" ? "expected income" : "expected spend"
        } · ${formatMoney(item.amount, item.currency)}`,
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
          <div
            key={alert.id}
            className={`finance-alert-row urgency-${
              alert.days === 0 ? "urgent" : "soon"
            }`}
          >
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