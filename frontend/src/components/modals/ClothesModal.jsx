import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { CLOTHES_CATEGORIES, CURRENCIES } from "../../lib/constants";
import { useDefaultCurrency } from "../../hooks/useSettings";
import AreaPicker from "../shared/AreaPicker";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ItemLinksPicker from "../shared/ItemLinksPicker";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const CAT_LABELS = {
  upper: "Upper wear",
  lower: "Lower wear",
  shoes: "Shoes",
  accessories: "Accessories",
};

const PRIORITY_OPTIONS = [
  { value: "must", label: "Must-have", hint: "Priority buy" },
  { value: "high", label: "High priority" },
  { value: "medium", label: "Medium" },
  { value: "someday", label: "Someday", hint: "No rush" },
];

const STATUS_OPTIONS = [
  { value: "want to", label: "Want to buy" },
  { value: "received", label: "Owned / received" },
  { value: "dropped", label: "No longer want" },
];

const OCCASION_OPTIONS = [
  { value: "", label: "— No occasion —" },
  { value: "casual", label: "Casual / everyday" },
  { value: "work", label: "Work" },
  { value: "formal", label: "Formal" },
  { value: "activewear", label: "Activewear / gym" },
  { value: "outdoor", label: "Outdoor / adventure" },
  { value: "loungewear", label: "Loungewear / sleep" },
  { value: "special", label: "Special event" },
];

const SEASON_OPTIONS = [
  { value: "", label: "— Any season —" },
  { value: "summer", label: "Summer" },
  { value: "winter", label: "Winter" },
  { value: "monsoon", label: "Monsoon / rain" },
  { value: "spring", label: "Spring" },
  { value: "autumn", label: "Autumn / fall" },
  { value: "all", label: "All-season" },
];

export default function ClothesModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const defaultCurrency = useDefaultCurrency();

  // Core
  const [title, setTitle] = useState(existing?.title ?? "");
  const [category, setCategory] = useState(details.category ?? "upper");
  const [priority, setPriority] = useState(details.priority ?? "someday");
  const [status, setStatus] = useState(existing?.status ?? "want to");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? defaultCurrency);
  const [originalPrice, setOriginalPrice] = useState(details.originalPrice ?? "");
  const [link, setLink] = useState(details.link ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);

  // Clothes-specific
  const [brand, setBrand] = useState(details.brand ?? "");
  const [size, setSize] = useState(details.size ?? "");
  const [color, setColor] = useState(details.color ?? "");
  const [material, setMaterial] = useState(details.material ?? "");
  const [occasion, setOccasion] = useState(details.occasion ?? "");
  const [season, setSeason] = useState(details.season ?? "");
  const [fitNotes, setFitNotes] = useState(details.fitNotes ?? "");

  // Purpose (impulse control)
  const [purpose, setPurpose] = useState(details.purpose ?? "");
  const [seenAt, setSeenAt] = useState(details.seenAt ?? "");

  // Images (URL list)
  const [imageUrls, setImageUrls] = useState(() => {
    if (Array.isArray(details.imageUrls)) return details.imageUrls;
    if (details.imageUrl) return [details.imageUrl];
    return [];
  });
  const [newImageUrl, setNewImageUrl] = useState("");

  // Alternatives
  const [alternatives, setAlternatives] = useState(details.alternatives ?? []);
  const [newAlt, setNewAlt] = useState("");

  // Gift for
  const [isGift, setIsGift] = useState(Boolean(details.isGift));

  // Revisit / cool-off
  const [revisitDate, setRevisitDate] = useState(details.revisitDate ?? "");

  // Decision journal
  const [decisionNote, setDecisionNote] = useState(details.decisionNote ?? "");

  // Received date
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

    const wasReceived = existing?.status === "received";
    const isNowReceived = status === "received";
    const finalReceivedDate =
      isNowReceived && !wasReceived && !receivedDate
        ? new Date().toISOString().slice(0, 10)
        : receivedDate;

    const ok = await save({
      section: "wishlist",
      type: "clothes",
      title,
      status,
      amount: amount || null,
      currency,
      note: note.trim() || null,
      areaId,
      tags: parsedTags,
      isPinned: pinned,
      details: {
        category,
        priority,
        brand: brand.trim() || undefined,
        size: size.trim() || undefined,
        color: color.trim() || undefined,
        material: material.trim() || undefined,
        occasion: occasion || undefined,
        season: season || undefined,
        fitNotes: fitNotes.trim() || undefined,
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
      eyebrow="Closet"
      title={existing ? "Update item" : `New ${CAT_LABELS[category].toLowerCase()}`}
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
            {saving ? "Saving…" : existing ? "Save" : "Add to closet"}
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
            placeholder="e.g. Cream linen shirt"
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Category</span>
            <Dropdown
              options={CLOTHES_CATEGORIES.map((c) => ({
                value: c,
                label: CAT_LABELS[c],
              }))}
              value={category}
              onChange={setCategory}
              fullWidth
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

        {/* Brand + Size + Color */}
        <div className="form-grid-3">
          <label className="field">
            <span>Brand</span>
            <input
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="e.g. Uniqlo"
            />
          </label>
          <label className="field">
            <span>Size</span>
            <input
              value={size}
              onChange={(e) => setSize(e.target.value)}
              placeholder="M, 32, 9UK…"
            />
          </label>
          <label className="field">
            <span>Color</span>
            <input
              value={color}
              onChange={(e) => setColor(e.target.value)}
              placeholder="Cream, forest green…"
            />
          </label>
        </div>

        {/* Material + Occasion + Season */}
        <div className="form-grid-3">
          <label className="field">
            <span>Material</span>
            <input
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
              placeholder="Linen, cotton, wool…"
            />
          </label>
          <label className="field">
            <span>Occasion</span>
            <Dropdown
              options={OCCASION_OPTIONS}
              value={occasion}
              onChange={setOccasion}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Season</span>
            <Dropdown
              options={SEASON_OPTIONS}
              value={season}
              onChange={setSeason}
              fullWidth
            />
          </label>
        </div>

        <label className="field full">
          <span>Fit notes (optional)</span>
          <input
            value={fitNotes}
            onChange={(e) => setFitNotes(e.target.value)}
            placeholder="e.g. runs small, oversized, tailored"
          />
        </label>

        {/* Price + Original */}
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
                💰 {discountPct}% off
              </small>
            )}
          </label>
        </div>

        {/* Purpose */}
        <label className="field full">
          <span>Why do you want this?</span>
          <textarea
            rows={2}
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="Fills a gap in your wardrobe? Style you love? Special need?"
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Seen at</span>
            <input
              value={seenAt}
              onChange={(e) => setSeenAt(e.target.value)}
              placeholder="Store, Instagram, friend…"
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

        {/* Revisit */}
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

        {status === "received" && (
          <label className="field full">
            <span>Received date</span>
            <input
              type="date"
              value={receivedDate}
              onChange={(e) => setReceivedDate(e.target.value)}
            />
          </label>
        )}

        {/* Gift */}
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
          label="Related to (hobby, occasion, trip)"
          filterSections={["hobbies", "travel"]}
          hint="Is this for a specific hobby or trip?"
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

        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Anything else"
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