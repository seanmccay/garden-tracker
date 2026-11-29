import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import { isTrayLocation, isTrayStatus } from "../shared/garden";
import { requireStoredCrop } from "./crops";
import { trayJson } from "./docs";
import { caught, fail } from "./fail";
import { claim, remember } from "./idempotency";
import { trayLocation, trayStatus } from "./schema";

const FINISHED = new Set(["transplanted", "failed"]);

function requireCells(cellCount: number) {
  if (!Number.isInteger(cellCount) || cellCount < 1) fail("bad_request", "cell count must be a whole number", "cellCount");
}

function requireSprouted(sprouted: number | undefined) {
  if (sprouted === undefined) return;
  if (!Number.isInteger(sprouted) || sprouted < 0) fail("bad_request", "sprouted count must be a whole number", "sproutedCount");
}

function requireName(name: string) {
  if (name.trim() === "") fail("bad_request", "name is required", "name");
}

async function load(
  ctx: QueryCtx | MutationCtx,
  filter: { status?: string; cropSlug?: string; location?: string; includeFinished?: boolean },
) {
  const status = filter.status;
  const cropSlug = filter.cropSlug;
  const location = filter.location;
  let rows;
  if (status && isTrayStatus(status)) {
    rows = await ctx.db.query("trays").withIndex("by_status", (q) => q.eq("status", status)).collect();
  } else if (cropSlug) {
    rows = await ctx.db.query("trays").withIndex("by_crop", (q) => q.eq("cropSlug", cropSlug)).collect();
  } else if (location && isTrayLocation(location)) {
    rows = await ctx.db.query("trays").withIndex("by_location", (q) => q.eq("location", location)).collect();
  } else {
    rows = await ctx.db.query("trays").collect();
  }
  return rows.filter((row) => {
    if (filter.cropSlug && row.cropSlug !== filter.cropSlug) return false;
    if (filter.location && row.location !== filter.location) return false;
    if (filter.status) return row.status === filter.status;
    if (filter.includeFinished) return true;
    return !FINISHED.has(row.status);
  });
}

export const listInternal = internalQuery({
  args: {
    status: v.optional(trayStatus),
    cropSlug: v.optional(v.string()),
    location: v.optional(trayLocation),
    includeFinished: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const rows = await load(ctx, args);
    return rows.map(trayJson);
  },
});

export const getInternal = internalQuery({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("trays", args.id);
    if (!id) fail("not_found", "not found");
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found");
    return trayJson(doc);
  },
});

export const createInternal = internalMutation({
  args: {
    name: v.string(),
    cropSlug: v.string(),
    packetId: v.optional(v.string()),
    location: trayLocation,
    plantedAt: v.number(),
    cellCount: v.number(),
    sproutedCount: v.optional(v.number()),
    status: v.optional(trayStatus),
    notes: v.optional(v.string()),
    idempotencyKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    requireName(args.name);
    await requireStoredCrop(ctx, args.cropSlug);
    requireCells(args.cellCount);
    requireSprouted(args.sproutedCount);
    const held = await claim(ctx, "trays", args.idempotencyKey);
    if (held.id) {
      const existingId = ctx.db.normalizeId("trays", held.id);
      const existing = existingId ? await ctx.db.get(existingId) : null;
      if (existing) return { ...trayJson(existing), replayed: true };
    }
    const packetId = await packetOrNull(ctx, args.packetId);
    const id = await ctx.db.insert("trays", {
      name: args.name.trim(),
      cropSlug: args.cropSlug,
      packetId,
      location: args.location,
      plantedAt: args.plantedAt,
      cellCount: args.cellCount,
      sproutedCount: args.sproutedCount,
      status: args.status ?? "sown",
      notes: clean(args.notes),
    });
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found");
    if (held.key) await remember(ctx, "trays", held.key, id);
    return held.key ? { ...trayJson(doc), replayed: false } : trayJson(doc);
  },
});

