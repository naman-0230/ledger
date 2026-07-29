import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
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
];

export default function SkillModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [status, setStatus] = useState(existing?.status ?? "learning");
  const [level, setLevel] = useState(details.level ?? "beginner");
  const [progress, setProgress] = useState(details.progress ?? 20);
  const [note, setNote] = useState(existing?.note ?? "");
  const [link, setLink] = useState(details.link ?? "");
  const [resources, setResources] = useState(details.resources ?? []);
  const [newRes, setNewRes] = useState("");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function addResource() {
    if (!newRes.trim()) return;
    setResources([...resources, newRes.trim()]);
    setNewRes("");
  }

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "grow",
      type: "skill",
      title,
      note: note.trim() || null,
      status,
      details: { level, progress, resources, link: link.trim() || undefined },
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
        <label className="field full">
          <span>Skill name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Digital marketing"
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

        <label className="field full">
          <span>Progress ({progress}%)</span>
          <input
            type="range"
            min="0"
            max="100"
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
          />
        </label>

        <label className="field full">
          <span>Primary resource link</span>
          <input
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://…"
          />
        </label>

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
                  onClick={() =>
                    setResources(resources.filter((_, j) => j !== i))
                  }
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
                placeholder="Book, course, video…"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addResource}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What's your next step?"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}