import { Check, Pencil, Plus, Target, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { dateDistance, displayDate, formatMoney } from "../../lib/utils";
import { DEFAULT_CURRENCY } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import AccountPicker from "../shared/AccountPicker";
import DeleteForeverPopover from "../shared/DeleteForeverPopover";
import ModalShell from "../modals/ModalShell";
import ProgressBar from "../shared/ProgressBar";

const API_URL = import.meta.env.VITE_API_URL;

export default function FinanceGoalsView({ items }) {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editGoal, setEditGoal] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    try {
      const res = await fetch(`${API_URL}/finance/goals`, { cache: "no-store" });
      const data = await res.json();
      setGoals(data.goals ?? []);
    } catch {
      setError("Could not load goals.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [items]);

  async function confirmDelete() {
    if (!deleteId) return;
    try {
      await fetch(`${API_URL}/finance/goals/${deleteId}`, { method: "DELETE" });
      setDeleteId(null);
      await load();
    } catch {
      setError("Could not delete.");
    }
  }

  async function toggleStatus(goal, newStatus) {
    try {
      await fetch(`${API_URL}/finance/goals/${goal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      await load();
    } catch {}
  }

  const active = goals.filter((g) => g.status === "active");
  const achieved = goals.filter((g) => g.status === "achieved");
  const other = goals.filter((g) => g.status === "paused" || g.status === "dropped");

  if (loading) return <p className="detail-muted" style={{ padding: 40 }}>Loading…</p>;

  return (
    <div className="fgoals-view">
      <div className="fgoals-toolbar">
        <span className="detail-muted">
          {goals.length} goal{goals.length === 1 ? "" : "s"}
        </span>
        <Button variant="primary" size="sm" onClick={() => { setEditGoal(null); setModalOpen(true); }}>
          <Plus size={12} /> New financial goal
        </Button>
      </div>

      {error && <p className="modal-error">{error}</p>}

      {goals.length === 0 ? (
        <div className="fgoals-empty">
          <Target size={28} />
          <p style={{ margin: "12px 0 4px", fontWeight: 600 }}>No financial goals yet.</p>
          <p className="detail-muted">
            "Save ₹1L emergency fund" or "Pay off credit card" — track progress toward any money target.
          </p>
        </div>
      ) : (
        <>
          {active.length > 0 && (
            <GoalSection label="Active" goals={active} onEdit={(g) => { setEditGoal(g); setModalOpen(true); }} onDelete={setDeleteId} onToggle={toggleStatus} />
          )}
          {achieved.length > 0 && (
            <GoalSection label="Achieved 🎉" goals={achieved} onEdit={(g) => { setEditGoal(g); setModalOpen(true); }} onDelete={setDeleteId} onToggle={toggleStatus} />
          )}
          {other.length > 0 && (
            <GoalSection label="Paused / Dropped" goals={other} onEdit={(g) => { setEditGoal(g); setModalOpen(true); }} onDelete={setDeleteId} onToggle={toggleStatus} muted />
          )}
        </>
      )}

      {modalOpen && (
        <FinanceGoalModal
          existing={editGoal}
          onClose={() => { setModalOpen(false); setEditGoal(null); }}
          onSaved={async () => { setModalOpen(false); setEditGoal(null); await load(); }}
        />
      )}

      {deleteId && (
        <DeleteForeverPopover
          title="Delete this financial goal?"
          message="Progress history will be lost."
          onConfirm={confirmDelete}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </div>
  );
}

// ─── Goal section ──────────────────────────

function GoalSection({ label, goals, onEdit, onDelete, onToggle, muted }) {
  return (
    <div className={`fgoals-section ${muted ? "is-muted" : ""}`}>
      <h3 className="fgoals-section-label">{label}</h3>
      <div className="fgoals-grid">
        {goals.map((goal) => (
          <GoalCard key={goal.id} goal={goal} onEdit={onEdit} onDelete={onDelete} onToggle={onToggle} />
        ))}
      </div>
    </div>
  );
}

// ─── Goal card ──────────────────────────

function GoalCard({ goal, onEdit, onDelete, onToggle }) {
  const pct = goal.percentComplete ?? 0;
  const daysLeft = goal.deadline ? dateDistance(goal.deadline) : null;
  const isAchieved = goal.status === "achieved" || pct >= 100;
  const tone = isAchieved ? "emerald" : pct >= 75 ? "sky" : pct >= 50 ? "amber" : "ink";

  return (
    <div className={`fgoal-card ${isAchieved ? "is-achieved" : ""}`}>
      <div className="fgoal-card-head">
        <Target size={15} className={`tone-${tone}-fg`} />
        <strong>{goal.title}</strong>
        <div className="fgoal-card-actions">
          <button className="row-icon" onClick={() => onEdit(goal)}><Pencil size={11} /></button>
          <button className="row-icon" onClick={() => onDelete(goal.id)}><Trash2 size={11} /></button>
        </div>
      </div>

      <div className="fgoal-amounts">
        <span className="fgoal-current">{formatMoney(Number(goal.currentAmount).toFixed(2), goal.currency)}</span>
        <span className="fgoal-target">of {formatMoney(Number(goal.targetAmount).toFixed(2), goal.currency)}</span>
      </div>

      <ProgressBar value={Math.min(100, pct)} tone={isAchieved ? "success" : pct >= 75 ? "acid" : "ink"} showLabel />

      <div className="fgoal-meta">
        {goal.accountName && <span>📊 {goal.accountName}</span>}
        {daysLeft !== null && (
          <span>{daysLeft >= 0 ? `${daysLeft}d left` : `${Math.abs(daysLeft)}d past`}</span>
        )}
        {goal.deadline && <span>{displayDate(goal.deadline)}</span>}
      </div>

      {goal.milestones.length > 0 && (
        <div className="fgoal-milestones">
          {goal.milestones.slice(0, 3).map((m, i) => (
            <span key={i} className={`fgoal-ms ${m.done ? "done" : ""}`}>
              {m.done ? <Check size={9} /> : "○"} {m.text}
            </span>
          ))}
          {goal.milestones.length > 3 && (
            <span className="fgoal-ms-more">+{goal.milestones.length - 3} more</span>
          )}
        </div>
      )}

      {!isAchieved && goal.status === "active" && pct >= 100 && (
        <button className="fgoal-achieve-btn" onClick={() => onToggle(goal, "achieved")}>
          🎉 Mark as achieved
        </button>
      )}
    </div>
  );
}

// ─── Create/Edit modal ──────────────────────────

function FinanceGoalModal({ existing, onClose, onSaved }) {
  const [title, setTitle] = useState(existing?.title ?? "");
  const [targetAmount, setTargetAmount] = useState(existing?.targetAmount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? DEFAULT_CURRENCY);
  const [deadline, setDeadline] = useState(existing?.deadline ?? "");
  const [accountId, setAccountId] = useState(existing?.accountId ?? null);
  const [currentAmount, setCurrentAmount] = useState(existing?.currentAmount ?? "0");
  const [note, setNote] = useState(existing?.note ?? "");
  const [status, setStatus] = useState(existing?.status ?? "active");
  const [milestones, setMilestones] = useState(existing?.milestones ?? []);
  const [newMs, setNewMs] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function addMilestone() {
    if (!newMs.trim()) return;
    setMilestones([...milestones, { text: newMs.trim(), done: false }]);
    setNewMs("");
  }

  async function save() {
    if (!title.trim() || !targetAmount) return;
    setSaving(true);
    setError("");
    try {
      const url = existing ? `${API_URL}/finance/goals/${existing.id}` : `${API_URL}/finance/goals`;
      const method = existing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          targetAmount: Number(targetAmount),
          currency,
          deadline: deadline || null,
          accountId,
          currentAmount: accountId ? undefined : Number(currentAmount),
          note: note.trim() || null,
          status,
          milestones,
        }),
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
      eyebrow={existing ? "Edit goal" : "New financial goal"}
      title="A money target to work toward"
      tone="emerald"
      size="lg"
      footer={
        <>
          <Button variant="soft" onClick={onClose}>Cancel</Button>
          <Button variant="primary" tone="emerald" onClick={save} disabled={saving || !title.trim() || !targetAmount}>
            {saving ? "Saving…" : existing ? "Update" : "Create goal"}
          </Button>
        </>
      }
    >
      <div className="modal-form">
        <label className="field full">
          <span>Goal</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Emergency fund, Pay off credit card" autoFocus />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Target amount</span>
            <div className="amount-input">
              <Dropdown options={["INR", "USD", "EUR", "GBP"].map((c) => ({ value: c, label: c }))} value={currency} onChange={setCurrency} size="sm" />
              <input type="number" step="0.01" min="1" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} placeholder="e.g. 100000" />
            </div>
          </label>
          <label className="field">
            <span>Deadline (optional)</span>
            <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </label>
        </div>

        <label className="field full">
          <span>Link to account (optional — auto-tracks balance)</span>
          <AccountPicker value={accountId} onChange={setAccountId} />
          <small className="field-hint">
            {accountId ? "Progress auto-computed from account balance. Manual amount below is ignored." : "Or enter current progress manually below."}
          </small>
        </label>

        {!accountId && (
          <label className="field full">
            <span>Current amount saved</span>
            <input type="number" step="0.01" min="0" value={currentAmount} onChange={(e) => setCurrentAmount(e.target.value)} placeholder="0" />
          </label>
        )}

        {existing && (
          <label className="field full">
            <span>Status</span>
            <Dropdown
              options={[
                { value: "active", label: "Active" },
                { value: "achieved", label: "Achieved" },
                { value: "paused", label: "Paused" },
                { value: "dropped", label: "Dropped" },
              ]}
              value={status}
              onChange={setStatus}
              fullWidth
            />
          </label>
        )}

        <div className="field full">
          <span>Milestones (optional)</span>
          <div className="milestone-list fgoal-milestones-edit">
            {milestones.map((m, i) => (
              <div key={i} className="milestone-row">
                <input type="checkbox" checked={m.done} onChange={() => setMilestones(milestones.map((x, j) => j === i ? { ...x, done: !x.done } : x))} />
                <input type="text" value={m.text} onChange={(e) => setMilestones(milestones.map((x, j) => j === i ? { ...x, text: e.target.value } : x))} />
                <button type="button" className="row-icon" onClick={() => setMilestones(milestones.filter((_, j) => j !== i))}><Trash2 size={12} /></button>
              </div>
            ))}
            <div className="milestone-add">
              <input value={newMs} onChange={(e) => setNewMs(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addMilestone(); } }} placeholder="e.g. Save first ₹25,000" />
              <button type="button" className="row-icon active" onClick={addMilestone}><Plus size={12} /></button>
            </div>
          </div>
        </div>

        <label className="field full">
          <span>Note (optional)</span>
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why this goal matters…" />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </div>
    </ModalShell>
  );
}