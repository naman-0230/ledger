import { useState } from "react";
import { CURRENCIES, DEFAULT_CURRENCY } from "../../lib/constants";
import { useDefaultCurrency } from "../../hooks/useSettings";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import AccountPicker from "../shared/AccountPicker";
import DeleteForeverPopover from "../shared/DeleteForeverPopover";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const API_URL = import.meta.env.VITE_API_URL;

const ASSET_TYPES = [
  { value: "stock", label: "Stock" },
  { value: "etf", label: "ETF / Index fund" },
  { value: "mutual-fund", label: "Mutual fund" },
  { value: "crypto", label: "Crypto" },
  { value: "bond", label: "Bond / FD" },
  { value: "gold", label: "Gold / Commodity" },
  { value: "real-estate", label: "Real estate" },
  { value: "other", label: "Other asset" },
  { value: "concept", label: "Concept / lesson", hint: "Not a holding — a note" },
];

const STATUS_OPTIONS = [
  { value: "active", label: "Active holding" },
  { value: "sold", label: "Sold / exited" },
  { value: "watchlist", label: "Watchlist" },
];

function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export default function InvestmentModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const defaultCurrency = useDefaultCurrency();

  const [title, setTitle] = useState(existing?.title ?? "");
  const [assetType, setAssetType] = useState(details.assetType ?? "stock");
  const [ticker, setTicker] = useState(details.ticker ?? "");
  const [status, setStatus] = useState(existing?.status ?? "active");

  // Cost / value fields
  const [purchaseDate, setPurchaseDate] = useState(details.purchaseDate ?? "");
  const [units, setUnits] = useState(details.units?.toString() ?? "");
  const [costPerUnit, setCostPerUnit] = useState(details.costPerUnit?.toString() ?? "");
  const [totalCost, setTotalCost] = useState(existing?.amount ?? "");
  const [currentValue, setCurrentValue] = useState(
    details.currentPricePerUnit?.toString() ??
    (details.currentValue && details.units
      ? (Number(details.currentValue) / Number(details.units)).toFixed(2)
      : details.currentValue?.toString() ?? ""),
  );
  const [currency, setCurrency] = useState(existing?.currency ?? defaultCurrency);

  // Extra fields
  const [accountId, setAccountId] = useState(existing?.accountId ?? null);
  const [dividends, setDividends] = useState(details.dividends?.toString() ?? "0");
  const [strategy, setStrategy] = useState(details.strategy ?? "");
  const [note, setNote] = useState(existing?.note ?? "");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  const isConcept = assetType === "concept";
  const isWatchlist = status === "watchlist";

  // Auto-compute total cost from units × cost per unit
  const computedTotal =
    units && costPerUnit
      ? (Number(units) * Number(costPerUnit)).toFixed(2)
      : totalCost;

  // P/L calculation
  const investedAmount = Number(computedTotal || 0);
  const currentVal = units && currentValue
    ? Number(units) * Number(currentValue)
    : Number(currentValue || 0);
  const divs = Number(dividends || 0);
  const pl = currentVal + divs - investedAmount;
  const plPct = investedAmount > 0 ? ((pl / investedAmount) * 100).toFixed(1) : null;

  async function handle(e) {
    e?.preventDefault();
    if (!title.trim()) return;

    const ok = await save({
      section: "finance",
      type: "investment",
      title,
      amount: isConcept || isWatchlist ? null : computedTotal || null,
      currency,
      note: note.trim() || null,
      status,
      accountId: isConcept ? null : accountId,
      details: {
        assetType,
        ticker: ticker.trim().toUpperCase() || undefined,
        purchaseDate: purchaseDate || undefined,
        units: units ? Number(units) : undefined,
        costPerUnit: costPerUnit ? Number(costPerUnit) : undefined,
        currentPricePerUnit: currentValue ? Number(currentValue) : undefined,
        currentValue: units && currentValue
          ? Number(units) * Number(currentValue)
          : currentValue
            ? Number(currentValue)
            : undefined,
        dividends: divs > 0 ? divs : undefined,
        strategy: strategy.trim() || undefined,
      },
    });
    if (ok) onClose();
  }

  async function handleHardDelete() {
    if (!existing) return;
    try {
      const res = await fetch(`${API_URL}/items/${existing.id}/hard`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setDeleteOpen(false);
      await onSaved();
      onClose();
    } catch {
      alert("Could not delete.");
    }
  }

  return (
    <>
      <ModalShell
        open={open}
        onClose={onClose}
        eyebrow={isConcept ? "Investment lesson" : "Investment"}
        title={
          existing
            ? "Update"
            : isConcept
              ? "Save an investing lesson"
              : "Track a holding"
        }
        tone="emerald"
        size="lg"
        footer={
          <>
            {existing && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ marginRight: "auto", color: "var(--warn)" }}
                onClick={() => setDeleteOpen(true)}
              >
                Delete forever
              </button>
            )}
            <Button variant="soft" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              tone="emerald"
              onClick={handle}
              disabled={saving || !title.trim()}
            >
              {saving ? "Saving…" : existing ? "Save" : "Add"}
            </Button>
          </>
        }
      >
        <form onSubmit={handle} className="modal-form">
          {/* Asset type */}
          <label className="field full">
            <span>Type</span>
            <Dropdown
              options={ASSET_TYPES}
              value={assetType}
              onChange={setAssetType}
              fullWidth
            />
          </label>

          {/* Title + ticker */}
          <div className="form-grid">
            <label className="field">
              <span>{isConcept ? "Lesson / concept" : "Asset name"}</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  isConcept
                    ? "e.g. Dollar-cost averaging"
                    : "e.g. Nifty 50, Reliance, Bitcoin"
                }
                autoFocus
              />
            </label>
            {!isConcept && (
              <label className="field">
                <span>Ticker / symbol (optional)</span>
                <input
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value.toUpperCase())}
                  placeholder="e.g. NIFTY50, RELIANCE, BTC"
                />
              </label>
            )}
          </div>

          {/* Status */}
          {!isConcept && (
            <label className="field full">
              <span>Status</span>
              <Dropdown
                options={STATUS_OPTIONS}
                value={status}
                onChange={setStatus}
                fullWidth
              />
            </label>
          )}

          {/* Cost basis — only for actual holdings */}
          {!isConcept && !isWatchlist && (
            <>
              <div className="form-grid">
                <label className="field">
                  <span>Purchase date</span>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Currency</span>
                  <Dropdown
                    options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                    value={currency}
                    onChange={setCurrency}
                    fullWidth
                  />
                </label>
              </div>

              <div className="form-grid">
                <label className="field">
                  <span>Units / shares</span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={units}
                    onChange={(e) => setUnits(e.target.value)}
                    placeholder="e.g. 10"
                  />
                </label>
                <label className="field">
                  <span>Cost per unit</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={costPerUnit}
                    onChange={(e) => setCostPerUnit(e.target.value)}
                    placeholder="e.g. 2450"
                  />
                </label>
              </div>

              <label className="field full">
                <span>
                  Total cost invested
                  {units && costPerUnit && (
                    <em
                      style={{
                        fontStyle: "normal",
                        color: "var(--muted)",
                        marginLeft: 8,
                      }}
                    >
                      Auto: {units} × {costPerUnit} ={" "}
                      {(Number(units) * Number(costPerUnit)).toLocaleString()}
                    </em>
                  )}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={
                    units && costPerUnit
                      ? (Number(units) * Number(costPerUnit)).toFixed(2)
                      : totalCost
                  }
                  onChange={(e) => setTotalCost(e.target.value)}
                  placeholder="0.00"
                  disabled={Boolean(units && costPerUnit)}
                />
              </label>

              {/* Current value + dividends */}
              <div className="form-grid">
                <label className="field">
                  <span>Current price per unit</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={currentValue}
                    onChange={(e) => setCurrentValue(e.target.value)}
                    placeholder="Today's price"
                  />
                  {units && currentValue && (
                    <small className="field-hint">
                      Total value: {(Number(units) * Number(currentValue)).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </small>
                  )}
                </label>
                <label className="field">
                  <span>Dividends received (total)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={dividends}
                    onChange={(e) => setDividends(e.target.value)}
                    placeholder="0"
                  />
                </label>
              </div>

              {/* P/L display */}
              {investedAmount > 0 && currentVal > 0 && (
                <div
                  className={`invest-pl ${pl >= 0 ? "positive" : "negative"}`}
                >
                  <span>P/L:</span>
                  <b>
                    {pl >= 0 ? "+" : ""}
                    {pl.toLocaleString(undefined, {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 0,
                    })}
                  </b>
                  {plPct && (
                    <em>
                      ({pl >= 0 ? "+" : ""}
                      {plPct}%)
                    </em>
                  )}
                  {divs > 0 && <small>incl. {divs.toLocaleString()} dividends</small>}
                </div>
              )}

              {/* Account */}
              <label className="field full">
                <span>Brokerage / account (optional)</span>
                <AccountPicker value={accountId} onChange={setAccountId} />
              </label>
            </>
          )}

          {/* Strategy / notes */}
          <label className="field full">
            <span>{isConcept ? "The lesson" : "Strategy / thesis"}</span>
            <textarea
              rows={3}
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
              placeholder={
                isConcept
                  ? "What did you learn? How does it change your approach?"
                  : "Why this asset? What's your plan?"
              }
            />
          </label>

          <label className="field full">
            <span>Notes</span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Anything else worth remembering."
            />
          </label>
          <label className="field"></label>
          {error && <p className="modal-error">{error}</p>}
        </form>
      </ModalShell>

      {deleteOpen && (
        <DeleteForeverPopover
          title="Delete this investment record?"
          onConfirm={handleHardDelete}
          onCancel={() => setDeleteOpen(false)}
        />
      )}
    </>
  );
}