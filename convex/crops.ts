import { v } from "convex/values";
import { internalMutation, internalQuery, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { CHECKLIST, MONTHS, REMINDERS, RULES, SITE, type CropKind, type Season } from "../shared/catalog";
import { presentGuide, type CheckView } from "../shared/garden";
import { fail } from "./fail";
import { claim, remember } from "./idempotency";
import { cropKind, season } from "./schema";

export const guide = query({
  args: {},
  handler: async (ctx) => {
    const stored = await ctx.db.query("checklistItems").withIndex("by_sort").collect();
    const items: CheckView[] =
      stored.length === 0
        ? CHECKLIST.map((item) => ({ ...item, done: false }))
        : stored.map((item) => ({ key: item.key, title: item.title, done: item.done, sort: item.sort }));
    return presentGuide(items, Date.now());
  },
});

const KINDS = new Set<CropKind>(["veggie", "herb"]);
const SEASONS = new Set<Season>(["earlySpring", "spring", "fall"]);

export function cropJson(doc: Doc<"crops">) {
  return {
    id: doc._id,
    slug: doc.slug,
    name: doc.name,
    kind: doc.kind,
    seasons: doc.seasons,
    startSeeds: doc.startSeeds,
    plantOut: doc.plantOut,
    startWhere: doc.startWhere,
    soilTemp: doc.soilTemp,
    tip: doc.tip,
    depth: doc.depth ?? null,
    germTemp: doc.germTemp ?? null,
    daysToGerminate: doc.daysToGerminate ?? null,
    weeksIndoors: doc.weeksIndoors ?? null,
    edited: doc.edited === true,
  };
}

export async function requireStoredCrop(ctx: QueryCtx | MutationCtx, slug: string) {
  const row = await ctx.db.query("crops").withIndex("by_slug", (q) => q.eq("slug", slug)).unique();
  if (!row) fail("bad_request", "unknown crop", "cropSlug");
  return row;
}

function requireSlug(slug: string) {
  if (!/^[a-z][a-z0-9_]{0,40}$/.test(slug)) fail("bad_request", "slug must be lowercase letters, numbers, or underscores", "slug");
}

function requireSeasons(seasons: string[]) {
  if (seasons.length === 0 || seasons.some((item) => !SEASONS.has(item as Season))) {
    fail("bad_request", "seasons must be earlySpring, spring, or fall", "seasons");
  }
}

export const listInternal = internalQuery({
  args: { kind: v.optional(cropKind), season: v.optional(season) },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query("crops").collect();
    return rows
      .filter((row) => (args.kind ? row.kind === args.kind : true))
      .filter((row) => (args.season ? row.seasons.includes(args.season!) : true))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(cropJson);
  },
});

export const getInternal = internalQuery({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("crops").withIndex("by_slug", (q) => q.eq("slug", args.slug)).unique();
    if (!row) fail("not_found", "not found", "slug");
    return cropJson(row);
  },
});

export const createInternal = internalMutation({
  args: {
    slug: v.string(),
    name: v.string(),
    kind: v.string(),
    seasons: v.array(v.string()),
    startSeeds: v.string(),
    plantOut: v.string(),
    startWhere: v.string(),
    soilTemp: v.string(),
    tip: v.string(),
    depth: v.optional(v.string()),
    germTemp: v.optional(v.string()),
    daysToGerminate: v.optional(v.number()),
    weeksIndoors: v.optional(v.string()),
    idempotencyKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    requireSlug(args.slug);
    if (args.name.trim() === "") fail("bad_request", "name is required", "name");
    if (!KINDS.has(args.kind as CropKind)) fail("bad_request", "kind must be veggie or herb", "kind");
    requireSeasons(args.seasons);
    for (const key of ["startSeeds", "plantOut", "startWhere", "soilTemp", "tip"] as const) {
      if (args[key].trim() === "") fail("bad_request", `${key} is required`, key);
    }
    const existing = await ctx.db.query("crops").withIndex("by_slug", (q) => q.eq("slug", args.slug)).unique();
    if (existing) return { ...cropJson(existing), replayed: true };
    const held = await claim(ctx, "crops", args.idempotencyKey);
    if (held.id) {
      const again = await ctx.db.query("crops").withIndex("by_slug", (q) => q.eq("slug", held.id!)).unique();
      if (again) return { ...cropJson(again), replayed: true };
    }
    const id = await ctx.db.insert("crops", {
      slug: args.slug,
      name: args.name.trim(),
      kind: args.kind as CropKind,
      seasons: args.seasons as Season[],
      startSeeds: args.startSeeds.trim(),
      plantOut: args.plantOut.trim(),
      startWhere: args.startWhere.trim(),
      soilTemp: args.soilTemp.trim(),
      tip: args.tip.trim(),
      depth: cleanOptional(args.depth),
      germTemp: cleanOptional(args.germTemp),
      daysToGerminate: args.daysToGerminate,
      weeksIndoors: cleanOptional(args.weeksIndoors),
      edited: true,
    });
    if (held.key) await remember(ctx, "crops", held.key, args.slug);
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found");
    return held.key ? { ...cropJson(doc), replayed: false } : cropJson(doc);
  },
});

