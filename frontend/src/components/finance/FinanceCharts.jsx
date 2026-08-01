import { useMemo, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Filter,
  PieChart,
  TrendingUp,
} from "lucide-react";
import { dateDistance, displayDate, formatMoney, todayISO } from "../../lib/utils";
import { DEFAULT_CURRENCY } from "../../lib/constants";
import Dropdown from "../shared/Dropdown";
import ProgressBar from "../shared/ProgressBar";
import FinanceYearReview from "./FinanceYearReview";

const API_URL = import.meta.env.VITE_API_URL;

const PALETTE = [
  "#4c7c9e", "#b56972", "#4a8a5e", "#b58542",
  "#6e5a9e", "#529297", "#c47540", "#7a9a54",
  "#5c69a5", "#b96a86", "#4d8577", "#7a5da5",
];

const CHART_TABS = [
  { key: "overview", label: "Overview" },
  { key: "categories", label: "Categories" },
  { key: "cashflow", label: "Cash flow" },
  { key: "patterns", label: "Patterns" },
  { key: "big-tickets", label: "Big tickets" },
  { key: "forecast", label: "Forecast" },
  { key: "year-review", label: "Year review" },
];

const MONTH_OPTIONS = (() => {
  const opts = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(d);
    opts.push({ value: key, label });
  }
  return opts;
})();

