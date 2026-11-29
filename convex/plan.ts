import { v } from "convex/values";
import { internalQuery } from "./_generated/server";
import { planPackets, upcomingStarts } from "../shared/plan";

export const load = internalQuery({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const crops = await ctx.db.query("crops").collect();
    const packets = await ctx.db.query("packets").collect();
    const starts = planPackets(
      packets.map((row) => ({ id: row._id, cropSlug: row.cropSlug, variety: row.variety ?? null, status: row.status })),
      crops,
      args.now,
    );
    return { now: args.now, starts, soon: upcomingStarts(starts, args.now) };
  },
});
