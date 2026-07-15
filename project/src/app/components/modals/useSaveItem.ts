"use client";

import { useState } from "react";
import type { HubItem } from "@/lib/types";

type Payload = Partial<Omit<HubItem, "id" | "createdAt" | "updatedAt">>;

export function useSaveItem(existing: HubItem | null, onSaved: () => Promise<void>) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(payload: Payload) {
    setSaving(true);
    setError("");
    try {
      const url = existing ? `/api/items/${existing.id}` : "/api/items";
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