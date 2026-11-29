import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { dayStart, shadeWindow } from "../shared/time";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts"]);
const JAN_15 = Date.parse("2026-01-15T15:00:00.000Z");
const APRIL_2 = Date.parse("2026-04-02T15:00:00.000Z");
const TOKEN = "sprout-test";

function garden() {
  process.env.SPROUT_API_TOKEN = TOKEN;
  return convexTest(schema, modules);
}

function auth(extra: Record<string, string> = {}) {
  return { Authorization: `Bearer ${TOKEN}`, ...extra };
}

test("Chicago midnights land on the right UTC instant", () => {
  expect(dayStart(JAN_15)).toBe(Date.parse("2026-01-15T06:00:00.000Z"));
  expect(shadeWindow(APRIL_2).start).toBe(Date.parse("2026-03-21T05:00:00.000Z"));
});

test("seed is idempotent and does not clear checklist progress", async () => {
  const t = garden();
  await t.mutation(api.seed.run, {});
  await t.mutation(api.seed.run, {});
  const first = await t.query(api.snapshot.load, { now: JAN_15 });
  expect(first.guide.crops).toHaveLength(16);
  expect(first.guide.checklist).toHaveLength(5);
  expect(first.guide.crops.map((crop) => crop.slug)).toContain("thyme");

  await t.run(async (ctx) => {
    const tomato = await ctx.db.query("crops").withIndex("by_slug", (q) => q.eq("slug", "tomato")).unique();
    if (!tomato) throw new Error("tomato missing");
    await ctx.db.patch(tomato._id, { tip: "changed" });
  });
  await t.mutation(api.checklist.set, { key: "thermometer", done: true });
  await t.mutation(api.seed.run, {});
  const again = await t.query(api.snapshot.load, { now: JAN_15 });
  expect(again.guide.crops.find((crop) => crop.slug === "tomato")?.tip).toContain("heat mat");
  expect(again.guide.checklist[0]).toMatchObject({ key: "thermometer", done: true });
});

test("morning cues and the week's sow tasks are created once", async () => {
  const t = garden();
  const first = await t.mutation(api.week.ensure, { now: JAN_15 });
  const second = await t.mutation(api.week.ensure, { now: JAN_15 });
  expect(first.inserted).toBe(9);
  expect(second.inserted).toBe(0);

  const snap = await t.query(api.snapshot.load, { now: JAN_15 });
  expect(snap.week.subtitle).toBe("Jan 12–18");
  expect(snap.week.cues.find((cue) => cue.key === "unzip")).toMatchObject({ state: "due", visible: true });
  expect(snap.week.cues.find((cue) => cue.key === "shade")?.visible).toBe(false);
  expect(snap.week.cues.find((cue) => cue.key === "frostZip")?.visible).toBe(false);
  expect(snap.week.today.map((task) => task.title)).toContain("Start tomato seeds on the heat mat");
  expect(snap.week.today.some((task) => task.title === "Unzip the pop-up")).toBe(false);
  expect(snap.week.canLog).toBe(true);

  const http = await t.query(internal.week.http, { now: JAN_15 });
  expect(http.today.some((task) => task.type === "unzip")).toBe(true);
  expect(http.cues.shade.state).toBe("na");
  expect(http.cues.shade.taskId).toBeNull();
});

test("shade is seasonal, and marking it done sticks", async () => {
  const t = garden();
  await t.mutation(api.week.ensure, { now: APRIL_2 });
  const open = await t.query(api.snapshot.load, { now: APRIL_2 });
  expect(open.week.cues.find((cue) => cue.key === "shade")).toMatchObject({ state: "due", visible: true });
  const marked = await t.mutation(api.tasks.setCue, { key: "shade", done: true, now: APRIL_2 });
  expect(marked).toEqual({ ok: true, error: "" });
  const again = await t.mutation(api.week.ensure, { now: APRIL_2 });
  expect(again.inserted).toBe(0);
  const done = await t.query(api.snapshot.load, { now: APRIL_2 });
  expect(done.week.cues.find((cue) => cue.key === "shade")?.state).toBe("done");
});

