import { useEffect, useState, useRef } from "react";
import { minutesToY } from "../../lib/calendar";

// Horizontal red line marking current time. Also logs debug info once on mount.
export default function NowLine({ hourHeightPx }) {
  const [nowMinutes, setNowMinutes] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });
  const lineRef = useRef(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  // DEBUG: log positioning info on mount (only once)
  useEffect(() => {
    if (!lineRef.current) return;
    const el = lineRef.current;
    const parent = el.parentElement;
    const parentRect = parent?.getBoundingClientRect();
    const lineRect = el.getBoundingClientRect();

    console.log("═══ NOW-LINE DEBUG ═══");
    console.log("Current time:", new Date().toLocaleTimeString());
    console.log("nowMinutes:", nowMinutes);
    console.log("hourHeightPx:", hourHeightPx);
    console.log("Expected top (px):", (nowMinutes / 60) * hourHeightPx);
    console.log("Actual line 'top' style:", el.style.top);
    console.log("Parent tag/class:", parent?.tagName, parent?.className);
    console.log("Parent height (px):", parentRect?.height);
    console.log("Parent top (screen):", parentRect?.top);
    console.log("Line top (screen):", lineRect?.top);
    console.log("Delta (line - parent):", lineRect?.top - parentRect?.top);
    console.log("══════════════════════");
  }, [hourHeightPx, nowMinutes]);

  const top = minutesToY(nowMinutes, hourHeightPx);

  return (
    <div ref={lineRef} className="cal-now-line" style={{ top }}>
      <span className="cal-now-dot" aria-hidden="true" />
      <span className="cal-now-bar" aria-hidden="true" />
    </div>
  );
}