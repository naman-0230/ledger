"use client";

import type { SectionKey } from "@/lib/types";
import EmptyDoodle from "./EmptyDoodles";
import AddButton from "./AddButton";

type Props = {
  title: string;
  copy: string;
  section?: SectionKey;
  onAdd?: () => void;
  actionLabel?: string;
};

export default function EmptyState({ title, copy, section, onAdd, actionLabel }: Props) {
  return (
    <div className="empty-state">
      {section && <EmptyDoodle section={section} size={64} />}
      <p>{title}</p>
      <span>{copy}</span>
      {section && onAdd && <AddButton section={section} onClick={onAdd} label={actionLabel} size="sm" />}
    </div>
  );
}