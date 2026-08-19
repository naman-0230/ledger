import { Cake, ChevronRight, Gift, X } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import PersonAvatar from "../shared/PersonAvatar";
import { lsGet, lsSet } from "../../lib/utils";
import { useSetting } from "../../hooks/useSettings";

const DISMISSED_KEY = "daybook-birthday-tile-dismissed";

function daysToNextBirthday(iso) {
  if (!iso) return null;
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

// Build a per-year dismissal key so this year's dismiss doesn't affect next year
function dismissalKey(itemId) {
  const currentYear = new Date().getFullYear();
  return `${itemId}-${currentYear}`;
}

function isDismissed(itemId) {
  const raw = lsGet(DISMISSED_KEY);
  if (!raw) return false;
  try {
    const set = new Set(JSON.parse(raw));
    return set.has(dismissalKey(itemId));
  } catch {
    return false;
  }
}

function markDismissed(itemId) {
  const raw = lsGet(DISMISSED_KEY);
  let set;
  try {
    set = raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    set = new Set();
  }
  set.add(dismissalKey(itemId));
  lsSet(DISMISSED_KEY, JSON.stringify([...set]));
}

export default function UpcomingBirthdaysTile({ items, onView }) {
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(false);
    const birthdayHomeDays = useSetting("birthday_home_days", 7);

  // Find the single nearest upcoming birthday within 7 days
  const nearest = items
    .filter(
      (i) =>
        i.section === "people" &&
        !i.isArchived &&
        i.details?.birthday,
    )
    .map((i) => ({
      item: i,
      days: daysToNextBirthday(i.details.birthday),
      giftIdeas: (i.details.giftIdeas ?? []).filter((g) =>
        typeof g === "object" ? !g.given : true,
      ),
    }))
    .filter((x) => x.days !== null && x.days >= 0 && x.days <= birthdayHomeDays)
    .filter((x) => !isDismissed(x.item.id))
    .sort((a, b) => a.days - b.days)[0];

  if (!nearest || dismissed) return null;

  const { item, days, giftIdeas } = nearest;
  const d = item.details ?? {};

  function handleDismiss(e) {
    e.stopPropagation();
    markDismissed(item.id);
    setDismissed(true);
  }

  return (
    <section className="birthday-nudge-tile">
      <button
        className="birthday-nudge-dismiss"
        onClick={handleDismiss}
        aria-label="Dismiss until next year"
        title="Dismiss until next year"
      >
        <X size={13} />
      </button>

      <button
        className="birthday-nudge-inner"
        onClick={() => navigate(`/item/${item.id}`)}
      >
        <div className="birthday-nudge-icon">
          <Cake size={20} />
        </div>

        <PersonAvatar
          photo={d.photoUrl}
          name={item.title}
          size={48}
          tone="pink"
        />

        <div className="birthday-nudge-body">
          <div className="birthday-nudge-headline">
            <strong>{item.title}</strong>
            {d.relationship && <em>· {d.relationship}</em>}
          </div>
          <div className="birthday-nudge-meta">
            <span className="birthday-nudge-days">
              {days === 0
                ? "🎉 Birthday today!"
                : days === 1
                  ? "Birthday tomorrow"
                  : `Birthday in ${days} days`}
            </span>
            {giftIdeas.length > 0 && (
              <span className="birthday-nudge-gifts">
                <Gift size={11} /> {giftIdeas.length} gift idea
                {giftIdeas.length === 1 ? "" : "s"} saved
              </span>
            )}
          </div>
        </div>

        <ChevronRight size={14} className="birthday-nudge-chev" />
      </button>
    </section>
  );
}