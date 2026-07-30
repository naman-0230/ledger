import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

// Compact SVG sparkline showing progress trajectory over time.
// - Small variant for goal cards (60x18)
// - Large variant for detail pages (280x60)
export default function ProgressSparkline({ goalId, variant = "small" }) {
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/items/progress-history/${goalId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setHistory(data.history ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [goalId]);

  if (loading || !history || history.length < 2) return null;

  const dims = variant === "large"
    ? { w: 280, h: 60, pad: 4, stroke: 2 }
    : { w: 60, h: 18, pad: 2, stroke: 1.5 };

  const { w, h, pad, stroke } = dims;
  const drawW = w - pad * 2;
  const drawH = h - pad * 2;

  // X: index across time. Y: 0-100 progress.
  const points = history.map((p, i) => {
    const x = pad + (i / (history.length - 1)) * drawW;
    const y = pad + (1 - p.value / 100) * drawH;
    return { x, y };
  });

  const pathD = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaD =
    `${pathD} L ${points[points.length - 1].x.toFixed(1)} ${h - pad} ` +
    `L ${points[0].x.toFixed(1)} ${h - pad} Z`;

  const first = history[0].value;
  const last = history[history.length - 1].value;
  const delta = last - first;
  const color = delta > 0 ? "var(--acid)" : delta < 0 ? "#b56972" : "var(--muted)";

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className={`progress-sparkline sparkline-${variant}`}
      aria-label={`Progress trend: ${first}% → ${last}%`}
    >
      {/* Fill area */}
      <path
        d={areaD}
        fill={color}
        opacity={variant === "large" ? 0.14 : 0.2}
      />
      {/* Line */}
      <path
        d={pathD}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Dots at each point (only large) */}
      {variant === "large" &&
        points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={2.5}
            fill="var(--paper)"
            stroke={color}
            strokeWidth={1.5}
          />
        ))}
    </svg>
  );
}