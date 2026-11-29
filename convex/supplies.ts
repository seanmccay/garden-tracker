import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { fail } from "./fail";
import { claim, remember } from "./idempotency";
import { supplyStatus } from "./schema";

function supplyJson(doc: Doc<"supplies">) {
  return {
    id: doc._id,
    title: doc.title,
    qty: doc.qty,
    unit: doc.unit ?? null,
    notes: doc.notes ?? null,
    url: doc.url ?? null,
    status: doc.status,
    neededBy: doc.neededBy ?? null,
    source: doc.source ?? null,
  };
}

function requireTitle(title: string) {
  if (title.trim() === "") fail("bad_request", "title is required", "title");
}

function requireQty(qty: number) {
  if (!Number.isFinite(qty) || qty < 0) fail("bad_request", "qty must be a number", "qty");
}

export const listInternal = internalQuery({
  args: { status: v.optional(supplyStatus) },
  handler: async (ctx, args) => {
    const rows = args.status
      ? await ctx.db.query("supplies").withIndex("by_status", (q) => q.eq("status", args.status!)).collect()
      : await ctx.db.query("supplies").collect();
    return rows.sort((a, b) => a.title.localeCompare(b.title)).map(supplyJson);
  },
});

export const getInternal = internalQuery({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("supplies", args.id);
    if (!id) fail("not_found", "not found", "id");
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found", "id");
    return supplyJson(doc);
  },
});

export const createInternal = internalMutation({
  args: {
    title: v.string(),
    qty: v.number(),
    unit: v.optional(v.string()),
    notes: v.optional(v.string()),
    url: v.optional(v.string()),
    status: v.optional(supplyStatus),
    neededBy: v.optional(v.number()),
    source: v.optional(v.string()),
    idempotencyKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    requireTitle(args.title);
    requireQty(args.qty);
    const held = await claim(ctx, "supplies", args.idempotencyKey);
    if (held.id) {
      const existingId = ctx.db.normalizeId("supplies", held.id);
      const existing = existingId ? await ctx.db.get(existingId) : null;
      if (existing) return { ...supplyJson(existing), replayed: true };
    }
    const id = await ctx.db.insert("supplies", {
      title: args.title.trim(),
      qty: args.qty,
      unit: clean(args.unit),
      notes: clean(args.notes),
      url: clean(args.url),
      status: args.status ?? "needed",
      neededBy: args.neededBy,
      source: clean(args.source) ?? "sprout",
    });
    if (held.key) await remember(ctx, "supplies", held.key, id);
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found");
    return held.key ? { ...supplyJson(doc), replayed: false } : supplyJson(doc);
  },
});

export const patchInternal = internalMutation({
  args: {
    id: v.string(),
    title: v.optional(v.string()),
    qty: v.optional(v.number()),
    unit: v.optional(v.union(v.string(), v.null())),
    notes: v.optional(v.union(v.string(), v.null())),
    url: v.optional(v.union(v.string(), v.null())),
    status: v.optional(supplyStatus),
    neededBy: v.optional(v.union(v.number(), v.null())),
    source: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("supplies", args.id);
    if (!id) fail("not_found", "not found", "id");
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found", "id");
    if (args.title !== undefined) requireTitle(args.title);
    if (args.qty !== undefined) requireQty(args.qty);
    await ctx.db.patch(id, {
      title: args.title?.trim() ?? doc.title,
      qty: args.qty ?? doc.qty,
      unit: args.unit === undefined ? doc.unit : clean(args.unit ?? undefined),
      notes: args.notes === undefined ? doc.notes : clean(args.notes ?? undefined),
      url: args.url === undefined ? doc.url : clean(args.url ?? undefined),
      status: args.status ?? doc.status,
      neededBy: args.neededBy === undefined ? doc.neededBy : args.neededBy ?? undefined,
      source: args.source === undefined ? doc.source : clean(args.source ?? undefined),
    });
    const next = await ctx.db.get(id);
    if (!next) fail("not_found", "not found");
    return supplyJson(next);
  },
});

export const removeInternal = internalMutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("supplies", args.id);
    if (!id) fail("not_found", "not found", "id");
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found", "id");
    await ctx.db.delete(id);
    return { id: args.id, deleted: true };
  },
});

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? undefined : trimmed;
}
