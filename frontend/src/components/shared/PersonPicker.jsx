import { useEffect, useState } from "react";
import Dropdown from "./Dropdown";

const API_URL = import.meta.env.VITE_API_URL;

// Pull from People section. Empty = free text name.
export default function PersonPicker({ value, onChange, disabled }) {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/items?section=people`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setPeople(
          (data.items ?? []).filter(
            (i) => i.type === "person" && !i.isArchived,
          ),
        );
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const options = [
    { value: "", label: "— None / other —" },
    ...people.map((p) => ({ value: String(p.id), label: p.title })),
  ];

  return (
    <Dropdown
      options={options}
      value={value ? String(value) : ""}
      onChange={(v) => onChange(v === "" ? null : Number(v))}
      fullWidth
      disabled={disabled || loading}
      placeholder={loading ? "Loading…" : "Link to person…"}
    />
  );
}