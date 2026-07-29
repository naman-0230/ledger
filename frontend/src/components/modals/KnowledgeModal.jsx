import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import Button from "../shared/Button";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

export default function KnowledgeModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [link, setLink] = useState(details.link ?? "");
  const [threads, setThreads] = useState(details.threads ?? []);
  const [newThread, setNewThread] = useState("");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function addThread() {
    if (!newThread.trim()) return;
    setThreads([...threads, newThread.trim()]);
    setNewThread("");
  }

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "grow",
      type: "knowledge",
      title,
      note: note.trim() || null,
      status: existing?.status ?? "learning",
      details: { link: link.trim() || undefined, threads },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Curiosity"
      title={existing ? "Update topic" : "A new thread to pull"}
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
            disabled={saving || !title.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Save topic"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Topic</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Stoicism"
            autoFocus
          />
        </label>

        <label className="field full">
          <span>What have you learned so far?</span>
          <textarea
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Loose notes are fine."
          />
        </label>

        <label className="field full">
          <span>Main link (book, article, video)</span>
          <input
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://…"
          />
        </label>

        <div className="field full">
          <span>Threads to pull later</span>
          <div className="milestone-list">
            {threads.map((t, i) => (
              <div key={i} className="milestone-row">
                <ExternalLink size={12} style={{ color: "var(--muted)" }} />
                <input
                  value={t}
                  onChange={(e) =>
                    setThreads(
                      threads.map((x, j) => (j === i ? e.target.value : x)),
                    )
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => setThreads(threads.filter((_, j) => j !== i))}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newThread}
                onChange={(e) => setNewThread(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addThread();
                  }
                }}
                placeholder="e.g. Marcus Aurelius' Meditations"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addThread}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}