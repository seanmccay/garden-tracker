# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Blood (`pkg/http`, `pkg/sql` + `sql.sqlite`), server-rendered HTML/CSS, SQLite, Docker on SparkBox. Confirmed by the build request.

## Users

Sean, tracking Shelby's Garden in Zone 8b/9a (Bee Cave–Marble Falls, Central Texas) from a phone, often outdoors or in the pop-up greenhouse.

## Product Purpose

Keep seed packets, planting windows, trays, supplies, and daily greenhouse tasks in one place so the garden can be run without opening a spreadsheet. Success is opening the app and immediately seeing real backup data, then completing a task with one tap.

## Operating Context

Self-hosted on SparkBox. TLS is terminated by Cloudflare Tunnel, Tailscale, or a reverse proxy. Used on iOS Safari. Seeded from the Dec 15 production backup.

## Capabilities and Constraints

- Today/tasks, packets, planting guide, trays with per-cell crop grids, supplies
- Sprout JSON API with optional `SPROUT_API_TOKEN`
- No JS build step; must work well on iOS Safari
- Do not publish to Grok Build; do not use Convex

## Brand Commitments

Name: Shelby's Garden. Warm, dead-simple garden aesthetic.
