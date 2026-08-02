import { Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import AreaPicker from "../shared/AreaPicker";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ItemLinksPicker from "../shared/ItemLinksPicker";
import NextActionField from "../shared/NextActionField";
import PracticeLogList from "../shared/PracticeLogList";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const STATUS_OPTIONS = [
  { value: "want to", label: "Want to try" },
  { value: "learning", label: "Trying it" },
  { value: "know it", label: "Nailed it" },
  { value: "on hold", label: "On hold" },
  { value: "dropped", label: "Not for me" },
];

const DIFFICULTY_OPTIONS = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

export default function CookingModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};

  // Core
  const [title, setTitle] = useState(existing?.title ?? "");
  const [status, setStatus] = useState(existing?.status ?? "want to");
  const [servings, setServings] = useState(details.servings?.toString() ?? "");
  const [ingredients, setIngredients] = useState(details.ingredients ?? []);
  const [newIng, setNewIng] = useState("");
  const [method, setMethod] = useState(details.method ?? "");
  const [photoUrl, setPhotoUrl] = useState(details.photoUrl ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));

  // Enhanced
  const [rating, setRating] = useState(details.rating ?? 0);
  const [difficulty, setDifficulty] = useState(details.difficulty ?? "medium");
  const [prepTime, setPrepTime] = useState(details.prepTime?.toString() ?? "");
  const [cookTime, setCookTime] = useState(details.cookTime?.toString() ?? "");
  const [cuisine, setCuisine] = useState(details.cuisine ?? "");
  const [source, setSource] = useState(details.source ?? "");
  const [nextAction, setNextAction] = useState(details.nextAction ?? "");
  const [ownPhotos, setOwnPhotos] = useState(details.ownPhotos ?? []);
  const [newPhoto, setNewPhoto] = useState("");
  const [cookHistory, setCookHistory] = useState(details.cookHistory ?? []);

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function addIng() {
    if (!newIng.trim()) return;
    setIngredients([...ingredients, newIng.trim()]);
    setNewIng("");
  }

  function addOwnPhoto() {
    if (!newPhoto.trim()) return;
    setOwnPhotos([...ownPhotos, newPhoto.trim()]);
    setNewPhoto("");
  }

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;

    const parsedTags = tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);

    const ok = await save({
      section: "grow",
      type: "cooking",
      title,
      status,
      note: note.trim() || null,
      areaId,
      tags: parsedTags,
      details: {
        ingredients,
        method,
        servings: servings ? Number(servings) : undefined,
        photoUrl: photoUrl.trim() || undefined,
        rating,
        difficulty,
        prepTime: prepTime ? Number(prepTime) : undefined,
        cookTime: cookTime ? Number(cookTime) : undefined,
        cuisine: cuisine.trim() || undefined,
        source: source.trim() || undefined,
        nextAction: nextAction.trim() || undefined,
        ownPhotos,
        cookHistory,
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
        {/* ─── Core ─── */}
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
            <span>Area (optional)</span>
            <AreaPicker value={areaId} onChange={setAreaId} />
          </label>
        </div>

        <div className="form-grid-3">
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
          <label className="field">
            <span>Prep (min)</span>
            <input
              type="number"
              min="0"
              value={prepTime}
              onChange={(e) => setPrepTime(e.target.value)}
              placeholder="15"
            />
          </label>
          <label className="field">
            <span>Cook (min)</span>
            <input
              type="number"
              min="0"
              value={cookTime}
              onChange={(e) => setCookTime(e.target.value)}
              placeholder="30"
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Difficulty</span>
            <Dropdown
              options={DIFFICULTY_OPTIONS}
              value={difficulty}
              onChange={setDifficulty}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Cuisine</span>
            <input
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              placeholder="Italian, Indian, Japanese…"
            />
          </label>
        </div>

        {/* ─── Rating ─── */}
        <div className="field full">
          <span>Your rating</span>
          <div className="confidence-stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={rating >= n ? "is-active" : ""}
                onClick={() => setRating(rating === n ? 0 : n)}
              >
                <Star size={20} fill={rating >= n ? "currentColor" : "none"} />
              </button>
            ))}
            {rating > 0 && <em className="confidence-label">{rating}/5</em>}
          </div>
        </div>

        <label className="field full">
          <span>Source</span>
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Cookbook name, URL, Grandma…"
          />
        </label>

        {/* ─── Ingredients ─── */}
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
              <button type="button" className="row-icon active" onClick={addIng}>
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Method ─── */}
        <label className="field full">
          <span>Method</span>
          <textarea
            rows={6}
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            placeholder={"1. Bring water to a simmer…\n2. Whisk in miso…\n3. …"}
          />
        </label>

        {/* ─── Photos ─── */}
        <label className="field full">
          <span>Recipe photo URL</span>
          <input
            type="url"
            value={photoUrl}
            onChange={(e) => setPhotoUrl(e.target.value)}
            placeholder="https://… (from the recipe source)"
          />
        </label>

        <div className="field full">
          <span>Your own photos</span>
          <div className="milestone-list">
            {ownPhotos.map((p, i) => (
              <div key={i} className="milestone-row">
                <input
                  type="url"
                  value={p}
                  onChange={(e) =>
                    setOwnPhotos(
                      ownPhotos.map((x, j) => (j === i ? e.target.value : x)),
                    )
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => setOwnPhotos(ownPhotos.filter((_, j) => j !== i))}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newPhoto}
                onChange={(e) => setNewPhoto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addOwnPhoto();
                  }
                }}
                placeholder="URL of your attempt photo"
              />
              <button type="button" className="row-icon active" onClick={addOwnPhoto}>
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Cook History (using PracticeLogList) ─── */}
        <PracticeLogList
          entries={cookHistory}
          onChange={setCookHistory}
          label="Cook history"
          unit="cook"
          showDuration={false}
          showQuality
          showStat={false}
          compact={cookHistory.length > 0}
        />

        {/* ─── Next action ─── */}
        <NextActionField
          value={nextAction}
          onChange={setNextAction}
          placeholder="e.g. Try with less salt next time"
          hint="What would you tweak next time?"
        />

        {/* ─── Cross-links ─── */}
        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="reference"
          label="Related items (skills, media)"
          filterSections={["grow", "media"]}
          hint="Cooking skills this builds, cookbooks it's from…"
        />

        {/* ─── Note + tags ─── */}
        <label className="field full">
          <span>Personal notes</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Any longer thoughts about this recipe…"
          />
        </label>

        <label className="field full">
          <span>Tags</span>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Comma-separated (e.g. vegetarian, quick, comfort)"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}