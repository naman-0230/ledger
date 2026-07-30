import { ArrowDown, ArrowUp, Calendar, CheckCircle2, Clock, Flag, PauseCircle } from "lucide-react";
import { useEffect, useState } from "react";
import Dropdown from "../shared/Dropdown";

const API_URL = import.meta.env.VITE_API_URL;

const SORT_OPTIONS = [
  { value: "date", label: "By date", hint: "Soonest first" },
  { value: "priority", label: "By priority", hint: "High → Low" },
  { value: "alpha", label: "Alphabetical", hint: "A → Z" },
  { value: "created", label: "Most recent", hint: "Newly added first" },
];

const TABS = [
  { key: "today", label: "Today", icon: Calendar },
  { key: "week", label: "This week", icon: Calendar },
  { key: "overdue", label: "Overdue", icon: Flag },
  { key: "someday", label: "Someday", icon: PauseCircle },
  { key: "waiting", label: "Waiting", icon: Clock },
  { key: "completed", label: "Completed", icon: CheckCircle2 },
  { key: "all", label: "All", icon: null },
];

export default function PlanFilters({
  activeTab,
  onTabChange,
  counts,
  sort,
  onSortChange,
  areaFilter,
  onAreaChange,
}) {
  const [areas, setAreas] = useState([]);

  useEffect(() => {
    fetch(`${API_URL}/areas`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setAreas(data.areas ?? []))
      .catch(() => {});
  }, []);

  const areaOptions = [
    { value: "all", label: "All areas" },
    ...areas.map((a) => ({ value: String(a.id), label: a.name })),
    { value: "none", label: "Uncategorized" },
  ];

  return (
    <div className="plan-filters">
      <div className="plan-filter-tabs">
        {TABS.map((tab) => {
          const count = counts[tab.key] ?? 0;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              className={`plan-filter-tab ${activeTab === tab.key ? "is-active" : ""}`}
              onClick={() => onTabChange(tab.key)}
            >
              {Icon && <Icon size={12} />}
              <span>{tab.label}</span>
              {count > 0 && <em>{count}</em>}
            </button>
          );
        })}
      </div>

      <div className="plan-filter-controls">
        {onAreaChange && (
          <div className="plan-filter-area">
            <Dropdown
              options={areaOptions}
              value={areaFilter ?? "all"}
              onChange={onAreaChange}
              size="sm"
            />
          </div>
        )}
        <div className="plan-filter-sort">
          <Dropdown
            options={SORT_OPTIONS}
            value={sort}
            onChange={onSortChange}
            size="sm"
          />
        </div>
      </div>
    </div>
  );
}