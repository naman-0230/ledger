"use client";

import { Plus } from "lucide-react";
import type { SectionKey } from "@/lib/types";
import { sectionConfigs } from "@/lib/sections";

type Props = {
  section: SectionKey;
  onClick: () => void;
  label?: string;
  size?: "sm" | "md" | "lg";
  compact?: boolean;
};

// Section-specific Add button — different color, shape hint, and label per section
export default function AddButton({ section, onClick, label, size = "md", compact }: Props) {
  const config = sectionConfigs[section];
  const finalLabel = label ?? config.addLabel;

  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`add-btn add-btn-compact add-btn-${config.tone}`}
        aria-label={finalLabel}
        title={finalLabel}
      >
        <Plus size={16} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={`add-btn add-btn-${size} add-btn-${config.tone}`}
    >
      <Plus size={size === "sm" ? 13 : 15} />
      <span>{finalLabel}</span>
    </button>
  );
}