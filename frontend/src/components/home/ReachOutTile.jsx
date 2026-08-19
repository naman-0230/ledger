import { ChevronRight, MessageCircle } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSetting } from "../../hooks/useSettings";
import PersonAvatar from "../shared/PersonAvatar";
import Button from "../shared/Button";
import { lsGet, lsSet, todayISO, isoAddDays } from "../../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;

const FREQUENCY_THRESHOLD_DAYS = {
  weekly: 14,
  monthly: 45,
  quarterly: 120,
  yearly: 400,
};

const SNOOZE_KEY = "daybook-reachout-snoozed";

function loadSnoozed() {
  try {
    const raw = lsGet(SNOOZE_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function saveSnoozed(map) {
  lsSet(SNOOZE_KEY, JSON.stringify(map));
}

function isSnoozed(itemId) {
  const map = loadSnoozed();
  const snoozedUntil = map[itemId];
  if (!snoozedUntil) return false;
  return todayISO() < snoozedUntil;
}

function snoozeItem(itemId, days = 7) {
  const map = loadSnoozed();
  map[itemId] = isoAddDays(todayISO(), days);
  saveSnoozed(map);
}

function daysSinceContact(iso) {
  if (!iso) return null;
  const now = new Date();
  const then = new Date(`${iso}T00:00:00`);
  return Math.floor((now.valueOf() - then.valueOf()) / 86_400_000);
}

function isStale(item) {
  const goal = item.details?.frequencyGoal;
  if (!goal) return false;
  const threshold = FREQUENCY_THRESHOLD_DAYS[goal] ?? 30;
  const lc = item.details?.lastContact;
  if (!lc) return true;
  const days = daysSinceContact(lc);
  return days !== null && days >= threshold;
}

export default function ReachOutTile({ items, onView, onRefresh }) {
  const navigate = useNavigate();
  const reachOutEnabled = useSetting("notif_reach_out", true);
  const [logFor, setLogFor] = useState(null);
  // Bump this to trigger local re-computation of reachOut list (for snooze)
  const [snoozeBump, setSnoozeBump] = useState(0);

  if (!reachOutEnabled) return null;

  const reachOut = items
    .filter(
      (i) =>
        i.section === "people" &&
        !i.isArchived &&
        isStale(i) &&
        !isSnoozed(i.id),
    )
    .map((i) => ({
      item: i,
      daysSince: daysSinceContact(i.details?.lastContact),
    }))
    .sort((a, b) => (b.daysSince ?? 9999) - (a.daysSince ?? 9999))
    .slice(0, 3);

  if (reachOut.length === 0) return null;

  async function saveInteraction(person, entry) {
    const d = person.details ?? {};
    const newLog = [...(d.interactionLog ?? []), entry];
    const nextDetails = {
      ...d,
      interactionLog: newLog,
      lastContact: entry.date,
    };
    try {
      await fetch(`${API_URL}/items/${person.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ details: nextDetails }),
      });
      setLogFor(null);
      onRefresh?.();
    } catch {
      // Silent
    }
  }

  return (
    <>
      <section className="reachout-tile card-shell">
        <div className="panel-head compact">
          <div>
            <span className="eyebrow">Stay in touch</span>
            <h2>
              <MessageCircle size={15} style={{ verticalAlign: "middle", marginRight: 6 }} />
              Time to reach out
            </h2>
          </div>
          {onView && (
            <button
              className="reachout-see-all"
              onClick={() => onView("people")}
              aria-label="Open People"
            >
              See all <ChevronRight size={13} />
            </button>
          )}
        </div>

        <div className="reachout-list">
          {reachOut.map(({ item, daysSince }) => {
            const d = item.details ?? {};
            return (
              <div key={item.id} className="reachout-row">
                <button
                  className="reachout-info"
                  onClick={() => navigate(`/item/${item.id}`)}
                >
                  <PersonAvatar
                    photo={d.photoUrl}
                    name={item.title}
                    size={40}
                    tone="pink"
                  />
                  <div>
                    <strong>{item.title}</strong>
                    <small>
                      {daysSince === null
                        ? "never logged"
                        : `${daysSince} days silent`}
                      {d.frequencyGoal && ` · goal: ${d.frequencyGoal}`}
                    </small>
                  </div>
                </button>
                <div className="reachout-actions">
                  <button
                    className="reachout-snooze-btn"
                    onClick={() => {
                      snoozeItem(item.id, 7);
                      // Trigger local re-render only — no page reload
                      setSnoozeBump((n) => n + 1);
                    }}
                    title="Snooze for 7 days"
                  >
                    Snooze
                  </button>
                  <button
                    className="reachout-log-btn"
                    onClick={() => setLogFor(item)}
                  >
                    Log
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {logFor && (
        <QuickLogModal
          person={logFor}
          onClose={() => setLogFor(null)}
          onSave={(entry) => saveInteraction(logFor, entry)}
        />
      )}
    </>
  );
}

// Mini quick-log modal
function QuickLogModal({ person, onClose, onSave }) {
  const [note, setNote] = useState("");
  const [type, setType] = useState("text");
  const [saving, setSaving] = useState(false);

  async function handle(e) {
    e.preventDefault();
    if (!note.trim()) return;
    setSaving(true);
    await onSave({
      date: todayISO(),
      type,
      note: note.trim(),
    });
  }

  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="entry-modal modal-sm modal-tone-pink">
        <header className="modal-head modal-head-pink">
          <div className="modal-tone-accent tone-pink-bg" />
          <div>
            <span className="eyebrow">Quick log</span>
            <h2>{person.title}</h2>
          </div>
          <button className="icon-button" onClick={onClose}>✕</button>
        </header>
        <div className="modal-body">
          <form onSubmit={handle} className="modal-form">
            <label className="field full">
              <span>Type</span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="log-modal-select"
              >
                <option value="call">Call</option>
                <option value="text">Text</option>
                <option value="meet">In person</option>
                <option value="video">Video</option>
                <option value="hangout">Hangout</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="field full">
              <span>What happened?</span>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="A quick note is enough."
                autoFocus
              />
            </label>
          </form>
        </div>
        <footer className="modal-actions">
          <Button variant="soft" type="button" onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            tone="pink"
            onClick={handle}
            disabled={saving || !note.trim()}
          >
            {saving ? "Saving…" : "Log"}
          </Button>
        </footer>
      </div>
    </div>
  );
}