// ─── YOUR PERSONAL CONFIG ─────────────────────────

export const personal = {
    // Your name
    name: "Naman",

    // Avatar
    avatar: { kind: "letter", value: "N" },

    // Sidebar label under your name
    role: "Private space",

    // Email Assistant link — leave blank to hide the tile
    emailAssistant: {
        url: "",           // e.g. "http://localhost:5174" or your deployed URL
        label: "Inbox",    // Card headline
        hint: "Your email assistant",
    },
    // Accent color
    accentColor: "#d6ff34",

    // Home greeting override (null = default weekday+date)
    greetingOverride: null,

    // Home headline (use \n for line breaks, *asterisks* for italics)
    homeHeadline: "A quieter place for\n*your whole life.*",

    // Home subtitle
    homeSubtitle: "See what matters, then leave the rest for later.",

    // Custom section subtitles
    sectionSubtitles: {
        plan: "",
        grow: "",
        hobbies: "",
        guides: "",
        finance: "",
        wishlist: "",
        travel: "",
        news: "",
        people: "",
        vault: "",
        homecare: "",
        vehicle: "",
        reflection: "",
        media: "",
        fitness: "",
        music: "",
    },

    // Rename any section. Empty string = default.
    // Examples:
    //   wishlist: "The Library"      → sidebar label + section header
    //   media:    "The Queue"
    //   grow:     "The Study"
    //   finance:  "The Ledger"
    //   travel:   "Elsewhere"
    //   people:   "The Circle"
    //   hobbies:  "For Fun"
    sectionLabels: {
        // wishlist: "The Library",
    },

    // Focus card
    focusCard: {
        mode: "quotes",
        focusedGoalId: null,
        quotes: [
            "Build a system\nthat gives you\n*more room to live.*",
            "The days are long,\nbut the *years are short.*",
            "Small hinges swing\n*big doors.*",
            "Show up.\nEven imperfectly.\n*Show up.*",
            "Not everything worth doing\nis worth doing *well.*",
        ],
        photoUrl: "/focus-bg.jpg",
        photoCaption: "somewhere I want to be.",
        goalHeadline: "This month:\n*Ship v1 of the app.*",
        goalCaption: "the one thing that matters",
    },




    // ─── LIFE MANIFESTO ─────────────────
    // Your values, rules, quotes you want to remember.
    // Appears on /manifesto page + a rotating tile on Home.
    manifesto: {
        // Show the manifesto in sidebar nav
        showInNav: true,

        // Optional headline for the manifesto page
        title: "My Manifesto",
        subtitle: "The things I want to remember.",

        // Core values — the non-negotiables
        // Each has a label + optional description
        values: [
            // Example — replace with your own:
            // { label: "Honesty", description: "Even when it costs me." },
            // { label: "Presence", description: "Whoever I'm with, that's who I'm with." },
            // { label: "Simplicity", description: "Fewer things, done well." },
        ],

        // Rules for yourself — behavioral commitments
        rules: [
            // Example:
            // "No phone at the dinner table.",
            // "Read before scrolling in the morning.",
            // "Say no by default.",
        ],

        // Principles / mental models you want to keep close
        // Different from focusCard quotes — these are permanent lessons, not daily rotations
        principles: [
            // Example:
            // "You can't change how someone treats you, only whether you're around for it.",
            // "The person who cares less has the power. Be the person who cares less.",
            // "Cheap decisions, made often, become expensive lives.",
        ],

        // People whose thinking shaped yours (with what they taught you)
        influences: [
            // Example:
            // { name: "Marcus Aurelius", takeaway: "You always have control over your response." },
            // { name: "Anne Lamott", takeaway: "Bird by bird, buddy. Just take it bird by bird." },
        ],

        // Things you're NOT interested in — what you've decided to skip
        // Powerful for staying focused
        nots: [
            // Example:
            // "Building a big audience.",
            // "Optimizing for revenue over quality.",
            // "Networking for its own sake.",
        ],
    },
};

// ─── HELPERS ─────────────────────

export function personalizedGreeting() {
    if (personal.greetingOverride) return personal.greetingOverride;
    const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(new Date());
    const longDate = new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" }).format(new Date());
    return `${weekday} · ${longDate}`;
}

export function parseHeadline(text) {
    const parts = [];
    const lines = text.split("\n");
    lines.forEach((line, lineIdx) => {
        const chunks = line.split(/(\*[^*]+\*)/g);
        chunks.forEach((chunk) => {
            if (!chunk) return;
            if (chunk.startsWith("*") && chunk.endsWith("*")) {
                parts.push({ text: chunk.slice(1, -1), italic: true, newline: false });
            } else {
                parts.push({ text: chunk, italic: false, newline: false });
            }
        });
        if (lineIdx < lines.length - 1) {
            parts.push({ text: "", italic: false, newline: true });
        }
    });
    return parts;
}

