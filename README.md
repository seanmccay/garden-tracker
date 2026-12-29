# Shelby's Garden

Zone 8b/9a garden tracker for Central Texas. Server-rendered Blood app with SQLite, seeded with small sample packets, crops, tasks, and supplies.

This repository is the source of truth for the self-hosted Blood app. Pulse builds from the repo root (`Dockerfile`, `docker-compose.yml`, `package.blood`, `seed/`).

## Local run

Install [Blood](https://github.com/anomalyco/blood) 0.0.19 (Clang 16+, Linux glibc 2.34+), then:

```sh
export PATH="$HOME/.blood/bin:$PATH"
blood pkg fetch
blood build
mkdir -p data
./garden
```

Open http://127.0.0.1:8080. Defaults:

- `PORT=8080`
- `GARDEN_DB_PATH=./data/garden.db`
- `GARDEN_SEED_DIR=./seed`
- `SPROUT_API_TOKEN` unset (JSON API is open for local dev)

When `SPROUT_API_TOKEN` is set, `/api/*` requires `Authorization: Bearer <token>`. HTML pages and `/health` stay open.

## SparkBox / Pulse Docker

```sh
docker compose up --build -d
```

Compose persists SQLite at `./data:/data`, sets `PORT=8080` and `GARDEN_DB_PATH=/data/garden.db`, and health-checks `/health`. Put a token in the environment before exposing the API:

```sh
SPROUT_API_TOKEN='choose-a-long-secret' docker compose up --build -d
```

The image is Ubuntu 24.04 because Blood needs glibc 2.34+ and this binary currently links `GLIBC_2.38`. Terminate TLS in front of the container with SparkBox's Cloudflare Tunnel, Tailscale, or reverse proxy. Blood's TLS stack is unaudited.

Pushes to `main` publish `ghcr.io/seanmccay/garden-tracker:main` and `:sha-<shortsha>`. The container listens on `8080`, stores SQLite at `/data/garden.db` (`/data` is the volume), and serves `GET /health`.

## Pages and API

- `/` today and tasks
- `/packets` seed packets
- `/guide` and `/plan` crops and planting plan
- `/trays` and `/supplies` — trays are row×column grids; select cells and assign a crop
- Supplies use `needed`, `ordered`, and `have`
- `/health`, `/api/summary`, `/api/packets`, `/api/crops`, `/api/tasks`, `/api/supplies`, `/api/trays`, `/api/trays/{id}`, `/api/trays/{id}/cells`, `/api/plan`
- The trays page saves cells through `POST /trays/{id}/cells`, which stays available when `SPROUT_API_TOKEN` protects `/api/*`

### Supplies JSON

`POST /api/supplies` accepts `title` plus optional `qty`, `unit`, `notes`, `status` (`needed` | `ordered` | `have`, default `needed`), `url`, and `neededBy`. Invalid status returns HTTP 400.

`PATCH /api/supplies/{id}` applies a partial update to `status`, `title`, `qty`, `unit`, `notes`, `neededBy`, and `url`. It returns 200 with the updated supply, 404 if the id is unknown, and 400 for an invalid status.

```sh
curl -sS -X PATCH http://127.0.0.1:8080/api/supplies/$ID \
  -H 'Content-Type: application/json' \
  -d '{"status":"ordered"}'
```

## QA

One command runs Blood check/test/build, boots a fresh seeded binary, smokes every HTML and JSON route, then drives Chromium at 1280px and 390px:

```sh
./scripts/qa.sh
```

Screenshots land in `/opt/cursor/artifacts/` when that directory exists, otherwise in `./qa-artifacts/`. The harness installs Playwright into a temp prefix if needed and uses system Chrome/Chromium.

## License

MIT. See [LICENSE](LICENSE). Copyright 2026 Sean McCay.
