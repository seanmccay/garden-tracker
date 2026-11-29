import type { ApiFromModules, FilterApi, FunctionReference } from "convex/server";
import type * as checklist from "../checklist.js";
import type * as crops from "../crops.js";
import type * as packets from "../packets.js";
import type * as plan from "../plan.js";
import type * as reference from "../reference.js";
import type * as seed from "../seed.js";
import type * as settings from "../settings.js";
import type * as smokeCheck from "../smokeCheck.js";
import type * as snapshot from "../snapshot.js";
import type * as summary from "../summary.js";
import type * as supplies from "../supplies.js";
import type * as tasks from "../tasks.js";
import type * as trays from "../trays.js";
import type * as weather from "../weather.js";
import type * as week from "../week.js";

declare const fullApi: ApiFromModules<{
  checklist: typeof checklist;
  crops: typeof crops;
  packets: typeof packets;
  plan: typeof plan;
  reference: typeof reference;
  seed: typeof seed;
  settings: typeof settings;
  smokeCheck: typeof smokeCheck;
  snapshot: typeof snapshot;
  summary: typeof summary;
  supplies: typeof supplies;
  tasks: typeof tasks;
  trays: typeof trays;
  weather: typeof weather;
  week: typeof week;
}>;

export declare const api: FilterApi<typeof fullApi, FunctionReference<any, "public">>;
export declare const internal: FilterApi<typeof fullApi, FunctionReference<any, "internal">>;
