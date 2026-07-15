"use client";

import type { SectionKey } from "@/lib/types";
import AddButton from "./AddButton";

type Props = {
  eyebrow: string;
  title: string;
  section?: SectionKey;
  onAdd?: () => void;
  actionLabel?: string;
  right?: React.ReactNode;
};

export default function SectionIntro({ eyebrow, title, section, onAdd, actionLabel, right }: Props) {
  return (
    <div className="section-intro">
      <div className="section-intro-text">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
      </div>
      <div className="section-intro-actions">
        {right}
        {section && onAdd && <AddButton section={section} onClick={onAdd} label={actionLabel} />}
      </div>
    </div>
  );
}