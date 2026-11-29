import { action } from "./_generated/server";

const base = "https://fine-gnat-433.convex.site";

export const prod = action({
  args: {},
  handler: async () => {
    const auth = (process.env.SPROUT_API_TOKEN ?? "").replace(/\s+/g, "").replace(/^"|"$/g, "");
    if (auth === "") return { ok: false, error: "missing token" };
    async function hit(method: string, path: string, body?: unknown) {
      const response = await fetch(base + path, {
        method,
        headers: { Authorization: `Bearer ${auth}`, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const json: unknown = await response.json().catch(() => null);
      return { status: response.status, json: json as Record<string, unknown> | null };
    }
    const key = `sprout-smoke-${Date.now()}`;
    const discovery = await hit("GET", "/v1");
    const summary = await hit("GET", "/v1/summary");
    const created = await hit("POST", "/v1/packets", {
      cropSlug: "tomato",
      quantity: 1,
      variety: "sprout-smoke",
      idempotencyKey: key,
    });
    const id = typeof created.json?.id === "string" ? created.json.id : "";
    const retried = await hit("POST", "/v1/packets", {
      cropSlug: "tomato",
      quantity: 9,
      variety: "sprout-smoke-retry",
      idempotencyKey: key,
    });
    const patched = id ? await hit("PATCH", `/v1/packets/${id}`, { status: "used" }) : null;
    const removed = id ? await hit("DELETE", `/v1/packets/${id}`) : null;
    const gone = id ? await hit("GET", `/v1/packets/${id}`) : null;
    const endpoints = discovery.json?.endpoints;
    const trays = summary.json?.trays;
    const sow = summary.json?.sowThisMonth;
    const temperature = summary.json?.temperature as { warning?: unknown; thresholds?: unknown } | undefined;
    const ok =
      discovery.status === 200 &&
      summary.status === 200 &&
      created.status === 200 &&
      retried.json?.id === id &&
      retried.json?.replayed === true &&
      retried.json?.quantity === 1 &&
      patched?.json?.status === "used" &&
      removed?.json?.deleted === true &&
      gone?.status === 404;
    const result = {
      ok,
      discovery: {
        status: discovery.status,
        summary: discovery.json?.summary ?? null,
        endpoints: Array.isArray(endpoints) ? endpoints.length : 0,
      },
      summary: {
        status: summary.status,
        date: summary.json?.date ?? null,
        trays: Array.isArray(trays) ? trays.length : null,
        warning: temperature?.warning ?? null,
        sow: Array.isArray(sow) ? sow.length : null,
        thresholds: temperature?.thresholds ?? null,
      },
      create: { status: created.status, replayed: created.json?.replayed ?? null, variety: created.json?.variety ?? null },
      retry: { status: retried.status, replayed: retried.json?.replayed ?? null, quantity: retried.json?.quantity ?? null, sameId: retried.json?.id === id },
      update: { status: patched?.status ?? null, statusField: patched?.json?.status ?? null },
      delete: removed?.json ?? null,
      gone: { status: gone?.status ?? null, error: gone?.json?.error ?? null },
    };
    if (!ok) throw new Error("sprout smoke failed");
    return result;
  },
});
