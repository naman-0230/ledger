import { useState } from "react";
import { MOOD_OPTIONS, REFLECTION_PROMPTS } from "../../lib/constants";
import Button from "../shared/Button";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

export default function ReflectionModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [wentWell, setWentWell] = useState(details.wentWell ?? "");
  const [drained, setDrained] = useState(details.drained ?? "");
  const [carryForward, setCarryForward] = useState(details.carryForward ?? "");
  const [mood, setMood] = useState(details.mood ?? 3);
  const [title, setTitle] = useState(
    existing?.title ?? `Week of ${new Date().toISOString().slice(0, 10)}`,
  );
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  const answers = { wentWell, drained, carryForward };
  const setters = {
    wentWell: setWentWell,
    drained: setDrained,
    carryForward: setCarryForward,
  };

  async function handle(e) {
    e.preventDefault();
    const hasContent = wentWell.trim() || drained.trim() || carryForward.trim();
    if (!hasContent) return;
    const ok = await save({
      section: "reflection",
      type: "weekly review",
      title,
      status: "active",
      details: { wentWell, drained, carryForward, mood },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Weekly reflection"
      title="A quiet moment with yourself"
      tone="purple"
      size="lg"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="purple"
            onClick={handle}
            disabled={
              saving ||
              (!wentWell.trim() && !drained.trim() && !carryForward.trim())
            }
          >
            {saving ? "Saving…" : existing ? "Save" : "Save reflection"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Title (for future you)</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>

        <div className="field full">
          <span>How was this week?</span>
          <div className="mood-row">
            {MOOD_OPTIONS.map((m) => (
              <button
                key={m.value}
                type="button"
                className={`mood-btn ${mood === m.value ? "mood-active" : ""}`}
                onClick={() => setMood(m.value)}
                title={m.label}
              >
                <span className="mood-emoji">{m.emoji}</span>
                <small>{m.label}</small>
              </button>
            ))}
          </div>
        </div>

        {REFLECTION_PROMPTS.map((prompt) => (
          <label key={prompt.key} className="field full">
            <span className="prompt-label">{prompt.label}</span>
            <textarea
              rows={3}
              value={answers[prompt.key]}
              onChange={(e) => setters[prompt.key](e.target.value)}
              placeholder={prompt.placeholder}
            />
          </label>
        ))}

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}