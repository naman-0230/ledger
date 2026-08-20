import { CheckCircle2, ChevronDown, ChevronRight, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { sectionConfigs } from "../../lib/sections";
import { isComplete, titleCase } from "../../lib/utils";

function computeActivity(items) {
  const events = [];

  for (const item of items) {
    if (item.isArchived) continue;

    const created = new Date(item.createdAt).valueOf();
    const updated = new Date(item.updatedAt).valueOf();

    events.push({
      kind: "created",
      when: created,
      item,
    });

    if (updated - created > 60_000) {
      events.push({
        kind: isComplete(item) ? "completed" : "updated",
        when: updated,
        item,
      });
    }
  }

  events.sort((a, b) => b.when - a.when);
  return collapseBatches(events).slice(0, 6);
}

function collapseBatches(events) {
  const out = [];
  let i = 0;
  while (i < events.length) {
    const head = events[i];
    if (head.kind !== "created") {
      out.push(head);
      i += 1;
      continue;
    }

    let j = i + 1;
    while (
      j < events.length &&
      events[j].kind === "created" &&
      events[j].item.section === head.item.section &&
      Math.abs(events[j].when - head.when) <= 120_000
    ) {
      j += 1;
    }

    const run = j - i;
    if (run >= 3) {
      const batchEvents = events.slice(i, j);
      out.push({
        ...head,
        batchId: `batch-${head.item.id}-${head.when}`,
        batchItems: batchEvents,
      });
      i = j;
    } else {
      for (let k = i; k < j; k += 1) out.push(events[k]);
      i = j;
    }
  }
  return out;
}

function relativeTime(ms) {
  const diff = Date.now() - ms;
  const min = Math.floor(diff / 60_000);
  const hr = Math.floor(min / 60);
  const day = Math.floor(hr / 24);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  if (hr < 24) return `${hr}h ago`;
  if (day < 7) return `${day}d ago`;
  return `${Math.floor(day / 7)}w ago`;
}

const KIND_LABEL = {
  created: "Added",
  updated: "Updated",
  completed: "Completed",
};

const KIND_ICON = {
  created: Plus,
  updated: Pencil,
  completed: CheckCircle2,
};

export default function RecentActivityTile({ items }) {
  const [expandedBatches, setExpandedBatches] = useState(new Set());
  const events = computeActivity(items);

  if (events.length === 0) return null;

  function toggleBatch(batchId, e) {
    e.preventDefault();
    e.stopPropagation();
    setExpandedBatches((prev) => {
      const next = new Set(prev);
      if (next.has(batchId)) next.delete(batchId);
      else next.add(batchId);
      return next;
    });
  }

  return (
    <section className="activity-tile card-shell">
      <div className="panel-head compact">
        <div>
          <span className="eyebrow">Trace</span>
          <h2>Recent activity</h2>
        </div>
      </div>

      <div className="activity-list">
        {events.map((event, i) => {
          const config = sectionConfigs[event.item.section];
          const tone = config?.tone ?? "slate";
          const Icon = KIND_ICON[event.kind];
          const isBatch = Boolean(event.batchItems && event.batchItems.length > 1);
          const isExpanded = isBatch && expandedBatches.has(event.batchId);
          const moreCount = isBatch ? event.batchItems.length - 1 : 0;

          return (
            <div key={`${event.item.id}-${event.kind}-${i}`} className="activity-group">
              <div className="activity-row-wrap">
                <Link
                  to={`/item/${event.item.id}`}
                  className="activity-row"
                >
                  <span className={`activity-icon activity-${event.kind} entry-tone-${tone}`}>
                    <Icon size={11} />
                  </span>
                  <div className="activity-body">
                    <strong>
                      <em className="activity-kind">{KIND_LABEL[event.kind]}</em>{" "}
                      {event.item.title}
                    </strong>
                    <small>
                      {config?.label ?? titleCase(event.item.section)}
                      {isBatch ? " · bulk import" : ""} · {relativeTime(event.when)}
                    </small>
                  </div>
                  <ChevronRight size={13} className="activity-chev" />
                </Link>

                {isBatch && (
                  <button
                    className={`activity-batch-toggle ${isExpanded ? "is-expanded" : ""}`}
                    onClick={(e) => toggleBatch(event.batchId, e)}
                    title={isExpanded ? "Collapse batch" : "Expand batch"}
                  >
                    <span>+{moreCount} more</span>
                    <ChevronDown size={12} className="batch-chev" />
                  </button>
                )}
              </div>

              {/* Expanded batch sub-items */}
              {isExpanded && (
                <div className="activity-sublist">
                  {event.batchItems.slice(1).map((subEvent) => {
                    const subConfig = sectionConfigs[subEvent.item.section];
                    const subTone = subConfig?.tone ?? "slate";
                    const SubIcon = KIND_ICON[subEvent.kind];
                    return (
                      <Link
                        key={`sub-${subEvent.item.id}`}
                        to={`/item/${subEvent.item.id}`}
                        className="activity-subrow"
                      >
                        <span className={`activity-icon activity-${subEvent.kind} entry-tone-${subTone}`}>
                          <SubIcon size={10} />
                        </span>
                        <div className="activity-body">
                          <strong>{subEvent.item.title}</strong>
                        </div>
                        <ChevronRight size={12} className="activity-chev" />
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}