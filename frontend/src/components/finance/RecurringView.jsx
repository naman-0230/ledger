import { AlertTriangle, ArrowUpRight, Calendar, Pencil, ReceiptText, Repeat, TrendingUp } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { dateDistance, displayDate, formatMoney } from "../../lib/utils";
import AddButton from "../shared/AddButton";
import Dropdown from "../shared/Dropdown";
import EmptyState from "../shared/EmptyState";

const API_URL = import.meta.env.VITE_API_URL;

const FILTER_OPTIONS = [
  { value: "all", label: "All recurring" },
  { value: "subscription", label: "Subscriptions" },
  { value: "bill", label: "Bills" },
  { value: "recurring-income", label: "Recurring income" },
];

export default function RecurringView({ items, onAdd }) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState("all");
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

  const subs = items.filter((i) => i.type === "subscription" && !i.isArchived);

  const filtered = useMemo(() => {
    if (filter === "all") return subs;
    return subs.filter((s) => (s.details?.subType ?? "subscription") === filter);
  }, [subs, filter]);

  // ─── Totals ──────────────────────────

  const monthlyTotal = useMemo(() => {
    let total = 0;
    for (const s of subs) {
      if ((s.details?.subType ?? "subscription") === "recurring-income") continue;
      const amt = Number(s.amount ?? 0);
      const cycle = s.details?.billingCycle ?? "monthly";
      if (cycle === "monthly") total += amt;
      else if (cycle === "weekly") total += amt * 4.33;
      else if (cycle === "quarterly") total += amt / 3;
      else if (cycle === "yearly") total += amt / 12;
    }
    return total;
  }, [subs]);

  const yearlyTotal = monthlyTotal * 12;

  const monthlyIncome = useMemo(() => {
    let total = 0;
    for (const s of subs) {
      if ((s.details?.subType ?? "subscription") !== "recurring-income") continue;
      const amt = Number(s.amount ?? 0);
      const cycle = s.details?.billingCycle ?? "monthly";
      if (cycle === "monthly") total += amt;
      else if (cycle === "weekly") total += amt * 4.33;
      else if (cycle === "quarterly") total += amt / 3;
      else if (cycle === "yearly") total += amt / 12;
    }
    return total;
  }, [subs]);

  // ─── Zombie detection ──────────────────────────

  const zombies = useMemo(() => {
    return subs.filter((s) => {
      if ((s.details?.subType ?? "subscription") === "recurring-income") return false;
      const lastUsed = s.details?.lastUsed;
      if (!lastUsed) return false;
      const d = dateDistance(lastUsed);
      return d !== null && d < -90; // not used in 90+ days
    });
  }, [subs]);

  return (
    <div className="recurring-view">
      {/* ─── Summary bar ─── */}
      <div className="recurring-summary">
        <div className="recurring-summary-item">
          <span>Monthly out</span>
          <b className="negative">{formatMoney(monthlyTotal.toFixed(2))}</b>
        </div>
        <div className="recurring-summary-item">
          <span>Yearly out</span>
          <b className="negative">{formatMoney(yearlyTotal.toFixed(2))}</b>
        </div>
        {monthlyIncome > 0 && (
          <div className="recurring-summary-item">
            <span>Monthly in</span>
            <b className="positive">{formatMoney(monthlyIncome.toFixed(2))}</b>
          </div>
        )}
        <div className="recurring-summary-item">
          <span>Active</span>
          <b>{subs.length}</b>
        </div>
      </div>

      {/* ─── Filter + Add ─── */}
      <div className="recurring-toolbar">
        <div style={{ minWidth: 200 }}>
          <Dropdown
            options={FILTER_OPTIONS}
            value={filter}
            onChange={setFilter}
            fullWidth
          />
        </div>
        <AddButton
          section="finance"
          onClick={() => onAdd("subscription")}
          label="Add recurring"
          size="sm"
        />
      </div>

      {/* ─── Zombie warning ─── */}
      {zombies.length > 0 && (
        <div className="recurring-zombie-banner">
          <AlertTriangle size={14} />
          <span>
            <strong>{zombies.length} potential zombie{zombies.length > 1 ? "s" : ""}</strong>{" "}
            — services you haven't used in 90+ days. Consider cancelling.
          </span>
        </div>
      )}

      {/* ─── List ─── */}
      {filtered.length === 0 ? (
        <EmptyState
          title={filter === "all" ? "No recurring items." : `No ${filter} items.`}
          copy="Add subscriptions, bills, or recurring income to see them here."
          section="finance"
          onAdd={() => onAdd("subscription")}
        />
      ) : (
        <div className="recurring-list">
          {filtered.map((item) => {
            const d = item.details ?? {};
            const days = dateDistance(item.dueDate);
            const soon = days !== null && days >= 0 && days <= 7;
            const overdue = days !== null && days < 0;
            const isIncome = (d.subType ?? "subscription") === "recurring-income";
            const isBill = d.subType === "bill";
            const isZombie = zombies.some((z) => z.id === item.id);
            const cat = categoryMap.get(item.categoryId);
            const shared = Number(d.sharedWith ?? 0);

            // Trial check
            const trialDays = d.trialEndDate ? dateDistance(d.trialEndDate) : null;
            const inTrial = trialDays !== null && trialDays >= 0;

            return (
              <div
                key={item.id}
                className={`recurring-row ${isZombie ? "is-zombie" : ""} ${overdue ? "is-overdue" : ""}`}
                onClick={() => navigate(`/item/${item.id}`)}
              >
                <span className={`recurring-icon ${isIncome ? "income" : isBill ? "bill" : "sub"}`}>
                  {isIncome ? <TrendingUp size={14} /> : <ReceiptText size={14} />}
                </span>

                <div className="recurring-body">
                  <div className="recurring-title-row">
                    <strong>{item.title}</strong>
                    {isZombie && (
                      <span className="recurring-badge zombie">
                        <AlertTriangle size={9} /> zombie
                      </span>
                    )}
                    {inTrial && (
                      <span className="recurring-badge trial">
                        trial · {trialDays}d left
                      </span>
                    )}
                    {shared > 0 && (
                      <span className="recurring-badge shared">
                        split ÷{shared + 1}
                      </span>
                    )}
                  </div>
                  <div className="recurring-meta">
                    {cat && (
                      <span className={`tx-cat tone-${cat.color}-soft`}>
                        <span className={`area-dot tone-${cat.color}-bg`} />
                        {cat.name}
                      </span>
                    )}
                    <em>{d.billingCycle ?? "monthly"}</em>
                    {item.dueDate && (
                      <em>
                        {days === 0
                          ? "renews today"
                          : days === 1
                            ? "renews tomorrow"
                            : overdue
                              ? `${Math.abs(days)}d overdue`
                              : `renews ${displayDate(item.dueDate)}`}
                      </em>
                    )}
                    {soon && !overdue && <em>⚠️</em>}
                  </div>
                </div>

                <div className="recurring-amount">
                  <b className={isIncome ? "positive" : ""}>
                    {isIncome ? "+" : ""}
                    {formatMoney(item.amount, item.currency)}
                  </b>
                  {shared > 0 && d.yourShare && (
                    <small>your share: {formatMoney(d.yourShare, item.currency)}</small>
                  )}
                </div>

                {!isIncome && d.cancelUrl && (
                  <a
                    href={d.cancelUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="recurring-cancel"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Cancel <ArrowUpRight size={10} />
                  </a>
                )}

                <button
                  className="tx-action-btn"
                  title="Edit"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/?edit=${item.id}`);
                  }}
                >
                  <Pencil size={12} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}