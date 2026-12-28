#!/usr/bin/env node
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const base = process.env.QA_BASE ?? "http://127.0.0.1:8080";
const outDir = process.env.QA_ARTIFACTS ?? "/opt/cursor/artifacts";
const phase = process.env.QA_PHASE ?? "all";
fs.mkdirSync(outDir, { recursive: true });

const pages = [
  ["today", "/"],
  ["packets", "/packets"],
  ["plan", "/plan"],
  ["guide", "/guide"],
  ["trays", "/trays"],
  ["supplies", "/supplies"],
];

function chromePath() {
  for (const candidate of [
    process.env.CHROME_PATH,
    "/usr/local/bin/google-chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ]) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

async function assertPage(page, label, width) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  const response = await page.goto(base + label.path, { waitUntil: "networkidle" });
  if (!response || response.status() !== 200) {
    throw new Error(`${label.name} ${width}px status ${response && response.status()}`);
  }
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: Math.max(doc.scrollWidth, document.body.scrollWidth),
      innerWidth: window.innerWidth,
    };
  });
  if (width <= 390 && overflow.scrollWidth > overflow.innerWidth + 1) {
    throw new Error(
      `${label.name} ${width}px horizontal overflow ${overflow.scrollWidth} > ${overflow.innerWidth}`,
    );
  }
  if (errors.length) {
    throw new Error(`${label.name} ${width}px console/page errors: ${errors.join(" | ")}`);
  }
}

async function shot(page, name) {
  const file = path.join(outDir, name);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function exerciseTrays(page) {
  await page.goto(base + "/trays", { waitUntil: "networkidle" });
  const card = page.locator("[data-tray-card]").first();
  if ((await card.count()) === 0) {
    throw new Error("no tray card to exercise");
  }
  const cell = card.locator(".cell").first();
  await cell.click();
  await card.locator("[data-crop-source]").selectOption("tomato");
  await card.locator("[data-apply]").click();
  await card.locator("[data-save-state]").filter({ hasText: "Saved." }).waitFor({ timeout: 5000 });
  const crop = await cell.getAttribute("data-crop");
  if (crop !== "tomato") {
    throw new Error(`tray cell crop is ${crop}`);
  }
}

async function exerciseWideTray(page, width) {
  await page.goto(base + "/trays", { waitUntil: "networkidle" });
  const wide = page.locator("[data-tray-card]").filter({ hasText: "QA 72" }).first();
  if ((await wide.count()) === 0) {
    throw new Error("missing 72-cell tray");
  }
  const scroller = wide.locator(".grid-scroll");
  await scroller.scrollIntoViewIfNeeded();
  const metrics = await scroller.evaluate((el) => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  const overflow = metrics.scrollWidth > metrics.clientWidth + 2;
  if (width <= 390 && !overflow) {
    throw new Error("72-cell tray should scroll sideways on mobile");
  }
  if (overflow) {
    const later = wide.getByRole("button", { name: "Later columns" });
    if ((await later.count()) === 0 || !(await later.isVisible())) {
      throw new Error("missing later-columns control");
    }
    await later.click();
    await page.waitForTimeout(250);
    const scrolled = await scroller.evaluate((el) => el.scrollLeft);
    if (scrolled <= 0) {
      throw new Error("later-columns control did not scroll the tray grid");
    }
  }
  const last = wide.locator('.cell[data-col="11"]').first();
  await last.scrollIntoViewIfNeeded();
  await last.click();
  if (!(await last.evaluate((el) => el.classList.contains("selected")))) {
    throw new Error("could not select the last column of the 72-cell tray");
  }
}

async function resetSupply(title) {
  const list = await fetch(base + "/api/supplies").then((res) => res.json());
  const item = list.find((supply) => supply.title === title);
  if (!item) throw new Error(`missing supply ${title}`);
  const patched = await fetch(base + "/api/supplies/" + item.id, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "needed" }),
  });
  if (!patched.ok) throw new Error(`could not reset ${title}`);
}

async function exerciseSupplies(page) {
  await resetSupply("Shade cloth clips");
  await page.goto(base + "/supplies", { waitUntil: "networkidle" });
  const needed = page.locator("article.item").filter({ hasText: "Shade cloth clips" }).first();
  await needed.getByRole("button", { name: "Ordered" }).click();
  await page.waitForURL("**/supplies");
  const ordered = page.locator("article.item").filter({ hasText: "Shade cloth clips" }).first();
  await ordered.getByText("Ordered", { exact: true }).waitFor();
  await ordered.getByRole("button", { name: "Got it" }).click();
  await page.waitForURL("**/supplies");
  const have = page.locator("article.item").filter({ hasText: "Shade cloth clips" }).first();
  await have.getByText("Have", { exact: true }).waitFor();
}

const browser = await chromium.launch({
  executablePath: chromePath(),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  if (phase === "all" || phase === "shots") {
    for (const width of [1280, 390]) {
      const height = width === 390 ? 844 : 800;
      const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      for (const [name, route] of pages) {
        await assertPage(page, { name, path: route }, width);
        await shot(page, `garden_${name}_${width}.png`);
        await page.screenshot({
          path: path.join(outDir, `garden_${name}_${width}_full.png`),
          fullPage: true,
        });
      }
      await context.close();
    }
  }
  if (phase === "all" || phase === "exercise") {
    for (const width of [1280, 390]) {
      const height = width === 390 ? 844 : 800;
      const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      await exerciseTrays(page);
      await shot(page, `garden_trays_after_assign_${width}.png`);
      await exerciseWideTray(page, width);
      await shot(page, `garden_trays_72_${width}.png`);
      await exerciseSupplies(page);
      await shot(page, `garden_supplies_after_have_${width}.png`);
      await context.close();
    }
  }
  console.log("ok browser checks");
} finally {
  await browser.close();
}
