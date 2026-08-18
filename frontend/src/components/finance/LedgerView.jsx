import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Filter,
  Pencil,
  RotateCcw,
  Search,
  Split,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { displayDate, formatMoney, todayISO } from "../../lib/utils";
import CategoryPicker from "../shared/CategoryPicker";
import AccountPicker from "../shared/AccountPicker";
import Dropdown from "../shared/Dropdown";
import EmptyState from "../shared/EmptyState";

const API_URL = import.meta.env.VITE_API_URL;

const SORT_OPTIONS = [
  { value: "date-desc", label: "Newest first" },
  { value: "date-asc", label: "Oldest first" },
  { value: "amount-desc", label: "Largest first" },
  { value: "amount-asc", label: "Smallest first" },
];

const DATE_FILTER_OPTIONS = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "3months", label: "Last 3 months" },
  { value: "year", label: "This year" },
];

// Format group date labels
function formatGroupDate(day) {
  if (!day) return "No date";
  const today = todayISO();
  if (day === today) return "Today";

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const offset = yesterday.getTimezoneOffset() * 60_000;
  const yISO = new Date(yesterday.getTime() - offset)
    .toISOString()
    .slice(0, 10);
  if (day === yISO) return "Yesterday";

  const d = new Date(`${day}T00:00:00`);
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: d.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  }).format(d);
}

