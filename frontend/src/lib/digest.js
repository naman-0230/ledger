import { isComplete } from "./utils";
// ─── Grow stats helper (Round 7) ─────────────

function computeGrowStats(items, inWindow, startDay, endDay) {
  const growItems = items.filter((i) => i.section === "grow" && !i.isArchived);

  // Practice sessions across all grow types (skills, cooking, hobby practice)
  let practiceSessions = 0;
  let practiceMinutes = 0;
  for (const item of growItems) {
    const log = item.details?.practiceLog ?? [];
    for (const entry of log) {
      if (entry.date >= startDay && entry.date < endDay) {
        practiceSessions++;
        practiceMinutes += Number(entry.durationMinutes) || 0;
      }
    }
  }

  // Cook history counts as its own practice type
  let cookCount = 0;
  for (const item of growItems.filter((i) => i.type === "cooking")) {
    const history = item.details?.cookHistory ?? [];
    for (const entry of history) {
      if (entry.date >= startDay && entry.date < endDay) {
        cookCount++;
      }
    }
  }

  // New vocab words added
  const newVocab = growItems.filter(
    (i) => i.type === "vocabulary" && inWindow(i.createdAt),
  ).length;

  // Cards mastered in window (both vocab and flashcards, went to "mastered")
  const cardsMastered = growItems.filter(
    (i) =>
      (i.type === "vocabulary" || i.type === "flashcard") &&
      i.status === "mastered" &&
      inWindow(i.updatedAt),
  ).length;

  // Skills worked on (updated in window while in learning)
  const skillsWorkedOn = growItems.filter(
    (i) =>
      i.type === "skill" &&
      i.status === "learning" &&
      inWindow(i.updatedAt),
  ).length;

  // Knowledge topics touched (new or journal entries in window)
  const knowledgeTouched = growItems.filter((i) => {
    if (i.type !== "knowledge") return false;
    if (inWindow(i.createdAt)) return true;
    const journal = i.details?.journalEntries ?? [];
    return journal.some((e) => e.date >= startDay && e.date < endDay);
  }).length;

  const practiceHours = practiceMinutes > 0 ? (practiceMinutes / 60).toFixed(1) : null;

  return {
    practiceSessions,
    practiceMinutes,
    practiceHours,
    cookCount,
    newVocab,
    cardsMastered,
    skillsWorkedOn,
    knowledgeTouched,
  };
}

// ─── Hobby stats helper (Round 4 — Hobbies) ─────────────

function computeHobbyStats(items, inWindow, startDay, endDay) {
  const hobbyItems = items.filter((i) => i.section === "hobbies" && !i.isArchived);

  // Practice sessions on hobbies in the window
  let sessions = 0;
  let minutes = 0;
  const hobbyContributors = new Set(); // unique hobby IDs with any session
  for (const item of hobbyItems) {
    // Support both new and legacy log keys
    const log = item.details?.practiceLog ?? item.details?.progressLog ?? [];
    for (const entry of log) {
      if (entry.date >= startDay && entry.date < endDay) {
        sessions++;
        minutes += Number(entry.durationMinutes) || 0;
        hobbyContributors.add(item.id);
      }
    }
  }

  const hours = minutes > 0 ? (minutes / 60).toFixed(1) : null;

  // New hobbies started in window (using new status field OR legacy state)
  const newHobbies = hobbyItems.filter((i) => inWindow(i.createdAt)).length;

  // Currently active hobbies (broadly)
  const activeHobbies = hobbyItems.filter(
    (i) =>
      i.status === "active" ||
      (i.details?.state === "doing" && !["want to", "on hold", "dropped"].includes(i.status)),
  ).length;

  // Top hobby by sessions in this window
  const perHobbyCount = new Map();
  for (const item of hobbyItems) {
    const log = item.details?.practiceLog ?? item.details?.progressLog ?? [];
    let count = 0;
    for (const entry of log) {
      if (entry.date >= startDay && entry.date < endDay) count++;
    }
    if (count > 0) perHobbyCount.set(item.id, { title: item.title, count });
  }
  let topHobby = null;
  if (perHobbyCount.size > 0) {
    const sorted = [...perHobbyCount.values()].sort((a, b) => b.count - a.count);
    topHobby = sorted[0];
  }

  return {
    hobbySessions: sessions,
    hobbyMinutes: minutes,
    hobbyHours: hours,
    hobbyContributors: hobbyContributors.size,
    newHobbies,
    activeHobbies,
    topHobby,
  };
}

