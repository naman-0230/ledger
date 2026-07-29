import EmptyDoodle from "./EmptyDoodles";
import AddButton from "./AddButton";

export default function EmptyState({ title, copy, section, onAdd, actionLabel }) {
  return (
    <div className="empty-state">
      {section && <EmptyDoodle section={section} size={64} />}
      <p>{title}</p>
      <span>{copy}</span>
      {section && onAdd && (
        <AddButton section={section} onClick={onAdd} label={actionLabel} size="sm" />
      )}
    </div>
  );
}