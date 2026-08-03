import {
  AlertCircle,
  Cake,
  Clock3,
  DollarSign,
  ExternalLink,
  Repeat,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { dismiss as dismissNotification, isDismissed } from "../../lib/notificationDismissal";
const ICONS = {
  subscription: Repeat,
  birthday: Cake,
  overdue: Clock3,
  iou: DollarSign,
  reminder: AlertCircle,
};

export default function NotificationPanel({ notifications, onClose, onRefresh }) {
  const panelRef = useRef(null);
  const [localDismissed, setLocalDismissed] = useState(new Set());

  // Since LifeHub already filters via filterActive() at fetch time, most dismissed items
  // won't even reach this component. But localDismissed handles just-clicked-in-session
  // items for instant UX before onRefresh re-fetches.

  useEffect(() => {
    function onDoc(e) {
      if (!panelRef.current?.contains(e.target)) onClose();
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [onClose]);

  const visible = notifications.filter(
    (n) => !localDismissed.has(n.id) && !isDismissed(n),
  );

  // Handle click on notification body — navigate based on kind
  function handleNavigate(n) {
    if (n.kind === "subscription") {
      window.location.hash = "subscriptions";
    } else if (n.kind === "iou") {
      window.location.hash = "owed";
    }
    onClose();
  }

  return (
    <div ref={panelRef} className="notif-panel">
      <header className="notif-head">
        <div>
          <h3>Notifications</h3>
          <small>{visible.length} needing attention</small>
        </div>
        <button className="icon-button" onClick={onClose} aria-label="Close">
          <X size={15} />
        </button>
      </header>

      {visible.length === 0 ? (
        <div className="notif-empty">
          <p>All clear.</p>
          <span>Nothing pressing right now.</span>
        </div>
      ) : (
        <div className="notif-list">
          {visible.map((n) => {
            const Icon = ICONS[n.kind];
            const hasDetailPage = Boolean(n.itemId);

            return (
              <div key={n.id} className={`notif-row notif-${n.urgency}`}>
                <span className="notif-icon">
                  <Icon size={14} />
                </span>
                <div className="notif-body">
                  <strong>{n.title}</strong>
                  <small>{n.subtitle}</small>
                </div>

                {hasDetailPage ? (
                  <Link
                    to={`/item/${n.itemId}`}
                    className="notif-open"
                    onClick={() => handleNavigate(n)}
                    aria-label="Open"
                  >
                    <ExternalLink size={11} />
                  </Link>
                ) : (
                  <button
                    className="notif-open"
                    onClick={() => handleNavigate(n)}
                    aria-label="Go"
                  >
                    <ExternalLink size={11} />
                  </button>
                )}

                <button
                  className="notif-dismiss"
                  onClick={() => {
                    // Persist to localStorage (per-year for recurring items)
                    dismissNotification(n);
                    // Optimistic local hide for instant feedback
                    setLocalDismissed(new Set([...localDismissed, n.id]));
                    // Trigger re-fetch in LifeHub so panel stays in sync
                    onRefresh?.();
                  }}
                  aria-label="Dismiss"
                  title="Dismiss (won't reappear this year)"
                >
                  <X size={11} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <footer className="notif-foot">
        <button onClick={() => onRefresh()}>Refresh</button>
        <small>Auto-updates on app load</small>
      </footer>
    </div>
  );
}