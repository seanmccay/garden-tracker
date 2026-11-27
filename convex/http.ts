import { httpRouter } from "convex/server";
import { httpAction, type ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { isPacketStatus, isTaskStatus, isTaskType, isTrayLocation, isTrayStatus } from "../shared/garden";

const http = httpRouter();

http.route({ pathPrefix: "/v1/", method: "GET", handler: httpAction((ctx, request) => dispatch(ctx, request)) });
http.route({ pathPrefix: "/v1/", method: "POST", handler: httpAction((ctx, request) => dispatch(ctx, request)) });
http.route({ pathPrefix: "/v1/", method: "PATCH", handler: httpAction((ctx, request) => dispatch(ctx, request)) });

export default http;

async function dispatch(ctx: ActionCtx, request: Request): Promise<Response> {
  if (!authorized(request)) return json({ error: "unauthorized" }, 401);
  const url = new URL(request.url);
  const parts = url.pathname.split("/").filter(Boolean);
  const method = request.method;
  try {
    if (method === "GET" && parts[1] === "this-week" && parts.length === 2) {
      const from = numberParam(url, "from");
      const to = numberParam(url, "to");
      if (from === "bad" || to === "bad") return json({ error: "from and to must be numbers" }, 400);
      const body = await ctx.runQuery(internal.week.http, { now: Date.now(), from, to });
      return json(body);
    }
    if (parts[1] === "packets") return await packets(ctx, method, parts, request);
    if (parts[1] === "trays") return await trays(ctx, method, parts, url, request);
    if (parts[1] === "tasks") return await tasks(ctx, method, parts, url, request);
    if (parts[1] === "checklist") return await checklist(ctx, method, parts, request);
    return json({ error: "not found" }, 404);
  } catch (error) {
    return failResponse(error);
  }
}

async function packets(ctx: ActionCtx, method: string, parts: string[], request: Request) {
  if (method === "GET" && parts.length === 2) {
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const cropSlug = url.searchParams.get("cropSlug") ?? undefined;
    if (status !== null && !isPacketStatus(status)) return json({ error: "unknown status" }, 400);
    const body = await ctx.runQuery(internal.packets.listInternal, { status: status ?? undefined, cropSlug });
    return json(body);
  }
  if (method === "GET" && parts.length === 3) {
    const body = await ctx.runQuery(internal.packets.getInternal, { id: parts[2] });
    return json(body);
  }
  if (method === "POST" && parts.length === 2) {
    const parsed = await readJson(request);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const cropSlug = requiredString(parsed.value, "cropSlug");
    const quantity = requiredWhole(parsed.value, "quantity");
    if (cropSlug === "bad") return json({ error: "cropSlug is required" }, 400);
    if (quantity === "bad") return json({ error: "quantity must be a whole number" }, 400);
    const status = optionalStatus(parsed.value, "status", isPacketStatus);
    if (status === "bad") return json({ error: "unknown status" }, 400);
    const acquiredAt = optionalNumber(parsed.value, "acquiredAt");
    const expiresAt = optionalNumber(parsed.value, "expiresAt");
    if (acquiredAt === "bad" || expiresAt === "bad") return json({ error: "times must be numbers" }, 400);
    const variety = optionalString(parsed.value, "variety");
    const notes = optionalString(parsed.value, "notes");
    if (variety === "bad" || notes === "bad") return json({ error: "text fields must be strings" }, 400);
    const body = await ctx.runMutation(internal.packets.createInternal, {
      cropSlug,
      quantity,
      status,
      acquiredAt,
      expiresAt,
      variety,
      notes,
    });
    return json(body);
  }
  if (method === "PATCH" && parts.length === 3) {
    const parsed = await readJson(request);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const patch = packetPatch(parsed.value);
    if (!patch.ok) return json({ error: patch.error }, 400);
    const body = await ctx.runMutation(internal.packets.patchInternal, { id: parts[2], ...patch.value });
    return json(body);
  }
  return json({ error: "not found" }, 404);
}

async function trays(ctx: ActionCtx, method: string, parts: string[], url: URL, request: Request) {
  if (method === "GET" && parts.length === 2) {
    const status = url.searchParams.get("status");
    const location = url.searchParams.get("location");
    const cropSlug = url.searchParams.get("cropSlug") ?? undefined;
    if (status !== null && !isTrayStatus(status)) return json({ error: "unknown status" }, 400);
    if (location !== null && !isTrayLocation(location)) return json({ error: "unknown location" }, 400);
    const body = await ctx.runQuery(internal.trays.listInternal, {
      status: status ?? undefined,
      location: location ?? undefined,
      cropSlug,
      includeFinished: url.searchParams.get("includeFinished") === "1",
    });
    return json(body);
  }
  if (method === "GET" && parts.length === 3) {
    return json(await ctx.runQuery(internal.trays.getInternal, { id: parts[2] }));
  }
  if (method === "POST" && parts.length === 2) {
    const parsed = await readJson(request);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const name = requiredString(parsed.value, "name");
    const cropSlug = requiredString(parsed.value, "cropSlug");
    const location = requiredString(parsed.value, "location");
    const plantedAt = requiredNumber(parsed.value, "plantedAt");
    const cellCount = requiredWhole(parsed.value, "cellCount");
    if (name === "bad") return json({ error: "name is required" }, 400);
    if (cropSlug === "bad") return json({ error: "cropSlug is required" }, 400);
    if (location === "bad" || !isTrayLocation(location)) return json({ error: "unknown location" }, 400);
    if (plantedAt === "bad") return json({ error: "plantedAt is required" }, 400);
    if (cellCount === "bad") return json({ error: "cell count must be a whole number" }, 400);
    const status = optionalStatus(parsed.value, "status", isTrayStatus);
    if (status === "bad") return json({ error: "unknown status" }, 400);
    const sproutedCount = optionalWhole(parsed.value, "sproutedCount");
    if (sproutedCount === "bad") return json({ error: "sprouted count must be a whole number" }, 400);
    const packetId = optionalString(parsed.value, "packetId");
    const notes = optionalString(parsed.value, "notes");
    if (packetId === "bad" || notes === "bad") return json({ error: "text fields must be strings" }, 400);
    return json(
      await ctx.runMutation(internal.trays.createInternal, {
        name,
        cropSlug,
        location,
        plantedAt,
        cellCount,
        status,
        sproutedCount,
        packetId,
        notes,
      }),
    );
  }
  if (method === "PATCH" && parts.length === 3) {
    const parsed = await readJson(request);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const patch = trayPatch(parsed.value);
    if (!patch.ok) return json({ error: patch.error }, 400);
    return json(await ctx.runMutation(internal.trays.patchInternal, { id: parts[2], ...patch.value }));
  }
  return json({ error: "not found" }, 404);
}

async function tasks(ctx: ActionCtx, method: string, parts: string[], url: URL, request: Request) {
  if (method === "GET" && parts.length === 2) {
    const status = url.searchParams.get("status");
    const type = url.searchParams.get("type");
    const from = numberParam(url, "from");
    const to = numberParam(url, "to");
    if (status !== null && !isTaskStatus(status)) return json({ error: "unknown status" }, 400);
    if (type !== null && !isTaskType(type)) return json({ error: "unknown type" }, 400);
    if (from === "bad" || to === "bad") return json({ error: "from and to must be numbers" }, 400);
    return json(
      await ctx.runQuery(internal.tasks.listInternal, {
        status: status ?? undefined,
        type: type ?? undefined,
        from,
        to,
      }),
    );
  }
  if (method === "GET" && parts.length === 3) {
    return json(await ctx.runQuery(internal.tasks.getInternal, { id: parts[2] }));
  }
  if (method === "POST" && parts.length === 2) {
    const parsed = await readJson(request);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const type = requiredString(parsed.value, "type");
    const title = requiredString(parsed.value, "title");
    const dueAt = requiredNumber(parsed.value, "dueAt");
    if (type === "bad" || !isTaskType(type)) return json({ error: "unknown type" }, 400);
    if (title === "bad") return json({ error: "title is required" }, 400);
    if (dueAt === "bad") return json({ error: "dueAt is required" }, 400);
    const cropSlug = optionalString(parsed.value, "cropSlug");
    const trayId = optionalString(parsed.value, "trayId");
    const packetId = optionalString(parsed.value, "packetId");
    const notes = optionalString(parsed.value, "notes");
    const tempF = optionalNumber(parsed.value, "tempF");
    if (cropSlug === "bad" || trayId === "bad" || packetId === "bad" || notes === "bad") {
      return json({ error: "text fields must be strings" }, 400);
    }
    if (tempF === "bad") return json({ error: "tempF must be a number" }, 400);
    return json(
      await ctx.runMutation(internal.tasks.createInternal, { type, title, dueAt, cropSlug, trayId, packetId, notes, tempF }),
    );
  }
  if (method === "PATCH" && parts.length === 3) {
    const parsed = await readJson(request);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const patch = taskPatch(parsed.value);
    if (!patch.ok) return json({ error: patch.error }, 400);
    return json(await ctx.runMutation(internal.tasks.patchInternal, { id: parts[2], ...patch.value, now: Date.now() }));
  }
  return json({ error: "not found" }, 404);
}

async function checklist(ctx: ActionCtx, method: string, parts: string[], request: Request) {
  if (method === "GET" && parts.length === 2) return json(await ctx.runQuery(internal.checklist.listInternal, {}));
  if (method === "PATCH" && parts.length === 3) {
    const parsed = await readJson(request);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    if (!isRecord(parsed.value) || typeof parsed.value.done !== "boolean") return json({ error: "done is required" }, 400);
    return json(await ctx.runMutation(internal.checklist.setInternal, { key: decodeURIComponent(parts[2]), done: parsed.value.done }));
  }
  return json({ error: "not found" }, 404);
}

function authorized(request: Request): boolean {
  const expected = process.env.SPROUT_API_TOKEN;
  const header = request.headers.get("Authorization");
  if (!expected || !header) return false;
  return header === `Bearer ${expected}`;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function failResponse(error: unknown): Response {
  const data = convexData(error);
  if (data?.code === "not_found") return json({ error: data.error ?? "not found" }, 404);
  if (data?.error) return json({ error: data.error }, 400);
  return json({ error: "bad request" }, 400);
}

function convexData(error: unknown): { code?: string; error?: string } | undefined {
  if (typeof error !== "object" || error === null || !("data" in error)) return undefined;
  const data = (error as { data?: unknown }).data;
  if (typeof data !== "object" || data === null) return undefined;
  return data as { code?: string; error?: string };
}

async function readJson(request: Request): Promise<{ ok: true; value: Record<string, unknown> } | { ok: false; error: string }> {
  const text = await request.text();
  if (text.trim() === "") return { ok: false, error: "body is required" };
  try {
    const value: unknown = JSON.parse(text);
    if (!isRecord(value)) return { ok: false, error: "body must be an object" };
    return { ok: true, value };
  } catch {
    return { ok: false, error: "invalid json" };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function numberParam(url: URL, name: string): number | undefined | "bad" {
  const raw = url.searchParams.get(name);
  if (raw === null || raw === "") return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : "bad";
}

function requiredString(body: Record<string, unknown>, key: string): string | "bad" {
  const value = body[key];
  if (typeof value !== "string" || value.trim() === "") return "bad";
  return value.trim();
}

function requiredNumber(body: Record<string, unknown>, key: string): number | "bad" {
  const value = body[key];
  if (typeof value !== "number" || !Number.isFinite(value)) return "bad";
  return value;
}

function requiredWhole(body: Record<string, unknown>, key: string): number | "bad" {
  const value = requiredNumber(body, key);
  if (value === "bad" || !Number.isInteger(value)) return "bad";
  return value;
}

function optionalString(body: Record<string, unknown>, key: string): string | undefined | "bad" {
  if (!(key in body) || body[key] === null) return undefined;
  if (typeof body[key] !== "string") return "bad";
  return body[key];
}

function optionalNumber(body: Record<string, unknown>, key: string): number | undefined | "bad" {
  if (!(key in body) || body[key] === null) return undefined;
  if (typeof body[key] !== "number" || !Number.isFinite(body[key])) return "bad";
  return body[key];
}

function optionalWhole(body: Record<string, unknown>, key: string): number | undefined | "bad" {
  const value = optionalNumber(body, key);
  if (value === "bad" || (value !== undefined && !Number.isInteger(value))) return "bad";
  return value;
}

function optionalStatus<T extends string>(
  body: Record<string, unknown>,
  key: string,
  check: (value: string) => value is T,
): T | undefined | "bad" {
  if (!(key in body) || body[key] === undefined) return undefined;
  const value = body[key];
  if (typeof value !== "string" || !check(value)) return "bad";
  return value;
}

function packetPatch(body: Record<string, unknown>): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  const value: Record<string, unknown> = {};
  if ("cropSlug" in body) {
    const cropSlug = requiredString(body, "cropSlug");
    if (cropSlug === "bad") return { ok: false, error: "cropSlug is required" };
    value.cropSlug = cropSlug;
  }
  if ("quantity" in body) {
    const quantity = requiredWhole(body, "quantity");
    if (quantity === "bad") return { ok: false, error: "quantity must be a whole number" };
    value.quantity = quantity;
  }
  if ("status" in body) {
    const status = optionalStatus(body, "status", isPacketStatus);
    if (status === "bad") return { ok: false, error: "unknown status" };
    value.status = status;
  }
  for (const key of ["variety", "notes"] as const) {
    if (!(key in body)) continue;
    const text = body[key];
    if (text !== null && typeof text !== "string") return { ok: false, error: "text fields must be strings" };
    value[key] = text;
  }
  for (const key of ["acquiredAt", "expiresAt"] as const) {
    if (!(key in body)) continue;
    const time = body[key];
    if (time !== null && (typeof time !== "number" || !Number.isFinite(time))) return { ok: false, error: "times must be numbers" };
    value[key] = time;
  }
  return { ok: true, value };
}

function trayPatch(body: Record<string, unknown>): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  const value: Record<string, unknown> = {};
  if ("name" in body) {
    const name = requiredString(body, "name");
    if (name === "bad") return { ok: false, error: "name is required" };
    value.name = name;
  }
  if ("cropSlug" in body) {
    const cropSlug = requiredString(body, "cropSlug");
    if (cropSlug === "bad") return { ok: false, error: "cropSlug is required" };
    value.cropSlug = cropSlug;
  }
  if ("location" in body) {
    const location = requiredString(body, "location");
    if (location === "bad" || !isTrayLocation(location)) return { ok: false, error: "unknown location" };
    value.location = location;
  }
  if ("plantedAt" in body) {
    const plantedAt = requiredNumber(body, "plantedAt");
    if (plantedAt === "bad") return { ok: false, error: "plantedAt is required" };
    value.plantedAt = plantedAt;
  }
  if ("cellCount" in body) {
    const cellCount = requiredWhole(body, "cellCount");
    if (cellCount === "bad") return { ok: false, error: "cell count must be a whole number" };
    value.cellCount = cellCount;
  }
  if ("status" in body) {
    const status = optionalStatus(body, "status", isTrayStatus);
    if (status === "bad") return { ok: false, error: "unknown status" };
    value.status = status;
  }
  if ("sproutedCount" in body) {
    const sprouted = body.sproutedCount;
    if (sprouted !== null && (typeof sprouted !== "number" || !Number.isInteger(sprouted) || sprouted < 0)) {
      return { ok: false, error: "sprouted count must be a whole number" };
    }
    value.sproutedCount = sprouted;
  }
  if ("packetId" in body) {
    const packetId = body.packetId;
    if (packetId !== null && typeof packetId !== "string") return { ok: false, error: "packetId must be a string" };
    value.packetId = packetId;
  }
  if ("notes" in body) {
    if (body.notes !== null && typeof body.notes !== "string") return { ok: false, error: "text fields must be strings" };
    value.notes = body.notes;
  }
  return { ok: true, value };
}

function taskPatch(body: Record<string, unknown>): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  const value: Record<string, unknown> = {};
  if ("type" in body) {
    const type = requiredString(body, "type");
    if (type === "bad" || !isTaskType(type)) return { ok: false, error: "unknown type" };
    value.type = type;
  }
  if ("title" in body) {
    const title = requiredString(body, "title");
    if (title === "bad") return { ok: false, error: "title is required" };
    value.title = title;
  }
  if ("dueAt" in body) {
    const dueAt = requiredNumber(body, "dueAt");
    if (dueAt === "bad") return { ok: false, error: "dueAt is required" };
    value.dueAt = dueAt;
  }
  if ("status" in body) {
    const status = optionalStatus(body, "status", isTaskStatus);
    if (status === "bad") return { ok: false, error: "unknown status" };
    value.status = status;
  }
  if ("tempF" in body) {
    const tempF = body.tempF;
    if (tempF !== null && (typeof tempF !== "number" || !Number.isFinite(tempF))) return { ok: false, error: "tempF must be a number" };
    value.tempF = tempF;
  }
  for (const key of ["cropSlug", "trayId", "packetId", "notes"] as const) {
    if (!(key in body)) continue;
    const text = body[key];
    if (text !== null && typeof text !== "string") return { ok: false, error: "text fields must be strings" };
    value[key] = text;
  }
  return { ok: true, value };
}
