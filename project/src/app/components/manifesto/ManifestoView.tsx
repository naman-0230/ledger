"use client";

import { ArrowLeft, Feather, Minus, Quote, User } from "lucide-react";
import Link from "next/link";
import { personal } from "@/lib/personal";

export default function ManifestoView() {
  const m = personal.manifesto;

  const hasAnything =
    m.values.length > 0 ||
    m.rules.length > 0 ||
    m.principles.length > 0 ||
    m.influences.length > 0 ||
    m.nots.length > 0;

  return (
    <main className="manifesto-shell">
      <div className="manifesto-hero">
        <div className="manifesto-hero-inner">
          <button
            type="button"
            className="detail-back"
            onClick={() => {
              // Try to use browser history first — brings user back to their scroll position + view
              if (window.history.length > 1) {
                window.history.back();
              } else {
                // Fallback if user opened this page directly (no history to go back to)
                window.location.href = "/";
              }
            }}
          >
            <ArrowLeft size={15} /> Back to hub
          </button>

          <div className="manifesto-eyebrow">
            <Feather size={13} />
            <span>PRIVATE · YOURS ALONE</span>
          </div>

          <h1 className="manifesto-title">{m.title}</h1>
          {m.subtitle && <p className="manifesto-subtitle">{m.subtitle}</p>}
        </div>
      </div>

      <div className="manifesto-body">
        {!hasAnything && (
          <div className="manifesto-empty">
            <Feather size={30} />
            <h2>Nothing here yet.</h2>
            <p>
              Open <code>src/lib/personal.ts</code> and fill in your values, rules, and principles.
              This page reads directly from that file — no database, no forms. Just your convictions.
            </p>
          </div>
        )}

        {m.values.length > 0 && (
          <section className="manifesto-block manifesto-values">
            <h2>Values</h2>
            <p className="manifesto-block-sub">The non-negotiables.</p>
            <div className="values-grid">
              {m.values.map((v, i) => (
                <article key={i} className="value-card">
                  <span className="value-index">{String(i + 1).padStart(2, "0")}</span>
                  <h3>{v.label}</h3>
                  {v.description && <p>{v.description}</p>}
                </article>
              ))}
            </div>
          </section>
        )}

        {m.rules.length > 0 && (
          <section className="manifesto-block manifesto-rules">
            <h2>Rules for myself</h2>
            <p className="manifesto-block-sub">Behavioral commitments.</p>
            <ul className="rules-list">
              {m.rules.map((rule, i) => (
                <li key={i}>
                  <span className="rule-marker">·</span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {m.principles.length > 0 && (
          <section className="manifesto-block manifesto-principles">
            <h2>Principles</h2>
            <p className="manifesto-block-sub">Mental models to keep close.</p>
            <div className="principles-list">
              {m.principles.map((p, i) => (
                <blockquote key={i} className="principle-card">
                  <Quote size={13} className="principle-quote-icon" />
                  <p>{p}</p>
                </blockquote>
              ))}
            </div>
          </section>
        )}

        {m.influences.length > 0 && (
          <section className="manifesto-block manifesto-influences">
            <h2>Voices in my head</h2>
            <p className="manifesto-block-sub">People whose thinking shaped mine.</p>
            <div className="influences-list">
              {m.influences.map((inf, i) => (
                <article key={i} className="influence-card">
                  <div className="influence-name">
                    <User size={11} />
                    <b>{inf.name}</b>
                  </div>
                  <p className="influence-takeaway">
                    <i>&ldquo;{inf.takeaway}&rdquo;</i>
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        {m.nots.length > 0 && (
          <section className="manifesto-block manifesto-nots">
            <h2>Not for me</h2>
            <p className="manifesto-block-sub">What I've decided to skip. Powerful in what it removes.</p>
            <ul className="nots-list">
              {m.nots.map((n, i) => (
                <li key={i}>
                  <Minus size={12} />
                  <span>{n}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}