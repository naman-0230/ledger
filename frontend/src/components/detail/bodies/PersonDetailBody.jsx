import { dateDistance, displayDate } from "../../../lib/utils";

// Same helper we use in HomeView — next occurrence of a recurring month/day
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

export default function PersonDetailBody({ item }) {
  const d = item.details ?? {};
  const bdayDist = d.birthday ? daysToNextRecurrence(d.birthday) : null;
  const annivDist = d.anniversary ? daysToNextRecurrence(d.anniversary) : null;
  const annivYears = d.anniversary ? yearsSince(d.anniversary) : null;

  return (
    <div className="person-detail">
      <section className="detail-block">
        <div className="person-avatar-large">
          {item.title.slice(0, 1).toUpperCase()}
        </div>
        {d.relationship && <p className="person-rel">{d.relationship}</p>}
      </section>

      {d.birthday && (
        <section className="detail-block">
          <h3>Birthday</h3>
          <p className="person-birthday">
            <b>{displayDate(d.birthday, { month: "long", day: "numeric" })}</b>
            {bdayDist !== null && (
              <span>
                {bdayDist === 0
                  ? "🎉 Today!"
                  : bdayDist === 1
                    ? "Tomorrow"
                    : bdayDist <= 30
                      ? `in ${bdayDist} days`
                      : ""}
              </span>
            )}
          </p>
        </section>
      )}

      {d.anniversary && (
        <section className="detail-block">
          <h3>
            {d.anniversaryLabel
              ? `${d.anniversaryLabel.charAt(0).toUpperCase()}${d.anniversaryLabel.slice(1)} anniversary`
              : "Anniversary"}
          </h3>
          <p className="person-birthday">
            <b>{displayDate(d.anniversary, { month: "long", day: "numeric", year: "numeric" })}</b>
            {annivDist !== null && (
              <span>
                {annivDist === 0
                  ? "🎉 Today!"
                  : annivDist === 1
                    ? "Tomorrow"
                    : annivDist <= 30
                      ? `in ${annivDist} days`
                      : ""}
              </span>
            )}
            {annivYears > 0 && (
              <span style={{ marginLeft: 8, opacity: 0.6 }}>
                · {annivYears} year{annivYears === 1 ? "" : "s"} strong
              </span>
            )}
          </p>
        </section>
      )}

      {d.giftIdeas && d.giftIdeas.length > 0 && (
        <section className="detail-block">
          <h3>Gift ideas</h3>
          <ul className="gift-list">
            {d.giftIdeas.map((g, i) => (
              <li key={i}>{g}</li>
            ))}
          </ul>
        </section>
      )}

      {item.note && (
        <section className="detail-block">
          <h3>What matters to them</h3>
          <p className="detail-prose">{item.note}</p>
        </section>
      )}
    </div>
  );
}