export default function LedgerView({ items, onAdd, onEdit }) {

  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("date-desc");
  const [dateFilter, setDateFilter] = useState("month");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [showFilters, setShowFilters] = useState(false);

  // Bulk operations
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [selectMode, setSelectMode] = useState(false);
  const [bulkAction, setBulkAction] = useState(null); // "category" | "account"

  // Export
  const [exporting, setExporting] = useState(false);

  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);

  useEffect(() => {
    fetch(`${API_URL}/finance/categories`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setCategories(d.categories ?? []))
      .catch(() => {});

    fetch(`${API_URL}/finance/accounts`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setAccounts(d.accounts ?? []))
      .catch(() => {});
  }, []);

  const categoryMap = useMemo(() => {
    const m = new Map();
    for (const c of categories) m.set(c.id, c);
    return m;
  }, [categories]);

  const accountMap = useMemo(() => {
    const m = new Map();
    for (const a of accounts) m.set(a.id, a);
    return m;
  }, [accounts]);

  // ─── Filter pipeline ──────────────────────────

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

  const filtered = useMemo(() => {
    let list = transactions;

    // Date range
    if (dateFilter !== "all") {
      const today = todayISO();
      const now = new Date();
      let cutoff;
      if (dateFilter === "today") {
        cutoff = today;
        list = list.filter((t) => (t.dueDate ?? "").slice(0, 10) >= cutoff);
      } else if (dateFilter === "week") {
        const d = new Date(now);
        d.setDate(d.getDate() - 7);
        cutoff = d.toISOString().slice(0, 10);
        list = list.filter((t) => (t.dueDate ?? "").slice(0, 10) >= cutoff);
      } else if (dateFilter === "month") {
        const d = new Date(now.getFullYear(), now.getMonth(), 1);
        cutoff = d.toISOString().slice(0, 10);
        list = list.filter((t) => (t.dueDate ?? "").slice(0, 10) >= cutoff);
      } else if (dateFilter === "3months") {
        const d = new Date(now);
        d.setMonth(d.getMonth() - 3);
        cutoff = d.toISOString().slice(0, 10);
        list = list.filter((t) => (t.dueDate ?? "").slice(0, 10) >= cutoff);
      } else if (dateFilter === "year") {
        const d = new Date(now.getFullYear(), 0, 1);
        cutoff = d.toISOString().slice(0, 10);
        list = list.filter((t) => (t.dueDate ?? "").slice(0, 10) >= cutoff);
      }
    }

    // Category
    if (categoryFilter !== "all") {
      if (categoryFilter === "none") {
        list = list.filter((t) => !t.categoryId);
      } else {
        list = list.filter(
          (t) => String(t.categoryId) === String(categoryFilter),
        );
      }
    }

    // Account
    if (accountFilter !== "all") {
      if (accountFilter === "none") {
        list = list.filter((t) => !t.accountId);
      } else {
        list = list.filter(
          (t) => String(t.accountId) === String(accountFilter),
        );
      }
    }

    // Search
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((t) => {
        const cat = categoryMap.get(t.categoryId)?.name?.toLowerCase() ?? "";
        return (
          t.title.toLowerCase().includes(q) ||
          (t.note ?? "").toLowerCase().includes(q) ||
          cat.includes(q)
        );
      });
    }

    // Sort
    const sorted = [...list];
    switch (sort) {
      case "date-asc":
        sorted.sort((a, b) =>
          (a.dueDate ?? "").localeCompare(b.dueDate ?? ""),
        );
        break;
      case "amount-desc":
        sorted.sort(
          (a, b) => Number(b.amount ?? 0) - Number(a.amount ?? 0),
        );
        break;
      case "amount-asc":
        sorted.sort(
          (a, b) => Number(a.amount ?? 0) - Number(b.amount ?? 0),
        );
        break;
      case "date-desc":
      default:
        sorted.sort((a, b) =>
          (b.dueDate ?? "").localeCompare(a.dueDate ?? ""),
        );
    }

    return sorted;
  }, [
    transactions,
    dateFilter,
    categoryFilter,
    accountFilter,
    search,
    sort,
    categoryMap,
  ]);

  // ─── Group by day ──────────────────────────

  const grouped = useMemo(() => {
    if (sort !== "date-desc" && sort !== "date-asc") return null;
    const groups = new Map();
    for (const t of filtered) {
      const day = (t.dueDate ?? "").slice(0, 10);
      if (!groups.has(day)) groups.set(day, []);
      groups.get(day).push(t);
    }
    return groups;
  }, [filtered, sort]);

  // ─── Running balance ──────────────────────────

  const balances = useMemo(() => {
    if (sort !== "date-desc" && sort !== "date-asc") return new Map();

    function delta(t) {
      const amt = Number(t.amount ?? 0);
      if (t.type === "income") return t.isRefund ? -amt : amt;
      return t.isRefund ? amt : -amt;
    }

    const total = filtered.reduce((s, t) => s + delta(t), 0);
    const map = new Map();
    let running = total;

    if (sort === "date-desc") {
      for (const t of filtered) {
        map.set(t.id, running);
        running -= delta(t);
      }
    } else {
      running = 0;
      for (const t of filtered) {
        running += delta(t);
        map.set(t.id, running);
      }
    }
    return map;
  }, [filtered, sort]);

  // ─── Filter option lists ──────────────────────────

  const categoryOptions = [
    { value: "all", label: "All categories" },
    { value: "none", label: "Uncategorized" },
    ...categories
      .filter((c) => !c.isArchived)
      .map((c) => ({ value: String(c.id), label: c.name })),
  ];

  const accountOptions = [
    { value: "all", label: "All accounts" },
    { value: "none", label: "No account" },
    ...accounts
      .filter((a) => !a.isArchived)
      .map((a) => ({ value: String(a.id), label: a.name })),
  ];

  const activeFilterCount =
    (dateFilter !== "month" ? 1 : 0) +
    (categoryFilter !== "all" ? 1 : 0) +
    (accountFilter !== "all" ? 1 : 0);

  function clearFilters() {
    setDateFilter("month");
    setCategoryFilter("all");
    setAccountFilter("all");
    setSearch("");
  }

  // ─── Bulk helpers ──────────────────────────

  function toggleSelect(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAll() {
    setSelectedIds(new Set(filtered.map((t) => t.id)));
  }

  function clearSelection() {
    setSelectedIds(new Set());
    setSelectMode(false);
    setBulkAction(null);
  }

  async function executeBulk(action, payload) {
    try {
      const res = await fetch(`${API_URL}/items/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: Array.from(selectedIds),
          action,
          ...payload,
        }),
      });
      if (!res.ok) throw new Error();
clearSelection();
queryClient.invalidateQueries({ queryKey: ["items"] });
    } catch {
      alert("Bulk operation failed.");
    }
  }

  // ─── Export ──────────────────────────

  async function exportCSV() {
    setExporting(true);
    try {
      const res = await fetch(`${API_URL}/import/csv/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!data.csv) throw new Error();

      const blob = new Blob([data.csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `daybook-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert("Export failed.");
    } finally {
      setExporting(false);
    }
  }

  // ─── Summary ──────────────────────────

  const totalIn = filtered
    .filter(
      (t) =>
        (t.type === "income" && !t.isRefund) ||
        (t.type === "expense" && t.isRefund),
    )
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);

  const totalOut = filtered
    .filter(
      (t) =>
        (t.type === "expense" && !t.isRefund) ||
        (t.type === "income" && t.isRefund),
    )
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);

  return (
    <section className="section-card ledger-card">
      {/* ─── Toolbar ─── */}
      <div className="ledger-toolbar">
        <div className="ledger-search">
          <Search size={13} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search transactions…"
          />
          {search && (
            <button
              className="ledger-search-clear"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <button
          className={`ledger-filter-btn ${showFilters ? "is-open" : ""} ${activeFilterCount > 0 ? "has-filters" : ""}`}
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter size={13} />
          Filters
          {activeFilterCount > 0 && <em>{activeFilterCount}</em>}
        </button>

        <div className="ledger-sort">
          <Dropdown
            options={SORT_OPTIONS}
            value={sort}
            onChange={setSort}
            size="sm"
          />
        </div>

        <button
          className="btn btn-outline btn-sm"
          onClick={exportCSV}
          disabled={exporting}
          title="Export ledger as CSV"
        >
          <Download size={12} /> {exporting ? "…" : "Export"}
        </button>

        <button
          className={`btn btn-outline btn-sm ${selectMode ? "btn-primary" : ""}`}
          onClick={() => {
            if (selectMode) clearSelection();
            else setSelectMode(true);
          }}
          title="Select multiple for bulk actions"
        >
          {selectMode ? "Cancel select" : "Select"}
        </button>

        <div style={{ display: "flex", gap: 6 }}>
          <button
            className="mini-cta income-cta"
            onClick={() => onAdd("income")}
          >
            <ArrowDownLeft size={13} /> Income
          </button>
          <button
            className="mini-cta expense-cta"
            onClick={() => onAdd("expense")}
          >
            <ArrowUpRight size={13} /> Expense
          </button>
        </div>
      </div>

      {/* ─── Bulk action bar ─── */}
      {selectMode && selectedIds.size > 0 && (
        <div className="ledger-bulk-bar">
          <span>{selectedIds.size} selected</span>
          <button onClick={selectAll}>
            Select all ({filtered.length})
          </button>
          <button onClick={() => setBulkAction("category")}>
            Set category
          </button>
          <button onClick={() => setBulkAction("account")}>
            Set account
          </button>
          <button
            className="danger"
            onClick={() => executeBulk("archive", {})}
          >
            Archive
          </button>
          <button onClick={clearSelection}>Clear</button>
        </div>
      )}

      {bulkAction === "category" && (
        <div className="ledger-bulk-picker">
          <span>Set category for {selectedIds.size} items:</span>
          <div style={{ minWidth: 200 }}>
            <CategoryPicker
              value={null}
              onChange={(catId) => {
                executeBulk("set-category", { categoryId: catId });
              }}
              transactionType={null}
            />
          </div>
          <button
            className="btn btn-soft btn-sm"
            onClick={() => setBulkAction(null)}
          >
            Cancel
          </button>
        </div>
      )}

      {bulkAction === "account" && (
        <div className="ledger-bulk-picker">
          <span>Set account for {selectedIds.size} items:</span>
          <div style={{ minWidth: 200 }}>
            <AccountPicker
              value={null}
              onChange={(accId) => {
                executeBulk("set-account", { accountId: accId });
              }}
            />
          </div>
          <button
            className="btn btn-soft btn-sm"
            onClick={() => setBulkAction(null)}
          >
            Cancel
          </button>
        </div>
      )}

      {/* ─── Filter panel ─── */}
      {showFilters && (
        <div className="ledger-filter-panel">
          <label>
            <span>Date range</span>
            <Dropdown
              options={DATE_FILTER_OPTIONS}
              value={dateFilter}
              onChange={setDateFilter}
              size="sm"
              fullWidth
            />
          </label>
          <label>
            <span>Category</span>
            <Dropdown
              options={categoryOptions}
              value={categoryFilter}
              onChange={setCategoryFilter}
              size="sm"
              fullWidth
            />
          </label>
          <label>
            <span>Account</span>
            <Dropdown
              options={accountOptions}
              value={accountFilter}
              onChange={setAccountFilter}
              size="sm"
              fullWidth
            />
          </label>
          {activeFilterCount > 0 && (
            <button className="ledger-clear-filters" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* ─── Summary row ─── */}
      <div className="ledger-summary">
        <span>
          {filtered.length} transaction{filtered.length === 1 ? "" : "s"}
        </span>
        <span className="ledger-summary-in">
          <ArrowDownLeft size={11} /> {formatMoney(totalIn.toFixed(2))}
        </span>
        <span className="ledger-summary-out">
          <ArrowUpRight size={11} /> {formatMoney(totalOut.toFixed(2))}
        </span>
        <span className="ledger-summary-net">
          Net: <b>{formatMoney((totalIn - totalOut).toFixed(2))}</b>
        </span>
      </div>

      {/* ─── List ─── */}
      {filtered.length === 0 ? (
        <EmptyState
          title={
            activeFilterCount > 0 || search
              ? "No matches."
              : "Your ledger is blank."
          }
          copy={
            activeFilterCount > 0 || search
              ? "Try changing filters or search terms."
              : "Log income and expenses to see them here."
          }
          section="finance"
          onAdd={() => onAdd("expense")}
        />
      ) : grouped ? (
        <div className="ledger-groups">
          {Array.from(grouped.entries()).map(([day, txs]) => {
            const dayTotal = txs.reduce((s, t) => {
              const amt = Number(t.amount ?? 0);
              if (t.type === "income" && !t.isRefund) return s + amt;
              if (t.type === "expense" && t.isRefund) return s + amt;
              return s - amt;
            }, 0);
            return (
              <div key={day} className="ledger-group">
                <div className="ledger-group-head">
                  <span>{formatGroupDate(day)}</span>
                  <em className={dayTotal >= 0 ? "positive" : "negative"}>
                    {dayTotal >= 0 ? "+" : ""}
                    {formatMoney(dayTotal.toFixed(2))}
                  </em>
                </div>
                {txs.map((t) => (
                  <TxRow
                    key={t.id}
                    t={t}
                    balance={balances.get(t.id)}
                    categoryMap={categoryMap}
                    accountMap={accountMap}
                    navigate={navigate}
                    selectMode={selectMode}
                    isSelected={selectedIds.has(t.id)}
                    onToggleSelect={toggleSelect}
                  />
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="ledger-list">
          {filtered.map((t) => (
            <TxRow
              key={t.id}
              t={t}
              balance={balances.get(t.id)}
              categoryMap={categoryMap}
              accountMap={accountMap}
              navigate={navigate}
              selectMode={selectMode}
              isSelected={selectedIds.has(t.id)}
              onToggleSelect={toggleSelect}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// ─── TxRow ──────────────────────────

function TxRow({
  t,
  balance,
  categoryMap,
  accountMap,
  navigate,
  selectMode,
  isSelected,
  onToggleSelect,
}) {
  const cat = categoryMap.get(t.categoryId);
  const acc = accountMap.get(t.accountId);
  const isIncome = t.type === "income";
  const displayIncome =
    (isIncome && !t.isRefund) || (!isIncome && t.isRefund);
  const hasSplit = t.details?.splits?.length > 0;

  function handleClick(e) {
    if (e.target.closest(".tx-action-btn")) return;
    if (e.target.closest(".tx-select-check")) return;
    if (selectMode) {
      onToggleSelect(t.id);
      return;
    }
    navigate(`/item/${t.id}`);
  }

  function handleEdit(e) {
    e.stopPropagation();
    navigate(`/?edit=${t.id}`);
  }

  return (
    <div
      className={`tx-row ${isSelected ? "is-selected" : ""}`}
      onClick={handleClick}
    >
      {selectMode && (
        <input
          type="checkbox"
          className="tx-select-check"
          checked={isSelected}
          onChange={() => onToggleSelect(t.id)}
          onClick={(e) => e.stopPropagation()}
        />
      )}

      <div className={`tx-icon ${displayIncome ? "income" : "expense"}`}>
        {displayIncome ? (
          <ArrowDownLeft size={13} />
        ) : (
          <ArrowUpRight size={13} />
        )}
      </div>

      <div className="tx-body">
        <div className="tx-title-row">
          <strong>{t.title}</strong>
          {t.isRefund && (
            <span className="tx-badge tx-badge-refund" title="Refund">
              <RotateCcw size={9} /> refund
            </span>
          )}
          {hasSplit && (
            <span
              className="tx-badge tx-badge-split"
              title={`Split into ${t.details.splits.length}`}
            >
              <Split size={9} /> split
            </span>
          )}
        </div>
        <div className="tx-meta">
          {cat && (
            <span className={`tx-cat tone-${cat.color}-soft`}>
              <span className={`area-dot tone-${cat.color}-bg`} />
              {cat.name}
            </span>
          )}
          {acc && <span className="tx-acc">{acc.name}</span>}
          {t.dueDate && <em>{displayDate(t.dueDate)}</em>}
        </div>
      </div>

      <div className="tx-amounts">
        <b className={displayIncome ? "positive" : "negative"}>
          {displayIncome ? "+" : "−"}
          {formatMoney(t.amount, t.currency)}
        </b>
        {balance !== undefined && (
          <small className="tx-balance">
            Bal: {formatMoney(balance.toFixed(2), t.currency)}
          </small>
        )}
      </div>

      <div className="tx-actions">
        <button className="tx-action-btn" title="Edit" onClick={handleEdit}>
          <Pencil size={12} />
        </button>
      </div>
    </div>
  );
}