import { useEffect, useState } from "react";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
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

const TYPE_OPTIONS = [
  { value: "expense", label: "Expense", hint: "Money going out" },
  { value: "income", label: "Income", hint: "Money coming in" },
];

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("slate");
  const [newType, setNewType] = useState("expense");

  async function load() {
    try {
      const res = await fetch(`${API_URL}/finance/categories?archived=true`, { cache: "no-store" });
      const data = await res.json();
      setCategories(data.categories ?? []);
    } catch {
      setError("Could not load categories.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createCategory() {
    if (!newName.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/finance/categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          color: newColor,
          isIncome: newType === "income",
        }),
      });
      if (!res.ok) throw new Error();
      setNewName("");
      setNewColor("slate");
      setNewType("expense");
      await load();
    } catch {
      setError("Could not create category.");
    } finally {
      setSaving(false);
    }
  }

  async function updateCategory(id, patch) {
    try {
      const res = await fetch(`${API_URL}/finance/categories/${id}`, {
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

  async function deleteCategory(id) {
    if (!confirm("Delete this category? Transactions using it will keep working (just uncategorized).")) return;
    try {
      const res = await fetch(`${API_URL}/finance/categories/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      await load();
    } catch {
      setError("Could not delete.");
    }
  }

  const expense = categories.filter((c) => !c.isIncome && !c.isArchived);
  const income = categories.filter((c) => c.isIncome && !c.isArchived);
  const archived = categories.filter((c) => c.isArchived);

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
          <span className="eyebrow">Finance categories</span>
          <h1>Where does your money go?</h1>
          <p>
            Categories tag every transaction so you can see patterns. Come with a starter set — feel free to rename, recolor, add your own, or archive ones you don't use.
          </p>
        </header>

        {error && <p className="modal-error">{error}</p>}

        <section className="areas-create">
          <h3>Add a new category</h3>
          <div className="areas-create-form">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && createCategory()}
              placeholder="e.g. Coffee, Streaming, Books"
              maxLength={60}
            />
            <div style={{ minWidth: 150 }}>
              <Dropdown options={TYPE_OPTIONS} value={newType} onChange={setNewType} fullWidth />
            </div>
            <div style={{ minWidth: 150 }}>
              <Dropdown options={COLOR_OPTIONS} value={newColor} onChange={setNewColor} fullWidth />
            </div>
            <Button
              variant="primary"
              onClick={createCategory}
              disabled={!newName.trim() || saving}
            >
              <Plus size={13} /> Add
            </Button>
          </div>
        </section>

        <section className="areas-list-section">
          <h3>Expense categories ({expense.length})</h3>
          {expense.length === 0 ? (
            <p className="detail-muted">No expense categories.</p>
          ) : (
            <div className="areas-list">
              {expense.map((cat) => (
                <CategoryRow
                  key={cat.id}
                  category={cat}
                  onUpdate={(patch) => updateCategory(cat.id, patch)}
                  onDelete={() => deleteCategory(cat.id)}
                  onArchive={() => updateCategory(cat.id, { isArchived: true })}
                />
              ))}
            </div>
          )}
        </section>

        <section className="areas-list-section">
          <h3>Income categories ({income.length})</h3>
          {income.length === 0 ? (
            <p className="detail-muted">No income categories.</p>
          ) : (
            <div className="areas-list">
              {income.map((cat) => (
                <CategoryRow
                  key={cat.id}
                  category={cat}
                  onUpdate={(patch) => updateCategory(cat.id, patch)}
                  onDelete={() => deleteCategory(cat.id)}
                  onArchive={() => updateCategory(cat.id, { isArchived: true })}
                />
              ))}
            </div>
          )}
        </section>

        {archived.length > 0 && (
          <section className="areas-list-section">
            <h3>Archived ({archived.length})</h3>
            <div className="areas-list">
              {archived.map((cat) => (
                <CategoryRow
                  key={cat.id}
                  category={cat}
                  archived
                  onUpdate={(patch) => updateCategory(cat.id, patch)}
                  onDelete={() => deleteCategory(cat.id)}
                  onRestore={() => updateCategory(cat.id, { isArchived: false })}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function CategoryRow({ category, archived, onUpdate, onDelete, onArchive, onRestore }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const [color, setColor] = useState(category.color);

  function save() {
    if (name.trim() && (name !== category.name || color !== category.color)) {
      onUpdate({ name: name.trim(), color });
    }
    setEditing(false);
  }

  function cancel() {
    setName(category.name);
    setColor(category.color);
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
        <div style={{ minWidth: 150 }}>
          <Dropdown options={COLOR_OPTIONS} value={color} onChange={setColor} fullWidth />
        </div>
        <Button variant="soft" size="sm" onClick={cancel}>Cancel</Button>
        <Button variant="primary" size="sm" onClick={save}>Save</Button>
      </div>
    );
  }

  return (
    <div className={`area-row ${archived ? "is-archived" : ""}`}>
      <span className={`area-dot tone-${category.color}-bg`} />
      <span className="area-name" onClick={() => !archived && setEditing(true)}>
        {category.name}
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
            <button className="row-icon" onClick={() => setEditing(true)}>Edit</button>
            <button className="row-icon" onClick={onArchive}>Archive</button>
          </>
        )}
      </div>
    </div>
  );
}