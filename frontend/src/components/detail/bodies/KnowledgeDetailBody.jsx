import { ArrowRight, ExternalLink, MessageCircle } from "lucide-react";
import LinkedItemsList from "../../shared/LinkedItemsList";

export default function KnowledgeDetailBody({ item }) {
  const d = item.details ?? {};

  // Normalize links (supports both new [{url,label}] and old single-string)
  const links = Array.isArray(d.links)
    ? d.links
    : d.link
      ? [{ url: d.link, label: "" }]
      : [];

  // Normalize threads (supports both new [{id,text,note}] and old [string])
  const threads = (d.threads ?? []).map((t) =>
    typeof t === "string" ? { text: t, note: "" } : t,
  );

  // Journal entries sorted newest first
  const journalEntries = [...(d.journalEntries ?? [])].sort((a, b) =>
    (b.date ?? "").localeCompare(a.date ?? ""),
  );

  return (
    <div className="knowledge-detail">
      {/* ─── Main note ─── */}
      {item.note && (
        <section className="detail-block">
          <h3>What I've learned so far</h3>
          <p className="detail-prose">{item.note}</p>
        </section>
      )}

      {/* ─── Next action ─── */}
      {d.nextAction && (
        <section className="detail-block skill-next-action">
          <h3>Next action</h3>
          <p className="skill-next-action-text">
            <ArrowRight size={14} /> {d.nextAction}
          </p>
        </section>
      )}

      {/* ─── Threads ─── */}
      {threads.length > 0 && (
        <section className="detail-block">
          <h3>
            Threads to pull{" "}
            <em className="detail-count">{threads.length}</em>
          </h3>
          <div className="knowledge-detail-threads">
            {threads.map((t, i) => (
              <div key={i} className="knowledge-detail-thread">
                <strong>{t.text}</strong>
                {t.note && <p>{t.note}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ─── Journal ─── */}
      {journalEntries.length > 0 && (
        <section className="detail-block">
          <h3>
            <MessageCircle size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Learning journal
          </h3>
          <div className="knowledge-detail-journal">
            {journalEntries.map((entry, i) => (
              <div key={i} className="knowledge-detail-journal-entry">
                <small>{entry.date}</small>
                <p>{entry.text}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ─── Reference links ─── */}
      {links.length > 0 && (
        <section className="detail-block">
          <h3>Reference links</h3>
          <div className="knowledge-detail-links">
            {links.map((l, i) => (
              <a
                key={i}
                href={l.url}
                target="_blank"
                rel="noreferrer"
                className="knowledge-detail-link"
              >
                <ExternalLink size={12} />
                <span>{l.label || l.url}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* ─── Linked items (media, other knowledge, skills) ─── */}
      <LinkedItemsList itemId={item.id} title="Linked items" />
    </div>
  );
}