import { useState } from "react";
import { User } from "lucide-react";

/**
 * Person avatar with graceful fallback chain: photo → letter → SVG.
 *
 * Props:
 * - photo: URL string (optional)
 * - name: person's name (for letter derivation + alt text)
 * - size: pixel size (default 40)
 * - tone: color tint for fallback bg (default "pink")
 * - className: additional classes
 */
export default function PersonAvatar({
  photo,
  name = "",
  size = 40,
  tone = "pink",
  className = "",
}) {
  const [imgError, setImgError] = useState(false);
  const showImage = photo && !imgError;
  const letter = name.trim().slice(0, 1).toUpperCase() || null;

  const style = { width: size, height: size, fontSize: Math.floor(size * 0.4) };

  if (showImage) {
    return (
      <div
        className={`person-avatar person-avatar-photo ${className}`}
        style={style}
      >
        <img
          src={photo}
          alt={name}
          loading="lazy"
          onError={() => setImgError(true)}
        />
      </div>
    );
  }

  if (letter) {
    return (
      <div
        className={`person-avatar person-avatar-letter tone-${tone}-soft ${className}`}
        style={style}
        aria-label={name}
      >
        <span>{letter}</span>
      </div>
    );
  }

  // Final fallback — generic SVG
  return (
    <div
      className={`person-avatar person-avatar-svg tone-${tone}-soft ${className}`}
      style={style}
      aria-label="Person"
    >
      <User size={Math.floor(size * 0.55)} />
    </div>
  );
}