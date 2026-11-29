// Local curl smoke test. Needs a Convex key that can read env vars.
// The production deploy key cannot (`deployment:env:view`).
import { execFileSync } from "node:child_process";

const base = "https://fine-gnat-433.convex.site";

function redact(text) {
  return String(text).replace(/[A-Za-z0-9+/=_-]{24,}/g, "[redacted]");
}

function token() {
  let raw = "";
  try {
    raw = execFileSync(process.execPath, ["node_modules/convex/bin/main.js", "env", "get", "SPROUT_API_TOKEN"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    const detail = error instanceof Error && "stderr" in error ? error.stderr : "";
    console.error("could not read SPROUT_API_TOKEN");
    console.error(redact(detail).slice(0, 800));
    process.exit(1);
  }
  const value = raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("npm "))
    .at(-1);
  if (!value) {
    console.error("SPROUT_API_TOKEN was empty");
    process.exit(1);
  }
  return value;
}

function curl(auth, method, path, body) {
  const args = [
    "-sS",
    "-w",
    "\n%{http_code}",
    "-X",
    method,
    "-H",
    `Authorization: Bearer ${auth}`,
    "-H",
    "Content-Type: application/json",
    `${base}${path}`,
  ];
  if (body !== undefined) args.push("-d", JSON.stringify(body));
  const output = execFileSync("curl", args, { encoding: "utf8" });
  const cut = output.lastIndexOf("\n");
  const status = Number(output.slice(cut + 1));
  const text = output.slice(0, cut);
  let json = null;
  try {
    json = text === "" ? null : JSON.parse(text);
  } catch {
    json = { unparsed: true };
  }
  return { status, json };
}

function say(label, result) {
  console.log(`${label} ${result.status} ${JSON.stringify(result.json)}`);
}

const auth = token();
const key = `sprout-smoke-${Date.now()}`;
let id = "";
try {
  const discovery = curl(auth, "GET", "/v1");
  say("discovery", {
    status: discovery.status,
    json: {
      summary: discovery.json?.summary,
      endpoints: Array.isArray(discovery.json?.endpoints) ? discovery.json.endpoints.length : 0,
    },
  });
  if (discovery.status !== 200) process.exitCode = 1;

  const summary = curl(auth, "GET", "/v1/summary");
  say("summary", {
    status: summary.status,
    json: {
      date: summary.json?.date,
      trays: Array.isArray(summary.json?.trays) ? summary.json.trays.length : null,
      warning: summary.json?.temperature?.warning ?? null,
      sow: Array.isArray(summary.json?.sowThisMonth) ? summary.json.sowThisMonth.length : null,
      thresholds: summary.json?.temperature?.thresholds ?? null,
    },
  });
  if (summary.status !== 200) process.exitCode = 1;

  const created = curl(auth, "POST", "/v1/packets", {
    cropSlug: "tomato",
    quantity: 1,
    variety: "sprout-smoke",
    idempotencyKey: key,
  });
  id = created.json?.id ?? "";
  say("create", { status: created.status, json: { id, replayed: created.json?.replayed ?? null, variety: created.json?.variety ?? null } });
  if (created.status !== 200 || !id) process.exitCode = 1;

  const retried = curl(auth, "POST", "/v1/packets", {
    cropSlug: "tomato",
    quantity: 9,
    variety: "sprout-smoke-retry",
    idempotencyKey: key,
  });
  say("retry", { status: retried.status, json: { id: retried.json?.id ?? null, replayed: retried.json?.replayed ?? null, quantity: retried.json?.quantity ?? null } });
  if (retried.json?.id !== id || retried.json?.replayed !== true || retried.json?.quantity !== 1) process.exitCode = 1;

  const patched = curl(auth, "PATCH", `/v1/packets/${id}`, { status: "used" });
  say("update", { status: patched.status, json: { status: patched.json?.status ?? null } });
  if (patched.json?.status !== "used") process.exitCode = 1;

  const removed = curl(auth, "DELETE", `/v1/packets/${id}`);
  say("delete", { status: removed.status, json: removed.json });
  if (removed.json?.deleted !== true) process.exitCode = 1;

  const gone = curl(auth, "GET", `/v1/packets/${id}`);
  say("gone", { status: gone.status, json: { error: gone.json?.error ?? null } });
  if (gone.status !== 404) process.exitCode = 1;
  id = "";
} finally {
  if (id) {
    const removed = curl(auth, "DELETE", `/v1/packets/${id}`);
    say("cleanup", { status: removed.status, json: { deleted: removed.json?.deleted ?? null } });
  }
}

if (process.exitCode) process.exit(process.exitCode);
