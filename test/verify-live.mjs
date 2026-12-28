import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("/node_modules/playwright-core");

const LIVE_URL = "https://spacecoconutz.github.io/yeargrid-2027/";
const dlDir = "/tmp/yg-live-downloads";
fs.mkdirSync(dlDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  // ---- 1. DESKTOP 1440x900 ----
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const failedReqs = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().includes("favicon")) {
      failedReqs.push(`${res.status()} ${res.url()}`);
    }
  });

  await page.goto(LIVE_URL, { waitUntil: "networkidle" });
  await page.waitForSelector("#poster-frame svg");

  // Check all 4 layouts & 5 palettes
  for (const layout of ["editorial", "linear", "quarterly", "weeks52"]) {
    await page.click(`[data-layout="${layout}"]`);
    const box = await page.locator("#poster-frame svg").boundingBox();
    assert.ok(box && box.width > 300 && box.height > 200, `Desktop layout ${layout} rendered`);
  }
  for (const pal of ["cream", "mono", "forest", "midnight", "blueprint"]) {
    await page.click(`[data-palette="${pal}"]`);
    const fill = await page.locator("#poster-frame svg rect").first().getAttribute("fill");
    assert.ok(fill && fill.startsWith("#"), `Palette ${pal} applied`);
  }

  // Test click-to-pin milestone & persistence
  await page.click('[data-layout="editorial"]');
  await page.click('[data-palette="cream"]');
  await page.click('rect.yg-hit[data-date="2027-03-20"]');
  await page.fill("#ms-label-input", "Product Launch");
  await page.click("#ms-save");
  const msText = await page.locator("#ms-list").textContent();
  assert.ok(msText.includes("Product Launch"), "Milestone saved and listed");

  // Load sample milestones for crisp preview screenshot
  await page.click("#btn-sample-ms");
  await page.waitForTimeout(250);
  await page.screenshot({ path: "/workspace/yeargrid-2027-preview.png", fullPage: false });

  // Also test desktop horizontal overflow
  const deskOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(deskOverflow, false, "No horizontal overflow on desktop");

  // ---- 2. PRO UNLOCK & REAL DOWNLOADS ----
  await page.goto(LIVE_URL + "?unlocked=yg2027pro", { waitUntil: "networkidle" });
  await page.waitForSelector("#pro-unlocked-box:not([hidden])");

  // Verify URL query param was cleaned
  const currentSearch = await page.evaluate(() => window.location.search);
  assert.equal(currentSearch, "", "Unlock query param cleaned cleanly");

  // Verify previously pinned milestone persisted across Stripe redirect
  const persistedMs = await page.locator("#ms-list").textContent();
  assert.ok(persistedMs.includes("Product Launch"), "Milestone persisted after unlock redirect");

  async function testDownload(selector, label, validate) {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.click(selector),
    ]);
    const outPath = path.join(dlDir, download.suggestedFilename());
    await download.saveAs(outPath);
    const buf = fs.readFileSync(outPath);
    assert.ok(buf.length > 1000, `${label} non-empty (${buf.length} bytes)`);
    validate(buf, download.suggestedFilename());
    return { file: download.suggestedFilename(), bytes: buf.length };
  }

  const dlFreeSvg = await testDownload("#btn-free-svg", "Free Letter B&W SVG", (buf) => {
    const s = buf.toString("utf8");
    assert.ok(s.startsWith("<svg ") && s.endsWith("</svg>"));
  });
  const dlProPdf = await testDownload("#btn-pro-pdf", "Pro Vector PDF", (buf) => {
    assert.equal(buf.slice(0, 8).toString("ascii"), "%PDF-1.4");
  });
  const dlProSvg = await testDownload("#btn-pro-svg", "Pro Vector SVG", (buf) => {
    const s = buf.toString("utf8");
    assert.ok(s.startsWith("<svg ") && s.endsWith("</svg>"));
  });
  const dlProPng = await testDownload("#btn-pro-png", "Pro high-res PNG", (buf) => {
    assert.equal(buf[0], 0x89);
    assert.equal(buf[1], 0x50);
    assert.equal(buf[2], 0x4e);
    assert.equal(buf[3], 0x47);
  });
  const dlProDesk = await testDownload("#btn-pro-desk", "Pro 12-Month Desk Planner PDF", (buf) => {
    assert.equal(buf.slice(0, 8).toString("ascii"), "%PDF-1.4");
  });

  assert.equal(consoleErrors.length, 0, "Zero desktop console errors: " + consoleErrors.join("; "));
  assert.equal(failedReqs.length, 0, "Zero failed desktop requests: " + failedReqs.join("; "));

  // ---- 3. MOBILE 390x844 ----
  const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobPage = await mobCtx.newPage();
  const mobErrors = [];
  mobPage.on("console", (m) => { if (m.type() === "error") mobErrors.push(m.text()); });
  mobPage.on("pageerror", (e) => mobErrors.push(String(e)));

  await mobPage.goto(LIVE_URL, { waitUntil: "networkidle" });
  await mobPage.waitForSelector("#poster-frame svg");
  for (const layout of ["editorial", "linear", "quarterly", "weeks52"]) {
    await mobPage.click(`[data-layout="${layout}"]`);
    const box = await mobPage.locator("#poster-frame svg").boundingBox();
    assert.ok(box && box.width > 180 && box.height > 120, `Mobile layout ${layout} rendered`);
  }
  const mobOverflow = await mobPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(mobOverflow, false, "No horizontal overflow on mobile 390x844");
  assert.equal(mobErrors.length, 0, "Zero mobile console errors: " + mobErrors.join("; "));

  console.log("PASS LIVE PLAYWRIGHT:", JSON.stringify({
    desktop: "1440x900 OK (4 layouts, 5 palettes, 0 errors, 0 overflow)",
    mobile: "390x844 OK (4 layouts, 0 errors, 0 overflow)",
    proUnlock: "OK (?unlocked=yg2027pro persisted + URL cleaned)",
    downloads: { dlFreeSvg, dlProPdf, dlProSvg, dlProPng, dlProDesk },
  }, null, 2));
} finally {
  await browser.close();
}
