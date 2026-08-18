import {
  Briefcase,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  DollarSign,
  ExternalLink,
  FileText,
  Globe,
  Heart,
  Home,
  Info,
  Languages,
  Luggage,
  MapPin,
  Phone,
  Plane,
  Sparkles,
  Star,
  Trees,
  Users,
  Waves,
} from "lucide-react";
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import LinkedItemsList from "../../shared/LinkedItemsList";
import ProgressBar from "../../shared/ProgressBar";
import { dateDistance, displayDate, formatMoney } from "../../../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;

const PURPOSE_ICON = {
  leisure: Waves,
  business: Briefcase,
  family: Home,
  adventure: Trees,
  spiritual: Sparkles,
  wedding: Heart,
  other: Compass,
};

const PURPOSE_COLOR = {
  leisure: "sky",
  business: "slate",
  family: "rose",
  adventure: "emerald",
  spiritual: "violet",
  wedding: "pink",
  other: "cyan",
};

const VISA_LABEL = {
  "not-required": "Not required",
  "required-not-applied": "Required — not applied",
  applied: "Applied — awaiting",
  approved: "Approved",
  expired: "Expired",
};

const TABS = [
  { key: "overview", label: "Overview", icon: Info },
  { key: "itinerary", label: "Itinerary", icon: MapPin },
  { key: "packing", label: "Packing", icon: Luggage },
  { key: "documents", label: "Documents", icon: FileText },
  { key: "expenses", label: "Expenses", icon: DollarSign },
];

