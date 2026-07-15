type Props = {
  value: number; // 0–100
  showLabel?: boolean;
  tone?: "ink" | "success" | "warm" | "acid";
  size?: "thin" | "normal";
};

export default function ProgressBar({ value, showLabel, tone = "ink", size = "normal" }: Props) {
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div className={`progress ${size === "thin" ? "progress-thin" : ""}`}>
      <div className="progress-track">
        <div className={`progress-fill progress-${tone}`} style={{ width: `${clamped}%` }} />
      </div>
      {showLabel && <span className="progress-label">{Math.round(clamped)}%</span>}
    </div>
  );
}