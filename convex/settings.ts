import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { fail } from "./fail";

export const DEFAULT_LAT = 30.48;
export const DEFAULT_LON = -98.15;
export const DEFAULT_WIND_MPH = 25;

export const read = internalQuery({
  args: {},
  handler: async (ctx) => {
    const row = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    return { lat: row?.lat ?? DEFAULT_LAT, lon: row?.lon ?? DEFAULT_LON, windRiskMph: row?.windRiskMph ?? DEFAULT_WIND_MPH };
  },
});

export const save = internalMutation({
  args: { lat: v.optional(v.number()), lon: v.optional(v.number()), windRiskMph: v.optional(v.number()) },
  handler: async (ctx, args) => {
    if (args.lat === undefined && args.lon === undefined && args.windRiskMph === undefined) {
      fail("bad_request", "lat, lon, or windRiskMph is required", "lat");
    }
    if ((args.lat === undefined) !== (args.lon === undefined)) fail("bad_request", "lat and lon are set together", "lon");
    if (args.lat !== undefined && (args.lat < -90 || args.lat > 90)) fail("bad_request", "lat must be between -90 and 90", "lat");
    if (args.lon !== undefined && (args.lon < -180 || args.lon > 180)) fail("bad_request", "lon must be between -180 and 180", "lon");
    if (args.windRiskMph !== undefined && (!Number.isFinite(args.windRiskMph) || args.windRiskMph < 0 || args.windRiskMph > 150)) {
      fail("bad_request", "windRiskMph must be from 0 to 150", "windRiskMph");
    }
    const row = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    const lat = args.lat ?? row?.lat ?? DEFAULT_LAT;
    const lon = args.lon ?? row?.lon ?? DEFAULT_LON;
    const windRiskMph = args.windRiskMph ?? row?.windRiskMph ?? DEFAULT_WIND_MPH;
    if (row) await ctx.db.patch(row._id, { lat, lon, windRiskMph });
    else await ctx.db.insert("settings", { key: "garden", lat, lon, windRiskMph });
    return { lat, lon, windRiskMph };
  },
});
