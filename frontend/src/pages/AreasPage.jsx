import { useEffect, useState } from "react";
import { ArrowLeft, GripVertical, Plus, Trash2 } from "lucide-react";
import Button from "../components/shared/Button";
import Dropdown from "../components/shared/Dropdown";

const API_URL = import.meta.env.VITE_API_URL;

const COLOR_OPTIONS = [
  { value: "ink", label: "Ink (dark)" },
  { value: "blue", label: "Blue" },
  { value: "violet", label: "Violet" },
  { value: "rose", label: "Rose" },
  { value: "amber", label: "Amber" },
  { value: "emerald", label: "Emerald" },
  { value: "orange", label: "Orange" },
  { value: "sky", label: "Sky" },
  { value: "slate", label: "Slate" },
  { value: "pink", label: "Pink" },
  { value: "indigo", label: "Indigo" },
  { value: "lime", label: "Lime" },
  { value: "cyan", label: "Cyan" },
  { value: "purple", label: "Purple" },
  { value: "red", label: "Red" },
  { value: "teal", label: "Teal" },
  { value: "acid", label: "Acid" },
];

export default function AreasPage() {
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("slate");

  async function loadAreas() {
    try {
      const res = await fetch(`${API_URL}/areas?archived=true`, { cache: "no-store" });
      const data = await res.json();
      setAreas(data.areas ?? []);
    } catch {
      setError("Could not load areas.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAreas();
  }, []);

  async function createArea() {
    if (!newName.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/areas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim(), color: newColor }),
      });
      if (!res.ok) throw new Error();
      setNewName("");
      setNewColor("slate");
      await loadAreas();
    } catch {
      setError("Could not create area.");
    } finally {
      setSaving(false);
    }
  }

  async function updateArea(id, patch) {
    try {
      const res = await fetch(`${API_URL}/areas/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error();
      await loadAreas();
    } catch {
      setError("Could not update area.");
    }
  }

  async function deleteArea(id) {
    if (!confirm("Delete this area? Items using it will keep working (just uncategorized).")) return;
    try {
      const res = await fetch(`${API_URL}/areas/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      await loadAreas();
    } catch {
      setError("Could not delete area.");
    }
  }

  const active = areas.filter((a) => !a.isArchived);
  const archived = areas.filter((a) => a.isArchived);

  if (loading) {
    return <div className="areas-page"><p>Loading…</p></div>;
  }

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
          <span className="eyebrow">Life areas</span>
          <h1>Organize by what matters</h1>
          <p>
            Areas tag your goals, tasks, and habits so you can see where your time is
            actually going. Optional — nothing requires an area.
          </p>
        </header>

        {error && <p className="modal-error">{error}</p>}

        {/* Create new */}
        <section className="areas-create">
          <h3>Add a new area</h3>
          <div className="areas-create-form">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") createArea();
              }}
              placeholder="e.g. Fitness, Side projects, Volunteer work"
              maxLength={60}
            />
            <div style={{ minWidth: 180 }}>
              <Dropdown
                options={COLOR_OPTIONS}
                value={newColor}
                onChange={setNewColor}
                fullWidth
              />
            </div>
            <Button
              variant="primary"
              onClick={createArea}
              disabled={!newName.trim() || saving}
            >
              <Plus size={13} /> Add
            </Button>
          </div>
        </section>

        {/* Active areas list */}
        <section className="areas-list-section">
          <h3>Your areas ({active.length})</h3>
          {active.length === 0 ? (
            <p className="detail-muted">No areas yet. Add one above.</p>
          ) : (
            <div className="areas-list">
              {active.map((area) => (
                <AreaRow
                  key={area.id}
                  area={area}
                  onUpdate={(patch) => updateArea(area.id, patch)}
                  onDelete={() => deleteArea(area.id)}
                  onArchive={() => updateArea(area.id, { isArchived: true })}
                />
              ))}
            </div>
          )}
        </section>

        {/* Archived */}
        {archived.length > 0 && (
          <section className="areas-list-section">
            <h3>Archived ({archived.length})</h3>
            <div className="areas-list">
              {archived.map((area) => (
                <AreaRow
                  key={area.id}
                  area={area}
                  archived
                  onUpdate={(patch) => updateArea(area.id, patch)}
                  onDelete={() => deleteArea(area.id)}
                  onRestore={() => updateArea(area.id, { isArchived: false })}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

// ─── AreaRow ──────────────────────────

function AreaRow({ area, archived, onUpdate, onDelete, onArchive, onRestore }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(area.name);
  const [color, setColor] = useState(area.color);

  function save() {
    if (name.trim() && (name !== area.name || color !== area.color)) {
      onUpdate({ name: name.trim(), color });
    }
    setEditing(false);
  }

  function cancel() {
    setName(area.name);
    setColor(area.color);
    setEditing(false);
  }

  if (editing) {
    return (
      <div className="area-row area-row-editing">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") cancel();
          }}
          autoFocus
        />
        <div style={{ minWidth: 160 }}>
          <Dropdown
            options={COLOR_OPTIONS}
            value={color}
            onChange={setColor}
            fullWidth
          />
        </div>
        <Button variant="soft" size="sm" onClick={cancel}>Cancel</Button>
        <Button variant="primary" size="sm" onClick={save}>Save</Button>
      </div>
    );
  }

  return (
    <div className={`area-row ${archived ? "is-archived" : ""}`}>
      <span className={`area-dot tone-${area.color}-bg`} />
      <span className="area-name" onClick={() => !archived && setEditing(true)}>
        {area.name}
      </span>
      <div className="area-actions">
        {archived ? (
          <>
            <Button variant="soft" size="sm" onClick={onRestore}>Restore</Button>
            <button className="row-icon" onClick={onDelete} aria-label="Delete forever">
              <Trash2 size={13} />
            </button>
          </>
        ) : (
          <>
            <button className="row-icon" onClick={() => setEditing(true)} aria-label="Edit">
              Edit
            </button>
            <button className="row-icon" onClick={onArchive} aria-label="Archive">
              Archive
            </button>
          </>
        )}
      </div>
    </div>
  );
}