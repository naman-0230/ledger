import { LineChart, Pencil, TrendingUp } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useMemo } from "react";
import { formatMoney } from "../../lib/utils";
import AddButton from "../shared/AddButton";
import EmptyState from "../shared/EmptyState";
import StatusPill from "../shared/StatusPill";

export default function InvestingView({ items, onAdd }) {
  const navigate = useNavigate();

  const investments = items.filter(
    (i) => i.type === "investment" && !i.isArchived,
  );

  const holdings = investments.filter(
    (i) => (i.details?.assetType ?? "stock") !== "concept" && i.status !== "watchlist",
  );
  const watchlist = investments.filter((i) => i.status === "watchlist");
  const concepts = investments.filter(
    (i) => (i.details?.assetType ?? "stock") === "concept",
  );

  // Portfolio summary
  const totalInvested = holdings.reduce(
    (s, i) => s + Number(i.amount ?? 0),
    0,
  );
  const totalCurrentValue = holdings.reduce(
    (s, i) => s + Number(i.details?.currentValue ?? i.amount ?? 0),
    0,
  );
  const totalDividends = holdings.reduce(
    (s, i) => s + Number(i.details?.dividends ?? 0),
    0,
  );
  const totalPL = totalCurrentValue + totalDividends - totalInvested;
  const totalPLPct =
    totalInvested > 0 ? ((totalPL / totalInvested) * 100).toFixed(1) : null;

  // Allocation by asset type
  const allocation = useMemo(() => {
    const byType = new Map();
    for (const h of holdings) {
      const type = h.details?.assetType ?? "other";
      const val = Number(h.details?.currentValue ?? h.amount ?? 0);
      byType.set(type, (byType.get(type) ?? 0) + val);
    }
    return Array.from(byType.entries())
      .map(([type, value]) => ({
        type,
        value,
        pct:
          totalCurrentValue > 0
            ? Math.round((value / totalCurrentValue) * 100)
            : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [holdings, totalCurrentValue]);

  const TYPE_COLORS = {
    stock: "emerald",
    etf: "blue",
    "mutual-fund": "indigo",
    crypto: "amber",
    bond: "cyan",
    gold: "orange",
    "real-estate": "rose",
    other: "slate",
  };

  return (
    <div className="investing-view">
      {/* Portfolio summary */}
      {holdings.length > 0 && (
        <div className="invest-summary">
          <div className="invest-summary-item">
            <span>Total invested</span>
            <b>{formatMoney(totalInvested.toFixed(2))}</b>
          </div>
          <div className="invest-summary-item">
            <span>Current value</span>
            <b>{formatMoney(totalCurrentValue.toFixed(2))}</b>
          </div>
          <div className="invest-summary-item">
            <span>P/L</span>
            <b className={totalPL >= 0 ? "positive" : "negative"}>
              {totalPL >= 0 ? "+" : ""}
              {formatMoney(Math.abs(totalPL).toFixed(2))}
              {totalPLPct && (
                <em>
                  {" "}
                  ({totalPL >= 0 ? "+" : ""}
                  {totalPLPct}%)
                </em>
              )}
            </b>
          </div>
          {totalDividends > 0 && (
            <div className="invest-summary-item">
              <span>Dividends</span>
              <b className="positive">
                +{formatMoney(totalDividends.toFixed(2))}
              </b>
            </div>
          )}
          <div className="invest-summary-item">
            <span>Holdings</span>
            <b>{holdings.length}</b>
          </div>
        </div>
      )}

      {/* Allocation breakdown */}
      {allocation.length > 1 && (
        <div className="invest-allocation">
          <span className="eyebrow">Allocation</span>
          <div className="invest-alloc-bar">
            {allocation.map((a) => (
              <div
                key={a.type}
                className={`invest-alloc-segment tone-${TYPE_COLORS[a.type] ?? "slate"}-bg`}
                style={{ width: `${a.pct}%` }}
                title={`${a.type}: ${a.pct}%`}
              />
            ))}
          </div>
          <div className="invest-alloc-legend">
            {allocation.map((a) => (
              <span key={a.type} className="invest-alloc-item">
                <span
                  className={`area-dot tone-${TYPE_COLORS[a.type] ?? "slate"}-bg`}
                />
                {a.type} · {a.pct}%
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Add button */}
      <div className="invest-toolbar">
        <AddButton
          section="finance"
          onClick={() => onAdd("investment")}
          label="Add investment"
          size="sm"
        />
      </div>

      {/* Holdings */}
      {holdings.length > 0 && (
        <InvestSection
          label="Holdings"
          items={holdings}
          navigate={navigate}
          typeColors={TYPE_COLORS}
        />
      )}

      {/* Watchlist */}
      {watchlist.length > 0 && (
        <InvestSection
          label="Watchlist"
          items={watchlist}
          navigate={navigate}
          typeColors={TYPE_COLORS}
          muted
        />
      )}

      {/* Concepts */}
      {concepts.length > 0 && (
        <div className="invest-concepts">
          <h3 className="invest-section-label">
            Lessons & concepts ({concepts.length})
          </h3>
          <div className="invest-concept-list">
            {concepts.map((item) => (
              <div
                key={item.id}
                className="invest-concept-row"
                onClick={() => navigate(`/item/${item.id}`)}
              >
                <TrendingUp size={13} className="invest-concept-icon" />
                <div>
                  <strong>{item.title}</strong>
                  {item.details?.strategy && (
                    <p>{item.details.strategy.slice(0, 120)}</p>
                  )}
                </div>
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
            ))}
          </div>
        </div>
      )}

      {investments.length === 0 && (
        <EmptyState
          title="No investments tracked."
          copy="Log holdings, track watchlist ideas, or save investing lessons."
          section="finance"
          onAdd={() => onAdd("investment")}
        />
      )}
    </div>
  );
}

// ─── Section of holdings ──────────────────────────

function InvestSection({ label, items, navigate, typeColors, muted }) {
  return (
    <div className={`invest-section ${muted ? "is-muted" : ""}`}>
      <h3 className="invest-section-label">
        {label} ({items.length})
      </h3>
      <div className="invest-list">
        {items.map((item) => {
          const d = item.details ?? {};
          const type = d.assetType ?? "stock";
          const invested = Number(item.amount ?? 0);
          const current = Number(d.currentValue ?? item.amount ?? 0);
          const divs = Number(d.dividends ?? 0);
          const pl = current + divs - invested;
          const plPct =
            invested > 0 ? ((pl / invested) * 100).toFixed(1) : null;
          const isSold = item.status === "sold";
          const isWatchlist = item.status === "watchlist";

          return (
            <div
              key={item.id}
              className={`invest-row ${isSold ? "is-sold" : ""}`}
              onClick={() => navigate(`/item/${item.id}`)}
            >
              <div
                className={`invest-type-icon tone-${typeColors[type] ?? "slate"}-bg`}
              >
                <LineChart size={13} />
              </div>

              <div className="invest-row-body">
                <div className="invest-row-title">
                  <strong>{item.title}</strong>
                  {d.ticker && <em className="ticker">{d.ticker}</em>}
                  {isSold && <StatusPill tone="warm">sold</StatusPill>}
                </div>
                <div className="invest-row-meta">
                  <span>{type}</span>
                  {d.units && <span>· {d.units} units</span>}
                  {d.purchaseDate && <span>· bought {d.purchaseDate}</span>}
                </div>
              </div>

              {!isWatchlist && (
                <div className="invest-row-values">
                  <div className="invest-row-current">
                    <b>{formatMoney(current.toFixed(2), item.currency)}</b>
                    <small>current</small>
                  </div>
                  {invested > 0 && (
                    <div
                      className={`invest-row-pl ${pl >= 0 ? "positive" : "negative"}`}
                    >
                      <span>
                        {pl >= 0 ? "+" : ""}
                        {formatMoney(Math.abs(pl).toFixed(0), item.currency)}
                      </span>
                      {plPct && (
                        <em>
                          {pl >= 0 ? "+" : ""}
                          {plPct}%
                        </em>
                      )}
                    </div>
                  )}
                </div>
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
    </div>
  );
}