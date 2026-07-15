import type { HubItem } from "@/lib/types";
import { dateDistance, displayDate } from "@/lib/utils";

export default function PersonDetailBody({ item }: { item: HubItem }) {
  const d = item.details as {
    birthday?: string;
    relationship?: string;
    giftIdeas?: string[];
  };

  const bdayDist = d.birthday ? dateDistance(d.birthday) : null;

  return (
    <div className="person-detail">
      <section className="detail-block">
        <div className="person-avatar-large">{item.title.slice(0, 1).toUpperCase()}</div>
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
                  : bdayDist > 0 && bdayDist <= 30
                    ? `in ${bdayDist} days`
                    : ""}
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