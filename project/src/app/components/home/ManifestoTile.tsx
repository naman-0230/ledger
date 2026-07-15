"use client";

import { ChevronRight, Feather } from "lucide-react";
import Link from "next/link";
import { personal, todaysPrinciple } from "@/lib/personal";

export default function ManifestoTile() {
  const principle = todaysPrinciple();

  if (!principle || !personal.manifesto.showInNav) return null;

  return (
    <Link href="/manifesto" className="manifesto-tile">
      <div className="manifesto-tile-head">
        <span className="manifesto-tile-icon">
          <Feather size={12} />
        </span>
        <span className="eyebrow">Today's principle · from your manifesto</span>
        <ChevronRight size={14} className="manifesto-tile-chev" />
      </div>
      <p className="manifesto-tile-quote">
        <span className="manifesto-tile-mark">"</span>
        {principle}
        <span className="manifesto-tile-mark">"</span>
      </p>
    </Link>
  );
}