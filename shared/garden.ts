import { CHECKLIST, CROPS, MONTHS, REMINDERS, RULES, SITE, type Crop, type Reminder, type Rule, type Season } from "./catalog";
import { monthCovers, plantingBars, todayPercent, undatedWindow, type PlantBar } from "./timeline";
import { chicagoParts, chicagoTime, dayEnd, dayStart, dueLabel, inShadeSeason, monthDay, sameDay, shadeWindow, weekBounds, weekSubtitle } from "./time";

export type TaskType =
  | "unzip"
  | "shade"
  | "frost_zip"
  | "sow"
  | "transplant"
  | "water"
  | "harden"
  | "harvest"
  | "log_temp"
  | "other";

export type TaskStatus = "open" | "done" | "skipped";
export type TaskSource = "user" | "sprout" | "system";
export type CueKey = "unzip" | "shade" | "frostZip";
export type CueState = "due" | "done" | "na";
export type PacketStatus = "in_stock" | "low" | "empty" | "used";
export type TrayLocation = "indoor" | "greenhouse" | "outdoor";
export type TrayStatus = "sown" | "germinating" | "hardening" | "ready" | "transplanted" | "failed";

export type PlainTask = {
  id: string;
  type: TaskType;
  title: string;
  dueAt: number;
  cropSlug: string | null;
  trayId: string | null;
  packetId: string | null;
  status: TaskStatus;
  source: TaskSource;
  notes: string | null;
  tempF: number | null;
  completedAt: number | null;
};

export type Cue = {
  state: CueState;
  title: string;
  detail: string | null;
  taskId: string | null;
};

export type HttpWeek = {
  weekStart: number;
  weekEnd: number;
  cues: {
    unzip: Cue;
    shade: Cue;
    frostZip: Cue;
    lastTempF: number | null;
    lastTempAt: number | null;
  };
  today: PlainTask[];
  upcoming: PlainTask[];
};

export type CueView = {
  key: CueKey;
  state: CueState;
  title: string;
  detail: string;
  taskId: string;
  visible: boolean;
};

export type TaskView = {
  id: string;
  title: string;
  subtitle: string;
  dueLabel: string;
  status: TaskStatus;
};

export type WeekView = {
  subtitle: string;
  tempLabel: string;
  tempHint: string;
  canLog: boolean;
  cues: CueView[];
  today: TaskView[];
  upcoming: TaskView[];
  weatherLine: string;
};

export type PacketView = {
  id: string;
  cropSlug: string;
  cropName: string;
  title: string;
  subtitle: string;
  status: PacketStatus;
  statusLabel: string;
  quantity: number;
  variety: string;
  notes: string;
};

export type TrayView = {
  id: string;
  name: string;
  cropSlug: string;
  cropName: string;
  location: TrayLocation;
  locationLabel: string;
  status: TrayStatus;
  statusLabel: string;
  cellCount: number;
  sproutedCount: number;
  plantedLabel: string;
  notes: string;
};

export type CropView = {
  slug: string;
  name: string;
  kind: Crop["kind"];
  seasons: Season[];
  seasonLabel: string;
  startSeeds: string;
  plantOut: string;
  startWhere: string;
  soilTemp: string;
  tip: string;
  bars: PlantBar[];
  undated: string;
};

export type CheckView = {
  key: string;
  title: string;
  done: boolean;
  sort: number;
};

export type MonthView = {
  lead: string;
  title: string;
  detail: string;
  covers: number[];
};

export type GuideView = {
  site: string;
  checklist: CheckView[];
  rules: Rule[];
  crops: CropView[];
  months: MonthView[];
  today: number;
  month: number;
};

export type SupplyView = {
  id: string;
  title: string;
  detail: string;
  status: string;
};

export type Snapshot = {
  week: WeekView;
  packets: PacketView[];
  trays: TrayView[];
  guide: GuideView;
  supplies: SupplyView[];
};

export type DesiredTask = {
  type: "unzip" | "shade" | "sow" | "transplant";
  title: string;
  dueAt: number;
  cropSlug: string | null;
};

const UNZIP = { title: "Unzip the pop-up", detail: "Open doors and vents before the sun is high." };
const SHADE = { title: "Shade cloth on", detail: "Late March–September: 40% cloth on the roof and west side." };
const FROST = { title: "Zip for frost", detail: "Zip it on frost nights or cold, wet days." };

const STRIP = new Set<TaskType>(["unzip", "shade", "frost_zip", "log_temp"]);

