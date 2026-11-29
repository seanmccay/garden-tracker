# Sprout API

You are calling Shelby's garden over HTTP. One household, one token. Times are Unix milliseconds. The clock is America/Chicago.

Base URL: `https://fine-gnat-433.convex.site`

Send this header on every request:

```
Authorization: Bearer $SPROUT_API_TOKEN
```

Do not invent a token. If the header is missing or wrong the response is `401` `{"error":"unauthorized"}`.

Start with one call:

```sh
curl -sS -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  https://fine-gnat-433.convex.site/v1/summary
```

That returns this week's tasks (and creates today's missing system tasks), active trays, the latest tray temperature, a heat warning, starts due in the next two weeks, the cached forecast, and what to sow or plant this month.

Heat thresholds, fixed: at 85°F `warning` is `"shade"` and `hint` is `"Add shade, open more."` At 100°F `warning` is `"move"` and `hint` is `"Move trays out."`

`GET /v1` lists every endpoint. `GET /v1/openapi.json` is the same list as OpenAPI 3.

Errors name the bad field when there is one: `{"error":"quantity must be a whole number","field":"quantity"}`. `404` is an unknown id, slug, or key. `409` means a crop is still used by a packet or tray.

A POST may include `idempotencyKey` (up to 200 characters). The same key returns the first record and `"replayed": true`. Without a key, a second POST creates a second record.

Ids are the strings returned as `id`. Crops and checklist items use `slug` and `key`.

## Summary and the week

```sh
curl -sS -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  "https://fine-gnat-433.convex.site/v1/summary"
```

`week.today` and `week.upcoming` are tasks. `week.cues` is unzip, shade, and frost. `trays` hides transplanted and failed trays. `temperature.f` is the latest `log_temp`, or null. `sowThisMonth` and `plantThisMonth` are the reminders for the current Chicago month. `month` is the matching note. `starts` is the next two weeks from `/v1/plan`. `weather.days` is the cached forecast. `weather.frost` is nights at or below 36°F, `weather.heat` is days at or above 85°F, and `weather.windRisk` is days whose gust is at or above `weather.windRiskMph` (default 25). `weather.windAlerts` are Wind Advisory and High Wind alerts.

`GET /v1/this-week` is the week window only. Optional `from` and `to` are Unix milliseconds.

## Plan

After you POST a packet, ask when to start it. `in_stock` and `low` packets are included. `startAt` is the next date in the crop's existing window (indoor crops use `startSeeds`; direct sow and transplants use `plantOut`). `missing` lists crop fields that are still null. Do not guess those numbers; PATCH the crop when Shelby tells you.

```sh
curl -sS -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  https://fine-gnat-433.convex.site/v1/plan
```

Crop fields you can fill: `depth`, `germTemp`, `daysToGerminate`, `weeksIndoors`. Only cucumber has `weeksIndoors` (`"2–3"`, copied from its start line). The others are null.

## Supplies

`status` is `needed`, `ordered`, or `have`. Shoppy reads `?status=needed` and you or Shoppy PATCH it to `ordered`.

```sh
curl -sS -X POST -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Shade cloth clips","qty":8,"unit":"clips","idempotencyKey":"clips"}' \
  https://fine-gnat-433.convex.site/v1/supplies
```

```sh
curl -sS -X PATCH -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"ordered"}' \
  https://fine-gnat-433.convex.site/v1/supplies/SUPPLY_ID
```

DELETE uses `/v1/supplies/SUPPLY_ID`.

## Guide

```sh
curl -sS -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  https://fine-gnat-433.convex.site/v1/guide
```

Month notes, heat rules, and sow reminders are rows. An edit sets `edited` and the seed will not overwrite it. A deleted catalog row comes back on the next seed.

```sh
curl -sS -X PATCH -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"detail":"Harden seedlings on mild days."}' \
  https://fine-gnat-433.convex.site/v1/months/February
```

`GET /v1/rules` and `GET /v1/reminders` work the same way. Reminder keys look like `tomato:sow:1:15`. POST a reminder with `slug`, `type` (`sow` or `transplant`), `month`, `day`, and `title`.

## Weather

`GET /v1/settings` is the forecast point and `windRiskMph` (default 25). PATCH `{ "lat", "lon" }` to move it, or `{ "windRiskMph": 30 }` to change only the gust threshold.

