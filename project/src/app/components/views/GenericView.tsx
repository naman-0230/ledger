"use client";

import { Archive, CalendarDays, ChevronRight, ExternalLink, Pin } from "lucide-react";
import Link from "next/link";
import type { HubItem, SectionKey } from "@/lib/types";
import { sectionConfigs } from "@/lib/sections";
import { displayDate } from "@/lib/utils";
import AddButton from "../shared/AddButton";
import EmptyState from "../shared/EmptyState";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";

type Props = {
  section: SectionKey;
  items: HubItem[];
  onAdd: (type: string) => void;
  onEdit: (item: HubItem) => void;
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
  onArchive: (id: number) => Promise<void>;
};

// Fallback view for sections that don't need a bespoke layout:
// guides, vault, homecare, vehicle, fitness, media, news, people
export default function GenericView({ section, items, onAdd, onEdit, onPatch, onArchive }: Props) {
  const config = sectionConfigs[section];
  const Icon = config.icon;

  const pinned = items.filter((i) => i.isPinned);
  const rest = items.filter((i) => !i.isPinned);

  return (
    <>
      <SectionIntro
        eyebrow={config.label.toUpperCase()}
        title={config.subtitle}
        section={section}
        onAdd={() => onAdd(getDefaultType(section))}
      />

      <div className="generic-layout">
        {/* Left feature panel */}
        <section className={`generic-feature ${config.tone}`}>
          <Icon size={22} />
          <span>PRIVATE {config.label.toUpperCase()}</span>
          <h2>{getFeatureCopy(section)}</h2>
          <p>
            Everything here stays in your personal record and can be pinned, searched, archived, or carried in your backup.
          </p>
          <button onClick={() => onAdd(getDefaultType(section))}>
            {config.addLabel} <ChevronRight size={14} />
          </button>
        </section>

        {/* Right entry list */}
        <section className="section-card generic-entries">
          <div className="section-card-head">
            <div>
              <h3>Your entries</h3>
              <small>{items.length} saved</small>
            </div>
            <AddButton section={section} onClick={() => onAdd(getDefaultType(section))} compact />
          </div>

          {items.length ? (
            <div className="entry-list">
              {pinned.length > 0 && (
                <div className="entry-group">
                  <div className="entry-group-head">
                    <Pin size={11} /> <span>Pinned</span>
                  </div>
                  {pinned.map((item) => (
                    <EntryRow
                      key={item.id}
                      item={item}
                      section={section}
                      onEdit={onEdit}
                      onPatch={onPatch}
                      onArchive={onArchive}
                    />
                  ))}
                </div>
              )}
              {rest.map((item) => (
                <EntryRow
                  key={item.id}
                  item={item}
                  section={section}
                  onEdit={onEdit}
                  onPatch={onPatch}
                  onArchive={onArchive}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="Make this space your own."
              copy={`Add your first ${config.label.toLowerCase()} entry whenever you're ready.`}
              section={section}
              onAdd={() => onAdd(getDefaultType(section))}
            />
          )}
        </section>
      </div>
    </>
  );
}

function EntryRow({
  item,
  section,
  onEdit,
  onPatch,
  onArchive,
}: {
  item: HubItem;
  section: SectionKey;
  onEdit: (item: HubItem) => void;
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
  onArchive: (id: number) => Promise<void>;
}) {
  const config = sectionConfigs[section];
  const Icon = config.icon;
  const link = (item.details as { link?: string }).link;

  return (
    <Link href={`/item/${item.id}`} className="entry-row">
      <div className={`entry-type-icon entry-tone-${config.tone}`}>
        <Icon size={14} />
      </div>
      <div className="entry-body">
        <div className="entry-title-line">
          <strong>{item.title}</strong>
          <StatusPill
            tone={
              item.status === "finished" || item.status === "mastered" || item.status === "settled"
                ? "success"
                : "neutral"
            }
          >
            {item.type}
          </StatusPill>
        </div>
        {item.note && <p>{item.note}</p>}
        <div className="entry-meta">
          {item.tags.map((tag) => (
            <em key={tag}>#{tag}</em>
          ))}
          {item.dueDate && (
            <em>
              <CalendarDays size={11} /> {displayDate(item.dueDate)}
            </em>
          )}
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noreferrer"
              className="entry-link"
              onClick={(e) => e.preventDefault()}
            >
              <ExternalLink size={10} /> Open
            </a>
          )}
        </div>
      </div>
      <aside>
        <button
          className={item.isPinned ? "small-icon active" : "small-icon"}
          onClick={(e) => {
            e.preventDefault();
            void onPatch(item.id, { isPinned: !item.isPinned });
          }}
          aria-label="Pin"
        >
          <Pin size={13} />
        </button>
        <button
          className="small-icon"
          onClick={(e) => {
            e.preventDefault();
            void onArchive(item.id);
          }}
          aria-label="Archive"
        >
          <Archive size={13} />
        </button>
      </aside>
    </Link>
  );
}

function getDefaultType(section: SectionKey): string {
  const defaults: Partial<Record<SectionKey, string>> = {
    guides: "guide",
    news: "headline",
    people: "person",
    vault: "document",
    homecare: "chore",
    vehicle: "service",
    media: "movie",
    fitness: "workout",
  };
  return defaults[section] ?? "entry";
}

function getFeatureCopy(section: SectionKey): string {
  const copy: Partial<Record<SectionKey, string>> = {
    guides: "A useful collection, built slowly.",
    news: "The headlines worth keeping.",
    people: "The people who matter, remembered.",
    vault: "Know what you own, where it lives.",
    homecare: "A calm record of the small maintenance.",
    vehicle: "The road, tracked.",
    media: "The stories you actually finished.",
    fitness: "Show up for yourself, one entry at a time.",
  };
  return copy[section] ?? `Make ${sectionConfigs[section].label.toLowerCase()} feel more intentional.`;
}