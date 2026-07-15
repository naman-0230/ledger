import type { HubItem } from "@/lib/types";

export default function CookingDetailBody({ item }: { item: HubItem }) {
  const d = item.details as {
    ingredients?: string[];
    method?: string;
    servings?: number;
    photoUrl?: string;
  };

  const methodSteps = (d.method ?? "")
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="cooking-detail">
      {d.photoUrl && (
        <div className="cooking-photo">
          <img src={d.photoUrl} alt={item.title} />
        </div>
      )}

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
    </div>
  );
}