export default function TripDetailBody({ item, spent, expenses }) {
  const d = item.details ?? {};
  const purpose = d.purpose;
  const tone = PURPOSE_COLOR[purpose] ?? "sky";
  const PurposeIcon = PURPOSE_ICON[purpose] ?? Compass;
  const startDate = d.startDate ?? item.dueDate;
  const endDate = d.endDate;
  const daysUntil = dateDistance(startDate);
  const isPast = item.status === "finished";
  const location = [d.city, d.country].filter(Boolean).join(", ");
  const rating = Number(d.rating ?? 0);
  const budget = Number(item.amount ?? 0);
  const pct = budget > 0 ? (spent / budget) * 100 : 0;

  const tabs = isPast ? [...TABS, { key: "reflection", label: "Reflection", icon: Star }] : TABS;

  const [activeTab, setActiveTab] = useState("overview");

  // Fetch trip-linked sub-items
  const [subItems, setSubItems] = useState({ packing: [], documents: [], itinerary: [] });
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

useEffect(() => {
  async function loadSubItems() {
    try {
      const res = await fetch(`${API_URL}/items?section=travel`, { cache: "no-store" });
      const data = await res.json();
      const all = (data.items ?? []).filter((i) => !i.isArchived);
      setSubItems({
        packing: all.filter((i) => i.type === "packing" && i.details?.tripId === item.id),
        documents: all.filter((i) => i.type === "document" && i.details?.tripId === item.id),
        itinerary: all.filter((i) => i.type === "itinerary" && i.details?.tripId === item.id),
      });
    } catch {}
    setLoading(false);
  }
  loadSubItems();
}, [item.id, refreshKey]);

  return (
    <div className="trip-detail-v2">
      {/* ─── Hero: cover image + title overlay ─── */}
      {d.coverImage ? (
        <section className="trip-hero-cover">
          <img src={d.coverImage} alt={item.title} />
          <div className="trip-hero-overlay">
            {location && (
              <div className="trip-hero-location">
                <MapPin size={13} /> {location}
              </div>
            )}
            {isPast && rating > 0 && (
              <div className="trip-hero-rating">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    size={14}
                    fill={n <= rating ? "currentColor" : "none"}
                    className={n <= rating ? "on" : "off"}
                  />
                ))}
                <em>{rating}/5</em>
              </div>
            )}
          </div>
        </section>
      ) : (
        location && (
          <section className="trip-hero-simple">
            <div className={`trip-hero-icon tone-${tone}-bg`}>
              <PurposeIcon size={22} />
            </div>
            <div>
              <span className="detail-label">Location</span>
              <b>{location}</b>
            </div>
          </section>
        )
      )}

      {/* ─── Snapshot ─── */}
      <section className="detail-block">
        <h3>Snapshot</h3>
        <div className="trip-snapshot-v2">
          <div>
            <span className="detail-label">Countdown</span>
            <b className={daysUntil !== null && daysUntil >= 0 && daysUntil <= 14 ? "trip-countdown-close" : ""}>
              {daysUntil === null
                ? "No dates set"
                : daysUntil === 0
                  ? "🎉 Today!"
                  : daysUntil === 1
                    ? "Tomorrow"
                    : daysUntil > 0
                      ? `In ${daysUntil} days`
                      : `${Math.abs(daysUntil)} days ago`}
            </b>
          </div>
          <div>
            <span className="detail-label">Dates</span>
            <b>
              {startDate ? displayDate(startDate, { month: "short", day: "numeric", year: "numeric" }) : "—"}
              {endDate && (
                <>
                  <br />→ {displayDate(endDate, { month: "short", day: "numeric", year: "numeric" })}
                </>
              )}
            </b>
          </div>
          {purpose && (
            <div>
              <span className="detail-label">Purpose</span>
              <b className={`trip-snapshot-chip tone-${tone}-soft`}>
                <PurposeIcon size={11} /> {purpose}
              </b>
            </div>
          )}
          {d.tripType && (
            <div>
              <span className="detail-label">Trip type</span>
              <b>{d.tripType}</b>
            </div>
          )}
          {d.transport && (
            <div>
              <span className="detail-label">Transport</span>
              <b>
                <Plane size={11} /> {d.transport}
              </b>
            </div>
          )}
          {d.accommodation && (
            <div>
              <span className="detail-label">Accommodation</span>
              <b>
                <Home size={11} /> {d.accommodation}
              </b>
            </div>
          )}
          {d.visaStatus && d.visaStatus !== "not-required" && (
            <div>
              <span className="detail-label">Visa</span>
              <b>{VISA_LABEL[d.visaStatus] ?? d.visaStatus}</b>
              {d.visaExpirationDate && (
                <small>exp. {displayDate(d.visaExpirationDate)}</small>
              )}
            </div>
          )}
          {budget > 0 && (
            <div>
              <span className="detail-label">Budget</span>
              <b>{formatMoney(spent.toFixed(0), item.currency)} of {formatMoney(budget, item.currency)}</b>
              <ProgressBar
                value={Math.min(100, pct)}
                tone={pct > 100 ? "warm" : "acid"}
                size="thin"
              />
            </div>
          )}
        </div>
      </section>

      {/* ─── Tabs ─── */}
      <div className="trip-tabs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          let count = null;
          if (tab.key === "itinerary") count = subItems.itinerary.length;
          if (tab.key === "packing") count = subItems.packing.length;
          if (tab.key === "documents") count = subItems.documents.length;
          if (tab.key === "expenses") count = expenses.length;

          return (
            <button
              key={tab.key}
              className={`trip-tab ${activeTab === tab.key ? "is-active" : ""}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <Icon size={13} />
              {tab.label}
              {count !== null && count > 0 && <em>{count}</em>}
            </button>
          );
        })}
      </div>

      {/* ─── Tab content ─── */}
      <div className="trip-tab-content">
        {activeTab === "overview" && (
          <OverviewTab item={item} d={d} />
        )}
        {activeTab === "itinerary" && (
          <ItineraryTab items={subItems.itinerary} loading={loading} />
        )}
        {activeTab === "packing" && (
          <PackingTab items={subItems.packing} loading={loading} />
        )}
        {activeTab === "documents" && (
          <DocumentsTab items={subItems.documents} loading={loading} />
        )}
        {activeTab === "expenses" && (
          <ExpensesTab expenses={expenses} currency={item.currency} spent={spent} budget={budget} />
        )}
        {activeTab === "reflection" && isPast && (
          <ReflectionTab d={d} />
        )}
      </div>

      {/* ─── Cross-linked items ─── */}
      <LinkedItemsList itemId={item.id} title="Linked items" />
    </div>
  );
}

// ─── OverviewTab ─────────────────────────

function OverviewTab({ item, d }) {
  const places = d.placesToVisit ?? [];
  const bookings = d.bookingReferences ?? [];
  const contacts = d.emergencyContacts ?? [];

  return (
    <div className="trip-tab-body">
      {/* Notes */}
      {item.note && (
        <section className="detail-block">
          <h3>About this place</h3>
          <p className="detail-prose">{item.note}</p>
        </section>
      )}

      {/* Next action */}
      {d.nextAction && (
        <section className="detail-block trip-next-action">
          <h3>Next action</h3>
          <p>→ {d.nextAction}</p>
        </section>
      )}

      {/* Practical info grid */}
      {(d.weatherNotes || d.simRoamingNotes || d.timezone || d.language || d.localCurrency) && (
        <section className="detail-block">
          <h3>Practical info</h3>
          <div className="trip-practical-grid">
            {d.timezone && (
              <div>
                <Clock size={13} />
                <div>
                  <small>Timezone</small>
                  <b>{d.timezone}</b>
                </div>
              </div>
            )}
            {d.language && (
              <div>
                <Languages size={13} />
                <div>
                  <small>Language</small>
                  <b>{d.language}</b>
                </div>
              </div>
            )}
            {d.localCurrency && (
              <div>
                <DollarSign size={13} />
                <div>
                  <small>Currency</small>
                  <b>{d.localCurrency}</b>
                </div>
              </div>
            )}
            {d.weatherNotes && (
              <div className="trip-practical-full">
                <Globe size={13} />
                <div>
                  <small>Weather</small>
                  <b>{d.weatherNotes}</b>
                </div>
              </div>
            )}
            {d.simRoamingNotes && (
              <div className="trip-practical-full">
                <Phone size={13} />
                <div>
                  <small>SIM / roaming</small>
                  <b>{d.simRoamingNotes}</b>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Places to visit */}
      {places.length > 0 && (
        <section className="detail-block">
          <h3>
            Places to visit{" "}
            <em className="detail-count">
              {places.filter((p) => p.visited).length}/{places.length} visited
            </em>
          </h3>
          <ul className="trip-places-list">
            {places.map((p) => (
              <li key={p.id} className={p.visited ? "is-visited" : ""}>
                <span className="trip-place-check">
                  {p.visited && <Check size={11} />}
                </span>
                <div>
                  <strong>{p.name}</strong>
                  {p.category && <em className="trip-place-cat">{p.category}</em>}
                  {p.note && <small>{p.note}</small>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Booking references */}
      {bookings.length > 0 && (
        <section className="detail-block">
          <h3>Booking references</h3>
          <ul className="trip-bookings-list">
            {bookings.map((b, i) => (
              <li key={i}>
                <div>
                  <strong>{b.label}</strong>
                  <code>{b.ref}</code>
                </div>
                {b.url && (
                  <a href={b.url} target="_blank" rel="noreferrer">
                    <ExternalLink size={11} /> Open
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Emergency contacts */}
      {contacts.length > 0 && (
        <section className="detail-block">
          <h3>
            <Phone size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Emergency contacts
          </h3>
          <ul className="trip-contacts-list">
            {contacts.map((c, i) => (
              <li key={i}>
                <strong>{c.label}</strong>
                <span>{c.value}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Visa expiration warning */}
      {d.visaExpirationDate && d.visaStatus === "approved" && (
        <section className="detail-block trip-visa-block">
          <h3>Visa expiration</h3>
          <p>
            <b>{displayDate(d.visaExpirationDate, { month: "long", day: "numeric", year: "numeric" })}</b>
          </p>
        </section>
      )}

      {/* Photos folder */}
      {d.photosUrl && (
        <section className="detail-block">
          <h3>Photos</h3>
          <a
            href={d.photosUrl}
            target="_blank"
            rel="noreferrer"
            className="detail-external"
          >
            <ExternalLink size={12} /> Open photo folder
          </a>
        </section>
      )}
    </div>
  );
}

// ─── ItineraryTab ─────────────────────────

function ItineraryTab({ items, loading }) {
  if (loading) return <p className="detail-muted">Loading itinerary…</p>;
  if (items.length === 0) {
    return (
      <div className="trip-tab-empty">
        <MapPin size={20} />
        <p>No itinerary items yet.</p>
        <small>Add itinerary items and link them to this trip.</small>
      </div>
    );
  }

  // Group by daySequence (fall back to date)
  const grouped = new Map();
  const undated = [];
  for (const i of items) {
    const d = i.details ?? {};
    if (d.daySequence) {
      if (!grouped.has(d.daySequence)) grouped.set(d.daySequence, []);
      grouped.get(d.daySequence).push(i);
    } else {
      undated.push(i);
    }
  }

  // Sort each day's items by time
  for (const [k, list] of grouped.entries()) {
    list.sort((a, b) => (a.details?.time ?? "").localeCompare(b.details?.time ?? ""));
  }

  const sortedDays = [...grouped.keys()].sort((a, b) => a - b);

  return (
    <div className="trip-itinerary-body">
      {sortedDays.map((day) => (
        <div key={day} className="trip-day-block">
          <div className="trip-day-header">
            <h4>Day {day}</h4>
            <em>{grouped.get(day).length} items</em>
          </div>
          <div className="trip-day-timeline">
            {grouped.get(day).map((it) => (
              <ItineraryTimelineItem key={it.id} item={it} />
            ))}
          </div>
        </div>
      ))}
      {undated.length > 0 && (
        <div className="trip-day-block">
          <div className="trip-day-header">
            <h4>Unscheduled</h4>
            <em>{undated.length} items</em>
          </div>
          <div className="trip-day-timeline">
            {undated.map((it) => (
              <ItineraryTimelineItem key={it.id} item={it} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ItineraryTimelineItem({ item }) {
  const navigate = useNavigate();
  const d = item.details ?? {};

  return (
    <div
      className={`trip-timeline-item ${d.confirmed ? "is-confirmed" : ""}`}
      onClick={() => navigate(`/item/${item.id}`)}
    >
      <div className="trip-timeline-time">
        {d.time && <b>{d.time}</b>}
        {d.date && !d.time && (
          <small>{displayDate(d.date, { month: "short", day: "numeric" })}</small>
        )}
      </div>
      <div className="trip-timeline-body">
        <div className="trip-timeline-title">
          <strong>{item.title}</strong>
          {d.confirmed && (
            <em className="trip-timeline-confirmed">✓ Confirmed</em>
          )}
        </div>
        {d.category && (
          <em className="trip-timeline-cat">{d.category}</em>
        )}
        {d.location && (
          <div className="trip-timeline-loc">
            <MapPin size={9} /> {d.location}
          </div>
        )}
        {d.cost > 0 && (
          <div className="trip-timeline-cost">
            {formatMoney(d.cost, d.costCurrency ?? "INR")}
          </div>
        )}
        {item.note && <p>{item.note}</p>}
      </div>
    </div>
  );
}

// ─── PackingTab ─────────────────────────

const PACKING_CATEGORY_ICONS = {
  clothing: "👕",
  tech: "🔌",
  docs: "📄",
  toiletries: "🧴",
  medical: "💊",
  gear: "🎒",
  other: "📦",
};

function PackingTab({ items, loading }) {
  if (loading) return <p className="detail-muted">Loading packing…</p>;
  if (items.length === 0) {
    return (
      <div className="trip-tab-empty">
        <Luggage size={20} />
        <p>No packing items yet.</p>
        <small>Add packing items and link them to this trip.</small>
      </div>
    );
  }

  const packed = items.filter((i) => i.details?.packed).length;
  const total = items.length;
  const pct = Math.round((packed / total) * 100);

  // Group by category
  const grouped = new Map();
  for (const i of items) {
    const cat = i.details?.category ?? "other";
    if (!grouped.has(cat)) grouped.set(cat, []);
    grouped.get(cat).push(i);
  }

  const categoryOrder = ["docs", "medical", "clothing", "tech", "toiletries", "gear", "other"];

  return (
    <div className="trip-packing-body">
      <div className="trip-packing-progress">
        <div className="trip-packing-progress-head">
          <strong>
            {packed} of {total} packed
          </strong>
          <em>{pct}%</em>
        </div>
        <ProgressBar value={pct} tone="acid" />
      </div>

      {categoryOrder
        .filter((cat) => grouped.has(cat))
        .map((cat) => {
          const list = grouped.get(cat);
          const catPacked = list.filter((i) => i.details?.packed).length;
          return (
            <div key={cat} className="trip-packing-group">
              <div className="trip-packing-group-head">
                <span>{PACKING_CATEGORY_ICONS[cat] ?? "📦"}</span>
                <h4>{cat}</h4>
                <em>
                  {catPacked}/{list.length}
                </em>
              </div>
              <ul className="trip-packing-list">
                {list.map((i) => (
                  <PackingLineItem key={i.id} item={i} onRefresh={() => setRefreshKey((k) => k + 1)} />
                ))}
              </ul>
            </div>
          );
        })}
    </div>
  );
}

function PackingLineItem({ item, onRefresh}) {
  const navigate = useNavigate();
  const d = item.details ?? {};
  const packed = Boolean(d.packed);
  const importance = d.importance ?? "important";

  async function togglePacked(e) {
    e.stopPropagation();
    e.preventDefault();
    try {
      await fetch(`${API_URL}/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: packed ? "active" : "done",
          details: { ...d, packed: !packed },
        }),
      });
      onRefresh?.();
    } catch {}
  }

  return (
    <li className={`trip-packing-item ${packed ? "is-packed" : ""}`}>
      <button
        className="trip-packing-check"
        onClick={togglePacked}
        title={packed ? "Mark unpacked" : "Mark packed"}
      >
        {packed && <Check size={11} />}
      </button>
      <div
        className="trip-packing-body-inner"
        onClick={() => navigate(`/item/${item.id}`)}
      >
        <span className="trip-packing-title">{item.title}</span>
        {d.quantity > 1 && <em className="trip-packing-qty">×{d.quantity}</em>}
        <em
          className={`trip-packing-importance imp-${importance}`}
          title={`Importance: ${importance}`}
        >
          {importance === "must" ? "!" : importance === "important" ? "•" : "○"}
        </em>
      </div>
    </li>
  );
}

