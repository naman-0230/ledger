import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  Grid3X3,
  KeyRound,
  List,
  Lock,
  Loader2,
  MapPin,
  Package,
  Search,
  Shield,
  Star,
  X,
} from "lucide-react";
import { useMemo, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import AddMenuButton from "../shared/AddMenuButton";
import Dropdown from "../shared/Dropdown";
import EmptyState from "../shared/EmptyState";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";
import { dateDistance, displayDate, formatMoney } from "../../lib/utils";
import { clearVaultToken, getVaultToken, vaultStatus } from "../../lib/vaultLock";
import VaultPinModal from "../vault/VaultPinModal";

// ─── Config ─────────────────────────

const TYPE_TABS = [
  { key: "all", label: "All" },
  { key: "document", label: "Documents", icon: FileText },
  { key: "warranty", label: "Warranties", icon: Package },
  { key: "insurance", label: "Insurance", icon: Shield },
  { key: "external", label: "External", icon: ExternalLink },
];

const PRIORITY_META = {
  critical:  { label: "Critical",  order: 0, color: "danger",  emoji: "🔴" },
  important: { label: "Important", order: 1, color: "warm",    emoji: "🟡" },
  archival:  { label: "Archival",  order: 2, color: "neutral", emoji: "" },
};

const PRIORITY_FILTER_OPTIONS = [
  { value: "all", label: "All priorities" },
  { value: "critical", label: "Critical only" },
  { value: "important", label: "Important" },
  { value: "archival", label: "Archival" },
];

const EXPIRATION_FILTER_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "expiring", label: "Expiring ≤60 days" },
  { value: "expired", label: "Expired" },
  { value: "active", label: "Active (60+ days)" },
  { value: "no-expiry", label: "No expiration" },
];

const SORT_OPTIONS = [
  { value: "expiring", label: "Expiring soonest" },
  { value: "priority", label: "Priority (critical first)" },
  { value: "recent", label: "Recently updated" },
  { value: "name", label: "Name A → Z" },
  { value: "added", label: "Recently added" },
];

const ADD_OPTIONS = [
  { value: "document", label: "Document" },
  { value: "warranty", label: "Warranty" },
  { value: "insurance", label: "Insurance policy" },
  { value: "external", label: "External vault shortcut" },
];

const EXPIRING_THRESHOLD_DAYS = 60;

// ─── Helpers ─────────────────────────

function getExpirationDate(item) {
  const d = item.details ?? {};
  return (
    d.expirationDate ??
    d.warrantyEndDate ??
    d.renewalDate ??
    item.dueDate ??
    null
  );
}

function getExpirationStatus(item) {
  const expDate = getExpirationDate(item);
  if (!expDate) return { status: "no-expiry", days: null };
  const days = dateDistance(expDate);
  if (days === null) return { status: "no-expiry", days: null };
  if (days < 0) return { status: "expired", days };
  if (days <= EXPIRING_THRESHOLD_DAYS) return { status: "expiring", days };
  return { status: "active", days };
}

function getPriority(item) {
  const p = item.details?.priority;
  return PRIORITY_META[p] ? p : "important";
}

const EXTERNAL_TYPE_EMOJI = {
  "password-manager": "🔑",
  "cloud-storage": "☁️",
  "bank-portal": "🏦",
  "government-portal": "🏛️",
  "photo-storage": "📸",
  email: "📧",
  other: "🔗",
};

// ─── Component ─────────────────────────

