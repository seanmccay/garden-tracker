import { mutation } from "./_generated/server";
import { CHECKLIST, CROPS, MONTHS, REMINDERS, RULES } from "../shared/catalog";

export const run = mutation({
  args: {},
  handler: async (ctx) => {
    for (const crop of CROPS) {
      const existing = await ctx.db.query("crops").withIndex("by_slug", (q) => q.eq("slug", crop.slug)).unique();
      if (existing) {
        if (!existing.edited) await ctx.db.patch(existing._id, crop);
      } else await ctx.db.insert("crops", crop);
    }
    for (const item of CHECKLIST) {
      const existing = await ctx.db
        .query("checklistItems")
        .withIndex("by_key", (q) => q.eq("key", item.key))
        .unique();
      if (existing) {
        if (!existing.edited) await ctx.db.patch(existing._id, { title: item.title, sort: item.sort });
      }
      else await ctx.db.insert("checklistItems", { ...item, done: false });
    }
    for (const [index, month] of MONTHS.entries()) {
      const existing = await ctx.db.query("monthNotes").withIndex("by_lead", (q) => q.eq("lead", month.lead)).unique();
      if (existing) {
        if (!existing.edited) await ctx.db.patch(existing._id, { title: month.title, detail: month.detail, sort: index });
      } else await ctx.db.insert("monthNotes", { ...month, sort: index });
    }
    for (const [index, rule] of RULES.entries()) {
      const existing = await ctx.db.query("rules").withIndex("by_key", (q) => q.eq("key", rule.id)).unique();
      if (existing) {
        if (!existing.edited) await ctx.db.patch(existing._id, { title: rule.title, detail: rule.detail, sort: index });
      } else await ctx.db.insert("rules", { key: rule.id, title: rule.title, detail: rule.detail, sort: index });
    }
    for (const reminder of REMINDERS) {
      const key = `${reminder.slug}:${reminder.type}:${reminder.month}:${reminder.day}`;
      const existing = await ctx.db.query("reminders").withIndex("by_key", (q) => q.eq("key", key)).unique();
      if (existing) {
        if (!existing.edited) await ctx.db.patch(existing._id, { title: reminder.title, slug: reminder.slug, type: reminder.type, month: reminder.month, day: reminder.day });
      } else await ctx.db.insert("reminders", { key, ...reminder });
    }
    const settings = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    if (!settings) await ctx.db.insert("settings", { key: "garden", lat: 30.48, lon: -98.15, windRiskMph: 25 });
    else if (settings.windRiskMph === undefined) await ctx.db.patch(settings._id, { windRiskMph: 25 });
    return { crops: CROPS.length, checklist: CHECKLIST.length, months: MONTHS.length, rules: RULES.length, reminders: REMINDERS.length };
  },
});
