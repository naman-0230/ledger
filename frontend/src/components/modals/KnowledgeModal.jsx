import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import AreaPicker from "../shared/AreaPicker";
import Button from "../shared/Button";
import ItemLinksPicker from "../shared/ItemLinksPicker";
import NextActionField from "../shared/NextActionField";
import { todayISO } from "../../lib/utils";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

function newId() {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function KnowledgeModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};

  // Core
  const [title, setTitle] = useState(existing?.title ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));
  const [nextAction, setNextAction] = useState(details.nextAction ?? "");

  // Multiple links (upgraded from single link)
  const [links, setLinks] = useState(() => {
    if (Array.isArray(details.links)) return details.links;
    // Migrate old single-link data
    if (details.link) return [{ url: details.link, label: "" }];
    return [];
  });
  const [newLink, setNewLink] = useState("");

  // Threads (upgraded — each thread can have its own note)
  const [threads, setThreads] = useState(() =>
    (details.threads ?? []).map((t) => {
      // Old format was just strings — migrate to { id, text, note }
      if (typeof t === "string") {
        return { id: newId(), text: t, note: "" };
      }
      return {
        id: t.id ?? newId(),
        text: t.text ?? "",
        note: t.note ?? "",
      };
    }),
  );
  const [newThread, setNewThread] = useState("");

  // Journal entries — a running feed of thoughts as you learn
  const [journalEntries, setJournalEntries] = useState(
    details.journalEntries ?? [],
  );
  const [newJournal, setNewJournal] = useState("");

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function addLink() {
    if (!newLink.trim()) return;
    setLinks([...links, { url: newLink.trim(), label: "" }]);
    setNewLink("");
  }

  function updateLink(i, patch) {
    setLinks(links.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  }

  function removeLink(i) {
    setLinks(links.filter((_, j) => j !== i));
  }

  function addThread() {
    if (!newThread.trim()) return;
    setThreads([
      ...threads,
      { id: newId(), text: newThread.trim(), note: "" },
    ]);
    setNewThread("");
  }

  function updateThread(id, patch) {
    setThreads(threads.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }

  function removeThread(id) {
    setThreads(threads.filter((t) => t.id !== id));
  }

  function addJournalEntry() {
    if (!newJournal.trim()) return;
    setJournalEntries([
      ...journalEntries,
      { date: todayISO(), text: newJournal.trim() },
    ]);
    setNewJournal("");
  }

  function removeJournalEntry(i) {
    setJournalEntries(journalEntries.filter((_, j) => j !== i));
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
      type: "knowledge",
      title,
      note: note.trim() || null,
      status: existing?.status ?? "learning",
      areaId,
      tags: parsedTags,
      details: {
        links,
        threads,
        journalEntries,
        nextAction: nextAction.trim() || undefined,
      },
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
            placeholder="e.g. Stoicism, Bird migration, Bauhaus design"
            autoFocus
          />
        </label>

        <label className="field full">
          <span>Area (optional)</span>
          <AreaPicker value={areaId} onChange={setAreaId} />
        </label>

        <label className="field full">
          <span>What have you learned so far?</span>
          <textarea
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Loose notes are fine. This is your understanding, not a summary."
          />
        </label>

        <NextActionField
          value={nextAction}
          onChange={setNextAction}
          placeholder="e.g. Read Meditations Book 3"
          hint="What's your next step into this topic?"
        />

        {/* ─── Multiple links ─── */}
        <div className="field full">
          <span>Reference links</span>
          <div className="milestone-list">
            {links.map((l, i) => (
              <div key={i} className="milestone-row-full">
                <ExternalLink size={12} style={{ color: "var(--muted)" }} />
                <input
                  type="url"
                  value={l.url}
                  onChange={(e) => updateLink(i, { url: e.target.value })}
                  placeholder="https://…"
                />
                <input
                  type="text"
                  value={l.label}
                  onChange={(e) => updateLink(i, { label: e.target.value })}
                  placeholder="Label (optional)"
                  style={{ maxWidth: 140 }}
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => removeLink(i)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                type="url"
                value={newLink}
                onChange={(e) => setNewLink(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addLink();
                  }
                }}
                placeholder="Add a reference URL…"
              />
              <button type="button" className="row-icon active" onClick={addLink}>
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Threads (subtopics with their own notes) ─── */}
        <div className="field full">
          <span>Threads to pull</span>
          <div className="knowledge-threads">
            {threads.map((t) => (
              <div key={t.id} className="knowledge-thread">
                <div className="knowledge-thread-head">
                  <input
                    type="text"
                    value={t.text}
                    onChange={(e) => updateThread(t.id, { text: e.target.value })}
                    placeholder="Subtopic or question…"
                    className="knowledge-thread-title"
                  />
                  <button
                    type="button"
                    className="row-icon"
                    onClick={() => removeThread(t.id)}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={t.note}
                  onChange={(e) => updateThread(t.id, { note: e.target.value })}
                  placeholder="Notes about this thread…"
                  className="knowledge-thread-note"
                />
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
              <button type="button" className="row-icon active" onClick={addThread}>
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Journal entries ─── */}
        <div className="field full">
          <span>Learning journal</span>
          <div className="knowledge-journal">
            {journalEntries.map((entry, i) => (
              <div key={i} className="knowledge-journal-entry">
                <small>{entry.date}</small>
                <p>{entry.text}</p>
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => removeJournalEntry(i)}
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
            <div className="knowledge-journal-add">
              <textarea
                rows={2}
                value={newJournal}
                onChange={(e) => setNewJournal(e.target.value)}
                placeholder="A thought, insight, or question that came up today…"
              />
              <button
                type="button"
                className="btn btn-soft btn-xs"
                onClick={addJournalEntry}
                disabled={!newJournal.trim()}
              >
                <Plus size={11} /> Add entry
              </button>
            </div>
          </div>
          <small className="field-hint">
            Timestamped thoughts as you go — like a mini Twitter thread with yourself.
          </small>
        </div>

        {/* ─── Cross-links ─── */}
        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="reference"
          label="Related media"
          filterSections={["media"]}
          hint="Books, articles, videos on this topic."
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Related knowledge topics"
          filterSections={["grow"]}
          filterTypes={["knowledge"]}
          hint="Other threads that connect to this one."
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="supports-goal"
          label="Feeds into these skills"
          filterSections={["grow"]}
          filterTypes={["skill"]}
          hint="Skills this knowledge deepens."
        />

        <label className="field full">
          <span>Tags</span>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Comma-separated"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}