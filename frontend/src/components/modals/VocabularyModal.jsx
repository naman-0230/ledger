import { useState } from "react";
import Button from "../shared/Button";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

export default function VocabularyModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [word, setWord] = useState(existing?.title ?? "");
  const [meaning, setMeaning] = useState(details.meaning ?? "");
  const [example, setExample] = useState(details.example ?? "");
  const [pronunciation, setPronunciation] = useState(details.pronunciation ?? "");
  const [mastered, setMastered] = useState(existing?.status === "mastered");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!word.trim() || !meaning.trim()) return;
    const ok = await save({
      section: "grow",
      type: "vocabulary",
      title: word,
      note: meaning,
      status: mastered ? "mastered" : "learning",
      details: { meaning, example, pronunciation },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Vocabulary"
      title={existing ? "Refine this word" : "Add a new word"}
      tone="violet"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="violet"
            onClick={handle}
            disabled={saving || !word.trim() || !meaning.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add word"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Word</span>
          <input
            value={word}
            onChange={(e) => setWord(e.target.value)}
            placeholder="e.g. ephemeral"
            autoFocus
            className="vocab-word-input"
          />
        </label>

        <label className="field full">
          <span>Pronunciation (optional)</span>
          <input
            value={pronunciation}
            onChange={(e) => setPronunciation(e.target.value)}
            placeholder="uh-fem-er-uhl"
          />
        </label>

        <label className="field full">
          <span>Meaning</span>
          <textarea
            rows={2}
            value={meaning}
            onChange={(e) => setMeaning(e.target.value)}
            placeholder="Lasting for a very short time."
          />
        </label>

        <label className="field full">
          <span>Example sentence (optional)</span>
          <textarea
            rows={2}
            value={example}
            onChange={(e) => setExample(e.target.value)}
            placeholder="An example that helps you remember it."
          />
        </label>

        <label className="pin-line">
          <input
            type="checkbox"
            checked={mastered}
            onChange={(e) => setMastered(e.target.checked)}
          />
          Mark as mastered (hidden in review mode)
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}