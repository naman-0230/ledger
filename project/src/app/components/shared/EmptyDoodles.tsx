import type { ReactElement } from "react";
import type { SectionKey } from "@/lib/types";

// Hand-drawn-style SVG doodles for each section's empty state
// All doodles use `currentColor` so they inherit the surrounding text color

type Props = { section: SectionKey; size?: number };

export default function EmptyDoodle({ section, size = 72 }: Props) {
  const doodles: Record<SectionKey, ReactElement> = {
    plan: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <rect x="14" y="18" width="52" height="46" rx="4" opacity="0.4" />
        <path d="M22 30h32M22 40h24M22 50h18" />
        <circle cx="60" cy="30" r="3" opacity="0.6" />
      </svg>
    ),
    grow: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M40 66V38" />
        <path d="M40 38c-6-4-14-4-16 2 6 6 14 4 16-2z" opacity="0.5" />
        <path d="M40 44c6-4 14-4 16 2-6 6-14 4-16-2z" opacity="0.5" />
        <path d="M28 66h24" opacity="0.4" />
      </svg>
    ),
    hobbies: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M40 62s-18-11-18-26a10 10 0 0 1 18-6 10 10 0 0 1 18 6c0 15-18 26-18 26z" />
      </svg>
    ),
    guides: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 22c8-3 16-3 22 0v38c-6-3-14-3-22 0z" />
        <path d="M62 22c-8-3-16-3-22 0v38c6-3 14-3 22 0z" opacity="0.5" />
        <path d="M40 22v38" />
      </svg>
    ),
    finance: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="40" cy="40" r="22" />
        <path d="M32 46c2 3 6 4 10 3 4-1 6-4 5-7-2-6-14-4-15-9 0-3 3-5 7-5 3 0 6 1 7 3" />
        <path d="M40 24v6M40 50v6" />
      </svg>
    ),
    wishlist: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 26h40l-4 32H24z" />
        <path d="M30 26v-4a10 10 0 0 1 20 0v4" opacity="0.5" />
      </svg>
    ),
    travel: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="40" cy="40" r="24" />
        <path d="M16 40h48M40 16c8 8 8 40 0 48M40 16c-8 8-8 40 0 48" opacity="0.5" />
      </svg>
    ),
    news: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <rect x="14" y="20" width="52" height="40" rx="2" />
        <path d="M22 30h20M22 38h28M22 46h16" />
        <rect x="46" y="30" width="12" height="10" opacity="0.5" />
      </svg>
    ),
    people: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="32" cy="30" r="8" />
        <path d="M18 60c0-9 6-14 14-14s14 5 14 14" />
        <circle cx="52" cy="26" r="6" opacity="0.5" />
        <path d="M46 54c0-6 5-10 12-10" opacity="0.5" />
      </svg>
    ),
    vault: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <rect x="20" y="30" width="40" height="30" rx="3" />
        <path d="M30 30v-6a10 10 0 0 1 20 0v6" />
        <circle cx="40" cy="45" r="3" />
        <path d="M40 48v5" />
      </svg>
    ),
    homecare: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 40l24-20 24 20" />
        <path d="M22 38v22h36V38" />
        <path d="M34 60V48h12v12" opacity="0.6" />
      </svg>
    ),
    vehicle: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 48h52v-8l-6-12H22l-8 12z" />
        <circle cx="26" cy="52" r="5" />
        <circle cx="54" cy="52" r="5" />
      </svg>
    ),
    reflection: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 16h36v46l-18-10-18 10z" />
        <path d="M30 30h20M30 40h14" opacity="0.5" />
      </svg>
    ),
    media: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <rect x="14" y="20" width="52" height="40" rx="3" />
        <path d="M14 30h52M22 20v40M58 20v40" opacity="0.4" />
        <path d="M35 36l12 6-12 6z" fill="currentColor" opacity="0.5" />
      </svg>
    ),
    fitness: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <rect x="10" y="34" width="8" height="12" rx="2" />
        <rect x="62" y="34" width="8" height="12" rx="2" />
        <rect x="18" y="38" width="4" height="4" />
        <rect x="58" y="38" width="4" height="4" />
        <path d="M22 40h36" />
      </svg>
    ),
    music: (
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M32 54V22l24-4v32" />
        <circle cx="28" cy="54" r="6" />
        <circle cx="52" cy="50" r="6" />
      </svg>
    ),
  };

  return <span className="empty-doodle-wrap">{doodles[section]}</span>;
}