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

That returns this week's tasks (and creates today's missing system tasks), active trays, the latest tray temperature, a heat warning, and what to sow or plant this month.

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

`week.today` and `week.upcoming` are tasks. `week.cues` is unzip, shade, and frost. `trays` hides transplanted and failed trays. `temperature.f` is the latest `log_temp`, or null. `sowThisMonth` and `plantThisMonth` are the reminders for the current Chicago month. `month` is the matching note.

`GET /v1/this-week` is the week window only. Optional `from` and `to` are Unix milliseconds.

## Guide

Reference copy. Rules, month notes, and reminders are not rows you can edit.

```sh
curl -sS -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  https://fine-gnat-433.convex.site/v1/guide
```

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