export default function VaultView({ items = [], onAdd, onEdit, onPatch, onArchive, onBack, }) {
  const navigate = useNavigate();

  // 1. ALL STATES
  const [typeFilter, setTypeFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [expirationFilter, setExpirationFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("expiring");
  const [viewMode, setViewMode] = useState("grid");

  // Vault PIN & Loading States
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [locked, setLocked] = useState(() => !getVaultToken());
  const [needsSetup, setNeedsSetup] = useState(false);

  // 2. EFFECTS
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const s = await vaultStatus();
        if (!isMounted) return;

        if (!s.hasPin) {
          setNeedsSetup(true);
          setLocked(false);
        } else {
          // If a valid session token exists, stay unlocked; otherwise lock
          setLocked(!getVaultToken());
        }
      } catch (err) {
        console.error("Vault status check failed:", err);
      } finally {
        if (isMounted) setIsCheckingAuth(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  // 3. ALL USEMEMOS (Must run unconditionally before early returns)
  const activeItems = useMemo(
    () => (Array.isArray(items) ? items.filter((i) => !i.isArchived) : []),
    [items]
  );

  const externalVaults = useMemo(
    () => activeItems.filter((i) => i.type === "external"),
    [activeItems]
  );

  const mainItems = useMemo(
    () => activeItems.filter((i) => i.type !== "external"),
    [activeItems]
  );

  const typeFiltered = useMemo(() => {
    if (typeFilter === "all") return mainItems;
    if (typeFilter === "external") return externalVaults;
    return mainItems.filter((i) => i.type === typeFilter);
  }, [mainItems, externalVaults, typeFilter]);

  const priorityFiltered = useMemo(() => {
    if (priorityFilter === "all") return typeFiltered;
    return typeFiltered.filter((i) => getPriority(i) === priorityFilter);
  }, [typeFiltered, priorityFilter]);

  const expirationFiltered = useMemo(() => {
    if (expirationFilter === "all") return priorityFiltered;
    return priorityFiltered.filter(
      (i) => getExpirationStatus(i).status === expirationFilter
    );
  }, [priorityFiltered, expirationFilter]);

  const searched = useMemo(() => {
    if (!search.trim()) return expirationFiltered;
    const q = search.trim().toLowerCase();
    return expirationFiltered.filter((i) => {
      if (i.title?.toLowerCase().includes(q)) return true;
      if ((i.note ?? "").toLowerCase().includes(q)) return true;
      if ((i.tags ?? []).some((t) => t.toLowerCase().includes(q))) return true;
      const d = i.details ?? {};
      if ((d.docType ?? "").toLowerCase().includes(q)) return true;
      if ((d.refNumber ?? "").toLowerCase().includes(q)) return true;
      if ((d.policyNumber ?? "").toLowerCase().includes(q)) return true;
      if ((d.insurer ?? "").toLowerCase().includes(q)) return true;
      if ((d.brand ?? "").toLowerCase().includes(q)) return true;
      if ((d.model ?? "").toLowerCase().includes(q)) return true;
      if ((d.issuedBy ?? "").toLowerCase().includes(q)) return true;
      if ((d.physicalLocation ?? "").toLowerCase().includes(q)) return true;
      return false;
    });
  }, [expirationFiltered, search]);

  const sorted = useMemo(() => {
    const copy = [...searched];
    switch (sort) {
      case "expiring":
        copy.sort((a, b) => {
          const ad = getExpirationStatus(a).days;
          const bd = getExpirationStatus(b).days;
          if (ad === null && bd === null) return 0;
          if (ad === null) return 1;
          if (bd === null) return -1;
          return ad - bd;
        });
        break;
      case "priority":
        copy.sort(
          (a, b) =>
            PRIORITY_META[getPriority(a)].order -
            PRIORITY_META[getPriority(b)].order
        );
        break;
      case "recent":
        copy.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
        break;
      case "name":
        copy.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
        break;
      case "added":
        copy.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
        break;
    }
    return copy;
  }, [searched, sort]);

  const grouped = useMemo(() => {
    if (
      priorityFilter !== "all" ||
      expirationFilter !== "all" ||
      typeFilter !== "all"
    ) {
      return null;
    }

    const expiring = [];
    const expired = [];
    const active = [];
    const archival = [];

    for (const item of sorted) {
      const priority = getPriority(item);
      const { status } = getExpirationStatus(item);

      if (priority === "archival") {
        archival.push(item);
      } else if (status === "expired") {
        expired.push(item);
      } else if (status === "expiring") {
        expiring.push(item);
      } else {
        active.push(item);
      }
    }

    return { expiring, expired, active, archival };
  }, [sorted, priorityFilter, expirationFilter, typeFilter]);

  const stats = useMemo(() => {
    const typeCounts = new Map();
    let expiringSoon = 0;
    let expiredCount = 0;
    let criticalCount = 0;

    for (const item of activeItems) {
      typeCounts.set(item.type, (typeCounts.get(item.type) ?? 0) + 1);
      const { status } = getExpirationStatus(item);
      if (status === "expiring") expiringSoon++;
      if (status === "expired") expiredCount++;
      if (getPriority(item) === "critical") criticalCount++;
    }

    return {
      total: activeItems.length,
      typeCounts,
      expiringSoon,
      expiredCount,
      criticalCount,
      external: externalVaults.length,
    };
  }, [activeItems, externalVaults]);

  // Lock helper handler
  function handleManualLock() {
    clearVaultToken();
    setLocked(true);
  }

  // 4. EARLY RETURNS

  // A. Loading spinner during initial server check
  if (isCheckingAuth) {
    return (
      <div style={{ padding: "60px 20px", textAlign: "center", opacity: 0.7 }}>
        <Loader2 className="spin" size={24} style={{ marginBottom: 12 }} />
        <p>Checking vault security…</p>
      </div>
    );
  }

  // B. Needs Setup
  if (needsSetup) {
    return (
      <div style={{ padding: 40, textAlign: "center" }}>
        <h2>Set a Vault PIN first</h2>
        <p>Vault is protected by an extra 4–8 digit PIN. Set one in Settings → Security.</p>
        <button className="btn btn-primary" onClick={() => navigate("/settings#security")}>
          Go to Settings
        </button>
      </div>
    );
  }

  // C. Locked -> Show Pin Modal
  if (locked) {
    return (
      <VaultPinModal
        onUnlocked={() => setLocked(false)}
        onCancel={() => {
          // Prefer LifeHub home switch; fallback navigate
          if (typeof onBack === "function") onBack();
          else navigate("/", { replace: true });
        }}
      />
    );
  }

  // 5. MAIN JSX RETURN
  return (
    <>
      <SectionIntro
        eyebrow="Know what exists, where it lives"
        title="Your quiet reference vault."
        section="vault"
        right={
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <button
              className="btn btn-subtle btn-sm"
              onClick={handleManualLock}
              title="Lock Vault Now"
            >
              <Lock size={13} style={{ marginRight: 4 }} />
              Lock
            </button>
            <AddMenuButton
              section="vault"
              primary="document"
              options={ADD_OPTIONS}
              onSelect={(type) => onAdd(type)}
            />
          </div>
        }
      />

      {/* External vaults strip */}
      {externalVaults.length > 0 && (
        <ExternalVaultsStrip
          items={externalVaults}
          onEdit={onEdit}
          navigate={navigate}
        />
      )}

      {/* Stats bar */}
      <div className="vault-stats">
        <div className="vault-stat">
          <b>{stats.total}</b>
          <small>total items</small>
        </div>
        {stats.expiredCount > 0 && (
          <div className="vault-stat vault-stat-expired">
            <b>{stats.expiredCount}</b>
            <small>expired</small>
          </div>
        )}
        {stats.expiringSoon > 0 && (
          <div className="vault-stat vault-stat-expiring">
            <b>{stats.expiringSoon}</b>
            <small>expiring ≤60d</small>
          </div>
        )}
        {stats.criticalCount > 0 && (
          <div className="vault-stat vault-stat-critical">
            <b>{stats.criticalCount}</b>
            <small>critical</small>
          </div>
        )}
        {Array.from(stats.typeCounts.entries())
          .filter(([type]) => type !== "external")
          .map(([type, count]) => (
            <div key={type} className="vault-stat vault-stat-type">
              <b>{count}</b>
              <small>{type}s</small>
            </div>
          ))}
      </div>

      {/* Type tabs */}
      <div className="vault-type-tabs">
        {TYPE_TABS.map((tab) => {
          const count =
            tab.key === "all"
              ? mainItems.length
              : tab.key === "external"
                ? externalVaults.length
                : stats.typeCounts.get(tab.key) ?? 0;
          if (tab.key !== "all" && count === 0) return null;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              className={`vault-type-tab ${typeFilter === tab.key ? "is-active" : ""}`}
              onClick={() => setTypeFilter(tab.key)}
            >
              {Icon && <Icon size={12} />}
              {tab.label}
              {count > 0 && <em>{count}</em>}
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="vault-toolbar">
        <div className="vault-search-bar">
          <Search size={13} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search titles, brands, policy numbers, locations…"
          />
          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear">
              <X size={12} />
            </button>
          )}
        </div>

        <div className="vault-toolbar-controls">
          <div style={{ minWidth: 150 }}>
            <Dropdown
              options={PRIORITY_FILTER_OPTIONS}
              value={priorityFilter}
              onChange={setPriorityFilter}
              size="sm"
            />
          </div>
          <div style={{ minWidth: 170 }}>
            <Dropdown
              options={EXPIRATION_FILTER_OPTIONS}
              value={expirationFilter}
              onChange={setExpirationFilter}
              size="sm"
            />
          </div>
          <div style={{ minWidth: 170 }}>
            <Dropdown
              options={SORT_OPTIONS}
              value={sort}
              onChange={setSort}
              size="sm"
            />
          </div>
          <div className="vault-view-toggle">
            <button
              className={viewMode === "grid" ? "is-active" : ""}
              onClick={() => setViewMode("grid")}
              title="Grid view"
            >
              <Grid3X3 size={14} />
            </button>
            <button
              className={viewMode === "list" ? "is-active" : ""}
              onClick={() => setViewMode("list")}
              title="List view"
            >
              <List size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {sorted.length === 0 ? (
        <EmptyState
          title={search ? "No matches." : "Start your reference vault."}
          copy={
            search
              ? "Try different search terms."
              : "Track documents, warranties, insurance policies — know what exists and when it expires."
          }
          section="vault"
          onAdd={() => onAdd("document")}
        />
      ) : grouped ? (
        <div className="vault-sections">
          {grouped.expired.length > 0 && (
            <VaultSection
              label="🚨 Expired — needs action"
              count={grouped.expired.length}
              items={grouped.expired}
              viewMode={viewMode}
              onEdit={onEdit}
              navigate={navigate}
              tone="danger"
            />
          )}
          {grouped.expiring.length > 0 && (
            <VaultSection
              label="⚠️ Expiring soon (60 days)"
              count={grouped.expiring.length}
              items={grouped.expiring}
              viewMode={viewMode}
              onEdit={onEdit}
              navigate={navigate}
              tone="warn"
            />
          )}
          {grouped.active.length > 0 && (
            <VaultSection
              label="✅ Active"
              count={grouped.active.length}
              items={grouped.active}
              viewMode={viewMode}
              onEdit={onEdit}
              navigate={navigate}
            />
          )}
          {grouped.archival.length > 0 && (
            <VaultSection
              label="📦 Archival"
              count={grouped.archival.length}
              items={grouped.archival}
              viewMode={viewMode}
              onEdit={onEdit}
              navigate={navigate}
            />
          )}
        </div>
      ) : (
        <div className="vault-sections">
          <VaultSection
            label={`${sorted.length} results`}
            count={sorted.length}
            items={sorted}
            viewMode={viewMode}
            onEdit={onEdit}
            navigate={navigate}
          />
        </div>
      )}
    </>
  );
}

// ─── ExternalVaultsStrip ─────────────────────────

function ExternalVaultsStrip({ items, onEdit, navigate }) {
  return (
    <div className="external-vaults-strip">
      <div className="external-vaults-head">
        <span className="eyebrow">
          <KeyRound size={11} /> External vaults
        </span>
      </div>
      <div className="external-vaults-list">
        {items.map((item) => {
          const d = item.details ?? {};
          const icon = d.customIcon || EXTERNAL_TYPE_EMOJI[d.vaultType] || "🔗";
          return (
            <div key={item.id} className="external-vault-chip">
              <a
                href={d.url}
                target="_blank"
                rel="noreferrer"
                className="external-vault-chip-link"
              >
                <span className="external-vault-chip-icon">{icon}</span>
                <span>
                  <strong>{item.title}</strong>
                  {d.vaultType && (
                    <small>{d.vaultType.replace(/-/g, " ")}</small>
                  )}
                </span>
                <ExternalLink size={11} />
              </a>
              <button
                className="external-vault-chip-edit"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(item);
                }}
                title="Edit"
              >
                <Edit3 size={11} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── VaultSection ─────────────────────────

function VaultSection({ label, count, items, viewMode, onEdit, navigate, tone }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={`vault-section ${tone ? `vault-section-${tone}` : ""}`}>
      <button
        className="vault-section-head"
        onClick={() => setCollapsed(!collapsed)}
      >
        {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
        <span>{label}</span>
        <em>{count}</em>
      </button>

      {!collapsed && (
        <div className={`vault-grid ${viewMode === "list" ? "vault-list-mode" : ""}`}>
          {items.map((item) => (
            <VaultCard
              key={item.id}
              item={item}
              viewMode={viewMode}
              onEdit={onEdit}
              navigate={navigate}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── VaultCard ─────────────────────────

function VaultCard({ item, viewMode, onEdit, navigate }) {
  const d = item.details ?? {};
  const priority = getPriority(item);
  const priorityMeta = PRIORITY_META[priority];
  const { status, days } = getExpirationStatus(item);
  const expDate = getExpirationDate(item);
  const type = item.type;

  const badges = [];
  if (type === "document" && d.docType) {
    badges.push({ label: d.docType.replace(/-/g, " "), key: "docType" });
  }
  if (type === "warranty" && d.brand) {
    badges.push({ label: d.brand, key: "brand" });
  }
  if (type === "insurance" && d.policyType) {
    badges.push({ label: d.policyType, key: "policyType" });
  }

  function handleEditClick(e) {
    e.stopPropagation();
    onEdit(item);
  }

  function handleCopyRef(e) {
    e.stopPropagation();
    e.preventDefault();
    const ref = d.refNumber ?? d.policyNumber ?? d.serialNumber;
    if (ref) navigator.clipboard?.writeText(ref);
  }

  const refToCopy = d.refNumber ?? d.policyNumber ?? d.serialNumber;

  if (viewMode === "list") {
    return (
      <div
        className={`vault-list-row vault-priority-${priority} ${status === "expired" ? "is-expired" : status === "expiring" ? "is-expiring" : ""}`}
        onClick={() => navigate(`/item/${item.id}`)}
      >
        <div className="vault-list-icon">
          {type === "document" && <FileText size={13} />}
          {type === "warranty" && <Package size={13} />}
          {type === "insurance" && <Shield size={13} />}
        </div>
        <div className="vault-list-body">
          <div className="vault-list-title-row">
            <strong>{item.title}</strong>
            {priorityMeta.emoji && (
              <em className="vault-priority-emoji">{priorityMeta.emoji}</em>
            )}
            {badges.map((b) => (
              <em key={b.key} className="vault-chip">
                {b.label}
              </em>
            ))}
          </div>
          <div className="vault-list-meta">
            {refToCopy && (
              <span className="vault-list-ref">
                <code>{refToCopy}</code>
                <button
                  className="vault-copy-btn-inline"
                  onClick={handleCopyRef}
                  title="Copy"
                >
                  <Copy size={9} />
                </button>
              </span>
            )}
            {d.physicalLocation && (
              <span>
                <MapPin size={10} /> {d.physicalLocation}
              </span>
            )}
            {expDate && (
              <span
                className={
                  status === "expired"
                    ? "vault-list-expired"
                    : status === "expiring"
                      ? "vault-list-expiring"
                      : ""
                }
              >
                {status === "expired"
                  ? `Expired ${Math.abs(days)}d ago`
                  : status === "expiring"
                    ? `In ${days}d`
                    : `Expires ${displayDate(expDate, { month: "short", day: "numeric", year: "numeric" })}`}
              </span>
            )}
          </div>
        </div>
        <button className="vault-card-edit" onClick={handleEditClick} title="Edit">
          <Edit3 size={12} />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`vault-card vault-priority-${priority} ${status === "expired" ? "is-expired" : status === "expiring" ? "is-expiring" : ""}`}
      onClick={() => navigate(`/item/${item.id}`)}
    >
      <div className="vault-card-top">
        <div className="vault-card-type-icon">
          {type === "document" && <FileText size={16} />}
          {type === "warranty" && <Package size={16} />}
          {type === "insurance" && <Shield size={16} />}
        </div>
        <div className="vault-card-top-actions">
          {priorityMeta.emoji && (
            <span
              className={`vault-card-priority-badge tone-${priorityMeta.color}-soft`}
              title={priorityMeta.label}
            >
              {priorityMeta.emoji}
            </span>
          )}
          <button className="vault-card-edit" onClick={handleEditClick} title="Edit">
            <Edit3 size={12} />
          </button>
        </div>
      </div>

      <h4>{item.title}</h4>

      <div className="vault-card-chips">
        {badges.map((b) => (
          <em key={b.key} className="vault-chip">
            {b.label}
          </em>
        ))}
        {d.appliesTo && (
          <em className="vault-chip vault-chip-applies">{d.appliesTo}</em>
        )}
      </div>

      {expDate && (
        <div
          className={`vault-card-expiry ${
            status === "expired"
              ? "is-expired"
              : status === "expiring"
                ? "is-expiring"
                : ""
          }`}
        >
          {status === "expired" && <AlertTriangle size={11} />}
          {status === "expiring" && <AlertTriangle size={11} />}
          <span>
            {status === "expired"
              ? `Expired ${Math.abs(days)} days ago`
              : status === "expiring"
                ? days === 0
                  ? "Expires today!"
                  : days === 1
                    ? "Expires tomorrow"
                    : `Expires in ${days} days`
                : `Expires ${displayDate(expDate, { month: "short", day: "numeric", year: "numeric" })}`}
          </span>
        </div>
      )}

      {refToCopy && (
        <div className="vault-card-ref">
          <code>{refToCopy}</code>
          <button
            className="vault-copy-btn"
            onClick={handleCopyRef}
            title="Copy"
          >
            <Copy size={10} />
          </button>
        </div>
      )}

      {d.physicalLocation && (
        <div className="vault-card-location">
          <MapPin size={10} /> {d.physicalLocation}
        </div>
      )}

      {(d.digitalLocationUrl || d.policyUrl) && (
        <a
          href={d.digitalLocationUrl ?? d.policyUrl}
          target="_blank"
          rel="noreferrer"
          className="vault-card-url"
          onClick={(e) => e.stopPropagation()}
        >
          <ExternalLink size={10} /> Open digital copy
        </a>
      )}

      {type === "insurance" && d.premium && (
        <div className="vault-card-premium">
          Premium: {formatMoney(d.premium, item.currency)} /{" "}
          {d.premiumFrequency ?? "year"}
        </div>
      )}
      {type === "warranty" && d.retailer && (
        <div className="vault-card-retailer">from {d.retailer}</div>
      )}
    </div>
  );
}