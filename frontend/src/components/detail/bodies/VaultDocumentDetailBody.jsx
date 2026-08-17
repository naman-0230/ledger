import {
  AlertTriangle,
  Calendar,
  Copy,
  ExternalLink,
  FileText,
  MapPin,
  Users,
} from "lucide-react";
import { useState } from "react";
import LinkedItemsList from "../../shared/LinkedItemsList";
import { dateDistance, displayDate, formatMoney } from "../../../lib/utils";

const DOC_TYPE_LABEL = {
  passport: "Passport",
  aadhaar: "Aadhaar",
  pan: "PAN card",
  "voter-id": "Voter ID",
  "drivers-license": "Driver's license",
  "national-id": "National ID",
  ssn: "SSN / TIN",
  "birth-cert": "Birth certificate",
  "marriage-cert": "Marriage certificate",
  degree: "Degree / diploma",
  certification: "Professional certification",
  employment: "Employment / offer letter",
  rental: "Rental / lease agreement",
  property: "Property document",
  will: "Will / power of attorney",
  other: "Other",
};

const PRIORITY_LABEL = {
  critical: "🔴 Critical",
  important: "🟡 Important",
  archival: "📦 Archival",
};

export default function VaultDocumentDetailBody({ item }) {
  const d = item.details ?? {};
  const [copyToast, setCopyToast] = useState(null);

  const expDate = d.expirationDate;
  const daysUntilExp = expDate ? dateDistance(expDate) : null;
  const isExpired = daysUntilExp !== null && daysUntilExp < 0;
  const isExpiring =
    daysUntilExp !== null && daysUntilExp >= 0 && daysUntilExp <= 90;

  async function copyToClipboard(value, label) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyToast(`Copied ${label}`);
      setTimeout(() => setCopyToast(null), 2000);
    } catch {
      setCopyToast("Copy failed");
      setTimeout(() => setCopyToast(null), 2000);
    }
  }

  return (
    <div className="vault-detail">
      {/* ─── Header snapshot ─── */}
      <section className="detail-block vault-detail-hero">
        <div className="vault-detail-hero-icon">
          <FileText size={22} />
        </div>
        <div>
          {d.docType && (
            <span className="detail-label">{DOC_TYPE_LABEL[d.docType] ?? d.docType}</span>
          )}
          {d.priority && (
            <b className="vault-detail-priority">{PRIORITY_LABEL[d.priority]}</b>
          )}
        </div>
      </section>

      {/* ─── Expiration warning banner ─── */}
      {expDate && (isExpired || isExpiring) && (
        <section
          className={`detail-block vault-expiry-banner ${isExpired ? "is-expired" : "is-expiring"}`}
        >
          <AlertTriangle size={16} />
          <div>
            <b>
              {isExpired
                ? `Expired ${Math.abs(daysUntilExp)} days ago`
                : `Expires in ${daysUntilExp} days`}
            </b>
            <small>
              {displayDate(expDate, { month: "long", day: "numeric", year: "numeric" })}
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

      {/* ─── Details grid ─── */}
      <section className="detail-block">
        <h3>Details</h3>
        <div className="vault-details-grid">
          {d.refNumber && (
            <div>
              <span className="detail-label">Reference number</span>
              <b className="vault-detail-ref-with-copy">
                <code>{d.refNumber}</code>
                <button
                  className="vault-copy-btn"
                  onClick={() => copyToClipboard(d.refNumber, "reference")}
                  title="Copy"
                >
                  <Copy size={11} />
                </button>
              </b>
            </div>
          )}
          {d.issuedBy && (
            <div>
              <span className="detail-label">Issued by</span>
              <b>{d.issuedBy}</b>
            </div>
          )}
          {d.country && (
            <div>
              <span className="detail-label">Country</span>
              <b>{d.country}</b>
            </div>
          )}
          {d.issueDate && (
            <div>
              <span className="detail-label">Issue date</span>
              <b>
                <Calendar size={11} />{" "}
                {displayDate(d.issueDate, { month: "short", day: "numeric", year: "numeric" })}
              </b>
            </div>
          )}
          {d.expirationDate && (
            <div>
              <span className="detail-label">Expiration</span>
              <b>
                <Calendar size={11} />{" "}
                {displayDate(d.expirationDate, { month: "short", day: "numeric", year: "numeric" })}
              </b>
            </div>
          )}
          {d.renewalReminderDays && (
            <div>
              <span className="detail-label">Reminder</span>
              <b>{d.renewalReminderDays} days before</b>
            </div>
          )}
          {d.cost > 0 && (
            <div>
              <span className="detail-label">Cost / fee</span>
              <b>{formatMoney(d.cost, d.currency ?? "INR")}</b>
            </div>
          )}
          {d.appliesTo && (
            <div>
              <span className="detail-label">Applies to</span>
              <b>{d.appliesTo}</b>
            </div>
          )}
        </div>
      </section>

      {/* ─── Where it lives ─── */}
      {(d.physicalLocation || d.digitalLocationUrl) && (
        <section className="detail-block">
          <h3>Where it lives</h3>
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
                  <small>Digital copy</small>
                  <b>Open →</b>
                </div>
              </a>
            )}
          </div>
        </section>
      )}

      {/* ─── Shared with ─── */}
      {d.sharedWith && d.sharedWith.length > 0 && (
        <section className="detail-block">
          <h3>
            <Users size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Shared with
          </h3>
          <ul className="vault-shared-list">
            {d.sharedWith.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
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

      {/* ─── Copy toast ─── */}
      {copyToast && <div className="vault-copy-toast">{copyToast}</div>}
    </div>
  );
}