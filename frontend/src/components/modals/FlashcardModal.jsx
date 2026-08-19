import { useState } from "react";
import { useSetting } from "../../hooks/useSettings";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ItemLinksPicker from "../shared/ItemLinksPicker";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const CATEGORY_OPTIONS = [
  { value: "fact", label: "Fact", hint: "A discrete piece of information" },
  { value: "formula", label: "Formula", hint: "Math, physics, chemistry…" },
  { value: "quote", label: "Quote", hint: "Something worth remembering" },
  { value: "code", label: "Code snippet", hint: "Syntax, patterns" },
  { value: "concept", label: "Concept", hint: "A definition or idea" },
  { value: "other", label: "Other" },
];

const DIFFICULTY_OPTIONS = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

export default function FlashcardModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const defaultDeck = useSetting("default_flashcard_deck", "");

  const [front, setFront] = useState(existing?.title ?? "");
  const [back, setBack] = useState(details.back ?? existing?.note ?? "");
  const [category, setCategory] = useState(details.category ?? "fact");
  const [deck, setDeck] = useState(details.deck ?? defaultDeck);
  const [difficulty, setDifficulty] = useState(details.difficulty ?? "medium");
  const [source, setSource] = useState(details.source ?? "");
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));
  const [mastered, setMastered] = useState(existing?.status === "mastered");

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;

    const parsedTags = tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);

    // Initialize SM-2 review data if new; preserve if existing
    const existingReview = details.review ?? {};
    const review = {
      interval: existingReview.interval ?? 1,
      ease: existingReview.ease ?? 2.5,
      reps: existingReview.reps ?? 0,
      lapses: existingReview.lapses ?? 0,
      nextDueDate: existingReview.nextDueDate ?? null,
      lastReviewedDate: existingReview.lastReviewedDate ?? null,
    };

    const ok = await save({
      section: "grow",
      type: "flashcard",
      title: front,
      note: back,
      status: mastered ? "mastered" : "learning",
      tags: parsedTags,
      details: {
        back,
        category,
        deck: deck.trim() || undefined,
        difficulty,
        source: source.trim() || undefined,
        review,
      },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Flashcard"
      title={existing ? "Refine this card" : "New flashcard"}
      tone="violet"
      size="lg"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="violet"
            onClick={handle}
            disabled={saving || !front.trim() || !back.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add card"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Front (question / prompt)</span>
          <textarea
            rows={2}
            value={front}
            onChange={(e) => setFront(e.target.value)}
            placeholder="e.g. What is the speed of light?"
            autoFocus
          />
        </label>

        <label className="field full">
          <span>Back (answer)</span>
          <textarea
            rows={3}
            value={back}
            onChange={(e) => setBack(e.target.value)}
            placeholder="e.g. 299,792,458 m/s (in vacuum)"
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Category</span>
            <Dropdown
              options={CATEGORY_OPTIONS}
              value={category}
              onChange={setCategory}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Difficulty</span>
            <Dropdown
              options={DIFFICULTY_OPTIONS}
              value={difficulty}
              onChange={setDifficulty}
              fullWidth
            />
          </label>
        </div>

        <label className="field full">
          <span>Deck (groups cards)</span>
          <input
            value={deck}
            onChange={(e) => setDeck(e.target.value)}
            placeholder="e.g. Physics 101, Interview prep, Spanish B1"
          />
          <small className="field-hint">
            Freeform text — cards with the same deck name are grouped for review.
          </small>
        </label>

        <label className="field full">
          <span>Source (optional)</span>
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Where this came from — textbook, video, class…"
          />
        </label>

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Related items"
          hint="Skills, knowledge topics, or other cards this connects to."
        />

        <label className="field full">
          <span>Tags</span>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Comma-separated"
          />
        </label>

        <label className="pin-line">
          <input
            type="checkbox"
            checked={mastered}
            onChange={(e) => setMastered(e.target.checked)}
          />
          Mark as mastered (skip in review)
        </label>

        {existing && details.review && (
          <div className="flashcard-review-info">
            <small>
              📊 Reviewed {details.review.reps ?? 0} times · Next due:{" "}
              {details.review.nextDueDate ?? "not scheduled"}
            </small>
          </div>
        )}

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}