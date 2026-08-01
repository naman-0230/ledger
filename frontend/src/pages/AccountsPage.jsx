import { useEffect, useState } from "react";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import Button from "../components/shared/Button";
import Dropdown from "../components/shared/Dropdown";
import { CURRENCIES, DEFAULT_CURRENCY } from "../lib/constants";
import { formatMoney } from "../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;

const TYPE_OPTIONS = [
  { value: "cash", label: "Cash", hint: "Physical money" },
  { value: "checking", label: "Checking", hint: "Regular bank account" },
  { value: "savings", label: "Savings", hint: "Interest-bearing" },
  { value: "credit", label: "Credit card", hint: "Negative balance" },
  { value: "investment", label: "Investment", hint: "Brokerage, mutual funds" },
  { value: "other", label: "Other", hint: "Wallet, gift card, etc." },
];

const COLOR_OPTIONS = [
  { value: "ink", label: "Ink" }, { value: "blue", label: "Blue" },
  { value: "violet", label: "Violet" }, { value: "rose", label: "Rose" },
  { value: "amber", label: "Amber" }, { value: "emerald", label: "Emerald" },
  { value: "orange", label: "Orange" }, { value: "sky", label: "Sky" },
  { value: "slate", label: "Slate" }, { value: "pink", label: "Pink" },
  { value: "indigo", label: "Indigo" }, { value: "lime", label: "Lime" },
  { value: "cyan", label: "Cyan" }, { value: "purple", label: "Purple" },
  { value: "red", label: "Red" }, { value: "teal", label: "Teal" },
  { value: "acid", label: "Acid" },
];

