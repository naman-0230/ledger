import {
  AlertTriangle,
  ChevronRight,
  FileText,
  KeyRound,
  Package,
  Shield,
  X,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { dateDistance, displayDate, lsGet, lsSet } from "../../lib/utils";

const DISMISS_KEY = "daybook-vault-tile-dismissed";

const TYPE_ICON = {
  document: FileText,
  warranty: Package,
  insurance: Shield,
};

function getExpirationDate(item) {
  const d = item.details ?? {};
  return d.expirationDate ?? d.warrantyEndDate ?? d.renewalDate ?? item.dueDate ?? null;
}

function loadDismissed() {
  try {
    const raw = lsGet(DISMISS_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function saveDismissed(set) {
  lsSet(DISMISS_KEY, JSON.stringify([...set]));
}

export default function VaultExpirationTile({ items, onView }) {
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(() => loadDismissed());

  const expiring = items
    .filter((i) => {
      if (i.section !== "vault" || i.isArchived || i.type === "external") return false;
      if (dismissed.has(String(i.id))) return false;
      const expDate = getExpirationDate(i);
      if (!expDate) return false;
      const days = dateDistance(expDate);
      return days !== null && days >= -30 && days <= 60; // include recently expired
    })
    .map((i) => {
      const expDate = getExpirationDate(i);
      const days = dateDistance(expDate);
      return { item: i, days, expDate, isExpired: days < 0 };
    })
    .sort((a, b) => a.days - b.days)
    .slice(0, 3);

  if (expiring.length === 0) return null;

  function dismissItem(itemId, e) {
    e.stopPropagation();
    e.preventDefault();
    const next = new Set(dismissed);
    next.add(String(itemId));
    setDismissed(next);
    saveDismissed(next);
  }

  return (
    <section className="vault-expiry-tile card-shell">
      <div className="panel-head compact">
        <div>
          <span className="eyebrow">Vault</span>
          <h2>
            <KeyRound size={15} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Expiring documents
          </h2>
        </div>
        {onView && (
          <button
            className="vault-expiry-see-all"
            onClick={() => onView("vault")}
            aria-label="Open Vault"
          >
            See all <ChevronRight size={13} />
          </button>
        )}
      </div>

      <div className="vault-expiry-list">
        {expiring.map(({ item, days, expDate, isExpired }) => {
          const d = item.details ?? {};
          const Icon = TYPE_ICON[item.type] ?? FileText;
          return (
            <div
              key={item.id}
              className={`vault-expiry-row ${isExpired ? "is-expired" : "is-expiring"}`}
            >
              <button
                className="vault-expiry-inner"
                onClick={() => navigate(`/item/${item.id}`)}
              >
                <div className={`vault-expiry-icon ${isExpired ? "icon-expired" : "icon-expiring"}`}>
                  {isExpired ? (
                    <AlertTriangle size={14} />
                  ) : (
                    <Icon size={14} />
                  )}
                </div>
                <div className="vault-expiry-body">
                  <strong>{item.title}</strong>
                  <div className="vault-expiry-meta">
                    <span className={isExpired ? "vault-expiry-danger" : "vault-expiry-warn"}>
                      {isExpired
                        ? `Expired ${Math.abs(days)}d ago`
                        : days === 0
                          ? "Expires today!"
                          : days === 1
                            ? "Expires tomorrow"
                            : `In ${days} days`}
                    </span>
                    <em>
                      {displayDate(expDate, { month: "short", day: "numeric" })}
                    </em>
                  </div>
                </div>
              </button>
              <button
                className="vault-expiry-dismiss"
                onClick={(e) => dismissItem(item.id, e)}
                title="Dismiss"
              >
                <X size={11} />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}