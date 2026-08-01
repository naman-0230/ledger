import { ChevronRight, Clock, Pencil, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { dateDistance, displayDate, formatMoney, todayISO } from "../../lib/utils";
import AddButton from "../shared/AddButton";
import Dropdown from "../shared/Dropdown";
import EmptyState from "../shared/EmptyState";
import ProgressBar from "../shared/ProgressBar";

const STATUS_FILTER = [
  { value: "active", label: "Active IOUs" },
  { value: "settled", label: "Settled" },
  { value: "all", label: "All" },
];

export default function OwedView({ items, onAdd, onPatch }) {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState("active");

  const ious = items.filter((i) => i.type === "iou" && !i.isArchived);

  const filtered = useMemo(() => {
    if (statusFilter === "all") return ious;
    if (statusFilter === "settled")
      return ious.filter((i) => i.status === "settled");
    return ious.filter((i) => i.status !== "settled");
  }, [ious, statusFilter]);

  // ─── Aggregate by person ──────────────────────────

  const byPerson = useMemo(() => {
    const map = new Map();

    for (const iou of filtered) {
      const key = iou.title.toLowerCase().trim();
      if (!map.has(key)) {
        map.set(key, {
          name: iou.title,
          linkedPersonId: iou.details?.linkedPersonId ?? null,
          items: [],
          totalOwedToYou: 0,
          totalYouOwe: 0,
        });
      }

      const entry = map.get(key);
      entry.items.push(iou);

      const amt = Number(iou.amount ?? 0);
      const paid = Number(iou.details?.paidSoFar ?? 0);
      const remaining = Math.max(0, amt - paid);

      if (iou.status === "settled") {
        // Don't add to totals
      } else if ((iou.details?.direction ?? "they-owe") === "they-owe") {
        entry.totalOwedToYou += remaining;
      } else {
        entry.totalYouOwe += remaining;
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      // Active first (those with non-zero totals)
      const totalA = a.totalOwedToYou + a.totalYouOwe;
      const totalB = b.totalOwedToYou + b.totalYouOwe;
      return totalB - totalA;
    });
  }, [filtered]);

  // ─── Summary totals ──────────────────────────

  const totalOwedToYou = byPerson.reduce((s, p) => s + p.totalOwedToYou, 0);
  const totalYouOwe = byPerson.reduce((s, p) => s + p.totalYouOwe, 0);
  const net = totalOwedToYou - totalYouOwe;

  return (
    <div className="owed-view">
      {/* Summary */}
      <div className="owed-summary">
        <div className="owed-summary-item">
          <span>Owed to you</span>
          <b className="positive">{formatMoney(totalOwedToYou.toFixed(2))}</b>
        </div>
        <div className="owed-summary-item">
          <span>You owe</span>
          <b className="negative">{formatMoney(totalYouOwe.toFixed(2))}</b>
        </div>
        <div className="owed-summary-item">
          <span>Net</span>
          <b className={net >= 0 ? "positive" : "negative"}>
            {formatMoney(Math.abs(net).toFixed(2))}
            <small>{net >= 0 ? " in your favor" : " you owe more"}</small>
          </b>
        </div>
        <div className="owed-summary-item">
          <span>Active</span>
          <b>{ious.filter((i) => i.status !== "settled").length}</b>
        </div>
      </div>

      {/* Toolbar */}
      <div className="owed-toolbar">
        <div style={{ minWidth: 180 }}>
          <Dropdown
            options={STATUS_FILTER}
            value={statusFilter}
            onChange={setStatusFilter}
            fullWidth
          />
        </div>
        <AddButton
          section="finance"
          onClick={() => onAdd("iou")}
          label="Add IOU"
          size="sm"
        />
      </div>

      {/* List — grouped by person */}
      {byPerson.length === 0 ? (
        <EmptyState
          title={
            statusFilter === "settled"
              ? "No settled IOUs."
              : "All square."
          }
          copy="Track shared meals, loans, and pending repayments."
          section="finance"
          onAdd={() => onAdd("iou")}
        />
      ) : (
        <div className="owed-person-list">
          {byPerson.map((personGroup) => (
            <PersonIOUGroup
              key={personGroup.name}
              group={personGroup}
              onPatch={onPatch}
              navigate={navigate}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Per-person expandable group ──────────────────────────

function PersonIOUGroup({ group, onPatch, navigate }) {
  const [expanded, setExpanded] = useState(group.items.length <= 2);

  const netAmount = group.totalOwedToYou - group.totalYouOwe;
  const hasMultiple = group.items.length > 1;

  return (
    <div className="owed-person-card">
      {/* Person header */}
      <div className="owed-person-header" onClick={() => setExpanded(!expanded)}>
        <span className="owed-person-avatar">
          {group.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="owed-person-info">
          <strong>{group.name}</strong>
          <small>
            {group.items.length} IOU{group.items.length > 1 ? "s" : ""}
            {group.linkedPersonId && " · linked to People"}
          </small>
        </div>

        {netAmount !== 0 && (
          <div className={`owed-person-net ${netAmount > 0 ? "positive" : "negative"}`}>
            <b>{formatMoney(Math.abs(netAmount).toFixed(2))}</b>
            <small>{netAmount > 0 ? "owed to you" : "you owe"}</small>
          </div>
        )}
        {netAmount === 0 && group.items.every((i) => i.status === "settled") && (
          <span className="owed-settled-all">✓ All settled</span>
        )}

        {hasMultiple && (
          <ChevronRight
            size={14}
            style={{
              transform: expanded ? "rotate(90deg)" : "none",
              transition: "transform .15s",
              color: "var(--muted)",
            }}
          />
        )}
      </div>

      {/* Individual IOUs */}
      {expanded && (
        <div className="owed-iou-list">
          {group.items.map((iou) => {
            const direction = iou.details?.direction ?? "they-owe";
            const isTheyOwe = direction === "they-owe";
            const totalAmt = Number(iou.amount ?? 0);
            const paid = Number(iou.details?.paidSoFar ?? 0);
            const remaining = Math.max(0, totalAmt - paid);
            const isSettled = iou.status === "settled";
            const createdDaysAgo = dateDistance(
              iou.createdAt.slice(0, 10),
            );
            const ageDays =
              createdDaysAgo !== null ? Math.abs(createdDaysAgo) : 0;
            const isOld = ageDays > 14 && !isSettled;
            const hasPaidPartial = paid > 0 && !isSettled;
            const paymentMethod = iou.details?.paymentMethod;

            return (
              <div
                key={iou.id}
                className={`owed-iou-row ${isSettled ? "is-settled" : ""} ${isOld ? "is-old" : ""}`}
                onClick={() => navigate(`/item/${iou.id}`)}
              >
                <div className="owed-iou-body">
                  <div className="owed-iou-title-row">
                    <span className={`owed-direction ${isTheyOwe ? "they" : "you"}`}>
                      {isTheyOwe ? "They owe you" : "You owe them"}
                    </span>
                    {isOld && (
                      <span className="owed-badge old">
                        <Clock size={9} /> {ageDays}d old
                      </span>
                    )}
                    {paymentMethod && (
                      <span className="owed-badge method">{paymentMethod}</span>
                    )}
                  </div>

                  {iou.note && (
                    <p className="owed-iou-note">{iou.note}</p>
                  )}

                  {/* Partial settlement progress */}
                  {hasPaidPartial && (
                    <div className="owed-partial">
                      <ProgressBar
                        value={(paid / totalAmt) * 100}
                        tone="acid"
                        size="thin"
                      />
                      <small>
                        {formatMoney(paid.toFixed(2))} of{" "}
                        {formatMoney(totalAmt.toFixed(2))} paid
                      </small>
                    </div>
                  )}

                  {iou.dueDate && (
                    <small className="owed-iou-due">
                      {dateDistance(iou.dueDate) === 0
                        ? "Settle today"
                        : dateDistance(iou.dueDate) > 0
                          ? `Due ${displayDate(iou.dueDate)}`
                          : `${Math.abs(dateDistance(iou.dueDate))}d overdue`}
                    </small>
                  )}
                </div>

                <div className="owed-iou-amount">
                  <b className={isTheyOwe ? "positive" : "negative"}>
                    {formatMoney(
                      (isSettled ? totalAmt : remaining).toFixed(2),
                      iou.currency,
                    )}
                  </b>
                  {isSettled && <small>settled</small>}
                </div>

                <div className="owed-iou-actions">
                  {!isSettled && (
                    <button
                      className="owed-settle-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPatch(iou.id, { status: "settled" });
                      }}
                      title="Mark as settled"
                    >
                      Settle
                    </button>
                  )}
                  {isSettled && (
                    <button
                      className="owed-reopen-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPatch(iou.id, { status: "active" });
                      }}
                      title="Reopen"
                    >
                      Reopen
                    </button>
                  )}
                  <button
                    className="tx-action-btn"
                    title="Edit"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/?edit=${iou.id}`);
                    }}
                  >
                    <Pencil size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}