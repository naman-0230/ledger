"use client";

import {
  AlertCircle,
  Cake,
  Clock3,
  DollarSign,
  ExternalLink,
  Repeat,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Notification } from "@/lib/types";

type Props = {
  notifications: Notification[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
};

const ICONS = {
  subscription: Repeat,
  birthday: Cake,
  overdue: Clock3,
  iou: DollarSign,
  reminder: AlertCircle,
};

export default function NotificationPanel({ notifications, onClose, onRefresh }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!panelRef.current?.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [onClose]);

  const visible = notifications.filter((n) => !dismissed.has(n.id));

  // Handle click on notification body — navigate based on kind
  function handleNavigate(n: Notification) {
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
                    href={`/item/${n.itemId}`}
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
                  onClick={() => setDismissed(new Set([...dismissed, n.id]))}
                  aria-label="Dismiss"
                >
                  <X size={11} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <footer className="notif-foot">
        <button onClick={() => void onRefresh()}>Refresh</button>
        <small>Auto-updates on app load</small>
      </footer>
    </div>
  );
}