import {
  ArrowRight,
  Calendar,
  Clock,
  DollarSign,
  ExternalLink,
  Eye,
  Gift,
  MapPin,
  Package,
  Palette,
  Ruler,
  Shirt,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSetting } from "../../../hooks/useSettings";
import LinkedItemsList from "../../shared/LinkedItemsList";
import ReceivedFinanceModal from "../../shared/ReceivedFinanceModal";
import { daysSinceDate, displayDate, formatMoney, todayISO } from "../../../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;

// ─── Priority meta ─────────────────────────

const PRIORITY_META = {
  must:    { label: "Must-have",     color: "danger",  emoji: "🔥" },
  high:    { label: "High priority", color: "warm",    emoji: "⭐" },
  medium:  { label: "Medium",        color: "neutral", emoji: "" },
  someday: { label: "Someday",       color: "muted",   emoji: "" },
};

// ─── Component ─────────────────────────

export default function WishDetailBody({ item }) {

  const queryClient = useQueryClient();
  const showFinancePrompt = useSetting("wishlist_received_finance_prompt", true);

  const d = item.details ?? {};
  const type = item.type; // wish | clothes | skincare
  const priority = d.priority || "someday";
  const priorityMeta = PRIORITY_META[priority] ?? PRIORITY_META.someday;
  const images = Array.isArray(d.imageUrls) ? d.imageUrls : d.imageUrl ? [d.imageUrl] : [];
  const isReceived =
    item.status === "received" || item.status === "in progress" || item.status === "finished";
  const daysSinceAdded = daysSinceDate(item.createdAt?.slice(0, 10));

  const hasDiscount =
    d.originalPrice && item.amount && Number(d.originalPrice) > Number(item.amount);
  const discountPct = hasDiscount
    ? Math.round(((Number(d.originalPrice) - Number(item.amount)) / Number(d.originalPrice)) * 100)
    : null;
  const savedAmount = hasDiscount
    ? Number(d.originalPrice) - Number(item.amount)
    : 0;

  const revisitReady = d.revisitDate && d.revisitDate <= todayISO();

  // Skincare-specific
  const expirationDate = d.expirationDate;
  const daysUntilExpiration = expirationDate ? daysSinceDate(expirationDate) : null;
  const isExpired = daysUntilExpiration !== null && daysUntilExpiration > 0;
  const isNearExpiration = daysUntilExpiration !== null && daysUntilExpiration < 0 && daysUntilExpiration > -30;

  const [lightboxImage, setLightboxImage] = useState(null);
  const [showReceivedModal, setShowReceivedModal] = useState(false);
  const [updating, setUpdating] = useState(false);

  async function markReceived() {
    if (showFinancePrompt) {
      setShowReceivedModal(true);
    } else {
      // Skip finance prompt — just mark received directly
      skipFinanceAndMarkReceived();
    }
  }

  async function skipFinanceAndMarkReceived() {
    setUpdating(true);
    try {
      const nextStatus = type === "skincare" ? "in progress" : "received";
      await fetch(`${API_URL}/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          details: {
            ...d,
            receivedDate: d.receivedDate || todayISO(),
          },
        }),
      });
      queryClient.invalidateQueries({ queryKey: ["items"] });
      queryClient.invalidateQueries({ queryKey: ["item", item.id] });
      setShowReceivedModal(false);
    } catch {
      setUpdating(false);
    }
  }

  async function afterFinanceCreated() {
    // Also mark item received
    setUpdating(true);
    try {
      const nextStatus = type === "skincare" ? "in progress" : "received";
      await fetch(`${API_URL}/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          details: {
            ...d,
            receivedDate: d.receivedDate || todayISO(),
          },
        }),
      });
      queryClient.invalidateQueries({ queryKey: ["items"] });
      queryClient.invalidateQueries({ queryKey: ["item", item.id] });
    } catch {
      setUpdating(false);
    }
  }

  return (
    <div className="wish-detail">
      {/* ─── Photo hero (gallery) ─── */}
      {images.length > 0 && (
        <section className="wish-detail-gallery">
          {images.length === 1 ? (
            <button
              className="wish-detail-single-image"
              onClick={() => setLightboxImage(images[0])}
            >
              <img src={images[0]} alt={item.title} />
            </button>
          ) : (
            <div className="wish-detail-image-grid">
              {images.slice(0, 6).map((url, i) => (
                <button
                  key={i}
                  className="wish-detail-image-thumb"
                  onClick={() => setLightboxImage(url)}
                >
                  <img src={url} alt={`${item.title} ${i + 1}`} loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ─── At a glance ─── */}
      <section className="detail-block">
        <h3>At a glance</h3>
        <div className="wish-snapshot">
          <div>
            <span className="detail-label">Priority</span>
            <b>
              {priorityMeta.emoji && `${priorityMeta.emoji} `}
              {priorityMeta.label}
            </b>
          </div>
          <div>
            <span className="detail-label">Status</span>
            <b>{item.status}</b>
          </div>
          {item.amount > 0 && (
            <div>
              <span className="detail-label">Price</span>
              <b className="wish-detail-price">
                {formatMoney(item.amount, item.currency)}
              </b>
              {hasDiscount && (
                <em className="wish-detail-original-price">
                  {formatMoney(d.originalPrice, item.currency)}
                </em>
              )}
            </div>
          )}
          {hasDiscount && (
            <div>
              <span className="detail-label">Discount</span>
              <b className="wish-detail-discount">
                {discountPct}% off ·{" "}
                {formatMoney(savedAmount, item.currency)} saved
              </b>
            </div>
          )}
          {d.category && (
            <div>
              <span className="detail-label">Category</span>
              <b>{d.category}</b>
            </div>
          )}
          {d.brand && (
            <div>
              <span className="detail-label">Brand</span>
              <b>{d.brand}</b>
            </div>
          )}
          {daysSinceAdded !== null && (
            <div>
              <span className="detail-label">Saved</span>
              <b>{daysSinceAdded === 0 ? "Today" : `${daysSinceAdded}d ago`}</b>
            </div>
          )}
          {d.receivedDate && (
            <div>
              <span className="detail-label">Received</span>
              <b>
                {displayDate(d.receivedDate, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </b>
            </div>
          )}
        </div>
      </section>

      {/* ─── Received nudge ─── */}
      {!isReceived && (
        <section className="detail-block wish-received-cta">
          <div>
            <strong>Have you bought this yet?</strong>
            <small>Marking received can also log it as a finance expense.</small>
          </div>
          <button
            className="wish-received-cta-btn"
            onClick={markReceived}
            disabled={updating}
          >
            <ShoppingBag size={13} /> Mark as received
          </button>
        </section>
      )}

      {/* ─── Revisit-ready nudge ─── */}
      {revisitReady && !isReceived && (
        <section className="detail-block wish-revisit-cta">
          <div>
            <strong>🔔 Time to revisit this decision</strong>
            <small>
              You set a revisit date for{" "}
              {displayDate(d.revisitDate, { month: "long", day: "numeric" })}. Still
              want it? Or ready to drop?
            </small>
          </div>
        </section>
      )}

      {/* ─── Purpose ─── */}
      {d.purpose && (
        <section className="detail-block">
          <h3>Why you want this</h3>
          <p className="detail-prose wish-detail-purpose">{d.purpose}</p>
        </section>
      )}

      {/* ─── Type-specific details ─── */}
      {type === "clothes" && (
        <ClothesDetails item={item} />
      )}
      {type === "skincare" && (
        <SkincareDetails
          item={item}
          expirationDate={expirationDate}
          daysUntilExpiration={daysUntilExpiration}
          isExpired={isExpired}
          isNearExpiration={isNearExpiration}
        />
      )}

      {/* ─── Where + link ─── */}
      {(d.seenAt || d.link) && (
        <section className="detail-block">
          <h3>Source</h3>
          <div className="wish-source-list">
            {d.seenAt && (
              <div className="wish-source-row">
                <Eye size={13} />
                <span>Seen at: <strong>{d.seenAt}</strong></span>
              </div>
            )}
            {d.link && (
              <a
                href={d.link}
                target="_blank"
                rel="noreferrer"
                className="wish-source-link"
              >
                <ExternalLink size={13} />
                <span>Open product link</span>
              </a>
            )}
          </div>
        </section>
      )}

      {/* ─── Alternatives ─── */}
      {d.alternatives && d.alternatives.length > 0 && (
        <section className="detail-block">
          <h3>
            Alternatives you're considering{" "}
            <em className="detail-count">{d.alternatives.length}</em>
          </h3>
          <ul className="wish-alternatives-list">
            {d.alternatives.map((alt, i) => (
              <li key={i}>{alt}</li>
            ))}
          </ul>
        </section>
      )}

      {/* ─── Revisit date ─── */}
      {d.revisitDate && (
        <section className="detail-block">
          <h3>Revisit</h3>
          <div className={`wish-detail-revisit ${revisitReady ? "is-ready" : ""}`}>
            <Calendar size={14} />
            <span>
              {revisitReady ? "Ready now" : "Scheduled for"}:{" "}
              <strong>
                {displayDate(d.revisitDate, {
                  weekday: "short",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </strong>
            </span>
          </div>
        </section>
      )}

      {/* ─── Gift ─── */}
      {d.isGift && (
        <section className="detail-block wish-detail-gift-section">
          <h3>
            <Gift size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
            This is a gift
          </h3>
          <p className="detail-muted">
            See linked person below (if set) in the linked items section.
          </p>
        </section>
      )}

      {/* ─── Decision journal ─── */}
      {d.decisionNote && (
        <section className="detail-block">
          <h3>Decision notes</h3>
          <p className="detail-prose">{d.decisionNote}</p>
        </section>
      )}

      {/* ─── Note ─── */}
      {item.note && (
        <section className="detail-block">
          <h3>Notes</h3>
          <p className="detail-prose">{item.note}</p>
        </section>
      )}

      {/* ─── Linked items ─── */}
      <LinkedItemsList itemId={item.id} title="Linked items" />

      {/* ─── Lightbox ─── */}
      {lightboxImage && (
        <div className="wish-lightbox" onClick={() => setLightboxImage(null)}>
          <img src={lightboxImage} alt="Full view" />
          <button
            className="wish-lightbox-close"
            onClick={() => setLightboxImage(null)}
          >
            ✕
          </button>
        </div>
      )}

      {/* ─── Received modal ─── */}
      {showReceivedModal && (
        <ReceivedFinanceModal
          item={item}
          onClose={() => setShowReceivedModal(false)}
          onSkip={skipFinanceAndMarkReceived}
          onCreated={afterFinanceCreated}
        />
      )}
    </div>
  );
}

// ─── ClothesDetails ─────────────────────────

function ClothesDetails({ item }) {
  const d = item.details ?? {};
  const hasAny =
    d.size || d.color || d.material || d.occasion || d.season || d.fitNotes;
  if (!hasAny) return null;

  return (
    <section className="detail-block">
      <h3>Fit & style</h3>
      <div className="wish-snapshot">
        {d.size && (
          <div>
            <span className="detail-label">Size</span>
            <b>
              <Ruler size={12} /> {d.size}
            </b>
          </div>
        )}
        {d.color && (
          <div>
            <span className="detail-label">Color</span>
            <b>
              <Palette size={12} /> {d.color}
            </b>
          </div>
        )}
        {d.material && (
          <div>
            <span className="detail-label">Material</span>
            <b>{d.material}</b>
          </div>
        )}
        {d.occasion && (
          <div>
            <span className="detail-label">Occasion</span>
            <b>{d.occasion}</b>
          </div>
        )}
        {d.season && (
          <div>
            <span className="detail-label">Season</span>
            <b>{d.season}</b>
          </div>
        )}
      </div>
      {d.fitNotes && (
        <p className="wish-detail-fit-notes">
          <Shirt size={12} /> {d.fitNotes}
        </p>
      )}
    </section>
  );
}

// ─── SkincareDetails ─────────────────────────

function SkincareDetails({ item, expirationDate, daysUntilExpiration, isExpired, isNearExpiration }) {
  const d = item.details ?? {};
  const routineLabel = {
    am: "AM (morning)",
    pm: "PM (evening)",
    both: "AM + PM",
    weekly: "Weekly",
    "as-needed": "As needed",
  };
  const hasSnapshot =
    d.routineSlot || d.purchaseDate || d.pao || d.shade || d.isRefill;

  return (
    <>
      {hasSnapshot && (
        <section className="detail-block">
          <h3>Product info</h3>
          <div className="wish-snapshot">
            {d.routineSlot && (
              <div>
                <span className="detail-label">Routine slot</span>
                <b>{routineLabel[d.routineSlot] ?? d.routineSlot}</b>
              </div>
            )}
            {d.purchaseDate && (
              <div>
                <span className="detail-label">Purchased</span>
                <b>{displayDate(d.purchaseDate, { month: "short", day: "numeric", year: "numeric" })}</b>
              </div>
            )}
            {d.pao && (
              <div>
                <span className="detail-label">PAO</span>
                <b>
                  <Clock size={12} /> {d.pao} months
                </b>
              </div>
            )}
            {d.shade && (
              <div>
                <span className="detail-label">Shade</span>
                <b>{d.shade}</b>
              </div>
            )}
            {d.isRefill && (
              <div>
                <span className="detail-label">Type</span>
                <b>Refill</b>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Expiration warning */}
      {expirationDate && (
        <section
          className={`detail-block wish-expiration-warn ${
            isExpired ? "is-expired" : isNearExpiration ? "is-near-expired" : ""
          }`}
        >
          <div>
            <strong>
              {isExpired
                ? "⚠️ Expired"
                : isNearExpiration
                  ? "⏰ Expiring soon"
                  : "Expires"}
            </strong>
            <span>
              {displayDate(expirationDate, {
                weekday: "short",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
              {daysUntilExpiration !== null && (
                <em>
                  {" "}
                  ·{" "}
                  {isExpired
                    ? `${daysUntilExpiration} days ago`
                    : `in ${Math.abs(daysUntilExpiration)} days`}
                </em>
              )}
            </span>
          </div>
        </section>
      )}

      {/* Skin concerns */}
      {d.skinConcerns && d.skinConcerns.length > 0 && (
        <section className="detail-block">
          <h3>Targets these concerns</h3>
          <div className="wish-concerns-list">
            {d.skinConcerns.map((concern) => (
              <em key={concern} className="wish-concern-chip">
                {concern}
              </em>
            ))}
          </div>
        </section>
      )}

      {/* Ingredients */}
      {d.keyIngredients && d.keyIngredients.length > 0 && (
        <section className="detail-block">
          <h3>Key ingredients</h3>
          <ul className="wish-ingredients-list">
            {d.keyIngredients.map((ing, i) => (
              <li key={i}>
                <Sparkles size={11} /> {ing}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Reaction */}
      {d.reactionNotes && (
        <section className="detail-block wish-reaction-block">
          <h3>Reaction / allergy notes</h3>
          <p className="detail-prose">{d.reactionNotes}</p>
        </section>
      )}

      {/* Repurchase intent (if finished) */}
      {item.status === "finished" && d.repurchase && (
        <section className="detail-block">
          <h3>Would you repurchase?</h3>
          <div
            className={`wish-repurchase-answer wish-repurchase-${d.repurchase}`}
          >
            {d.repurchase === "yes"
              ? "✅ Yes — would buy again"
              : d.repurchase === "no"
                ? "❌ No — not worth it"
                : "🤔 Maybe — undecided"}
          </div>
        </section>
      )}
    </>
  );
}