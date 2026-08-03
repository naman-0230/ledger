import {
  ArrowRight,
  Briefcase,
  Cake,
  Calendar,
  Coffee,
  Copy,
  ExternalLink,
  Gift,
  Heart,
  Home,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
  Star,
  UserCircle,
  Users,
} from "lucide-react";
import { FaInstagram, FaLinkedin, FaXTwitter } from "react-icons/fa6";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ActivityHeatmap from "../../shared/ActivityHeatmap";
import LinkedItemsList from "../../shared/LinkedItemsList";
import PersonAvatar from "../../shared/PersonAvatar";
import { displayDate, isoAddDays, todayISO } from "../../../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;

// ─── Meta ─────────────────────────

const CATEGORY_META = {
  family:         { label: "Family",         icon: Home,        color: "rose" },
  "close-friend": { label: "Close friend",   icon: Heart,       color: "pink" },
  friend:         { label: "Friend",         icon: Users,       color: "purple" },
  work:           { label: "Work",           icon: Briefcase,   color: "blue" },
  mentor:         { label: "Mentor",         icon: Sparkles,    color: "amber" },
  acquaintance:   { label: "Acquaintance",   icon: UserCircle,  color: "slate" },
  other:          { label: "Other",          icon: UserCircle,  color: "slate" },
};

const FREQUENCY_TARGETS = {
  weekly: 4.3,
  monthly: 1,
  quarterly: 0.33,
  yearly: 0.083,
};

// ─── Helpers ─────────────────────────

function daysToNextRecurrence(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const month = Number(match[2]);
  const day = Number(match[3]);
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const thisYear = new Date(today.getFullYear(), month - 1, day);
  const next = thisYear >= startOfToday
    ? thisYear
    : new Date(today.getFullYear() + 1, month - 1, day);
  return Math.round((next.valueOf() - startOfToday.valueOf()) / 86_400_000);
}

function yearsSince(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return 0;
  const then = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const now = new Date();
  let years = now.getFullYear() - then.getFullYear();
  const monthDiff = now.getMonth() - then.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < then.getDate())) years -= 1;
  return years;
}

function daysSinceContact(iso) {
  if (!iso) return null;
  const now = new Date();
  const then = new Date(`${iso}T00:00:00`);
  return Math.floor((now.valueOf() - then.valueOf()) / 86_400_000);
}

function computeConsistency(item) {
  const goal = item.details?.frequencyGoal;
  if (!goal || !FREQUENCY_TARGETS[goal]) return null;

  const target = FREQUENCY_TARGETS[goal];
  const log = item.details?.interactionLog ?? [];
  const thirtyDaysAgo = isoAddDays(todayISO(), -30);
  const recentInteractions = log.filter((e) => e.date >= thirtyDaysAgo);
  const actual = recentInteractions.length;
  const ratio = actual / target;

  let status;
  if (ratio >= 1.2) status = "above";
  else if (ratio >= 0.7) status = "on-track";
  else status = "below";

  return { status, target, actual, ratio, goal };
}

// Transform interactionLog into a shape the ActivityHeatmap can read
function makeHeatmapItem(interactionLog) {
  return {
    details: {
      practiceLog: interactionLog.map((e) => ({
        date: e.date,
        durationMinutes: 0,
      })),
    },
  };
}

// ─── Component ─────────────────────────

