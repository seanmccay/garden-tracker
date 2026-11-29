import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const season = v.union(v.literal("earlySpring"), v.literal("spring"), v.literal("fall"));
export const cropKind = v.union(v.literal("veggie"), v.literal("herb"));
export const packetStatus = v.union(
  v.literal("in_stock"),
  v.literal("low"),
  v.literal("empty"),
  v.literal("used"),
);
export const trayLocation = v.union(v.literal("indoor"), v.literal("greenhouse"), v.literal("outdoor"));
export const trayStatus = v.union(
  v.literal("sown"),
  v.literal("germinating"),
  v.literal("hardening"),
  v.literal("ready"),
  v.literal("transplanted"),
  v.literal("failed"),
);
export const taskType = v.union(
  v.literal("unzip"),
  v.literal("shade"),
  v.literal("frost_zip"),
  v.literal("sow"),
  v.literal("transplant"),
  v.literal("water"),
  v.literal("harden"),
  v.literal("harvest"),
  v.literal("log_temp"),
  v.literal("other"),
);
export const taskStatus = v.union(v.literal("open"), v.literal("done"), v.literal("skipped"));
export const taskSource = v.union(v.literal("user"), v.literal("sprout"), v.literal("system"));
export const supplyStatus = v.union(v.literal("needed"), v.literal("ordered"), v.literal("have"));
export const reminderType = v.union(v.literal("sow"), v.literal("transplant"));

export default defineSchema({
  crops: defineTable({
    slug: v.string(),
    name: v.string(),
    kind: cropKind,
    seasons: v.array(season),
    startSeeds: v.string(),
    plantOut: v.string(),
    startWhere: v.string(),
    soilTemp: v.string(),
    tip: v.string(),
    depth: v.optional(v.string()),
    germTemp: v.optional(v.string()),
    daysToGerminate: v.optional(v.number()),
    weeksIndoors: v.optional(v.string()),
    edited: v.optional(v.boolean()),
  }).index("by_slug", ["slug"]),

  packets: defineTable({
    cropSlug: v.string(),
    variety: v.optional(v.string()),
    quantity: v.number(),
    acquiredAt: v.optional(v.number()),
    expiresAt: v.optional(v.number()),
    status: packetStatus,
    notes: v.optional(v.string()),
  })
    .index("by_crop", ["cropSlug"])
    .index("by_status", ["status"]),

  trays: defineTable({
    name: v.string(),
    cropSlug: v.string(),
    packetId: v.optional(v.id("packets")),
    location: trayLocation,
    plantedAt: v.number(),
    cellCount: v.number(),
    sproutedCount: v.optional(v.number()),
    status: trayStatus,
    notes: v.optional(v.string()),
  })
    .index("by_status", ["status"])
    .index("by_crop", ["cropSlug"])
    .index("by_location", ["location"]),

  tasks: defineTable({
    type: taskType,
    title: v.string(),
    dueAt: v.number(),
    cropSlug: v.optional(v.string()),
    trayId: v.optional(v.id("trays")),
    packetId: v.optional(v.id("packets")),
    status: taskStatus,
    source: taskSource,
    notes: v.optional(v.string()),
    tempF: v.optional(v.number()),
    completedAt: v.optional(v.number()),
  })
    .index("by_dueAt", ["dueAt"])
    .index("by_status_dueAt", ["status", "dueAt"])
    .index("by_type_dueAt", ["type", "dueAt"]),

  checklistItems: defineTable({
    key: v.string(),
    title: v.string(),
    done: v.boolean(),
    sort: v.number(),
    edited: v.optional(v.boolean()),
  })
    .index("by_key", ["key"])
    .index("by_sort", ["sort"]),

  idempotency: defineTable({
    scope: v.string(),
    key: v.string(),
    id: v.string(),
  }).index("by_scope_key", ["scope", "key"]),

  monthNotes: defineTable({
    lead: v.string(),
    title: v.string(),
    detail: v.string(),
    sort: v.number(),
    edited: v.optional(v.boolean()),
  })
    .index("by_lead", ["lead"])
    .index("by_sort", ["sort"]),

  rules: defineTable({
    key: v.string(),
    title: v.string(),
    detail: v.string(),
    sort: v.number(),
    edited: v.optional(v.boolean()),
  })
    .index("by_key", ["key"])
    .index("by_sort", ["sort"]),

  reminders: defineTable({
    key: v.string(),
    slug: v.string(),
    type: reminderType,
    month: v.number(),
    day: v.number(),
    title: v.string(),
    edited: v.optional(v.boolean()),
  }).index("by_key", ["key"]),

  supplies: defineTable({
    title: v.string(),
    qty: v.number(),
    unit: v.optional(v.string()),
    notes: v.optional(v.string()),
    url: v.optional(v.string()),
    status: supplyStatus,
    neededBy: v.optional(v.number()),
    source: v.optional(v.string()),
  }).index("by_status", ["status"]),

  settings: defineTable({
    key: v.string(),
    lat: v.number(),
    lon: v.number(),
    windRiskMph: v.optional(v.number()),
  }).index("by_key", ["key"]),

  weather: defineTable({
    key: v.string(),
    fetchedAt: v.number(),
    lat: v.number(),
    lon: v.number(),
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
    hours: v.optional(
      v.array(
        v.object({
          at: v.string(),
          windMph: v.union(v.number(), v.null()),
          gustMph: v.union(v.number(), v.null()),
          direction: v.union(v.string(), v.null()),
        }),
      ),
    ),
    alerts: v.array(
      v.object({
        event: v.string(),
        headline: v.string(),
        severity: v.string(),
      }),
    ),
    error: v.optional(v.string()),
  }).index("by_key", ["key"]),
});
