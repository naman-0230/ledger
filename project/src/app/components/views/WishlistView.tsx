"use client";

import { ArrowRight, ExternalLink, ShoppingBag, Sparkles, Star } from "lucide-react";
import { useState } from "react";
import type { HubItem } from "@/lib/types";
import { daysSinceDate, formatMoney } from "@/lib/utils";
import AddButton from "../shared/AddButton";
import EmptyState from "../shared/EmptyState";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";

type WishTab = "entertainment" | "clothes" | "skincare";

type Props = {
  items: HubItem[];
  onAdd: (type: string) => void;
  onEdit: (item: HubItem) => void;
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
  onMoveToMedia: (item: HubItem) => Promise<void>;
};

const TAB_LABELS: Record<WishTab, string> = {
  entertainment: "Entertainment",
  clothes: "Closet",
  skincare: "Cosmetics & care",
};

export default function WishlistView({ items, onAdd, onEdit, onPatch, onMoveToMedia }: Props) {
  const [tab, setTab] = useState<WishTab>("entertainment");
  const filtered = items.filter((i) => i.type === tab);

  return (
    <>
      <SectionIntro
        eyebrow="A considered list"
        title="Want it. Save it. Revisit it."
        section="wishlist"
        onAdd={() => onAdd(tab)}
        actionLabel={`Add ${TAB_LABELS[tab].toLowerCase()}`}
      />

      {/* Hero */}
      <div className="wishlist-hero">
        <span>THE WISHLIST EDIT</span>
        <p>
          Less impulse, more <i>intention.</i>
        </p>
        <div className="wishlist-hero-tabs">
          {(["entertainment", "clothes", "skincare"] as WishTab[]).map((t) => (
            <button
              key={t}
              className={tab === t ? "wish-tab is-active" : "wish-tab"}
              onClick={() => setTab(t)}
            >
              {TAB_LABELS[t]}
              <em>{items.filter((i) => i.type === t).length}</em>
            </button>
          ))}
        </div>
        <i className="wish-orb" />
      </div>

      {/* Tab body */}
      {tab === "entertainment" && (
        <EntertainmentTab items={filtered} onAdd={onAdd} onEdit={onEdit} onPatch={onPatch} onMoveToMedia={onMoveToMedia} />
      )}
      {tab === "clothes" && <ClothesTab items={filtered} onAdd={onAdd} onEdit={onEdit} onPatch={onPatch} />}
      {tab === "skincare" && <SkincareTab items={filtered} onAdd={onAdd} onEdit={onEdit} onPatch={onPatch} />}
    </>
  );
}

// ─── ENTERTAINMENT ─────────────────────────────────────

