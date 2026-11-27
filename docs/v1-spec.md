# Shelby's Garden App — v1 Spec

**Stack:** Expo Exact (web + iOS) · AppDrop (unsigned device IPA) · Convex  
**Repo (planned):** `seanmccay/shelbys-garden`  
**Source of truth for agronomy:** [Shelby's Hill Country Garden & Greenhouse Guide](https://cursor.com/canvas/store-a18c9f8c-4a21-4af0-aadc-bdaa1e7f1aaa/af01c8f9-6a03-4aac-9950-048740f5e89f) (Bee Cave–Marble Falls, Zone 8b/9a; mid-March last spring frost; mid-to-late November first fall frost; dates from the January 2025 Travis County AgriLife vegetable guide).  
**As of:** Nov 26, 2026 (America/Chicago). Setup gear is not bought yet.

The app is a daily tool for Shelby — a busy mom and part-time TAMU wildlife instructor — not a general gardening social app. One job: tell her what to do this week, keep packets and trays straight, and stop the pop-up greenhouse from cooking seedlings.

---

## 1. Core user loop

Open the app → see today's greenhouse cue and a short task list → check off what she did (or skip) → if starting or transplanting, log a packet or tray in under a minute → when something is unclear, open the Guide for that crop. That's the loop. Everything else waits.

### Three tabs (Exact `tabs` pattern — no fourth tab)

| Tab | Route | Job |
|---|---|---|
| **This Week** | `/` | Greenhouse strip + today's tasks, then the rest of the week. Default tab. |
| **Seeds & Trays** | `/inventory` | Packets in stock and active trays. Add/edit in a sheet; row pushes a detail. |
| **Guide** | `/guide` | Setup checklist, the 5 heat-safety rules, 16-crop calendar, month-by-month. |

Exact notes: start from `bun exact.mjs pattern tabs`, then fold in `list-detail` (search, detail, add sheet, delete alert, `EmptyState`, `navigationSplit="split"` on wide windows) and `grouped-form` / `edit-sheet` / `stepper` from `contract vocab`. Do not invent a custom tab bar, card-based forms, or `if page == …` screen switching (the compiler warns `lower-screen-by-state`). Every tab, detail, and sheet is a `routes` entry so Back, reload, and web URLs work.

Suggested routes:

```
routes nav
  tab week "/"
  tab inventory "/inventory"
  packet  "/inventory/packet/:id"
  tray    "/inventory/tray/:id"
  tab guide "/guide"
  crop    "/guide/crop/:slug"
```

Add/edit packet, add/edit tray, and "Log tray temp" are sheets (`edit-sheet`), not extra tabs. Completing a task uses a list row + `haptic("success")`. Swipe-to-delete only on packets and trays the user created.

### This Week

Layout (borrowed, not copied): a tight "today vs upcoming" checklist, not a dashboard.

- [Greg — Smart Care Schedule](https://mobbin.com/screens/f479a648-a27b-4bd4-9f88-e9f7954928e3): Today / Upcoming, tasks grouped by type, one clear row (name + one detail).
- [Lovi — daily plan](https://mobbin.com/screens/c0048d26-0a9c-4575-a954-3f544f206b40): large tappable check rows, almost no chrome.
- [Greg — My Scans](https://mobbin.com/screens/696e27bc-0066-410b-836e-32b6a981725f): for **Seeds & Trays** — title, one subtitle, one status line. v1 has **no photos**.

Screen structure:

1. `header` with `h1 "This Week"` and a subtitle like the date range. On iOS, keep the header to a title, optional subtitle, and at most one trailing button (Exact `lower-header-item`).
2. **Greenhouse heat-safety strip** — first `list` section, not a custom widget (see below).
3. Grouped list **Today**, then **Upcoming** (rest of the local week, America/Chicago). Each row: title, optional crop/tray subtitle, due day, check/skip. Empty state: `EmptyState` with "Nothing this week — check the Guide for what to sow."
4. Trailing "+" opens a small add-task sheet (`grouped-form`).

### Greenhouse heat-safety strip (keep it dead simple)

One grouped section at the top of This Week. No weather API in v1. Cues are derived from the calendar, open `tasks`, and the optional last logged tray temperature.

Show at most three action rows, plus an optional temp line:

| Row | When it appears | Done means |
|---|---|---|
| **Unzip the pop-up** | Default daily morning cue (the plan: unzip every sunny morning, even in January). | Today's `unzip` task is `done`. |
| **Shade cloth on** | Late March through September, until a `shade` task is marked done for this season. | Seasonal, not daily. |
| **Zip for frost** | Only when an open `frost_zip` task exists (Shelby or Sprout created it). | That task is `done`. Hidden otherwise. |

Optional, one line under the cues: "Tray temp: 74°F · this morning" if a `log_temp` task exists for today or yesterday; otherwise a button **Log tray temp** opens a sheet with a `stepper` / `number-field` (°F). Thresholds from the planting plan, used only to set the row's `Badge` / subtitle — not a science dashboard:

- Aim 65–80°F for most seeds (45–75°F cool-season, 65–85°F warm-season).
- ≥85°F → subtitle "Add shade, open more."
- ≥100°F → subtitle "Move trays out."

A closed pop-up can exceed 100°F on a 65°F Texas day. The strip exists so last year's cooked trays don't happen again.

### Seeds & Trays

Two inset-grouped sections on `/inventory`: **Packets** and **Active trays**. Search in the list header. Status as a `Badge` (`in_stock` / `low` / `empty`; tray `sown` → `transplanted` / `failed`). Row is a `link` to the detail. Header "+" is an action sheet: Add packet or Add tray (`grouped-form`, crop `select` from the 16 slugs).

### Guide

Grouped lists, read-mostly:

1. **Setup** — the 5 checklist items (toggle `done`). Caption: nothing was bought as of Nov 26, 2026.
2. **Keep the pop-up from cooking seedlings** — the 5 rules, as rows that push or expand a short detail (not a long article).
3. **Crops** — 16 rows (veggies then herbs). A `select` filters season: All / Winter–early spring / Spring / Late summer–fall. Row pushes `/guide/crop/:slug` (`dl` of start window, plant-out, where to start, soil temp, tip).
4. **Month-by-month** — five static rows from the planting plan (Dec–Jan through Aug–Nov).

---

## 2. Planting data to seed

Site context, stored as comments on `crops` seed data and shown once in Guide (not a settings screen):

- Where: Bee Cave to Marble Falls, western Travis and Burnet County, Zone 8b/9a.
- Last spring frost: about mid-March (later than central Austin in some years).
- First fall frost: about mid-to-late November.
- Two windows: a spring round, then a gentler fall round.

### 16 crops (`crops.slug` is the stable id)

| slug | name | kind | seasons | startSeeds | plantOut | startWhere | soilTemp |
|---|---|---|---|---|---|---|---|
| `tomato` | Tomato | veggie | earlySpring, spring, fall | Mid-Jan–Feb, indoors | Mar–mid-Apr; Jul–Aug | Indoors on a heat mat, then harden in a vented pop-up | 60–85°F |
| `pepper` | Pepper | veggie | earlySpring, spring, fall | Mid-Jan–Feb, indoors | Mid-Mar–May; Jul–early Aug | Indoors on a heat mat | 65–75°F |
| `lettuce` | Lettuce and salad greens | veggie | earlySpring, spring, fall | Usually sow in place | Mid-Jan–early Mar; Oct–Nov | Direct sow, or trays in a vented, shaded pop-up | 60–75°F |
| `spinach` | Spinach | veggie | earlySpring, fall | Sow in place | Mid-Jan–mid-Feb; Oct–Nov | Direct sow outside | 65–75°F |
| `summer_squash` | Summer squash and zucchini | veggie | spring, fall | Usually sow in place | Mar–Apr; mid-Aug–early Sep | Direct sow outside | 70–95°F |
| `cucumber` | Cucumber | veggie | spring, fall | Optional 2–3 weeks indoors | Mar–May; mid-Aug–early Sep | Direct sow, or a short start in trays | 65–95°F |
| `bush_beans` | Bush beans | veggie | spring, fall | Sow in place | Mar–Apr; Aug–Sep | Direct sow outside | 60–85°F |
| `radish` | Radish | veggie | earlySpring, spring, fall | Sow in place | Mid-Jan–Mar; mid-Sep–Nov | Direct sow outside | 65–85°F |
| `okra` | Okra | veggie | spring | Sow in place | Apr–Jul | Direct sow outside | 85–95°F |
| `carrot` | Carrot | veggie | earlySpring, fall | Sow in place | Mid-Jan–Feb; mid-Sep–mid-Nov | Direct sow outside | 65–85°F |
| `strawberry` | Strawberry | veggie | fall | Don't start from seed | Oct–Nov | Buy transplants | Transplants |
| `basil` | Basil | herb | earlySpring, spring | Feb–Mar, indoors | Mid-Mar–May | Indoors, then transplant after frost | 70–80°F |
| `cilantro` | Cilantro | herb | earlySpring, fall | Sow in place | Mid-Jan–Mar; Sep–Nov | Direct sow outside | 55–70°F |
| `dill` | Dill | herb | earlySpring, fall | Sow in place | Mid-Jan–Mar; Sep–Nov | Direct sow outside | 60–70°F |
| `rosemary` | Rosemary | herb | spring, fall | Don't start from seed | Spring or fall | Buy a transplant | Transplants |
| `thyme` | Thyme | herb | spring, fall | Don't start from seed | Spring or fall | Buy a transplant | Transplants |

Seed the `tip` field verbatim from the planting plan Page. `crops` is read-mostly after seed; v1 has no crop editor.

### 5 heat-safety rules (Guide copy, not a table)

1. Give the pop-up morning sun and afternoon shade (or high filtered shade). All-day Hill Country sun is what overheats it.
2. Unzip every sunny morning, even in January. Zip only on frost nights or cold, wet days.
3. Clip 30–50% shade cloth on the *outside* (40% default; 30% tomatoes/peppers, 50% seedlings and greens). Leave it on from late March through September.
4. Trust a thermometer at tray height, not the outdoor air. Aim 65–80°F for most seeds. At 85°F add shade and open more; at 100°F move trays out.
5. Seed-starting mix, barely damp (wrung-out sponge), water in the morning. A closed wet pop-up invites damping-off.

### 5 setup checklist items (`checklistItems.key`)

| key | title | done |
|---|---|---|
| `thermometer` | Digital min/max thermometer, hung at seedling height | false |
| `shade_cloth` | 40% shade cloth large enough for the roof and west side, plus clips | false |
| `seed_mix` | A bag of seed-starting mix, not garden soil | false |
| `heat_mat` | A seedling heat mat for January and February indoor starts | false |
| `watering` | A spray bottle or a watering can with a gentle rose | false |

---

## 3. Convex schema

All timestamps are Unix ms. "Day" means that calendar date in `America/Chicago`. Ids are Convex document ids.

```ts
// convex/schema.ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const season = v.union(
  v.literal("earlySpring"),
  v.literal("spring"),
  v.literal("fall"),
);
const cropKind = v.union(v.literal("veggie"), v.literal("herb"));
const packetStatus = v.union(
  v.literal("in_stock"),
  v.literal("low"),
  v.literal("empty"),
  v.literal("used"),
);
const trayLocation = v.union(
  v.literal("indoor"),
  v.literal("greenhouse"),
  v.literal("outdoor"),
);
const trayStatus = v.union(
  v.literal("sown"),
  v.literal("germinating"),
  v.literal("hardening"),
  v.literal("ready"),
  v.literal("transplanted"),
  v.literal("failed"),
);
const taskType = v.union(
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
const taskStatus = v.union(
  v.literal("open"),
  v.literal("done"),
  v.literal("skipped"),
);
const taskSource = v.union(
  v.literal("user"),
  v.literal("sprout"),
  v.literal("system"),
);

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
    tempF: v.optional(v.number()), // log_temp only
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
  })
    .index("by_key", ["key"])
    .index("by_sort", ["sort"]),
});
```

This Week and the heat-safety strip are **queries over `tasks` + date windows**, not a sixth table. A daily Convex cron (America/Chicago morning) upserts today's `unzip` task (`source: "system"`) if missing, and in late March–September upserts an open seasonal `shade` task. `frost_zip` is created only by Shelby or Sprout. A light weekly cron (or Sprout) may open `sow` / `transplant` tasks when a crop window starts; it must be idempotent (one open task per type+cropSlug+due day).

Public queries/mutations used by the Exact app stay thin and do **not** require a user JWT in v1 (single household). Sprout never calls those public functions directly — it goes through HTTP Actions that run `internalQuery` / `internalMutation` after the bearer check.

---

## 4. Sprout HTTP API

Base: `https://<deployment>.convex.site`  
Auth: `Authorization: Bearer <SPROUT_API_TOKEN>` on every request. Token is declared in `convex/convex.config.ts` as `SPROUT_API_TOKEN: v.string()` and set per deployment with `npx convex env set`. Missing or wrong token → `401` `{"error":"unauthorized"}`.  
Content-Type: `application/json`. IDs are Convex document ids. Times are Unix ms.

Do **not** give Sprout a Convex deploy key.

### `GET /v1/this-week`

Optional query: `from`, `to` (Unix ms). Default: current local week, Monday–Sunday, America/Chicago.

```json
{
  "weekStart": 1764554400000,
  "weekEnd": 1765159199999,
  "cues": {
    "unzip":    { "state": "due", "title": "Unzip the pop-up", "detail": "Open doors and vents before the sun is high.", "taskId": "…" },
    "shade":    { "state": "due", "title": "Shade cloth on", "detail": "Late March–September: 40% cloth on the roof and west side.", "taskId": "…" },
    "frostZip": { "state": "na",  "title": "Zip for frost", "detail": null, "taskId": null },
    "lastTempF": 74,
    "lastTempAt": 1764590400000
  },
  "today": [ { "/* Task */": true } ],
  "upcoming": [ { "/* Task */": true } ]
}
```

`cues.*.state` is `"due"` | `"done"` | `"na"`. `frostZip` is `"na"` when no frost task exists.

### Packets

`GET /v1/packets` — list (optional `?status=&cropSlug=`).  
`POST /v1/packets` — create. Body: `{ "cropSlug", "variety?", "quantity", "acquiredAt?", "expiresAt?", "status?", "notes?" }`. Default status `in_stock`.  
`GET /v1/packets/:id`  
`PATCH /v1/packets/:id` — partial update of the same fields.

Packet JSON:

```json
{
  "id": "…",
  "cropSlug": "tomato",
  "variety": "Cherokee Purple",
  "quantity": 25,
  "acquiredAt": 1764000000000,
  "expiresAt": null,
  "status": "in_stock",
  "notes": null
}
```

### Trays

`GET /v1/trays` — list (optional `?status=&cropSlug=&location=`). Default: omit `transplanted` and `failed` unless `?includeFinished=1`.  
`POST /v1/trays` — `{ "name", "cropSlug", "packetId?", "location", "plantedAt", "cellCount", "sproutedCount?", "status?", "notes?" }`. Default status `sown`.  
`GET /v1/trays/:id`  
`PATCH /v1/trays/:id`

```json
{
  "id": "…",
  "name": "Tomato tray A",
  "cropSlug": "tomato",
  "packetId": "…",
  "location": "indoor",
  "plantedAt": 1768860000000,
  "cellCount": 6,
  "sproutedCount": 4,
  "status": "germinating",
  "notes": null
}
```

### Tasks

`GET /v1/tasks` — list (optional `?status=open&from=&to=&type=`).  
`POST /v1/tasks` — `{ "type", "title", "dueAt", "cropSlug?", "trayId?", "packetId?", "notes?", "tempF?" }`. `source` is always `"sprout"` on this path. Default status `open`.  
`GET /v1/tasks/:id`  
`PATCH /v1/tasks/:id` — partial, including `{ "status": "done" | "skipped" | "open" }`. Setting `done` / `skipped` fills `completedAt`; reopening clears it.

```json
{
  "id": "…",
  "type": "sow",
  "title": "Start pepper seeds on the heat mat",
  "dueAt": 1768860000000,
  "cropSlug": "pepper",
  "trayId": null,
  "packetId": "…",
  "status": "open",
  "source": "sprout",
  "notes": null,
  "tempF": null,
  "completedAt": null
}
```

### Checklist

`GET /v1/checklist` — `{ "items": [ { "key", "title", "done", "sort" } ] }`  
`PATCH /v1/checklist/:key` — `{ "done": true }`.

Errors: `400` validation, `401` auth, `404` unknown id/key, `409` idempotent conflict only if we refuse a duplicate system task upsert (Sprout POSTs should just create). Bodies: `{ "error": "…" }`.

---

## 5. Exact app + repo structure

```
shelbys-garden/
  apps/garden/                 # exact new output
    app.contract               # routes, shapes, view, actions
    app.ts                     # data seam → ConvexHttpClient
    app.contract.d.ts          # generated
    app.test.contract          # This Week check-off, add packet, toggle checklist — run on web, macOS, iOS Simulator
    app.json
  convex/
    schema.ts
    convex.config.ts           # env: SPROUT_API_TOKEN, optional CONVEX site prefix
    http.ts                    # /v1/* HTTP Actions
    crops.ts
    packets.ts
    trays.ts
    tasks.ts
    checklist.ts
    week.ts                    # this-week query + cue derivation + crons
    seed.ts                    # 16 crops + 5 checklist items
  README.md                    # clone expo/exact as a sibling, bun setup, exact new path, npx appdrop
```

`apps/garden/app.ts` idioms (Exact data seam, not React):

```ts
export const grants = `net.fetch ${CONVEX_URL}`
const convex = new ConvexHttpClient(CONVEX_URL, { fetch, logger: false })
// sources: loadWeek, loadPackets, loadTrays, loadCrops, loadChecklist,
//          completeTask, upsertPacket, upsertTray, logTemp, toggleChecklist
```

No `convex/react`, no `ConvexProvider`, no live WebSocket client in v1. Refetch the relevant source after every write (`after-a-write`). `Math.random()` / `Date.now()` are banned in Exact data sources — pass `logger: false`, and format dates in Contract or from values Convex already computed.

Scaffold: from a local `expo/exact` checkout (document the path in README; do not vendor the framework into this repo):

```sh
bun <exact>/scripts/exact.mjs new ./apps/garden \
  --name "Shelby's Garden" \
  --bundle-id com.seanmccay.shelbysgarden \
  --with ios
cd apps/garden
bun exact.mjs pattern tabs
```

Distribute to Shelby's phone: unsigned device IPA → AppDrop (appdrop.app, not appdrop.in).

```sh
bun exact.mjs ios --device --release --unsigned --archive .exact/app.ipa --json
npx appdrop .exact/app.ipa
```

Expect 7-day reinstalls on a free Apple ID. No push. Keep one share link via `npx appdrop links` / `--update`.

---

## 6. Out of scope for v1

- User accounts, OAuth, multi-user roles, or a lock screen / passcode (open question below).
- Push notifications (also broken on AppDrop's per-user bundle-id suffix).
- Photo uploads or plant ID.
- Weather / forecast APIs. Frost cues are manual or Sprout-driven. Revisit later if a forecast feed would reliably create `frost_zip` tasks.
- Live Convex subscriptions (hand-rolled sync protocol is unofficial).
- Android, App Store, and TestFlight as the v1 path.
- Editing the 16-crop canonical data in the UI.
- Shopping lists, pest/disease logs, irrigation automation, or a social feed.

---

## 7. Open questions for Sean

1. **Access model.** v1 can be a single open household app (anyone with the AppDrop link and the web URL can read and write). That's the fastest path and matches "no auth yet." Alternative: a simple passcode before writes. Recommendation: ship with no passcode, keep the GitHub repo and Convex deployment private, and don't post the web URL publicly.
2. **Create `seanmccay/shelbys-garden` as a private repo now?** Recommendation: yes, private, so we can scaffold Exact + Convex against the schema in this spec without publishing a pre-alpha app.
