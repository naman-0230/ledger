import { Plus, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import { useSetting } from "../../hooks/useSettings";
import AreaPicker from "../shared/AreaPicker";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import InteractionLog from "../shared/InteractionLog";
import ItemLinksPicker from "../shared/ItemLinksPicker";
import NextActionField from "../shared/NextActionField";
import PersonAvatar from "../shared/PersonAvatar";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const CATEGORY_OPTIONS = [
  { value: "", label: "— Uncategorized —" },
  { value: "family", label: "Family" },
  { value: "close-friend", label: "Close friend" },
  { value: "friend", label: "Friend" },
  { value: "work", label: "Work / colleague" },
  { value: "mentor", label: "Mentor" },
  { value: "acquaintance", label: "Acquaintance" },
  { value: "other", label: "Other" },
];

const FREQUENCY_OPTIONS = [
  { value: "", label: "— No goal —" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "yearly", label: "Yearly" },
];

const COMM_PREF_OPTIONS = [
  { value: "", label: "— No preference —" },
  { value: "text", label: "Text / message" },
  { value: "call", label: "Phone call" },
  { value: "video", label: "Video call" },
  { value: "in-person", label: "In person" },
  { value: "email", label: "Email" },
  { value: "any", label: "Any" },
];

function newId() {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function PersonModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const defaultFrequency = useSetting("default_people_frequency", "");

  // ─── Core ─────────────
  const [name, setName] = useState(existing?.title ?? "");
  const [relationship, setRelationship] = useState(details.relationship ?? "");
  const [category, setCategory] = useState(details.category ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);
  const [photoUrl, setPhotoUrl] = useState(details.photoUrl ?? "");

  // ─── Dates ─────────────
  const [birthday, setBirthday] = useState(details.birthday ?? "");
  const [anniversary, setAnniversary] = useState(details.anniversary ?? "");
  const [anniversaryLabel, setAnniversaryLabel] = useState(details.anniversaryLabel ?? "");
  const [howWeMet, setHowWeMet] = useState(details.howWeMet ?? "");
  const [location, setLocation] = useState(details.location ?? "");

  // ─── Important dates (beyond bday/anniv) ─────────────
  const [importantDates, setImportantDates] = useState(() =>
    (details.importantDates ?? []).map((d) => ({
      id: d.id ?? newId(),
      label: d.label ?? "",
      date: d.date ?? "",
      showOnCalendar: d.showOnCalendar ?? false,
    })),
  );
  const [newDateLabel, setNewDateLabel] = useState("");
  const [newDateValue, setNewDateValue] = useState("");

  // ─── Contact info ─────────────
  const contact = details.contact ?? {};
  const [phone, setPhone] = useState(contact.phone ?? "");
  const [email, setEmail] = useState(contact.email ?? "");
  const [address, setAddress] = useState(contact.address ?? "");
  const [instagram, setInstagram] = useState(contact.instagram ?? "");
  const [linkedin, setLinkedIn] = useState(contact.linkedin ?? "");
  const [twitter, setTwitter] = useState(contact.twitter ?? "");
  const [whatsapp, setWhatsapp] = useState(contact.whatsapp ?? "");
  const [otherLinks, setOtherLinks] = useState(contact.other ?? []);
  const [newLinkLabel, setNewLinkLabel] = useState("");
  const [newLinkValue, setNewLinkValue] = useState("");

  // ─── Favorites ─────────────
  const favorites = details.favorites ?? {};
  const [favFood, setFavFood] = useState(favorites.food ?? "");
  const [favDrink, setFavDrink] = useState(favorites.drink ?? "");
  const [favMusic, setFavMusic] = useState(favorites.music ?? "");
  const [favColor, setFavColor] = useState(favorites.color ?? "");
  const [favOther, setFavOther] = useState(favorites.other ?? []);
  const [newFavLabel, setNewFavLabel] = useState("");
  const [newFavValue, setNewFavValue] = useState("");

  const [dislikes, setDislikes] = useState(details.dislikes ?? "");
  const [allergies, setAllergies] = useState(details.allergies ?? "");

  // ─── Family members ─────────────
  const [familyMembers, setFamilyMembers] = useState(() =>
    (details.familyMembers ?? []).map((m) => ({
      id: m.id ?? newId(),
      name: m.name ?? "",
      relationship: m.relationship ?? "",
    })),
  );
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberRel, setNewMemberRel] = useState("");

  // ─── Communication ─────────────
  const [communicationPref, setCommunicationPref] = useState(details.communicationPref ?? "");
  const [frequencyGoal, setFrequencyGoal] = useState(details.frequencyGoal ?? defaultFrequency);
  const [lastContact, setLastContact] = useState(details.lastContact ?? "");
  const [nextAction, setNextAction] = useState(details.nextAction ?? "");

  // ─── Gift ideas — enhanced (given tracking) ─────────────
  const [giftIdeas, setGiftIdeas] = useState(() => {
    const raw = details.giftIdeas ?? [];
    return raw.map((g) => {
      // Migrate old string format
      if (typeof g === "string") {
        return { id: newId(), text: g, given: false, givenDate: "", occasion: "" };
      }
      return {
        id: g.id ?? newId(),
        text: g.text ?? "",
        given: Boolean(g.given),
        givenDate: g.givenDate ?? "",
        occasion: g.occasion ?? "",
      };
    });
  });
  const [newGift, setNewGift] = useState("");

  // ─── Interaction log ─────────────
  const [interactionLog, setInteractionLog] = useState(details.interactionLog ?? []);

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  // ─── Helpers ─────────────
  function addImportantDate() {
    if (!newDateLabel.trim() || !newDateValue) return;
    setImportantDates([
      ...importantDates,
      { id: newId(), label: newDateLabel.trim(), date: newDateValue, showOnCalendar: false },
    ]);
    setNewDateLabel("");
    setNewDateValue("");
  }

  function addOtherLink() {
    if (!newLinkLabel.trim() || !newLinkValue.trim()) return;
    setOtherLinks([
      ...otherLinks,
      { label: newLinkLabel.trim(), value: newLinkValue.trim() },
    ]);
    setNewLinkLabel("");
    setNewLinkValue("");
  }

  function addFavOther() {
    if (!newFavLabel.trim() || !newFavValue.trim()) return;
    setFavOther([
      ...favOther,
      { label: newFavLabel.trim(), value: newFavValue.trim() },
    ]);
    setNewFavLabel("");
    setNewFavValue("");
  }

  function addFamilyMember() {
    if (!newMemberName.trim()) return;
    setFamilyMembers([
      ...familyMembers,
      { id: newId(), name: newMemberName.trim(), relationship: newMemberRel.trim() },
    ]);
    setNewMemberName("");
    setNewMemberRel("");
  }

  function addGift() {
    if (!newGift.trim()) return;
    setGiftIdeas([
      ...giftIdeas,
      { id: newId(), text: newGift.trim(), given: false, givenDate: "", occasion: "" },
    ]);
    setNewGift("");
  }

  function toggleGiftGiven(id) {
    setGiftIdeas(
      giftIdeas.map((g) =>
        g.id === id
          ? {
              ...g,
              given: !g.given,
              givenDate: !g.given ? new Date().toISOString().slice(0, 10) : "",
            }
          : g,
      ),
    );
  }

  // ─── Save ─────────────
  async function handle(e) {
    e.preventDefault();
    if (!name.trim()) return;

    const parsedTags = tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);

    // Auto-set yearly recurrence if birthday is set (calendar picks up)
    const hasBirthday = Boolean(birthday);

    const ok = await save({
      section: "people",
      type: "person",
      title: name,
      note: note.trim() || null,
      status: existing?.status ?? "active",
      areaId,
      tags: parsedTags,
      isPinned: pinned,
      // Legacy: keep birthday as dueDate for notification systems
      dueDate: birthday || null,
      // NEW: recurrence for calendar
      recurrence: hasBirthday ? "yearly" : null,
      recurrenceInterval: hasBirthday ? 1 : null,
      details: {
        photoUrl: photoUrl.trim() || undefined,
        relationship,
        category: category || undefined,
        birthday: birthday || undefined,
        anniversary: anniversary || undefined,
        anniversaryLabel: anniversaryLabel.trim() || undefined,
        howWeMet: howWeMet.trim() || undefined,
        location: location.trim() || undefined,
        importantDates,
        contact: {
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          address: address.trim() || undefined,
          instagram: instagram.trim() || undefined,
          linkedin: linkedin.trim() || undefined,
          twitter: twitter.trim() || undefined,
          whatsapp: whatsapp.trim() || undefined,
          other: otherLinks,
        },
        favorites: {
          food: favFood.trim() || undefined,
          drink: favDrink.trim() || undefined,
          music: favMusic.trim() || undefined,
          color: favColor.trim() || undefined,
          other: favOther,
        },
        dislikes: dislikes.trim() || undefined,
        allergies: allergies.trim() || undefined,
        familyMembers,
        communicationPref: communicationPref || undefined,
        frequencyGoal: frequencyGoal || undefined,
        lastContact: lastContact || undefined,
        nextAction: nextAction.trim() || undefined,
        giftIdeas,
        interactionLog,
      },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Person"
      title={existing?.id ? "Update person" : "Add someone important"}
      tone="pink"
      size="lg"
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
            {saving ? "Saving…" : existing?.id ? "Save" : "Add person"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        {/* ─── Avatar preview + photo URL ─── */}
        <div className="person-modal-avatar-row">
          <PersonAvatar photo={photoUrl} name={name} size={72} tone="pink" />
          <div className="person-modal-avatar-input">
            <label className="field full" style={{ margin: 0 }}>
              <span>Photo URL (optional)</span>
              <input
                type="url"
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="https://…"
              />
              <small className="field-hint">
                Add file attachments from the detail page after saving.
              </small>
            </label>
          </div>
        </div>

        {/* ─── Core ─── */}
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
            <span>Relationship (freeform)</span>
            <input
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              placeholder="friend, mom, coworker…"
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

        <label className="field full">
          <span>Location / city</span>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Bangalore, remote, moves around"
          />
        </label>

        {/* ─── Birthday + Anniversary ─── */}
        <div className="form-grid">
          <label className="field">
            <span>Birthday</span>
            <input
              type="date"
              value={birthday}
              onChange={(e) => setBirthday(e.target.value)}
            />
            <small className="field-hint">
              Automatically appears on calendar every year.
            </small>
          </label>
          <label className="field">
            <span>Anniversary (optional)</span>
            <input
              type="date"
              value={anniversary}
              onChange={(e) => setAnniversary(e.target.value)}
            />
          </label>
        </div>

        <label className="field full">
          <span>Anniversary label</span>
          <input
            value={anniversaryLabel}
            onChange={(e) => setAnniversaryLabel(e.target.value)}
            placeholder="wedding, met, friendship…"
            disabled={!anniversary}
          />
        </label>

        {/* ─── Important dates ─── */}
        <div className="field full">
          <span>Other important dates</span>
          <div className="important-dates-list">
            {importantDates.map((d) => (
              <div key={d.id} className="important-date-row">
                <input
                  type="text"
                  value={d.label}
                  onChange={(e) =>
                    setImportantDates(
                      importantDates.map((x) =>
                        x.id === d.id ? { ...x, label: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Label (e.g. sobriety, graduation)"
                  className="important-date-label"
                />
                <input
                  type="date"
                  value={d.date}
                  onChange={(e) =>
                    setImportantDates(
                      importantDates.map((x) =>
                        x.id === d.id ? { ...x, date: e.target.value } : x,
                      ),
                    )
                  }
                  className="important-date-value"
                />
                <label
                  className="important-date-cal-toggle"
                  title="Show on calendar every year"
                >
                  <input
                    type="checkbox"
                    checked={d.showOnCalendar}
                    onChange={(e) =>
                      setImportantDates(
                        importantDates.map((x) =>
                          x.id === d.id
                            ? { ...x, showOnCalendar: e.target.checked }
                            : x,
                        ),
                      )
                    }
                  />
                  <span>📅</span>
                </label>
                <button
                  type="button"
                  className="row-icon"
                  onClick={() =>
                    setImportantDates(importantDates.filter((x) => x.id !== d.id))
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="important-date-add">
              <input
                type="text"
                value={newDateLabel}
                onChange={(e) => setNewDateLabel(e.target.value)}
                placeholder="Label…"
                className="important-date-label"
              />
              <input
                type="date"
                value={newDateValue}
                onChange={(e) => setNewDateValue(e.target.value)}
                className="important-date-value"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addImportantDate}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
          <small className="field-hint">
            Toggle 📅 to make a date appear yearly on your calendar.
          </small>
        </div>

        {/* ─── How we met + note ─── */}
        <label className="field full">
          <span>How we met</span>
          <textarea
            rows={2}
            value={howWeMet}
            onChange={(e) => setHowWeMet(e.target.value)}
            placeholder="The origin story — where, when, first impression."
          />
        </label>

        {/* ─── Contact info ─── */}
        <div className="modal-section-header">
          <span>Contact info</span>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Phone</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91…"
            />
          </label>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </label>
        </div>

        <label className="field full">
          <span>Address</span>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="City, area, or full address"
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Instagram</span>
            <input
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              placeholder="@handle"
            />
          </label>
          <label className="field">
            <span>WhatsApp</span>
            <input
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="+91…"
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>LinkedIn</span>
            <input
              value={linkedin}
              onChange={(e) => setLinkedIn(e.target.value)}
              placeholder="handle or URL"
            />
          </label>
          <label className="field">
            <span>Twitter / X</span>
            <input
              value={twitter}
              onChange={(e) => setTwitter(e.target.value)}
              placeholder="@handle"
            />
          </label>
        </div>

        <div className="field full">
          <span>Other links</span>
          <div className="milestone-list">
            {otherLinks.map((l, i) => (
              <div key={i} className="milestone-row-full">
                <input
                  type="text"
                  value={l.label}
                  onChange={(e) =>
                    setOtherLinks(
                      otherLinks.map((x, j) =>
                        j === i ? { ...x, label: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Label"
                />
                <input
                  type="text"
                  value={l.value}
                  onChange={(e) =>
                    setOtherLinks(
                      otherLinks.map((x, j) =>
                        j === i ? { ...x, value: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Value / URL"
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() =>
                    setOtherLinks(otherLinks.filter((_, j) => j !== i))
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                type="text"
                value={newLinkLabel}
                onChange={(e) => setNewLinkLabel(e.target.value)}
                placeholder="Label"
              />
              <input
                type="text"
                value={newLinkValue}
                onChange={(e) => setNewLinkValue(e.target.value)}
                placeholder="Value / URL"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addOtherLink}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Communication preferences ─── */}
        <div className="modal-section-header">
          <span>Staying in touch</span>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Preferred channel</span>
            <Dropdown
              options={COMM_PREF_OPTIONS}
              value={communicationPref}
              onChange={setCommunicationPref}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Contact frequency goal</span>
            <Dropdown
              options={FREQUENCY_OPTIONS}
              value={frequencyGoal}
              onChange={setFrequencyGoal}
              fullWidth
            />
          </label>
        </div>

        <label className="field full">
          <span>Last contact</span>
          <input
            type="date"
            value={lastContact}
            onChange={(e) => setLastContact(e.target.value)}
          />
          <small className="field-hint">
            Auto-updates when you log an interaction below.
          </small>
        </label>

        <NextActionField
          value={nextAction}
          onChange={setNextAction}
          placeholder="e.g. Send them the podcast episode"
          hint="What's the next thing to do or ask?"
        />

        {/* ─── Favorites ─── */}
        <div className="modal-section-header">
          <span>Favorites & preferences</span>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Food</span>
            <input
              value={favFood}
              onChange={(e) => setFavFood(e.target.value)}
              placeholder="e.g. sushi, mom's biryani"
            />
          </label>
          <label className="field">
            <span>Drink</span>
            <input
              value={favDrink}
              onChange={(e) => setFavDrink(e.target.value)}
              placeholder="e.g. iced latte, red wine"
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Music / artist</span>
            <input
              value={favMusic}
              onChange={(e) => setFavMusic(e.target.value)}
              placeholder="e.g. Fleetwood Mac"
            />
          </label>
          <label className="field">
            <span>Color</span>
            <input
              value={favColor}
              onChange={(e) => setFavColor(e.target.value)}
              placeholder="e.g. forest green"
            />
          </label>
        </div>

        <div className="field full">
          <span>Other favorites</span>
          <div className="milestone-list">
            {favOther.map((f, i) => (
              <div key={i} className="milestone-row-full">
                <input
                  type="text"
                  value={f.label}
                  onChange={(e) =>
                    setFavOther(
                      favOther.map((x, j) =>
                        j === i ? { ...x, label: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Category (e.g. author, sport)"
                />
                <input
                  type="text"
                  value={f.value}
                  onChange={(e) =>
                    setFavOther(
                      favOther.map((x, j) =>
                        j === i ? { ...x, value: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Value"
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => setFavOther(favOther.filter((_, j) => j !== i))}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                type="text"
                value={newFavLabel}
                onChange={(e) => setNewFavLabel(e.target.value)}
                placeholder="Category"
              />
              <input
                type="text"
                value={newFavValue}
                onChange={(e) => setNewFavValue(e.target.value)}
                placeholder="Value"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addFavOther}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Dislikes / avoid</span>
            <input
              value={dislikes}
              onChange={(e) => setDislikes(e.target.value)}
              placeholder="Things they don't enjoy"
            />
          </label>
          <label className="field">
            <span>Allergies</span>
            <input
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              placeholder="Food, materials, etc."
            />
          </label>
        </div>

        {/* ─── Family members ─── */}
        <div className="modal-section-header">
          <span>Family / important people in their life</span>
        </div>

        <div className="field full">
          <div className="milestone-list">
            {familyMembers.map((m) => (
              <div key={m.id} className="milestone-row-full">
                <input
                  type="text"
                  value={m.name}
                  onChange={(e) =>
                    setFamilyMembers(
                      familyMembers.map((x) =>
                        x.id === m.id ? { ...x, name: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Name"
                />
                <input
                  type="text"
                  value={m.relationship}
                  onChange={(e) =>
                    setFamilyMembers(
                      familyMembers.map((x) =>
                        x.id === m.id ? { ...x, relationship: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Relationship (partner, kid, sibling)"
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() =>
                    setFamilyMembers(familyMembers.filter((x) => x.id !== m.id))
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                type="text"
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                placeholder="Name"
              />
              <input
                type="text"
                value={newMemberRel}
                onChange={(e) => setNewMemberRel(e.target.value)}
                placeholder="Relationship"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addFamilyMember}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
          <small className="field-hint">
            Freeform for casual mentions. Link to a full person via cross-links below if they're also in your list.
          </small>
        </div>

        {/* ─── Gift ideas — enhanced ─── */}
        <div className="modal-section-header">
          <span>Gift ideas</span>
        </div>

        <div className="field full">
          <div className="milestone-list">
            {giftIdeas.map((g) => (
              <div key={g.id} className={`milestone-row-full ${g.given ? "gift-given" : ""}`}>
                <input
                  type="checkbox"
                  checked={g.given}
                  onChange={() => toggleGiftGiven(g.id)}
                  title={g.given ? "Given" : "Mark as given"}
                />
                <input
                  type="text"
                  value={g.text}
                  onChange={(e) =>
                    setGiftIdeas(
                      giftIdeas.map((x) =>
                        x.id === g.id ? { ...x, text: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Gift idea…"
                  className={g.given ? "milestone-done" : ""}
                />
                <input
                  type="text"
                  value={g.occasion}
                  onChange={(e) =>
                    setGiftIdeas(
                      giftIdeas.map((x) =>
                        x.id === g.id ? { ...x, occasion: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Occasion"
                  style={{ maxWidth: 140 }}
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => setGiftIdeas(giftIdeas.filter((x) => x.id !== g.id))}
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
              <button type="button" className="row-icon active" onClick={addGift}>
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Interaction log ─── */}
        <InteractionLog
          entries={interactionLog}
          onChange={(newLog) => {
            setInteractionLog(newLog);
            // Auto-update lastContact to the most recent entry date
            const dates = newLog.map((e) => e.date).filter(Boolean).sort();
            if (dates.length > 0) {
              const mostRecent = dates[dates.length - 1];
              if (!lastContact || mostRecent > lastContact) {
                setLastContact(mostRecent);
              }
            }
          }}
          compact={interactionLog.length > 0}
        />

        {/* ─── Cross-links ─── */}
        <div className="modal-section-header">
          <span>Linked items</span>
        </div>

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Shared hobbies & interests"
          filterSections={["hobbies", "grow"]}
          hint="Hobbies you do together, or shared skills/knowledge."
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="reference"
          label="Media they recommended"
          filterSections={["media"]}
          hint="Books, movies, shows, music they turned you onto."
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Trips together"
          filterSections={["travel"]}
          filterTypes={["trip"]}
          hint="Travel you've done together."
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Related people"
          filterSections={["people"]}
          hint="Mutual friends, family connections, introduced through them."
        />

        {/* ─── Note ─── */}
        <label className="field full">
          <span>Notes — things that matter to them</span>
          <textarea
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Stories, quirks, meaningful moments…"
          />
        </label>

        {/* ─── Tags + Pin ─── */}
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
          Pin to Home
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}