import { CHECKLIST, CROPS, knownCrop } from "./shared/catalog";
import {
  appWeek,
  blankTask,
  cueMatch,
  emptySnapshot,
  isCueKey,
  isPacketStatus,
  isTaskStatus,
  isTrayLocation,
  isTrayStatus,
  presentGuide,
  presentPacket,
  presentTray,
  tasksToInsert,
  type PacketStatus,
  type PlainTask,
  type Snapshot,
  type TaskStatus,
  type TrayLocation,
  type TrayStatus,
} from "./shared/garden";
import { dayStart, shadeWindow } from "./shared/time";

type Packet = {
  id: string;
  cropSlug: string;
  variety: string;
  quantity: number;
  status: PacketStatus;
  notes: string;
};

type Tray = {
  id: string;
  name: string;
  cropSlug: string;
  location: TrayLocation;
  plantedAt: number;
  cellCount: number;
  sproutedCount: number;
  status: TrayStatus;
  notes: string;
};

type Check = { key: string; title: string; done: boolean; sort: number };

let tasks: PlainTask[] = [];
let packets: Packet[] = [];
let trays: Tray[] = [];
let checks: Check[] = CHECKLIST.map((item) => ({ ...item, done: false }));
let taskSeq = 1;
let packetSeq = 1;
let traySeq = 1;

const cropOrder = new Map(CROPS.map((crop, index) => [crop.slug, index]));

function reply(error = "") {
  return { ok: error === "", error };
}

function remember(now: number) {
  for (const desired of tasksToInsert(tasks, now)) {
    tasks = [...tasks, blankTask(desired, `t${taskSeq}`, "open", now)];
    taskSeq += 1;
  }
}

export function blank(): Snapshot {
  return emptySnapshot(0);
}

export function snapshot(now: number): Snapshot {
  remember(now);
  const active = trays.filter((tray) => tray.status !== "transplanted" && tray.status !== "failed");
  return {
    week: appWeek(tasks, now),
    packets: packets
      .map((packet) => presentPacket(packet))
      .sort((a, b) => (cropOrder.get(a.cropSlug) ?? 99) - (cropOrder.get(b.cropSlug) ?? 99) || a.title.localeCompare(b.title)),
    trays: active.map((tray) => presentTray(tray)).sort((a, b) => a.name.localeCompare(b.name)),
    guide: presentGuide(checks, now),
    supplies: [],
  };
}

export function setStatus(id: string, status: string, now: number) {
  if (!isTaskStatus(status)) return reply("unknown status");
  const next = status as TaskStatus;
  const task = tasks.find((item) => item.id === id);
  if (!task) return reply("That task is gone.");
  tasks = tasks.map((item) =>
    item.id === id ? { ...item, status: next, completedAt: next === "open" ? null : now } : item,
  );
  return reply();
}

export function setCue(key: string, done: boolean, now: number) {
  if (!isCueKey(key)) return reply("unknown cue");
  remember(now);
  const match = cueMatch(tasks, key, now);
  const status: TaskStatus = done ? "done" : "open";
  if (match) return setStatus(match.id, status, now);
  if (key === "frostZip") return reply("No frost task.");
  const desired =
    key === "unzip"
      ? { type: "unzip" as const, title: "Unzip the pop-up", dueAt: dayStart(now), cropSlug: null }
      : { type: "shade" as const, title: "Shade cloth on", dueAt: shadeWindow(now).start, cropSlug: null };
  tasks = [...tasks, blankTask(desired, `t${taskSeq}`, status, now)];
  taskSeq += 1;
  return reply();
}

export function addTask(title: string, now: number) {
  const trimmed = title.trim();
  if (trimmed === "") return reply("Enter a task.");
  tasks = [
    ...tasks,
    {
      id: `t${taskSeq}`,
      type: "other",
      title: trimmed,
      dueAt: now,
      cropSlug: null,
      trayId: null,
      packetId: null,
      status: "open",
      source: "user",
      notes: null,
      tempF: null,
      completedAt: null,
    },
  ];
  taskSeq += 1;
  return reply();
}

export function logTemp(tempF: number, now: number) {
  if (!Number.isFinite(tempF)) return reply("Enter the tray temperature in °F.");
  tasks = [
    ...tasks,
    {
      id: `t${taskSeq}`,
      type: "log_temp",
      title: "Tray temp",
      dueAt: now,
      cropSlug: null,
      trayId: null,
      packetId: null,
      status: "done",
      source: "user",
      notes: null,
      tempF,
      completedAt: now,
    },
  ];
  taskSeq += 1;
  return reply();
}

export function savePacket(id: string, cropSlug: string, variety: string, quantity: number, status: string, notes: string) {
  if (!knownCrop(cropSlug)) return reply("Choose a crop.");
  if (!Number.isInteger(quantity) || quantity < 0) return reply("Enter a whole quantity.");
  if (!isPacketStatus(status)) return reply("unknown status");
  const next = { cropSlug, variety: variety.trim(), quantity, status, notes: notes.trim() };
  if (id === "") {
    packets = [...packets, { id: `p${packetSeq}`, ...next }];
    packetSeq += 1;
    return reply();
  }
  if (!packets.some((packet) => packet.id === id)) return reply("That packet is gone.");
  packets = packets.map((packet) => (packet.id === id ? { ...packet, ...next } : packet));
  return reply();
}

export function removePacket(id: string) {
  if (!packets.some((packet) => packet.id === id)) return reply("That packet is gone.");
  packets = packets.filter((packet) => packet.id !== id);
  return reply();
}

export function saveTray(
  id: string,
  name: string,
  cropSlug: string,
  location: string,
  status: string,
  cellCount: number,
  sproutedCount: number,
  notes: string,
  plantedAt: number,
) {
  if (name.trim() === "") return reply("Name the tray.");
  if (!knownCrop(cropSlug)) return reply("Choose a crop.");
  if (!isTrayLocation(location)) return reply("unknown location");
  if (!isTrayStatus(status)) return reply("unknown status");
  if (!Number.isInteger(cellCount) || cellCount < 1) return reply("Enter how many cells.");
  if (!Number.isInteger(sproutedCount) || sproutedCount < 0) return reply("Enter how many sprouted.");
  const next = {
    name: name.trim(),
    cropSlug,
    location,
    status,
    cellCount,
    sproutedCount,
    notes: notes.trim(),
  };
  if (id === "") {
    trays = [...trays, { id: `y${traySeq}`, ...next, plantedAt }];
    traySeq += 1;
    return reply();
  }
  if (!trays.some((tray) => tray.id === id)) return reply("That tray is gone.");
  trays = trays.map((tray) => (tray.id === id ? { ...tray, ...next } : tray));
  return reply();
}

export function removeTray(id: string) {
  if (!trays.some((tray) => tray.id === id)) return reply("That tray is gone.");
  trays = trays.filter((tray) => tray.id !== id);
  return reply();
}

export function setCheck(key: string, done: boolean) {
  if (!checks.some((item) => item.key === key)) return reply("That item is gone.");
  checks = checks.map((item) => (item.key === key ? { ...item, done } : item));
  return reply();
}