function EntertainmentTab({
  items,
  onAdd,
  onEdit,
  onPatch,
  onMoveToMedia,
}: {
  items: HubItem[];
  onAdd: (type: string) => void;
  onEdit: (item: HubItem) => void;
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
  onMoveToMedia: (item: HubItem) => Promise<void>;
}) {
  if (!items.length) {
    return (
      <section className="section-card">
        <EmptyState
          title="Nothing saved yet."
          copy="Your movies, books, series, and manga will wait here."
          section="wishlist"
          onAdd={() => onAdd("entertainment")}
        />
      </section>
    );
  }

  const grouped = {
    "want to": items.filter((i) => i.status === "want to"),
    "in progress": items.filter((i) => i.status === "in progress"),
    finished: items.filter((i) => i.status === "finished"),
  };

  return (
    <div className="entertainment-columns">
      {(["want to", "in progress", "finished"] as const).map((status) => (
        <section key={status} className="section-card">
          <div className="section-card-head">
            <div>
              <h3>{status === "want to" ? "Want to" : status === "in progress" ? "In progress" : "Finished"}</h3>
              <small>{grouped[status].length} saved</small>
            </div>
            {status === "want to" && <AddButton section="wishlist" onClick={() => onAdd("entertainment")} compact />}
          </div>
          {grouped[status].length ? (
            <div className="ent-list">
              {grouped[status].map((item) => {
                const d = item.details as { mediaType?: string; rating?: number; link?: string };
                return (
                  <article key={item.id} onClick={() => onEdit(item)} className="ent-card">
                    <div className="ent-type-chip">{d.mediaType || "media"}</div>
                    <strong>{item.title}</strong>
                    {status === "finished" && d.rating && (
                      <div className="ent-rating">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} size={11} fill={n <= (d.rating ?? 0) ? "currentColor" : "none"} />
                        ))}
                      </div>
                    )}
                    {item.note && <p>{item.note}</p>}
                    <div className="ent-actions">
                      {d.link && (
                        <a href={d.link} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                          <ExternalLink size={12} />
                        </a>
                      )}
                      {status === "finished" && (
                        <button
                          className="move-to-media"
                          onClick={(e) => {
                            e.stopPropagation();
                            void onMoveToMedia(item);
                          }}
                          title="Move to Media log"
                        >
                          Move to log <ArrowRight size={11} />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="muted-inline">Nothing here yet.</p>
          )}
        </section>
      ))}
    </div>
  );
}

// ─── CLOTHES ─────────────────────────────────────

function ClothesTab({
  items,
  onAdd,
  onEdit,
  onPatch,
}: {
  items: HubItem[];
  onAdd: (type: string) => void;
  onEdit: (item: HubItem) => void;
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
}) {
  const categories = ["upper", "lower", "shoes", "accessories"] as const;

  return (
    <div className="wish-columns">
      {categories.map((category) => {
        const group = items.filter((i) => (i.details as { category?: string }).category === category);
        return (
          <section key={category} className="section-card">
            <div className="section-card-head">
              <div>
                <h3>{category.charAt(0).toUpperCase() + category.slice(1)}</h3>
                <small>{group.length} saved</small>
              </div>
              <AddButton section="wishlist" onClick={() => onAdd("clothes")} compact />
            </div>
            {group.length ? (
              <div className="wish-list">
                {group.map((item) => {
                  const d = item.details as { priority?: string; link?: string; imageUrl?: string };
                  return (
                    <article key={item.id} onClick={() => onEdit(item)}>
                      <div className="wish-image">
                        {d.imageUrl ? (
                          <img src={d.imageUrl} alt={item.title} />
                        ) : (
                          <ShoppingBag size={18} />
                        )}
                      </div>
                      <div>
                        <strong>{item.title}</strong>
                        <small>
                          {item.note || item.status}
                          {d.priority === "must" && " · must-have"}
                        </small>
                      </div>
                      <aside>
                        <b>{formatMoney(item.amount, item.currency) || "—"}</b>
                        <button
                          className={item.status === "received" ? "received" : ""}
                          onClick={(e) => {
                            e.stopPropagation();
                            void onPatch(item.id, {
                              status: item.status === "received" ? "want to" : "received",
                            });
                          }}
                        >
                          {item.status === "received" ? "Owned" : "Got it"}
                        </button>
                      </aside>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="Nothing saved yet."
                copy={`Your ${category} ideas will wait here.`}
                section="wishlist"
                onAdd={() => onAdd("clothes")}
              />
            )}
          </section>
        );
      })}
    </div>
  );
}

// ─── SKINCARE (specialized) ─────────────────────────────────────

function SkincareTab({
  items,
  onAdd,
  onEdit,
  onPatch,
}: {
  items: HubItem[];
  onAdd: (type: string) => void;
  onEdit: (item: HubItem) => void;
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
}) {
  const wanting = items.filter((i) => i.status === "want to");
  const using = items.filter((i) => i.status === "in progress");
  const finished = items.filter((i) => i.status === "finished");

  return (
    <div className="skincare-columns">
      {/* Currently using */}
      <section className="section-card skincare-using">
        <div className="section-card-head">
          <div>
            <h3>Currently using</h3>
            <small>{using.length} products in rotation</small>
          </div>
          <AddButton section="wishlist" onClick={() => onAdd("skincare")} compact />
        </div>
        {using.length ? (
          <div className="skincare-list">
            {using.map((item) => {
              const d = item.details as { brand?: string; purchaseDate?: string; category?: string };
              const days = daysSinceDate(d.purchaseDate);
              return (
                <article key={item.id} onClick={() => onEdit(item)} className="skincare-product">
                  <div className={`skincare-swatch skincare-${d.category ?? "other"}`}>
                    <Sparkles size={14} />
                  </div>
                  <div className="skincare-body">
                    <div className="skincare-head">
                      <strong>{item.title}</strong>
                      {d.brand && <em>{d.brand}</em>}
                    </div>
                    <small>
                      {d.category ?? "product"}
                      {days !== null && days >= 0 && ` · in use ${days} days`}
                    </small>
                  </div>
                  <button
                    className="skincare-finish"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onPatch(item.id, { status: "finished" });
                    }}
                    title="Mark as finished"
                  >
                    Empty
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="Empty vanity."
            copy="Add the products you're currently using and their purchase dates."
            section="wishlist"
            onAdd={() => onAdd("skincare")}
          />
        )}
      </section>

      {/* Want to try */}
      <section className="section-card">
        <div className="section-card-head">
          <div>
            <h3>Want to try</h3>
            <small>{wanting.length} saved</small>
          </div>
          <AddButton section="wishlist" onClick={() => onAdd("skincare")} compact />
        </div>
        {wanting.length ? (
          <div className="skincare-wishlist-list">
            {wanting.map((item) => {
              const d = item.details as { brand?: string; category?: string };
              return (
                <article key={item.id} onClick={() => onEdit(item)}>
                  <strong>{item.title}</strong>
                  <small>
                    {d.brand}
                    {d.category && ` · ${d.category}`}
                  </small>
                  <b>{formatMoney(item.amount, item.currency) || "—"}</b>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="muted-inline">Nothing on the wishlist.</p>
        )}
      </section>

      {/* Finished with repurchase decisions */}
      <section className="section-card skincare-history">
        <div className="section-card-head">
          <h3>Finished — repurchase log</h3>
          <small>{finished.length}</small>
        </div>
        {finished.length ? (
          <div className="skincare-history-list">
            {finished.map((item) => {
              const d = item.details as { brand?: string; repurchase?: string };
              const rep = d.repurchase ?? "maybe";
              return (
                <article key={item.id} onClick={() => onEdit(item)}>
                  <div className="skincare-history-body">
                    <strong>{item.title}</strong>
                    <small>{d.brand}</small>
                  </div>
                  <StatusPill tone={rep === "yes" ? "success" : rep === "no" ? "danger" : "warm"}>
                    {rep === "yes" ? "Repurchase" : rep === "no" ? "Won't repurchase" : "Maybe"}
                  </StatusPill>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="muted-inline">No products finished yet.</p>
        )}
      </section>
    </div>
  );
}