```sh
curl -sS -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  "https://fine-gnat-433.convex.site/v1/weather?refresh=1"
```

`days` are the next seven, with `highF`, `lowF`, `frost` (night at or below 36°F), `heat` (day at or above 85°F), `maxWindMph`, and `maxGustMph`. `windRisk` is true when that day's gust is at or above `windRiskMph`. `hours` is each hour's `windMph`, `gustMph` (from the gridpoint `windGust` layer, converted from km/h), and `direction`. `windAlerts` are active Wind Advisory and High Wind alerts. `windHint` is `Stake or close the pop-up.` when any day is a wind risk. The same wind fields are on `GET /v1/summary` under `weather`, without the hourly list. A failed fetch keeps the last cache and sets `error`. An hourly cron refreshes it. `?refresh=1` fetches immediately.

## Crops

Planting windows live on the crop. An edit sticks; the catalog seed will not overwrite a crop you have changed. Deleting a catalog crop only lasts until the next seed, and fails with `409` if a packet or tray still uses the slug.

```sh
curl -sS -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  https://fine-gnat-433.convex.site/v1/crops
```

```sh
curl -sS -X PATCH -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"startSeeds":"Mid-Jan, indoors"}' \
  https://fine-gnat-433.convex.site/v1/crops/tomato
```

`kind` is `veggie` or `herb`. `seasons` are `earlySpring`, `spring`, and `fall`. List filters: `?kind=herb&season=spring`.

## Packets

```sh
curl -sS -X POST -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"cropSlug":"tomato","quantity":25,"variety":"Cherokee Purple","idempotencyKey":"tomato-cherokee"}' \
  https://fine-gnat-433.convex.site/v1/packets
```

`status` is `in_stock`, `low`, `empty`, or `used`. Default `in_stock`. Filters: `?status=low&cropSlug=tomato`.

```sh
curl -sS -X PATCH -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"low"}' \
  https://fine-gnat-433.convex.site/v1/packets/PACKET_ID
```

```sh
curl -sS -X DELETE -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  https://fine-gnat-433.convex.site/v1/packets/PACKET_ID
```

## Trays

Active trays are anything not `transplanted` or `failed`. Pass `?includeFinished=1` to see those. Also filter `?status=sown&location=indoor&cropSlug=tomato`.

`location` is `indoor`, `greenhouse`, or `outdoor`. Default status is `sown`.

```sh
curl -sS -X POST -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Tomato tray A","cropSlug":"tomato","location":"indoor","plantedAt":1768860000000,"cellCount":6,"idempotencyKey":"tomato-tray-a"}' \
  https://fine-gnat-433.convex.site/v1/trays
```

PATCH and DELETE use `/v1/trays/TRAY_ID`.

## Tasks

Types: `unzip`, `shade`, `frost_zip`, `sow`, `transplant`, `water`, `harden`, `harvest`, `log_temp`, `other`. Status is `open`, `done`, or `skipped`. A task you create has `source` `sprout`.

Filters: `?status=open&type=sow&cropSlug=pepper&from=UNIX_MS&to=UNIX_MS`.

A tray temperature is a `log_temp` task. It is stored `done`, with `tempF`.

```sh
curl -sS -X POST -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"type":"log_temp","title":"Tray temp","dueAt":1768860000000,"tempF":74,"idempotencyKey":"temp-74"}' \
  https://fine-gnat-433.convex.site/v1/tasks
```

Setting `status` to `done` or `skipped` fills `completedAt`. Setting it back to `open` clears `completedAt`.

```sh
curl -sS -X PATCH -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"done"}' \
  https://fine-gnat-433.convex.site/v1/tasks/TASK_ID
```

DELETE uses `/v1/tasks/TASK_ID`.

## Checklist

`GET /v1/checklist` returns `{ "items": [ { "key", "title", "done", "sort" } ] }`.

```sh
curl -sS -X PATCH -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"done":true}' \
  https://fine-gnat-433.convex.site/v1/checklist/thermometer
```

POST adds an item (`key`, `title`, optional `done` and `sort`). The same key returns the existing item. DELETE removes it. A key that came from the catalog is created again the next time the app seeds. A title you change is kept.
