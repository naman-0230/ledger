import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  DollarSign,
  PieChart,
  Repeat,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";
import { formatMoney } from "../../lib/utils";
import { DEFAULT_CURRENCY } from "../../lib/constants";

// Spotify-Wrapped style year-in-review for finances.
// Shows automatically in the first 2 weeks of January for the previous year.
// Can also be triggered manually from Charts.
export default function FinanceYearReview({ items, year }) {
  const currentYear = new Date().getFullYear();
  const [reviewYear, setReviewYear] = useState(year ?? currentYear);

  const startDate = `${reviewYear}-01-01`;
  const endDate = `${reviewYear}-12-31`;

  const transactions = useMemo(
    () =>
      items.filter(
        (i) =>
          (i.type === "income" || i.type === "expense") &&
          !i.isArchived &&
          !i.details?.isTripExpense &&
          i.dueDate &&
          i.dueDate >= startDate &&
          i.dueDate <= endDate,
      ),
    [items, startDate, endDate],
  );

  const income = transactions
    .filter((t) => t.type === "income" && !t.isRefund)
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);

  const expense = transactions
    .filter((t) => t.type === "expense" && !t.isRefund)
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);

  const net = income - expense;
  const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 100) : null;
  const txCount = transactions.length;

  // Top 5 expense categories
  const topCategories = useMemo(() => {
    const map = new Map();
    for (const t of transactions) {
      if (t.type !== "expense" || t.isRefund) continue;
      const key = t.categoryId ?? "uncat";
      const existing = map.get(key) ?? { total: 0, count: 0 };
      existing.total += Number(t.amount ?? 0);
      existing.count += 1;
      map.set(key, existing);
    }
    return Array.from(map.entries())
      .map(([id, val]) => ({ id, ...val }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [transactions]);

  // Biggest single expense
  const biggestExpense = useMemo(() => {
    const expenses = transactions.filter(
      (t) => t.type === "expense" && !t.isRefund,
    );
    if (expenses.length === 0) return null;
    return expenses.reduce(
      (max, t) => (Number(t.amount ?? 0) > Number(max.amount ?? 0) ? t : max),
      expenses[0],
    );
  }, [transactions]);

  // Monthly breakdown
  const monthly = useMemo(() => {
    const buckets = new Map();
    for (let m = 0; m < 12; m++) {
      const key = `${reviewYear}-${String(m + 1).padStart(2, "0")}`;
      buckets.set(key, { income: 0, expense: 0 });
    }
    for (const t of transactions) {
      const key = (t.dueDate ?? "").slice(0, 7);
      const bucket = buckets.get(key);
      if (!bucket) continue;
      const amt = Number(t.amount ?? 0);
      if (t.type === "income" && !t.isRefund) bucket.income += amt;
      else if (t.type === "expense" && !t.isRefund) bucket.expense += amt;
    }
    return Array.from(buckets.entries()).map(([key, val]) => {
      const [, m] = key.split("-");
      const label = new Intl.DateTimeFormat(undefined, { month: "short" }).format(
        new Date(reviewYear, Number(m) - 1, 1),
      );
      return { key, label, ...val };
    });
  }, [transactions, reviewYear]);

  const bestMonth = monthly.reduce(
    (best, m) => {
      const net = m.income - m.expense;
      return net > best.net ? { label: m.label, net } : best;
    },
    { label: "", net: -Infinity },
  );

  const worstMonth = monthly.reduce(
    (worst, m) => {
      const net = m.income - m.expense;
      return net < worst.net ? { label: m.label, net } : worst;
    },
    { label: "", net: Infinity },
  );

  const trendMax = Math.max(
    1,
    ...monthly.flatMap((m) => [m.income, m.expense]),
  );

  if (transactions.length === 0) {
    return (
      <div className="year-review">
        <div className="year-review-header">
          <h2>{reviewYear} in review</h2>
          <p className="detail-muted">No transactions found for {reviewYear}.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="year-review">
      <div className="year-review-header">
  <span className="eyebrow">Your money</span>
  <h2>
    <em>{reviewYear}</em>, wrapped.
  </h2>
  <div className="yr-year-picker">
    {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
      <button
        key={y}
        className={`yr-year-btn ${reviewYear === y ? "is-active" : ""}`}
        onClick={() => setReviewYear(y)}
      >
        {y}
      </button>
    ))}
  </div>
</div>

      {/* Big stats */}
      <div className="yr-stat-grid">
        <div className="yr-stat yr-stat-income">
          <ArrowDownLeft size={18} />
          <div>
            <span>Total earned</span>
            <b>{formatMoney(income.toFixed(0))}</b>
          </div>
        </div>
        <div className="yr-stat yr-stat-expense">
          <ArrowUpRight size={18} />
          <div>
            <span>Total spent</span>
            <b>{formatMoney(expense.toFixed(0))}</b>
          </div>
        </div>
        <div className="yr-stat yr-stat-net">
          <Wallet size={18} />
          <div>
            <span>Net</span>
            <b className={net >= 0 ? "positive" : "negative"}>
              {net >= 0 ? "+" : ""}
              {formatMoney(Math.abs(net).toFixed(0))}
            </b>
          </div>
        </div>
        <div className="yr-stat">
          <DollarSign size={18} />
          <div>
            <span>Savings rate</span>
            <b>{savingsRate !== null ? `${savingsRate}%` : "—"}</b>
          </div>
        </div>
      </div>

      {/* Fun facts */}
      <div className="yr-facts">
        <div className="yr-fact">
          <span>📊</span>
          <p>
            You logged <b>{txCount}</b> transactions in {reviewYear}.
            That's about <b>{Math.round(txCount / 12)}</b> per month.
          </p>
        </div>

        {biggestExpense && (
          <div className="yr-fact">
            <span>💸</span>
            <p>
              Your biggest single expense was{" "}
              <b>{formatMoney(biggestExpense.amount, biggestExpense.currency)}</b>{" "}
              on "{biggestExpense.title}".
            </p>
          </div>
        )}

        {bestMonth.label && (
          <div className="yr-fact">
            <span>🌱</span>
            <p>
              Your best month was <b>{bestMonth.label}</b> — you saved{" "}
              {formatMoney(bestMonth.net.toFixed(0))}.
            </p>
          </div>
        )}

        {worstMonth.label && (
          <div className="yr-fact">
            <span>🔥</span>
            <p>
              Your toughest month was <b>{worstMonth.label}</b> — net was{" "}
              {formatMoney(Math.abs(worstMonth.net).toFixed(0))}{" "}
              {worstMonth.net < 0 ? "in the red" : "but still positive"}.
            </p>
          </div>
        )}
      </div>

      {/* Monthly trend */}
      <div className="yr-trend">
        <h3>Month by month</h3>
        <div className="trend-chart">
          {monthly.map((m) => (
            <div
              key={m.key}
              className="trend-col"
              title={`${m.label}: +${m.income.toFixed(0)} / -${m.expense.toFixed(0)}`}
            >
              <div className="trend-bars">
                <i
                  className="trend-income"
                  style={{
                    height: `${Math.max(2, (m.income / trendMax) * 100)}%`,
                  }}
                />
                <i
                  className="trend-expense"
                  style={{
                    height: `${Math.max(2, (m.expense / trendMax) * 100)}%`,
                  }}
                />
              </div>
              <small>{m.label}</small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}