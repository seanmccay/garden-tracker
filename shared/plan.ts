import type { Crop } from "./catalog";
import { calendarWindows } from "./timeline";
import { chicagoParts, chicagoTime, dayStart } from "./time";

export type StartMethod = "indoor" | "direct" | "transplant";

export type PlanCrop = Pick<Crop, "slug" | "name" | "startSeeds" | "plantOut" | "startWhere" | "soilTemp" | "tip"> & {
  depth?: string | null;
  germTemp?: string | null;
  daysToGerminate?: number | null;
  weeksIndoors?: string | null;
};

export type PlanPacket = {
  id: string;
  cropSlug: string;
  variety?: string | null;
  status: string;
};

export type StartPlan = {
  packetId: string;
  cropSlug: string;
  cropName: string;
  variety: string | null;
  status: string;
  method: StartMethod;
  startAt: number | null;
  window: string | null;
  depth: string | null;
  germTemp: string | null;
  daysToGerminate: number | null;
  weeksIndoors: string | null;
  soilTemp: string;
  missing: string[];
  steps: string[];
};

const METHOD_LABEL: Record<StartMethod, string> = {
  indoor: "Start indoors",
  direct: "Direct sow",
  transplant: "Set out a transplant",
};

export function startMethod(crop: Pick<PlanCrop, "startSeeds" | "startWhere">): StartMethod {
  const seeds = crop.startSeeds.toLowerCase();
  const where = crop.startWhere.toLowerCase();
  if (seeds.includes("don't start") || where.includes("buy")) return "transplant";
  if (seeds.includes("optional") && where.includes("direct")) return "direct";
  if (seeds.includes("indoor") || where.startsWith("indoors")) return "indoor";
  return "direct";
}

function windowEnd(year: number, month: number, day: number): number {
  return chicagoTime(year, month, day, 23, 59, 59);
}

export function nextWindowStart(text: string, now: number): { at: number; window: string } | null {
  const windows = calendarWindows(text);
  if (windows.length === 0) return null;
  const today = dayStart(now);
  const year = chicagoParts(now).year;
  const candidates: { at: number; window: string }[] = [];
  for (const window of windows) {
    const label = `${window.startMonth}/${window.startDay}–${window.endMonth}/${window.endDay}`;
    for (const y of [year, year + 1]) {
      const start = chicagoTime(y, window.startMonth, window.startDay);
      let end = windowEnd(y, window.endMonth, window.endDay);
      if (end < start) end = windowEnd(y + 1, window.endMonth, window.endDay);
      if (today <= end) {
        candidates.push({ at: today < start ? start : today, window: label });
        break;
      }
    }
  }
  candidates.sort((a, b) => a.at - b.at);
  return candidates[0] ?? null;
}

function blank(value: string | number | null | undefined): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string" && value.trim() === "") return true;
  return false;
}

export function planPacket(packet: PlanPacket, crop: PlanCrop | undefined, now: number): StartPlan | null {
  if (!crop) return null;
  if (packet.status !== "in_stock" && packet.status !== "low") return null;
  const method = startMethod(crop);
  const source = method === "indoor" ? crop.startSeeds : crop.plantOut;
  const next = nextWindowStart(source, now);
  const depth = blank(crop.depth) ? null : String(crop.depth);
  const germTemp = blank(crop.germTemp) ? null : String(crop.germTemp);
  const days = blank(crop.daysToGerminate) ? null : Number(crop.daysToGerminate);
  const weeks = blank(crop.weeksIndoors) ? null : String(crop.weeksIndoors);
  const missing: string[] = [];
  if (depth === null) missing.push("depth");
  if (germTemp === null) missing.push("germTemp");
  if (days === null) missing.push("daysToGerminate");
  if (method === "indoor" && weeks === null) missing.push("weeksIndoors");
  const steps = [
    `${METHOD_LABEL[method]}. ${crop.startWhere}`,
    next ? `Next start uses the window in “${source}”.` : `No dated window in “${source}”.`,
    `Plant out: ${crop.plantOut}.`,
    crop.soilTemp.trim() === "" ? "Soil temperature is not filled in." : `Soil temperature on the crop row: ${crop.soilTemp}.`,
    depth === null ? "Sowing depth is not filled in." : `Sow ${depth} deep.`,
    germTemp === null ? "Germination temperature is not filled in." : `Germination temperature: ${germTemp}.`,
    days === null ? "Days to germinate is not filled in." : `About ${days} days to germinate.`,
  ];
  if (method === "indoor") {
    steps.push(weeks === null ? "Weeks indoors before transplant is not filled in." : `Keep them indoors about ${weeks} weeks, then transplant.`);
  } else if (weeks !== null) {
    steps.push(`An indoor start of about ${weeks} weeks is optional.`);
  }
  if (crop.tip.trim() !== "") steps.push(crop.tip);
  return {
    packetId: packet.id,
    cropSlug: crop.slug,
    cropName: crop.name,
    variety: packet.variety?.trim() ? packet.variety : null,
    status: packet.status,
    method,
    startAt: next?.at ?? null,
    window: next?.window ?? null,
    depth,
    germTemp,
    daysToGerminate: days,
    weeksIndoors: weeks,
    soilTemp: crop.soilTemp,
    missing,
    steps,
  };
}

export function planPackets(packets: PlanPacket[], crops: PlanCrop[], now: number): StartPlan[] {
  const bySlug = new Map(crops.map((crop) => [crop.slug, crop]));
  return packets
    .map((packet) => planPacket(packet, bySlug.get(packet.cropSlug), now))
    .filter((item): item is StartPlan => item !== null)
    .sort((a, b) => (a.startAt ?? Number.MAX_SAFE_INTEGER) - (b.startAt ?? Number.MAX_SAFE_INTEGER) || a.cropName.localeCompare(b.cropName));
}

export function upcomingStarts(plans: StartPlan[], now: number): StartPlan[] {
  const today = dayStart(now);
  const horizon = today + 14 * 24 * 60 * 60 * 1000;
  return plans.filter((plan) => plan.startAt !== null && plan.startAt >= today && plan.startAt < horizon);
}
