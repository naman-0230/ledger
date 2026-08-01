import { useEffect, useState } from "react";
import Dropdown from "./Dropdown";

const API_URL = import.meta.env.VITE_API_URL;

export default function AccountPicker({ value, onChange, disabled, allowNone = true }) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/finance/accounts`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setAccounts(data.accounts ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const options = [
    ...(allowNone ? [{ value: "", label: "— No account —" }] : []),
    ...accounts
      .filter((a) => !a.isArchived)
      .map((a) => ({
        value: String(a.id),
        label: a.name,
        hint: `${a.type} · ${a.currency}`,
      })),
  ];

  return (
    <Dropdown
      options={options}
      value={value ? String(value) : ""}
      onChange={(v) => onChange(v === "" ? null : Number(v))}
      fullWidth
      disabled={disabled || loading}
      placeholder={loading ? "Loading…" : "Select account…"}
    />
  );
}