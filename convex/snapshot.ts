import { v } from "convex/values";
import { query } from "./_generated/server";
import { CHECKLIST, CROPS } from "../shared/catalog";
import { appWeek, presentGuide, presentPacket, presentTray, type CheckView } from "../shared/garden";
import { readTasks } from "./tasks";

const FINISHED = new Set(["transplanted", "failed"]);

export const load = query({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const tasks = await readTasks(ctx);
    const packets = await ctx.db.query("packets").collect();
    const trays = await ctx.db.query("trays").collect();
    const stored = await ctx.db.query("checklistItems").withIndex("by_sort").collect();
    const checks: CheckView[] =
      stored.length === 0
        ? CHECKLIST.map((item) => ({ ...item, done: false }))
        : stored.map((item) => ({ key: item.key, title: item.title, done: item.done, sort: item.sort }));
    const order = new Map(CROPS.map((crop, index) => [crop.slug, index]));
    const packetViews = packets
      .map((row) => presentPacket({ ...row, id: row._id }))
      .sort((a, b) => (order.get(a.cropSlug) ?? 99) - (order.get(b.cropSlug) ?? 99) || a.title.localeCompare(b.title));
    const trayViews = trays
      .filter((row) => !FINISHED.has(row.status))
      .map((row) => presentTray({ ...row, id: row._id }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return {
      week: appWeek(tasks, args.now),
      packets: packetViews,
      trays: trayViews,
      guide: presentGuide(checks, args.now),
    };
  },
});
