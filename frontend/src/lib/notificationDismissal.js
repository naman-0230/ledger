// Client-side per-year dismissal for recurring notifications (birthdays, anniversaries, etc.)
// Uses localStorage. Dismissing "Sam's birthday" this year won't affect next year.

const KEY = "daybook-dismissed-notifications";

function loadDismissed() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw));
  } catch {
    return new Set();
  }
}

function saveDismissed(set) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...set]));
  } catch {}
}

// Build a stable dismissal key from a notification
function keyFor(notification) {
  // If notification carries a year, use it (recurring items)
  if (notification.year) {
    return `${notification.id}-${notification.year}`;
  }
  return notification.id;
}

export function isDismissed(notification) {
  const dismissed = loadDismissed();
  return dismissed.has(keyFor(notification));
}

export function dismiss(notification) {
  const dismissed = loadDismissed();
  dismissed.add(keyFor(notification));
  saveDismissed(dismissed);
}

export function undismiss(notification) {
  const dismissed = loadDismissed();
  dismissed.delete(keyFor(notification));
  saveDismissed(dismissed);
}

// Cleanup old dismissals (older than 2 years) — call occasionally
export function pruneOldDismissals() {
  const dismissed = loadDismissed();
  const currentYear = new Date().getFullYear();
  const kept = new Set();
  for (const key of dismissed) {
    // Keys like "bday-42-2026" — extract year at end
    const match = /-(\d{4})$/.exec(key);
    if (match) {
      const y = Number(match[1]);
      if (currentYear - y <= 2) kept.add(key);
    } else {
      kept.add(key); // no year — keep
    }
  }
  saveDismissed(kept);
}

// Filter out dismissed notifications
export function filterActive(notifications) {
  const dismissed = loadDismissed();
  return notifications.filter((n) => !dismissed.has(keyFor(n)));
}