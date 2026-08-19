import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { CURRENCIES, SKINCARE_CATEGORIES } from "../../lib/constants";
import { useDefaultCurrency } from "../../hooks/useSettings";
import { daysSinceDate } from "../../lib/utils";
import AreaPicker from "../shared/AreaPicker";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ItemLinksPicker from "../shared/ItemLinksPicker";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const STATUS_OPTIONS = [
  { value: "want to", label: "Want to try" },
  { value: "in progress", label: "Currently using" },
  { value: "finished", label: "Finished / empty" },
  { value: "dropped", label: "Didn't work out" },
];

const REPURCHASE_OPTIONS = [
  { value: "yes", label: "Yes, would repurchase" },
  { value: "no", label: "No, wouldn't repurchase" },
  { value: "maybe", label: "Maybe, undecided" },
];

const PRIORITY_OPTIONS = [
  { value: "must", label: "Must-try", hint: "Priority" },
  { value: "high", label: "High priority" },
  { value: "medium", label: "Medium" },
  { value: "someday", label: "Someday" },
];

const ROUTINE_SLOT_OPTIONS = [
  { value: "", label: "— No slot —" },
  { value: "am", label: "AM (morning)" },
  { value: "pm", label: "PM (evening)" },
  { value: "both", label: "AM + PM" },
  { value: "weekly", label: "Weekly (mask, etc.)" },
  { value: "as-needed", label: "As needed" },
];

const PAO_OPTIONS = [
  { value: "", label: "— Not set —" },
  { value: "3", label: "3 months" },
  { value: "6", label: "6 months" },
  { value: "9", label: "9 months" },
  { value: "12", label: "12 months (1 year)" },
  { value: "18", label: "18 months" },
  { value: "24", label: "24 months (2 years)" },
  { value: "36", label: "36 months (3 years)" },
];

const SKIN_CONCERNS = [
  "acne",
  "hyperpigmentation",
  "dryness",
  "oiliness",
  "sensitivity",
  "aging",
  "redness",
  "texture",
  "pores",
  "dullness",
];

