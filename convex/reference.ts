import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { fail } from "./fail";
import { reminderType } from "./schema";

function text(value: string, field: string) {
  if (value.trim() === "") fail("bad_request", `${field} is required`, field);
  return value.trim();
}

export const months = internalQuery({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("monthNotes").withIndex("by_sort").collect();
    return rows.map((row) => ({ lead: row.lead, title: row.title, detail: row.detail, sort: row.sort, edited: row.edited === true }));
  },
});

export const month = internalQuery({
  args: { lead: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("monthNotes").withIndex("by_lead", (q) => q.eq("lead", args.lead)).unique();
    if (!row) fail("not_found", "not found", "lead");
    return { lead: row.lead, title: row.title, detail: row.detail, sort: row.sort, edited: row.edited === true };
  },
});

export const saveMonth = internalMutation({
  args: { lead: v.string(), title: v.string(), detail: v.string(), sort: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const lead = text(args.lead, "lead");
    const title = text(args.title, "title");
    const detail = text(args.detail, "detail");
    const existing = await ctx.db.query("monthNotes").withIndex("by_lead", (q) => q.eq("lead", lead)).unique();
    if (existing) {
      await ctx.db.patch(existing._id, { title, detail, sort: args.sort ?? existing.sort, edited: true });
      return { lead, title, detail, sort: args.sort ?? existing.sort, edited: true, replayed: true };
    }
    const rows = await ctx.db.query("monthNotes").collect();
    const sort = args.sort ?? rows.length;
    await ctx.db.insert("monthNotes", { lead, title, detail, sort, edited: true });
    return { lead, title, detail, sort, edited: true, replayed: false };
  },
});

export const patchMonth = internalMutation({
  args: { lead: v.string(), title: v.optional(v.string()), detail: v.optional(v.string()), sort: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("monthNotes").withIndex("by_lead", (q) => q.eq("lead", args.lead)).unique();
    if (!row) fail("not_found", "not found", "lead");
    const title = args.title === undefined ? row.title : text(args.title, "title");
    const detail = args.detail === undefined ? row.detail : text(args.detail, "detail");
    await ctx.db.patch(row._id, { title, detail, sort: args.sort ?? row.sort, edited: true });
    return { lead: row.lead, title, detail, sort: args.sort ?? row.sort, edited: true };
  },
});

export const resetMonth = internalMutation({
  args: { lead: v.string(), detail: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("monthNotes").withIndex("by_lead", (q) => q.eq("lead", args.lead)).unique();
    if (!row) fail("not_found", "not found", "lead");
    await ctx.db.patch(row._id, { detail: args.detail, edited: false });
    return { lead: row.lead, detail: args.detail, edited: false };
  },
});

export const removeMonth = internalMutation({
  args: { lead: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("monthNotes").withIndex("by_lead", (q) => q.eq("lead", args.lead)).unique();
    if (!row) fail("not_found", "not found", "lead");
    await ctx.db.delete(row._id);
    return { lead: args.lead, deleted: true };
  },
});

export const rules = internalQuery({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("rules").withIndex("by_sort").collect();
    return rows.map((row) => ({ id: row.key, title: row.title, detail: row.detail, sort: row.sort, edited: row.edited === true }));
  },
});

export const rule = internalQuery({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("rules").withIndex("by_key", (q) => q.eq("key", args.id)).unique();
    if (!row) fail("not_found", "not found", "id");
    return { id: row.key, title: row.title, detail: row.detail, sort: row.sort, edited: row.edited === true };
  },
});

export const saveRule = internalMutation({
  args: { id: v.string(), title: v.string(), detail: v.string(), sort: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const key = text(args.id, "id");
    const title = text(args.title, "title");
    const detail = text(args.detail, "detail");
    const existing = await ctx.db.query("rules").withIndex("by_key", (q) => q.eq("key", key)).unique();
    if (existing) return { id: key, title: existing.title, detail: existing.detail, sort: existing.sort, edited: existing.edited === true, replayed: true };
    const rows = await ctx.db.query("rules").collect();
    const sort = args.sort ?? rows.length + 1;
    await ctx.db.insert("rules", { key, title, detail, sort, edited: true });
    return { id: key, title, detail, sort, edited: true, replayed: false };
  },
});

