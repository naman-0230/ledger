"use client";

import type { ReactNode } from "react";
import type { SectionKey } from "@/lib/types";
import { personal } from "@/lib/personal";
import AddButton from "./AddButton";

type Props = {
  eyebrow: string;
  title: string;
  section?: SectionKey;
  onAdd?: () => void;
  actionLabel?: string;
  right?: ReactNode;
};

export default function SectionIntro({ eyebrow, title, section, onAdd, actionLabel, right }: Props) {
  const customSubtitle = section && personal.sectionSubtitles[section]?.trim();
  const finalTitle = customSubtitle || title;

  // If section has a custom label, override the eyebrow too
  const customLabel = section && personal.sectionLabels[section]?.trim();
  const finalEyebrow = customLabel ? customLabel.toUpperCase() : eyebrow;

  return (
    <div className="section-intro">
      <div className="section-intro-text">
        <span className="eyebrow">{finalEyebrow}</span>
        <h1>{finalTitle}</h1>
      </div>
      <div className="section-intro-actions">
        {right}
        {section && onAdd && <AddButton section={section} onClick={onAdd} label={actionLabel} />}
      </div>
    </div>
  );
}