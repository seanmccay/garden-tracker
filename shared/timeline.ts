import type { Crop } from "./catalog";
import { chicagoParts } from "./time";

export type BarKind = "indoor" | "direct" | "transplant";

export type PlantBar = {
  kind: BarKind;
  left: number;
  width: number;
};

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

type Edge = { month: number; day: number };

function edge(raw: string, role: "start" | "end"): Edge | null {
  const text = raw.trim().toLowerCase();
  const mid = text.startsWith("mid-") || text.startsWith("mid ");
  const early = text.startsWith("early ");
  const name = text.replace(/^(mid-|mid |early )/, "").slice(0, 3);
  const month = MONTHS.indexOf(name);
  if (month < 0) return null;
  const last = DAYS[month];
  const day = mid ? 15 : early ? (role === "start" ? 1 : 10) : role === "start" ? 1 : last;
  return { month, day };
}

function range(text: string): { start: number; end: number } | null {
  const parts = text.split("–");
  if (parts.length !== 2) return null;
  const start = edge(parts[0], "start");
  const end = edge(parts[1], "end");
  if (!start || !end) return null;
  const from = start.month + (start.day - 1) / DAYS[start.month];
  const to = end.month + end.day / DAYS[end.month];
  if (to <= from) return null;
  return { start: from, end: to };
}

export type CalendarWindow = {
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
};

export function calendarWindows(text: string): CalendarWindow[] {
  const found: CalendarWindow[] = [];
  for (const part of text.split(";")) {
    const piece = part.split(",")[0] ?? "";
    const bits = piece.split("–");
    if (bits.length !== 2) continue;
    const start = edge(bits[0] ?? "", "start");
    const end = edge(bits[1] ?? "", "end");
    if (!start || !end) continue;
    found.push({
      startMonth: start.month + 1,
      startDay: start.day,
      endMonth: end.month + 1,
      endDay: end.day,
    });
  }
  return found;
}

function windows(text: string): { start: number; end: number }[] {
  return text
    .split(";")
    .map((part) => range(part))
    .filter((item): item is { start: number; end: number } => item !== null);
}

function plantKind(crop: Crop): BarKind {
  const where = crop.startWhere.toLowerCase();
  if (where.includes("direct sow")) return "direct";
  return "transplant";
}

function bar(kind: BarKind, start: number, end: number): PlantBar {
  return {
    kind,
    left: Math.round((start / 12) * 1000) / 10,
    width: Math.round(((end - start) / 12) * 1000) / 10,
  };
}

export function plantingBars(crop: Crop): PlantBar[] {
  const bars: PlantBar[] = [];
  if (crop.startSeeds.toLowerCase().includes("indoor")) {
    for (const window of windows(crop.startSeeds)) bars.push(bar("indoor", window.start, window.end));
  }
  const kind = plantKind(crop);
  for (const window of windows(crop.plantOut)) bars.push(bar(kind, window.start, window.end));
  return bars;
}

export function undatedWindow(crop: Crop): string {
  return plantingBars(crop).length === 0 ? crop.plantOut : "";
}

const MONTH_NUMBER: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export function monthCovers(lead: string): number[] {
  const [from, to] = lead.split("–").map((part) => MONTH_NUMBER[part.trim().toLowerCase()] ?? 0);
  const end = to || from;
  if (!from || !end) return [];
  const covers: number[] = [];
  let month = from;
  while (covers.length < 12) {
    covers.push(month);
    if (month === end) break;
    month = month === 12 ? 1 : month + 1;
  }
  return covers;
}

export function todayPercent(now: number): number {
  const parts = chicagoParts(now);
  const month = parts.month - 1;
  const at = month + (parts.day - 0.5) / DAYS[month];
  return Math.round((at / 12) * 1000) / 10;
}