export const patchRule = internalMutation({
  args: { id: v.string(), title: v.optional(v.string()), detail: v.optional(v.string()), sort: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("rules").withIndex("by_key", (q) => q.eq("key", args.id)).unique();
    if (!row) fail("not_found", "not found", "id");
    const title = args.title === undefined ? row.title : text(args.title, "title");
    const detail = args.detail === undefined ? row.detail : text(args.detail, "detail");
    await ctx.db.patch(row._id, { title, detail, sort: args.sort ?? row.sort, edited: true });
    return { id: row.key, title, detail, sort: args.sort ?? row.sort, edited: true };
  },
});

export const removeRule = internalMutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("rules").withIndex("by_key", (q) => q.eq("key", args.id)).unique();
    if (!row) fail("not_found", "not found", "id");
    await ctx.db.delete(row._id);
    return { id: args.id, deleted: true };
  },
});

function reminderKey(slug: string, type: string, month: number, day: number) {
  return `${slug}:${type}:${month}:${day}`;
}

function reminderJson(row: { key: string; slug: string; type: "sow" | "transplant"; month: number; day: number; title: string; edited?: boolean }) {
  return { key: row.key, slug: row.slug, type: row.type, month: row.month, day: row.day, title: row.title, edited: row.edited === true };
}

export const reminders = internalQuery({
  args: { slug: v.optional(v.string()), month: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query("reminders").collect();
    return rows
      .filter((row) => (args.slug ? row.slug === args.slug : true) && (args.month ? row.month === args.month : true))
      .sort((a, b) => a.month - b.month || a.day - b.day || a.title.localeCompare(b.title))
      .map(reminderJson);
  },
});

export const reminder = internalQuery({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("reminders").withIndex("by_key", (q) => q.eq("key", args.key)).unique();
    if (!row) fail("not_found", "not found", "key");
    return reminderJson(row);
  },
});

export const saveReminder = internalMutation({
  args: { slug: v.string(), type: reminderType, month: v.number(), day: v.number(), title: v.string() },
  handler: async (ctx, args) => {
    const slug = text(args.slug, "slug");
    const title = text(args.title, "title");
    if (args.month < 1 || args.month > 12) fail("bad_request", "month must be 1–12", "month");
    if (args.day < 1 || args.day > 31) fail("bad_request", "day must be 1–31", "day");
    const key = reminderKey(slug, args.type, args.month, args.day);
    const existing = await ctx.db.query("reminders").withIndex("by_key", (q) => q.eq("key", key)).unique();
    if (existing) return { ...reminderJson(existing), replayed: true };
    await ctx.db.insert("reminders", { key, slug, type: args.type, month: args.month, day: args.day, title, edited: true });
    const row = await ctx.db.query("reminders").withIndex("by_key", (q) => q.eq("key", key)).unique();
    if (!row) fail("not_found", "not found");
    return { ...reminderJson(row), replayed: false };
  },
});

export const patchReminder = internalMutation({
  args: { key: v.string(), title: v.optional(v.string()), month: v.optional(v.number()), day: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("reminders").withIndex("by_key", (q) => q.eq("key", args.key)).unique();
    if (!row) fail("not_found", "not found", "key");
    const title = args.title === undefined ? row.title : text(args.title, "title");
    const month = args.month ?? row.month;
    const day = args.day ?? row.day;
    if (month < 1 || month > 12) fail("bad_request", "month must be 1–12", "month");
    if (day < 1 || day > 31) fail("bad_request", "day must be 1–31", "day");
    const key = reminderKey(row.slug, row.type, month, day);
    await ctx.db.patch(row._id, { title, month, day, key, edited: true });
    return { key, slug: row.slug, type: row.type, month, day, title, edited: true };
  },
});

export const removeReminder = internalMutation({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("reminders").withIndex("by_key", (q) => q.eq("key", args.key)).unique();
    if (!row) fail("not_found", "not found", "key");
    await ctx.db.delete(row._id);
    return { key: args.key, deleted: true };
  },
});
