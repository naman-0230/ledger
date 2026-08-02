import { ExternalLink, Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import AreaPicker from "../shared/AreaPicker";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ItemLinksPicker from "../shared/ItemLinksPicker";
import NextActionField from "../shared/NextActionField";
import PracticeLogList from "../shared/PracticeLogList";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const LEVELS = [
  { value: "beginner", label: "Beginner", hint: "Just starting" },
  { value: "intermediate", label: "Intermediate", hint: "Making it work" },
  { value: "advanced", label: "Advanced", hint: "Comfortable teaching it" },
];

const STATUS_OPTIONS = [
  { value: "want to", label: "Want to learn" },
  { value: "learning", label: "Currently learning" },
  { value: "know it", label: "Know it well" },
  { value: "on hold", label: "On hold" },
  { value: "dropped", label: "Dropped" },
];

const CATEGORY_OPTIONS = [
  { value: "", label: "— Uncategorized —" },
  { value: "programming", label: "Programming" },
  { value: "language", label: "Language" },
  { value: "creative", label: "Creative" },
  { value: "physical", label: "Physical / Sports" },
  { value: "business", label: "Business / Career" },
  { value: "life", label: "Life skill" },
  { value: "academic", label: "Academic" },
  { value: "other", label: "Other" },
];

function newId() {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function SkillModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};

  // ─── Core fields ─────────────
  const [title, setTitle] = useState(existing?.title ?? "");
  const [status, setStatus] = useState(existing?.status ?? "learning");
  const [level, setLevel] = useState(details.level ?? "beginner");
  const [category, setCategory] = useState(details.category ?? "");
  const [progress, setProgress] = useState(details.progress ?? 20);
  const [confidence, setConfidence] = useState(details.confidence ?? 0);
  const [note, setNote] = useState(existing?.note ?? "");
  const [link, setLink] = useState(details.link ?? "");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));

  // ─── Extended fields ─────────────
  const [resources, setResources] = useState(details.resources ?? []);
  const [newRes, setNewRes] = useState("");
  const [nextAction, setNextAction] = useState(details.nextAction ?? "");
  const [practiceLog, setPracticeLog] = useState(details.practiceLog ?? []);

  // ─── Milestones ─────────────
  const [milestones, setMilestones] = useState(() =>
    (details.milestones ?? []).map((m) => ({
      id: m.id ?? newId(),
      text: m.text ?? "",
      done: Boolean(m.done),
    })),
  );
  const [newMs, setNewMs] = useState("");

  // ─── Roadmap ─────────────
  const [roadmap, setRoadmap] = useState(() =>
    (details.roadmap ?? []).map((r) => ({
      id: r.id ?? newId(),
      step: r.step ?? "",
      done: Boolean(r.done),
    })),
  );
  const [newRoadmapStep, setNewRoadmapStep] = useState("");

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function addResource() {
    if (!newRes.trim()) return;
    setResources([...resources, newRes.trim()]);
    setNewRes("");
  }

  function addMilestone() {
    if (!newMs.trim()) return;
    setMilestones([
      ...milestones,
      { id: newId(), text: newMs.trim(), done: false },
    ]);
    setNewMs("");
  }

  function updateMilestone(id, patch) {
    setMilestones(milestones.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }

  function removeMilestone(id) {
    setMilestones(milestones.filter((m) => m.id !== id));
  }

  function addRoadmapStep() {
    if (!newRoadmapStep.trim()) return;
    setRoadmap([
      ...roadmap,
      { id: newId(), step: newRoadmapStep.trim(), done: false },
    ]);
    setNewRoadmapStep("");
  }

  function updateRoadmapStep(id, patch) {
    setRoadmap(roadmap.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function removeRoadmapStep(id) {
    setRoadmap(roadmap.filter((r) => r.id !== id));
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
      type: "skill",
      title,
      note: note.trim() || null,
      status,
      areaId,
      isPinned: pinned,
      tags: parsedTags,
      details: {
        level,
        category: category || undefined,
        progress,
        confidence,
        resources,
        link: link.trim() || undefined,
        nextAction: nextAction.trim() || undefined,
        milestones: milestones.map((m) => ({
          id: m.id,
          text: m.text,
          done: m.done,
        })),
        roadmap: roadmap.map((r) => ({
          id: r.id,
          step: r.step,
          done: r.done,
        })),
        practiceLog,
      },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Skill"
      title={existing ? "Refine this skill" : "Add to your atlas"}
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
            disabled={saving || !title.trim()}
          >
            {saving ? "Saving…" : existing ? "Save changes" : "Add skill"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        {/* ─── Core ─── */}
        <label className="field full">
          <span>Skill name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. React, Spanish, Guitar"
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
            <span>Level</span>
            <Dropdown
              options={LEVELS}
              value={level}
              onChange={setLevel}
              fullWidth
            />
          </label>
        </div>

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
            <span>Area (optional)</span>
            <AreaPicker value={areaId} onChange={setAreaId} />
          </label>
        </div>

        {/* ─── Progress + Confidence ─── */}
        <label className="field full">
          <span>Progress ({progress}%)</span>
          <input
            type="range"
            min="0"
            max="100"
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
          />
          <small className="field-hint">How far you've come objectively.</small>
        </label>

        <div className="field full">
          <span>Confidence self-rating</span>
          <div className="confidence-stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={confidence >= n ? "is-active" : ""}
                onClick={() => setConfidence(confidence === n ? 0 : n)}
                aria-label={`${n} stars`}
              >
                <Star
                  size={20}
                  fill={confidence >= n ? "currentColor" : "none"}
                />
              </button>
            ))}
            {confidence > 0 && (
              <em className="confidence-label">{confidence}/5</em>
            )}
          </div>
          <small className="field-hint">
            How confident do you actually feel? (May diverge from progress %.)
          </small>
        </div>

        {/* ─── Next action ─── */}
        <NextActionField
          value={nextAction}
          onChange={setNextAction}
          placeholder="e.g. Read chapter 5 of the React docs"
        />

        {/* ─── Primary link ─── */}
        <label className="field full">
          <span>Primary resource link</span>
          <input
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://…"
          />
        </label>

        {/* ─── Additional resources ─── */}
        <div className="field full">
          <span>Additional resources</span>
          <div className="milestone-list">
            {resources.map((r, i) => (
              <div key={i} className="milestone-row">
                <ExternalLink size={13} style={{ color: "var(--muted)" }} />
                <input
                  type="text"
                  value={r}
                  onChange={(e) =>
                    setResources(
                      resources.map((x, j) => (j === i ? e.target.value : x)),
                    )
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => setResources(resources.filter((_, j) => j !== i))}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newRes}
                onChange={(e) => setNewRes(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addResource();
                  }
                }}
                placeholder="Book, course, video, mentor…"
              />
              <button type="button" className="row-icon active" onClick={addResource}>
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Milestones ─── */}
        <div className="field full">
          <span>Milestones (personal checkpoints)</span>
          <div className="milestone-list">
            {milestones.map((m) => (
              <div key={m.id} className="milestone-row-full">
                <input
                  type="checkbox"
                  checked={m.done}
                  onChange={() => updateMilestone(m.id, { done: !m.done })}
                />
                <input
                  type="text"
                  value={m.text}
                  onChange={(e) => updateMilestone(m.id, { text: e.target.value })}
                  className={m.done ? "milestone-done" : ""}
                  placeholder="e.g. Play F barre chord cleanly"
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => removeMilestone(m.id)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newMs}
                onChange={(e) => setNewMs(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addMilestone();
                  }
                }}
                placeholder="Add a milestone…"
              />
              <button type="button" className="row-icon active" onClick={addMilestone}>
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Roadmap ─── */}
        <div className="field full">
          <span>Learning roadmap</span>
          <div className="milestone-list">
            {roadmap.map((r) => (
              <div key={r.id} className="milestone-row-full">
                <input
                  type="checkbox"
                  checked={r.done}
                  onChange={() => updateRoadmapStep(r.id, { done: !r.done })}
                />
                <input
                  type="text"
                  value={r.step}
                  onChange={(e) => updateRoadmapStep(r.id, { step: e.target.value })}
                  className={r.done ? "milestone-done" : ""}
                  placeholder="Step…"
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => removeRoadmapStep(r.id)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newRoadmapStep}
                onChange={(e) => setNewRoadmapStep(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addRoadmapStep();
                  }
                }}
                placeholder="Add roadmap step (AI will suggest more later)…"
              />
              <button type="button" className="row-icon active" onClick={addRoadmapStep}>
                <Plus size={13} />
              </button>
            </div>
          </div>
          <small className="field-hint">
            Break the skill into a rough path. AI will help fill this in later.
          </small>
        </div>

        {/* ─── Practice log ─── */}
        <PracticeLogList
          entries={practiceLog}
          onChange={setPracticeLog}
          label="Practice log"
          unit="session"
          showDuration
          showQuality
          compact={practiceLog.length > 0}
        />

        {/* ─── Cross-links ─── */}
        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="supports-goal"
          label="Linked goals (this skill supports)"
          filterSections={["plan"]}
          filterTypes={["goal"]}
          hint="Which goals does this skill feed into?"
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="prerequisite"
          label="Prerequisite skills"
          filterSections={["grow"]}
          filterTypes={["skill"]}
          hint="Skills you should learn before this one."
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="reference"
          label="Related media & knowledge"
          filterSections={["media", "grow"]}
          hint="Books, videos, topics that support this skill."
        />

        {/* ─── Note ─── */}
        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Any longer thoughts, context, why this matters…"
          />
        </label>

        {/* ─── Tags + Pin ─── */}
        <label className="field full">
          <span>Tags</span>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Comma-separated (e.g. work, side-project)"
          />
        </label>

        <label className="pin-line">
          <input
            type="checkbox"
            checked={pinned}
            onChange={(e) => setPinned(e.target.checked)}
          />
          Pin to Home
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}