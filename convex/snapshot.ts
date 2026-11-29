import { v } from "convex/values";
import { query } from "./_generated/server";
import { CHECKLIST, CROPS, MONTHS, RULES, type Crop } from "../shared/catalog";
import { appWeek, presentGuide, presentPacket, presentTray, type CheckView } from "../shared/garden";
import { flagWind, weatherLine } from "../shared/nws";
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
    const storedCrops = await ctx.db.query("crops").collect();
    const crops: Crop[] = storedCrops.length === 0 ? CROPS : storedCrops.map((row) => ({
      slug: row.slug,
      name: row.name,
      kind: row.kind,
      seasons: row.seasons,
      startSeeds: row.startSeeds,
      plantOut: row.plantOut,
      startWhere: row.startWhere,
      soilTemp: row.soilTemp,
      tip: row.tip,
      depth: row.depth,
      germTemp: row.germTemp,
      daysToGerminate: row.daysToGerminate,
      weeksIndoors: row.weeksIndoors,
    }));
    const storedMonths = await ctx.db.query("monthNotes").withIndex("by_sort").collect();
    const storedRules = await ctx.db.query("rules").withIndex("by_sort").collect();
    const months = storedMonths.length === 0 ? MONTHS : storedMonths.map((row) => ({ lead: row.lead, title: row.title, detail: row.detail }));
    const rules = storedRules.length === 0 ? RULES : storedRules.map((row) => ({ id: row.key, title: row.title, detail: row.detail }));
    const order = new Map(crops.map((crop, index) => [crop.slug, index]));
    const names = new Map(crops.map((crop) => [crop.slug, crop.name]));
    const packetViews = packets
      .map((row) => {
        const view = presentPacket({ ...row, id: row._id });
        const name = names.get(row.cropSlug);
        return name ? { ...view, cropName: name } : view;
      })
      .sort((a, b) => (order.get(a.cropSlug) ?? 99) - (order.get(b.cropSlug) ?? 99) || a.title.localeCompare(b.title));
    const trayViews = trays
      .filter((row) => !FINISHED.has(row.status))
      .map((row) => {
        const view = presentTray({ ...row, id: row._id });
        const name = names.get(row.cropSlug);
        return name ? { ...view, cropName: name } : view;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    const supplies = (await ctx.db.query("supplies").collect())
      .sort((a, b) => a.title.localeCompare(b.title))
      .map((row) => ({
        id: row._id,
        title: row.title,
        detail: [row.qty, row.unit].filter((part) => part !== undefined && part !== "").join(" "),
        status: row.status === "needed" ? "Needed" : row.status === "ordered" ? "Ordered" : "Have",
      }));
    const cached = await ctx.db.query("weather").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    const place = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    const week = appWeek(tasks, args.now);
    week.weatherLine = cached ? weatherLine(flagWind(cached.days, place?.windRiskMph ?? 25), cached.alerts) : "";
    return {
      week,
      packets: packetViews,
      trays: trayViews,
      guide: presentGuide(checks, args.now, { crops, months, rules }),
      supplies,
    };
  },
});
