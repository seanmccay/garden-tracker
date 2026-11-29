import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import { requireStoredCrop } from "./crops";
import {
  cueMatch,
  isCueKey,
  isTaskStatus,
  type CueKey,
  type PlainTask,
  type TaskStatus,
} from "../shared/garden";
import { plainTask } from "./docs";
import { caught, fail } from "./fail";
import { claim, remember } from "./idempotency";
import { taskStatus, taskType } from "./schema";
import { dayStart, shadeWindow } from "../shared/time";

async function allTasks(ctx: QueryCtx | MutationCtx): Promise<PlainTask[]> {
  const rows = await ctx.db.query("tasks").withIndex("by_dueAt").collect();
  return rows.map(plainTask);
}

export const listInternal = internalQuery({
  args: {
    status: v.optional(taskStatus),
    type: v.optional(taskType),
    from: v.optional(v.number()),
    to: v.optional(v.number()),
    cropSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    let rows = await ctx.db.query("tasks").withIndex("by_dueAt").collect();
    if (args.status) rows = rows.filter((row) => row.status === args.status);
    if (args.type) rows = rows.filter((row) => row.type === args.type);
    if (args.cropSlug) rows = rows.filter((row) => row.cropSlug === args.cropSlug);
    if (args.from !== undefined) rows = rows.filter((row) => row.dueAt >= args.from!);
    if (args.to !== undefined) rows = rows.filter((row) => row.dueAt <= args.to!);
    return rows.map(plainTask);
  },
});

export const getInternal = internalQuery({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("tasks", args.id);
    if (!id) fail("not_found", "not found");
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found");
    return plainTask(doc);
  },
});

export const createInternal = internalMutation({
  args: {
    type: taskType,
    title: v.string(),
    dueAt: v.number(),
    cropSlug: v.optional(v.string()),
    trayId: v.optional(v.string()),
    packetId: v.optional(v.string()),
    notes: v.optional(v.string()),
    tempF: v.optional(v.number()),
    idempotencyKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (args.title.trim() === "") fail("bad_request", "title is required", "title");
    if (args.cropSlug) await requireStoredCrop(ctx, args.cropSlug);
    const held = await claim(ctx, "tasks", args.idempotencyKey);
    if (held.id) {
      const existingId = ctx.db.normalizeId("tasks", held.id);
      const existing = existingId ? await ctx.db.get(existingId) : null;
      if (existing) return { ...plainTask(existing), replayed: true };
    }
    const id = await ctx.db.insert("tasks", {
      type: args.type,
      title: args.title.trim(),
      dueAt: args.dueAt,
      cropSlug: args.cropSlug,
      trayId: await trayRef(ctx, args.trayId),
      packetId: await packetRef(ctx, args.packetId),
      status: args.type === "log_temp" ? "done" : "open",
      source: "sprout",
      notes: clean(args.notes),
      tempF: args.tempF,
      completedAt: args.type === "log_temp" ? args.dueAt : undefined,
    });
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found");
    if (held.key) await remember(ctx, "tasks", held.key, id);
    return held.key ? { ...plainTask(doc), replayed: false } : plainTask(doc);
  },
});

export const patchInternal = internalMutation({
  args: {
    id: v.string(),
    type: v.optional(taskType),
    title: v.optional(v.string()),
    dueAt: v.optional(v.number()),
    cropSlug: v.optional(v.union(v.string(), v.null())),
    trayId: v.optional(v.union(v.string(), v.null())),
    packetId: v.optional(v.union(v.string(), v.null())),
    notes: v.optional(v.union(v.string(), v.null())),
    tempF: v.optional(v.union(v.number(), v.null())),
    status: v.optional(taskStatus),
    now: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("tasks", args.id);
    if (!id) fail("not_found", "not found");
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found");
    if (args.title !== undefined && args.title.trim() === "") fail("bad_request", "title is required", "title");
    if (args.cropSlug) await requireStoredCrop(ctx, args.cropSlug);
    const status = args.status ?? doc.status;
    const now = args.now ?? Date.now();
    const { _id, _creationTime, ...rest } = doc;
    await ctx.db.replace(id, {
      ...rest,
      type: args.type ?? rest.type,
      title: args.title?.trim() ?? rest.title,
      dueAt: args.dueAt ?? rest.dueAt,
      cropSlug: args.cropSlug === undefined ? rest.cropSlug : args.cropSlug ?? undefined,
      trayId: args.trayId === undefined ? rest.trayId : await trayRef(ctx, args.trayId ?? undefined),
      packetId: args.packetId === undefined ? rest.packetId : await packetRef(ctx, args.packetId ?? undefined),
      notes: args.notes === undefined ? rest.notes : clean(args.notes ?? undefined),
      tempF: args.tempF === undefined ? rest.tempF : args.tempF ?? undefined,
      status,
      completedAt: status === "open" ? undefined : args.status ? now : rest.completedAt,
    });
    const next = await ctx.db.get(id);
    if (!next) fail("not_found", "not found");
    return plainTask(next);
  },
});

