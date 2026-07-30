import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../shared/Button";
import ModalShell from "../modals/ModalShell";

const API_URL = import.meta.env.VITE_API_URL;

export default function TemplatesModal({ open, onClose, onChanged }) {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // template being edited, or "new"
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/templates`, { cache: "no-store" });
      const data = await res.json();
      setTemplates(data.templates ?? []);
    } catch {
      setError("Could not load templates.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) load();
  }, [open]);

  async function deleteTemplate(id) {
    if (!confirm("Delete this template? Tasks previously spawned from it aren't affected."))
      return;
    try {
      await fetch(`${API_URL}/templates/${id}`, { method: "DELETE" });
      await load();
      onChanged?.();
    } catch {
      setError("Could not delete.");
    }
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Task templates"
      title="Reusable task sets"
      tone="ink"
      size="lg"
      footer={
        <>
          <Button variant="soft" onClick={onClose}>Close</Button>
          {!editing && (
            <Button variant="primary" onClick={() => setEditing("new")}>
              <Plus size={13} /> New template
            </Button>
          )}
        </>
      }
    >
      {editing ? (
        <TemplateEditor
          template={editing === "new" ? null : editing}
          onCancel={() => setEditing(null)}
          onSaved={async () => {
            await load();
            setEditing(null);
            onChanged?.();
          }}
        />
      ) : (
        <>
          <p className="detail-muted" style={{ marginTop: 0 }}>
            Save recurring task bundles (like a weekly-review checklist), then spawn them
            anytime with one click. Each task can have a day offset (day 0 = today, day 1 = tomorrow).
          </p>

          {error && <p className="modal-error">{error}</p>}

          {loading ? (
            <p className="detail-muted">Loading…</p>
          ) : templates.length === 0 ? (
            <div style={{ padding: "30px 0", textAlign: "center" }}>
              <p style={{ margin: 0 }}>No templates yet.</p>
              <p className="detail-muted" style={{ marginTop: 4 }}>
                Click "New template" below to save your first bundle.
              </p>
            </div>
          ) : (
            <div className="template-list">
              {templates.map((t) => (
                <div key={t.id} className="template-row">
                  <div className="template-row-body">
                    <strong>{t.name}</strong>
                    {t.description && <p>{t.description}</p>}
                    <small>
                      {t.tasks.length} task{t.tasks.length === 1 ? "" : "s"}
                    </small>
                  </div>
                  <div className="template-row-actions">
                    <button
                      className="row-icon"
                      onClick={() => setEditing(t)}
                      aria-label="Edit"
                    >
                      Edit
                    </button>
                    <button
                      className="row-icon"
                      onClick={() => deleteTemplate(t.id)}
                      aria-label="Delete"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </ModalShell>
  );
}

// ─── TemplateEditor ──────────────────────────

function TemplateEditor({ template, onCancel, onSaved }) {
  const [name, setName] = useState(template?.name ?? "");
  const [description, setDescription] = useState(template?.description ?? "");
  const [tasks, setTasks] = useState(
    template?.tasks?.length
      ? template.tasks
      : [{ title: "", priority: "normal", timeOfDay: "anytime", dayOffset: 0, tags: [] }],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function addTaskRow() {
    setTasks([
      ...tasks,
      { title: "", priority: "normal", timeOfDay: "anytime", dayOffset: 0, tags: [] },
    ]);
  }
  function updateTask(idx, patch) {
    setTasks(tasks.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  }
  function removeTask(idx) {
    setTasks(tasks.filter((_, i) => i !== idx));
  }

  async function save() {
    if (!name.trim()) return;
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        tasks: tasks.filter((t) => t.title.trim().length > 0),
      };
      const url = template ? `${API_URL}/templates/${template.id}` : `${API_URL}/templates`;
      const method = template ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error();
      onSaved();
    } catch {
      setError("Could not save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="template-editor">
      <label className="field full">
        <span>Template name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Weekly review, Monday routine"
          autoFocus
        />
      </label>

      <label className="field full">
        <span>Description (optional)</span>
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="When you use this, what's the situation?"
        />
      </label>

      <div className="field full">
        <span>Tasks in this template</span>
        <div className="template-task-list">
          {tasks.map((t, i) => (
            <div key={i} className="template-task-row">
              <input
                type="text"
                value={t.title}
                onChange={(e) => updateTask(i, { title: e.target.value })}
                placeholder="Task title…"
                className="template-task-title"
              />
              <input
                type="number"
                min="-30"
                max="365"
                value={t.dayOffset ?? 0}
                onChange={(e) => updateTask(i, { dayOffset: Number(e.target.value) })}
                className="template-task-offset"
                title="Days from spawn date (0 = today, 1 = tomorrow, -1 = yesterday)"
              />
              <button
                type="button"
                className="row-icon"
                onClick={() => removeTask(i)}
                aria-label="Remove"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addTaskRow}
            className="template-add-task-btn"
          >
            <Plus size={12} /> Add task
          </button>
        </div>
        <small className="field-hint">
          Day offset: 0 = day you spawn, 1 = next day, 7 = a week later. Handy for multi-day setups.
        </small>
      </div>

      {error && <p className="modal-error">{error}</p>}

      <div className="template-editor-actions">
        <Button variant="soft" onClick={onCancel}>Cancel</Button>
        <Button
          variant="primary"
          onClick={save}
          disabled={saving || !name.trim() || tasks.filter((t) => t.title.trim()).length === 0}
        >
          {saving ? "Saving…" : template ? "Save changes" : "Create template"}
        </Button>
      </div>
    </div>
  );
}