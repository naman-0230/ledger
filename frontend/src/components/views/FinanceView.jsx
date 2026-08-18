import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  LayoutDashboard,
  LineChart,
  PiggyBank,
  ReceiptText,
  Tag,
  Target,
  TrendingUp,
  Upload,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { dateDistance, displayDate, formatMoney } from "../../lib/utils";
import { DEFAULT_CURRENCY } from "../../lib/constants";
import AddButton from "../shared/AddButton";
import CsvImportModal from "../shared/CsvImportModal";
import EmptyState from "../shared/EmptyState";
import FinanceCharts from "../finance/FinanceCharts";
import FinanceOverview from "../finance/FinanceOverview";
import LedgerView from "../finance/LedgerView";
import RecurringView from "../finance/RecurringView";
import OwedView from "../finance/OwedView";
import InvestingView from "../finance/InvestingView";
import BudgetsView from "../finance/BudgetsView";
import FinanceGoalsView from "../finance/FinanceGoalsView";
import SectionIntro from "../shared/SectionIntro";

export default function FinanceView({ items, onAdd, onEdit, onPatch, onTransfer }) {

  const queryClient = useQueryClient();
  const [tab, setTab] = useState(() => {
    if (typeof window === "undefined") return "overview";
    const hash = window.location.hash.replace("#", "");
    const validTabs = [
      "overview",
      "ledger",
      "owed",
      "subscriptions",
      "investing",
      "budgets",
      "goals",
      "charts",
    ];
    if (validTabs.includes(hash)) return hash;
    return "overview";
  });

  // Watch for hash changes (back button, notification clicks, etc.)
  useEffect(() => {
    function onHashChange() {
      const hash = window.location.hash.replace("#", "");
      const validTabs = [
        "overview",
        "ledger",
        "owed",
        "subscriptions",
        "investing",
        "budgets",
        "goals",
        "charts",
      ];
      if (validTabs.includes(hash)) {
        setTab(hash);
      }
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const [csvOpen, setCsvOpen] = useState(false);

  // Tab-aware navigation — persists in URL hash for back-button support
  function switchTab(newTab) {
    setTab(newTab);
    window.history.replaceState(null, "", `/#${newTab}`);
  }

  // Tab configuration
  const tabList = [
    "overview",
    "ledger",
    "owed",
    "subscriptions",
    "investing",
    "budgets",
    "goals",
    "charts",
  ];

  const tabLabels = {
    overview: "Overview",
    ledger: "Ledger",
    owed: "Owed",
    subscriptions: "Recurring",
    investing: "Investing",
    budgets: "Budgets",
    goals: "Goals",
    charts: "Charts",
  };

  const tabIcons = {
    overview: LayoutDashboard,
    ledger: ReceiptText,
    owed: ArrowDownLeft,
    subscriptions: ReceiptText,
    investing: LineChart,
    budgets: PiggyBank,
    goals: Target,
    charts: BarChart3,
  };

  const addActionForTab = {
    overview: "expense",
    ledger: "expense",
    owed: "iou",
    subscriptions: "subscription",
    investing: "investment",
    budgets: "expense",
    goals: "expense",
    charts: "expense",
  };

  const addLabelForTab = {
    overview: "Add transaction",
    ledger: "Add transaction",
    owed: "Add IOU",
    subscriptions: "Add subscription",
    investing: "Add investment",
    budgets: "Add transaction",
    goals: "Add transaction",
    charts: "Add transaction",
  };

  // Item counts for tab badges
  const transactions = items.filter(
    (i) =>
      (i.type === "income" || i.type === "expense") &&
      !i.isArchived &&
      !i.details?.isTripExpense,
  );
  const owed = items.filter((i) => i.type === "iou" && !i.isArchived);
  const subscriptions = items.filter(
    (i) => i.type === "subscription" && !i.isArchived,
  );
  const investments = items.filter(
    (i) => i.type === "investment" && !i.isArchived,
  );

  function refreshPage() {
    queryClient.invalidateQueries({ queryKey: ["items"] });
  }

  return (
    <>
      <SectionIntro
        eyebrow="Money, clearly"
        title="A ledger that feels lighter."
        section="finance"
        onAdd={() => onAdd(addActionForTab[tab])}
        actionLabel={addLabelForTab[tab]}
        right={
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {tab === "ledger" && (
              <button
                className="btn btn-outline btn-sm"
                onClick={() => setCsvOpen(true)}
              >
                <Upload size={12} /> Import CSV
              </button>
            )}
            <Link to="/finance/accounts" className="btn btn-outline btn-sm">
              <Wallet size={12} /> Accounts
            </Link>
            <Link to="/finance/categories" className="btn btn-outline btn-sm">
              <Tag size={12} /> Categories
            </Link>
          </div>
        }
      />

      {/* ─── Tabs ─── */}
      <div className="finance-tabs">
        {tabList.map((t) => {
          const Icon = tabIcons[t];
          let count = "";
          if (t === "ledger") count = transactions.length;
          else if (t === "owed") count = owed.length;
          else if (t === "subscriptions") count = subscriptions.length;
          else if (t === "investing") count = investments.length;

          return (
            <button
              key={t}
              className={tab === t ? "finance-tab is-active" : "finance-tab"}
              onClick={() => switchTab(t)}
            >
              {Icon && <Icon size={13} />}
              <span>{tabLabels[t]}</span>
              {count !== "" && <em>{count}</em>}
            </button>
          );
        })}
      </div>

      {/* ─── Tab content ─── */}

      {tab === "overview" && (
        <FinanceOverview
          items={items}
          onAdd={onAdd}
          onView={switchTab}
          onTransfer={onTransfer}
          defaultCurrency={DEFAULT_CURRENCY}
        />
      )}

      {tab === "ledger" && (
        <LedgerView items={items} onAdd={onAdd} onEdit={onEdit} />
      )}

      {tab === "owed" && (
        <OwedView items={items} onAdd={onAdd} onPatch={onPatch} />
      )}

      {tab === "subscriptions" && (
        <RecurringView items={items} onAdd={onAdd} />
      )}

      {tab === "investing" && (
        <InvestingView items={items} onAdd={onAdd} />
      )}

      {tab === "budgets" && <BudgetsView items={items} />}

      {tab === "goals" && <FinanceGoalsView items={items} />}

      {tab === "charts" && <FinanceCharts items={items} />}

      {/* ─── CSV import modal ─── */}
      {csvOpen && (
        <CsvImportModal
          onClose={() => setCsvOpen(false)}
          onComplete={refreshPage}
        />
      )}
    </>
  );
}