// ─── People stats helper (Round 4 — People) ─────────────

function computePeopleStats(items, inWindow, startDay, endDay) {
  const peopleItems = items.filter((i) => i.section === "people" && !i.isArchived);

  // Interactions logged in window
  let interactions = 0;
  const uniqueContactedIds = new Set();
  for (const person of peopleItems) {
    const log = person.details?.interactionLog ?? [];
    for (const entry of log) {
      if (entry.date >= startDay && entry.date < endDay) {
        interactions++;
        uniqueContactedIds.add(person.id);
      }
    }
  }

  // New people added in window
  const newPeople = peopleItems.filter((p) => inWindow(p.createdAt)).length;

  // Birthdays occurring in window (compare month-day, ignore year)
  const startD = new Date(`${startDay}T00:00:00`);
  const endD = new Date(`${endDay}T00:00:00`);
  const daysInWindow = Math.round((endD - startD) / 86_400_000);

  const birthdaysInWindow = [];
  for (const person of peopleItems) {
    const bday = person.details?.birthday;
    if (!bday) continue;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(bday);
    if (!m) continue;
    const month = Number(m[2]);
    const day = Number(m[3]);
    // Check if this bday falls in any date within window
    for (let i = 0; i < daysInWindow; i++) {
      const d = new Date(startD.getTime() + i * 86_400_000);
      if (d.getMonth() + 1 === month && d.getDate() === day) {
        birthdaysInWindow.push(person.title);
        break;
      }
    }
  }

  // Stale count right now (independent of window — snapshot at time of digest)
  const staleContacts = peopleItems.filter((p) => {
    const goal = p.details?.frequencyGoal;
    if (!goal) return false;
    const thresholds = { weekly: 14, monthly: 45, quarterly: 120, yearly: 400 };
    const threshold = thresholds[goal] ?? 30;
    const lc = p.details?.lastContact;
    if (!lc) return true;
    const days = Math.floor(
      (new Date().valueOf() - new Date(`${lc}T00:00:00`).valueOf()) / 86_400_000,
    );
    return days >= threshold;
  }).length;

  return {
    peopleInteractions: interactions,
    peopleContacted: uniqueContactedIds.size,
    peopleNew: newPeople,
    peopleBirthdaysInWindow: birthdaysInWindow,
    peopleStaleCount: staleContacts,
  };
}

// ─── Wishlist stats helper (Wishlist Round 4) ─────────────

function computeWishlistStats(items, inWindow, startDay, endDay) {
  const wishItems = items.filter(
    (i) => i.section === "wishlist" && !i.isArchived,
  );

  // Items added in window
  const added = wishItems.filter((i) => inWindow(i.createdAt)).length;

  // Items received in window (check receivedDate primarily, fallback to updatedAt when status flipped)
  const receivedInWindow = wishItems.filter((i) => {
    const isReceivedStatus =
      i.status === "received" ||
      i.status === "in progress" ||
      i.status === "finished";
    if (!isReceivedStatus) return false;
    const dateToCheck = i.details?.receivedDate ?? i.updatedAt?.slice(0, 10);
    return dateToCheck && dateToCheck >= startDay && dateToCheck < endDay;
  });
  const received = receivedInWindow.length;

  // Items dropped in window
  const dropped = wishItems.filter(
    (i) => i.status === "dropped" && inWindow(i.updatedAt),
  ).length;

  // Total wishlist spend in window — sum of received items' amounts
  const spent = receivedInWindow.reduce(
    (s, i) => s + Number(i.amount ?? 0),
    0,
  );

  // Currency (best-effort — assume single currency for typical user)
  const currency = wishItems[0]?.currency ?? "INR";

  // Snapshot of current stats (not window-based, but useful in monthly/yearly)
  const currentlyWanting = wishItems.filter((i) => i.status === "want to").length;
  const currentListValue = wishItems
    .filter((i) => i.status === "want to")
    .reduce((s, i) => s + Number(i.amount ?? 0), 0);

  return {
    wishlistAdded: added,
    wishlistReceived: received,
    wishlistDropped: dropped,
    wishlistSpent: spent,
    wishlistCurrency: currency,
    wishlistCurrentWanting: currentlyWanting,
    wishlistCurrentValue: currentListValue,
  };
}

