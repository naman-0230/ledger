import {
  AlertTriangle,
  Calendar,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  Package,
  Phone,
  Store,
} from "lucide-react";
import { useState } from "react";
import LinkedItemsList from "../../shared/LinkedItemsList";
import { dateDistance, displayDate, formatMoney } from "../../../lib/utils";

const WARRANTY_TYPE_LABEL = {
  manufacturer: "Manufacturer warranty",
  extended: "Extended warranty",
  "service-contract": "Service contract / AMC",
  lifetime: "Lifetime warranty",
  "return-only": "Return-only guarantee",
  other: "Other",
};

const PRIORITY_LABEL = {
  critical: "🔴 Critical",
  important: "🟡 Important",
  archival: "📦 Archival",
};

export default function WarrantyDetailBody({ item }) {
  const d = item.details ?? {};
  const [copyToast, setCopyToast] = useState(null);

  const endDate = d.warrantyEndDate;
  const daysUntilEnd = endDate ? dateDistance(endDate) : null;
  const isExpired = daysUntilEnd !== null && daysUntilEnd < 0;
  const isExpiring = daysUntilEnd !== null && daysUntilEnd >= 0 && daysUntilEnd <= 90;

  async function copyToClipboard(value, label) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyToast(`Copied ${label}`);
      setTimeout(() => setCopyToast(null), 2000);
    } catch {}
  }

  const claim = d.claimContact ?? {};

  return (
    <div className="vault-detail">
      {/* ─── Header ─── */}
      <section className="detail-block vault-detail-hero">
        <div className="vault-detail-hero-icon">
          <Package size={22} />
        </div>
        <div>
          {d.warrantyType && (
            <span className="detail-label">{WARRANTY_TYPE_LABEL[d.warrantyType]}</span>
          )}
          {d.priority && (
            <b className="vault-detail-priority">{PRIORITY_LABEL[d.priority]}</b>
          )}
        </div>
      </section>

      {/* ─── Expiration warning ─── */}
      {endDate && (isExpired || isExpiring) && (
        <section
          className={`detail-block vault-expiry-banner ${isExpired ? "is-expired" : "is-expiring"}`}
        >
          <AlertTriangle size={16} />
          <div>
            <b>
              {isExpired
                ? `Warranty ended ${Math.abs(daysUntilEnd)} days ago`
                : `Warranty ends in ${daysUntilEnd} days`}
            </b>
            <small>
              {displayDate(endDate, { month: "long", day: "numeric", year: "numeric" })}
            </small>
          </div>
        </section>
      )}

      {/* ─── Next action ─── */}
      {d.nextAction && (
        <section className="detail-block vault-next-action">
          <h3>Next action</h3>
          <p>→ {d.nextAction}</p>
        </section>
      )}

      {/* ─── Product info ─── */}
      <section className="detail-block">
        <h3>Product info</h3>
        <div className="vault-details-grid">
          {d.brand && (
            <div>
              <span className="detail-label">Brand</span>
              <b>{d.brand}</b>
            </div>
          )}
          {d.model && (
            <div>
              <span className="detail-label">Model</span>
              <b>{d.model}</b>
            </div>
          )}
          {d.serialNumber && (
            <div>
              <span className="detail-label">Serial number</span>
              <b className="vault-detail-ref-with-copy">
                <code>{d.serialNumber}</code>
                <button
                  className="vault-copy-btn"
                  onClick={() => copyToClipboard(d.serialNumber, "serial number")}
                  title="Copy"
                >
                  <Copy size={11} />
                </button>
              </b>
            </div>
          )}
          {d.retailer && (
            <div>
              <span className="detail-label">Retailer</span>
              <b>
                <Store size={11} /> {d.retailer}
              </b>
            </div>
          )}
          {item.amount > 0 && (
            <div>
              <span className="detail-label">Purchase cost</span>
              <b>{formatMoney(item.amount, item.currency)}</b>
            </div>
          )}
          {d.purchaseDate && (
            <div>
              <span className="detail-label">Purchased</span>
              <b>
                <Calendar size={11} />{" "}
                {displayDate(d.purchaseDate, { month: "short", day: "numeric", year: "numeric" })}
              </b>
            </div>
          )}
          {d.warrantyDurationMonths && (
            <div>
              <span className="detail-label">Duration</span>
              <b>{d.warrantyDurationMonths} months</b>
            </div>
          )}
          {endDate && (
            <div>
              <span className="detail-label">Ends</span>
              <b>
                <Calendar size={11} />{" "}
                {displayDate(endDate, { month: "short", day: "numeric", year: "numeric" })}
              </b>
            </div>
          )}
        </div>
      </section>

      {/* ─── Claim contact ─── */}
      {(claim.phone || claim.email || claim.portal) && (
        <section className="detail-block">
          <h3>Claim contact</h3>
          <div className="vault-contact-list">
            {claim.phone && (
              <div className="vault-contact-row">
                <Phone size={13} />
                <div>
                  <small>Phone</small>
                  <a href={`tel:${claim.phone}`}>{claim.phone}</a>
                </div>
                <button
                  className="vault-copy-btn"
                  onClick={() => copyToClipboard(claim.phone, "phone")}
                  title="Copy"
                >
                  <Copy size={11} />
                </button>
              </div>
            )}
            {claim.email && (
              <div className="vault-contact-row">
                <Mail size={13} />
                <div>
                  <small>Email</small>
                  <a href={`mailto:${claim.email}`}>{claim.email}</a>
                </div>
                <button
                  className="vault-copy-btn"
                  onClick={() => copyToClipboard(claim.email, "email")}
                  title="Copy"
                >
                  <Copy size={11} />
                </button>
              </div>
            )}
            {claim.portal && (
              <a
                href={claim.portal}
                target="_blank"
                rel="noreferrer"
                className="vault-contact-row vault-location-link"
              >
                <ExternalLink size={13} />
                <div>
                  <small>Claim portal</small>
                  <b>Open →</b>
                </div>
              </a>
            )}
          </div>
        </section>
      )}

      {/* ─── Location ─── */}
      {(d.physicalLocation || d.digitalLocationUrl) && (
        <section className="detail-block">
          <h3>Where receipt/docs live</h3>
          <div className="vault-location-list">
            {d.physicalLocation && (
              <div className="vault-location-row">
                <MapPin size={14} />
                <div>
                  <small>Physical</small>
                  <b>{d.physicalLocation}</b>
                </div>
              </div>
            )}
            {d.digitalLocationUrl && (
              <a
                href={d.digitalLocationUrl}
                target="_blank"
                rel="noreferrer"
                className="vault-location-row vault-location-link"
              >
                <ExternalLink size={14} />
                <div>
                  <small>Digital</small>
                  <b>Open →</b>
                </div>
              </a>
            )}
          </div>
        </section>
      )}

      {/* ─── Claim history ─── */}
      {d.claimHistory && d.claimHistory.length > 0 && (
        <section className="detail-block">
          <h3>
            Claim history{" "}
            <em className="detail-count">{d.claimHistory.length}</em>
          </h3>
          <div className="vault-claim-list">
            {[...d.claimHistory]
              .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
              .map((c, i) => (
                <div key={i} className="vault-claim-row">
                  <div className="vault-claim-date">{c.date}</div>
                  <div>
                    <strong>{c.issue}</strong>
                    {c.resolution && <p>{c.resolution}</p>}
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* ─── Change log ─── */}
      {d.changeLog && d.changeLog.length > 0 && (
        <section className="detail-block">
          <h3>Change log</h3>
          <ul className="vault-changelog">
            {[...d.changeLog]
              .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
              .map((c, i) => (
                <li key={i}>
                  <span className="vault-changelog-date">{c.date}</span>
                  <span>{c.note}</span>
                </li>
              ))}
          </ul>
        </section>
      )}

      {/* ─── Notes ─── */}
      {item.note && (
        <section className="detail-block">
          <h3>Notes</h3>
          <p className="detail-prose">{item.note}</p>
        </section>
      )}

      {/* ─── Linked items ─── */}
      <LinkedItemsList itemId={item.id} title="Linked items" />

      {copyToast && <div className="vault-copy-toast">{copyToast}</div>}
    </div>
  );
}