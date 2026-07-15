// All shared TypeScript types for the app

export type Details = Record<string, unknown>;

export type HubItem = {
  id: number;
  section: string;
  type: string;
  title: string;
  note: string | null;
  status: string;
  tags: string[];
  details: Details;
  amount: string | null;
  currency: string;
  dueDate: string | null;
  isPinned: boolean;
  isArchived: boolean;
  recurrence: RecurrenceUnit | null;
  recurrenceInterval: number | null;
  lastRolledAt: string | null;
  attachments: Attachment[];
  createdAt: string;
  updatedAt: string;
};


export type RecurrenceUnit = "daily" | "weekly" | "monthly" | "yearly";

export type Notification = {
  id: string;
  kind: "subscription" | "birthday" | "overdue" | "iou" | "reminder";
  title: string;
  subtitle: string;
  itemId?: number;
  urgency: "info" | "soon" | "urgent";
  daysUntil?: number;
};

export type HabitCheckin = {
  id: number;
  habitId: number;
  checkedDate: string;
  createdAt: string;
};

export type View =
  | "home"
  | "plan"
  | "grow"
  | "hobbies"
  | "guides"
  | "finance"
  | "wishlist"
  | "travel"
  | "news"
  | "people"
  | "vault"
  | "homecare"
  | "vehicle"
  | "reflection"
  | "media"
  | "fitness"
  | "music"
  | "archive";

export type SectionKey = Exclude<View, "home" | "archive">;

export type Tone =
  | "ink"
  | "blue"
  | "violet"
  | "rose"
  | "amber"
  | "emerald"
  | "orange"
  | "sky"
  | "slate"
  | "pink"
  | "indigo"
  | "lime"
  | "cyan"
  | "purple"
  | "red"
  | "teal"
  | "acid";

export type StatusTone = "neutral" | "success" | "warm" | "dark" | "danger";

// Smart quick-add parser result
export type ParsedQuickAdd = {
  title: string;
  section: SectionKey;
  type: string;
  dueDate: string | null;
  amount: string | null;
  isPinned: boolean;
  needsMoreInfo: boolean;
};

// For type-specific details stored in the jsonb column
export type CookingDetails = {
  ingredients?: string[];
  method?: string;
  servings?: number;
  photoUrl?: string;
};

export type VocabularyDetails = {
  meaning?: string;
  example?: string;
  pronunciation?: string;
};

export type SkincareDetails = {
  brand?: string;
  purchaseDate?: string;
  repurchase?: "yes" | "no" | "maybe";
  category?: string;
};

export type MusicListeningDetails = {
  artist?: string;
  genre?: string;
  mood?: string;
  spotifyUrl?: string;
  youtubeUrl?: string;
};

export type MusicPlayingDetails = {
  artist?: string;
  instrument?: string;
  difficulty?: "easy" | "medium" | "hard";
  progress?: number;
  chordsUrl?: string;
};

export type ReflectionDetails = {
  wentWell?: string;
  drained?: string;
  carryForward?: string;
  mood?: number; // 1-5
};

export type TripDetails = {
  startDate?: string;
  endDate?: string;
  visa?: boolean;
  photosUrl?: string;
};

export type TripExpenseDetails = {
  tripId?: number;
  category?: string;
};

export type EntertainmentDetails = {
  mediaType?: "movie" | "series" | "book" | "manga" | "manhwa" | "lightnovel" | "game";
  rating?: number;
  link?: string;
};

export type ClothesDetails = {
  category?: "upper" | "lower" | "shoes" | "accessories";
  imageUrl?: string;
  priority?: "must" | "someday";
};

export type SkillDetails = {
  level?: "beginner" | "intermediate" | "advanced";
  progress?: number;
  resources?: string[];
  link?: string;
};

export type InvestmentDetails = {
  assetType?: "stock" | "crypto" | "etf" | "concept";
  ticker?: string;
  strategy?: string;
};

export type PersonDetails = {
  birthday?: string;
  relationship?: string;
  giftIdeas?: string[];
};

export type SubscriptionDetails = {
  billingCycle?: "monthly" | "yearly" | "weekly";
  cancelUrl?: string;
};

export type HobbyDetails = {
  state?: "doing" | "looking-forward";
  progressLog?: Array<{ date: string; note: string; stat?: string }>;
  timeInvested?: number;
};

export type GoalDetails = {
  why?: string;
  progress?: number;
  milestones?: Array<{ label: string; done: boolean }>;
};

export type HabitDetails = {
  emoji?: string;
  frequency?: "daily" | "weekdays" | "weekends";
  timeOfDay?: "morning" | "afternoon" | "evening" | "anytime";
  reminderTime?: string; // "HH:MM" 24h
};

export type Attachment = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  addedAt: string;
};