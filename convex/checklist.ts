import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import { caught, fail } from "./fail";

async function items(ctx: QueryCtx | MutationCtx) {
  const rows = await ctx.db.query("checklistItems").withIndex("by_sort").collect();
  return { items: rows.map((item) => ({ key: item.key, title: item.title, done: item.done, sort: item.sort })) };
}

async function setDone(ctx: MutationCtx, key: string, done: boolean) {
  const existing = await ctx.db.query("checklistItems").withIndex("by_key", (q) => q.eq("key", key)).unique();
  if (!existing) fail("not_found", "not found");
  await ctx.db.patch(existing._id, { done });
}

export const listInternal = internalQuery({
  args: {},
  handler: async (ctx) => items(ctx),
});

export const setInternal = internalMutation({
  args: { key: v.string(), done: v.boolean() },
  handler: async (ctx, args) => {
    await setDone(ctx, args.key, args.done);
    return { key: args.key, done: args.done };
  },
});

export const set = mutation({
  args: { key: v.string(), done: v.boolean() },
  handler: async (ctx, args) => caught(() => setDone(ctx, args.key, args.done)),
});
