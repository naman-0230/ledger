"use client";

import { Compass, DollarSign, MapPin, Pin, Plus } from "lucide-react";
import Link from "next/link";
import type { HubItem } from "@/lib/types";
import { dateDistance, displayDate, formatMoney, tripSpent } from "@/lib/utils";
import AddButton from "../shared/AddButton";
import Button from "../shared/Button";
import EmptyState from "../shared/EmptyState";
import ProgressBar from "../shared/ProgressBar";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";
import TaskRow from "../shared/TaskRow";

type Props = {
  items: HubItem[];
  allItems: HubItem[]; // needed to compute trip expenses (finance section)
  onAdd: (type: string) => void;
  onAddTripExpense: (tripId: number) => void;
  onEdit: (item: HubItem) => void;
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
  onArchive: (id: number) => Promise<void>;
};

export default function TravelView({
  items,
  allItems,
  onAdd,
  onAddTripExpense,
  onEdit,
  onPatch,
  onArchive,
}: Props) {
  const trips = items.filter((i) => i.type === "trip");
  const packing = items.filter((i) => i.type === "packing");
  const documents = items.filter((i) => i.type === "document");
  const itinerary = items.filter((i) => i.type === "itinerary");

  return (
    <>
      <SectionIntro
        eyebrow="Somewhere else"
        title="Keep a window open to the world."
        section="travel"
        onAdd={() => onAdd("trip")}
        actionLabel="Plan a trip"
      />

      {trips.length ? (
        <div className="trip-grid">
          {trips.map((trip) => {
            const details = trip.details as { startDate?: string; endDate?: string; visa?: boolean };
            const startDate = details.startDate ?? trip.dueDate;
            const days = dateDistance(startDate);
            const budget = Number(trip.amount ?? 0);
            const spent = tripSpent(trip.id, allItems);
            const pct = budget > 0 ? (spent / budget) * 100 : 0;
            const overBudget = spent > budget && budget > 0;

            return (
              <Link className="trip-card" key={trip.id} href={`/item/${trip.id}`}>
                <div className="trip-map-lines" />

                <div className="trip-top">
                  <StatusPill tone="dark">{trip.status}</StatusPill>
                  <button
                    className={`row-icon trip-pin ${trip.isPinned ? "active" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      void onPatch(trip.id, { isPinned: !trip.isPinned });
                    }}
                    aria-label="Pin"
                  >
                    <Pin size={14} />
                  </button>
                </div>

                <div className="trip-info">
                  <span>DESTINATION</span>
                  <h3>{trip.title}</h3>
                  <p>{trip.note || "Add the parts of this place you don't want to forget."}</p>
                </div>

                {/* Budget tracking */}
                {budget > 0 && (
                  <div className="trip-budget-track">
                    <div className="trip-budget-head">
                      <span>
                        {formatMoney(spent.toFixed(2), trip.currency)} of{" "}
                        {formatMoney(trip.amount, trip.currency)}
                      </span>
                      <em className={overBudget ? "over" : ""}>{Math.round(pct)}%</em>
                    </div>
                    <ProgressBar
                      value={Math.min(100, pct)}
                      tone={overBudget ? "warm" : "acid"}
                      size="thin"
                    />
                  </div>
                )}

                <div className="trip-foot">
                  <div>
                    <b>
                      {days === null
                        ? "Someday"
                        : days === 0
                          ? "Today"
                          : days < 0
                            ? "Been there"
                            : `${days} days away`}
                    </b>
                    <small>
                      {startDate ? displayDate(startDate, { month: "long", day: "numeric", year: "numeric" }) : "Date not set"}
                    </small>
                  </div>
                  <button
                    className="trip-expense-cta"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddTripExpense(trip.id);
                    }}
                    title="Log a trip expense"
                  >
                    <DollarSign size={12} /> Add expense
                  </button>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="travel-empty">
          <div>
            <span>YOUR NEXT CHAPTER</span>
            <h2>Where to next?</h2>
            <p>Save a place, a date, and every useful detail when it starts becoming real.</p>
            <Button variant="primary" tone="sky" onClick={() => onAdd("trip")}>
              Start a trip <Compass size={15} />
            </Button>
          </div>
          <div className="globe-art">
            <i />
            <i />
            <i />
          </div>
        </div>
      )}

      <div className="section-grid travel-bottom">
        {/* Packing lists */}
        <section className="section-card">
          <div className="section-card-head">
            <div>
              <h3>Packing & documents</h3>
              <small>{packing.length + documents.length} items</small>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="mini-cta" onClick={() => onAdd("packing")}>
                <Plus size={12} /> Pack
              </button>
              <button className="mini-cta" onClick={() => onAdd("document")}>
                <Plus size={12} /> Doc
              </button>
            </div>
          </div>
          {packing.length + documents.length ? (
            <div className="task-list">
              {[...packing, ...documents].map((item) => (
                <TaskRow key={item.id} item={item} onPatch={onPatch} onArchive={onArchive} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="Pack with a clear head."
              copy="Keep lists and document reminders alongside your trips."
              section="travel"
              onAdd={() => onAdd("packing")}
            />
          )}
        </section>

        {/* Itinerary notes */}
        <section className="section-card">
          <div className="section-card-head">
            <h3>Itinerary notes</h3>
            <AddButton section="travel" onClick={() => onAdd("itinerary")} compact />
          </div>
          {itinerary.length ? (
            <div className="itinerary-list">
              {itinerary.map((item) => (
                <Link key={item.id} href={`/item/${item.id}`}>
                  <span>
                    <MapPin size={13} />
                  </span>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.note || "Add a little note."}</p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No pins on the map."
              copy="Save ideas, reservations, and moments to look forward to."
              section="travel"
              onAdd={() => onAdd("itinerary")}
            />
          )}
        </section>
      </div>
    </>
  );
}