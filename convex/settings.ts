import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { fail } from "./fail";

export const DEFAULT_LAT = 30.48;
export const DEFAULT_LON = -98.15;

export const read = internalQuery({
  args: {},
  handler: async (ctx) => {
    const row = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    return { lat: row?.lat ?? DEFAULT_LAT, lon: row?.lon ?? DEFAULT_LON };
  },
});

export const save = internalMutation({
  args: { lat: v.number(), lon: v.number() },
  handler: async (ctx, args) => {
    if (args.lat < -90 || args.lat > 90) fail("bad_request", "lat must be between -90 and 90", "lat");
    if (args.lon < -180 || args.lon > 180) fail("bad_request", "lon must be between -180 and 180", "lon");
    const row = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    if (row) await ctx.db.patch(row._id, { lat: args.lat, lon: args.lon });
    else await ctx.db.insert("settings", { key: "garden", lat: args.lat, lon: args.lon });
    return { lat: args.lat, lon: args.lon };
  },
});
