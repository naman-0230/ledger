import { AlertTriangle, ExternalLink, FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { dateDistance, displayDate } from "../../../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;

const DOC_TYPE_LABEL = {
  passport: "Passport",
  visa: "Visa",
  id: "National ID",
  insurance: "Insurance",
  ticket: "Ticket",
  "boarding-pass": "Boarding pass",
  "hotel-booking": "Hotel booking",
  reservation: "Reservation",
  vaccination: "Vaccination cert",
  other: "Other",
};

export default function DocumentDetailBody({ item }) {
  const d = item.details ?? {};
  const [trip, setTrip] = useState(null);

  useEffect(() => {
    if (!d.tripId) return;
    fetch(`${API_URL}/items/${d.tripId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setTrip(data.item))
      .catch(() => {});
  }, [d.tripId]);

  const expDays = d.expirationDate ? dateDistance(d.expirationDate) : null;
  const isExpired = expDays !== null && expDays < 0;
  const isNearExpiry = expDays !== null && expDays >= 0 && expDays <= 90;

  return (
    <div className="document-detail">
      <section className="detail-block">
        <div className="document-detail-head">
          <div className="document-detail-icon">
            <FileText size={20} />
          </div>
          <div>
            <b>{DOC_TYPE_LABEL[d.docType] ?? d.docType ?? "Document"}</b>
          </div>
        </div>
      </section>

      {d.expirationDate && (
        <section
          className={`detail-block ${isExpired ? "document-detail-expired" : isNearExpiry ? "document-detail-warn" : ""}`}
        >
          <h3>
            {(isExpired || isNearExpiry) && (
              <AlertTriangle size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
            )}
            Expiration
          </h3>
          <p>
            <b>{displayDate(d.expirationDate, { month: "long", day: "numeric", year: "numeric" })}</b>
            {expDays !== null && (
              <em style={{ marginLeft: 8, fontStyle: "normal" }}>
                {isExpired
                  ? `Expired ${Math.abs(expDays)} days ago`
                  : `In ${expDays} days`}
              </em>
            )}
          </p>
        </section>
      )}

      {d.refNumber && (
        <section className="detail-block">
          <h3>Reference / number</h3>
          <code className="document-detail-ref">{d.refNumber}</code>
        </section>
      )}

      {d.url && (
        <section className="detail-block">
          <h3>Link</h3>
          <a href={d.url} target="_blank" rel="noreferrer" className="detail-external">
            <ExternalLink size={12} /> Open
          </a>
        </section>
      )}

      {trip && (
        <section className="detail-block">
          <h3>For trip</h3>
          <Link to={`/item/${trip.id}`} className="detail-external">
            🧳 {trip.title}
          </Link>
        </section>
      )}

      {item.note && (
        <section className="detail-block">
          <h3>Notes</h3>
          <p className="detail-prose">{item.note}</p>
        </section>
      )}
    </div>
  );
}