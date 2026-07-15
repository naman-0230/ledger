"use client";

import { Clock, Heart, Plus, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { HubItem } from "@/lib/types";
import { todayISO } from "@/lib/utils";
import AddButton from "../shared/AddButton";
import Button from "../shared/Button";
import EmptyState from "../shared/EmptyState";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";

type Props = {
  items: HubItem[];
  onAdd: (type: string) => void;
  onEdit: (item: HubItem) => void;
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
};

type ProgressEntry = { date: string; note: string; stat?: string };

export default function HobbiesView({ items, onAdd, onEdit, onPatch }: Props) {
  const doing = items.filter((i) => (i.details as { state?: string }).state === "doing");
  const lookingForward = items.filter(
    (i) => (i.details as { state?: string }).state === "looking-forward",
  );
  const [logFor, setLogFor] = useState<HubItem | null>(null);

  return (
    <>
      <SectionIntro
        eyebrow="Make time for what makes you, you"
        title="Do the things that fill your cup."
        section="hobbies"
        onAdd={() => onAdd("hobby")}
        actionLabel="Add hobby"
      />

      {/* Currently doing */}
      <section className="hobbies-section">
        <div className="hobbies-section-head">
          <div>
            <span className="eyebrow">Currently doing</span>
            <h2>In your rotation</h2>
          </div>
          <AddButton section="hobbies" onClick={() => onAdd("hobby")} size="sm" label="New hobby" />
        </div>

        {doing.length ? (
          <div className="hobby-grid">
            {doing.map((hobby) => {
              const d = hobby.details as {
                kind?: string;
                timeInvested?: number;
                progressLog?: ProgressEntry[];
              };
              const log = d.progressLog ?? [];
              const recent = log.slice(-3).reverse();

              return (
                <Link key={hobby.id} href={`/item/${hobby.id}`} className="hobby-card">
                  <div className="hobby-head">
                    <div>
                      <StatusPill tone="dark">{d.kind === "mini" ? "Mini skill" : "Main hobby"}</StatusPill>
                      <h3>{hobby.title}</h3>
                    </div>
                    <div className="hobby-time">
                      {(d.timeInvested ?? 0) > 0 && (
                        <span>
                          <Clock size={12} /> {d.timeInvested}h
                        </span>
                      )}
                      <span>
                        <TrendingUp size={12} /> {log.length} entries
                      </span>
                    </div>
                  </div>

                  {hobby.note && <p className="hobby-why">{hobby.note}</p>}

                  {recent.length > 0 && (
                    <div className="hobby-log">
                      {recent.map((entry, i) => (
                        <div key={i} className="hobby-log-entry">
                          <small>{entry.date}</small>
                          <span>
                            {entry.note}
                            {entry.stat && <em> · {entry.stat}</em>}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    className="hobby-log-cta"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLogFor(hobby);
                    }}
                  >
                    <Plus size={12} /> Log progress
                  </button>
                </Link>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="Nothing in rotation."
            copy="Add the things you're actively spending time on."
            section="hobbies"
            onAdd={() => onAdd("hobby")}
          />
        )}
      </section>

      {/* Looking forward to */}
      <section className="hobbies-section">
        <div className="hobbies-section-head">
          <div>
            <span className="eyebrow">Looking forward to</span>
            <h2>Someday soon</h2>
          </div>
        </div>

        {lookingForward.length ? (
          <div className="looking-forward-grid">
            {lookingForward.map((hobby) => (
              <Link key={hobby.id} href={`/item/${hobby.id}`} className="looking-forward-card">
                <span className="lf-icon">
                  <Heart size={13} />
                </span>
                <div>
                  <strong>{hobby.title}</strong>
                  <small>{hobby.note || "Waiting for the right time."}</small>
                </div>
                <button
                  className="lf-start"
                  onClick={(e) => {
                    e.stopPropagation();
                    void onPatch(hobby.id, {
                      status: "active",
                      details: { ...(hobby.details ?? {}), state: "doing" },
                    });
                  }}
                >
                  Start now
                </button>
              </Link>
            ))}
          </div>
        ) : (
          <p className="muted-inline">Nothing on the horizon yet.</p>
        )}
      </section>

      {/* Progress log modal */}
      {logFor && (
        <ProgressLogModal
          hobby={logFor}
          onClose={() => setLogFor(null)}
          onSave={async (entry) => {
            const d = (logFor.details as { progressLog?: ProgressEntry[] }) ?? {};
            const newLog = [...(d.progressLog ?? []), entry];
            await onPatch(logFor.id, {
              details: { ...(logFor.details ?? {}), progressLog: newLog },
            });
            setLogFor(null);
          }}
        />
      )}
    </>
  );
}

// ─── Progress Log Mini-Modal ─────────────────────────────

function ProgressLogModal({
  hobby,
  onClose,
  onSave,
}: {
  hobby: HubItem;
  onClose: () => void;
  onSave: (entry: ProgressEntry) => Promise<void>;
}) {
  const [note, setNote] = useState("");
  const [stat, setStat] = useState("");
  const [date, setDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    setSaving(true);
    await onSave({ date, note: note.trim(), stat: stat.trim() || undefined });
  }

  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="entry-modal modal-sm modal-tone-rose">
        <header className="modal-head modal-head-rose">
          <div className="modal-tone-accent tone-rose-bg" />
          <div>
            <span className="eyebrow">Progress log</span>
            <h2>{hobby.title}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="modal-body">
          <form onSubmit={handle} className="modal-form">
            <label className="field full">
              <span>Date</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>

            <label className="field full">
              <span>What happened?</span>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Practiced scales for 30 min"
                autoFocus
              />
            </label>

            <label className="field full">
              <span>Stat (optional)</span>
              <input
                value={stat}
                onChange={(e) => setStat(e.target.value)}
                placeholder="e.g. ran 5k, read 20 pages"
              />
            </label>
          </form>
        </div>

        <footer className="modal-actions">
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" tone="rose" onClick={handle} disabled={saving || !note.trim()}>
            {saving ? "Saving…" : "Log entry"}
          </Button>
        </footer>
      </div>
    </div>
  );
}