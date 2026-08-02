import { BookOpen, ChevronDown, ChevronRight, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { MOOD_OPTIONS, REFLECTION_PROMPTS } from "../../lib/constants";
import { getPracticeLog, isoAddDays, todayISO } from "../../lib/utils";
import Button from "../shared/Button";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const API_URL = import.meta.env.VITE_API_URL;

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

  // ─── Learning summary state ─────────────
  const [growItems, setGrowItems] = useState([]);
  const [growLoading, setGrowLoading] = useState(true);
  const [learningExpanded, setLearningExpanded] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch(`${API_URL}/items?section=grow`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setGrowItems(data.items ?? []);
        setGrowLoading(false);
      })
      .catch(() => setGrowLoading(false));
  }, [open]);

  // Compute what happened in Grow this week
  const learningSummary = useMemo(() => {
    if (!growItems.length) return null;

    const today = todayISO();
    const weekAgo = isoAddDays(today, -7);

    // 1. Practice sessions this week (across skills, cooking, hobbies with logs)
    const practicedItems = growItems
      .filter((i) => !i.isArchived)
      .map((i) => {
        const log = getPracticeLog(i);
        const recent = log.filter((e) => e.date >= weekAgo);
        return { item: i, recentSessions: recent };
      })
      .filter((x) => x.recentSessions.length > 0);

    // 2. Vocab words added this week
    const newVocab = growItems.filter(
      (i) =>
        !i.isArchived &&
        i.type === "vocabulary" &&
        i.createdAt.slice(0, 10) >= weekAgo,
    );

    // 3. Vocab words mastered this week
    const masteredThisWeek = growItems.filter(
      (i) =>
        !i.isArchived &&
        (i.type === "vocabulary" || i.type === "flashcard") &&
        i.status === "mastered" &&
        i.updatedAt.slice(0, 10) >= weekAgo,
    );

    // 4. New knowledge topics or new journal entries
    const knowledgeActivity = growItems.filter((i) => {
      if (i.isArchived || i.type !== "knowledge") return false;
      const isNew = i.createdAt.slice(0, 10) >= weekAgo;
      const journal = i.details?.journalEntries ?? [];
      const hasRecentJournal = journal.some((e) => e.date >= weekAgo);
      return isNew || hasRecentJournal;
    });

    // 5. Skills that had progress bumps (comparing progress % to updatedAt in-window)
    // We can't easily detect exact deltas without revision history, so we use
    // "skills updated this week that are in 'learning' status" as a proxy
    const skillsWorkedOn = growItems.filter(
      (i) =>
        !i.isArchived &&
        i.type === "skill" &&
        i.status === "learning" &&
        i.updatedAt.slice(0, 10) >= weekAgo,
    );

    const totalSessions = practicedItems.reduce(
      (s, x) => s + x.recentSessions.length,
      0,
    );

    return {
      practicedItems,
      newVocab,
      masteredThisWeek,
      knowledgeActivity,
      skillsWorkedOn,
      totalSessions,
      hasAnything:
        totalSessions > 0 ||
        newVocab.length > 0 ||
        masteredThisWeek.length > 0 ||
        knowledgeActivity.length > 0 ||
        skillsWorkedOn.length > 0,
    };
  }, [growItems]);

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

        {/* ─── Recent learning summary — collapsible inspiration ─── */}
        {!growLoading && learningSummary?.hasAnything && (
          <div className="reflection-learning-panel">
            <button
              type="button"
              className="reflection-learning-toggle"
              onClick={() => setLearningExpanded(!learningExpanded)}
            >
              {learningExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <Sparkles size={12} />
              <span>Recent learning · use as inspiration</span>
              <em className="reflection-learning-count">
                {learningSummary.totalSessions +
                  learningSummary.newVocab.length +
                  learningSummary.knowledgeActivity.length +
                  learningSummary.skillsWorkedOn.length}
              </em>
            </button>

            {learningExpanded && (
              <div className="reflection-learning-body">
                {learningSummary.totalSessions > 0 && (
                  <div className="reflection-learning-item">
                    <b>{learningSummary.totalSessions}</b>{" "}
                    practice session
                    {learningSummary.totalSessions === 1 ? "" : "s"} across{" "}
                    {learningSummary.practicedItems
                      .slice(0, 3)
                      .map((x) => x.item.title)
                      .join(", ")}
                    {learningSummary.practicedItems.length > 3 &&
                      ` +${learningSummary.practicedItems.length - 3} more`}
                  </div>
                )}
                {learningSummary.skillsWorkedOn.length > 0 && (
                  <div className="reflection-learning-item">
                    Worked on{" "}
                    <b>{learningSummary.skillsWorkedOn.length}</b>{" "}
                    skill{learningSummary.skillsWorkedOn.length === 1 ? "" : "s"}:{" "}
                    {learningSummary.skillsWorkedOn
                      .slice(0, 3)
                      .map((s) => s.title)
                      .join(", ")}
                  </div>
                )}
                {learningSummary.newVocab.length > 0 && (
                  <div className="reflection-learning-item">
                    Added{" "}
                    <b>{learningSummary.newVocab.length}</b>{" "}
                    new word
                    {learningSummary.newVocab.length === 1 ? "" : "s"}:{" "}
                    <em>
                      {learningSummary.newVocab
                        .slice(0, 5)
                        .map((v) => v.title)
                        .join(", ")}
                      {learningSummary.newVocab.length > 5 &&
                        ` +${learningSummary.newVocab.length - 5}`}
                    </em>
                  </div>
                )}
                {learningSummary.masteredThisWeek.length > 0 && (
                  <div className="reflection-learning-item">
                    Mastered{" "}
                    <b>{learningSummary.masteredThisWeek.length}</b>{" "}
                    card{learningSummary.masteredThisWeek.length === 1 ? "" : "s"} 🎉
                  </div>
                )}
                {learningSummary.knowledgeActivity.length > 0 && (
                  <div className="reflection-learning-item">
                    Touched{" "}
                    <b>{learningSummary.knowledgeActivity.length}</b>{" "}
                    knowledge topic
                    {learningSummary.knowledgeActivity.length === 1 ? "" : "s"}:{" "}
                    {learningSummary.knowledgeActivity
                      .slice(0, 3)
                      .map((k) => k.title)
                      .join(", ")}
                  </div>
                )}
                <small className="reflection-learning-hint">
                  💡 These might be worth noting under "went well" or "carry forward."
                </small>
              </div>
            )}
          </div>
        )}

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