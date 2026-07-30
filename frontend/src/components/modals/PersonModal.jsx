import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import Button from "../shared/Button";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

export default function PersonModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [name, setName] = useState(existing?.title ?? "");
  const [relationship, setRelationship] = useState(details.relationship ?? "");
  const [birthday, setBirthday] = useState(details.birthday ?? "");
  const [anniversary, setAnniversary] = useState(details.anniversary ?? "");
  const [anniversaryLabel, setAnniversaryLabel] = useState(
    details.anniversaryLabel ?? "",
  );
  const [giftIdeas, setGiftIdeas] = useState(details.giftIdeas ?? []);
  const [newGift, setNewGift] = useState("");
  const [note, setNote] = useState(existing?.note ?? "");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function addGift() {
    if (!newGift.trim()) return;
    setGiftIdeas([...giftIdeas, newGift.trim()]);
    setNewGift("");
  }

  async function handle(e) {
    e.preventDefault();
    if (!name.trim()) return;
    const ok = await save({
      section: "people",
      type: "person",
      title: name,
      note: note.trim() || null,
      status: existing?.status ?? "active",
      dueDate: birthday || null, // keep birthday as dueDate for legacy notification logic
      details: {
        birthday: birthday || undefined,
        anniversary: anniversary || undefined,
        anniversaryLabel: anniversaryLabel.trim() || undefined,
        relationship,
        giftIdeas,
      },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Person"
      title={existing ? "Update person" : "Add someone important"}
      tone="pink"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="pink"
            onClick={handle}
            disabled={saving || !name.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add person"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <div className="form-grid">
          <label className="field">
            <span>Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sam"
              autoFocus
            />
          </label>
          <label className="field">
            <span>Relationship</span>
            <input
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              placeholder="friend, mom, coworker…"
            />
          </label>
        </div>

        <label className="field full">
          <span>Birthday</span>
          <input
            type="date"
            value={birthday}
            onChange={(e) => setBirthday(e.target.value)}
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Anniversary (optional)</span>
            <input
              type="date"
              value={anniversary}
              onChange={(e) => setAnniversary(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Anniversary label</span>
            <input
              value={anniversaryLabel}
              onChange={(e) => setAnniversaryLabel(e.target.value)}
              placeholder="wedding, met, friendship…"
              disabled={!anniversary}
            />
          </label>
        </div>

        <div className="field full">
          <span>Gift ideas</span>
          <div className="milestone-list">
            {giftIdeas.map((g, i) => (
              <div key={i} className="milestone-row">
                <span style={{ color: "var(--muted)" }}>·</span>
                <input
                  value={g}
                  onChange={(e) =>
                    setGiftIdeas(
                      giftIdeas.map((x, j) => (j === i ? e.target.value : x)),
                    )
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() =>
                    setGiftIdeas(giftIdeas.filter((_, j) => j !== i))
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newGift}
                onChange={(e) => setNewGift(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addGift();
                  }
                }}
                placeholder="Add an idea…"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addGift}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        <label className="field full">
          <span>Notes — things that matter to them</span>
          <textarea
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Favorite things, allergies, stories to remember…"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}