import { v } from "convex/values";
import { action, internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import {
  dailyWind,
  flagWind,
  hourlyWind,
  parseAlerts,
  parseForecast,
  windAlerts,
  type AlertFeature,
  type ForecastPeriod,
  type GridSample,
  type HourlyWindPeriod,
} from "../shared/nws";
import { DEFAULT_LAT, DEFAULT_LON, DEFAULT_WIND_MPH } from "./settings";

const USER_AGENT = "shelbys-garden (github.com/seanmccay)";

function empty(windRiskMph = DEFAULT_WIND_MPH) {
  return {
    fetchedAt: null,
    lat: DEFAULT_LAT,
    lon: DEFAULT_LON,
    windRiskMph,
    days: [],
    hours: [],
    alerts: [],
    windAlerts: [],
    windHint: "",
    error: null as string | null,
  };
}

export const read = internalQuery({
  args: {},
  handler: async (ctx) => {
    const row = await ctx.db.query("weather").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    const settings = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", "garden")).unique();
    const windRiskMph = settings?.windRiskMph ?? DEFAULT_WIND_MPH;
    if (!row) return empty(windRiskMph);
    const days = flagWind(row.days, windRiskMph);
    const alerts = windAlerts(row.alerts);
    return {
      fetchedAt: row.fetchedAt || null,
      lat: row.lat,
      lon: row.lon,
      windRiskMph,
      days,
      hours: row.hours ?? [],
      alerts: row.alerts,
      windAlerts: alerts,
      windHint: days.some((day) => day.windRisk) ? "Stake or close the pop-up." : "",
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
        maxWindMph: v.optional(v.union(v.number(), v.null())),
        maxGustMph: v.optional(v.union(v.number(), v.null())),
      }),
    ),
    hours: v.array(
      v.object({
        at: v.string(),
        windMph: v.union(v.number(), v.null()),
        gustMph: v.union(v.number(), v.null()),
        direction: v.union(v.string(), v.null()),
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
      hours: args.hours,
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

function hourlyOf(value: unknown): HourlyWindPeriod[] {
  return periodsOf(value) as HourlyWindPeriod[];
}

function gridLayer(value: unknown, name: string): GridSample[] {
  if (typeof value !== "object" || value === null || !("properties" in value)) return [];
  const properties = (value as { properties?: Record<string, { values?: GridSample[] }> }).properties;
  return properties?.[name]?.values ?? [];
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
      const properties = (points as { properties?: { forecast?: string; forecastHourly?: string; forecastGridData?: string } }).properties;
      if (!properties?.forecast || !properties.forecastHourly || !properties.forecastGridData) throw new Error("nws points");
      const forecast = await nws(properties.forecast);
      const hourly = await nws(properties.forecastHourly);
      const grid = await nws(properties.forecastGridData);
      const alerts = await nws(`https://api.weather.gov/alerts/active?point=${lat},${lon}`);
      const hours = hourlyWind(hourlyOf(hourly), gridLayer(grid, "windGust"), gridLayer(grid, "windDirection"));
      await ctx.runMutation(internal.weather.write, {
        lat,
        lon,
        fetchedAt: Date.now(),
        days: dailyWind(parseForecast(periodsOf(forecast)), hours),
        hours,
        alerts: parseAlerts(featuresOf(alerts)),
      });
      return { ok: true };
    } catch {
      await ctx.runMutation(internal.weather.noteError, { error: "National Weather Service did not answer." });
      return { ok: false };
    }
  },
});

export const sample = action({
  args: {},
  handler: async (ctx): Promise<Record<string, unknown>> => {
    await ctx.runAction(internal.weather.refresh, {});
    const weather = await ctx.runQuery(internal.weather.read, {});
    return {
      ok: weather.hours.length > 0,
      windRiskMph: weather.windRiskMph,
      windHint: weather.windHint,
      hours: weather.hours.slice(0, 6),
      days: weather.days.map((day) => ({
        date: day.date,
        maxWindMph: day.maxWindMph ?? null,
        maxGustMph: day.maxGustMph ?? null,
        windRisk: day.windRisk,
      })),
      windAlerts: weather.windAlerts,
      error: weather.error,
    };
  },
});
