import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, type MutationCtx } from "./_generated/server";
import { REMINDERS } from "../shared/catalog";
import { httpWeek, tasksToInsert } from "../shared/garden";
import { readTasks } from "./tasks";

export const ensure = mutation({
  args: { now: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const now = args.now ?? Date.now();
    return insertMissing(ctx, now);
  },
});

export const ensureInternal = internalMutation({
  args: { now: v.optional(v.number()) },
  handler: async (ctx, args) => insertMissing(ctx, args.now ?? Date.now()),
});

async function insertMissing(ctx: MutationCtx, now: number) {
  const existing = await readTasks(ctx);
  const stored = await ctx.db.query("reminders").collect();
  const reminders = stored.length === 0 ? REMINDERS : stored.map((row) => ({ slug: row.slug, type: row.type, month: row.month, day: row.day, title: row.title }));
  const missing = tasksToInsert(existing, now, reminders);
  for (const task of missing) {
    await ctx.db.insert("tasks", {
      type: task.type,
      title: task.title,
      dueAt: task.dueAt,
      cropSlug: task.cropSlug ?? undefined,
      status: "open",
      source: "system",
    });
  }
  return { inserted: missing.length };
}

export const http = internalQuery({
  args: { now: v.number(), from: v.optional(v.number()), to: v.optional(v.number()) },
  handler: async (ctx, args) => httpWeek(await readTasks(ctx), args.now, args.from, args.to),
});