export default function SkincareModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const defaultCurrency = useDefaultCurrency();

  // Core
  const [title, setTitle] = useState(existing?.title ?? "");
  const [brand, setBrand] = useState(details.brand ?? "");
  const [category, setCategory] = useState(details.category ?? "cleanser");
  const [status, setStatus] = useState(existing?.status ?? "want to");
  const [priority, setPriority] = useState(details.priority ?? "someday");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? defaultCurrency);
  const [originalPrice, setOriginalPrice] = useState(details.originalPrice ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);

  // Skincare-specific
  const [purchaseDate, setPurchaseDate] = useState(details.purchaseDate ?? "");
  const [pao, setPao] = useState(details.pao?.toString() ?? "");
  const [routineSlot, setRoutineSlot] = useState(details.routineSlot ?? "");
  const [keyIngredients, setKeyIngredients] = useState(details.keyIngredients ?? []);
  const [newIngredient, setNewIngredient] = useState("");
  const [skinConcerns, setSkinConcerns] = useState(details.skinConcerns ?? []);
  const [shade, setShade] = useState(details.shade ?? "");
  const [reactionNotes, setReactionNotes] = useState(details.reactionNotes ?? "");
  const [isRefill, setIsRefill] = useState(Boolean(details.isRefill));
  const [repurchase, setRepurchase] = useState(details.repurchase ?? "maybe");

  // Cross-cutting
  const [purpose, setPurpose] = useState(details.purpose ?? "");
  const [seenAt, setSeenAt] = useState(details.seenAt ?? "");
  const [link, setLink] = useState(details.link ?? "");

  // Images
  const [imageUrls, setImageUrls] = useState(() => {
    if (Array.isArray(details.imageUrls)) return details.imageUrls;
    if (details.imageUrl) return [details.imageUrl];
    return [];
  });
  const [newImageUrl, setNewImageUrl] = useState("");

  // Alternatives
  const [alternatives, setAlternatives] = useState(details.alternatives ?? []);
  const [newAlt, setNewAlt] = useState("");

  // Gift for + revisit + decision
  const [isGift, setIsGift] = useState(Boolean(details.isGift));
  const [revisitDate, setRevisitDate] = useState(details.revisitDate ?? "");
  const [decisionNote, setDecisionNote] = useState(details.decisionNote ?? "");
  const [receivedDate, setReceivedDate] = useState(details.receivedDate ?? "");

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  const daysUsed = purchaseDate ? daysSinceDate(purchaseDate) : null;
  const isFinished = status === "finished";
  const isOwned = status === "in progress" || status === "finished";

  // Compute expiration date from purchaseDate + pao
  const expirationDate =
    purchaseDate && pao
      ? (() => {
          const d = new Date(`${purchaseDate}T00:00:00`);
          d.setMonth(d.getMonth() + Number(pao));
          return d.toISOString().slice(0, 10);
        })()
      : null;

  function toggleConcern(concern) {
    setSkinConcerns((prev) =>
      prev.includes(concern) ? prev.filter((c) => c !== concern) : [...prev, concern],
    );
  }

  function addIngredient() {
    if (!newIngredient.trim()) return;
    setKeyIngredients([...keyIngredients, newIngredient.trim()]);
    setNewIngredient("");
  }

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

    const wasReceived = existing?.status === "in progress" || existing?.status === "finished";
    const isNowReceived = isOwned;
    const finalReceivedDate =
      isNowReceived && !wasReceived && !receivedDate
        ? new Date().toISOString().slice(0, 10)
        : receivedDate;

    const ok = await save({
      section: "wishlist",
      type: "skincare",
      title,
      status,
      amount: amount || null,
      currency,
      note: note.trim() || null,
      areaId,
      tags: parsedTags,
      isPinned: pinned,
      details: {
        brand: brand.trim() || undefined,
        category,
        priority,
        purchaseDate: purchaseDate || undefined,
        pao: pao ? Number(pao) : undefined,
        expirationDate: expirationDate || undefined,
        routineSlot: routineSlot || undefined,
        keyIngredients,
        skinConcerns,
        shade: shade.trim() || undefined,
        reactionNotes: reactionNotes.trim() || undefined,
        isRefill,
        repurchase: isFinished ? repurchase : undefined,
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

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Cosmetics & care"
      title={existing ? "Update product" : "New product"}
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
            {saving ? "Saving…" : existing ? "Save" : "Add product"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <div className="form-grid">
          <label className="field">
            <span>Product name</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Vitamin C serum"
              autoFocus
            />
          </label>
          <label className="field">
            <span>Brand</span>
            <input
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="e.g. The Ordinary"
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Category</span>
            <Dropdown
              options={SKINCARE_CATEGORIES.map((c) => ({
                value: c,
                label: c.charAt(0).toUpperCase() + c.slice(1),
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

        {/* Ownership fields */}
        {isOwned && (
          <>
            <div className="form-grid">
              <label className="field">
                <span>Purchase date</span>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                />
                {daysUsed !== null && daysUsed >= 0 && (
                  <small className="field-hint">
                    In use for {daysUsed} day{daysUsed === 1 ? "" : "s"}
                  </small>
                )}
              </label>
              <label className="field">
                <span>PAO (period after opening)</span>
                <Dropdown
                  options={PAO_OPTIONS}
                  value={pao}
                  onChange={setPao}
                  fullWidth
                />
                {expirationDate && (
                  <small className="field-hint" style={{ color: "rgb(180, 130, 8)" }}>
                    ⚠️ Expires: {expirationDate}
                  </small>
                )}
              </label>
            </div>

            <label className="field full">
              <span>Routine slot</span>
              <Dropdown
                options={ROUTINE_SLOT_OPTIONS}
                value={routineSlot}
                onChange={setRoutineSlot}
                fullWidth
              />
            </label>
          </>
        )}

        {/* Price */}
        <div className="form-grid">
          <label className="field">
            <span>Price paid / listed</span>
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
          </label>
        </div>

        {/* Skin concerns targeted */}
        <div className="field full">
          <span>Targets these concerns</span>
          <div className="concern-chips">
            {SKIN_CONCERNS.map((concern) => (
              <button
                key={concern}
                type="button"
                className={`concern-chip ${skinConcerns.includes(concern) ? "is-active" : ""}`}
                onClick={() => toggleConcern(concern)}
              >
                {concern}
              </button>
            ))}
          </div>
        </div>

        {/* Key ingredients */}
        <div className="field full">
          <span>Key ingredients</span>
          <div className="milestone-list">
            {keyIngredients.map((ing, i) => (
              <div key={i} className="milestone-row">
                <input
                  value={ing}
                  onChange={(e) =>
                    setKeyIngredients(
                      keyIngredients.map((x, j) => (j === i ? e.target.value : x)),
                    )
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() =>
                    setKeyIngredients(keyIngredients.filter((_, j) => j !== i))
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newIngredient}
                onChange={(e) => setNewIngredient(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addIngredient();
                  }
                }}
                placeholder="e.g. Retinol 0.5%, Niacinamide, Vitamin C"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addIngredient}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* Shade + refill */}
        <div className="form-grid">
          <label className="field">
            <span>Shade (if makeup)</span>
            <input
              value={shade}
              onChange={(e) => setShade(e.target.value)}
              placeholder="e.g. NC30, Warm Beige"
            />
          </label>
          <label className="pin-line" style={{ margin: 0, alignSelf: "center" }}>
            <input
              type="checkbox"
              checked={isRefill}
              onChange={(e) => setIsRefill(e.target.checked)}
            />
            This is a refill (not full-size)
          </label>
        </div>

        {/* Reaction notes */}
        <label className="field full">
          <span>Reaction / allergy notes</span>
          <input
            value={reactionNotes}
            onChange={(e) => setReactionNotes(e.target.value)}
            placeholder="Any reactions? Ingredients to avoid?"
          />
        </label>

        {/* Purpose */}
        <label className="field full">
          <span>Why do you want this?</span>
          <textarea
            rows={2}
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="What problem does it solve? What did you hear about it?"
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Seen at</span>
            <input
              value={seenAt}
              onChange={(e) => setSeenAt(e.target.value)}
              placeholder="Sephora, TikTok, friend…"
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
        </label>

        {(status === "in progress" || status === "finished") && (
          <label className="field full">
            <span>Received / purchase date</span>
            <input
              type="date"
              value={receivedDate}
              onChange={(e) => setReceivedDate(e.target.value)}
            />
          </label>
        )}

        {isFinished && (
          <label className="field full">
            <span>Would you repurchase?</span>
            <Dropdown
              options={REPURCHASE_OPTIONS}
              value={repurchase}
              onChange={setRepurchase}
              fullWidth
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
            hint="Who is this for?"
          />
        )}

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
          <span>Notes on how it worked for you</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Skin type, results, side effects…"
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