export const patchInternal = internalMutation({
  args: {
    id: v.string(),
    name: v.optional(v.string()),
    cropSlug: v.optional(v.string()),
    packetId: v.optional(v.union(v.string(), v.null())),
    location: v.optional(trayLocation),
    plantedAt: v.optional(v.number()),
    cellCount: v.optional(v.number()),
    sproutedCount: v.optional(v.union(v.number(), v.null())),
    status: v.optional(trayStatus),
    notes: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("trays", args.id);
    if (!id) fail("not_found", "not found");
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found");
    if (args.name !== undefined) requireName(args.name);
    if (args.cropSlug !== undefined) await requireStoredCrop(ctx, args.cropSlug);
    if (args.cellCount !== undefined) requireCells(args.cellCount);
    if (typeof args.sproutedCount === "number") requireSprouted(args.sproutedCount);
    const packetId = args.packetId === undefined ? doc.packetId : await packetOrNull(ctx, args.packetId ?? undefined);
    const { _id, _creationTime, ...rest } = doc;
    await ctx.db.replace(id, {
      ...rest,
      name: args.name?.trim() ?? rest.name,
      cropSlug: args.cropSlug ?? rest.cropSlug,
      packetId,
      location: args.location ?? rest.location,
      plantedAt: args.plantedAt ?? rest.plantedAt,
      cellCount: args.cellCount ?? rest.cellCount,
      sproutedCount: args.sproutedCount === undefined ? rest.sproutedCount : args.sproutedCount ?? undefined,
      status: args.status ?? rest.status,
      notes: args.notes === undefined ? rest.notes : clean(args.notes ?? undefined),
    });
    const next = await ctx.db.get(id);
    if (!next) fail("not_found", "not found");
    return trayJson(next);
  },
});

export const save = mutation({
  args: {
    id: v.string(),
    name: v.string(),
    cropSlug: v.string(),
    location: v.string(),
    status: v.string(),
    cellCount: v.number(),
    sproutedCount: v.number(),
    notes: v.string(),
    plantedAt: v.number(),
  },
  handler: async (ctx, args) =>
    caught(async () => {
      requireName(args.name);
      await requireStoredCrop(ctx, args.cropSlug);
      requireCells(args.cellCount);
      requireSprouted(args.sproutedCount);
      if (!isTrayLocation(args.location)) fail("bad_request", "unknown location");
      if (!isTrayStatus(args.status)) fail("bad_request", "unknown status");
      const fields = {
        name: args.name.trim(),
        cropSlug: args.cropSlug,
        location: args.location,
        status: args.status,
        cellCount: args.cellCount,
        sproutedCount: args.sproutedCount,
        notes: clean(args.notes),
      };
      if (args.id === "") {
        await ctx.db.insert("trays", { ...fields, plantedAt: args.plantedAt });
        return;
      }
      const id = ctx.db.normalizeId("trays", args.id);
      if (!id) fail("not_found", "not found");
      const doc = await ctx.db.get(id);
      if (!doc) fail("not_found", "not found");
      await ctx.db.patch(id, fields);
    }),
});

export const removeInternal = internalMutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("trays", args.id);
    if (!id) fail("not_found", "not found", "id");
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found", "id");
    await ctx.db.delete(id);
    return { id: args.id, deleted: true };
  },
});

export const remove = mutation({
  args: { id: v.string() },
  handler: async (ctx, args) =>
    caught(async () => {
      const id = ctx.db.normalizeId("trays", args.id);
      if (!id) fail("not_found", "not found");
      const doc = await ctx.db.get(id);
      if (!doc) fail("not_found", "not found");
      await ctx.db.delete(id);
    }),
});

async function packetOrNull(ctx: MutationCtx, id: string | undefined) {
  if (!id) return undefined;
  const packetId = ctx.db.normalizeId("packets", id);
  if (!packetId) fail("bad_request", "unknown packet", "packetId");
  const packet = await ctx.db.get(packetId);
  if (!packet) fail("bad_request", "unknown packet", "packetId");
  return packetId;
}

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? undefined : trimmed;
}
