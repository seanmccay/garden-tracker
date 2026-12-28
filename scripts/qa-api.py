#!/usr/bin/env python3
"""HTTP/API smoke tests against a running garden binary."""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request

BASE = os.environ.get("QA_BASE", "http://127.0.0.1:8080").rstrip("/")
TOKEN = os.environ.get("QA_TOKEN", "")
AUTH_ONLY = os.environ.get("QA_AUTH_ONLY", "") == "1"


def request(method: str, path: str, body: dict | None = None, token: str | None = None, expect: int | None = None):
    data = None if body is None else json.dumps(body).encode()
    headers = {}
    if body is not None:
        headers["Content-Type"] = "application/json"
    use_token = TOKEN if token is None else token
    if use_token:
        headers["Authorization"] = f"Bearer {use_token}"
    req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as res:
            raw = res.read()
            status = res.status
            ctype = res.headers.get("Content-Type", "")
    except urllib.error.HTTPError as err:
        raw = err.read()
        status = err.code
        ctype = err.headers.get("Content-Type", "")
    text = raw.decode("utf-8", "replace")
    parsed = None
    if "json" in ctype or text[:1] in "{[":
        try:
            parsed = json.loads(text)
        except json.JSONDecodeError:
            parsed = None
    if expect is not None and status != expect:
        raise SystemExit(f"{method} {path} expected {expect}, got {status}: {text[:300]}")
    return status, text, parsed


def html_ok(path: str, needle: str) -> None:
    status, text, _ = request("GET", path, token="", expect=200)
    if needle not in text:
        raise SystemExit(f"GET {path} missing {needle!r}")
    if "Shelby's Garden" not in text:
        raise SystemExit(f"GET {path} missing app title")
    print(f"ok html {path} {status}")


def main() -> None:
    if AUTH_ONLY:
        request("GET", "/health", token="", expect=200)
        request("GET", "/", token="", expect=200)
        request("GET", "/api/summary", token="", expect=401)
        request("GET", "/api/summary", token="wrong-token", expect=401)
        request("GET", "/api/summary", expect=200)
        request("PATCH", "/api/supplies/missing", {"status": "have"}, token="", expect=401)
        status, _, supplies = request("GET", "/api/supplies", expect=200)
        if not supplies:
            raise SystemExit("auth server returned no supplies")
        sid = supplies[0]["id"]
        request("PATCH", f"/api/supplies/{sid}", {"status": "ordered"}, expect=200)
        print("ok auth 401/200")
        return

    html_ok("/", "Unzip")
    html_ok("/trays", "Trays")
    html_ok("/packets", "Cherokee Purple")
    html_ok("/supplies", "Needed")
    html_ok("/plan", "Planting guide")
    html_ok("/guide", "Tomato")

    _, _, health = request("GET", "/health", expect=200)
    if not health or health.get("ok") is not True:
        raise SystemExit(f"health payload {health}")
    print("ok /health")

    _, _, summary = request("GET", "/api/summary", expect=200)
    for key in ("packets", "crops", "supplies", "tasks", "trays", "openTasks", "neededSupplies"):
        if key not in summary:
            raise SystemExit(f"summary missing {key}")
    if summary["packets"] != 48 or summary["crops"] != 38 or summary["supplies"] != 15:
        raise SystemExit(f"unexpected seed counts {summary}")
    print("ok /api/summary")

    for path in ("/api/packets", "/api/crops", "/api/tasks", "/api/supplies", "/api/trays"):
        _, _, payload = request("GET", path, expect=200)
        if not isinstance(payload, list):
            raise SystemExit(f"{path} did not return a list")
        print(f"ok {path} n={len(payload)}")

    _, _, plan = request("GET", "/api/plan", expect=200)
    if "starts" not in plan:
        raise SystemExit("plan missing starts")
    print("ok /api/plan")

    _, _, defaulted = request(
        "POST",
        "/api/supplies",
        {"title": "QA default status"},
        expect=201,
    )
    if defaulted["status"] != "needed":
        raise SystemExit(f"POST default status {defaulted}")
    _, _, created = request(
        "POST",
        "/api/supplies",
        {"title": "QA hose nozzle", "qty": 1, "unit": "each", "status": "ordered", "url": "https://example.test/nozzle"},
        expect=201,
    )
    if created["status"] != "ordered":
        raise SystemExit(f"POST status {created}")
    sid = created["id"]
    request("POST", "/api/supplies", {"title": "Bad", "status": "lost"}, expect=400)
    _, _, patched = request("PATCH", f"/api/supplies/{sid}", {"status": "have", "qty": 2, "notes": "QA"}, expect=200)
    if patched["status"] != "have" or patched["qty"] != 2 or patched["title"] != "QA hose nozzle":
        raise SystemExit(f"PATCH payload {patched}")
    request("PATCH", f"/api/supplies/{sid}", {"status": "lost"}, expect=400)
    request("PATCH", "/api/supplies/does-not-exist", {"status": "have"}, expect=404)
    print("ok supplies POST/PATCH/400/404")

    request("POST", "/api/trays", {"label": "QA 72", "rows": 6, "cols": 12}, expect=201)
    _, _, tray = request("POST", "/api/trays", {"label": "QA grid", "rows": 3, "cols": 6}, expect=201)
    tid = tray["id"]
    request("GET", f"/api/trays/{tid}", expect=200)
    _, _, cells = request(
        "POST",
        f"/api/trays/{tid}/cells",
        {"cells": [{"row": 0, "col": 0, "cropSlug": "tomato", "variety": "Yellow Pear"}]},
        expect=200,
    )
    if len(cells.get("cells", [])) != 1:
        raise SystemExit(f"tray cells {cells}")
    _, _, loaded = request("GET", f"/api/trays/{tid}/cells", expect=200)
    if len(loaded.get("cells", [])) != 1:
        raise SystemExit(f"tray cells get {loaded}")
    print("ok trays + cells")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:  # noqa: BLE001
        print(exc, file=sys.stderr)
        raise
