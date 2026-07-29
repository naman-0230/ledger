"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Notification as HubNotification } from "@/lib/types";
import { lsGet, lsSet } from "@/lib/utils";

type Props = {
  notifications: HubNotification[];
  onNavigate: (kind: HubNotification["kind"], itemId?: number) => void;
};

const SHOWN_KEY = "daybook-notif-shown-today";
const PERM_ASKED_KEY = "daybook-notif-perm-asked";
const CHECK_INTERVAL_MS = 60_000;

export default function PushNotifier({ notifications, onNavigate }: Props) {
  const shownRef = useRef<Set<string>>(new Set());
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [showPermPrompt, setShowPermPrompt] = useState(false);

  // Load "already shown today" from localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    const today = new Date().toISOString().slice(0, 10);
    const saved = lsGet(SHOWN_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as { date: string; ids: string[] };
        if (parsed.date === today) {
          shownRef.current = new Set(parsed.ids);
        }
      } catch {}
    }
  }, []);

  // Detect current permission
  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    setPermission(Notification.permission);

    // Show the permission prompt card if:
    //   - Permission is "default" (never asked)
    //   - We haven't shown the prompt in the last 7 days
    //   - There ARE notifications to show (no point asking if inbox is empty)
    if (Notification.permission === "default" && notifications.length > 0) {
      const lastAsked = lsGet(PERM_ASKED_KEY);
      if (!lastAsked) {
        setShowPermPrompt(true);
      } else {
        const daysSince = (Date.now() - new Date(lastAsked).valueOf()) / 86_400_000;
        if (daysSince > 7) setShowPermPrompt(true);
      }
    }
  }, [notifications.length]);

  // Persist shown IDs per day
  const persistShown = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    lsSet(
      SHOWN_KEY,
      JSON.stringify({ date: today, ids: Array.from(shownRef.current) }),
    );
  }, []);

  // Fire a browser notification for a HubNotification
  const fireNotification = useCallback(
    (n: HubNotification) => {
      if (permission !== "granted") return;
      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (shownRef.current.has(n.id)) return;

      try {
        const notif = new window.Notification(n.title, {
          body: n.subtitle,
          icon: "/icons/icon-192.png",
          badge: "/icons/icon-192.png",
          tag: n.id, // replaces any previous notification with the same id
          requireInteraction: n.urgency === "urgent",
          silent: n.urgency === "info",
        });

        notif.onclick = () => {
          window.focus();
          onNavigate(n.kind, n.itemId);
          notif.close();
        };

        shownRef.current.add(n.id);
        persistShown();
      } catch {
        // Some browsers throw on constructor — silent fail
      }
    },
    [permission, onNavigate, persistShown],
  );

  // Check for new notifications on interval + when list changes
  useEffect(() => {
    if (permission !== "granted") return;

    // Immediately check for anything urgent
    for (const n of notifications) {
      if (n.urgency === "urgent" || n.urgency === "soon") {
        fireNotification(n);
      }
    }

    // Then set up periodic re-check
    const interval = window.setInterval(() => {
      for (const n of notifications) {
        if (n.urgency === "urgent" || n.urgency === "soon") {
          fireNotification(n);
        }
      }
    }, CHECK_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [notifications, permission, fireNotification]);

  // Request permission handler
  async function requestPermission() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    lsSet(PERM_ASKED_KEY, new Date().toISOString());
    setShowPermPrompt(false);

    if (result === "granted") {
      // Show a welcome notification to confirm it works
      try {
        new window.Notification("Daybook notifications on 🌱", {
          body: "You'll get pinged about subscriptions, birthdays, and overdue items.",
          icon: "/icons/icon-192.png",
        });
      } catch {}
    }
  }

  function dismissPrompt() {
    lsSet(PERM_ASKED_KEY, new Date().toISOString());
    setShowPermPrompt(false);
  }

  if (!showPermPrompt) return null;

  return (
    <div className="notif-perm-prompt">
      <div className="notif-perm-icon">🔔</div>
      <div className="notif-perm-body">
        <strong>Get notified about things due soon</strong>
        <small>
          Get browser notifications when subscriptions are about to renew, birthdays are close,
          or tasks are overdue. Works while Daybook is open in any tab.
        </small>
      </div>
      <div className="notif-perm-actions">
        <button className="notif-perm-primary" onClick={() => void requestPermission()}>
          Turn on
        </button>
        <button className="notif-perm-dismiss" onClick={dismissPrompt}>
          Not now
        </button>
      </div>
    </div>
  );
}