function computeTravelStats(items, inWindow, startDay, endDay) {
  const tripItems = items.filter(
    (i) => i.section === "travel" && i.type === "trip" && !i.isArchived,
  );

  const planned = tripItems.filter((t) => inWindow(t.createdAt)).length;

  const finishedInWindow = tripItems.filter((t) => {
    if (t.status !== "finished") return false;
    const endDate = t.details?.endDate ?? t.details?.startDate ?? t.dueDate;
    const dateToCheck = endDate ?? t.updatedAt?.slice(0, 10);
    return dateToCheck && dateToCheck >= startDay && dateToCheck < endDay;
  });
  const finished = finishedInWindow.length;

  const tripExpenses = items.filter(
    (i) =>
      i.section === "finance" &&
      i.type === "expense" &&
      i.details?.tripId &&
      !i.isArchived,
  );
  let spent = 0;
  let spentCurrency = "INR";
  for (const e of tripExpenses) {
    const dateToCheck = e.dueDate ?? e.createdAt?.slice(0, 10);
    if (dateToCheck && dateToCheck >= startDay && dateToCheck < endDay) {
      spent += Number(e.amount ?? 0);
      if (e.currency) spentCurrency = e.currency;
    }
  }

  const countriesInWindow = new Set(
    finishedInWindow.map((t) => t.details?.country).filter(Boolean),
  );

  let daysAbroad = 0;
  for (const t of finishedInWindow) {
    const start = t.details?.startDate;
    const end = t.details?.endDate;
    if (start && end) {
      const s = new Date(`${start}T00:00:00`).valueOf();
      const e = new Date(`${end}T00:00:00`).valueOf();
      daysAbroad += Math.max(1, Math.round((e - s) / 86_400_000) + 1);
    }
  }

  const destinations = finishedInWindow.map((t) => t.title);

  const allFinished = tripItems.filter((t) => t.status === "finished");
  const allCountries = new Set(
    allFinished.map((t) => t.details?.country).filter(Boolean),
  );

  return {
    tripsPlanned: planned,
    tripsFinished: finished,
    travelSpent: spent,
    travelSpentCurrency: spentCurrency,
    travelCountries: countriesInWindow.size,
    travelDaysAbroad: daysAbroad,
    travelDestinations: destinations,
    travelAllTimeCountries: allCountries.size,
  };
}

// ─── Vault stats helper (Vault Round 3) ─────────────

