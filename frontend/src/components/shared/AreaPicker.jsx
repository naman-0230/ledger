import { useEffect, useState } from "react";
import Dropdown from "./Dropdown";

const API_URL = import.meta.env.VITE_API_URL;

// A reusable dropdown that fetches areas from the backend.
// Returns null selection for "no area."
export default function AreaPicker({ value, onChange, disabled }) {
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/areas`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setAreas(data.areas ?? []);
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const options = [
    { value: "", label: "— No area —", hint: "Optional" },
    ...areas.map((a) => ({
      value: String(a.id),
      label: a.name,
    })),
  ];

  return (
    <Dropdown
      options={options}
      value={value ? String(value) : ""}
      onChange={(v) => onChange(v === "" ? null : Number(v))}
      fullWidth
      disabled={disabled || loading}
      placeholder={loading ? "Loading…" : "Select an area…"}
    />
  );
}