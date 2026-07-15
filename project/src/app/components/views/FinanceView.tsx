"use client";

import { ArrowDownLeft, ArrowUpRight, LineChart, ReceiptText, TrendingUp } from "lucide-react";
import { useState } from "react";
import type { HubItem } from "@/lib/types";
import { dateDistance, displayDate, formatMoney } from "@/lib/utils";
import AddButton from "../shared/AddButton";
import EmptyState from "../shared/EmptyState";
import SectionIntro from "../shared/SectionIntro";

type FinanceTab = "ledger" | "owed" | "subscriptions" | "investing";

type Props = {
  items: HubItem[];
  onAdd: (type: string) => void;
  onEdit: (item: HubItem) => void;
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
};

export default function FinanceView({ items, onAdd, onEdit, onPatch }: Props) {
  const [tab, setTab] = useState<FinanceTab>("ledger");

  const transactions = items.filter((i) => (i.type === "income" || i.type === "expense") && !(i.details as { isTripExpense?: boolean }).isTripExpense);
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
    .filter((i) => (i.details as { assetType?: string }).assetType !== "concept")
    .reduce((sum, i) => sum + Number(i.amount ?? 0), 0);

  return (
    <>
      <SectionIntro
        eyebrow="Money, clearly"
        title="A ledger that feels lighter."
        section="finance"
        onAdd={() => onAdd(tab === "ledger" ? "expense" : tab === "owed" ? "iou" : tab === "subscriptions" ? "subscription" : "investment")}
        actionLabel={
          tab === "ledger"
            ? "Add transaction"
            : tab === "owed"
              ? "Add IOU"
              : tab === "subscriptions"
                ? "Add subscription"
                : "Add investment"
        }
      />

      {/* Overview cards */}
      <div className="money-overview">
        <section>
          <span>Current balance</span>
          <b>{formatMoney(balance.toFixed(2))}</b>
          <small>
            <ArrowUpRight size={13} /> {income ? "Income recorded this period" : "Start your first entry"}
          </small>
          <i />
        </section>
        <section>
          <span>In</span>
          <b>{formatMoney(income.toFixed(2))}</b>
          <i className="income-mark" />
        </section>
        <section>
          <span>Out</span>
          <b>{formatMoney(spending.toFixed(2))}</b>
          <i className="expense-mark" />
        </section>
        <section>
          <span>Biggest spend</span>
          <b className="small-amount">{biggest ? biggest.title : "—"}</b>
          <small>{biggest ? formatMoney(biggest.amount, biggest.currency) : "No expenses yet"}</small>
          <i />
        </section>
      </div>

      {/* Tabs */}
      <div className="finance-tabs">
        {(["ledger", "owed", "subscriptions", "investing"] as FinanceTab[]).map((t) => (
          <button
            key={t}
            className={tab === t ? "finance-tab is-active" : "finance-tab"}
            onClick={() => setTab(t)}
          >
            {t === "ledger" && <ReceiptText size={13} />}
            {t === "owed" && <ArrowDownLeft size={13} />}
            {t === "subscriptions" && <ReceiptText size={13} />}
            {t === "investing" && <LineChart size={13} />}
            <span>{t.charAt(0).toUpperCase() + t.slice(1)}</span>
            <em>
              {t === "ledger" && transactions.length}
              {t === "owed" && owed.length}
              {t === "subscriptions" && subscriptions.length}
              {t === "investing" && investments.length}
            </em>
          </button>
        ))}
      </div>

      {/* Tab content */}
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
                <article key={item.id} onClick={() => onEdit(item)} className="transaction-row">
                  <div className={`transaction-icon ${item.type}`}>
                    {item.type === "income" ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
                  </div>
                  <div>
                    <strong>{item.title}</strong>
                    <small>
                      {(item.details as { category?: string }).category || item.type}
                      {item.dueDate ? ` · ${displayDate(item.dueDate)}` : ""}
                    </small>
                  </div>
                  <b className={item.type === "income" ? "positive" : "negative"}>
                    {item.type === "income" ? "+" : "−"}
                    {formatMoney(item.amount, item.currency)}
                  </b>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Your ledger is blank."
              copy="Log income and expenses; the monthly pulse will calculate itself."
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
                const direction = (item.details as { direction?: string }).direction ?? "they-owe";
                return (
                  <article
                    key={item.id}
                    className={item.status === "settled" ? "iou-row settled" : "iou-row"}
                    onClick={() => onEdit(item)}
                  >
                    <span className="person-avatar">{item.title.slice(0, 1).toUpperCase()}</span>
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
                        e.stopPropagation();
                        void onPatch(item.id, { status: item.status === "settled" ? "active" : "settled" });
                      }}
                    >
                      {item.status === "settled" ? "Reopen" : "Settle"}
                    </button>
                  </article>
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
            <AddButton section="finance" onClick={() => onAdd("subscription")} compact />
          </div>
          {subscriptions.length ? (
            <div className="subscription-list">
              {subscriptions.map((item) => {
                const d = item.details as { billingCycle?: string; cancelUrl?: string };
                const days = dateDistance(item.dueDate);
                const soon = days !== null && days >= 0 && days <= 7;
                return (
                  <article key={item.id} onClick={() => onEdit(item)} className="subscription-row">
                    <span>
                      <ReceiptText size={15} />
                    </span>
                    <div>
                      <strong>{item.title}</strong>
                      <small>
                        {d.billingCycle || "monthly"}
                        {item.dueDate &&
                          ` · ${days === 0 ? "Renews today" : days === 1 ? "Renews tomorrow" : `Renews ${displayDate(item.dueDate)}`}`}
                        {soon && " ⚠️"}
                      </small>
                    </div>
                    <b>{formatMoney(item.amount, item.currency)}</b>
                    {d.cancelUrl && (
                      <a href={d.cancelUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="sub-cancel">
                        Cancel <ArrowUpRight size={11} />
                      </a>
                    )}
                  </article>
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
                <b>{investments.filter((i) => (i.details as { assetType?: string }).assetType !== "concept").length}</b>
              </div>
              <div>
                <span>Concepts</span>
                <b>{investments.filter((i) => (i.details as { assetType?: string }).assetType === "concept").length}</b>
              </div>
            </div>
          )}
          <section className="section-card">
            <div className="section-card-head">
              <h3>Portfolio & lessons</h3>
              <AddButton section="finance" onClick={() => onAdd("investment")} compact />
            </div>
            {investments.length ? (
              <div className="investment-list">
                {investments.map((item) => {
                  const d = item.details as { assetType?: string; ticker?: string; strategy?: string };
                  const isConcept = d.assetType === "concept";
                  return (
                    <article key={item.id} onClick={() => onEdit(item)} className="investment-row">
                      <div className={`asset-icon ${isConcept ? "asset-concept" : "asset-holding"}`}>
                        {isConcept ? <TrendingUp size={14} /> : <LineChart size={14} />}
                      </div>
                      <div>
                        <div className="investment-title-row">
                          <strong>{item.title}</strong>
                          {d.ticker && <em className="ticker">{d.ticker}</em>}
                        </div>
                        <small>
                          {d.assetType || "stock"}
                          {d.strategy && ` · ${d.strategy.slice(0, 60)}${d.strategy.length > 60 ? "…" : ""}`}
                        </small>
                      </div>
                      {!isConcept && item.amount && (
                        <b>{formatMoney(item.amount, item.currency)}</b>
                      )}
                    </article>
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
    </>
  );
}