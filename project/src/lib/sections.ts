import type { ComponentType } from "react";
import {
  Archive,
  BookOpen,
  BriefcaseBusiness,
  Compass,
  Dumbbell,
  Heart,
  Home,
  KeyRound,
  LayoutDashboard,
  Music,
  PencilLine,
  ReceiptText,
  Sparkles,
  ShoppingBag,
  Target,
  UsersRound,
  WalletCards,
} from "lucide-react";
import type { SectionKey, Tone, View } from "./types";
import { personal } from "./personal";

export type SectionConfig = {
  label: string;
  subtitle: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  tone: Tone;
  addLabel: string;
};

export const sectionConfigs: Record<SectionKey, SectionConfig> = {
  plan: {
    label: "Plan",
    subtitle: "Your daily momentum, without the noise.",
    icon: Target,
    tone: "ink",
    addLabel: "New task",
  },
  grow: {
    label: "Grow",
    subtitle: "Learning notes, skill paths, and curious rabbit holes.",
    icon: Sparkles,
    tone: "violet",
    addLabel: "Add learning",
  },
  hobbies: {
    label: "Hobbies",
    subtitle: "Make time for the things that make you feel like you.",
    icon: Heart,
    tone: "rose",
    addLabel: "Add hobby",
  },
  guides: {
    label: "Guides",
    subtitle: "Your quietly useful reference shelf.",
    icon: BookOpen,
    tone: "amber",
    addLabel: "Save guide",
  },
  finance: {
    label: "Finance",
    subtitle: "A clear picture of what is moving and what is due.",
    icon: WalletCards,
    tone: "emerald",
    addLabel: "Log transaction",
  },
  wishlist: {
    label: "Wishlist",
    subtitle: "Save it for later, thoughtfully.",
    icon: ShoppingBag,
    tone: "orange",
    addLabel: "Save wish",
  },
  travel: {
    label: "Travel",
    subtitle: "Little plans, big horizons.",
    icon: Compass,
    tone: "sky",
    addLabel: "Plan a trip",
  },
  news: {
    label: "News",
    subtitle: "The headlines worth carrying with you.",
    icon: ReceiptText,
    tone: "slate",
    addLabel: "Save headline",
  },
  people: {
    label: "People",
    subtitle: "Remember the small things that matter to them.",
    icon: UsersRound,
    tone: "pink",
    addLabel: "Add person",
  },
  vault: {
    label: "Vault",
    subtitle: "Know what exists, where it lives, and when it renews.",
    icon: KeyRound,
    tone: "indigo",
    addLabel: "Track document",
  },
  homecare: {
    label: "Home",
    subtitle: "A calm record of the things that keep your space running.",
    icon: Home,
    tone: "lime",
    addLabel: "Add chore",
  },
  vehicle: {
    label: "Vehicle",
    subtitle: "Service, insurance, and the road ahead.",
    icon: BriefcaseBusiness,
    tone: "cyan",
    addLabel: "Log service",
  },
  reflection: {
    label: "Reflection",
    subtitle: "A private space to look back and notice more.",
    icon: PencilLine,
    tone: "purple",
    addLabel: "New reflection",
  },
  media: {
    label: "Media log",
    subtitle: "The stories you actually finished and loved.",
    icon: BookOpen,
    tone: "red",
    addLabel: "Log media",
  },
  fitness: {
    label: "Body & fitness",
    subtitle: "Small records of showing up for yourself.",
    icon: Dumbbell,
    tone: "teal",
    addLabel: "Log workout",
  },
  music: {
    label: "Music",
    subtitle: "The songs you love, and the ones you're learning to play.",
    icon: Music,
    tone: "acid",
    addLabel: "Add song",
  },
};

// Merges personal overrides with defaults
export function getSectionConfig(key: SectionKey): SectionConfig {
  const base = sectionConfigs[key];
  const customSubtitle = personal.sectionSubtitles[key]?.trim();
  const customLabel = personal.sectionLabels[key]?.trim();
  return {
    ...base,
    subtitle: customSubtitle || base.subtitle,
    label: customLabel || base.label,
  };
}

export const navItems: Array<{ id: View; label: string; icon: typeof Home }> = [
  { id: "home", label: "Home", icon: LayoutDashboard },
  { id: "plan", label: "Plan", icon: Target },
  { id: "grow", label: "Grow", icon: Sparkles },
  { id: "finance", label: "Finance", icon: WalletCards },
  { id: "wishlist", label: "Wishlist", icon: ShoppingBag },
  { id: "travel", label: "Travel", icon: Compass },
  { id: "music", label: "Music", icon: Music },
  { id: "news", label: "News", icon: ReceiptText },
];

export const moreItems: Array<{ id: View; label: string }> = [
  { id: "hobbies", label: "Hobbies" },
  { id: "guides", label: "Guides" },
  { id: "people", label: "People" },
  { id: "vault", label: "Vault" },
  { id: "homecare", label: "Home" },
  { id: "vehicle", label: "Vehicle" },
  { id: "reflection", label: "Reflection" },
  { id: "media", label: "Media log" },
  { id: "fitness", label: "Body & fitness" },
];

export const typeOptions: Record<SectionKey, string[]> = {
  plan: ["task", "habit", "goal"],
  grow: ["skill", "cooking", "knowledge", "vocabulary"],
  hobbies: ["hobby"],
  guides: ["guide"],
  finance: ["expense", "income", "iou", "subscription", "investment"],
  wishlist: ["entertainment", "clothes", "skincare"],
  travel: ["trip", "itinerary", "packing", "document"],
  news: ["headline"],
  people: ["person"],
  vault: ["document", "warranty", "insurance"],
  homecare: ["chore", "repair", "service"],
  vehicle: ["service", "insurance", "mileage"],
  reflection: ["weekly review"],
  media: ["movie", "series", "book", "game"],
  fitness: ["workout", "measurement", "appointment"],
  music: ["listening", "playing"],
};

// Which modal to open based on section + type
export function modalKey(section: SectionKey, type: string): string {
  const key = `${section}:${type}`;
  const map: Record<string, string> = {
    "plan:task": "task",
    "plan:habit": "habit",
    "plan:goal": "goal",
    "grow:skill": "skill",
    "grow:cooking": "cooking",
    "grow:vocabulary": "vocabulary",
    "grow:knowledge": "knowledge",
    "finance:income": "transaction",
    "finance:expense": "transaction",
    "finance:iou": "iou",
    "finance:subscription": "subscription",
    "finance:investment": "investment",
    "wishlist:entertainment": "entertainment",
    "wishlist:clothes": "clothes",
    "wishlist:skincare": "skincare",
    "travel:trip": "trip",
    "travel:itinerary": "generic",
    "travel:packing": "generic",
    "travel:document": "generic",
    "reflection:weekly review": "reflection",
    "music:listening": "musicListening",
    "music:playing": "musicPlaying",
    "hobbies:hobby": "hobby",
    "people:person": "person",
  };
  return map[key] ?? "generic";
}

// Section tone → CSS class for buttons/pills/accents
export function toneClass(tone: Tone, variant: "bg" | "fg" | "soft" | "border" = "bg"): string {
  return `tone-${tone}-${variant}`;
}

// Nav labels can be customized too
export function getNavLabel(id: string, fallback: string): string {
  const custom = personal.sectionLabels[id]?.trim();
  return custom || fallback;
}