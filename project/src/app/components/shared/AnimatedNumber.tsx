"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  value: number;
  duration?: number; // ms
  format?: (n: number) => string;
  prefix?: string;
  suffix?: string;
};

export default function AnimatedNumber({
  value,
  duration = 700,
  format = (n) => n.toFixed(0),
  prefix = "",
  suffix = "",
}: Props) {
  const [display, setDisplay] = useState(0);
  const startVal = useRef(0);
  const rafRef = useRef<number | null>(null);
  const startTime = useRef(0);

  useEffect(() => {
    const from = startVal.current;
    const to = value;
    if (from === to) return;

    startTime.current = performance.now();

    function step(now: number) {
      const elapsed = now - startTime.current;
      const progress = Math.min(1, elapsed / duration);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (to - from) * eased;
      setDisplay(current);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        startVal.current = to;
      }
    }

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [value, duration]);

  return (
    <>
      {prefix}
      {format(display)}
      {suffix}
    </>
  );
}