export default function FinanceCharts({ items }) {
  const [chartTab, setChartTab] = useState("overview");
  const [selectedMonth, setSelectedMonth] = useState(MONTH_OPTIONS[0].value);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    fetch(`${API_URL}/finance/categories`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setCategories(d.categories ?? []))
      .catch(() => {});
  }, []);

  const categoryMap = useMemo(() => {
    const m = new Map();
    for (const c of categories) m.set(c.id, c);
    return m;
  }, [categories]);

  // All finance transactions (non-archived, non-trip)
  const transactions = useMemo(
    () =>
      items.filter(
        (i) =>
          (i.type === "income" || i.type === "expense") &&
          !i.isArchived &&
          !i.details?.isTripExpense,
      ),
    [items],
  );

  return (
    <div className="charts-view">
      {/* Sub-nav */}
      <div className="charts-tabs">
        {CHART_TABS.map((tab) => (
          <button
            key={tab.key}
            className={`charts-tab ${chartTab === tab.key ? "is-active" : ""}`}
            onClick={() => setChartTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {chartTab === "overview" && (
        <ChartsOverview
          transactions={transactions}
          categoryMap={categoryMap}
          selectedMonth={selectedMonth}
          setSelectedMonth={setSelectedMonth}
        />
      )}
      {chartTab === "categories" && (
        <CategoryCharts transactions={transactions} categoryMap={categoryMap} />
      )}
      {chartTab === "cashflow" && (
        <CashFlowChart transactions={transactions} />
      )}
      {chartTab === "patterns" && (
        <PatternsCharts transactions={transactions} />
      )}
      {chartTab === "big-tickets" && (
        <BigTicketsView transactions={transactions} categoryMap={categoryMap} />
      )}
      {chartTab === "forecast" && (
        <ForecastView transactions={transactions} />
      )}
      {chartTab === "year-review" && (
  <FinanceYearReview items={items} />
)}
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// 1. OVERVIEW — Monthly summary + donut + 12-month trend
// ═══════════════════════════════════════════════════════

function ChartsOverview({ transactions, categoryMap, selectedMonth, setSelectedMonth }) {
  // Filter to selected month
  const monthTx = useMemo(() => {
    return transactions.filter((t) => (t.dueDate ?? "").slice(0, 7) === selectedMonth);
  }, [transactions, selectedMonth]);

  const income = monthTx.filter((t) => t.type === "income" && !t.isRefund).reduce((s, t) => s + Number(t.amount ?? 0), 0);
  const expense = monthTx.filter((t) => t.type === "expense" && !t.isRefund).reduce((s, t) => s + Number(t.amount ?? 0), 0);
  const net = income - expense;
  const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 100) : null;

  // Category breakdown for donut
  const byCategory = useMemo(() => {
    const map = new Map();
    for (const t of monthTx) {
      if (t.type !== "expense" || t.isRefund) continue;
      const catId = t.categoryId ?? "uncat";
      const cat = categoryMap.get(t.categoryId);
      const existing = map.get(catId) ?? { name: cat?.name ?? "Uncategorized", total: 0 };
      existing.total += Number(t.amount ?? 0);
      map.set(catId, existing);
    }
    return Array.from(map.entries())
      .map(([id, val]) => ({ id, ...val }))
      .sort((a, b) => b.total - a.total);
  }, [monthTx, categoryMap]);

  const totalExpense = byCategory.reduce((s, c) => s + c.total, 0);

  // 12-month trend
  const monthly = useMemo(() => {
    const buckets = new Map();
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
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
      const [y, m] = key.split("-");
      const label = new Intl.DateTimeFormat(undefined, { month: "short" }).format(
        new Date(Number(y), Number(m) - 1, 1),
      );
      return { key, label, ...val };
    });
  }, [transactions]);

  const trendMax = Math.max(1, ...monthly.flatMap((m) => [m.income, m.expense]));

  // Previous month comparison
  const prevMonth = (() => {
    const [y, m] = selectedMonth.split("-").map(Number);
    const d = new Date(y, m - 2, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  })();
  const prevMonthTx = transactions.filter((t) => (t.dueDate ?? "").slice(0, 7) === prevMonth);
  const prevExpense = prevMonthTx.filter((t) => t.type === "expense" && !t.isRefund).reduce((s, t) => s + Number(t.amount ?? 0), 0);
  const prevIncome = prevMonthTx.filter((t) => t.type === "income" && !t.isRefund).reduce((s, t) => s + Number(t.amount ?? 0), 0);

  return (
    <div className="charts-section">
      {/* Month picker */}
      <div className="charts-month-picker">
        <Dropdown options={MONTH_OPTIONS} value={selectedMonth} onChange={setSelectedMonth} />
      </div>

      {/* Monthly summary cards */}
      <div className="charts-summary-grid">
        <div className="charts-summary-card">
          <span>Income</span>
          <b className="positive">{formatMoney(income.toFixed(2))}</b>
          {prevIncome > 0 && (
            <small>
              {income >= prevIncome ? "↑" : "↓"}{" "}
              {Math.abs(((income - prevIncome) / prevIncome) * 100).toFixed(0)}% vs prev
            </small>
          )}
        </div>
        <div className="charts-summary-card">
          <span>Expenses</span>
          <b className="negative">{formatMoney(expense.toFixed(2))}</b>
          {prevExpense > 0 && (
            <small>
              {expense <= prevExpense ? "↓" : "↑"}{" "}
              {Math.abs(((expense - prevExpense) / prevExpense) * 100).toFixed(0)}% vs prev
            </small>
          )}
        </div>
        <div className="charts-summary-card">
          <span>Net</span>
          <b className={net >= 0 ? "positive" : "negative"}>
            {formatMoney(Math.abs(net).toFixed(2))}
          </b>
        </div>
        <div className="charts-summary-card">
          <span>Savings rate</span>
          <b>{savingsRate !== null ? `${savingsRate}%` : "—"}</b>
        </div>
      </div>

      <div className="charts-grid-2">
        {/* Donut */}
        <div className="chart-card">
          <h3>Spending by category</h3>
          {byCategory.length === 0 ? (
            <p className="detail-muted">No expenses this month.</p>
          ) : (
            <div className="donut-layout">
              <Donut data={byCategory.map((c) => [c.name, c.total])} total={totalExpense} />
              <div className="donut-legend">
                {byCategory.slice(0, 8).map((cat, i) => {
                  const pct = totalExpense > 0 ? ((cat.total / totalExpense) * 100).toFixed(0) : 0;
                  return (
                    <div key={cat.id} className="legend-row">
                      <span className="legend-dot" style={{ background: PALETTE[i % PALETTE.length] }} />
                      <span className="legend-label">{cat.name}</span>
                      <span className="legend-amount">{formatMoney(cat.total.toFixed(2))}</span>
                      <em>{pct}%</em>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 12-month trend */}
        <div className="chart-card">
          <h3>12 months at a glance</h3>
          <div className="chart-legend">
            <span><i className="dot dot-income" /> Income</span>
            <span><i className="dot dot-expense" /> Expense</span>
          </div>
          <div className="trend-chart">
            {monthly.map((m) => (
              <div key={m.key} className="trend-col" title={`${m.label}: +${m.income.toFixed(0)} / -${m.expense.toFixed(0)}`}>
                <div className="trend-bars">
                  <i className="trend-income" style={{ height: `${Math.max(2, (m.income / trendMax) * 100)}%` }} />
                  <i className="trend-expense" style={{ height: `${Math.max(2, (m.expense / trendMax) * 100)}%` }} />
                </div>
                <small>{m.label}</small>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Savings rate over time */}
      <div className="chart-card">
        <h3>Savings rate trend</h3>
        <div className="savings-rate-chart">
          {monthly.map((m) => {
            const rate = m.income > 0 ? Math.round(((m.income - m.expense) / m.income) * 100) : 0;
            const clamped = Math.max(-100, Math.min(100, rate));
            const isNeg = clamped < 0;
            return (
              <div key={m.key} className="sr-col" title={`${m.label}: ${rate}%`}>
                <div className="sr-bar-wrap">
                  <div
                    className={`sr-bar ${isNeg ? "negative" : "positive"}`}
                    style={{ height: `${Math.abs(clamped)}%` }}
                  />
                </div>
                <small>{m.label}</small>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// 2. CATEGORY DEEP-DIVE
// ═══════════════════════════════════════════════════════

function CategoryCharts({ transactions, categoryMap }) {
  const [selectedCatId, setSelectedCatId] = useState(null);

  const byCategory = useMemo(() => {
    const map = new Map();
    for (const t of transactions) {
      if (t.type !== "expense" || t.isRefund) continue;
      const catId = t.categoryId ?? "uncat";
      const cat = categoryMap.get(t.categoryId);
      const existing = map.get(catId) ?? { name: cat?.name ?? "Uncategorized", color: cat?.color ?? "slate", total: 0, count: 0 };
      existing.total += Number(t.amount ?? 0);
      existing.count += 1;
      map.set(catId, existing);
    }
    return Array.from(map.entries())
      .map(([id, val]) => ({ id, ...val }))
      .sort((a, b) => b.total - a.total);
  }, [transactions, categoryMap]);

  const selected = selectedCatId ? byCategory.find((c) => c.id === selectedCatId) : null;

  // Monthly trend for selected category
  const catMonthly = useMemo(() => {
    if (!selectedCatId) return [];
    const buckets = new Map();
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      buckets.set(key, 0);
    }
    for (const t of transactions) {
      if (t.type !== "expense" || t.isRefund) continue;
      const catId = t.categoryId ?? "uncat";
      if (catId !== selectedCatId && String(catId) !== String(selectedCatId)) continue;
      const key = (t.dueDate ?? "").slice(0, 7);
      if (buckets.has(key)) buckets.set(key, buckets.get(key) + Number(t.amount ?? 0));
    }
    return Array.from(buckets.entries()).map(([key, total]) => {
      const [y, m] = key.split("-");
      const label = new Intl.DateTimeFormat(undefined, { month: "short" }).format(new Date(Number(y), Number(m) - 1, 1));
      return { key, label, total };
    });
  }, [selectedCatId, transactions]);

  const catMax = Math.max(1, ...catMonthly.map((m) => m.total));

  return (
    <div className="charts-section">
      <div className="charts-grid-2">
        {/* Category list */}
        <div className="chart-card">
          <h3>All categories</h3>
          <div className="cat-deep-list">
            {byCategory.map((cat) => (
              <button
                key={cat.id}
                className={`cat-deep-row ${selectedCatId === cat.id ? "is-selected" : ""}`}
                onClick={() => setSelectedCatId(cat.id === selectedCatId ? null : cat.id)}
              >
                <span className={`area-dot tone-${cat.color}-bg`} />
                <span className="cat-deep-name">{cat.name}</span>
                <b>{formatMoney(cat.total.toFixed(2))}</b>
                <small>{cat.count} tx</small>
              </button>
            ))}
          </div>
        </div>

        {/* Selected category trend */}
        <div className="chart-card">
          <h3>{selected ? `${selected.name} — 12 months` : "Select a category"}</h3>
          {catMonthly.length > 0 ? (
            <div className="trend-chart">
              {catMonthly.map((m) => (
                <div key={m.key} className="trend-col" title={`${m.label}: ${formatMoney(m.total.toFixed(0))}`}>
                  <div className="trend-bars">
                    <i className={`tone-${selected?.color ?? "slate"}-bg`} style={{ height: `${Math.max(2, (m.total / catMax) * 100)}%` }} />
                  </div>
                  <small>{m.label}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="detail-muted">Click a category on the left to see its trend.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// 3. CASH FLOW
// ═══════════════════════════════════════════════════════

function CashFlowChart({ transactions }) {
  // Running balance over last 90 days
  const data = useMemo(() => {
    const today = todayISO();
    const sorted = [...transactions]
      .filter((t) => t.dueDate)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    let balance = 0;
    const points = [];
    for (const t of sorted) {
      const amt = Number(t.amount ?? 0);
      if (t.type === "income" && !t.isRefund) balance += amt;
      else if (t.type === "expense" && !t.isRefund) balance -= amt;
      else if (t.type === "income" && t.isRefund) balance -= amt;
      else if (t.type === "expense" && t.isRefund) balance += amt;
      points.push({ date: t.dueDate, balance });
    }
    return points.slice(-90);
  }, [transactions]);

  if (data.length < 2) {
    return (
      <div className="charts-section">
        <div className="chart-card">
          <h3>Cash flow</h3>
          <p className="detail-muted">Need at least 2 dated transactions to show cash flow.</p>
        </div>
      </div>
    );
  }

  const minBal = Math.min(...data.map((d) => d.balance));
  const maxBal = Math.max(...data.map((d) => d.balance));
  const range = maxBal - minBal || 1;
  const w = 600;
  const h = 200;
  const pad = 10;

  const pathD = data
    .map((p, i) => {
      const x = pad + (i / (data.length - 1)) * (w - pad * 2);
      const y = pad + (1 - (p.balance - minBal) / range) * (h - pad * 2);
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  const lastBal = data[data.length - 1]?.balance ?? 0;

  return (
    <div className="charts-section">
      <div className="chart-card">
        <h3>
          Cash flow{" "}
          <em style={{ fontStyle: "normal", color: "var(--muted)", fontSize: 13, fontWeight: 400 }}>
            running balance: {formatMoney(lastBal.toFixed(2))}
          </em>
        </h3>
        <svg width="100%" viewBox={`0 0 ${w} ${h}`} className="cashflow-svg">
          {/* Zero line */}
          {minBal < 0 && (
            <line
              x1={pad}
              x2={w - pad}
              y1={pad + (1 - (0 - minBal) / range) * (h - pad * 2)}
              y2={pad + (1 - (0 - minBal) / range) * (h - pad * 2)}
              stroke="var(--soft-line)"
              strokeDasharray="4"
            />
          )}
          <path d={pathD} fill="none" stroke="var(--acid)" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <div className="cashflow-range">
          <small>
            {data[0]?.date} → {data[data.length - 1]?.date}
          </small>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// 4. PATTERNS — Day-of-week + comparison
// ═══════════════════════════════════════════════════════

function PatternsCharts({ transactions }) {
  // Day-of-week spending
  const dayOfWeek = useMemo(() => {
    const days = [0, 0, 0, 0, 0, 0, 0]; // Sun..Sat
    const counts = [0, 0, 0, 0, 0, 0, 0];
    for (const t of transactions) {
      if (t.type !== "expense" || t.isRefund || !t.dueDate) continue;
      const d = new Date(`${t.dueDate}T00:00:00`).getDay();
      days[d] += Number(t.amount ?? 0);
      counts[d] += 1;
    }
    const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return labels.map((label, i) => ({
      label,
      total: days[i],
      count: counts[i],
      avg: counts[i] > 0 ? days[i] / counts[i] : 0,
    }));
  }, [transactions]);

  const maxDay = Math.max(1, ...dayOfWeek.map((d) => d.total));

  // Subscription growth (count of active subs over time — approximated from items)
  // Not strictly a "pattern" but fits here visually

  return (
    <div className="charts-section">
      <div className="chart-card">
        <h3>Spending by day of week</h3>
        <p className="detail-muted" style={{ margin: "0 0 12px" }}>
          Which days drain your wallet most?
        </p>
        <div className="dow-chart">
          {dayOfWeek.map((d) => {
            const pct = (d.total / maxDay) * 100;
            return (
              <div key={d.label} className="dow-col" title={`${d.label}: ${formatMoney(d.total.toFixed(0))} across ${d.count} transactions`}>
                <div className="dow-bar-wrap">
                  <div className="dow-bar" style={{ height: `${Math.max(3, pct)}%` }} />
                </div>
                <small>{d.label}</small>
                <em>{formatMoney(d.total.toFixed(0))}</em>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// 5. BIG TICKETS
// ═══════════════════════════════════════════════════════

function BigTicketsView({ transactions, categoryMap }) {
  const [threshold, setThreshold] = useState("1000");

  const bigTx = useMemo(() => {
    const t = Number(threshold || 0);
    return transactions
      .filter((tx) => tx.type === "expense" && !tx.isRefund && Number(tx.amount ?? 0) >= t)
      .sort((a, b) => Number(b.amount ?? 0) - Number(a.amount ?? 0));
  }, [transactions, threshold]);

  return (
    <div className="charts-section">
      <div className="chart-card">
        <div className="big-ticket-head">
          <h3>Big-ticket expenses</h3>
          <label className="big-ticket-threshold">
            Above ₹
            <input
              type="number"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              min="0"
              step="500"
            />
          </label>
        </div>

        {bigTx.length === 0 ? (
          <p className="detail-muted">No transactions above ₹{threshold}.</p>
        ) : (
          <div className="big-ticket-list">
            {bigTx.slice(0, 20).map((t) => {
              const cat = categoryMap.get(t.categoryId);
              return (
                <Link key={t.id} to={`/item/${t.id}`} className="big-ticket-row">
                  <div>
                    <strong>{t.title}</strong>
                    <small>
                      {cat?.name ?? "Uncategorized"}
                      {t.dueDate && ` · ${displayDate(t.dueDate)}`}
                    </small>
                  </div>
                  <b>{formatMoney(t.amount, t.currency)}</b>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// 6. FORECAST
// ═══════════════════════════════════════════════════════

function ForecastView({ transactions }) {
  const now = new Date();
  const dayOfMonth = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const monthTx = transactions.filter((t) => (t.dueDate ?? "").slice(0, 7) === monthKey);
  const spentSoFar = monthTx
    .filter((t) => t.type === "expense" && !t.isRefund)
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);
  const earnedSoFar = monthTx
    .filter((t) => t.type === "income" && !t.isRefund)
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);

  const dailyRate = dayOfMonth > 0 ? spentSoFar / dayOfMonth : 0;
  const projectedSpend = dailyRate * daysInMonth;
  const projectedNet = earnedSoFar - projectedSpend;
  const daysLeft = daysInMonth - dayOfMonth;
  const pctThrough = Math.round((dayOfMonth / daysInMonth) * 100);

  return (
    <div className="charts-section">
      <div className="chart-card forecast-card">
        <h3>This month's forecast</h3>
        <p className="detail-muted" style={{ margin: "0 0 16px" }}>
          Based on your spending pace so far ({dayOfMonth} of {daysInMonth} days, {pctThrough}% through the month).
        </p>

        <div className="forecast-grid">
          <div className="forecast-item">
            <span>Spent so far</span>
            <b>{formatMoney(spentSoFar.toFixed(2))}</b>
          </div>
          <div className="forecast-item">
            <span>Daily avg</span>
            <b>{formatMoney(dailyRate.toFixed(0))}/day</b>
          </div>
          <div className="forecast-item highlight">
            <span>Projected total spend</span>
            <b>{formatMoney(projectedSpend.toFixed(0))}</b>
          </div>
          <div className="forecast-item">
            <span>Days left</span>
            <b>{daysLeft}</b>
          </div>
          <div className="forecast-item">
            <span>Earned so far</span>
            <b className="positive">{formatMoney(earnedSoFar.toFixed(2))}</b>
          </div>
          <div className={`forecast-item ${projectedNet >= 0 ? "" : "warn"}`}>
            <span>Projected net</span>
            <b className={projectedNet >= 0 ? "positive" : "negative"}>
              {formatMoney(Math.abs(projectedNet).toFixed(0))}
            </b>
          </div>
        </div>

        <div className="forecast-progress">
          <ProgressBar value={pctThrough} tone="acid" showLabel />
          <small>Month progress</small>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// DONUT (reused from old FinanceCharts)
// ═══════════════════════════════════════════════════════

function Donut({ data, total }) {
  const size = 180;
  const strokeWidth = 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const segments = data.map(([, amount], i) => {
    const fraction = amount / total;
    const dash = fraction * circumference;
    const gap = circumference - dash;
    const rotation = (cumulative / total) * 360;
    cumulative += amount;
    return { color: PALETTE[i % PALETTE.length], dash, gap, rotation };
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
            transform={`rotate(${s.rotation - 90} ${size / 2} ${size / 2})`}
          />
        ))}
      </svg>
      <div className="donut-center">
        <span>total</span>
        <b>{formatMoney(total.toFixed(0))}</b>
      </div>
    </div>
  );
}