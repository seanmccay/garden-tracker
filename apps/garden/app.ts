import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import type { Answer, Args, Result } from "./app.contract.d.ts";
import { CONVEX_URL } from "./backend";
import * as demo from "./demo";

export const grants = "net.fetch https://fine-gnat-433.convex.cloud";

const api = anyApi;

// Exact's web driver opens the page with ?agent=1 and publishes that on the page
// before the first answer (`exact.early` at boot, then `exact.clock.agent`).
// Those runs stay on the in-memory demo: fast, deterministic, and not the
// production deployment. A normal page, including the hosted build, uses Convex.
type AgentPage = {
  exact?: {
    clock?: { agent?: boolean };
    early?: unknown;
  };
};

function agentDriven(): boolean {
  const exact = (globalThis as AgentPage).exact;
  return exact?.clock?.agent === true || exact?.early != null;
}

let live: ConvexHttpClient | null = null;

function convex(): ConvexHttpClient | null {
  // Widen the literal so clearing CONVEX_URL still selects the demo.
  const url: string = CONVEX_URL;
  if (url === "" || agentDriven()) return null;
  live ??= new ConvexHttpClient(url, { fetch, logger: false });
  return live;
}

const sources = {
  loadGarden: async ([now]: Args<"loadGarden">): Promise<Result<"loadGarden">> => {
    const client = convex();
    if (!client) return demo.snapshot(now);
    await client.mutation(api.seed.run, {});
    await client.mutation(api.week.ensure, { now });
    return await client.query(api.snapshot.load, { now });
  },
  blank: (): Result<"blank"> => demo.blank(),
  setCue: ([key, done, now]: Args<"setCue">) => {
    const client = convex();
    return client ? client.mutation(api.tasks.setCue, { key, done, now }) : demo.setCue(key, done, now);
  },
  setStatus: ([id, status, now]: Args<"setStatus">) => {
    const client = convex();
    return client ? client.mutation(api.tasks.setStatus, { id, status, now }) : demo.setStatus(id, status, now);
  },
  addTask: ([title, now]: Args<"addTask">) => {
    const client = convex();
    return client ? client.mutation(api.tasks.add, { title, now }) : demo.addTask(title, now);
  },
  logTemp: ([tempF, now]: Args<"logTemp">) => {
    const client = convex();
    return client ? client.mutation(api.tasks.logTemp, { tempF, now }) : demo.logTemp(tempF, now);
  },
  savePacket: ([id, cropSlug, variety, quantity, status, notes]: Args<"savePacket">) => {
    const client = convex();
    return client
      ? client.mutation(api.packets.save, { id, cropSlug, variety, quantity, status, notes })
      : demo.savePacket(id, cropSlug, variety, quantity, status, notes);
  },
  removePacket: ([id]: Args<"removePacket">) => {
    const client = convex();
    return client ? client.mutation(api.packets.remove, { id }) : demo.removePacket(id);
  },
  saveTray: ([id, name, cropSlug, location, status, cellCount, sproutedCount, notes, plantedAt]: Args<"saveTray">) => {
    const client = convex();
    return client
      ? client.mutation(api.trays.save, {
          id,
          name,
          cropSlug,
          location,
          status,
          cellCount,
          sproutedCount,
          notes,
          plantedAt,
        })
      : demo.saveTray(id, name, cropSlug, location, status, cellCount, sproutedCount, notes, plantedAt);
  },
  removeTray: ([id]: Args<"removeTray">) => {
    const client = convex();
    return client ? client.mutation(api.trays.remove, { id }) : demo.removeTray(id);
  },
  setCheck: ([key, done]: Args<"setCheck">) => {
    const client = convex();
    return client ? client.mutation(api.checklist.set, { key, done }) : demo.setCheck(key, done);
  },
};

export const answer: Answer = ((source, args, _store, _storage, _native) => {
  switch (source) {
    case "loadGarden":
      return sources.loadGarden(args as Args<"loadGarden">);
    case "blank":
      return sources.blank();
    case "setCue":
      return sources.setCue(args as Args<"setCue">);
    case "setStatus":
      return sources.setStatus(args as Args<"setStatus">);
    case "addTask":
      return sources.addTask(args as Args<"addTask">);
    case "logTemp":
      return sources.logTemp(args as Args<"logTemp">);
    case "savePacket":
      return sources.savePacket(args as Args<"savePacket">);
    case "removePacket":
      return sources.removePacket(args as Args<"removePacket">);
    case "saveTray":
      return sources.saveTray(args as Args<"saveTray">);
    case "removeTray":
      return sources.removeTray(args as Args<"removeTray">);
    case "setCheck":
      return sources.setCheck(args as Args<"setCheck">);
    default: {
      const unexpected: never = source;
      return unexpected;
    }
  }
}) as Answer;
