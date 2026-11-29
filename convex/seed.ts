import { mutation } from "./_generated/server";
import { CHECKLIST, CROPS } from "../shared/catalog";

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
    return { crops: CROPS.length, checklist: CHECKLIST.length };
  },
});