export function todaysQuote() {
    if (personal.focusCard.quotes.length === 0) return "";
    const today = new Date();
    const dayOfYear = Math.floor(
        (today.valueOf() - new Date(today.getFullYear(), 0, 0).valueOf()) / 86_400_000,
    );
    return personal.focusCard.quotes[dayOfYear % personal.focusCard.quotes.length];
}

// Time-of-day helper — uses standard hour ranges, no config needed.
// Returns one of: "morning" | "afternoon" | "evening" | "night"
export function currentTimeOfDay() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return "morning";
    if (hour >= 12 && hour < 17) return "afternoon";
    if (hour >= 17 && hour < 22) return "evening";
    return "night";
}



// Rotating principle for the Home tile — changes daily
export function todaysPrinciple() {
    const list = personal.manifesto.principles;
    if (list.length === 0) return null;
    const today = new Date();
    const dayOfYear = Math.floor(
        (today.valueOf() - new Date(today.getFullYear(), 0, 0).valueOf()) / 86_400_000,
    );
    return list[dayOfYear % list.length];
}

// Get a section's label — respecting custom rename
export function sectionLabel(key, fallback) {
    return personal.sectionLabels[key]?.trim() || fallback;
}

// ─── DYNAMIC GREETINGS ─────────────────────

// Greeting based on time of day
export function dynamicGreeting() {
    if (personal.greetingOverride) return personal.greetingOverride;
    const hour = new Date().getHours();
    const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(new Date());
    const longDate = new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" }).format(new Date());

    let greeting;
    if (hour < 5) greeting = "Late night";
    else if (hour < 12) greeting = "Good morning";
    else if (hour < 17) greeting = "Good afternoon";
    else if (hour < 22) greeting = "Good evening";
    else greeting = "Winding down";

    return `${greeting} · ${weekday}, ${longDate}`;
}

// Dynamic subtitle based on today's state
export function dynamicSubtitle({ tasksTotal, tasksDone, habitsChecked, habitsTotal, hour }) {
    const h = hour ?? new Date().getHours();

    // Nothing planned
    if (tasksTotal === 0 && habitsTotal === 0) {
        if (h < 12) return "A blank canvas. What deserves your morning?";
        if (h < 17) return "Nothing on the list. Space to think.";
        return "A quiet evening. Rest counts too.";
    }

    // All tasks done
    if (tasksTotal > 0 && tasksDone === tasksTotal) {
        if (habitsChecked === habitsTotal) return "Everything done. Real momentum today.";
        return "Tasks handled. A few habits still waiting.";
    }

    // Mid-progress
    if (tasksTotal > 0 && tasksDone > 0) {
        const remaining = tasksTotal - tasksDone;
        if (remaining === 1) return `One task left. You've got this.`;
        return `${tasksDone} down, ${remaining} to go.`;
    }

    // Nothing done yet
    if (tasksTotal > 0 && tasksDone === 0) {
        if (h < 10) return "Fresh start. Pick one thing to begin with.";
        if (h < 15) return `${tasksTotal} task${tasksTotal === 1 ? "" : "s"} waiting when you're ready.`;
        if (h < 20) return `Still ${tasksTotal} on the list. No rush — just start.`;
        return "Late in the day. Maybe one small thing before rest?";
    }

    // Only habits, no tasks
    if (habitsTotal > 0 && habitsChecked === habitsTotal) {
        return "Habits held. That's the real work.";
    }
    if (habitsTotal > 0) {
        return `${habitsChecked} of ${habitsTotal} rituals done today.`;
    }

    return personal.homeSubtitle;
}

// ─── FOCUS CARD HELPERS ─────────────────────

const LS_FOCUS_GOAL_KEY = "daybook-focus-goal-id";

// Set which goal shows on the focus card (persists in localStorage,
// so we don't need to touch personal.js at runtime)
export function setFocusedGoalId(id) {
    if (typeof window === "undefined") return;
    if (id === null) {
        window.localStorage.removeItem(LS_FOCUS_GOAL_KEY);
    } else {
        window.localStorage.setItem(LS_FOCUS_GOAL_KEY, String(id));
    }
}

export function getFocusedGoalId() {
    if (typeof window === "undefined") return null;
    const val = window.localStorage.getItem(LS_FOCUS_GOAL_KEY);
    if (!val) return null;
    const n = Number(val);
    return Number.isSafeInteger(n) ? n : null;
}