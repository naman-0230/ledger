import type { HubItem } from "@/lib/types";

export default function GenericDetailBody({ item }: { item: HubItem }) {
  const details = item.details as Record<string, unknown>;
  const otherFields = Object.entries(details).filter(
    ([key, value]) =>
      value !== undefined &&
      value !== null &&
      value !== "" &&
      !["link", "tripId", "isTripExpense"].includes(key),
  );

  return (
    <div className="generic-detail">
      {item.note && (
        <section className="detail-block">
          <h3>Note</h3>
          <p className="detail-prose">{item.note}</p>
        </section>
      )}

      {otherFields.length > 0 && (
        <section className="detail-block">
          <h3>Details</h3>
          <dl className="detail-dl">
            {otherFields.map(([key, value]) => (
              <div key={key} className="detail-dl-row">
                <dt>{key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}</dt>
                <dd>{formatValue(value)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}

function formatValue(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}