import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const STATUS_OPTIONS = [
  { value: "want to", label: "Want to learn" },
  { value: "learning", label: "Trying it" },
  { value: "know it", label: "Nailed it" },
];

export default function CookingModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [status, setStatus] = useState(existing?.status ?? "want to");
  const [servings, setServings] = useState(details.servings?.toString() ?? "");
  const [ingredients, setIngredients] = useState(details.ingredients ?? []);
  const [newIng, setNewIng] = useState("");
  const [method, setMethod] = useState(details.method ?? "");
  const [photoUrl, setPhotoUrl] = useState(details.photoUrl ?? "");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function addIng() {
    if (!newIng.trim()) return;
    setIngredients([...ingredients, newIng.trim()]);
    setNewIng("");
  }

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "grow",
      type: "cooking",
      title,
      status,
      note: null,
      details: {
        ingredients,
        method,
        servings: servings ? Number(servings) : undefined,
        photoUrl: photoUrl.trim() || undefined,
      },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Recipe"
      title={existing ? "Update recipe" : "New dish"}
      tone="amber"
      size="lg"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="amber"
            onClick={handle}
            disabled={saving || !title.trim()}
          >
            {saving ? "Saving…" : existing ? "Save recipe" : "Add recipe"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Dish name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Miso ramen"
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Status</span>
            <Dropdown
              options={STATUS_OPTIONS}
              value={status}
              onChange={setStatus}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Servings</span>
            <input
              type="number"
              min="1"
              value={servings}
              onChange={(e) => setServings(e.target.value)}
              placeholder="2"
            />
          </label>
        </div>

        <div className="field full">
          <span>Ingredients</span>
          <div className="ingredient-list">
            {ingredients.map((ing, i) => (
              <div key={i} className="ingredient-row">
                <span className="ingredient-bullet">·</span>
                <input
                  type="text"
                  value={ing}
                  onChange={(e) =>
                    setIngredients(
                      ingredients.map((x, j) => (j === i ? e.target.value : x)),
                    )
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() =>
                    setIngredients(ingredients.filter((_, j) => j !== i))
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="ingredient-add">
              <span className="ingredient-bullet">+</span>
              <input
                value={newIng}
                onChange={(e) => setNewIng(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addIng();
                  }
                }}
                placeholder="e.g. 2 tbsp miso paste"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addIng}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        <label className="field full">
          <span>Method</span>
          <textarea
            rows={6}
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            placeholder={"1. Bring water to a simmer…\n2. Whisk in miso…\n3. …"}
          />
        </label>

        <label className="field full">
          <span>Photo URL (optional)</span>
          <input
            type="url"
            value={photoUrl}
            onChange={(e) => setPhotoUrl(e.target.value)}
            placeholder="https://…"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}