const SEASON_LABEL: Record<Season, string> = {
  earlySpring: "Winter–early spring",
  spring: "Spring",
  fall: "Late summer–fall",
};

const PACKET_LABEL: Record<PacketStatus, string> = {
  in_stock: "In stock",
  low: "Low",
  empty: "Empty",
  used: "Used",
};

const TRAY_LABEL: Record<TrayStatus, string> = {
  sown: "Sown",
  germinating: "Germinating",
  hardening: "Hardening",
  ready: "Ready",
  transplanted: "Transplanted",
  failed: "Failed",
};

const LOCATION_LABEL: Record<TrayLocation, string> = {
  indoor: "Indoors",
  greenhouse: "Pop-up",
  outdoor: "Outside",
};

export const PACKET_STATUSES: PacketStatus[] = ["in_stock", "low", "empty", "used"];
export const TRAY_LOCATIONS: TrayLocation[] = ["indoor", "greenhouse", "outdoor"];
export const TRAY_STATUSES: TrayStatus[] = ["sown", "germinating", "hardening", "ready", "transplanted", "failed"];
export const TASK_STATUSES: TaskStatus[] = ["open", "done", "skipped"];
export const TASK_TYPES: TaskType[] = ["unzip", "shade", "frost_zip", "sow", "transplant", "water", "harden", "harvest", "log_temp", "other"];

export function isPacketStatus(value: string): value is PacketStatus {
  return (PACKET_STATUSES as string[]).includes(value);
}

export function isTrayLocation(value: string): value is TrayLocation {
  return (TRAY_LOCATIONS as string[]).includes(value);
}

export function isTrayStatus(value: string): value is TrayStatus {
  return (TRAY_STATUSES as string[]).includes(value);
}

export function isTaskStatus(value: string): value is TaskStatus {
  return (TASK_STATUSES as string[]).includes(value);
}

export function isTaskType(value: string): value is TaskType {
  return (TASK_TYPES as string[]).includes(value);
}

export function cueTaskType(key: CueKey): "unzip" | "shade" | "frost_zip" {
  switch (key) {
    case "unzip":
      return "unzip";
    case "shade":
      return "shade";
    case "frostZip":
      return "frost_zip";
    default: {
      const unexpected: never = key;
      return unexpected;
    }
  }
}

export function isCueKey(value: string): value is CueKey {
  return value === "unzip" || value === "shade" || value === "frostZip";
}

function byDue(a: PlainTask, b: PlainTask): number {
  return a.dueAt - b.dueAt || a.title.localeCompare(b.title);
}

function cropName(slug: string | null): string {
  if (!slug) return "";
  return CROPS.find((crop) => crop.slug === slug)?.name ?? "";
}

export function tempHint(tempF: number): string {
  if (tempF >= 100) return "Move trays out.";
  if (tempF >= 85) return "Add shade, open more.";
  return "";
}

export function deriveCues(tasks: PlainTask[], now: number): HttpWeek["cues"] {
  const todayStart = dayStart(now);
  const todayEnd = dayEnd(now);
  const unzipTask = tasks
    .filter((task) => task.type === "unzip" && task.dueAt >= todayStart && task.dueAt <= todayEnd)
    .sort(byDue)[0];
  const unzip: Cue = unzipTask
    ? { state: unzipTask.status === "done" ? "done" : "due", title: UNZIP.title, detail: UNZIP.detail, taskId: unzipTask.id }
    : { state: "due", title: UNZIP.title, detail: UNZIP.detail, taskId: null };

  const window = shadeWindow(now);
  const shadeTasks = tasks.filter((task) => task.type === "shade" && task.dueAt >= window.start && task.dueAt <= window.end);
  const shadeTask = shadeTasks.find((task) => task.status === "done") ?? shadeTasks.find((task) => task.status !== "done");
  const shade: Cue = inShadeSeason(now)
    ? shadeTask
      ? { state: shadeTask.status === "done" ? "done" : "due", title: SHADE.title, detail: SHADE.detail, taskId: shadeTask.id }
      : { state: "due", title: SHADE.title, detail: SHADE.detail, taskId: null }
    : { state: "na", title: SHADE.title, detail: null, taskId: null };

  const frostOpen = tasks.filter((task) => task.type === "frost_zip" && task.status === "open").sort(byDue)[0];
  const frostDoneToday = tasks
    .filter((task) => task.type === "frost_zip" && task.status === "done" && task.dueAt >= todayStart && task.dueAt <= todayEnd)
    .sort((a, b) => b.dueAt - a.dueAt)[0];
  const frostTask = frostOpen ?? frostDoneToday;
  const frostZip: Cue = frostTask
    ? { state: frostTask.status === "done" ? "done" : "due", title: FROST.title, detail: FROST.detail, taskId: frostTask.id }
    : { state: "na", title: FROST.title, detail: null, taskId: null };

  const yesterday = chicagoTime(
    addParts(now, -1).year,
    addParts(now, -1).month,
    addParts(now, -1).day,
  );
  const latest = tasks
    .filter((task) => task.type === "log_temp" && task.tempF !== null && task.dueAt >= yesterday && task.dueAt <= todayEnd)
    .sort((a, b) => b.dueAt - a.dueAt)[0];

  return {
    unzip,
    shade,
    frostZip,
    lastTempF: latest?.tempF ?? null,
    lastTempAt: latest ? latest.dueAt : null,
  };
}

