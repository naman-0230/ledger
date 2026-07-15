import type { HubItem } from "@/lib/types";
import { dateDistance, displayDate, formatMoney } from "@/lib/utils";
import ProgressBar from "@/app/components/shared/ProgressBar";

export default function TripDetailBody({
  item,
  spent,
  expenses,
}: {
  item: HubItem;
  spent: number;
  expenses: HubItem[];
}) {
  const d = item.details as {
    startDate?: string;
    endDate?: string;
    visa?: boolean;
    photosUrl?: string;
  };

  const startDate = d.startDate ?? item.dueDate;
  const days = dateDistance(startDate);
  const budget = Number(item.amount ?? 0);
  const pct = budget > 0 ? (spent / budget) * 100 : 0;

  const byCategory = expenses.reduce<Record<string, number>>((acc, e) => {
    const cat = (e.details as { category?: string })?.category ?? "other";
    acc[cat] = (acc[cat] ?? 0) + Number(e.amount ?? 0);
    return acc;
  }, {});

  return (
    <div className="trip-detail">
      {item.note && (
        <section className="detail-block">
          <h3>About this place</h3>
          <p className="detail-prose">{item.note}</p>
        </section>
      )}

      <section className="detail-block">
        <h3>Trip snapshot</h3>
        <div className="trip-snapshot">
          <div>
            <span className="detail-label">Countdown</span>
            <b>
              {days === null
                ? "Someday"
                : days === 0
                  ? "Today!"
                  : days < 0
                    ? `${Math.abs(days)} days ago`
                    : `${days} days away`}
            </b>
          </div>
          <div>
            <span className="detail-label">Dates</span>
            <b>
              {startDate ? displayDate(startDate, { month: "short", day: "numeric" }) : "—"}
              {d.endDate && ` → ${displayDate(d.endDate, { month: "short", day: "numeric" })}`}
            </b>
          </div>
          <div>
            <span className="detail-label">Visa needed</span>
            <b>{d.visa ? "Yes" : "No"}</b>
          </div>
        </div>
      </section>

      {budget > 0 && (
        <section className="detail-block">
          <h3>Budget</h3>
          <div className="trip-budget-detail">
            <div className="trip-budget-summary">
              <span>{formatMoney(spent.toFixed(2), item.currency)}</span>
              <em>of {formatMoney(item.amount, item.currency)}</em>
            </div>
            <ProgressBar value={Math.min(100, pct)} showLabel tone={pct > 100 ? "warm" : "acid"} />
          </div>

          {Object.keys(byCategory).length > 0 && (
            <div className="category-breakdown">
              {Object.entries(byCategory)
                .sort((a, b) => b[1] - a[1])
                .map(([cat, amount]) => (
                  <div key={cat} className="category-row">
                    <span>{cat}</span>
                    <b>{formatMoney(amount.toFixed(2), item.currency)}</b>
                  </div>
                ))}
            </div>
          )}
        </section>
      )}

      {expenses.length > 0 && (
        <section className="detail-block">
          <h3>All expenses ({expenses.length})</h3>
          <div className="trip-expense-list">
            {expenses.map((e) => (
              <div key={e.id} className="trip-expense-row">
                <div>
                  <strong>{e.title}</strong>
                  <small>
                    {(e.details as { category?: string })?.category}
                    {e.dueDate && ` · ${displayDate(e.dueDate)}`}
                  </small>
                </div>
                <b>{formatMoney(e.amount, e.currency)}</b>
              </div>
            ))}
          </div>
        </section>
      )}

      {d.photosUrl && (
        <section className="detail-block">
          <h3>Photos</h3>
          <a href={d.photosUrl} target="_blank" rel="noreferrer" className="detail-external">
            Open photo folder →
          </a>
        </section>
      )}
    </div>
  );
}