export default function PersonDetailBody({ item }) {
  const d = item.details ?? {};
  const category = d.category || "other";
  const meta = CATEGORY_META[category] ?? CATEGORY_META.other;

  const bdayDist = d.birthday ? daysToNextRecurrence(d.birthday) : null;
  const bdayAge = d.birthday ? yearsSince(d.birthday) : null;
  const annivDist = d.anniversary ? daysToNextRecurrence(d.anniversary) : null;
  const annivYears = d.anniversary ? yearsSince(d.anniversary) : null;
  const lcDays = daysSinceContact(d.lastContact);
  const interactionLog = d.interactionLog ?? [];
  const consistency = computeConsistency(item);
  const contact = d.contact ?? {};
  const favorites = d.favorites ?? {};
  const familyMembers = d.familyMembers ?? [];
  const importantDates = d.importantDates ?? [];

  // Gift toggle state
  const [localGifts, setLocalGifts] = useState(() =>
    (d.giftIdeas ?? []).map((g) =>
      typeof g === "string"
        ? { id: `legacy-${Math.random().toString(36).slice(2, 8)}`, text: g, given: false, occasion: "", givenDate: "" }
        : {
            id: g.id ?? `legacy-${Math.random().toString(36).slice(2, 8)}`,
            text: g.text ?? "",
            given: Boolean(g.given),
            occasion: g.occasion ?? "",
            givenDate: g.givenDate ?? "",
          },
    ),
  );
  const [togglingGiftId, setTogglingGiftId] = useState(null);
    const [copyToast, setCopyToast] = useState(null);

      // Fetch all people to auto-link family members
  const [allPeople, setAllPeople] = useState([]);
  useEffect(() => {
    fetch(`${API_URL}/items?section=people`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setAllPeople((data.items ?? []).filter((p) => !p.isArchived && p.id !== item.id)))
      .catch(() => {});
  }, [item.id]);
    // Fetch wishlist items linked to this person via item_links (gifts)
  const [linkedGifts, setLinkedGifts] = useState([]);
  useEffect(() => {
    fetch(`${API_URL}/item-links?itemId=${item.id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then(async (data) => {
        const wishlistLinks = (data.links ?? []).filter(
          (l) => l.otherItem?.section === "wishlist" && !l.otherItem?.isArchived,
        );
        if (wishlistLinks.length === 0) return;

        // Fetch full details for each linked wishlist item
        const results = [];
        for (const link of wishlistLinks) {
          try {
            const res = await fetch(`${API_URL}/items/${link.otherItem.id}`);
            if (res.ok) {
              const { item: fullItem } = await res.json();
              if (fullItem.details?.isGift) results.push(fullItem);
            }
          } catch {}
        }
        setLinkedGifts(results);
      })
      .catch(() => {});
  }, [item.id]);

  function findMatchingPerson(name) {
    if (!name) return null;
    const trimmed = name.trim().toLowerCase();
    return allPeople.find((p) => p.title.trim().toLowerCase() === trimmed);
  }

  async function copyToClipboard(value, label) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyToast(`Copied ${label}`);
      setTimeout(() => setCopyToast(null), 2000);
    } catch {
      setCopyToast("Copy failed");
      setTimeout(() => setCopyToast(null), 2000);
    }
  }

  async function toggleGift(giftId) {
    if (togglingGiftId) return;
    setTogglingGiftId(giftId);
    const updated = localGifts.map((g) =>
      g.id === giftId
        ? {
            ...g,
            given: !g.given,
            givenDate: !g.given && !g.givenDate ? todayISO() : g.givenDate,
          }
        : g,
    );
    setLocalGifts(updated);
    try {
      const res = await fetch(`${API_URL}/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          details: { ...(item.details ?? {}), giftIdeas: updated },
        }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setLocalGifts(localGifts);
    } finally {
      setTogglingGiftId(null);
    }
  }

  // Contact info items — dynamic list
  const contactItems = [];
  if (contact.phone) contactItems.push({ icon: Phone, label: "Phone", value: contact.phone, href: `tel:${contact.phone}` });
  if (contact.email) contactItems.push({ icon: Mail, label: "Email", value: contact.email, href: `mailto:${contact.email}` });
  if (contact.address) contactItems.push({ icon: MapPin, label: "Address", value: contact.address, href: null });
  if (contact.instagram) contactItems.push({ icon: FaInstagram, label: "Instagram", value: contact.instagram, href: `https://instagram.com/${contact.instagram.replace(/^@/, "")}` });
  if (contact.linkedin) contactItems.push({ icon: FaLinkedin, label: "LinkedIn", value: contact.linkedin, href: contact.linkedin.startsWith("http") ? contact.linkedin : `https://linkedin.com/in/${contact.linkedin.replace(/^@/, "")}` });
  if (contact.twitter) contactItems.push({ icon: FaXTwitter, label: "Twitter/X", value: contact.twitter, href: `https://x.com/${contact.twitter.replace(/^@/, "")}` });
  if (contact.whatsapp) contactItems.push({ icon: MessageCircle, label: "WhatsApp", value: contact.whatsapp, href: `https://wa.me/${contact.whatsapp.replace(/\D/g, "")}` });
  (contact.other ?? []).forEach((l) => {
    contactItems.push({ icon: ExternalLink, label: l.label, value: l.value, href: l.value.startsWith("http") ? l.value : null });
  });

  const favEntries = [];
  if (favorites.food) favEntries.push({ label: "Food", value: favorites.food });
  if (favorites.drink) favEntries.push({ label: "Drink", value: favorites.drink });
  if (favorites.music) favEntries.push({ label: "Music", value: favorites.music });
  if (favorites.color) favEntries.push({ label: "Color", value: favorites.color });
  (favorites.other ?? []).forEach((f) => favEntries.push({ label: f.label, value: f.value }));

  return (
    <div className="person-detail-v2">
      {/* ─── Hero ─── */}
      <section className="detail-block person-hero-v2">
        <PersonAvatar
          photo={d.photoUrl}
          name={item.title}
          size={100}
          tone="pink"
        />
        <div className="person-hero-info">
          {d.relationship && <p className="person-hero-rel">{d.relationship}</p>}
          <div className="person-hero-chips">
            {category !== "other" && (
              <em className={`person-chip tone-${meta.color}-soft`}>
                {meta.label}
              </em>
            )}
            {d.location && (
              <em className="person-chip">
                <MapPin size={10} /> {d.location}
              </em>
            )}
          </div>
          {bdayAge !== null && bdayAge > 0 && (
            <p className="person-hero-age">{bdayAge} years old</p>
          )}
        </div>
      </section>

      {/* ─── Next action highlight ─── */}
      {d.nextAction && (
        <section className="detail-block person-next-action">
          <h3>Next action</h3>
          <p>
            <ArrowRight size={14} /> {d.nextAction}
          </p>
        </section>
      )}

      {/* ─── Consistency indicator ─── */}
      {consistency && (
        <section className={`detail-block person-consistency person-consistency-${consistency.status}`}>
          <div className="person-consistency-inner">
            <div>
              <span className="detail-label">Contact consistency (30d)</span>
              <b className="person-consistency-title">
                {consistency.status === "above"
                  ? "Ahead of goal"
                  : consistency.status === "on-track"
                    ? "On track"
                    : "Below goal"}
              </b>
            </div>
            <div className="person-consistency-numbers">
              <div>
                <b>{consistency.actual}</b>
                <small>actual</small>
              </div>
              <div className="person-consistency-divider">/</div>
              <div>
                <b>{consistency.target.toFixed(consistency.target < 1 ? 2 : 1)}</b>
                <small>target ({consistency.goal})</small>
              </div>
            </div>
          </div>
          <div className="person-consistency-bar">
            <div
              className={`person-consistency-fill person-consistency-fill-${consistency.status}`}
              style={{ width: `${Math.min(100, consistency.ratio * 100).toFixed(0)}%` }}
            />
          </div>
        </section>
      )}

      {/* ─── Key dates ─── */}
      {(d.birthday || d.anniversary || importantDates.length > 0) && (
        <section className="detail-block">
          <h3>Key dates</h3>
          <div className="person-dates-list">
            {d.birthday && (
              <div className="person-date-row person-date-birthday">
                <Cake size={14} />
                <div>
                  <strong>Birthday</strong>
                  <span>
                    {displayDate(d.birthday, { month: "long", day: "numeric", year: "numeric" })}
                  </span>
                </div>
                {bdayDist !== null && (
                  <em className={bdayDist <= 30 ? "person-date-upcoming" : "person-date-far"}>
                    {bdayDist === 0
                      ? "🎉 Today!"
                      : bdayDist === 1
                        ? "Tomorrow"
                        : `in ${bdayDist}d`}
                  </em>
                )}
              </div>
            )}
            {d.anniversary && (
              <div className="person-date-row person-date-anniversary">
                <Heart size={14} />
                <div>
                  <strong>
                    {d.anniversaryLabel
                      ? `${d.anniversaryLabel.charAt(0).toUpperCase()}${d.anniversaryLabel.slice(1)} anniversary`
                      : "Anniversary"}
                  </strong>
                  <span>
                    {displayDate(d.anniversary, { month: "long", day: "numeric", year: "numeric" })}
                    {annivYears > 0 && ` · ${annivYears} year${annivYears === 1 ? "" : "s"}`}
                  </span>
                </div>
                {annivDist !== null && (
                  <em className={annivDist <= 30 ? "person-date-upcoming" : "person-date-far"}>
                    {annivDist === 0
                      ? "🎉 Today!"
                      : annivDist === 1
                        ? "Tomorrow"
                        : `in ${annivDist}d`}
                  </em>
                )}
              </div>
            )}
            {importantDates.map((imp) => {
              const dist = daysToNextRecurrence(imp.date);
              const years = yearsSince(imp.date);
              return (
                <div key={imp.id} className="person-date-row person-date-important">
                  <Star size={14} />
                  <div>
                    <strong>{imp.label}</strong>
                    <span>
                      {displayDate(imp.date, { month: "long", day: "numeric", year: "numeric" })}
                      {years > 0 && ` · ${years} year${years === 1 ? "" : "s"}`}
                      {imp.showOnCalendar && " · 📅 on calendar"}
                    </span>
                  </div>
                  {dist !== null && (
                    <em className={dist <= 30 ? "person-date-upcoming" : "person-date-far"}>
                      {dist === 0 ? "🎉 Today" : dist === 1 ? "Tomorrow" : `in ${dist}d`}
                    </em>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ─── Contact info ─── */}
      {contactItems.length > 0 && (
        <section className="detail-block">
          <h3>Contact info</h3>
          <div className="person-contact-list">
            {contactItems.map((c, i) => {
              const Icon = c.icon;
              return (
                <div key={i} className="person-contact-row">
                  <div className="person-contact-icon">
                    <Icon size={14} />
                  </div>
                  <div className="person-contact-body">
                    <small>{c.label}</small>
                    {c.href ? (
                      <a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
                        {c.value}
                      </a>
                    ) : (
                      <span>{c.value}</span>
                    )}
                  </div>
                  <button
                    className="person-contact-copy"
                    onClick={() => copyToClipboard(c.value, c.label)}
                    title="Copy"
                    type="button"
                  >
                    <Copy size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ─── Staying in touch ─── */}
      {(d.communicationPref || d.frequencyGoal || d.lastContact) && (
        <section className="detail-block">
          <h3>Staying in touch</h3>
          <div className="person-touch-grid">
            {d.communicationPref && (
              <div>
                <span className="detail-label">Preferred channel</span>
                <b>{d.communicationPref}</b>
              </div>
            )}
            {d.frequencyGoal && (
              <div>
                <span className="detail-label">Frequency goal</span>
                <b>{d.frequencyGoal}</b>
              </div>
            )}
            {d.lastContact && (
              <div>
                <span className="detail-label">Last contact</span>
                <b>
                  {displayDate(d.lastContact, { month: "short", day: "numeric", year: "numeric" })}
                  {lcDays !== null && lcDays >= 0 && (
                    <em style={{ fontStyle: "normal", opacity: 0.65, marginLeft: 6, fontSize: 11 }}>
                      {lcDays === 0 ? "today" : `${lcDays}d ago`}
                    </em>
                  )}
                </b>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ─── How we met ─── */}
      {d.howWeMet && (
        <section className="detail-block">
          <h3>How we met</h3>
          <p className="detail-prose">{d.howWeMet}</p>
        </section>
      )}

      {/* ─── Favorites & preferences ─── */}
      {(favEntries.length > 0 || d.dislikes || d.allergies) && (
        <section className="detail-block">
          <h3>Favorites & preferences</h3>
          {favEntries.length > 0 && (
            <div className="person-favorites-grid">
              {favEntries.map((f, i) => (
                <div key={i} className="person-favorite-item">
                  <small>{f.label}</small>
                  <b>{f.value}</b>
                </div>
              ))}
            </div>
          )}
          {(d.dislikes || d.allergies) && (
            <div className="person-warnings">
              {d.dislikes && (
                <div className="person-warning">
                  <em>Dislikes:</em> {d.dislikes}
                </div>
              )}
              {d.allergies && (
                <div className="person-warning person-warning-allergy">
                  <em>⚠️ Allergies:</em> {d.allergies}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ─── Family members ─── */}
      {familyMembers.length > 0 && (
        <section className="detail-block">
          <h3>People in their life</h3>
          <ul className="person-family-list">
            {familyMembers.map((m) => {
              const match = findMatchingPerson(m.name);
              return (
                <li key={m.id}>
                  {match ? (
                    <Link
                      to={`/item/${match.id}`}
                      className="person-family-link"
                      title="Open this person"
                    >
                      <strong>{m.name}</strong>
                    </Link>
                  ) : (
                    <strong>{m.name}</strong>
                  )}
                  {m.relationship && <em>{m.relationship}</em>}
                  {match && (
                    <em className="person-family-linked-badge">
                      🔗 linked
                    </em>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* ─── Interaction heatmap ─── */}
      {interactionLog.length > 0 && (
        <section className="detail-block">
          <h3>
            Interaction pattern{" "}
            <em className="detail-count">{interactionLog.length} logged</em>
          </h3>
          <div className="person-heatmap-wrap">
            <ActivityHeatmap item={makeHeatmapItem(interactionLog)} weeks={26} tone="rose" />
          </div>
        </section>
      )}

      {/* ─── Interaction log ─── */}
      {interactionLog.length > 0 && (
        <section className="detail-block">
          <h3>Interaction log</h3>
          <div className="person-log">
            {[...interactionLog]
              .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
              .slice(0, 30)
              .map((entry, i) => (
                <div key={i} className="person-log-entry">
                  <div className="person-log-date">
                    <span>{entry.date}</span>
                    <em>{entry.type}</em>
                  </div>
                  <div className="person-log-body">
                    <p>{entry.note}</p>
                    {entry.mood && (
                      <em className="person-log-mood">{entry.mood}</em>
                    )}
                  </div>
                </div>
              ))}
            {interactionLog.length > 30 && (
              <p className="detail-muted person-log-more">
                + {interactionLog.length - 30} earlier interactions
              </p>
            )}
          </div>
        </section>
      )}

      {/* ─── Gift ideas ─── */}
      {localGifts.length > 0 && (
        <section className="detail-block">
          <h3>
            <Gift size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Gift ideas{" "}
            <em className="detail-count">
              {localGifts.filter((g) => g.given).length}/{localGifts.length} given
            </em>
          </h3>
          <ul className="gift-list">
            {localGifts.map((g) => (
              <li key={g.id} className={g.given ? "gift-item-given" : ""}>
                <button
                  type="button"
                  className="gift-item-toggle"
                  onClick={() => toggleGift(g.id)}
                  disabled={togglingGiftId === g.id}
                  aria-label={g.given ? "Mark as not given" : "Mark as given"}
                  title={g.given ? "Click to unmark" : "Click to mark as given"}
                >
                  {g.given ? "✓" : ""}
                </button>
                <span className="gift-item-text">{g.text}</span>
                {g.occasion && (
                  <em className="gift-item-occasion">for {g.occasion}</em>
                )}
                {g.given && g.givenDate && (
                  <em className="gift-item-status">given · {g.givenDate}</em>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
            {linkedGifts.length > 0 && (
        <section className="detail-block">
          <h3>
            <Gift size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Wishlist gifts for {item.title}{" "}
            <em className="detail-count">{linkedGifts.length}</em>
          </h3>
          <ul className="person-linked-gifts">
            {linkedGifts.map((gift) => {
              const g = gift.details ?? {};
              const image =
                (Array.isArray(g.imageUrls) && g.imageUrls[0]) || g.imageUrl;
              const isReceived =
                gift.status === "received" ||
                gift.status === "in progress" ||
                gift.status === "finished";
              return (
                <li key={gift.id}>
                  <Link
                    to={`/item/${gift.id}`}
                    className="person-linked-gift-link"
                  >
                    {image && (
                      <img
                        src={image}
                        alt=""
                        className="person-linked-gift-thumb"
                        loading="lazy"
                      />
                    )}
                    <div className="person-linked-gift-body">
                      <strong>{gift.title}</strong>
                      <small>
                        {g.category && `${g.category} · `}
                        {gift.amount > 0 && `₹${gift.amount}`}
                        {isReceived && " · ✓ received"}
                      </small>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* ─── Note ─── */}
      {item.note && (
        <section className="detail-block">
          <h3>What matters to them</h3>
          <p className="detail-prose">{item.note}</p>
        </section>
      )}

      {/* ─── Linked items ─── */}
      <LinkedItemsList itemId={item.id} title="Linked items" />

      {/* ─── Copy feedback toast ─── */}
      {copyToast && (
        <div className="person-copy-toast">
          {copyToast}
        </div>
      )}
    </div>
  );
}