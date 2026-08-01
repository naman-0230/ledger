import { useEffect, useState } from "react";
import Dropdown from "./Dropdown";

const API_URL = import.meta.env.VITE_API_URL;

// Picks from real finance categories. Optionally filter by income vs expense.
export default function CategoryPicker({ value, onChange, transactionType, disabled }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/finance/categories`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setCategories(data.categories ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const filtered = categories.filter((c) => {
    if (c.isArchived) return false;
    if (transactionType === "income") return c.isIncome;
    if (transactionType === "expense") return !c.isIncome;
    return true;
  });

  const options = [
    { value: "", label: "— No category —" },
    ...filtered.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  return (
    <Dropdown
      options={options}
      value={value ? String(value) : ""}
      onChange={(v) => onChange(v === "" ? null : Number(v))}
      fullWidth
      disabled={disabled || loading}
      placeholder={loading ? "Loading…" : "Select category…"}
    />
  );
}