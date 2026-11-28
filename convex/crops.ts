import { query } from "./_generated/server";
import { CHECKLIST } from "../shared/catalog";
import { presentGuide, type CheckView } from "../shared/garden";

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
