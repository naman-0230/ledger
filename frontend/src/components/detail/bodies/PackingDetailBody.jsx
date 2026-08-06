import { Check, Luggage } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL;

const CATEGORY_LABEL = {
  clothing: "Clothing",
  tech: "Tech / electronics",
  docs: "Documents",
  toiletries: "Toiletries",
  medical: "Medical / meds",
  gear: "Gear / equipment",
  other: "Other",
};

const IMPORTANCE_LABEL = {
  must: "Must — can't leave without",
  important: "Important",
  nice: "Nice to have",
};

export default function PackingDetailBody({ item }) {
  const d = item.details ?? {};
  const packed = Boolean(d.packed);
  const [trip, setTrip] = useState(null);

  useEffect(() => {
    if (!d.tripId) return;
    fetch(`${API_URL}/items/${d.tripId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setTrip(data.item))
      .catch(() => {});
  }, [d.tripId]);

  return (
    <div className="packing-detail">
      <section className="detail-block">
        <div className="packing-detail-head">
          <div className={`packing-detail-check ${packed ? "is-packed" : ""}`}>
            {packed ? <Check size={20} /> : <Luggage size={20} />}
          </div>
          <div>
            <b className="packing-detail-status">
              {packed ? "✓ Packed" : "Not packed yet"}
            </b>
          </div>
        </div>
      </section>

      <section className="detail-block">
        <h3>Details</h3>
        <div className="packing-detail-grid">
          <div>
            <span className="detail-label">Category</span>
            <b>{CATEGORY_LABEL[d.category] ?? d.category}</b>
          </div>
          <div>
            <span className="detail-label">Importance</span>
            <b>{IMPORTANCE_LABEL[d.importance] ?? d.importance}</b>
          </div>
          {d.quantity > 1 && (
            <div>
              <span className="detail-label">Quantity</span>
              <b>×{d.quantity}</b>
            </div>
          )}
        </div>
      </section>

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