import { useEffect, useState } from "react";
import Dropdown from "./Dropdown";

const API_URL = import.meta.env.VITE_API_URL;

// Fetches active goals and lets user pick one (or none).
// Used by TaskModal + HabitModal to link items to a goal.
export default function GoalPicker({ value, onChange, disabled }) {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/items?section=plan`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        // Only active/non-archived goals
        const activeGoals = (data.items ?? []).filter(
          (i) => i.type === "goal" && !i.isArchived && i.status !== "achieved" && i.status !== "dropped",
        );
        setGoals(activeGoals);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const options = [
    { value: "", label: "— No goal —", hint: "Standalone" },
    ...goals.map((g) => ({
      value: String(g.id),
      label: g.title,
      hint: g.status,
    })),
  ];

  return (
    <Dropdown
      options={options}
      value={value ? String(value) : ""}
      onChange={(v) => onChange(v === "" ? null : Number(v))}
      fullWidth
      disabled={disabled || loading}
      placeholder={loading ? "Loading…" : "Link to a goal…"}
    />
  );
}