import { useState } from "react";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const VAULT_TYPE_OPTIONS = [
  { value: "password-manager", label: "🔑 Password manager" },
  { value: "cloud-storage", label: "☁️ Cloud storage" },
  { value: "bank-portal", label: "🏦 Bank portal" },
  { value: "government-portal", label: "🏛️ Government portal" },
  { value: "photo-storage", label: "📸 Photo storage" },
  { value: "email", label: "📧 Email vault" },
  { value: "other", label: "🔗 Other" },
];

// Emoji-per-type for consistent labeling
const TYPE_EMOJI = {
  "password-manager": "🔑",
  "cloud-storage": "☁️",
  "bank-portal": "🏦",
  "government-portal": "🏛️",
  "photo-storage": "📸",
  email: "📧",
  other: "🔗",
};

export default function ExternalVaultModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};

  const [title, setTitle] = useState(existing?.title ?? "");
  const [vaultType, setVaultType] = useState(details.vaultType ?? "password-manager");
  const [url, setUrl] = useState(details.url ?? "");
  const [customIcon, setCustomIcon] = useState(details.customIcon ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));
  const [pinned, setPinned] = useState(existing?.isPinned ?? true); // default pinned since it's a shortcut

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!title.trim() || !url.trim()) return;

    const parsedTags = tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);

    const ok = await save({
      section: "vault",
      type: "external",
      title,
      note: note.trim() || null,
      status: "active",
      tags: parsedTags,
      isPinned: pinned,
      details: {
        vaultType,
        url: url.trim(),
        customIcon: customIcon.trim() || undefined,
      },
    });
    if (ok) onClose();
  }

  const suggestedIcon = customIcon || TYPE_EMOJI[vaultType] || "🔗";

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Vault · External"
      title={existing ? "Update shortcut" : "Add external vault shortcut"}
      tone="indigo"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="indigo"
            onClick={handle}
            disabled={saving || !title.trim() || !url.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add shortcut"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <div className="external-vault-preview">
          <span className="external-vault-preview-icon">{suggestedIcon}</span>
          <div>
            <strong>{title || "Shortcut name"}</strong>
            <small>{url || "No URL yet"}</small>
          </div>
        </div>

        <label className="field full">
          <span>Name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Bitwarden, Google Drive — Documents"
            autoFocus
          />
        </label>

        <label className="field full">
          <span>Type</span>
          <Dropdown
            options={VAULT_TYPE_OPTIONS}
            value={vaultType}
            onChange={setVaultType}
            fullWidth
          />
        </label>

        <label className="field full">
          <span>URL</span>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://vault.bitwarden.com"
          />
        </label>

        <label className="field full">
          <span>Custom icon (emoji, optional)</span>
          <input
            value={customIcon}
            onChange={(e) => setCustomIcon(e.target.value)}
            placeholder={TYPE_EMOJI[vaultType]}
            maxLength={4}
          />
          <small className="field-hint">
            Overrides the type's default icon.
          </small>
        </label>

        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Anything to remember about this vault"
          />
        </label>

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
            checked={pinned}
            onChange={(e) => setPinned(e.target.checked)}
          />
          Pin to Home (recommended for shortcuts)
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}