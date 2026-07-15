"use client";

import { Archive, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import type { HubItem } from "@/lib/types";
import { sectionConfigs } from "@/lib/sections";
import { displayDate, groupBy, titleCase } from "@/lib/utils";
import Dropdown from "../shared/Dropdown";
import EmptyState from "../shared/EmptyState";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";

type Props = {
  items: HubItem[];
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
};

export default function ArchiveView({ items, onPatch }: Props) {
  const [filter, setFilter] = useState<string>("all");

  const sections = Array.from(new Set(items.map((i) => i.section)));
  const filterOptions = [
    { value: "all", label: "All sections", hint: `${items.length} items` },
    ...sections.map((s) => ({
      value: s,
      label: sectionConfigs[s as keyof typeof sectionConfigs]?.label ?? titleCase(s),
      hint: `${items.filter((i) => i.section === s).length}`,
    })),
  ];

  const visible = filter === "all" ? items : items.filter((i) => i.section === filter);
  const grouped = groupBy(visible, (i) => i.section);

  return (
    <>
      <SectionIntro
        eyebrow="Nothing disappears by accident"
        title="Your archive."
        right={
          <div style={{ minWidth: 200 }}>
            <Dropdown options={filterOptions} value={filter} onChange={setFilter} fullWidth />
          </div>
        }
      />

      {visible.length ? (
        <div className="archive-groups">
          {Object.keys(grouped).map((sectionKey) => {
            const config = sectionConfigs[sectionKey as keyof typeof sectionConfigs];
            const Icon = config?.icon ?? Archive;
            return (
              <section key={sectionKey} className="section-card">
                <div className="section-card-head">
                  <div className="archive-group-head">
                    <span className={`entry-type-icon entry-tone-${config?.tone ?? "slate"}`}>
                      <Icon size={14} />
                    </span>
                    <div>
                      <h3>{config?.label ?? titleCase(sectionKey)}</h3>
                      <small>{grouped[sectionKey].length} archived</small>
                    </div>
                  </div>
                </div>
                <div className="entry-list">
                  {grouped[sectionKey].map((item) => (
                    <article key={item.id} className="entry-row archive-row">
                      <div className="entry-body">
                        <div className="entry-title-line">
                          <strong>{item.title}</strong>
                          <StatusPill>{item.type}</StatusPill>
                        </div>
                        {item.note && <p>{item.note}</p>}
                        <div className="entry-meta">
                          <em>archived {displayDate(item.updatedAt.slice(0, 10))}</em>
                          {item.tags.map((tag) => (
                            <em key={tag}>#{tag}</em>
                          ))}
                        </div>
                      </div>
                      <aside>
                        <button
                          className="restore-button"
                          onClick={() => void onPatch(item.id, { isArchived: false })}
                        >
                          <RefreshCw size={12} /> Restore
                        </button>
                      </aside>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <section className="section-card">
          <EmptyState
            title="The archive is clear."
            copy="Anything you archive from the hub will stay safely here."
          />
        </section>
      )}
    </>
  );
}