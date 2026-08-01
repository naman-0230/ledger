import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CreditCard,
  DollarSign,
  PiggyBank,
  Repeat,
  TrendingDown,
  TrendingUp,
  Wallet,
  Target,
} from "lucide-react";
import {
  dateDistance,
  displayDate,
  formatMoney,
} from "../../lib/utils";
import {
  filterByPeriod,
  filterByPreviousPeriod,
  periodRange,
} from "../../lib/finance-periods";
import ProgressBar from "../shared/ProgressBar";

const API_URL = import.meta.env.VITE_API_URL;

const PERIOD_OPTIONS = [
  { key: "week", label: "Week" },
  { key: "month", label: "Month" },
  { key: "quarter", label: "Quarter" },
  { key: "year", label: "Year" },
  { key: "all", label: "All time" },
];

export default function FinanceOverview({
  items,
  onAdd,
  onView,
  onTransfer,
  defaultCurrency = "INR",
}) {
  const [period, setPeriod] = useState("month");
  const [accounts, setAccounts] = useState([]);
  const [categoryMap, setCategoryMap] = useState(new Map());
  const [budgets, setBudgets] = useState([]);
  const [finGoals, setFinGoals] = useState([]);

  useEffect(() => {
    fetch(`${API_URL}/finance/accounts?withBalance=true`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setAccounts(d.accounts ?? []))
      .catch(() => { });

    fetch(`${API_URL}/finance/categories`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const map = new Map();
        for (const c of d.categories ?? []) map.set(c.id, c);
        setCategoryMap(map);
      })
      .catch(() => { });

    fetch(`${API_URL}/finance/goals`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setFinGoals(d.goals ?? []))
      .catch(() => { });

    fetch(`${API_URL}/finance/budgets?period=monthly`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setBudgets(d.budgets ?? []))
      .catch(() => { });
  }, [items]);

  // ─── Period-based data ──────────────────────────

  const range = useMemo(() => periodRange(period), [period]);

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

  const periodTx = useMemo(
    () => filterByPeriod(transactions, period),
    [transactions, period],
  );
  const prevPeriodTx = useMemo(
    () => filterByPreviousPeriod(transactions, period),
    [transactions, period],
  );

  function totals(list) {
    let income = 0;
    let expense = 0;
    for (const t of list) {
      const amount = Number(t.amount ?? 0);
      if (t.type === "income") {
        if (t.isRefund) expense -= amount;
        else income += amount;
      } else {
        if (t.isRefund) income -= amount;
        else expense += amount;
      }
    }
    return {
      income,
      expense,
      net: income - expense,
      savingsRate:
        income > 0 ? Math.round(((income - expense) / income) * 100) : null,
    };
  }

  const current = totals(periodTx);
  const previous = totals(prevPeriodTx);

  const incomeDelta = current.income - previous.income;
  const expenseDelta = current.expense - previous.expense;
  const netDelta = current.net - previous.net;

  // ─── Top categories this period ──────────────────────────

  const topCategories = useMemo(() => {
    const byCategory = new Map();
    for (const t of periodTx) {
      if (t.type !== "expense" || t.isRefund) continue;
      const catId = t.categoryId ?? "uncat";
      const catName = categoryMap.get(t.categoryId)?.name ?? "Uncategorized";
      const catColor = categoryMap.get(t.categoryId)?.color ?? "slate";
      const existing = byCategory.get(catId) ?? {
        id: catId,
        name: catName,
        color: catColor,
        total: 0,
        count: 0,
      };
      existing.total += Number(t.amount ?? 0);
      existing.count += 1;
      byCategory.set(catId, existing);
    }
    return Array.from(byCategory.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [periodTx, categoryMap]);

  // ─── Biggest transaction ──────────────────────────

  const biggestTx = useMemo(() => {
    const expenses = periodTx.filter(
      (t) => t.type === "expense" && !t.isRefund,
    );
    if (expenses.length === 0) return null;
    return expenses.reduce(
      (max, t) =>
        Number(t.amount ?? 0) > Number(max.amount ?? 0) ? t : max,
      expenses[0],
    );
  }, [periodTx]);

  // ─── Upcoming (next 7 days) ──────────────────────────

  const upcoming = useMemo(() => {
    const list = items.filter((i) => {
      if (i.isArchived) return false;
      if (i.section !== "finance") return false;

      if (i.type === "subscription" && i.dueDate) {
        const d = dateDistance(i.dueDate);
        return d !== null && d >= 0 && d <= 7;
      }
      if ((i.type === "income" || i.type === "expense") && i.dueDate) {
        const d = dateDistance(i.dueDate);
        return d !== null && d >= 0 && d <= 7;
      }
      if (i.type === "iou" && i.status !== "settled" && i.dueDate) {
        const d = dateDistance(i.dueDate);
        return d !== null && d >= 0 && d <= 7;
      }
      return false;
    });
    return list.sort((a, b) =>
      (a.dueDate ?? "").localeCompare(b.dueDate ?? ""),
    );
  }, [items]);

  // ─── Net worth ──────────────────────────

  const netWorthByCurrency = useMemo(() => {
    const map = {};
    for (const a of accounts) {
      if (a.isArchived) continue;
      const cur = a.currency;
      const bal = Number(a.currentBalance ?? a.openingBalance ?? 0);
      map[cur] = (map[cur] ?? 0) + bal;
    }
    return map;
  }, [accounts]);

  return (
    <div className="finance-overview">
      {/* ─── Period toggle ─── */}
      <div className="fo-period-bar">
        <div className="fo-period-tabs">
          {PERIOD_OPTIONS.map((p) => (
            <button
              key={p.key}
              className={`fo-period-tab ${period === p.key ? "is-active" : ""}`}
              onClick={() => setPeriod(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <span className="fo-period-label">{range.label}</span>
      </div>

      {/* ─── Big stats ─── */}
      <div className="fo-stat-grid">
        <StatCard
          label="Income"
          value={current.income}
          currency={defaultCurrency}
          delta={incomeDelta}
          previousLabel={range.previousLabel}
          tone="emerald"
          icon={<ArrowDownLeft size={14} />}
          positiveIsGood
        />
        <StatCard
          label="Spent"
          value={current.expense}
          currency={defaultCurrency}
          delta={expenseDelta}
          previousLabel={range.previousLabel}
          tone="rose"
          icon={<ArrowUpRight size={14} />}
          positiveIsGood={false}
        />
        <StatCard
          label="Net"
          value={current.net}
          currency={defaultCurrency}
          delta={netDelta}
          previousLabel={range.previousLabel}
          tone={current.net >= 0 ? "ink" : "red"}
          icon={<Wallet size={14} />}
          positiveIsGood
        />
        <SavingsRateCard
          rate={current.savingsRate}
          previousRate={previous.savingsRate}
        />
      </div>

      {/* ─── Quick actions ─── */}
      <div className="fo-quick-actions">
        <button
          className="fo-qa fo-qa-income"
          onClick={() => onAdd("income")}
        >
          <ArrowDownLeft size={13} /> Income
        </button>
        <button
          className="fo-qa fo-qa-expense"
          onClick={() => onAdd("expense")}
        >
          <ArrowUpRight size={13} /> Expense
        </button>
        <button className="fo-qa" onClick={() => onAdd("iou")}>
          <Repeat size={13} /> IOU
        </button>
        <button className="fo-qa" onClick={onTransfer}>
          <ArrowRight size={13} /> Transfer
        </button>
      </div>

      {/* ─── Two-column: categories + upcoming ─── */}
      <div className="fo-grid">
        {/* Top categories */}
        <section className="fo-panel">
          <div className="fo-panel-head">
            <div>
              <span className="eyebrow">Where it's going</span>
              <h3>Top categories</h3>
            </div>
            <button className="text-link" onClick={() => onView("charts")}>
              All charts <ArrowRight size={13} />
            </button>
          </div>
          {topCategories.length === 0 ? (
            <p className="detail-muted">No expenses in this period yet.</p>
          ) : (
            <div className="fo-category-list">
              {topCategories.map((cat) => {
                const pct =
                  current.expense > 0
                    ? Math.round((cat.total / current.expense) * 100)
                    : 0;

                // Check if this category has a budget
                const budget = budgets.find(
                  (b) => b.categoryId === cat.id || b.categoryId === Number(cat.id),
                );
                const budgetAmt = budget ? Number(budget.amount) : null;
                const budgetPct = budgetAmt
                  ? Math.round((cat.total / budgetAmt) * 100)
                  : null;
                const isOver = budgetPct !== null && budgetPct >= 100;
                const isNear = budgetPct !== null && budgetPct >= 80 && budgetPct < 100;

                return (
                  <div
                    key={cat.id}
                    className={`fo-category-row ${isOver ? "is-over-budget" : ""} ${isNear ? "is-near-budget" : ""}`}
                  >
                    <span className={`area-dot tone-${cat.color}-bg`} />
                    <span className="fo-category-name">{cat.name}</span>
                    <div className="fo-category-bar">
                      <i
                        className={`${isOver ? "bar-over" : isNear ? "bar-near" : `tone-${cat.color}-bg`}`}
                        style={{
                          width: budgetPct !== null
                            ? `${Math.min(budgetPct, 100)}%`
                            : `${Math.min(pct, 100)}%`,
                        }}
                      />
                    </div>
                    <div className="fo-category-amounts">
                      <b className="fo-category-total">
                        {formatMoney(cat.total.toFixed(2), defaultCurrency)}
                      </b>
                      {budgetAmt && (
                        <small className={`fo-category-budget ${isOver ? "over" : isNear ? "near" : "ok"}`}>
                          {isOver
                            ? `⚠ ${budgetPct}% of ₹${budgetAmt.toLocaleString()} budget`
                            : `${budgetPct}% of ₹${budgetAmt.toLocaleString()} budget`}
                        </small>
                      )}
                      {!budgetAmt && (
                        <small className="fo-category-pct-only">{pct}% of total</small>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming */}
        <section className="fo-panel">
          <div className="fo-panel-head">
            <div>
              <span className="eyebrow">Next 7 days</span>
              <h3>Upcoming</h3>
            </div>
            <Calendar size={15} />
          </div>
          {upcoming.length === 0 ? (
            <p className="detail-muted">Nothing scheduled.</p>
          ) : (
            <div className="fo-upcoming-list">
              {upcoming.map((item) => {
                const days = dateDistance(item.dueDate);
                const isSub = item.type === "subscription";
                const isIOU = item.type === "iou";
                const isIncome = item.type === "income";
                return (
                  <Link
                    key={item.id}
                    to={`/item/${item.id}`}
                    className="fo-upcoming-row"
                  >
                    <span
                      className={`fo-upcoming-glyph ${isSub
                        ? "sub"
                        : isIOU
                          ? "iou"
                          : isIncome
                            ? "income"
                            : "expense"
                        }`}
                    >
                      {isSub && <Repeat size={12} />}
                      {isIOU && <CreditCard size={12} />}
                      {isIncome && <ArrowDownLeft size={12} />}
                      {!isSub && !isIOU && !isIncome && (
                        <ArrowUpRight size={12} />
                      )}
                    </span>
                    <div>
                      <strong>{item.title}</strong>
                      <small>
                        {days === 0
                          ? "Today"
                          : days === 1
                            ? "Tomorrow"
                            : `In ${days} days`}
                        {item.amount &&
                          ` · ${formatMoney(item.amount, item.currency)}`}
                      </small>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* ─── Budget progress + Biggest + Net worth ─── */}
      <div className="fo-grid">
        {/* Budget progress */}
        {budgets.length > 0 && (
          <section className="fo-panel">
            <div className="fo-panel-head">
              <div>
                <span className="eyebrow">Spending limits</span>
                <h3>Budget progress</h3>
              </div>
              <button className="text-link" onClick={() => onView("budgets")}>
                All budgets <ArrowRight size={13} />
              </button>
            </div>
            <div className="fo-budget-list">
              {budgets.slice(0, 4).map((b) => (
                <div
                  key={b.id}
                  className={`fo-budget-row ${b.percentUsed >= 100
                    ? "over"
                    : b.percentUsed >= 80
                      ? "near"
                      : ""
                    }`}
                >
                  <span
                    className={`area-dot tone-${b.categoryColor ?? "slate"}-bg`}
                  />
                  <span className="fo-budget-name">{b.categoryName}</span>
                  <div className="fo-budget-bar">
                    <ProgressBar
                      value={Math.min(100, b.percentUsed)}
                      tone={b.percentUsed >= 80 ? "warm" : "acid"}
                      size="thin"
                    />
                  </div>
                  <em className="fo-budget-pct">{b.percentUsed}%</em>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Biggest transaction */}
        {biggestTx && (
          <section className={`fo-panel fo-biggest ${budgets.length === 0 ? "" : ""}`}>
            <div className="fo-panel-head">
              <span className="eyebrow">Biggest expense</span>
              <span className="fo-biggest-period">{range.label}</span>
            </div>
            <Link
              to={`/item/${biggestTx.id}`}
              className="fo-biggest-body"
            >
              <div className="fo-biggest-icon">
                <ArrowUpRight size={17} />
              </div>
              <div>
                <strong>{biggestTx.title}</strong>
                <small>
                  {categoryMap.get(biggestTx.categoryId)?.name ??
                    "Uncategorized"}
                  {biggestTx.dueDate &&
                    ` · ${displayDate(biggestTx.dueDate)}`}
                </small>
              </div>
              <b>{formatMoney(biggestTx.amount, biggestTx.currency)}</b>
            </Link>
          </section>
        )}
      </div>

      {/* ─── Net worth ─── */}
      {Object.keys(netWorthByCurrency).length > 0 && (
        <div className="fo-grid">
          <section className="fo-panel fo-networth">
            <div className="fo-panel-head">
              <div>
                <span className="eyebrow">Right now</span>
                <h3>Net worth</h3>
              </div>
              <Link to="/finance/accounts" className="text-link">
                Accounts <ArrowRight size={13} />
              </Link>
            </div>
            <div className="fo-networth-values">
              {Object.entries(netWorthByCurrency).map(([cur, bal]) => (
                <div
                  key={cur}
                  className={`fo-networth-value ${bal < 0 ? "negative" : ""}`}
                >
                  <PiggyBank size={16} />
                  <b>{formatMoney(bal.toFixed(2), cur)}</b>
                  <small>
                    across{" "}
                    {
                      accounts.filter(
                        (a) => a.currency === cur && !a.isArchived,
                      ).length
                    }{" "}
                    account
                    {accounts.filter(
                      (a) => a.currency === cur && !a.isArchived,
                    ).length === 1
                      ? ""
                      : "s"}
                  </small>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}


      {/* ─── Financial goals ─── */}
      {finGoals.filter((g) => g.status === "active").length > 0 && (
        <section className="fo-panel" style={{ gridColumn: "1 / -1" }}>
          <div className="fo-panel-head">
            <div>
              <span className="eyebrow">Money targets</span>
              <h3>Financial goals</h3>
            </div>
            <button className="text-link" onClick={() => onView("goals")}>
              All goals <ArrowRight size={13} />
            </button>
          </div>
          <div className="fo-goals-list">
            {finGoals
              .filter((g) => g.status === "active")
              .slice(0, 3)
              .map((g) => {
                const pct = g.percentComplete ?? 0;
                return (
                  <div key={g.id} className="fo-goal-row">
                    <Target size={13} className={pct >= 100 ? "positive" : ""} />
                    <span className="fo-goal-title">{g.title}</span>
                    <div className="fo-goal-bar">
                      <ProgressBar value={Math.min(100, pct)} tone={pct >= 100 ? "success" : "acid"} size="thin" />
                    </div>
                    <em className="fo-goal-pct">{pct}%</em>
                    <span className="fo-goal-amount">
                      {formatMoney(Number(g.currentAmount).toFixed(2), g.currency)} / {formatMoney(Number(g.targetAmount).toFixed(2), g.currency)}
                    </span>
                  </div>
                );
              })}
          </div>
        </section>
      )}
    </div>
  );
}

// ─── Sub-components ──────────────────────────

function StatCard({
  label,
  value,
  currency,
  delta,
  previousLabel,
  tone,
  icon,
  positiveIsGood,
}) {
  const hasDelta =
    previousLabel !== null && delta !== 0 && Number.isFinite(delta);
  const isPositive = delta > 0;
  const isGood =
    (isPositive && positiveIsGood) || (!isPositive && !positiveIsGood);

  return (
    <div className={`fo-stat tone-${tone}-soft`}>
      <div className="fo-stat-head">
        <span className={`fo-stat-icon tone-${tone}-fg`}>{icon}</span>
        <span className="fo-stat-label">{label}</span>
      </div>
      <b className="fo-stat-value">
        {formatMoney(value.toFixed(2), currency)}
      </b>
      {hasDelta && (
        <div className={`fo-stat-delta ${isGood ? "up" : "down"}`}>
          {isPositive ? (
            <TrendingUp size={10} />
          ) : (
            <TrendingDown size={10} />
          )}
          <span>
            {formatMoney(Math.abs(delta).toFixed(2), currency)} vs{" "}
            {previousLabel}
          </span>
        </div>
      )}
      {!hasDelta && previousLabel && (
        <div className="fo-stat-delta flat">
          <span>— same as {previousLabel}</span>
        </div>
      )}
    </div>
  );
}

function SavingsRateCard({ rate, previousRate }) {
  const validRate = rate !== null;
  const delta =
    validRate && previousRate !== null ? rate - previousRate : null;
  const tone = !validRate
    ? "slate"
    : rate < 0
      ? "red"
      : rate < 10
        ? "amber"
        : rate < 25
          ? "sky"
          : "emerald";

  return (
    <div className={`fo-stat tone-${tone}-soft`}>
      <div className="fo-stat-head">
        <span className={`fo-stat-icon tone-${tone}-fg`}>
          <PiggyBank size={14} />
        </span>
        <span className="fo-stat-label">Savings rate</span>
      </div>
      <b className="fo-stat-value">{validRate ? `${rate}%` : "—"}</b>
      {delta !== null && Math.abs(delta) > 0 && (
        <div className={`fo-stat-delta ${delta > 0 ? "up" : "down"}`}>
          {delta > 0 ? (
            <TrendingUp size={10} />
          ) : (
            <TrendingDown size={10} />
          )}
          <span>
            {delta > 0 ? "+" : ""}
            {delta}% pts
          </span>
        </div>
      )}
      {!validRate && (
        <div className="fo-stat-delta flat">
          <span>Need income to compute</span>
        </div>
      )}
    </div>
  );
}