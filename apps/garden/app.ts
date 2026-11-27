import { ConvexHttpClient } from "convex/browser";
import { api } from "../../convex/_generated/api";
import type { Answer, Args, Result } from "./app.contract.d.ts";
import { CONVEX_URL } from "./backend";
import * as demo from "./demo";

function originOf(url: string): string {
  const start = url.indexOf("//");
  if (start === -1) return url;
  const end = url.indexOf("/", start + 2);
  return end === -1 ? url : url.slice(0, end);
}

export const grants = CONVEX_URL === "" ? "" : `net.fetch ${originOf(CONVEX_URL)}`;

const convex = CONVEX_URL === "" ? null : new ConvexHttpClient(CONVEX_URL, { fetch, logger: false });

const sources = {
  loadGarden: async ([now]: Args["loadGarden"]): Promise<Result["loadGarden"]> => {
    if (!convex) return demo.snapshot(now);
    await convex.mutation(api.seed.run, {});
    await convex.mutation(api.week.ensure, { now });
    return await convex.query(api.snapshot.load, { now });
  },
  blank: (): Result["blank"] => demo.blank(),
  setCue: ([key, done, now]: Args["setCue"]) =>
    convex ? convex.mutation(api.tasks.setCue, { key, done, now }) : demo.setCue(key, done, now),
  setStatus: ([id, status, now]: Args["setStatus"]) =>
    convex ? convex.mutation(api.tasks.setStatus, { id, status, now }) : demo.setStatus(id, status, now),
  addTask: ([title, now]: Args["addTask"]) =>
    convex ? convex.mutation(api.tasks.add, { title, now }) : demo.addTask(title, now),
  logTemp: ([tempF, now]: Args["logTemp"]) =>
    convex ? convex.mutation(api.tasks.logTemp, { tempF, now }) : demo.logTemp(tempF, now),
  savePacket: ([id, cropSlug, variety, quantity, status, notes]: Args["savePacket"]) =>
    convex
      ? convex.mutation(api.packets.save, { id, cropSlug, variety, quantity, status, notes })
      : demo.savePacket(id, cropSlug, variety, quantity, status, notes),
  removePacket: ([id]: Args["removePacket"]) =>
    convex ? convex.mutation(api.packets.remove, { id }) : demo.removePacket(id),
  saveTray: ([id, name, cropSlug, location, status, cellCount, sproutedCount, notes, plantedAt]: Args["saveTray"]) =>
    convex
      ? convex.mutation(api.trays.save, { id, name, cropSlug, location, status, cellCount, sproutedCount, notes, plantedAt })
      : demo.saveTray(id, name, cropSlug, location, status, cellCount, sproutedCount, notes, plantedAt),
  removeTray: ([id]: Args["removeTray"]) => (convex ? convex.mutation(api.trays.remove, { id }) : demo.removeTray(id)),
  setCheck: ([key, done]: Args["setCheck"]) =>
    convex ? convex.mutation(api.checklist.set, { key, done }) : demo.setCheck(key, done),
};

export const answer: Answer = ((source, args, _store, _storage, _native) => {
  switch (source) {
    case "loadGarden":
      return sources.loadGarden(args as Args["loadGarden"]);
    case "blank":
      return sources.blank();
    case "setCue":
      return sources.setCue(args as Args["setCue"]);
    case "setStatus":
      return sources.setStatus(args as Args["setStatus"]);
    case "addTask":
      return sources.addTask(args as Args["addTask"]);
    case "logTemp":
      return sources.logTemp(args as Args["logTemp"]);
    case "savePacket":
      return sources.savePacket(args as Args["savePacket"]);
    case "removePacket":
      return sources.removePacket(args as Args["removePacket"]);
    case "saveTray":
      return sources.saveTray(args as Args["saveTray"]);
    case "removeTray":
      return sources.removeTray(args as Args["removeTray"]);
    case "setCheck":
      return sources.setCheck(args as Args["setCheck"]);
    default: {
      const unexpected: never = source;
      return unexpected;
    }
  }
}) as Answer;
