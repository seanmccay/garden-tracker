# Shelby's Garden

A phone-first list for one household garden in Bee Cave–Marble Falls (Zone 8b/9a). Three tabs: what to do this week, packets and trays, and the planting guide. No accounts in v1. The pop-up greenhouse cues live at the top of This Week.

The agronomy is in [`docs/v1-spec.md`](docs/v1-spec.md).

## Convex

```sh
bun install
npx convex dev
npx convex env set SPROUT_API_TOKEN "$(openssl rand -hex 24)"
npx convex run seed:run
```

`seed:run` is idempotent. Run it again after a crop-tip change. It will not uncheck the setup list.

Sprout calls `https://<deployment>.convex.site/v1/*` with `Authorization: Bearer <SPROUT_API_TOKEN>`. Do not give Sprout a deploy key. The morning cron (12:30 UTC) opens today's unzip task, and the late-March–September shade task. A Monday cron opens sow and transplant tasks for windows that start that week.

Put the deployment URL in `apps/garden/backend.ts` and the same origin in `apps/garden/app.ts`. Exact reads `grants` as a literal, so the grant is a separate string:

```ts
export const CONVEX_URL = "https://<name>.convex.cloud";
```

```ts
export const grants = "net.fetch https://<name>.convex.cloud";
```

Leave both empty to run the demo packed in the app. The web preview works with no backend.

## Exact app

Clone [expo/exact](https://github.com/expo/exact) next to this repo (or set `EXACT` to that checkout). This repo does not vendor Exact.

```sh
git clone https://github.com/expo/exact.git ../exact
cd apps/garden
bun install
bun exact.mjs web
```

`app.contract` is the view. `app.ts` is the data seam (`ConvexHttpClient` with `{ fetch, logger: false }`, refetch after each write). `app.contract.d.ts` is checked in so `tsc` runs without the Exact compiler; `bun exact.mjs contract types app.contract -o app.contract.d.ts` overwrites it. `app.test.contract` checks off today's unzip, adds a packet, and toggles the setup list.

Check the contract when Exact is available:

```sh
bun exact.mjs contract build app.contract --json --errors-only
bun exact.mjs test web
```

## Shelby's phone

Unsigned device IPA, then [AppDrop](https://appdrop.app). A free Apple ID install lasts about 7 days. No push.

```sh
cd apps/garden
bun exact.mjs ios --device --release --unsigned --archive .exact/app.ipa --json
npx appdrop .exact/app.ipa
npx appdrop links
```

The iOS archive needs a Mac with Xcode. `bun exact.mjs setup --check --platform ios --device` names anything missing. Web and the Convex tests run without it.

## Checks

```sh
bun run typecheck
bun run test
```