export default function AccountsPage() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("cash");
  const [newColor, setNewColor] = useState("slate");
  const [newCurrency, setNewCurrency] = useState(DEFAULT_CURRENCY);
  const [newBalance, setNewBalance] = useState("0");

  async function load() {
    try {
      const res = await fetch(`${API_URL}/finance/accounts?archived=true&withBalance=true`, {
        cache: "no-store",
      });
      const data = await res.json();
      setAccounts(data.accounts ?? []);
    } catch {
      setError("Could not load accounts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createAccount() {
    if (!newName.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/finance/accounts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          type: newType,
          color: newColor,
          currency: newCurrency,
          openingBalance: newBalance,
        }),
      });
      if (!res.ok) throw new Error();
      setNewName("");
      setNewBalance("0");
      await load();
    } catch {
      setError("Could not create account.");
    } finally {
      setSaving(false);
    }
  }

  async function updateAccount(id, patch) {
    try {
      const res = await fetch(`${API_URL}/finance/accounts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error();
      await load();
    } catch {
      setError("Could not update.");
    }
  }

  async function deleteAccount(id) {
    if (!confirm("Delete this account? Transactions will keep working (just uncategorized).")) return;
    try {
      const res = await fetch(`${API_URL}/finance/accounts/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      await load();
    } catch {
      setError("Could not delete.");
    }
  }

  const active = accounts.filter((a) => !a.isArchived);
  const archived = accounts.filter((a) => a.isArchived);

  // Sum of current balances (only when same currency — otherwise show per-currency)
  const totalByCurrency = active.reduce((acc, a) => {
    const cur = a.currency;
    const bal = Number(a.currentBalance ?? a.openingBalance ?? 0);
    acc[cur] = (acc[cur] ?? 0) + bal;
    return acc;
  }, {});

  if (loading) return <div className="areas-page"><p>Loading…</p></div>;

  return (
    <main className="areas-page">
      <div className="areas-page-inner">
        <button
          type="button"
          className="detail-back"
          onClick={() => {
            if (window.history.length > 1) window.history.back();
            else window.location.href = "/";
          }}
        >
          <ArrowLeft size={15} /> Back
        </button>

        <header className="areas-header">
          <span className="eyebrow">Accounts</span>
          <h1>Where your money lives</h1>
          <p>
            Track balances across cash, bank accounts, credit cards, and investments. Balances auto-update from transactions.
          </p>
        </header>

        {/* Net worth summary */}
        {Object.keys(totalByCurrency).length > 0 && (
          <section className="accounts-networth">
            <div className="networth-head">
              <span className="eyebrow">Current net worth</span>
            </div>
            <div className="networth-values">
              {Object.entries(totalByCurrency).map(([cur, bal]) => (
                <div key={cur} className={`networth-value ${bal < 0 ? "negative" : ""}`}>
                  <b>{formatMoney(bal.toFixed(2), cur)}</b>
                  <small>{cur}</small>
                </div>
              ))}
            </div>
          </section>
        )}

        {error && <p className="modal-error">{error}</p>}

        <section className="areas-create">
          <h3>Add a new account</h3>
          <div className="accounts-create-form">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. HDFC Savings, Cash, Amex"
              maxLength={60}
            />
            <div style={{ minWidth: 150 }}>
              <Dropdown options={TYPE_OPTIONS} value={newType} onChange={setNewType} fullWidth />
            </div>
            <div style={{ minWidth: 120 }}>
              <Dropdown options={COLOR_OPTIONS} value={newColor} onChange={setNewColor} fullWidth />
            </div>
            <div style={{ minWidth: 100 }}>
              <Dropdown
                options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                value={newCurrency}
                onChange={setNewCurrency}
                fullWidth
              />
            </div>
            <input
              type="number"
              step="0.01"
              value={newBalance}
              onChange={(e) => setNewBalance(e.target.value)}
              placeholder="0.00"
              style={{ width: 130 }}
              title="Opening balance"
            />
            <Button variant="primary" onClick={createAccount} disabled={!newName.trim() || saving}>
              <Plus size={13} /> Add
            </Button>
          </div>
        </section>

        <section className="areas-list-section">
          <h3>Your accounts ({active.length})</h3>
          {active.length === 0 ? (
            <p className="detail-muted">Add your first account above.</p>
          ) : (
            <div className="accounts-list">
              {active.map((account) => (
                <AccountRow
                  key={account.id}
                  account={account}
                  onUpdate={(patch) => updateAccount(account.id, patch)}
                  onDelete={() => deleteAccount(account.id)}
                  onArchive={() => updateAccount(account.id, { isArchived: true })}
                />
              ))}
            </div>
          )}
        </section>

        {archived.length > 0 && (
          <section className="areas-list-section">
            <h3>Archived ({archived.length})</h3>
            <div className="accounts-list">
              {archived.map((account) => (
                <AccountRow
                  key={account.id}
                  account={account}
                  archived
                  onUpdate={(patch) => updateAccount(account.id, patch)}
                  onDelete={() => deleteAccount(account.id)}
                  onRestore={() => updateAccount(account.id, { isArchived: false })}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function AccountRow({ account, archived, onUpdate, onDelete, onArchive, onRestore }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(account.name);
  const [type, setType] = useState(account.type);
  const [color, setColor] = useState(account.color);
  const [openingBalance, setOpeningBalance] = useState(account.openingBalance);

  function save() {
    const patch = {};
    if (name !== account.name && name.trim()) patch.name = name.trim();
    if (type !== account.type) patch.type = type;
    if (color !== account.color) patch.color = color;
    if (Number(openingBalance) !== Number(account.openingBalance)) {
      patch.openingBalance = openingBalance;
    }
    if (Object.keys(patch).length > 0) onUpdate(patch);
    setEditing(false);
  }

  function cancel() {
    setName(account.name);
    setType(account.type);
    setColor(account.color);
    setOpeningBalance(account.openingBalance);
    setEditing(false);
  }

  const balance = Number(account.currentBalance ?? account.openingBalance ?? 0);
  const isNegative = balance < 0;

  if (editing) {
    return (
      <div className="account-row account-row-editing">
        <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <div style={{ minWidth: 130 }}>
          <Dropdown options={TYPE_OPTIONS} value={type} onChange={setType} fullWidth />
        </div>
        <div style={{ minWidth: 110 }}>
          <Dropdown options={COLOR_OPTIONS} value={color} onChange={setColor} fullWidth />
        </div>
        <input
          type="number"
          step="0.01"
          value={openingBalance}
          onChange={(e) => setOpeningBalance(e.target.value)}
          style={{ width: 120 }}
          title="Opening balance"
        />
        <Button variant="soft" size="sm" onClick={cancel}>Cancel</Button>
        <Button variant="primary" size="sm" onClick={save}>Save</Button>
      </div>
    );
  }

  return (
    <div className={`account-row ${archived ? "is-archived" : ""}`}>
      <span className={`area-dot tone-${account.color}-bg`} />
      <div className="account-info" onClick={() => !archived && setEditing(true)}>
        <strong>{account.name}</strong>
        <small>{account.type} · {account.currency}</small>
      </div>
      <div className={`account-balance ${isNegative ? "negative" : "positive"}`}>
        {formatMoney(balance.toFixed(2), account.currency)}
      </div>
      <div className="area-actions">
        {archived ? (
          <>
            <Button variant="soft" size="sm" onClick={onRestore}>Restore</Button>
            <button className="row-icon" onClick={onDelete}><Trash2 size={13} /></button>
          </>
        ) : (
          <>
            <button className="row-icon" onClick={() => setEditing(true)}>Edit</button>
            <button className="row-icon" onClick={onArchive}>Archive</button>
          </>
        )}
      </div>
    </div>
  );
}