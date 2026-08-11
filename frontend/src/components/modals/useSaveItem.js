import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

export function useSaveItem(existing, onSaved) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isUpdate = Boolean(existing?.id);

  // Preserve prefill metadata that modals don't explicitly carry over
  const prefillSourceEmailId = existing?.details?.sourceEmailId;
  const prefillCreatedBy = existing?.details?.createdBy;

  async function save(payload) {
    setSaving(true);
    setError("");
    try {
      // Auto-merge prefill metadata into details (so modals don't have to)
      let finalPayload = payload;
      if (!isUpdate && (prefillSourceEmailId || prefillCreatedBy)) {
        finalPayload = {
          ...payload,
          details: {
            ...(payload.details || {}),
            ...(prefillSourceEmailId ? { sourceEmailId: prefillSourceEmailId } : {}),
            ...(prefillCreatedBy ? { createdBy: prefillCreatedBy } : {}),
          },
        };
      }

      const url = isUpdate ? `${API_URL}/items/${existing.id}` : `${API_URL}/items`;
      const method = isUpdate ? "PATCH" : "POST";
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(finalPayload),
      });
      if (!response.ok) throw new Error("save-failed");

      const data = await response.json();

      // If created + has sourceEmailId → link back to Pulse
      if (!isUpdate && prefillSourceEmailId && data.item?.id) {
        try {
          await fetch(`${API_URL}/pulse/link-back`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              emailId: prefillSourceEmailId,
              hubItemId: data.item.id,
              section: finalPayload.section,
              type: finalPayload.type,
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