test("a logged tray temperature sets the hint", async () => {
  const t = garden();
  await t.mutation(api.tasks.logTemp, { tempF: 74, now: JAN_15 });
  const mild = await t.query(api.snapshot.load, { now: JAN_15 });
  expect(mild.week.tempLabel).toBe("Tray temp: 74°F · this morning");
  expect(mild.week.tempHint).toBe("");
  expect(mild.week.canLog).toBe(false);
  await t.mutation(api.tasks.logTemp, { tempF: 90, now: JAN_15 + 1000 });
  const warm = await t.query(api.snapshot.load, { now: JAN_15 + 1000 });
  expect(warm.week.tempHint).toBe("Add shade, open more.");
  await t.mutation(api.tasks.logTemp, { tempF: 104, now: JAN_15 + 2000 });
  const hot = await t.query(api.snapshot.load, { now: JAN_15 + 2000 });
  expect(hot.week.tempLabel).toContain("104°F");
  expect(hot.week.tempHint).toBe("Move trays out.");
});

test("Sprout HTTP requires the bearer token and round-trips packets, trays, tasks, and the checklist", async () => {
  const t = garden();
  await t.mutation(api.seed.run, {});

  const missing = await t.fetch("/v1/this-week");
  expect(missing.status).toBe(401);
  expect(await missing.json()).toEqual({ error: "unauthorized" });
  const wrong = await t.fetch("/v1/packets", { headers: { Authorization: "Bearer no" } });
  expect(wrong.status).toBe(401);

  const week = await t.fetch("/v1/this-week", { headers: auth() });
  expect(week.status).toBe(200);
  const weekBody = await week.json();
  expect(weekBody.cues.unzip.title).toBe("Unzip the pop-up");
  expect(weekBody.cues.frostZip.state).toBe("na");

  const badPacket = await t.fetch("/v1/packets", {
    method: "POST",
    headers: auth(),
    body: JSON.stringify({ cropSlug: "tomato" }),
  });
  expect(badPacket.status).toBe(400);

  const created = await t.fetch("/v1/packets", {
    method: "POST",
    headers: auth(),
    body: JSON.stringify({ cropSlug: "tomato", quantity: 25, variety: "Cherokee Purple" }),
  });
  expect(created.status).toBe(200);
  const packet = await created.json();
  expect(packet).toMatchObject({ cropSlug: "tomato", quantity: 25, variety: "Cherokee Purple", status: "in_stock", notes: null });

  const absent = await t.fetch("/v1/packets/not-an-id", { headers: auth() });
  expect(absent.status).toBe(404);

  const patched = await t.fetch(`/v1/packets/${packet.id}`, {
    method: "PATCH",
    headers: auth(),
    body: JSON.stringify({ status: "low" }),
  });
  expect(patched.status).toBe(200);
  expect(await patched.json()).toMatchObject({ status: "low" });

  const low = await t.fetch("/v1/packets?status=low", { headers: auth() });
  expect(await low.json()).toHaveLength(1);

  const trayResponse = await t.fetch("/v1/trays", {
    method: "POST",
    headers: auth(),
    body: JSON.stringify({
      name: "Tomato tray A",
      cropSlug: "tomato",
      packetId: packet.id,
      location: "indoor",
      plantedAt: JAN_15,
      cellCount: 6,
      sproutedCount: 4,
    }),
  });
  expect(trayResponse.status).toBe(200);
  const tray = await trayResponse.json();
  expect(tray).toMatchObject({ name: "Tomato tray A", status: "sown", sproutedCount: 4, location: "indoor" });
  await t.fetch(`/v1/trays/${tray.id}`, {
    method: "PATCH",
    headers: auth(),
    body: JSON.stringify({ status: "transplanted" }),
  });
  expect(await (await t.fetch("/v1/trays", { headers: auth() })).json()).toEqual([]);
  expect(await (await t.fetch("/v1/trays?includeFinished=1", { headers: auth() })).json()).toHaveLength(1);

  const taskResponse = await t.fetch("/v1/tasks", {
    method: "POST",
    headers: auth(),
    body: JSON.stringify({ type: "frost_zip", title: "Zip for frost", dueAt: JAN_15 }),
  });
  const task = await taskResponse.json();
  expect(task).toMatchObject({ source: "sprout", status: "open", type: "frost_zip", completedAt: null });
  const done = await (
    await t.fetch(`/v1/tasks/${task.id}`, {
      method: "PATCH",
      headers: auth(),
      body: JSON.stringify({ status: "done" }),
    })
  ).json();
  expect(typeof done.completedAt).toBe("number");
  const reopened = await (
    await t.fetch(`/v1/tasks/${task.id}`, {
      method: "PATCH",
      headers: auth(),
      body: JSON.stringify({ status: "open" }),
    })
  ).json();
  expect(reopened.completedAt).toBeNull();

  const duplicate = await t.fetch("/v1/tasks", {
    method: "POST",
    headers: auth(),
    body: JSON.stringify({ type: "sow", title: "Start pepper seeds on the heat mat", dueAt: JAN_15, cropSlug: "pepper" }),
  });
  await t.fetch("/v1/tasks", {
    method: "POST",
    headers: auth(),
    body: JSON.stringify({ type: "sow", title: "Start pepper seeds on the heat mat", dueAt: JAN_15, cropSlug: "pepper" }),
  });
  expect(duplicate.status).toBe(200);
  const sow = await (await t.fetch("/v1/tasks?type=sow", { headers: auth() })).json();
  expect(sow).toHaveLength(2);

  const unknown = await t.fetch("/v1/checklist/nope", {
    method: "PATCH",
    headers: auth(),
    body: JSON.stringify({ done: true }),
  });
  expect(unknown.status).toBe(404);
  const checked = await t.fetch("/v1/checklist/shade_cloth", {
    method: "PATCH",
    headers: auth(),
    body: JSON.stringify({ done: true }),
  });
  expect(checked.status).toBe(200);
  const list = await (await t.fetch("/v1/checklist", { headers: auth() })).json();
  expect(list.items.find((item: { key: string }) => item.key === "shade_cloth").done).toBe(true);
});

