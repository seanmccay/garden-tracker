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

async function one(ctx: QueryCtx | MutationCtx, key: string) {
  const existing = await ctx.db.query("checklistItems").withIndex("by_key", (q) => q.eq("key", key)).unique();
  if (!existing) fail("not_found", "not found", "key");
  return { key: existing.key, title: existing.title, done: existing.done, sort: existing.sort };
}

export const getInternal = internalQuery({
  args: { key: v.string() },
  handler: async (ctx, args) => one(ctx, args.key),
});

export const createInternal = internalMutation({
  args: {
    key: v.string(),
    title: v.string(),
    done: v.optional(v.boolean()),
    sort: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const key = args.key.trim();
    if (!/^[a-z][a-z0-9_]{0,40}$/.test(key)) fail("bad_request", "key must be lowercase letters, numbers, or underscores", "key");
    if (args.title.trim() === "") fail("bad_request", "title is required", "title");
    const existing = await ctx.db.query("checklistItems").withIndex("by_key", (q) => q.eq("key", key)).unique();
    if (existing) return { ...(await one(ctx, key)), replayed: true };
    const rows = await ctx.db.query("checklistItems").withIndex("by_sort").collect();
    const sort = args.sort ?? (rows.length === 0 ? 0 : rows[rows.length - 1].sort) + 1;
    await ctx.db.insert("checklistItems", {
      key,
      title: args.title.trim(),
      done: args.done ?? false,
      sort,
      edited: true,
    });
    return { ...(await one(ctx, key)), replayed: false };
  },
});

export const setInternal = internalMutation({
  args: {
    key: v.string(),
    done: v.optional(v.boolean()),
    title: v.optional(v.string()),
    sort: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("checklistItems").withIndex("by_key", (q) => q.eq("key", args.key)).unique();
    if (!existing) fail("not_found", "not found", "key");
    if (args.done === undefined && args.title === undefined && args.sort === undefined) {
      fail("bad_request", "done, title, or sort is required", "done");
    }
    if (args.title !== undefined && args.title.trim() === "") fail("bad_request", "title is required", "title");
    await ctx.db.patch(existing._id, {
      done: args.done ?? existing.done,
      title: args.title?.trim() ?? existing.title,
      sort: args.sort ?? existing.sort,
      edited: args.title !== undefined || args.sort !== undefined ? true : existing.edited,
    });
    return one(ctx, args.key);
  },
});

export const removeInternal = internalMutation({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("checklistItems").withIndex("by_key", (q) => q.eq("key", args.key)).unique();
    if (!existing) fail("not_found", "not found", "key");
    await ctx.db.delete(existing._id);
    return { key: args.key, deleted: true };
  },
});

export const set = mutation({
  args: { key: v.string(), done: v.boolean() },
  handler: async (ctx, args) => caught(() => setDone(ctx, args.key, args.done)),
});
