import { Clock, ExternalLink, Star, Users } from "lucide-react";
import LinkedItemsList from "../../shared/LinkedItemsList";

export default function CookingDetailBody({ item }) {
  const d = item.details ?? {};

  const methodSteps = (d.method ?? "")
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const cookHistory = [...(d.cookHistory ?? [])].sort((a, b) =>
    (b.date ?? "").localeCompare(a.date ?? ""),
  );

  const cookCount = cookHistory.length;
  const ratedCooks = cookHistory.filter((c) => Number(c.quality) > 0);
  const avgQuality =
    ratedCooks.length > 0
      ? (
          ratedCooks.reduce((s, c) => s + Number(c.quality), 0) /
          ratedCooks.length
        ).toFixed(1)
      : null;

  const totalTime = (Number(d.prepTime) || 0) + (Number(d.cookTime) || 0);

  return (
    <div className="cooking-detail">
      {/* ─── Photo ─── */}
      {d.photoUrl && (
        <div className="cooking-photo">
          <img src={d.photoUrl} alt={item.title} />
        </div>
      )}

      {/* ─── Snapshot: rating / difficulty / times / cuisine ─── */}
      <section className="detail-block">
        <h3>At a glance</h3>
        <div className="cooking-snapshot">
          {d.rating > 0 && (
            <div>
              <span className="detail-label">Your rating</span>
              <b className="cooking-rating-stars">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    size={13}
                    fill={n <= d.rating ? "currentColor" : "none"}
                    className={n <= d.rating ? "on" : "off"}
                  />
                ))}
              </b>
            </div>
          )}
          {d.difficulty && (
            <div>
              <span className="detail-label">Difficulty</span>
              <b>{d.difficulty}</b>
            </div>
          )}
          {d.cuisine && (
            <div>
              <span className="detail-label">Cuisine</span>
              <b>{d.cuisine}</b>
            </div>
          )}
          {d.servings && (
            <div>
              <span className="detail-label">Serves</span>
              <b>
                <Users size={12} /> {d.servings}
              </b>
            </div>
          )}
          {(d.prepTime || d.cookTime) && (
            <div>
              <span className="detail-label">Time</span>
              <b>
                <Clock size={12} /> {totalTime}m
                {d.prepTime && d.cookTime && (
                  <em style={{ fontStyle: "normal", opacity: 0.7, marginLeft: 6, fontSize: 11 }}>
                    ({d.prepTime}m prep + {d.cookTime}m cook)
                  </em>
                )}
              </b>
            </div>
          )}
          {d.source && (
            <div>
              <span className="detail-label">Source</span>
              <b>{d.source}</b>
            </div>
          )}
          {cookCount > 0 && (
            <div>
              <span className="detail-label">Cooked</span>
              <b>
                {cookCount}× {avgQuality && <em style={{ fontStyle: "normal", opacity: 0.7, fontSize: 11 }}>avg {avgQuality}</em>}
              </b>
            </div>
          )}
        </div>
      </section>

      {/* ─── Next action ─── */}
      {d.nextAction && (
        <section className="detail-block skill-next-action">
          <h3>Next time…</h3>
          <p className="skill-next-action-text">→ {d.nextAction}</p>
        </section>
      )}

      {/* ─── Ingredients + Method ─── */}
      <div className="cooking-columns">
        <section className="cooking-ingredients">
          <div className="cooking-section-head">
            <h3>Ingredients</h3>
            {d.servings && <small>Serves {d.servings}</small>}
          </div>
          {d.ingredients && d.ingredients.length > 0 ? (
            <ul>
              {d.ingredients.map((ing, i) => (
                <li key={i}>{ing}</li>
              ))}
            </ul>
          ) : (
            <p className="detail-muted">No ingredients listed.</p>
          )}
        </section>

        <section className="cooking-method">
          <h3>Method</h3>
          {methodSteps.length > 0 ? (
            <ol>
              {methodSteps.map((step, i) => (
                <li key={i}>
                  <span className="method-step-num">{i + 1}</span>
                  <p>{step.replace(/^\d+\.\s*/, "")}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="detail-muted">No method notes yet.</p>
          )}
        </section>
      </div>

      {/* ─── Cook history ─── */}
      {cookHistory.length > 0 && (
        <section className="detail-block">
          <h3>
            Cook history{" "}
            <em className="detail-count">{cookCount} time{cookCount === 1 ? "" : "s"}</em>
          </h3>
          <div className="cooking-history">
            {cookHistory.map((entry, i) => (
              <div key={i} className="cooking-history-entry">
                <div className="cooking-history-date">{entry.date}</div>
                <div className="cooking-history-body">
                  <p>{entry.note}</p>
                  {entry.quality > 0 && (
                    <span className="cooking-history-quality">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          size={10}
                          fill={n <= entry.quality ? "currentColor" : "none"}
                        />
                      ))}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ─── Own photos ─── */}
      {d.ownPhotos && d.ownPhotos.length > 0 && (
        <section className="detail-block">
          <h3>Your attempts</h3>
          <div className="cooking-own-photos">
            {d.ownPhotos.map((url, i) => (
              <a
                key={i}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="cooking-own-photo"
              >
                <img src={url} alt={`Attempt ${i + 1}`} loading="lazy" />
              </a>
            ))}
          </div>
        </section>
      )}

      {/* ─── Note ─── */}
      {item.note && (
        <section className="detail-block">
          <h3>Personal notes</h3>
          <p className="detail-prose">{item.note}</p>
        </section>
      )}

      {/* ─── Linked items ─── */}
      <LinkedItemsList itemId={item.id} title="Related items" />
    </div>
  );
}