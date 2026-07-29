// Small date utility helpers used by backend routes

export function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function dateDistance(value) {
  if (!value) return null;
  const from = new Date(`${todayISO()}T00:00:00`).valueOf();
  const to = new Date(`${value}T00:00:00`).valueOf();
  return Math.round((to - from) / 86_400_000);
}

// How many days until this year's birthday (or next year's if already passed)
export function daysToNextBirthday(birthdayIso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthdayIso);
  if (!match) return null;
  const month = Number(match[2]);
  const day = Number(match[3]);
  const today = new Date();
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const thisYear = new Date(today.getFullYear(), month - 1, day);
  const nextDate =
    thisYear >= startOfToday
      ? thisYear
      : new Date(today.getFullYear() + 1, month - 1, day);
  return Math.round(
    (nextDate.valueOf() - startOfToday.valueOf()) / 86_400_000,
  );
}