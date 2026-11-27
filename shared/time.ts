const CHICAGO = "America/Chicago";
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export type Ymd = { year: number; month: number; day: number };

export type ChicagoParts = Ymd & {
  hour: number;
  minute: number;
  second: number;
  weekday: number;
};

const WEEKDAY_INDEX: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

export function chicagoParts(ms: number): ChicagoParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: CHICAGO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  });
  const bag: Record<string, string> = {};
  for (const part of fmt.formatToParts(new Date(ms))) {
    if (part.type !== "literal") bag[part.type] = part.value;
  }
  const hour = Number(bag.hour);
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour: hour === 24 ? 0 : hour,
    minute: Number(bag.minute),
    second: Number(bag.second),
    weekday: WEEKDAY_INDEX[bag.weekday] ?? 0,
  };
}

function offsetMs(ms: number): number {
  const parts = chicagoParts(ms);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return asUtc - ms;
}

export function chicagoTime(year: number, month: number, day: number, hour = 0, minute = 0, second = 0): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute, second);
  const first = guess - offsetMs(guess);
  return guess - offsetMs(first);
}

export function addCalendarDays(ymd: Ymd, days: number): Ymd {
  const utc = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day + days));
  return { year: utc.getUTCFullYear(), month: utc.getUTCMonth() + 1, day: utc.getUTCDate() };
}

export function dayStart(ms: number): number {
  const parts = chicagoParts(ms);
  return chicagoTime(parts.year, parts.month, parts.day);
}

export function dayEnd(ms: number): number {
  const next = addCalendarDays(chicagoParts(ms), 1);
  return chicagoTime(next.year, next.month, next.day) - 1;
}

export function weekBounds(ms: number): { weekStart: number; weekEnd: number } {
  const parts = chicagoParts(ms);
  const monday = addCalendarDays(parts, -parts.weekday);
  const nextMonday = addCalendarDays(monday, 7);
  return {
    weekStart: chicagoTime(monday.year, monday.month, monday.day),
    weekEnd: chicagoTime(nextMonday.year, nextMonday.month, nextMonday.day) - 1,
  };
}

export function sameDay(a: number, b: number): boolean {
  const left = chicagoParts(a);
  const right = chicagoParts(b);
  return left.year === right.year && left.month === right.month && left.day === right.day;
}

export function inShadeSeason(ms: number): boolean {
  const parts = chicagoParts(ms);
  const key = parts.month * 100 + parts.day;
  return key >= 321 && key <= 930;
}

export function shadeWindow(ms: number): { start: number; end: number } {
  const year = chicagoParts(ms).year;
  return { start: chicagoTime(year, 3, 21), end: chicagoTime(year, 10, 1) - 1 };
}

export function weekSubtitle(weekStart: number, weekEnd: number): string {
  const start = chicagoParts(weekStart);
  const end = chicagoParts(weekEnd);
  if (start.year === end.year && start.month === end.month) {
    return `${MONTHS[start.month - 1]} ${start.day}–${end.day}`;
  }
  return `${MONTHS[start.month - 1]} ${start.day}–${MONTHS[end.month - 1]} ${end.day}`;
}

export function dueLabel(dueAt: number, now: number): string {
  if (sameDay(dueAt, now)) return "Today";
  const tomorrow = addCalendarDays(chicagoParts(now), 1);
  const due = chicagoParts(dueAt);
  if (due.year === tomorrow.year && due.month === tomorrow.month && due.day === tomorrow.day) return "Tomorrow";
  return WEEKDAYS[chicagoParts(dueAt).weekday];
}

export function monthDay(ms: number): string {
  const parts = chicagoParts(ms);
  return `${MONTHS[parts.month - 1]} ${parts.day}`;
}
