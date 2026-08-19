import { Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { CURRENCIES } from "../../lib/constants";
import { useDefaultCurrency } from "../../hooks/useSettings";
import AreaPicker from "../shared/AreaPicker";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ItemLinksPicker from "../shared/ItemLinksPicker";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const STATUS_OPTIONS = [
  { value: "want to", label: "Want to buy" },
  { value: "received", label: "Owned / received" },
  { value: "dropped", label: "No longer want" },
];

const PRIORITY_OPTIONS = [
  { value: "must", label: "Must-have", hint: "Priority buy" },
  { value: "high", label: "High priority" },
  { value: "medium", label: "Medium" },
  { value: "someday", label: "Someday", hint: "No rush" },
];

export default function WishModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const defaultCurrency = useDefaultCurrency();

  // Core
  const [title, setTitle] = useState(existing?.title ?? "");
  const [status, setStatus] = useState(existing?.status ?? "want to");
  const [priority, setPriority] = useState(details.priority ?? "someday");
  const [category, setCategory] = useState(details.category ?? "");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? defaultCurrency);
  const [originalPrice, setOriginalPrice] = useState(details.originalPrice ?? "");
  const [purpose, setPurpose] = useState(details.purpose ?? "");
  const [seenAt, setSeenAt] = useState(details.seenAt ?? "");
  const [link, setLink] = useState(details.link ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);

  // Images (URL list — attachments via detail page)
  const [imageUrls, setImageUrls] = useState(() => {
    if (Array.isArray(details.imageUrls)) return details.imageUrls;
    if (details.imageUrl) return [details.imageUrl]; // migrate old single-image
    return [];
  });
  const [newImageUrl, setNewImageUrl] = useState("");

  // Alternatives (I'm choosing between X, Y, Z)
  const [alternatives, setAlternatives] = useState(details.alternatives ?? []);
  const [newAlt, setNewAlt] = useState("");

  // Gift for
  const [isGift, setIsGift] = useState(Boolean(details.isGift));

  // Revisit / cool-off
  const [revisitDate, setRevisitDate] = useState(details.revisitDate ?? "");

  // Purchase decision journal (mostly for future — Round 3)
  const [decisionNote, setDecisionNote] = useState(details.decisionNote ?? "");

  // Received date (auto-stamped on save if status flips to received without one)
  const [receivedDate, setReceivedDate] = useState(details.receivedDate ?? "");

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function addImage() {
    if (!newImageUrl.trim()) return;
    setImageUrls([...imageUrls, newImageUrl.trim()]);
    setNewImageUrl("");
  }

  function addAlternative() {
    if (!newAlt.trim()) return;
    setAlternatives([...alternatives, newAlt.trim()]);
    setNewAlt("");
  }

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;

    const parsedTags = tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);

    // Auto-stamp received date if flipping to received and no date set
    const wasReceived = existing?.status === "received";
    const isNowReceived = status === "received";
    const finalReceivedDate =
      isNowReceived && !wasReceived && !receivedDate
        ? new Date().toISOString().slice(0, 10)
        : receivedDate;

    const ok = await save({
      section: "wishlist",
      type: "wish",
      title,
      status,
      amount: amount || null,
      currency,
      note: note.trim() || null,
      areaId,
      tags: parsedTags,
      isPinned: pinned,
      details: {
        category: category.trim() || undefined,
        priority,
        originalPrice: originalPrice || undefined,
        purpose: purpose.trim() || undefined,
        seenAt: seenAt.trim() || undefined,
        link: link.trim() || undefined,
        imageUrls,
        alternatives,
        isGift,
        revisitDate: revisitDate || undefined,
        decisionNote: decisionNote.trim() || undefined,
        receivedDate: finalReceivedDate || undefined,
      },
    });
    if (ok) onClose();
  }

  const hasDiscount =
    originalPrice && amount && Number(originalPrice) > Number(amount);
  const discountPct = hasDiscount
    ? Math.round(((Number(originalPrice) - Number(amount)) / Number(originalPrice)) * 100)
    : null;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Wishlist"
      title={existing ? "Update item" : "Add to your wishlist"}
      tone="orange"
      size="lg"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="orange"
            onClick={handle}
            disabled={saving || !title.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add to wishlist"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Item name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Ergonomic keyboard, ceramic knife set"
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Category (freeform)</span>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. kitchen, tech, home, gift"
              maxLength={40}
            />
          </label>
          <label className="field">
            <span>Priority</span>
            <Dropdown
              options={PRIORITY_OPTIONS}
              value={priority}
              onChange={setPriority}
              fullWidth
            />
          </label>
        </div>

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
            <span>Area (optional)</span>
            <AreaPicker value={areaId} onChange={setAreaId} />
          </label>
        </div>

        {/* Price + original price for deal tracking */}
        <div className="form-grid">
          <label className="field">
            <span>Price</span>
            <div className="amount-input">
              <Dropdown
                options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                value={currency}
                onChange={setCurrency}
                size="sm"
              />
              <input
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </label>
          <label className="field">
            <span>Original price (if on sale)</span>
            <input
              type="number"
              step="0.01"
              value={originalPrice}
              onChange={(e) => setOriginalPrice(e.target.value)}
              placeholder="Optional"
            />
            {hasDiscount && (
              <small className="field-hint" style={{ color: "rgb(21, 128, 61)" }}>
                💰 {discountPct}% off — you'd save {currency === "INR" ? "₹" : "$"}
                {(Number(originalPrice) - Number(amount)).toFixed(2)}
              </small>
            )}
          </label>
        </div>

        {/* Purpose — impulse control field */}
        <label className="field full">
          <span>Why do you want this?</span>
          <textarea
            rows={2}
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="The honest reason. Helps you decide later."
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Seen at (optional)</span>
            <input
              value={seenAt}
              onChange={(e) => setSeenAt(e.target.value)}
              placeholder="Store, Instagram, friend's place…"
            />
          </label>
          <label className="field">
            <span>Product link</span>
            <input
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://…"
            />
          </label>
        </div>

        {/* Images */}
        <div className="field full">
          <span>Images (URLs)</span>
          <div className="milestone-list">
            {imageUrls.map((url, i) => (
              <div key={i} className="milestone-row">
                <input
                  type="url"
                  value={url}
                  onChange={(e) =>
                    setImageUrls(imageUrls.map((x, j) => (j === i ? e.target.value : x)))
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => setImageUrls(imageUrls.filter((_, j) => j !== i))}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                type="url"
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addImage();
                  }
                }}
                placeholder="Image URL"
              />
              <button type="button" className="row-icon active" onClick={addImage}>
                <Plus size={13} />
              </button>
            </div>
          </div>
          <small className="field-hint">
            Attach files from the detail page after saving.
          </small>
        </div>

        {/* Alternatives */}
        <div className="field full">
          <span>Alternatives you're considering</span>
          <div className="milestone-list">
            {alternatives.map((alt, i) => (
              <div key={i} className="milestone-row">
                <input
                  type="text"
                  value={alt}
                  onChange={(e) =>
                    setAlternatives(
                      alternatives.map((x, j) => (j === i ? e.target.value : x)),
                    )
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => setAlternatives(alternatives.filter((_, j) => j !== i))}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newAlt}
                onChange={(e) => setNewAlt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addAlternative();
                  }
                }}
                placeholder="Alternative you're comparing"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addAlternative}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* Revisit / cool-off */}
        <label className="field full">
          <span>Revisit date (optional cool-off)</span>
          <input
            type="date"
            value={revisitDate}
            onChange={(e) => setRevisitDate(e.target.value)}
          />
          <small className="field-hint">
            Set a date to reconsider. Helps with impulse buying.
          </small>
        </label>

        {/* Received date */}
        {status === "received" && (
          <label className="field full">
            <span>Received date</span>
            <input
              type="date"
              value={receivedDate}
              onChange={(e) => setReceivedDate(e.target.value)}
            />
            <small className="field-hint">
              Auto-stamped when you flipped to "received."
            </small>
          </label>
        )}

        {/* Gift for */}
        <label className="pin-line">
          <input
            type="checkbox"
            checked={isGift}
            onChange={(e) => setIsGift(e.target.checked)}
          />
          This is a gift for someone
        </label>

        {isGift && (
          <ItemLinksPicker
            currentItemId={existing?.id}
            linkType="related"
            label="Gift for"
            filterSections={["people"]}
            hint="Who is this gift for?"
          />
        )}

        {/* Cross-links */}
        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Related to (hobby, skill, media)"
          filterSections={["hobbies", "grow", "media"]}
          hint="Is this for a hobby, learning goal, or media?"
        />

        {/* Decision journal */}
        <label className="field full">
          <span>Decision notes</span>
          <textarea
            rows={2}
            value={decisionNote}
            onChange={(e) => setDecisionNote(e.target.value)}
            placeholder="Why you decided to buy, skip, or drop this."
          />
        </label>

        {/* Note */}
        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Anything else — specs, thoughts, warnings"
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
          Pin to Home
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}