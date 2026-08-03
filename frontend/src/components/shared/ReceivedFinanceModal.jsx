import { CheckCircle2, DollarSign, X } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "./Button";
import Dropdown from "./Dropdown";
import { todayISO } from "../../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;

/**
 * Prompted when user marks a wishlist item as "received."
 *
 * Two paths:
 *   - Skip: just mark item received (no finance impact)
 *   - Create expense: pre-fill amount + let user pick account & category
 *
 * Props:
 * - item: the wishlist item being marked received
 * - onClose: called on cancel or after successful save
 * - onSkip: called when user picks "just mark received" (no finance entry)
 * - onCreated: called after finance transaction created (parent should refresh)
 */
export default function ReceivedFinanceModal({ item, onClose, onSkip, onCreated }) {
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [amount, setAmount] = useState(item.amount?.toString() ?? "");
  const [currency, setCurrency] = useState(item.currency ?? "INR");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [note, setNote] = useState(`Wishlist purchase: ${item.title}`);
  const [dueDate, setDueDate] = useState(todayISO());

  // Load accounts + categories
  useEffect(() => {
    async function fetchWithFallback(paths) {
      for (const path of paths) {
        try {
          const res = await fetch(`${API_URL}${path}`, { cache: "no-store" });
          if (res.ok) {
            const data = await res.json();
            return data;
          }
        } catch {}
      }
      return null;
    }

    async function load() {
      // Try both common endpoint styles
      const [accData, catData] = await Promise.all([
        fetchWithFallback(["/finance-accounts", "/finance/accounts"]),
        fetchWithFallback(["/finance-categories", "/finance/categories"]),
      ]);

      // Handle multiple possible response shapes
      const accs =
        accData?.accounts ??
        accData?.items ??
        (Array.isArray(accData) ? accData : []);
      const cats =
        catData?.categories ??
        catData?.items ??
        (Array.isArray(catData) ? catData : []);

      const validAccs = accs.filter((a) => !a.is_archived && !a.isArchived);
      const validCats = cats
        .filter((c) => !c.is_archived && !c.isArchived)
        .filter((c) => !c.is_income && !c.isIncome); // expense categories only

      setAccounts(validAccs);
      setCategories(validCats);

      if (validAccs.length === 0) {
        setError(
          "No finance accounts found. Add one via More → Accounts first.",
        );
      }

      // Pre-select first account
      if (validAccs.length > 0) {
        setAccountId(String(validAccs[0].id));
      }

      setLoading(false);
    }

    load();
  }, []);

  async function handleCreate() {
    if (!amount || Number(amount) <= 0) {
      setError("Please enter a valid amount.");
      return;
    }
    setSaving(true);
    setError("");

    try {
      const res = await fetch(`${API_URL}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "finance",
          type: "expense",
          title: item.title,
          amount: Number(amount),
          currency,
          dueDate,
          note: note.trim() || undefined,
          accountId: accountId ? Number(accountId) : null,
          categoryId: categoryId ? Number(categoryId) : null,
          status: "active",
          details: {
            fromWishlist: true,
            wishlistItemId: item.id,
          },
        }),
      });
      if (!res.ok) throw new Error();
      onCreated?.();
      onClose?.();
    } catch {
      setError("Could not create transaction.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="entry-modal modal-sm modal-tone-orange">
        <header className="modal-head modal-head-orange">
          <div className="modal-tone-accent tone-orange-bg" />
          <div>
            <span className="eyebrow">You got it!</span>
            <h2>Track this purchase?</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </header>

        <div className="modal-body">
          <p className="received-modal-intro">
            <strong>{item.title}</strong> has been marked as received. Want to log it
            as a finance expense too?
          </p>

          {loading ? (
            <p className="detail-muted">Loading accounts…</p>
          ) : (
            <form className="modal-form">
              <div className="form-grid">
                <label className="field">
                  <span>Amount</span>
                  <input
                    type="number"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Date</span>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </label>
              </div>

              <label className="field full">
                <span>Account</span>
                <Dropdown
                  options={[
                    { value: "", label: accounts.length === 0 ? "— No accounts available —" : "— Select account —" },
                    ...accounts.map((a) => ({
                      value: String(a.id),
                      label: a.name,
                    })),
                  ]}
                  value={accountId}
                  onChange={setAccountId}
                  fullWidth
                  disabled={accounts.length === 0}
                />
              </label>

              <label className="field full">
                <span>Category</span>
                <Dropdown
                  options={[
                    { value: "", label: categories.length === 0 ? "— No categories available —" : "— Select category —" },
                    ...categories.map((c) => ({
                      value: String(c.id),
                      label: c.name,
                    })),
                  ]}
                  value={categoryId}
                  onChange={setCategoryId}
                  fullWidth
                  disabled={categories.length === 0}
                />
              </label>

              <label className="field full">
                <span>Note</span>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>

              {error && <p className="modal-error">{error}</p>}
            </form>
          )}
        </div>

        <footer className="modal-actions received-modal-actions">
          <Button variant="soft" type="button" onClick={onSkip}>
            Skip — just mark received
          </Button>
          <Button
            variant="primary"
            tone="orange"
            onClick={handleCreate}
            disabled={saving || loading || !amount}
          >
            <DollarSign size={13} /> {saving ? "Creating…" : "Create expense"}
          </Button>
        </footer>
      </div>
    </div>
  );
}