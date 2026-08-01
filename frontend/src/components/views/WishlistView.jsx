import { ArrowRight, ExternalLink, ShoppingBag, Sparkles, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import { daysSinceDate, formatMoney } from "../../lib/utils";
import AddButton from "../shared/AddButton";
import EmptyState from "../shared/EmptyState";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";

const TAB_LABELS = {
  clothes: "Closet",
  skincare: "Cosmetics & care",
};

export default function WishlistView({ items, onAdd, onEdit, onPatch, onMoveToMedia }) {
  const [tab, setTab] = useState("clothes");
  const filtered = items.filter((i) => i.type === tab);
  const tabList = ["clothes", "skincare"];

  return (
    <>
      <SectionIntro
        eyebrow="A considered list"
        title="Want it. Save it. Revisit it."
        section="wishlist"
        onAdd={() => onAdd(tab)}
        actionLabel={`Add ${TAB_LABELS[tab].toLowerCase()}`}
      />

      <div className="wishlist-hero">
        <span>THE WISHLIST EDIT</span>
        <p>
          Less impulse, more <i>intention.</i>
        </p>
        <div className="wishlist-hero-tabs">
          {tabList.map((t) => (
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

      
      {tab === "clothes" && (
        <ClothesTab items={filtered} onAdd={onAdd} onPatch={onPatch} />
      )}
      {tab === "skincare" && (
        <SkincareTab items={filtered} onAdd={onAdd} onPatch={onPatch} />
      )}
    </>
  );
}



function ClothesTab({ items, onAdd, onPatch }) {
  const categories = ["upper", "lower", "shoes", "accessories"];

  return (
    <div className="wish-columns">
      {categories.map((category) => {
        const group = items.filter((i) => i.details?.category === category);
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
                  const d = item.details ?? {};
                  return (
                    <Link key={item.id} to={`/item/${item.id}`}>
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
                            e.preventDefault();
                            onPatch(item.id, {
                              status:
                                item.status === "received" ? "want to" : "received",
                            });
                          }}
                        >
                          {item.status === "received" ? "Owned" : "Got it"}
                        </button>
                      </aside>
                    </Link>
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

function SkincareTab({ items, onAdd, onPatch }) {
  const wanting = items.filter((i) => i.status === "want to");
  const using = items.filter((i) => i.status === "in progress");
  const finished = items.filter((i) => i.status === "finished");

  return (
    <div className="skincare-columns">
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
              const d = item.details ?? {};
              const days = daysSinceDate(d.purchaseDate);
              return (
                <Link
                  key={item.id}
                  to={`/item/${item.id}`}
                  className="skincare-product"
                >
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
                      e.preventDefault();
                      onPatch(item.id, { status: "finished" });
                    }}
                    title="Mark as finished"
                  >
                    Empty
                  </button>
                </Link>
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
              const d = item.details ?? {};
              return (
                <Link key={item.id} to={`/item/${item.id}`}>
                  <strong>{item.title}</strong>
                  <small>
                    {d.brand}
                    {d.category && ` · ${d.category}`}
                  </small>
                  <b>{formatMoney(item.amount, item.currency) || "—"}</b>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="muted-inline">Nothing on the wishlist.</p>
        )}
      </section>

      <section className="section-card skincare-history">
        <div className="section-card-head">
          <h3>Finished — repurchase log</h3>
          <small>{finished.length}</small>
        </div>
        {finished.length ? (
          <div className="skincare-history-list">
            {finished.map((item) => {
              const d = item.details ?? {};
              const rep = d.repurchase ?? "maybe";
              return (
                <Link key={item.id} to={`/item/${item.id}`}>
                  <div className="skincare-history-body">
                    <strong>{item.title}</strong>
                    <small>{d.brand}</small>
                  </div>
                  <StatusPill
                    tone={rep === "yes" ? "success" : rep === "no" ? "danger" : "warm"}
                  >
                    {rep === "yes"
                      ? "Repurchase"
                      : rep === "no"
                        ? "Won't repurchase"
                        : "Maybe"}
                  </StatusPill>
                </Link>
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