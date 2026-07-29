/**
 * ────────────────────────────────────────────────────────────
 * DATA SHAPE REFERENCE — NOT IMPORTED, NOT EXECUTED
 * These are documentation-only descriptions of the objects
 * that flow through the app. Use these when building the
 * backend schema and reading component code.
 * ────────────────────────────────────────────────────────────
 */

/**
 * HubItem — the core entity in the app.
 * {
 *   id: number,
 *   section: string,
 *   type: string,
 *   title: string,
 *   note: string | null,
 *   status: string,
 *   tags: string[],
 *   details: object,               // type-specific payload (see below)
 *   amount: string | null,
 *   currency: string,
 *   dueDate: string | null,        // ISO date "YYYY-MM-DD"
 *   isPinned: boolean,
 *   isArchived: boolean,
 *   recurrence: "daily" | "weekly" | "monthly" | "yearly" | null,
 *   recurrenceInterval: number | null,
 *   lastRolledAt: string | null,
 *   attachments: Attachment[],
 *   createdAt: string,             // ISO timestamp
 *   updatedAt: string
 * }
 */

/**
 * Notification
 * {
 *   id: string,
 *   kind: "subscription" | "birthday" | "overdue" | "iou" | "reminder",
 *   title: string,
 *   subtitle: string,
 *   itemId?: number,
 *   urgency: "info" | "soon" | "urgent",
 *   daysUntil?: number
 * }
 */

/**
 * HabitCheckin
 * {
 *   id: number,
 *   habitId: number,
 *   checkedDate: string,   // "YYYY-MM-DD"
 *   createdAt: string
 * }
 */

/**
 * View (string) — top-level app section
 * "home" | "plan" | "grow" | "hobbies" | "guides" | "finance" |
 * "wishlist" | "travel" | "news" | "people" | "vault" | "homecare" |
 * "vehicle" | "reflection" | "media" | "fitness" | "music" | "archive"
 */

/**
 * Tone (string) — color token used by CSS classes
 * "ink" | "blue" | "violet" | "rose" | "amber" | "emerald" |
 * "orange" | "sky" | "slate" | "pink" | "indigo" | "lime" |
 * "cyan" | "purple" | "red" | "teal" | "acid"
 */

/**
 * StatusTone (string)
 * "neutral" | "success" | "warm" | "dark" | "danger"
 */

/**
 * ParsedQuickAdd
 * {
 *   title: string,
 *   section: SectionKey,
 *   type: string,
 *   dueDate: string | null,
 *   amount: string | null,
 *   isPinned: boolean,
 *   needsMoreInfo: boolean
 * }
 */

/**
 * Attachment
 * {
 *   id: string,
 *   name: string,
 *   mimeType: string,
 *   sizeBytes: number,
 *   dataUrl: string,
 *   addedAt: string
 * }
 */

/**
 * ────────────────────────────────────────────────────────────
 * details payload shapes (item.details) per item type
 * ────────────────────────────────────────────────────────────
 */

/**
 * CookingDetails
 * { ingredients?: string[], method?: string, servings?: number, photoUrl?: string }
 *
 * VocabularyDetails
 * { meaning?: string, example?: string, pronunciation?: string }
 *
 * SkincareDetails
 * { brand?: string, purchaseDate?: string,
 *   repurchase?: "yes" | "no" | "maybe", category?: string }
 *
 * MusicListeningDetails
 * { artist?: string, genre?: string, mood?: string,
 *   spotifyUrl?: string, youtubeUrl?: string }
 *
 * MusicPlayingDetails
 * { artist?: string, instrument?: string,
 *   difficulty?: "easy" | "medium" | "hard",
 *   progress?: number, chordsUrl?: string }
 *
 * ReflectionDetails
 * { wentWell?: string, drained?: string, carryForward?: string,
 *   mood?: number }   // 1–5
 *
 * TripDetails
 * { startDate?: string, endDate?: string, visa?: boolean, photosUrl?: string }
 *
 * TripExpenseDetails
 * { tripId?: number, category?: string }
 *
 * EntertainmentDetails
 * { mediaType?: "movie" | "series" | "book" | "manga" | "manhwa" | "lightnovel" | "game",
 *   rating?: number, link?: string }
 *
 * ClothesDetails
 * { category?: "upper" | "lower" | "shoes" | "accessories",
 *   imageUrl?: string, priority?: "must" | "someday" }
 *
 * SkillDetails
 * { level?: "beginner" | "intermediate" | "advanced",
 *   progress?: number, resources?: string[], link?: string }
 *
 * InvestmentDetails
 * { assetType?: "stock" | "crypto" | "etf" | "concept",
 *   ticker?: string, strategy?: string }
 *
 * PersonDetails
 * { birthday?: string, relationship?: string, giftIdeas?: string[] }
 *
 * SubscriptionDetails
 * { billingCycle?: "monthly" | "yearly" | "weekly", cancelUrl?: string }
 *
 * HobbyDetails
 * { state?: "doing" | "looking-forward",
 *   progressLog?: Array<{ date: string, note: string, stat?: string }>,
 *   timeInvested?: number }
 *
 * GoalDetails
 * { why?: string, progress?: number,
 *   milestones?: Array<{ label: string, done: boolean }> }
 *
 * HabitDetails
 * { emoji?: string,
 *   frequency?: "daily" | "weekdays" | "weekends",
 *   timeOfDay?: "morning" | "afternoon" | "evening" | "anytime",
 *   reminderTime?: string }   // "HH:MM" 24h
 */

export {}; // marks file as an ES module, no actual exports