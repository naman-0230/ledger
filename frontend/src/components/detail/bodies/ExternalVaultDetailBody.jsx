import { ExternalLink, KeyRound } from "lucide-react";
import LinkedItemsList from "../../shared/LinkedItemsList";

const TYPE_LABEL = {
  "password-manager": "Password manager",
  "cloud-storage": "Cloud storage",
  "bank-portal": "Bank portal",
  "government-portal": "Government portal",
  "photo-storage": "Photo storage",
  email: "Email vault",
  other: "Other",
};

const TYPE_EMOJI = {
  "password-manager": "🔑",
  "cloud-storage": "☁️",
  "bank-portal": "🏦",
  "government-portal": "🏛️",
  "photo-storage": "📸",
  email: "📧",
  other: "🔗",
};

export default function ExternalVaultDetailBody({ item }) {
  const d = item.details ?? {};
  const icon = d.customIcon || TYPE_EMOJI[d.vaultType] || "🔗";

  return (
    <div className="vault-detail">
      <section className="detail-block external-vault-hero">
        <div className="external-vault-hero-icon">{icon}</div>
        <div>
          <span className="detail-label">
            {TYPE_LABEL[d.vaultType] ?? "External vault"}
          </span>
        </div>
      </section>

      {d.url && (
        <section className="detail-block">
          <a
            href={d.url}
            target="_blank"
            rel="noreferrer"
            className="external-vault-open-btn"
          >
            <ExternalLink size={16} />
            Open {item.title}
          </a>
          <p className="external-vault-url-display">
            <code>{d.url}</code>
          </p>
        </section>
      )}

      {item.note && (
        <section className="detail-block">
          <h3>Notes</h3>
          <p className="detail-prose">{item.note}</p>
        </section>
      )}

      <LinkedItemsList itemId={item.id} title="Linked items" />
    </div>
  );
}