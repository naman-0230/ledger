import { AlertTriangle, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { formatMoney } from "../../lib/utils";
import { DEFAULT_CURRENCY } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "../modals/ModalShell";
import ProgressBar from "../shared/ProgressBar";
import DeleteForeverPopover from "../shared/DeleteForeverPopover";

const API_URL = import.meta.env.VITE_API_URL;

export default function BudgetsView({ items }) {
    const [budgets, setBudgets] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [createOpen, setCreateOpen] = useState(false);
    const [editBudget, setEditBudget] = useState(null);
    const [error, setError] = useState("");

    async function load() {
        setLoading(true);
        try {
            const [budgetRes, catRes] = await Promise.all([
                fetch(`${API_URL}/finance/budgets?period=monthly`, { cache: "no-store" }),
                fetch(`${API_URL}/finance/categories`, { cache: "no-store" }),
            ]);
            const budgetData = await budgetRes.json();
            const catData = await catRes.json();
            setBudgets(budgetData.budgets ?? []);
            setCategories(catData.categories ?? []);
        } catch {
            setError("Could not load budgets.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        load();
    }, [items]);

    const [deleteId, setDeleteId] = useState(null);

    async function confirmDeleteBudget() {
        if (!deleteId) return;
        try {
            await fetch(`${API_URL}/finance/budgets/${deleteId}`, { method: "DELETE" });
            setDeleteId(null);
            await load();
        } catch {
            setError("Could not delete.");
        }
    }

    // Summary
    const totalBudgeted = budgets.reduce((s, b) => s + Number(b.amount), 0);
    const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);
    const overBudgetCount = budgets.filter((b) => b.percentUsed >= 100).length;
    const nearBudgetCount = budgets.filter(
        (b) => b.percentUsed >= 80 && b.percentUsed < 100,
    ).length;

    if (loading) {
        return <p className="detail-muted" style={{ padding: 40 }}>Loading budgets…</p>;
    }

    return (
        <div className="budgets-view">
            {/* Summary */}
            <div className="budgets-summary">
                <div className="budgets-summary-item">
                    <span>Total budgeted</span>
                    <b>{formatMoney(totalBudgeted.toFixed(2))}</b>
                </div>
                <div className="budgets-summary-item">
                    <span>Total spent</span>
                    <b className={totalSpent > totalBudgeted ? "negative" : ""}>
                        {formatMoney(totalSpent.toFixed(2))}
                    </b>
                </div>
                <div className="budgets-summary-item">
                    <span>Remaining</span>
                    <b className={totalBudgeted - totalSpent >= 0 ? "positive" : "negative"}>
                        {formatMoney(Math.abs(totalBudgeted - totalSpent).toFixed(2))}
                    </b>
                </div>
                <div className="budgets-summary-item">
                    <span>Status</span>
                    <b>
                        {overBudgetCount > 0 && (
                            <span className="budget-status-chip over">
                                {overBudgetCount} over
                            </span>
                        )}
                        {nearBudgetCount > 0 && (
                            <span className="budget-status-chip near">
                                {nearBudgetCount} near
                            </span>
                        )}
                        {overBudgetCount === 0 && nearBudgetCount === 0 && (
                            <span className="budget-status-chip ok">On track</span>
                        )}
                    </b>
                </div>
            </div>

            {/* Add button */}
            <div className="budgets-toolbar">
                <span className="detail-muted">
                    {budgets.length} budget{budgets.length === 1 ? "" : "s"} · this month
                </span>
                <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus size={12} /> Add budget
                </Button>
            </div>

            {error && <p className="modal-error">{error}</p>}

            {/* Budget cards */}
            {budgets.length === 0 ? (
                <div className="budgets-empty">
                    <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
                        No budgets set yet.
                    </p>
                    <p className="detail-muted" style={{ marginTop: 4 }}>
                        Set a monthly limit per category to see how you're tracking.
                    </p>
                </div>
            ) : (
                <div className="budgets-grid">
                    {budgets.map((b) => {
                        const tone =
                            b.percentUsed >= 100
                                ? "over"
                                : b.percentUsed >= 80
                                    ? "near"
                                    : b.percentUsed >= 50
                                        ? "mid"
                                        : "ok";
                        return (
                            <div key={b.id} className={`budget-card budget-${tone}`}>
                                <div className="budget-card-head">
                                    <div className="budget-card-cat">
                                        <span className={`area-dot tone-${b.categoryColor ?? "slate"}-bg`} />
                                        <strong>{b.categoryName ?? "Unknown"}</strong>
                                    </div>
                                    <div className="budget-card-actions">
                                        <button
                                            className="row-icon"
                                            onClick={() => setEditBudget(b)}
                                            title="Edit"
                                        >
                                            <Pencil size={12} />
                                        </button>
                                        =<button
                                            className="row-icon"
                                            onClick={() => setDeleteId(b.id)}
                                            title="Delete"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                </div>

                                <div className="budget-card-amounts">
                                    <span className="budget-spent">
                                        {formatMoney(b.spent.toFixed(2), b.currency)}
                                    </span>
                                    <span className="budget-limit">
                                        of {formatMoney(Number(b.amount).toFixed(2), b.currency)}
                                    </span>
                                </div>

                                <ProgressBar
                                    value={Math.min(100, b.percentUsed)}
                                    tone={
                                        b.percentUsed >= 100
                                            ? "warm"
                                            : b.percentUsed >= 80
                                                ? "warm"
                                                : "acid"
                                    }
                                    showLabel
                                />

                                {b.percentUsed >= 100 && (
                                    <div className="budget-over-msg">
                                        <AlertTriangle size={11} />
                                        Over by{" "}
                                        {formatMoney(
                                            (b.spent - Number(b.amount)).toFixed(2),
                                            b.currency,
                                        )}
                                    </div>
                                )}

                                <div className="budget-card-meta">
                                    <span>{b.period}</span>
                                    {b.rollover && <span>· rollover</span>}
                                    <span>
                                        · {formatMoney(b.remaining.toFixed(2), b.currency)} left
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Create / Edit modal */}
            {(createOpen || editBudget) && (
                <BudgetModal
                    existing={editBudget}
                    categories={categories}
                    existingBudgets={budgets}
                    onClose={() => {
                        setCreateOpen(false);
                        setEditBudget(null);
                    }}
                    onSaved={async () => {
                        setCreateOpen(false);
                        setEditBudget(null);
                        await load();
                    }}
                />
            )}
            {deleteId && (
                <DeleteForeverPopover
                    title="Delete this budget?"
                    message="The budget limit will be removed. Your transactions aren't affected."
                    onConfirm={confirmDeleteBudget}
                    onCancel={() => setDeleteId(null)}
                />
            )}
        </div>
    );
}

// ─── Budget create/edit modal ──────────────────────────

function BudgetModal({ existing, categories, existingBudgets, onClose, onSaved }) {
    const [categoryId, setCategoryId] = useState(
        existing ? String(existing.categoryId) : "",
    );
    const [amount, setAmount] = useState(existing ? existing.amount : "");
    const [currency, setCurrency] = useState(existing?.currency ?? DEFAULT_CURRENCY);
    const [period, setPeriod] = useState(existing?.period ?? "monthly");
    const [rollover, setRollover] = useState(existing?.rollover ?? false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    // Only show expense categories that don't already have a budget
    const availableCategories = categories.filter((c) => {
        if (c.isIncome || c.isArchived) return false;
        if (existing && c.id === existing.categoryId) return true;
        return !existingBudgets.some(
            (b) => b.categoryId === c.id && b.period === period,
        );
    });

    const catOptions = [
        { value: "", label: "Select category…" },
        ...availableCategories.map((c) => ({
            value: String(c.id),
            label: c.name,
        })),
    ];

    async function save() {
        if (!categoryId || !amount) return;
        setSaving(true);
        setError("");

        try {
            const url = existing
                ? `${API_URL}/finance/budgets/${existing.id}`
                : `${API_URL}/finance/budgets`;
            const method = existing ? "PATCH" : "POST";
            const body = {
                categoryId: Number(categoryId),
                amount: Number(amount),
                currency,
                period,
                rollover,
            };

            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });

            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error ?? "Failed.");
            }

            await onSaved();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <ModalShell
            open={true}
            onClose={onClose}
            eyebrow={existing ? "Edit budget" : "New budget"}
            title="Set a spending limit"
            tone="emerald"
            footer={
                <>
                    <Button variant="soft" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button
                        variant="primary"
                        tone="emerald"
                        onClick={save}
                        disabled={saving || !categoryId || !amount}
                    >
                        {saving ? "Saving…" : existing ? "Update" : "Create budget"}
                    </Button>
                </>
            }
        >
            <div className="modal-form">
                <label className="field full">
                    <span>Category</span>
                    <Dropdown
                        options={catOptions}
                        value={categoryId}
                        onChange={setCategoryId}
                        fullWidth
                        disabled={Boolean(existing)}
                    />
                    {existing && (
                        <small className="field-hint">
                            Category can't be changed. Delete and recreate to pick a different one.
                        </small>
                    )}
                </label>

                <div className="form-grid">
                    <label className="field">
                        <span>Budget amount</span>
                        <input
                            type="number"
                            step="0.01"
                            min="1"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            placeholder="e.g. 5000"
                            autoFocus
                        />
                    </label>
                    <label className="field">
                        <span>Period</span>
                        <Dropdown
                            options={[
                                { value: "monthly", label: "Monthly" },
                                { value: "yearly", label: "Yearly" },
                            ]}
                            value={period}
                            onChange={setPeriod}
                            fullWidth
                        />
                    </label>
                </div>

                <label className="pin-line">
                    <input
                        type="checkbox"
                        checked={rollover}
                        onChange={(e) => setRollover(e.target.checked)}
                    />
                    <span>
                        Roll over unused amount to next period
                        <small style={{ display: "block", color: "var(--muted)", marginTop: 2 }}>
                            If you budget ₹5000 and spend ₹4000, the extra ₹1000 carries over.
                        </small>
                    </span>
                </label>

                {error && <p className="modal-error">{error}</p>}
            </div>
        </ModalShell>
    );
}