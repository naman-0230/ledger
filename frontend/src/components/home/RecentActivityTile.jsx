import { CheckCircle2, ChevronRight, Pencil, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { sectionConfigs } from "../../lib/sections";
import { isComplete, titleCase } from "../../lib/utils";

// Compute recent activity from items. No backend required — just look at timestamps.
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

    // Only add "updated" if it's meaningfully different from created (>60s apart)
    if (updated - created > 60_000) {
      events.push({
        kind: isComplete(item) ? "completed" : "updated",
        when: updated,
        item,
      });
    }
  }

  events.sort((a, b) => b.when - a.when);
  return events.slice(0, 6);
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
  const events = computeActivity(items);

  if (events.length === 0) return null;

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
          return (
            <Link
              key={`${event.item.id}-${event.kind}-${i}`}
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
                  {config?.label ?? titleCase(event.item.section)} · {relativeTime(event.when)}
                </small>
              </div>
              <ChevronRight size={13} className="activity-chev" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}