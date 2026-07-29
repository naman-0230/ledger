import { useState } from "react";
import { sectionConfigs, typeOptions } from "../../lib/sections";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

// Fallback modal for sections that don't have a bespoke form
// Used for: guides, vault, homecare, vehicle, fitness, media, news, travel sub-types
export default function GenericModal({
  open,
  onClose,
  onSaved,
  existing,
  section,
  presetType,
}) {
  const config = sectionConfigs[section];
  const types = typeOptions[section] ?? ["entry"];

  const [title, setTitle] = useState(existing?.title ?? "");
  const [type, setType] = useState(existing?.type ?? presetType ?? types[0]);
  const [note, setNote] = useState(existing?.note ?? "");
  const [dueDate, setDueDate] = useState(existing?.dueDate ?? "");
  const [link, setLink] = useState(existing?.details?.link ?? "");
  const [tags, setTags] = useState(existing?.tags.join(", ") ?? "");
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  const typeDD = types.map((t) => ({
    value: t,
    label: t.charAt(0).toUpperCase() + t.slice(1),
  }));

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section,
      type,
      title,
      note: note.trim() || null,
      status: existing?.status ?? "active",
      dueDate: dueDate || null,
      isPinned: pinned,
      tags: tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      details: { link: link.trim() || undefined },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow={config.label}
      title={existing ? `Edit ${type}` : `Add ${type}`}
      tone={config.tone}
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone={config.tone}
            onClick={handle}
            disabled={saving || !title.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add entry"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What are you saving?"
            autoFocus
          />
        </label>

        {types.length > 1 && (
          <label className="field full">
            <span>Type</span>
            <Dropdown options={typeDD} value={type} onChange={setType} fullWidth />
          </label>
        )}

        <div className="form-grid">
          <label className="field">
            <span>Date (optional)</span>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Tags</span>
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="comma, separated"
            />
          </label>
        </div>

        <label className="field full">
          <span>Link (optional)</span>
          <input
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://…"
          />
        </label>

        <label className="field full">
          <span>Note</span>
          <textarea
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Anything worth remembering…"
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