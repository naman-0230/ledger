import { Calendar, Check, Clock, MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { displayDate, formatMoney } from "../../../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;

const CATEGORY_LABEL = {
  attraction: "Attraction / sightseeing",
  food: "Food / restaurant",
  activity: "Activity / experience",
  transport: "Transport / transfer",
  accommodation: "Accommodation",
  meeting: "Meeting / person",
  rest: "Rest / free time",
  other: "Other",
};

export default function ItineraryDetailBody({ item }) {
  const d = item.details ?? {};
  const [trip, setTrip] = useState(null);

  useEffect(() => {
    if (!d.tripId) return;
    fetch(`${API_URL}/items/${d.tripId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setTrip(data.item))
      .catch(() => {});
  }, [d.tripId]);

  return (
    <div className="itinerary-detail">
      <section className="detail-block">
        <div className="itinerary-detail-head">
          <div className="itinerary-detail-icon">
            <MapPin size={20} />
          </div>
          <div>
            {d.category && <b>{CATEGORY_LABEL[d.category] ?? d.category}</b>}
            {d.confirmed && (
              <em className="itinerary-detail-confirmed">
                <Check size={11} /> Confirmed
              </em>
            )}
          </div>
        </div>
      </section>

      <section className="detail-block">
        <h3>When</h3>
        <div className="itinerary-detail-grid">
          {d.daySequence && (
            <div>
              <span className="detail-label">Day</span>
              <b>Day {d.daySequence}</b>
            </div>
          )}
          {d.date && (
            <div>
              <span className="detail-label">Date</span>
              <b>
                <Calendar size={11} />{" "}
                {displayDate(d.date, { weekday: "short", month: "short", day: "numeric" })}
              </b>
            </div>
          )}
          {d.time && (
            <div>
              <span className="detail-label">Time</span>
              <b>
                <Clock size={11} /> {d.time}
              </b>
            </div>
          )}
        </div>
      </section>

      {d.location && (
        <section className="detail-block">
          <h3>Location</h3>
          <p className="detail-prose">{d.location}</p>
        </section>
      )}

      {d.cost > 0 && (
        <section className="detail-block">
          <h3>Estimated cost</h3>
          <b>{formatMoney(d.cost, d.costCurrency ?? "INR")}</b>
        </section>
      )}

      {d.bookingRef && (
        <section className="detail-block">
          <h3>Booking reference</h3>
          <code className="itinerary-detail-ref">{d.bookingRef}</code>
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