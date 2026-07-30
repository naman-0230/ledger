import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../shared/Button";
import ModalShell from "../modals/ModalShell";

const API_URL = import.meta.env.VITE_API_URL;

function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export default function SpawnFromTemplateModal({ open, onClose, onSpawned }) {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [baseDate, setBaseDate] = useState(todayISO());
  const [spawning, setSpawning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch(`${API_URL}/templates`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setTemplates(data.templates ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [open]);

  async function spawn() {
    if (!selected) return;
    setSpawning(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/templates/${selected.id}/spawn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseDate }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      onSpawned?.(data.created);
      onClose();
    } catch {
      setError("Could not spawn tasks.");
    } finally {
      setSpawning(false);
    }
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Templates"
      title="Spawn tasks from a template"
      tone="ink"
      footer={
        <>
          <Button variant="soft" onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            onClick={spawn}
            disabled={!selected || spawning}
          >
            <Sparkles size={13} />
            {spawning
              ? "Creating…"
              : selected
                ? `Create ${selected.tasks.length} task${selected.tasks.length === 1 ? "" : "s"}`
                : "Pick a template"}
          </Button>
        </>
      }
    >
      {loading ? (
        <p className="detail-muted">Loading…</p>
      ) : templates.length === 0 ? (
        <div style={{ padding: "30px 0", textAlign: "center" }}>
          <p style={{ margin: 0 }}>No templates saved yet.</p>
          <p className="detail-muted" style={{ marginTop: 4 }}>
            Manage templates from the button on Plan.
          </p>
        </div>
      ) : (
        <>
          <div className="template-picker-list">
            {templates.map((t) => (
              <button
                key={t.id}
                className={`template-picker-row ${selected?.id === t.id ? "is-selected" : ""}`}
                onClick={() => setSelected(t)}
                type="button"
              >
                <div>
                  <strong>{t.name}</strong>
                  <small>
                    {t.tasks.length} task{t.tasks.length === 1 ? "" : "s"}
                  </small>
                </div>
                {selected?.id === t.id && (
                  <span className="template-picker-check">✓</span>
                )}
              </button>
            ))}
          </div>

          {selected && (
            <>
              <label className="field full" style={{ marginTop: 16 }}>
                <span>Start date (day 0)</span>
                <input
                  type="date"
                  value={baseDate}
                  onChange={(e) => setBaseDate(e.target.value)}
                />
                <small className="field-hint">
                  Tasks with day offset 0 use this date. Others offset from here.
                </small>
              </label>

              <div className="template-preview">
                <div className="template-preview-head">Preview</div>
                {selected.tasks.map((t, i) => (
                  <div key={i} className="template-preview-row">
                    <span className="template-preview-offset">
                      +{t.dayOffset ?? 0}d
                    </span>
                    <span>{t.title}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {error && <p className="modal-error">{error}</p>}
        </>
      )}
    </ModalShell>
  );
}