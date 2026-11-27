import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import { knownCrop } from "../shared/catalog";
import { isPacketStatus, type PacketStatus } from "../shared/garden";
import { packetJson } from "./docs";
import { caught, fail } from "./fail";
import { packetStatus } from "./schema";

function requireCrop(slug: string) {
  if (!knownCrop(slug)) fail("bad_request", "unknown crop");
}

function requireQuantity(quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 0) fail("bad_request", "quantity must be a whole number");
}

async function load(ctx: QueryCtx | MutationCtx, status?: PacketStatus, cropSlug?: string) {
  if (status) {
    const rows = await ctx.db.query("packets").withIndex("by_status", (q) => q.eq("status", status)).collect();
    return cropSlug ? rows.filter((row) => row.cropSlug === cropSlug) : rows;
  }
  if (cropSlug) return ctx.db.query("packets").withIndex("by_crop", (q) => q.eq("cropSlug", cropSlug)).collect();
  return ctx.db.query("packets").collect();
}

export const listInternal = internalQuery({
  args: { status: v.optional(packetStatus), cropSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const rows = await load(ctx, args.status, args.cropSlug);
    return rows.map(packetJson);
  },
});

export const getInternal = internalQuery({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("packets", args.id);
    if (!id) fail("not_found", "not found");
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found");
    return packetJson(doc);
  },
});

export const createInternal = internalMutation({
  args: {
    cropSlug: v.string(),
    variety: v.optional(v.string()),
    quantity: v.number(),
    acquiredAt: v.optional(v.number()),
    expiresAt: v.optional(v.number()),
    status: v.optional(packetStatus),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    requireCrop(args.cropSlug);
    requireQuantity(args.quantity);
    const id = await ctx.db.insert("packets", {
      cropSlug: args.cropSlug,
      variety: clean(args.variety),
      quantity: args.quantity,
      acquiredAt: args.acquiredAt,
      expiresAt: args.expiresAt,
      status: args.status ?? "in_stock",
      notes: clean(args.notes),
    });
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found");
    return packetJson(doc);
  },
});

export const patchInternal = internalMutation({
  args: {
    id: v.string(),
    cropSlug: v.optional(v.string()),
    variety: v.optional(v.union(v.string(), v.null())),
    quantity: v.optional(v.number()),
    acquiredAt: v.optional(v.union(v.number(), v.null())),
    expiresAt: v.optional(v.union(v.number(), v.null())),
    status: v.optional(packetStatus),
    notes: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("packets", args.id);
    if (!id) fail("not_found", "not found");
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found");
    if (args.cropSlug !== undefined) requireCrop(args.cropSlug);
    if (args.quantity !== undefined) requireQuantity(args.quantity);
    const { _id, _creationTime, ...rest } = doc;
    await ctx.db.replace(id, {
      ...rest,
      cropSlug: args.cropSlug ?? rest.cropSlug,
      variety: args.variety === undefined ? rest.variety : clean(args.variety ?? undefined),
      quantity: args.quantity ?? rest.quantity,
      acquiredAt: args.acquiredAt === undefined ? rest.acquiredAt : args.acquiredAt ?? undefined,
      expiresAt: args.expiresAt === undefined ? rest.expiresAt : args.expiresAt ?? undefined,
      status: args.status ?? rest.status,
      notes: args.notes === undefined ? rest.notes : clean(args.notes ?? undefined),
    });
    const next = await ctx.db.get(id);
    if (!next) fail("not_found", "not found");
    return packetJson(next);
  },
});

export const save = mutation({
  args: {
    id: v.string(),
    cropSlug: v.string(),
    variety: v.string(),
    quantity: v.number(),
    status: v.string(),
    notes: v.string(),
  },
  handler: async (ctx, args) =>
    caught(async () => {
      requireCrop(args.cropSlug);
      requireQuantity(args.quantity);
      if (!isPacketStatus(args.status)) fail("bad_request", "unknown status");
      const fields = {
        cropSlug: args.cropSlug,
        variety: clean(args.variety),
        quantity: args.quantity,
        status: args.status,
        notes: clean(args.notes),
      };
      if (args.id === "") {
        await ctx.db.insert("packets", fields);
        return;
      }
      const id = ctx.db.normalizeId("packets", args.id);
      if (!id) fail("not_found", "not found");
      const doc = await ctx.db.get(id);
      if (!doc) fail("not_found", "not found");
      await ctx.db.patch(id, fields);
    }),
});

export const remove = mutation({
  args: { id: v.string() },
  handler: async (ctx, args) =>
    caught(async () => {
      const id = ctx.db.normalizeId("packets", args.id);
      if (!id) fail("not_found", "not found");
      const doc = await ctx.db.get(id);
      if (!doc) fail("not_found", "not found");
      await ctx.db.delete(id);
    }),
});

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? undefined : trimmed;
}
