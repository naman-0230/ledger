import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

export function useSaveItem(existing, onSaved) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(payload) {
    setSaving(true);
    setError("");
    try {
      const url = existing ? `${API_URL}/items/${existing.id}` : `${API_URL}/items`;
      const method = existing ? "PATCH" : "POST";
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("save-failed");
      await onSaved();
      return true;
    } catch {
      setError("Could not save. Please try again.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  return { save, saving, error };
}