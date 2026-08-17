import {
  AlertTriangle,
  Calendar,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Shield,
  Users,
} from "lucide-react";
import { useState } from "react";
import LinkedItemsList from "../../shared/LinkedItemsList";
import { dateDistance, displayDate, formatMoney } from "../../../lib/utils";

const POLICY_TYPE_LABEL = {
  health: "Health insurance",
  life: "Life / term insurance",
  auto: "Auto / motor insurance",
  home: "Home / renters insurance",
  travel: "Travel insurance",
  disability: "Disability insurance",
  "critical-illness": "Critical illness insurance",
  pet: "Pet insurance",
  gadget: "Gadget / device insurance",
  other: "Other insurance",
};

const PRIORITY_LABEL = {
  critical: "🔴 Critical",
  important: "🟡 Important",
  archival: "📦 Archival",
};

const CLAIM_STATUS_META = {
  filed: { label: "Filed", color: "neutral" },
  processing: { label: "Processing", color: "warm" },
  approved: { label: "Approved", color: "success" },
  rejected: { label: "Rejected", color: "danger" },
  paid: { label: "Paid", color: "success" },
};

export default function InsuranceDetailBody({ item }) {
  const d = item.details ?? {};
  const [copyToast, setCopyToast] = useState(null);

  const renewalDate = d.renewalDate;
  const daysUntilRenewal = renewalDate ? dateDistance(renewalDate) : null;
  const isExpired = daysUntilRenewal !== null && daysUntilRenewal < 0;
  const isExpiring =
    daysUntilRenewal !== null && daysUntilRenewal >= 0 && daysUntilRenewal <= 60;

  async function copyToClipboard(value, label) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyToast(`Copied ${label}`);
      setTimeout(() => setCopyToast(null), 2000);
    } catch {}
  }

  const agent = d.agent ?? {};

  return (
    <div className="vault-detail">
      {/* ─── Header ─── */}
      <section className="detail-block vault-detail-hero">
        <div className="vault-detail-hero-icon">
          <Shield size={22} />
        </div>
        <div>
          {d.policyType && (
            <span className="detail-label">{POLICY_TYPE_LABEL[d.policyType]}</span>
          )}
          {d.priority && (
            <b className="vault-detail-priority">{PRIORITY_LABEL[d.priority]}</b>
          )}
        </div>
      </section>

      {/* ─── Renewal warning ─── */}
      {renewalDate && (isExpired || isExpiring) && (
        <section
          className={`detail-block vault-expiry-banner ${isExpired ? "is-expired" : "is-expiring"}`}
        >
          <AlertTriangle size={16} />
          <div>
            <b>
              {isExpired
                ? `Renewal was ${Math.abs(daysUntilRenewal)} days ago`
                : `Renews in ${daysUntilRenewal} days`}
            </b>
            <small>
              {displayDate(renewalDate, { month: "long", day: "numeric", year: "numeric" })}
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

      {/* ─── Policy details ─── */}
      <section className="detail-block">
        <h3>Policy details</h3>
        <div className="vault-details-grid">
          {d.insurer && (
            <div>
              <span className="detail-label">Insurer</span>
              <b>{d.insurer}</b>
            </div>
          )}
          {d.policyNumber && (
            <div>
              <span className="detail-label">Policy number</span>
              <b className="vault-detail-ref-with-copy">
                <code>{d.policyNumber}</code>
                <button
                  className="vault-copy-btn"
                  onClick={() => copyToClipboard(d.policyNumber, "policy number")}
                  title="Copy"
                >
                  <Copy size={11} />
                </button>
              </b>
            </div>
          )}
          {d.coverageAmount > 0 && (
            <div>
              <span className="detail-label">Coverage</span>
              <b className="vault-detail-coverage">
                {formatMoney(d.coverageAmount, item.currency)}
              </b>
            </div>
          )}
          {d.premium > 0 && (
            <div>
              <span className="detail-label">Premium</span>
              <b>
                {formatMoney(d.premium, item.currency)}
                <em style={{ fontStyle: "normal", fontWeight: 400, marginLeft: 4, fontSize: 11 }}>
                  / {d.premiumFrequency ?? "year"}
                </em>
              </b>
            </div>
          )}
          {d.deductible > 0 && (
            <div>
              <span className="detail-label">Deductible</span>
              <b>{formatMoney(d.deductible, item.currency)}</b>
            </div>
          )}
          {d.startDate && (
            <div>
              <span className="detail-label">Started</span>
              <b>
                <Calendar size={11} />{" "}
                {displayDate(d.startDate, { month: "short", day: "numeric", year: "numeric" })}
              </b>
            </div>
          )}
          {renewalDate && (
            <div>
              <span className="detail-label">Renews</span>
              <b>
                <Calendar size={11} />{" "}
                {displayDate(renewalDate, { month: "short", day: "numeric", year: "numeric" })}
              </b>
            </div>
          )}
          {d.renewalReminderDays && (
            <div>
              <span className="detail-label">Reminder</span>
              <b>{d.renewalReminderDays} days before</b>
            </div>
          )}
        </div>
      </section>

      {/* ─── Who's covered ─── */}
      {((d.coveredPersons && d.coveredPersons.length > 0) ||
        (d.beneficiaries && d.beneficiaries.length > 0)) && (
        <section className="detail-block">
          <h3>
            <Users size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Who's covered
          </h3>
          <div className="vault-covered-grid">
            {d.coveredPersons && d.coveredPersons.length > 0 && (
              <div>
                <span className="detail-label">Covered persons</span>
                <ul className="vault-covered-list">
                  {d.coveredPersons.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
            {d.beneficiaries && d.beneficiaries.length > 0 && (
              <div>
                <span className="detail-label">Beneficiaries</span>
                <ul className="vault-covered-list">
                  {d.beneficiaries.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ─── Agent / support ─── */}
      {(agent.name || agent.phone || agent.email || d.helpline) && (
        <section className="detail-block">
          <h3>Agent / support</h3>
          <div className="vault-contact-list">
            {agent.name && (
              <div className="vault-contact-row">
                <Users size={13} />
                <div>
                  <small>Agent</small>
                  <b>{agent.name}</b>
                </div>
              </div>
            )}
            {agent.phone && (
              <div className="vault-contact-row">
                <Phone size={13} />
                <div>
                  <small>Agent phone</small>
                  <a href={`tel:${agent.phone}`}>{agent.phone}</a>
                </div>
                <button
                  className="vault-copy-btn"
                  onClick={() => copyToClipboard(agent.phone, "phone")}
                  title="Copy"
                >
                  <Copy size={11} />
                </button>
              </div>
            )}
            {agent.email && (
              <div className="vault-contact-row">
                <Mail size={13} />
                <div>
                  <small>Agent email</small>
                  <a href={`mailto:${agent.email}`}>{agent.email}</a>
                </div>
                <button
                  className="vault-copy-btn"
                  onClick={() => copyToClipboard(agent.email, "email")}
                  title="Copy"
                >
                  <Copy size={11} />
                </button>
              </div>
            )}
            {d.helpline && (
              <div className="vault-contact-row vault-contact-highlight">
                <Phone size={13} />
                <div>
                  <small>24/7 helpline</small>
                  <a href={`tel:${d.helpline}`}>{d.helpline}</a>
                </div>
                <button
                  className="vault-copy-btn"
                  onClick={() => copyToClipboard(d.helpline, "helpline")}
                  title="Copy"
                >
                  <Copy size={11} />
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ─── Location ─── */}
      {(d.physicalLocation || d.policyUrl) && (
        <section className="detail-block">
          <h3>Where policy lives</h3>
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
            {d.policyUrl && (
              <a
                href={d.policyUrl}
                target="_blank"
                rel="noreferrer"
                className="vault-location-row vault-location-link"
              >
                <ExternalLink size={14} />
                <div>
                  <small>Policy document</small>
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
              .map((c, i) => {
                const meta = CLAIM_STATUS_META[c.status] ?? {
                  label: c.status,
                  color: "neutral",
                };
                return (
                  <div key={i} className="vault-claim-row">
                    <div className="vault-claim-date">{c.date}</div>
                    <div>
                      <div className="vault-claim-head">
                        {c.amount > 0 && (
                          <strong>{formatMoney(c.amount, item.currency)}</strong>
                        )}
                        <em className={`vault-claim-status tone-${meta.color}-soft`}>
                          {meta.label}
                        </em>
                      </div>
                      {c.note && <p>{c.note}</p>}
                    </div>
                  </div>
                );
              })}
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