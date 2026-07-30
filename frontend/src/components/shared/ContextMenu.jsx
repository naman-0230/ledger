import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// Positioned menu that appears at a specific (x, y). Auto-clamps to viewport.
// Auto-closes on outside click, Escape, or scroll.
export default function ContextMenu({ x, y, onClose, children }) {
  const menuRef = useRef(null);
  const [position, setPosition] = useState({ left: x, top: y });

  useEffect(() => {
    // After mount, measure and clamp to viewport
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = x;
    let top = y;
    if (left + rect.width + 8 > vw) left = vw - rect.width - 8;
    if (top + rect.height + 8 > vh) top = vh - rect.height - 8;
    if (left < 8) left = 8;
    if (top < 8) top = 8;

    setPosition({ left, top });
  }, [x, y]);

  useEffect(() => {
    function onDoc(e) {
      if (!menuRef.current?.contains(e.target)) onClose();
    }
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    function onScroll() {
      onClose();
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={menuRef}
      className="context-menu"
      style={{ left: position.left, top: position.top }}
    >
      {children}
    </div>,
    document.body,
  );
}