import { Star } from "lucide-react";

// Half-star rating input: 0.5, 1.0, 1.5, ..., 5.0
// Click left half = X.0, right half = X.5
export default function HalfStarRating({ value = 0, onChange, size = 22, readonly = false }) {
  function handleClick(starNum, isHalf) {
    if (readonly) return;
    const newVal = isHalf ? starNum - 0.5 : starNum;
    // Toggle off if clicking same value
    onChange(newVal === value ? 0 : newVal);
  }

  return (
    <div className={`half-star-rating ${readonly ? "is-readonly" : ""}`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = value >= n;
        const halfFilled = !filled && value >= n - 0.5;
        return (
          <span key={n} className="half-star-wrap">
            {/* Left half (half star) */}
            <span
              className="half-star-zone left"
              onClick={() => handleClick(n, true)}
            />
            {/* Right half (full star) */}
            <span
              className="half-star-zone right"
              onClick={() => handleClick(n, false)}
            />
            <Star
              size={size}
              className={`half-star-icon ${filled ? "filled" : halfFilled ? "half-filled" : "empty"}`}
              fill={filled ? "currentColor" : halfFilled ? "url(#halfGrad)" : "none"}
            />
          </span>
        );
      })}
      {value > 0 && (
        <span className="half-star-label">{value.toFixed(1)}</span>
      )}
      {/* SVG gradient for half-star */}
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <linearGradient id="halfGrad">
            <stop offset="50%" stopColor="currentColor" />
            <stop offset="50%" stopColor="transparent" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}