// ─── DocumentsTab ─────────────────────────

const DOC_TYPE_LABEL = {
  passport: "Passport",
  visa: "Visa",
  id: "National ID",
  insurance: "Insurance",
  ticket: "Ticket",
  "boarding-pass": "Boarding pass",
  "hotel-booking": "Hotel booking",
  reservation: "Reservation",
  vaccination: "Vaccination cert",
  other: "Other",
};

function DocumentsTab({ items, loading }) {
  if (loading) return <p className="detail-muted">Loading documents…</p>;
  if (items.length === 0) {
    return (
      <div className="trip-tab-empty">
        <FileText size={20} />
        <p>No documents yet.</p>
        <small>Add documents and link them to this trip.</small>
      </div>
    );
  }

  return (
    <ul className="trip-docs-list">
      {items.map((doc) => {
        const navigate = useNavigate();
        const d = doc.details ?? {};
        const expDays = d.expirationDate ? dateDistance(d.expirationDate) : null;
        const isExpired = expDays !== null && expDays < 0;
        const isNearExpiry = expDays !== null && expDays >= 0 && expDays <= 90;

        return (
          <li
            key={doc.id}
            className={`trip-doc-item ${isExpired ? "is-expired" : isNearExpiry ? "is-near-expiry" : ""}`}
            onClick={() => navigate(`/item/${doc.id}`)}
          >
            <div className="trip-doc-icon">
              <FileText size={14} />
            </div>
            <div className="trip-doc-body">
              <div className="trip-doc-head">
                <strong>{doc.title}</strong>
                {d.docType && (
                  <em className="trip-doc-type">{DOC_TYPE_LABEL[d.docType] ?? d.docType}</em>
                )}
              </div>
              {d.refNumber && (
                <code className="trip-doc-ref">{d.refNumber}</code>
              )}
              {d.expirationDate && (
                <div className="trip-doc-expiry">
                  {isExpired
                    ? `⚠️ Expired ${Math.abs(expDays)}d ago`
                    : isNearExpiry
                      ? `⏰ Expires in ${expDays}d`
                      : `Expires ${displayDate(d.expirationDate)}`}
                </div>
              )}
            </div>
            {d.url && (
              <a
                href={d.url}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="trip-doc-link"
              >
                <ExternalLink size={11} />
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ─── ExpensesTab ─────────────────────────

function ExpensesTab({ expenses, currency, spent, budget }) {
  if (expenses.length === 0) {
    return (
      <div className="trip-tab-empty">
        <DollarSign size={20} />
        <p>No expenses logged.</p>
        <small>Use "Add expense" on the trip card to log spending.</small>
      </div>
    );
  }

  const byCategory = expenses.reduce((acc, e) => {
    const cat = e.details?.category ?? "other";
    acc[cat] = (acc[cat] ?? 0) + Number(e.amount ?? 0);
    return acc;
  }, {});

  const categoryEntries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const maxCategoryAmount = Math.max(...categoryEntries.map(([, v]) => v), 1);

  return (
    <div className="trip-expenses-body">
      <div className="trip-expenses-summary">
        <div>
          <span className="detail-label">Total spent</span>
          <b>{formatMoney(spent.toFixed(2), currency)}</b>
        </div>
        {budget > 0 && (
          <div>
            <span className="detail-label">Budget</span>
            <b>{formatMoney(budget, currency)}</b>
          </div>
        )}
        <div>
          <span className="detail-label">Expenses</span>
          <b>{expenses.length}</b>
        </div>
      </div>

      {/* Category bars */}
      <div className="trip-expenses-categories">
        <h4>By category</h4>
        {categoryEntries.map(([cat, amount]) => {
          const pct = (amount / maxCategoryAmount) * 100;
          return (
            <div key={cat} className="trip-expense-cat-row">
              <div className="trip-expense-cat-head">
                <span>{cat}</span>
                <b>{formatMoney(amount.toFixed(0), currency)}</b>
              </div>
              <div className="trip-expense-cat-bar">
                <div
                  className="trip-expense-cat-fill"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* All expenses list */}
      <div className="trip-expenses-list">
        <h4>All expenses</h4>
        {[...expenses]
          .sort((a, b) => (b.dueDate ?? "").localeCompare(a.dueDate ?? ""))
          .map((e) => {
            const navigate = useNavigate();
            return (
              <div
                key={e.id}
                className="trip-expense-row"
                onClick={() => navigate(`/item/${e.id}`)}
              >
                <div>
                  <strong>{e.title}</strong>
                  <small>
                    {e.details?.category}
                    {e.dueDate && ` · ${displayDate(e.dueDate)}`}
                  </small>
                </div>
                <b>{formatMoney(e.amount, e.currency)}</b>
              </div>
            );
          })}
      </div>
    </div>
  );
}

// ─── ReflectionTab ─────────────────────────

function ReflectionTab({ d }) {
  const highlights = d.highlights ?? [];
  const lowlights = d.lowlights ?? [];
  const rating = Number(d.rating ?? 0);
  const wouldReturn = d.wouldReturn;

  const hasContent =
    rating > 0 ||
    highlights.length > 0 ||
    lowlights.length > 0 ||
    d.reflectionNote ||
    wouldReturn;

  if (!hasContent) {
    return (
      <div className="trip-tab-empty">
        <Star size={20} />
        <p>No reflection added yet.</p>
        <small>Edit this trip to add rating, highlights, and thoughts.</small>
      </div>
    );
  }

  return (
    <div className="trip-reflection-body">
      {rating > 0 && (
        <section className="detail-block trip-reflection-rating">
          <h3>Your rating</h3>
          <div className="trip-reflection-stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                size={22}
                fill={n <= rating ? "currentColor" : "none"}
                className={n <= rating ? "on" : "off"}
              />
            ))}
            <em>{rating}/5</em>
          </div>
        </section>
      )}

      {highlights.length > 0 && (
        <section className="detail-block">
          <h3>Highlights</h3>
          <ul className="trip-reflection-list trip-highlights">
            {highlights.map((h, i) => (
              <li key={i}>
                <span>+</span>
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {lowlights.length > 0 && (
        <section className="detail-block">
          <h3>Lowlights</h3>
          <ul className="trip-reflection-list trip-lowlights">
            {lowlights.map((l, i) => (
              <li key={i}>
                <span>−</span>
                <span>{l}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {wouldReturn && (
        <section className={`detail-block trip-would-return trip-would-return-${wouldReturn}`}>
          <h3>Would you return?</h3>
          <p>
            {wouldReturn === "yes"
              ? "✅ Yes, definitely."
              : wouldReturn === "maybe"
                ? "🤔 Maybe."
                : "❌ No, done with this one."}
          </p>
        </section>
      )}

      {d.reflectionNote && (
        <section className="detail-block">
          <h3>Reflection</h3>
          <p className="detail-prose">{d.reflectionNote}</p>
        </section>
      )}
    </div>
  );
}