import { BookOpen, Languages } from "lucide-react";
import LinkedItemsList from "../../shared/LinkedItemsList";

export default function VocabularyDetailBody({ item }) {
  const d = item.details ?? {};
  const meaning = d.meaning ?? item.note;

  return (
    <div className="vocab-detail">
      {/* ─── Big word hero ─── */}
      <section className="detail-block vocab-hero">
        <div className="vocab-hero-word">{item.title}</div>
        {d.pronunciation && (
          <div className="vocab-hero-pronunciation">/{d.pronunciation}/</div>
        )}
        <div className="vocab-hero-chips">
          {d.language && d.language !== "english" && (
            <em className="vocab-chip">
              <Languages size={10} /> {d.language}
            </em>
          )}
          {d.wordType && <em className="vocab-chip">{d.wordType}</em>}
          {item.status === "mastered" && (
            <em className="vocab-chip vocab-chip-mastered">✓ Mastered</em>
          )}
        </div>
      </section>

      {/* ─── Meaning ─── */}
      {meaning && (
        <section className="detail-block">
          <h3>Meaning</h3>
          <p className="detail-prose vocab-meaning-text">{meaning}</p>
        </section>
      )}

      {/* ─── Example ─── */}
      {d.example && (
        <section className="detail-block">
          <h3>Example</h3>
          <blockquote className="vocab-example">"{d.example}"</blockquote>
        </section>
      )}

      {/* ─── Etymology ─── */}
      {d.etymology && (
        <section className="detail-block">
          <h3>
            <BookOpen size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Origin
          </h3>
          <p className="detail-prose">{d.etymology}</p>
        </section>
      )}

      {/* ─── Source ─── */}
      {d.source && (
        <section className="detail-block">
          <h3>Source</h3>
          <p className="detail-muted">Where you encountered it: {d.source}</p>
        </section>
      )}

      {/* ─── Related words ─── */}
      <LinkedItemsList itemId={item.id} title="Related words" />
    </div>
  );
}