export const setStatus = mutation({
  args: { id: v.string(), status: v.string(), now: v.number() },
  handler: async (ctx, args) =>
    caught(async () => {
      if (!isTaskStatus(args.status)) fail("bad_request", "unknown status");
      await writeStatus(ctx, args.id, args.status, args.now);
    }),
});

export const setCue = mutation({
  args: { key: v.string(), done: v.boolean(), now: v.number() },
  handler: async (ctx, args) =>
    caught(async () => {
      if (!isCueKey(args.key)) fail("bad_request", "unknown cue");
      await writeCue(ctx, args.key, args.done, args.now);
    }),
});

export const add = mutation({
  args: { title: v.string(), now: v.number() },
  handler: async (ctx, args) =>
    caught(async () => {
      if (args.title.trim() === "") fail("bad_request", "title is required");
      await ctx.db.insert("tasks", {
        type: "other",
        title: args.title.trim(),
        dueAt: args.now,
        status: "open",
        source: "user",
      });
    }),
});

export const logTemp = mutation({
  args: { tempF: v.number(), now: v.number() },
  handler: async (ctx, args) =>
    caught(async () => {
      if (!Number.isFinite(args.tempF)) fail("bad_request", "temperature is required");
      await ctx.db.insert("tasks", {
        type: "log_temp",
        title: "Tray temp",
        dueAt: args.now,
        status: "done",
        source: "user",
        tempF: args.tempF,
        completedAt: args.now,
      });
    }),
});

export async function writeStatus(ctx: MutationCtx, id: string, status: TaskStatus, now: number) {
  const taskId = ctx.db.normalizeId("tasks", id);
  if (!taskId) fail("not_found", "not found");
  const doc = await ctx.db.get(taskId);
  if (!doc) fail("not_found", "not found");
  const { _id, _creationTime, ...rest } = doc;
  await ctx.db.replace(taskId, {
    ...rest,
    status,
    completedAt: status === "open" ? undefined : now,
  });
}

export async function writeCue(ctx: MutationCtx, key: CueKey, done: boolean, now: number) {
  const tasks = await allTasks(ctx);
  const match = cueMatch(tasks, key, now);
  const status: TaskStatus = done ? "done" : "open";
  if (match) {
    await writeStatus(ctx, match.id, status, now);
    return;
  }
  if (key === "frostZip") fail("bad_request", "No frost task.");
  const desired =
    key === "unzip"
      ? { type: "unzip" as const, title: "Unzip the pop-up", dueAt: dayStart(now) }
      : { type: "shade" as const, title: "Shade cloth on", dueAt: shadeWindow(now).start };
  await ctx.db.insert("tasks", {
    type: desired.type,
    title: desired.title,
    dueAt: desired.dueAt,
    status,
    source: "system",
    completedAt: status === "open" ? undefined : now,
  });
}

async function trayRef(ctx: MutationCtx, id: string | undefined) {
  if (!id) return undefined;
  const normalized = ctx.db.normalizeId("trays", id);
  if (!normalized || !(await ctx.db.get(normalized))) fail("bad_request", "unknown tray", "trayId");
  return normalized;
}

async function packetRef(ctx: MutationCtx, id: string | undefined) {
  if (!id) return undefined;
  const normalized = ctx.db.normalizeId("packets", id);
  if (!normalized || !(await ctx.db.get(normalized))) fail("bad_request", "unknown packet", "packetId");
  return normalized;
}

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? undefined : trimmed;
}

export const removeInternal = internalMutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("tasks", args.id);
    if (!id) fail("not_found", "not found", "id");
    const doc = await ctx.db.get(id);
    if (!doc) fail("not_found", "not found", "id");
    await ctx.db.delete(id);
    return { id: args.id, deleted: true };
  },
});

export async function readTasks(ctx: QueryCtx | MutationCtx) {
  return allTasks(ctx);
}