function computeVaultStats(items, inWindow, startDay, endDay) {
  const vaultItems = items.filter(
    (i) => i.section === "vault" && !i.isArchived && i.type !== "external",
  );

  // Items added in window
  const added = vaultItems.filter((i) => inWindow(i.createdAt)).length;

  // Items expiring in window (expiration date falls within the window)
  const expiringInWindow = vaultItems.filter((i) => {
    const d = i.details ?? {};
    const expDate = d.expirationDate ?? d.warrantyEndDate ?? d.renewalDate;
    return expDate && expDate >= startDay && expDate < endDay;
  }).length;

  // Currently expired (snapshot)
  const currentlyExpired = vaultItems.filter((i) => {
    const d = i.details ?? {};
    const expDate = d.expirationDate ?? d.warrantyEndDate ?? d.renewalDate;
    if (!expDate) return false;
    return new Date(`${expDate}T00:00:00`) < new Date();
  }).length;

  // Currently expiring soon (≤60 days)
  const expiringSoon = vaultItems.filter((i) => {
    const d = i.details ?? {};
    const expDate = d.expirationDate ?? d.warrantyEndDate ?? d.renewalDate;
    if (!expDate) return false;
    const now = new Date();
    const exp = new Date(`${expDate}T00:00:00`);
    const diffDays = Math.round((exp.valueOf() - now.valueOf()) / 86_400_000);
    return diffDays >= 0 && diffDays <= 60;
  }).length;

  return {
    vaultAdded: added,
    vaultExpiringInWindow: expiringInWindow,
    vaultCurrentlyExpired: currentlyExpired,
    vaultExpiringSoon: expiringSoon,
    vaultTotal: vaultItems.length,
  };
}
// Compute the Monday-Sunday week window for the given date (default: today)
function weekWindow(fromDate = new Date()) {
  const d = new Date(fromDate);
  const day = d.getDay(); // 0=Sun, 1=Mon
  const daysBackToMonday = day === 0 ? 6 : day - 1;
  const start = new Date(d);
  start.setDate(d.getDate() - daysBackToMonday);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  return {
    start,
    end,
    weekOf: start.toISOString().slice(0, 10),
  };
}

// ─── Media stats helper (shared by weekly/monthly) ─────────────

function computeMediaStats(items, inWindow) {
  const finished = items.filter(
    (i) =>
      i.section === "media" &&
      i.status === "finished" &&
      inWindow(i.updatedAt),
  );

  const byType = new Map();
  for (const m of finished) {
    const t = m.details?.mediaType ?? m.type ?? "other";
    byType.set(t, (byType.get(t) ?? 0) + 1);
  }

  const breakdown = [...byType.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);

  return {
    mediaFinished: finished.length,
    mediaBreakdown: breakdown,
  };
}

