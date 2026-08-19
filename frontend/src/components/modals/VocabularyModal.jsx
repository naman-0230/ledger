import { useState } from "react";
import { useSetting } from "../../hooks/useSettings";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ItemLinksPicker from "../shared/ItemLinksPicker";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const WORD_TYPES = [
  { value: "", label: "— Type —" },
  { value: "noun", label: "Noun" },
  { value: "verb", label: "Verb" },
  { value: "adjective", label: "Adjective" },
  { value: "adverb", label: "Adverb" },
  { value: "phrase", label: "Phrase" },
  { value: "idiom", label: "Idiom" },
  { value: "expression", label: "Expression" },
  { value: "other", label: "Other" },
];

const LANGUAGE_OPTIONS = [
  { value: "english", label: "English" },
  { value: "spanish", label: "Spanish" },
  { value: "french", label: "French" },
  { value: "german", label: "German" },
  { value: "japanese", label: "Japanese" },
  { value: "korean", label: "Korean" },
  { value: "chinese", label: "Chinese" },
  { value: "hindi", label: "Hindi" },
  { value: "italian", label: "Italian" },
  { value: "portuguese", label: "Portuguese" },
  { value: "russian", label: "Russian" },
  { value: "arabic", label: "Arabic" },
  { value: "other", label: "Other" },
];

export default function VocabularyModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const defaultLanguage = useSetting("default_vocab_language", "english");

  const [word, setWord] = useState(existing?.title ?? "");
  const [meaning, setMeaning] = useState(details.meaning ?? "");
  const [example, setExample] = useState(details.example ?? "");
  const [pronunciation, setPronunciation] = useState(details.pronunciation ?? "");
  const [language, setLanguage] = useState(details.language ?? defaultLanguage);
  const [wordType, setWordType] = useState(details.wordType ?? "");
  const [etymology, setEtymology] = useState(details.etymology ?? "");
  const [source, setSource] = useState(details.source ?? "");
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));
  const [mastered, setMastered] = useState(existing?.status === "mastered");

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!word.trim() || !meaning.trim()) return;

    const parsedTags = tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);

    // Preserve existing review data or initialize fresh
    const existingReview = details.review ?? {};
    const review = {
      interval: existingReview.interval ?? 0,
      ease: existingReview.ease ?? 2.5,
      reps: existingReview.reps ?? 0,
      lapses: existingReview.lapses ?? 0,
      nextDueDate: existingReview.nextDueDate ?? null,
      lastReviewedDate: existingReview.lastReviewedDate ?? null,
    };

    const ok = await save({
      section: "grow",
      type: "vocabulary",
      title: word,
      note: meaning,
      status: mastered ? "mastered" : "learning",
      tags: parsedTags,
      details: {
        meaning,
        example,
        pronunciation,
        language,
        wordType: wordType || undefined,
        etymology: etymology.trim() || undefined,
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
          <span>Word or phrase</span>
          <input
            value={word}
            onChange={(e) => setWord(e.target.value)}
            placeholder="e.g. ephemeral"
            autoFocus
            className="vocab-word-input"
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Language</span>
            <Dropdown
              options={LANGUAGE_OPTIONS}
              value={language}
              onChange={setLanguage}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Type</span>
            <Dropdown
              options={WORD_TYPES}
              value={wordType}
              onChange={setWordType}
              fullWidth
            />
          </label>
        </div>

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

        <label className="field full">
          <span>Etymology / word origin (optional)</span>
          <textarea
            rows={2}
            value={etymology}
            onChange={(e) => setEtymology(e.target.value)}
            placeholder="From Greek 'ephemeros' — 'lasting one day'."
          />
        </label>

        <label className="field full">
          <span>Source (optional)</span>
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Where you heard/saw it — book, movie, conversation…"
          />
        </label>

        {/* ─── Related words ─── */}
        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Related words"
          filterSections={["grow"]}
          filterTypes={["vocabulary"]}
          hint="Synonyms, antonyms, word family…"
        />

        <label className="field full">
          <span>Tags</span>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Comma-separated (e.g. formal, business, slang)"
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