function addParts(now: number, days: number) {
  const parts = chicagoParts(now);
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1, day: shifted.getUTCDate() };
}

export function httpWeek(tasks: PlainTask[], now: number, from?: number, to?: number): HttpWeek {
  const bounds = weekBounds(now);
  const weekStart = from ?? bounds.weekStart;
  const weekEnd = to ?? bounds.weekEnd;
  const endToday = dayEnd(now);
  const inRange = tasks.filter((task) => task.dueAt >= weekStart && task.dueAt <= weekEnd);
  return {
    weekStart,
    weekEnd,
    cues: deriveCues(tasks, now),
    today: inRange.filter((task) => task.dueAt <= endToday).sort(byDue),
    upcoming: inRange.filter((task) => task.dueAt > endToday).sort(byDue),
  };
}

function taskView(task: PlainTask, now: number): TaskView {
  return {
    id: task.id,
    title: task.title,
    subtitle: cropName(task.cropSlug),
    dueLabel: dueLabel(task.dueAt, now),
    status: task.status,
  };
}

function cueView(key: CueKey, cue: Cue): CueView {
  return {
    key,
    state: cue.state,
    title: cue.title,
    detail: cue.detail ?? "",
    taskId: cue.taskId ?? "",
    visible: cue.state !== "na",
  };
}

export function appWeek(tasks: PlainTask[], now: number): WeekView {
  const http = httpWeek(tasks, now);
  const endToday = dayEnd(now);
  const bounds = weekBounds(now);
  const rows = tasks.filter(
    (task) => task.dueAt >= bounds.weekStart && task.dueAt <= bounds.weekEnd && !STRIP.has(task.type),
  );
  const tempF = http.cues.lastTempF;
  const tempAt = http.cues.lastTempAt;
  const when = tempAt === null ? "" : sameDay(tempAt, now) ? "this morning" : "yesterday";
  return {
    subtitle: weekSubtitle(bounds.weekStart, bounds.weekEnd),
    tempLabel: tempF === null ? "" : `Tray temp: ${tempF}°F · ${when}`,
    tempHint: tempF === null ? "" : tempHint(tempF),
    canLog: tempF === null,
    cues: [cueView("unzip", http.cues.unzip), cueView("shade", http.cues.shade), cueView("frostZip", http.cues.frostZip)],
    today: rows.filter((task) => task.dueAt <= endToday).sort(byDue).map((task) => taskView(task, now)),
    upcoming: rows.filter((task) => task.dueAt > endToday).sort(byDue).map((task) => taskView(task, now)),
    weatherLine: "",
  };
}

export function desiredSystemTasks(now: number, reminders: Reminder[] = REMINDERS): DesiredTask[] {
  const desired: DesiredTask[] = [
    { type: "unzip", title: UNZIP.title, dueAt: dayStart(now), cropSlug: null },
  ];
  if (inShadeSeason(now)) {
    desired.push({ type: "shade", title: SHADE.title, dueAt: shadeWindow(now).start, cropSlug: null });
  }
  const bounds = weekBounds(now);
  const year = chicagoParts(now).year;
  for (const reminder of reminders) {
    const dueAt = chicagoTime(year, reminder.month, reminder.day);
    if (dueAt >= bounds.weekStart && dueAt <= bounds.weekEnd) {
      desired.push({ type: reminder.type, title: reminder.title, dueAt, cropSlug: reminder.slug });
    }
  }
  return desired;
}

export function tasksToInsert(existing: PlainTask[], now: number, reminders?: Reminder[]): DesiredTask[] {
  return desiredSystemTasks(now, reminders).filter((desired) => !hasSystemTask(existing, desired, now));
}

