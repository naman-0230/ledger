"use client";

import { useMemo } from "react";
import type { HubItem } from "@/lib/types";
import { formatMoney } from "@/lib/utils";

type Props = {
  items: HubItem[];
};

// Palette that rotates through 8 pleasant colors
const PALETTE = [
  "#4c7c9e", "#b56972", "#4a8a5e", "#b58542",
  "#6e5a9e", "#529297", "#c47540", "#7a9a54",
];

export default function FinanceCharts({ items }: Props) {
  const expenses = items.filter(
    (i) => i.type === "expense" && !(i.details as { isTripExpense?: boolean }).isTripExpense,
  );

  // By category (donut)
  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      const cat = (e.details as { category?: string })?.category?.toLowerCase() || "other";
      map.set(cat, (map.get(cat) ?? 0) + Number(e.amount ?? 0));
    }
    const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((sum, [, v]) => sum + v, 0);
    return { data: sorted, total };
  }, [expenses]);

  // Monthly trend (last 12 months)
  const monthly = useMemo(() => {
    const buckets = new Map<string, { income: number; expense: number }>();
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      buckets.set(key, { income: 0, expense: 0 });
    }
    for (const item of items) {
      if (item.type !== "income" && item.type !== "expense") continue;
      if ((item.details as { isTripExpense?: boolean }).isTripExpense) continue;
      const dateStr = item.dueDate ?? item.createdAt.slice(0, 10);
      const key = dateStr.slice(0, 7);
      const bucket = buckets.get(key);
      if (!bucket) continue;
      const amount = Number(item.amount ?? 0);
      if (item.type === "income") bucket.income += amount;
      else bucket.expense += amount;
    }
    return Array.from(buckets.entries()).map(([key, val]) => {
      const [y, m] = key.split("-");
      const label = new Intl.DateTimeFormat(undefined, { month: "short" }).format(
        new Date(Number(y), Number(m) - 1, 1),
      );
      return { key, label, ...val };
    });
  }, [items]);

  const trendMax = Math.max(1, ...monthly.flatMap((m) => [m.income, m.expense]));
  const currency = items[0]?.currency ?? "USD";

  return (
    <div className="finance-charts">
      <section className="section-card chart-card">
        <div className="section-card-head">
          <div>
            <h3>Where your money goes</h3>
            <small>By category · {expenses.length} expenses</small>
          </div>
        </div>

        {byCategory.data.length === 0 ? (
          <p className="muted-inline">Log expenses to see the breakdown.</p>
        ) : (
          <div className="donut-layout">
            <Donut data={byCategory.data} total={byCategory.total} currency={currency} />
            <div className="donut-legend">
              {byCategory.data.slice(0, 8).map(([cat, amount], i) => {
                const pct = (amount / byCategory.total) * 100;
                return (
                  <div key={cat} className="legend-row">
                    <span className="legend-dot" style={{ background: PALETTE[i % PALETTE.length] }} />
                    <span className="legend-label">{cat}</span>
                    <span className="legend-amount">{formatMoney(amount.toFixed(2), currency)}</span>
                    <em>{pct.toFixed(0)}%</em>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className="section-card chart-card">
        <div className="section-card-head">
          <div>
            <h3>12 months at a glance</h3>
            <small>Income vs expense</small>
          </div>
          <div className="chart-legend">
            <span><i className="dot dot-income" /> Income</span>
            <span><i className="dot dot-expense" /> Expense</span>
          </div>
        </div>

        <div className="trend-chart">
          {monthly.map((m) => (
            <div key={m.key} className="trend-col" title={`${m.label}: +${m.income.toFixed(0)} / -${m.expense.toFixed(0)}`}>
              <div className="trend-bars">
                <i
                  className="trend-income"
                  style={{ height: `${Math.max(2, (m.income / trendMax) * 100)}%` }}
                />
                <i
                  className="trend-expense"
                  style={{ height: `${Math.max(2, (m.expense / trendMax) * 100)}%` }}
                />
              </div>
              <small>{m.label}</small>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Donut({
  data,
  total,
  currency,
}: {
  data: Array<[string, number]>;
  total: number;
  currency: string;
}) {
  const size = 180;
  const strokeWidth = 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const segments = data.map(([cat, amount], i) => {
    const fraction = amount / total;
    const dash = fraction * circumference;
    const gap = circumference - dash;
    const rotation = (cumulative / total) * 360;
    cumulative += amount;
    return {
      color: PALETTE[i % PALETTE.length],
      dash,
      gap,
      rotation,
      cat,
      amount,
    };
  });

  return (
    <div className="donut-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {segments.map((s, i) => (
          <circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={s.color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${s.dash} ${s.gap}`}
            strokeDashoffset={0}
            transform={`rotate(${s.rotation - 90} ${size / 2} ${size / 2})`}
          />
        ))}
      </svg>
      <div className="donut-center">
        <span>total spent</span>
        <b>{formatMoney(total.toFixed(2), currency)}</b>
      </div>
    </div>
  );
}