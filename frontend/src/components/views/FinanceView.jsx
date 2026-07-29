import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  LineChart,
  ReceiptText,
  TrendingUp,
  Upload,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { dateDistance, displayDate, formatMoney } from "../../lib/utils";
import AnimatedNumber from "../shared/AnimatedNumber";
import AddButton from "../shared/AddButton";
import CsvImportModal from "../shared/CsvImportModal";
import EmptyState from "../shared/EmptyState";
import FinanceCharts from "../finance/FinanceCharts";
import SectionIntro from "../shared/SectionIntro";

export default function FinanceView({ items, onAdd, onEdit, onPatch }) {
  const [tab, setTab] = useState(() => {
    if (typeof window === "undefined") return "ledger";
    const hash = window.location.hash.replace("#", "");
    if (
      hash === "subscriptions" ||
      hash === "owed" ||
      hash === "investing" ||
      hash === "charts"
    ) {
      return hash;
    }
    return "ledger";
  });

  // Watch for hash changes (when user clicks a notification while already in Finance)
  useEffect(() => {
    function onHashChange() {
      const hash = window.location.hash.replace("#", "");
      if (
        hash === "subscriptions" ||
        hash === "owed" ||
        hash === "investing" ||
        hash === "charts"
      ) {
        setTab(hash);
      }
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const [csvOpen, setCsvOpen] = useState(false);

  const transactions = items.filter(
    (i) =>
      (i.type === "income" || i.type === "expense") &&
      !i.details?.isTripExpense,
  );
  const owed = items.filter((i) => i.type === "iou");
  const subscriptions = items.filter((i) => i.type === "subscription");
  const investments = items.filter((i) => i.type === "investment");

  const income = transactions
    .filter((i) => i.type === "income")
    .reduce((sum, i) => sum + Number(i.amount ?? 0), 0);
  const spending = transactions
    .filter((i) => i.type === "expense")
    .reduce((sum, i) => sum + Number(i.amount ?? 0), 0);
  const balance = income - spending;

  const biggest = [...transactions.filter((i) => i.type === "expense")].sort(
    (a, b) => Number(b.amount ?? 0) - Number(a.amount ?? 0),
  )[0];

  const totalInvested = investments
    .filter((i) => i.details?.assetType !== "concept")
    .reduce((sum, i) => sum + Number(i.amount ?? 0), 0);

  async function refreshPage() {
    window.location.reload();
  }

  const tabList = ["ledger", "owed", "subscriptions", "investing", "charts"];

  return (
    <>
      <SectionIntro
        eyebrow="Money, clearly"
        title="A ledger that feels lighter."
        section="finance"
        onAdd={() =>
          onAdd(
            tab === "ledger"
              ? "expense"
              : tab === "owed"
                ? "iou"
                : tab === "subscriptions"
                  ? "subscription"
                  : tab === "investing"
                    ? "investment"
                    : "expense",
          )
        }
        actionLabel={
          tab === "ledger"
            ? "Add transaction"
            : tab === "owed"
              ? "Add IOU"
              : tab === "subscriptions"
                ? "Add subscription"
                : tab === "investing"
                  ? "Add investment"
                  : "Add"
        }
        right={
          tab === "ledger" && (
            <button className="btn btn-outline btn-sm" onClick={() => setCsvOpen(true)}>
              <Upload size={12} /> Import CSV
            </button>
          )
        }
      />

      <div className="money-overview">
        <section>
          <span>Current balance</span>
          <b>
            <AnimatedNumber
              value={balance}
              format={(n) => formatMoney(n.toFixed(2)) ?? "—"}
            />
          </b>
          <small>
            <ArrowUpRight size={13} />{" "}
            {income ? "Income recorded this period" : "Start your first entry"}
          </small>
          <i />
        </section>
        <section>
          <span>In</span>
          <b>
            <AnimatedNumber
              value={income}
              format={(n) => formatMoney(n.toFixed(2)) ?? "—"}
            />
          </b>
          <i className="income-mark" />
        </section>
        <section>
          <span>Out</span>
          <b>
            <AnimatedNumber
              value={spending}
              format={(n) => formatMoney(n.toFixed(2)) ?? "—"}
            />
          </b>
          <i className="expense-mark" />
        </section>
        <section>
          <span>Biggest spend</span>
          <b className="small-amount">{biggest ? biggest.title : "—"}</b>
          <small>
            {biggest ? formatMoney(biggest.amount, biggest.currency) : "No expenses yet"}
          </small>
          <i />
        </section>
      </div>

      <div className="finance-tabs">
        {tabList.map((t) => (
          <button
            key={t}
            className={tab === t ? "finance-tab is-active" : "finance-tab"}
            onClick={() => setTab(t)}
          >
            {t === "ledger" && <ReceiptText size={13} />}
            {t === "owed" && <ArrowDownLeft size={13} />}
            {t === "subscriptions" && <ReceiptText size={13} />}
            {t === "investing" && <LineChart size={13} />}
            {t === "charts" && <BarChart3 size={13} />}
            <span>{t.charAt(0).toUpperCase() + t.slice(1)}</span>
            <em>
              {t === "ledger" && transactions.length}
              {t === "owed" && owed.length}
              {t === "subscriptions" && subscriptions.length}
              {t === "investing" && investments.length}
              {t === "charts" && ""}
            </em>
          </button>
        ))}
      </div>

      {tab === "ledger" && (
        <section className="section-card">
          <div className="section-card-head">
            <div>
              <h3>Transactions</h3>
              <small>Running balance · newest first</small>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="mini-cta income-cta" onClick={() => onAdd("income")}>
                <ArrowDownLeft size={13} /> Income
              </button>
              <button className="mini-cta expense-cta" onClick={() => onAdd("expense")}>
                <ArrowUpRight size={13} /> Expense
              </button>
            </div>
          </div>
          {transactions.length ? (
            <div className="transaction-list">
              {transactions.map((item) => (
                <Link key={item.id} to={`/item/${item.id}`} className="transaction-row">
                  <div className={`transaction-icon ${item.type}`}>
                    {item.type === "income" ? (
                      <ArrowDownLeft size={15} />
                    ) : (
                      <ArrowUpRight size={15} />
                    )}
                  </div>
                  <div>
                    <strong>{item.title}</strong>
                    <small>
                      {item.details?.category || item.type}
                      {item.dueDate ? ` · ${displayDate(item.dueDate)}` : ""}
                    </small>
                  </div>
                  <b className={item.type === "income" ? "positive" : "negative"}>
                    {item.type === "income" ? "+" : "−"}
                    {formatMoney(item.amount, item.currency)}
                  </b>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Your ledger is blank."
              copy="Log income and expenses, or import a CSV from your bank."
              section="finance"
              onAdd={() => onAdd("expense")}
            />
          )}
        </section>
      )}

      {tab === "owed" && (
        <section className="section-card">
          <div className="section-card-head">
            <h3>Owed & owing</h3>
            <AddButton section="finance" onClick={() => onAdd("iou")} compact />
          </div>
          {owed.length ? (
            <div className="iou-list">
              {owed.map((item) => {
                const direction = item.details?.direction ?? "they-owe";
                return (
                  <Link
                    key={item.id}
                    to={`/item/${item.id}`}
                    className={item.status === "settled" ? "iou-row settled" : "iou-row"}
                  >
                    <span className="person-avatar">
                      {item.title.slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                      <strong>{item.title}</strong>
                      <small>
                        {direction === "they-owe" ? "They owe you" : "You owe them"}
                        {item.note && ` · ${item.note}`}
                      </small>
                    </div>
                    <b className={direction === "they-owe" ? "positive" : "negative"}>
                      {formatMoney(item.amount, item.currency)}
                    </b>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        onPatch(item.id, {
                          status: item.status === "settled" ? "active" : "settled",
                        });
                      }}
                    >
                      {item.status === "settled" ? "Reopen" : "Settle"}
                    </button>
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="All square."
              copy="Track shared meals, loans, and pending repayments."
              section="finance"
              onAdd={() => onAdd("iou")}
            />
          )}
        </section>
      )}

      {tab === "subscriptions" && (
        <section className="section-card">
          <div className="section-card-head">
            <h3>Subscriptions</h3>
            <AddButton
              section="finance"
              onClick={() => onAdd("subscription")}
              compact
            />
          </div>
          {subscriptions.length ? (
            <div className="subscription-list">
              {subscriptions.map((item) => {
                const d = item.details ?? {};
                const days = dateDistance(item.dueDate);
                const soon = days !== null && days >= 0 && days <= 7;
                return (
                  <Link
                    key={item.id}
                    to={`/item/${item.id}`}
                    className="subscription-row"
                  >
                    <span>
                      <ReceiptText size={15} />
                    </span>
                    <div>
                      <strong>{item.title}</strong>
                      <small>
                        {d.billingCycle || "monthly"}
                        {item.dueDate &&
                          ` · ${
                            days === 0
                              ? "Renews today"
                              : days === 1
                                ? "Renews tomorrow"
                                : `Renews ${displayDate(item.dueDate)}`
                          }`}
                        {soon && " ⚠️"}
                      </small>
                    </div>
                    <b>{formatMoney(item.amount, item.currency)}</b>
                    {d.cancelUrl && (
                      <a
                        href={d.cancelUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="sub-cancel"
                      >
                        Cancel <ArrowUpRight size={11} />
                      </a>
                    )}
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No recurring payments saved."
              copy="Add services you want to remember before they renew."
              section="finance"
              onAdd={() => onAdd("subscription")}
            />
          )}
        </section>
      )}

      {tab === "investing" && (
        <>
          {investments.length > 0 && (
            <div className="investing-summary">
              <div>
                <span>Total invested</span>
                <b>{formatMoney(totalInvested.toFixed(2))}</b>
              </div>
              <div>
                <span>Holdings</span>
                <b>
                  {investments.filter((i) => i.details?.assetType !== "concept").length}
                </b>
              </div>
              <div>
                <span>Concepts</span>
                <b>
                  {investments.filter((i) => i.details?.assetType === "concept").length}
                </b>
              </div>
            </div>
          )}
          <section className="section-card">
            <div className="section-card-head">
              <h3>Portfolio & lessons</h3>
              <AddButton
                section="finance"
                onClick={() => onAdd("investment")}
                compact
              />
            </div>
            {investments.length ? (
              <div className="investment-list">
                {investments.map((item) => {
                  const d = item.details ?? {};
                  const isConcept = d.assetType === "concept";
                  return (
                    <Link
                      key={item.id}
                      to={`/item/${item.id}`}
                      className="investment-row"
                    >
                      <div
                        className={`asset-icon ${
                          isConcept ? "asset-concept" : "asset-holding"
                        }`}
                      >
                        {isConcept ? <TrendingUp size={14} /> : <LineChart size={14} />}
                      </div>
                      <div>
                        <div className="investment-title-row">
                          <strong>{item.title}</strong>
                          {d.ticker && <em className="ticker">{d.ticker}</em>}
                        </div>
                        <small>
                          {d.assetType || "stock"}
                          {d.strategy &&
                            ` · ${d.strategy.slice(0, 60)}${
                              d.strategy.length > 60 ? "…" : ""
                            }`}
                        </small>
                      </div>
                      {!isConcept && item.amount && (
                        <b>{formatMoney(item.amount, item.currency)}</b>
                      )}
                    </Link>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="Nothing tracked yet."
                copy="Log holdings, watchlist ideas, or investing lessons you've learned."
                section="finance"
                onAdd={() => onAdd("investment")}
              />
            )}
          </section>
        </>
      )}

      {tab === "charts" && <FinanceCharts items={items} />}

      {csvOpen && (
        <CsvImportModal onClose={() => setCsvOpen(false)} onComplete={refreshPage} />
      )}
    </>
  );
}