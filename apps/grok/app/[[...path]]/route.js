import { timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

const SITE = path.join(process.cwd(), "site");

const TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

function password() {
  return (process.env.GARDEN_SITE_PASSWORD ?? "").trim();
}

function unlocked(request) {
  const secret = password();
  if (secret === "") return false;
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Basic ")) return false;
  let decoded = "";
  try {
    decoded = Buffer.from(header.slice("Basic ".length), "base64").toString("utf8");
  } catch {
    return false;
  }
  const split = decoded.indexOf(":");
  const given = split === -1 ? "" : decoded.slice(split + 1);
  const got = Buffer.from(given);
  const want = Buffer.from(secret);
  if (got.length !== want.length) return false;
  return timingSafeEqual(got, want);
}

function locked() {
  const ready = password() !== "";
  const body = ready
    ? "This garden is locked. Use the password from the Secrets card."
    : "This garden is locked.";
  return new Response(body, {
    status: 401,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "www-authenticate": 'Basic realm="Shelby\'s Garden"',
    },
  });
}

async function fileUnderSite(urlPath) {
  const rel = decodeURIComponent(urlPath).replace(/^\/+/, "");
  if (rel === "" || rel.split("/").some((part) => part === "" || part === "." || part === "..")) return null;
  const full = path.resolve(SITE, rel);
  if (!full.startsWith(SITE + path.sep)) return null;
  try {
    const body = await readFile(full);
    const type = TYPES[path.extname(full).toLowerCase()] ?? "application/octet-stream";
    return new Response(body, { headers: { "content-type": type, "cache-control": "public, max-age=3600" } });
  } catch {
    return null;
  }
}

async function shell() {
  const body = await readFile(path.join(SITE, "shell.html"));
  return new Response(body, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

export async function GET(request) {
  if (!unlocked(request)) return locked();
  const url = new URL(request.url);
  if (url.pathname === "/" || url.pathname === "/shell.html") return shell();
  const found = await fileUnderSite(url.pathname);
  if (found) return found;
  return shell();
}
