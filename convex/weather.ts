import { v } from "convex/values";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { parseAlerts, parseForecast, type AlertFeature, type ForecastPeriod } from "../shared/nws";
import { DEFAULT_LAT, DEFAULT_LON } from "./settings";

const USER_AGENT = "shelbys-garden (github.com/seanmccay)";

function empty() {
  return { fetchedAt: null, lat: DEFAULT_LAT, lon: DEFAULT_LON, days: [], alerts: [], error: null as string | null };
}

export const read = internalQuery({
  args: {},
  handler: async (ctx) => {
    const row = await ctx.db.query("weather").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    if (!row) return empty();
    return {
      fetchedAt: row.fetchedAt || null,
      lat: row.lat,
      lon: row.lon,
      days: row.days,
      alerts: row.alerts,
      error: row.error ?? null,
    };
  },
});

export const write = internalMutation({
  args: {
    lat: v.number(),
    lon: v.number(),
    fetchedAt: v.number(),
    days: v.array(
      v.object({
        date: v.string(),
        highF: v.union(v.number(), v.null()),
        lowF: v.union(v.number(), v.null()),
        frost: v.boolean(),
        heat: v.boolean(),
      }),
    ),
    alerts: v.array(v.object({ event: v.string(), headline: v.string(), severity: v.string() })),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("weather").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    const fields = {
      key: "garden" as const,
      fetchedAt: args.fetchedAt,
      lat: args.lat,
      lon: args.lon,
      days: args.days,
      alerts: args.alerts,
      ...(args.error ? { error: args.error } : {}),
    };
    if (row) await ctx.db.replace(row._id, fields);
    else await ctx.db.insert("weather", fields);
  },
});

export const noteError = internalMutation({
  args: { error: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db.query("weather").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    if (row) await ctx.db.patch(row._id, { error: args.error });
    else await ctx.db.insert("weather", { key: "garden", fetchedAt: 0, lat: DEFAULT_LAT, lon: DEFAULT_LON, days: [], alerts: [], error: args.error });
  },
});

async function nws(url: string): Promise<unknown> {
  const response = await fetch(url, { headers: { Accept: "application/geo+json", "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error(`nws ${response.status}`);
  return response.json();
}

function periodsOf(value: unknown): ForecastPeriod[] {
  if (typeof value !== "object" || value === null || !("properties" in value)) return [];
  const properties = (value as { properties?: { periods?: ForecastPeriod[] } }).properties;
  return properties?.periods ?? [];
}

function featuresOf(value: unknown): AlertFeature[] {
  if (typeof value !== "object" || value === null || !("features" in value)) return [];
  const features = (value as { features?: AlertFeature[] }).features;
  return features ?? [];
}

export const refresh = internalAction({
  args: {},
  handler: async (ctx) => {
    const place = await ctx.runQuery(internal.settings.read, {});
    const lat = place.lat;
    const lon = place.lon;
    try {
      const points = await nws(`https://api.weather.gov/points/${lat},${lon}`);
      const properties = (points as { properties?: { forecast?: string; forecastHourly?: string } }).properties;
      if (!properties?.forecast) throw new Error("nws points");
      const forecast = await nws(properties.forecast);
      if (properties.forecastHourly) await nws(properties.forecastHourly);
      const alerts = await nws(`https://api.weather.gov/alerts/active?point=${lat},${lon}`);
      await ctx.runMutation(internal.weather.write, {
        lat,
        lon,
        fetchedAt: Date.now(),
        days: parseForecast(periodsOf(forecast)),
        alerts: parseAlerts(featuresOf(alerts)),
      });
      return { ok: true };
    } catch {
      await ctx.runMutation(internal.weather.noteError, { error: "National Weather Service did not answer." });
      return { ok: false };
    }
  },
});
