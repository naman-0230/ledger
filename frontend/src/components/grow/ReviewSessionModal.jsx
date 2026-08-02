import ReviewSession from "./ReviewSession";

export default function ReviewSessionModal({ open, items, filter, onClose, onCardUpdated }) {
  if (!open) return null;

  return (
    <div
      className="review-modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="review-modal-shell">
        <ReviewSession
          items={items}
          filter={filter}
          onExit={onClose}
          onCardUpdated={onCardUpdated}
        />
      </div>
    </div>
  );
}