#!/bin/sh
':' //; exec bun "$0" "$@"
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const here = import.meta.dir;
const candidates = [process.env.EXACT, resolve(here, "../../exact"), resolve(here, "../../../exact")].filter(Boolean);
const exact = candidates.find((path) => existsSync(resolve(path, "scripts/app-cli.mjs")));
if (!exact) {
  console.error("Clone https://github.com/expo/exact next to this repo (../exact) or set EXACT to that checkout.");
  process.exit(1);
}
process.env.EXACT = exact;
const { run } = await import(resolve(exact, "scripts/app-cli.mjs"));
process.exit(await run({ dir: here, name: "garden", exact2: exact, args: process.argv.slice(2) }));