export function computeWeeklyDigest(items, checkins, fromDate = new Date()) {
  const { start, end, weekOf } = weekWindow(fromDate);
  const startIso = start.toISOString();
  const endIso = end.toISOString();

  const inWindow = (iso) => iso >= startIso && iso < endIso;

  // Tasks
  const tasks = items.filter((i) => i.section === "plan" && i.type === "task");
  const tasksCompleted = tasks.filter(
    (t) => isComplete(t) && inWindow(t.updatedAt),
  ).length;
  const tasksAdded = tasks.filter((t) => inWindow(t.createdAt)).length;

  // Habit check-ins
  const startDay = start.toISOString().slice(0, 10);
  const endDay = end.toISOString().slice(0, 10);
  const weekCheckins = checkins.filter(
    (c) => c.checkedDate >= startDay && c.checkedDate < endDay,
  );
  const habitCheckinsCount = weekCheckins.length;

  // Top habit
  const habitCounts = new Map();
  for (const c of weekCheckins) {
    habitCounts.set(c.habitId, (habitCounts.get(c.habitId) ?? 0) + 1);
  }
  let topHabit = null;
  if (habitCounts.size > 0) {
    const [topId, topCount] = [...habitCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const habit = items.find((i) => i.id === topId);
    if (habit) topHabit = { title: habit.title, count: topCount };
  }

  // Finance
  const transactions = items.filter(
    (i) =>
      i.section === "finance" &&
      (i.type === "income" || i.type === "expense") &&
      inWindow(i.createdAt),
  );
  const moneyEarned = transactions
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);
  const moneySpent = transactions
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);
  const currency = transactions[0]?.currency ?? "USD";

  // Items created this week (any section)
  const created = items.filter((i) => inWindow(i.createdAt));
  const itemsCreated = created.length;

  // Reflections + mood
  const reflections = items.filter(
    (i) => i.section === "reflection" && inWindow(i.createdAt),
  );
  const reflectionsWritten = reflections.length;
  const moods = reflections
    .map((r) => r.details?.mood)
    .filter((m) => typeof m === "number");
  const moodAverage = moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : null;

  // Section breakdown
  const sectionCounts = new Map();
  for (const item of created) {
    sectionCounts.set(item.section, (sectionCounts.get(item.section) ?? 0) + 1);
  }
  const entriesBySection = [...sectionCounts.entries()]
    .map(([section, count]) => ({ section, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const weekOfLabel = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(start);

    // Media (Round 6)
  const mediaStats = computeMediaStats(items, inWindow);

      // Grow (Round 7)
  const growStats = computeGrowStats(items, inWindow, startDay, endDay);
    // Hobbies (Round 4 — Hobbies)
  const hobbyStats = computeHobbyStats(items, inWindow, startDay, endDay);

    const peopleStats = computePeopleStats(items, inWindow, startDay, endDay);
  const wishlistStats = computeWishlistStats(items, inWindow, startDay, endDay);
  const travelStats = computeTravelStats(items, inWindow, startDay, endDay);
    const vaultStats = computeVaultStats(items, inWindow, startDay, endDay);
  return {
    weekOf,
    weekOfLabel,
    tasksCompleted,
    tasksAdded,
    habitCheckins: habitCheckinsCount,
    topHabit,
    moneySpent,
    moneyEarned,
    currency,
    itemsCreated,
    reflectionsWritten,
    moodAverage,
    entriesBySection,
    ...mediaStats,
    ...growStats,
    ...hobbyStats,
     ...peopleStats,
      ...wishlistStats,
       ...travelStats,
        ...vaultStats,
  };
}

// ─── Monthly digest ─────────────────

function monthWindow(fromDate = new Date()) {
  const start = new Date(fromDate.getFullYear(), fromDate.getMonth(), 1);
  const end = new Date(fromDate.getFullYear(), fromDate.getMonth() + 1, 1);
  return {
    start,
    end,
    monthOf: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`,
  };
}

export function computeMonthlyDigest(items, checkins, fromDate = new Date()) {
  const { start, end, monthOf } = monthWindow(fromDate);
  const startIso = start.toISOString();
  const endIso = end.toISOString();
  const startDay = start.toISOString().slice(0, 10);
  const endDay = end.toISOString().slice(0, 10);

  const inWindow = (iso) => iso >= startIso && iso < endIso;

  const tasks = items.filter((i) => i.section === "plan" && i.type === "task");
  const tasksCompleted = tasks.filter(
    (t) => isComplete(t) && inWindow(t.updatedAt),
  ).length;
  const tasksAdded = tasks.filter((t) => inWindow(t.createdAt)).length;

  const monthCheckins = checkins.filter(
    (c) => c.checkedDate >= startDay && c.checkedDate < endDay,
  );

  // Most consistent habit for the month
  const habitCounts = new Map();
  for (const c of monthCheckins) {
    habitCounts.set(c.habitId, (habitCounts.get(c.habitId) ?? 0) + 1);
  }
  let topHabit = null;
  if (habitCounts.size > 0) {
    const [topId, topCount] = [...habitCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const habit = items.find((i) => i.id === topId);
    if (habit) topHabit = { title: habit.title, count: topCount };
  }

  const transactions = items.filter(
    (i) =>
      i.section === "finance" &&
      (i.type === "income" || i.type === "expense") &&
      inWindow(i.createdAt),
  );
  const moneyEarned = transactions
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);
  const moneySpent = transactions
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);
  const currency = transactions[0]?.currency ?? "USD";

  // Top expense category
  const catTotals = new Map();
  for (const t of transactions.filter((t) => t.type === "expense")) {
    const cat = t.details?.category ?? "other";
    catTotals.set(cat, (catTotals.get(cat) ?? 0) + Number(t.amount ?? 0));
  }
  let topCategory = null;
  if (catTotals.size > 0) {
    const [name, total] = [...catTotals.entries()].sort((a, b) => b[1] - a[1])[0];
    topCategory = { name, total };
  }

  const created = items.filter((i) => inWindow(i.createdAt));
  const itemsCreated = created.length;

  const reflections = items.filter(
    (i) => i.section === "reflection" && inWindow(i.createdAt),
  );
  const reflectionsWritten = reflections.length;

  const sectionCounts = new Map();
  for (const item of created) {
    sectionCounts.set(item.section, (sectionCounts.get(item.section) ?? 0) + 1);
  }
  const entriesBySection = [...sectionCounts.entries()]
    .map(([section, count]) => ({ section, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(start);

    const mediaStats = computeMediaStats(items, inWindow);
    const growStats = computeGrowStats(items, inWindow, startDay, endDay);
      const hobbyStats = computeHobbyStats(items, inWindow, startDay, endDay);

        const peopleStats = computePeopleStats(items, inWindow, startDay, endDay);
          const wishlistStats = computeWishlistStats(items, inWindow, startDay, endDay);
          const travelStats = computeTravelStats(items, inWindow, startDay, endDay);
            const vaultStats = computeVaultStats(items, inWindow, startDay, endDay);
  return {
    monthOf,
    monthLabel,
    tasksCompleted,
    tasksAdded,
    habitCheckins: monthCheckins.length,
    topHabit,
    moneySpent,
    moneyEarned,
    currency,
    topCategory,
    itemsCreated,
    reflectionsWritten,
    entriesBySection,
    ...mediaStats,
    ...growStats,
    ...hobbyStats,
    ...peopleStats,
     ...wishlistStats,
     ...travelStats,
      ...vaultStats,
  };
}

// ─── Yearly digest ─────────────────

export function computeYearlyDigest(items, checkins, fromDate = new Date()) {
  const year = fromDate.getFullYear();
  const start = new Date(year, 0, 1);
  const end = new Date(year + 1, 0, 1);
  const startIso = start.toISOString();
  const endIso = end.toISOString();
  const startDay = start.toISOString().slice(0, 10);
  const endDay = end.toISOString().slice(0, 10);

  const inWindow = (iso) => iso >= startIso && iso < endIso;

  const tasks = items.filter((i) => i.section === "plan" && i.type === "task");
  const tasksCompleted = tasks.filter(
    (t) => isComplete(t) && inWindow(t.updatedAt),
  ).length;

  const yearCheckins = checkins.filter(
    (c) => c.checkedDate >= startDay && c.checkedDate < endDay,
  );

  const habitCounts = new Map();
  for (const c of yearCheckins) {
    habitCounts.set(c.habitId, (habitCounts.get(c.habitId) ?? 0) + 1);
  }
  const topHabits = [...habitCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([habitId, count]) => {
      const habit = items.find((i) => i.id === habitId);
      return { title: habit?.title ?? "Unknown", count };
    });

  const created = items.filter((i) => inWindow(i.createdAt));
  const itemsCreated = created.length;

  const transactions = items.filter(
    (i) =>
      i.section === "finance" &&
      (i.type === "income" || i.type === "expense") &&
      inWindow(i.createdAt),
  );
  const moneyEarned = transactions
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);
  const moneySpent = transactions
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);
  const currency = transactions[0]?.currency ?? "USD";

  const trips = items.filter(
    (i) => i.section === "travel" && i.type === "trip" && inWindow(i.createdAt),
  );

    const mediaStats = computeMediaStats(items, inWindow);
    const growStats = computeGrowStats(items, inWindow, startDay, endDay);
      const hobbyStats = computeHobbyStats(items, inWindow, startDay, endDay);
        const peopleStats = computePeopleStats(items, inWindow, startDay, endDay);
  const wishlistStats = computeWishlistStats(items, inWindow, startDay, endDay);
  const travelStats = computeTravelStats(items, inWindow, startDay, endDay);
    const vaultStats = computeVaultStats(items, inWindow, startDay, endDay);
  return {
    year,
    tasksCompleted,
    habitCheckins: yearCheckins.length,
    topHabits,
    itemsCreated,
    moneySpent,
    moneyEarned,
    currency,
    tripsCount: trips.length,
    ...mediaStats,
    ...growStats,
    ...hobbyStats,
    ...peopleStats,
     ...wishlistStats,
      ...travelStats,
      ...vaultStats,
  };
}