export const patchInternal = internalMutation({
  args: {
    slug: v.string(),
    name: v.optional(v.string()),
    kind: v.optional(v.string()),
    seasons: v.optional(v.array(v.string())),
    startSeeds: v.optional(v.string()),
    plantOut: v.optional(v.string()),
    startWhere: v.optional(v.string()),
    soilTemp: v.optional(v.string()),
    tip: v.optional(v.string()),
    depth: v.optional(v.union(v.string(), v.null())),
    germTemp: v.optional(v.union(v.string(), v.null())),
    daysToGerminate: v.optional(v.union(v.number(), v.null())),
    weeksIndoors: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("crops").withIndex("by_slug", (q) => q.eq("slug", args.slug)).unique();
    if (!row) fail("not_found", "not found", "slug");
    if (args.name !== undefined && args.name.trim() === "") fail("bad_request", "name is required", "name");
    if (args.kind !== undefined && !KINDS.has(args.kind as CropKind)) fail("bad_request", "kind must be veggie or herb", "kind");
    if (args.seasons !== undefined) requireSeasons(args.seasons);
    const text = (key: "startSeeds" | "plantOut" | "startWhere" | "soilTemp" | "tip") => {
      const value = args[key];
      if (value === undefined) return row[key];
      if (value.trim() === "") fail("bad_request", `${key} is required`, key);
      return value.trim();
    };
    await ctx.db.patch(row._id, {
      name: args.name?.trim() ?? row.name,
      kind: (args.kind as CropKind | undefined) ?? row.kind,
      seasons: (args.seasons as Season[] | undefined) ?? row.seasons,
      startSeeds: text("startSeeds"),
      plantOut: text("plantOut"),
      startWhere: text("startWhere"),
      soilTemp: text("soilTemp"),
      tip: text("tip"),
      depth: optionalText(args.depth, row.depth),
      germTemp: optionalText(args.germTemp, row.germTemp),
      daysToGerminate: args.daysToGerminate === undefined ? row.daysToGerminate : args.daysToGerminate ?? undefined,
      weeksIndoors: optionalText(args.weeksIndoors, row.weeksIndoors),
      edited: true,
    });
    const next = await ctx.db.get(row._id);
    if (!next) fail("not_found", "not found");
    return cropJson(next);
  },
});

export const removeInternal = internalMutation({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("crops").withIndex("by_slug", (q) => q.eq("slug", args.slug)).unique();
    if (!row) fail("not_found", "not found", "slug");
    const packet = await ctx.db.query("packets").withIndex("by_crop", (q) => q.eq("cropSlug", args.slug)).take(1);
    const tray = await ctx.db.query("trays").withIndex("by_crop", (q) => q.eq("cropSlug", args.slug)).take(1);
    if (packet.length > 0 || tray.length > 0) fail("conflict", "crop is used by a packet or tray", "slug");
    await ctx.db.delete(row._id);
    return { slug: args.slug, deleted: true };
  },
});

function cleanOptional(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? undefined : trimmed;
}

function optionalText(value: string | null | undefined, current: string | undefined): string | undefined {
  if (value === undefined) return current;
  return cleanOptional(value ?? undefined);
}

export const guideInternal = internalQuery({
  args: {},
  handler: async (ctx) => {
    const stored = await ctx.db.query("crops").collect();
    const months = await ctx.db.query("monthNotes").withIndex("by_sort").collect();
    const rules = await ctx.db.query("rules").withIndex("by_sort").collect();
    const reminders = await ctx.db.query("reminders").collect();
    return {
      site: SITE,
      rules: rules.length === 0 ? RULES : rules.map((row) => ({ id: row.key, title: row.title, detail: row.detail })),
      months: months.length === 0 ? MONTHS : months.map((row) => ({ lead: row.lead, title: row.title, detail: row.detail })),
      reminders: reminders.length === 0 ? REMINDERS : reminders.map((row) => ({ slug: row.slug, type: row.type, month: row.month, day: row.day, title: row.title })),
      crops: stored.sort((a, b) => a.name.localeCompare(b.name)).map(cropJson),
    };
  },
});

