import { v } from "convex/values";
import { internalQuery } from "./_generated/server";
import { MONTHS, REMINDERS } from "../shared/catalog";
import { httpWeek, tempHint } from "../shared/garden";
import { monthCovers } from "../shared/timeline";
import { chicagoParts, weekSubtitle } from "../shared/time";
import { flagWind, windAlerts } from "../shared/nws";
import { planPackets, upcomingStarts } from "../shared/plan";
import { trayJson } from "./docs";
import { readTasks } from "./tasks";

const FINISHED = new Set(["transplanted", "failed"]);

function warning(tempF: number | null): "shade" | "move" | null {
  if (tempF === null) return null;
  if (tempF >= 100) return "move";
  if (tempF >= 85) return "shade";
  return null;
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export const load = internalQuery({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const tasks = await readTasks(ctx);
    const week = httpWeek(tasks, args.now);
    const trays = (await ctx.db.query("trays").collect())
      .filter((row) => !FINISHED.has(row.status))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(trayJson);
    const latest = tasks
      .filter((task) => task.type === "log_temp" && task.tempF !== null)
      .sort((a, b) => b.dueAt - a.dueAt)[0];
    const tempF = latest?.tempF ?? null;
    const parts = chicagoParts(args.now);
    const storedReminders = await ctx.db.query("reminders").collect();
    const reminders = storedReminders.length === 0 ? REMINDERS : storedReminders;
    const sowThisMonth = reminders.filter((item) => item.month === parts.month && item.type === "sow");
    const plantThisMonth = reminders.filter((item) => item.month === parts.month && item.type === "transplant");
    const storedMonths = await ctx.db.query("monthNotes").withIndex("by_sort").collect();
    const monthNotes = storedMonths.length === 0 ? MONTHS : storedMonths;
    const month = monthNotes.find((item) => monthCovers(item.lead).includes(parts.month)) ?? null;
    const crops = await ctx.db.query("crops").collect();
    const packetRows = await ctx.db.query("packets").collect();
    const starts = upcomingStarts(
      planPackets(
        packetRows.map((row) => ({ id: row._id, cropSlug: row.cropSlug, variety: row.variety ?? null, status: row.status })),
        crops,
        args.now,
      ),
      args.now,
    );
    const cached = await ctx.db.query("weather").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    const place = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    const windRiskMph = place?.windRiskMph ?? 25;
    const days = flagWind(cached?.days ?? [], windRiskMph);
    const weather = cached
      ? {
          fetchedAt: cached.fetchedAt || null,
          lat: cached.lat,
          lon: cached.lon,
          days,
          frost: days.filter((day) => day.frost),
          heat: days.filter((day) => day.heat),
          windRiskMph,
          windRisk: days.filter((day) => day.windRisk).map((day) => ({ date: day.date, maxWindMph: day.maxWindMph ?? null, maxGustMph: day.maxGustMph ?? null })),
          windHint: days.some((day) => day.windRisk) ? "Stake or close the pop-up." : "",
          alerts: cached.alerts,
          windAlerts: windAlerts(cached.alerts),
          error: cached.error ?? null,
        }
      : { fetchedAt: null, lat: null, lon: null, days: [], frost: [], heat: [], windRiskMph, windRisk: [], windHint: "", alerts: [], windAlerts: [], error: null };
    return {
      now: args.now,
      timeZone: "America/Chicago",
      date: `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`,
      week: {
        weekStart: week.weekStart,
        weekEnd: week.weekEnd,
        subtitle: weekSubtitle(week.weekStart, week.weekEnd),
        cues: week.cues,
        today: week.today,
        upcoming: week.upcoming,
      },
      trays,
      temperature: {
        f: tempF,
        at: latest?.dueAt ?? null,
        hint: tempF === null ? "" : tempHint(tempF),
        warning: warning(tempF),
        thresholds: { shadeF: 85, moveF: 100 },
      },
      month,
      sowThisMonth,
      plantThisMonth,
      starts,
      weather,
    };
  },
});