test("Sprout can discover the API, read today, and retry a write without duplicating it", async () => {
  const t = garden();
  await t.mutation(api.seed.run, {});

  const root = await t.fetch("/v1", { headers: auth() });
  expect(root.status).toBe(200);
  const described = await root.json();
  expect(described.summary).toBe("GET /v1/summary");
  expect(described.endpoints.some((endpoint: { path: string }) => endpoint.path === "/v1/summary")).toBe(true);

  const spec = await t.fetch("/v1/openapi.json", { headers: auth() });
  expect(spec.status).toBe(200);
  const openapi = await spec.json();
  expect(openapi.openapi).toBe("3.0.3");
  expect(openapi.paths["/v1/summary"].get).toBeTruthy();
  expect(openapi.paths["/v1/packets/{id}"].delete).toBeTruthy();

  const today = await t.fetch(`/v1/summary?now=${JAN_15}`, { headers: auth() });
  expect(today.status).toBe(200);
  const summary = await today.json();
  expect(summary.date).toBe("2026-01-15");
  expect(summary.temperature.thresholds).toEqual({ shadeF: 85, moveF: 100 });
  expect(summary.temperature.warning).toBeNull();
  expect(summary.sowThisMonth.map((item: { slug: string }) => item.slug)).toContain("tomato");
  expect(summary.week.today.some((task: { type: string }) => task.type === "unzip")).toBe(true);

  const warm = await t.fetch("/v1/tasks", {
    method: "POST",
    headers: auth(),
    body: JSON.stringify({ type: "log_temp", title: "Tray temp", dueAt: JAN_15, tempF: 90, idempotencyKey: "temp-90" }),
  });
  expect(warm.status).toBe(200);
  expect(await warm.json()).toMatchObject({ type: "log_temp", tempF: 90, status: "done", replayed: false });
  const again = await t.fetch("/v1/tasks", {
    method: "POST",
    headers: auth(),
    body: JSON.stringify({ type: "log_temp", title: "Tray temp", dueAt: JAN_15, tempF: 90, idempotencyKey: "temp-90" }),
  });
  expect(await again.json()).toMatchObject({ replayed: true, tempF: 90 });
  const shaded = await (await t.fetch(`/v1/summary?now=${JAN_15}`, { headers: auth() })).json();
  expect(shaded.temperature).toMatchObject({ f: 90, warning: "shade", hint: "Add shade, open more." });

  await t.fetch("/v1/tasks", {
    method: "POST",
    headers: auth(),
    body: JSON.stringify({ type: "log_temp", title: "Tray temp", dueAt: JAN_15 + 1000, tempF: 104 }),
  });
  const moved = await (await t.fetch(`/v1/summary?now=${JAN_15 + 1000}`, { headers: auth() })).json();
  expect(moved.temperature.warning).toBe("move");

  const created = await t.fetch("/v1/packets", {
    method: "POST",
    headers: auth(),
    body: JSON.stringify({ cropSlug: "tomato", quantity: 1, variety: "Smoke", idempotencyKey: "packet-once" }),
  });
  const packet = await created.json();
  const retry = await (
    await t.fetch("/v1/packets", {
      method: "POST",
      headers: auth(),
      body: JSON.stringify({ cropSlug: "tomato", quantity: 9, variety: "Other", idempotencyKey: "packet-once" }),
    })
  ).json();
  expect(retry).toMatchObject({ id: packet.id, quantity: 1, replayed: true });

  const removed = await t.fetch(`/v1/packets/${packet.id}`, { method: "DELETE", headers: auth() });
  expect(removed.status).toBe(200);
  expect(await (await t.fetch(`/v1/packets/${packet.id}`, { headers: auth() })).status).toBe(404);

  const crop = await t.fetch("/v1/crops", {
    method: "POST",
    headers: auth(),
    body: JSON.stringify({
      slug: "test_crop",
      name: "Test crop",
      kind: "herb",
      seasons: ["spring"],
      startSeeds: "March",
      plantOut: "April",
      startWhere: "Tray",
      soilTemp: "70°F",
      tip: "A test.",
    }),
  });
  expect(crop.status).toBe(200);
  const patched = await t.fetch("/v1/crops/test_crop", {
    method: "PATCH",
    headers: auth(),
    body: JSON.stringify({ startSeeds: "Early March" }),
  });
  expect(await patched.json()).toMatchObject({ startSeeds: "Early March", edited: true });
  await t.mutation(api.seed.run, {});
  const kept = await (await t.fetch("/v1/crops/test_crop", { headers: auth() })).json();
  expect(kept.startSeeds).toBe("Early March");
  const gone = await t.fetch("/v1/crops/test_crop", { method: "DELETE", headers: auth() });
  expect(gone.status).toBe(200);

  const missingField = await t.fetch("/v1/packets", {
    method: "POST",
    headers: auth(),
    body: JSON.stringify({ cropSlug: "tomato" }),
  });
  expect(missingField.status).toBe(400);
  expect(await missingField.json()).toEqual({ error: "quantity must be a whole number", field: "quantity" });
});

