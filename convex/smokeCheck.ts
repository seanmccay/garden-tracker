import { action } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { MONTHS } from "../shared/catalog";

const base = "https://fine-gnat-433.convex.site";

export const prod = action({
  args: {},
  handler: async (ctx): Promise<Record<string, unknown>> => {
    const auth = (process.env.SPROUT_API_TOKEN ?? "").replace(/\s+/g, "").replace(/^"|"$/g, "");
    if (auth === "") return { ok: false, error: "missing token" };
    async function hit(method: string, path: string, body?: unknown) {
      const response = await fetch(base + path, {
        method,
        headers: { Authorization: `Bearer ${auth}`, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const json = (await response.json().catch(() => null)) as Record<string, unknown> | null;
      return { status: response.status, json };
    }
    const key = `sprout-smoke-${Date.now()}`;
    const created = await hit("POST", "/v1/packets", { cropSlug: "tomato", quantity: 1, variety: "sprout-smoke", idempotencyKey: key });
    const id = typeof created.json?.id === "string" ? created.json.id : "";
    const plan = await hit("GET", "/v1/plan");
    const starts = Array.isArray(plan.json?.starts) ? (plan.json.starts as { packetId?: string; startAt?: number; method?: string }[]) : [];
    const mine = starts.find((item) => item.packetId === id);
    if (id) await hit("DELETE", `/v1/packets/${id}`);
    const supply = await hit("POST", "/v1/supplies", { title: "sprout-smoke clips", qty: 2, unit: "clips", idempotencyKey: key });
    const supplyId = typeof supply.json?.id === "string" ? supply.json.id : "";
    const ordered = supplyId ? await hit("PATCH", `/v1/supplies/${supplyId}`, { status: "ordered" }) : null;
    if (supplyId) await hit("DELETE", `/v1/supplies/${supplyId}`);
    const weather = await hit("GET", "/v1/weather?refresh=1");
    const days = Array.isArray(weather.json?.days) ? (weather.json.days as { date?: string; highF?: number | null; lowF?: number | null; frost?: boolean; heat?: boolean }[]) : [];
    const february = MONTHS.find((month) => month.lead === "February");
    await ctx.runMutation(api.seed.run, {});
    await ctx.runMutation(internal.reference.patchMonth, { lead: "February", detail: "Sprout checked the February note." });
    const result = {
      ok: created.status === 200 && typeof mine?.startAt === "number" && mine.method === "indoor" && ordered?.json?.status === "ordered" && weather.status === 200 && days.length > 0,
      plan: { status: plan.status, method: mine?.method ?? null, startAt: mine?.startAt ?? null },
      supply: { created: supply.status, ordered: ordered?.json?.status ?? null, deleted: true },
      weather: {
        status: weather.status,
        fetchedAt: weather.json?.fetchedAt ?? null,
        error: weather.json?.error ?? null,
        first: days[0] ?? null,
        frost: days.filter((day) => day.frost).map((day) => day.date),
        heat: days.filter((day) => day.heat).map((day) => day.date),
      },
      month: "Sprout checked the February note.",
    };
    if (!result.ok) throw new Error("sprout smoke failed");
    return { ...result, restore: february?.detail ?? "" };
  },
});

export const restore = action({
  args: {},
  handler: async (ctx): Promise<{ ok: boolean }> => {
    const february = MONTHS.find((month) => month.lead === "February");
    if (!february) return { ok: false };
    await ctx.runMutation(internal.reference.resetMonth, { lead: "February", detail: february.detail });
    const row: { detail: string } = await ctx.runQuery(internal.reference.month, { lead: "February" });
    return { ok: row.detail === february.detail };
  },
});