function hasSystemTask(existing: PlainTask[], desired: DesiredTask, now: number): boolean {
  if (desired.type === "shade") {
    const window = shadeWindow(now);
    return existing.some((task) => task.type === "shade" && task.dueAt >= window.start && task.dueAt <= window.end);
  }
  const start = dayStart(desired.dueAt);
  const end = dayEnd(desired.dueAt);
  return existing.some(
    (task) =>
      task.type === desired.type &&
      (task.cropSlug ?? null) === desired.cropSlug &&
      task.dueAt >= start &&
      task.dueAt <= end,
  );
}

export function cueMatch(tasks: PlainTask[], key: CueKey, now: number): PlainTask | undefined {
  const cues = deriveCues(tasks, now);
  const cue = key === "unzip" ? cues.unzip : key === "shade" ? cues.shade : cues.frostZip;
  if (!cue.taskId) return undefined;
  return tasks.find((task) => task.id === cue.taskId);
}

export function blankTask(desired: DesiredTask, id: string, status: TaskStatus, now: number): PlainTask {
  return {
    id,
    type: desired.type,
    title: desired.title,
    dueAt: desired.dueAt,
    cropSlug: desired.cropSlug,
    trayId: null,
    packetId: null,
    status,
    source: "system",
    notes: null,
    tempF: null,
    completedAt: status === "open" ? null : now,
  };
}

export function presentPacket(packet: {
  id: string;
  cropSlug: string;
  variety?: string;
  quantity: number;
  status: PacketStatus;
  notes?: string;
}): PacketView {
  const name = cropName(packet.cropSlug);
  const variety = packet.variety?.trim() ?? "";
  return {
    id: packet.id,
    cropSlug: packet.cropSlug,
    cropName: name,
    title: variety === "" ? name : variety,
    subtitle: variety === "" ? `${packet.quantity} seeds` : name,
    status: packet.status,
    statusLabel: PACKET_LABEL[packet.status],
    quantity: packet.quantity,
    variety,
    notes: packet.notes ?? "",
  };
}

export function presentTray(tray: {
  id: string;
  name: string;
  cropSlug: string;
  location: TrayLocation;
  plantedAt: number;
  cellCount: number;
  sproutedCount?: number;
  status: TrayStatus;
  notes?: string;
}): TrayView {
  return {
    id: tray.id,
    name: tray.name,
    cropSlug: tray.cropSlug,
    cropName: cropName(tray.cropSlug),
    location: tray.location,
    locationLabel: LOCATION_LABEL[tray.location],
    status: tray.status,
    statusLabel: TRAY_LABEL[tray.status],
    cellCount: tray.cellCount,
    sproutedCount: tray.sproutedCount ?? 0,
    plantedLabel: monthDay(tray.plantedAt),
    notes: tray.notes ?? "",
  };
}

export function presentCrop(crop: Crop): CropView {
  return {
    slug: crop.slug,
    name: crop.name,
    kind: crop.kind,
    seasons: crop.seasons,
    seasonLabel: crop.seasons.map((season) => SEASON_LABEL[season]).join(", "),
    startSeeds: crop.startSeeds,
    plantOut: crop.plantOut,
    startWhere: crop.startWhere,
    soilTemp: crop.soilTemp,
    tip: crop.tip,
    bars: plantingBars(crop),
    undated: undatedWindow(crop),
  };
}

export function presentCrops(crops: Crop[] = CROPS): CropView[] {
  return crops.map(presentCrop);
}

export type GuideSource = {
  crops?: Crop[];
  months?: { lead: string; title: string; detail: string }[];
  rules?: Rule[];
};

export function presentGuide(checks: CheckView[], now: number, source?: GuideSource): GuideView {
  const crops = source?.crops ?? CROPS;
  const months = source?.months ?? MONTHS;
  const rules = source?.rules ?? RULES;
  return {
    site: SITE,
    checklist: [...checks].sort((a, b) => a.sort - b.sort),
    rules,
    crops: presentCrops(crops),
    months: months.map((month) => ({ ...month, covers: monthCovers(month.lead) })),
    today: todayPercent(now),
    month: chicagoParts(now).month,
  };
}

export function emptySnapshot(now: number): Snapshot {
  return {
    week: appWeek([], now),
    packets: [],
    trays: [],
    guide: presentGuide(
      CHECKLIST.map((item) => ({ ...item, done: false })),
      now,
    ),
    supplies: [],
  };
}
