import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

export function useSaveItem(existing, onSaved) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Only treat as update if existing has a real id
  const isUpdate = Boolean(existing?.id);

  async function save(payload) {
    setSaving(true);
    setError("");
    try {
      const url = isUpdate ? `${API_URL}/items/${existing.id}` : `${API_URL}/items`;
      const method = isUpdate ? "PATCH" : "POST";
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("save-failed");

      const data = await response.json();

      // If this was created (not update) AND has sourceEmailId in details → link back to Pulse
      if (!isUpdate && payload.details?.sourceEmailId) {
        try {
          await fetch(`${API_URL}/pulse/link-back`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              emailId: payload.details.sourceEmailId,
              hubItemId: data.item?.id,
              section: payload.section,
              type: payload.type,
            }),
          });
        } catch (err) {
          console.warn("Link back to Pulse failed:", err);
        }
      }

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