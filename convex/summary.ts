import { v } from "convex/values";
import { internalQuery } from "./_generated/server";
import { MONTHS, REMINDERS } from "../shared/catalog";
import { httpWeek, tempHint } from "../shared/garden";
import { monthCovers } from "../shared/timeline";
import { chicagoParts, weekSubtitle } from "../shared/time";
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
    const month = MONTHS.find((item) => monthCovers(item.lead).includes(parts.month)) ?? null;
    const sowThisMonth = REMINDERS.filter((item) => item.month === parts.month && item.type === "sow");
    const plantThisMonth = REMINDERS.filter((item) => item.month === parts.month && item.type === "transplant");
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
    };
  },
});