test("Sprout can plan a packet, keep a supply list, and edit a month note", async () => {
  const t = garden();
  await t.mutation(api.seed.run, {});
  const cucumber = await (await t.fetch("/v1/crops/cucumber", { headers: auth() })).json();
  expect(cucumber.weeksIndoors).toBe("2–3");
  expect(cucumber.depth).toBeNull();
  expect(cucumber.germTemp).toBeNull();
  expect(cucumber.daysToGerminate).toBeNull();

  const created = await t.fetch("/v1/packets", {
    method: "POST",
    headers: auth(),
    body: JSON.stringify({ cropSlug: "tomato", quantity: 12, variety: "Plan", idempotencyKey: "plan-tomato" }),
  });
  const packet = await created.json();
  const plan = await (await t.fetch(`/v1/plan?now=${JAN_15}`, { headers: auth() })).json();
  const start = plan.starts.find((item: { packetId: string }) => item.packetId === packet.id);
  expect(start).toMatchObject({ method: "indoor", cropSlug: "tomato", depth: null });
  expect(typeof start.startAt).toBe("number");

  const supply = await (
    await t.fetch("/v1/supplies", {
      method: "POST",
      headers: auth(),
      body: JSON.stringify({ title: "Shade cloth clips", qty: 8, unit: "clips", idempotencyKey: "clips" }),
    })
  ).json();
  expect(supply).toMatchObject({ status: "needed", source: "sprout", replayed: false });
  const again = await (
    await t.fetch("/v1/supplies", {
      method: "POST",
      headers: auth(),
      body: JSON.stringify({ title: "Shade cloth clips", qty: 1, idempotencyKey: "clips" }),
    })
  ).json();
  expect(again).toMatchObject({ id: supply.id, qty: 8, replayed: true });
  const ordered = await (
    await t.fetch(`/v1/supplies/${supply.id}`, {
      method: "PATCH",
      headers: auth(),
      body: JSON.stringify({ status: "ordered" }),
    })
  ).json();
  expect(ordered.status).toBe("ordered");
  const needed = await (await t.fetch("/v1/supplies?status=needed", { headers: auth() })).json();
  expect(needed).toEqual([]);
  expect((await t.fetch(`/v1/supplies/${supply.id}`, { method: "DELETE", headers: auth() })).status).toBe(200);

  const patched = await t.fetch("/v1/months/February", {
    method: "PATCH",
    headers: auth(),
    body: JSON.stringify({ detail: "Sprout rewrote February." }),
  });
  expect((await patched.json()).edited).toBe(true);
  await t.mutation(api.seed.run, {});
  const kept = await (await t.fetch("/v1/months/February", { headers: auth() })).json();
  expect(kept.detail).toBe("Sprout rewrote February.");
  const snap = await t.query(api.snapshot.load, { now: JAN_15 });
  expect(snap.guide.months.find((month) => month.lead === "February")?.detail).toBe("Sprout rewrote February.");
  expect(snap.week.weatherLine).toBe("");
  expect(snap.supplies).toEqual([]);
});
