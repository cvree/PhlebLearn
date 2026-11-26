/* =========================================================================
   READY FOR A CLASSROOM — the failure modes no gameplay test reaches.

   Every other browser spec drives the draw. These drive the things that
   happen to a real learner before, around and instead of it: a school
   network that blocks a CDN, a laptop with no WebGL, a tab whose GPU is
   taken back, a bug, a shared computer that wipes its browser overnight, and
   no internet at all on the second visit.

   No ?e2e=1 seam anywhere in this file, on purpose: the seam suppresses the
   problem card and the service worker, which are two of the things under
   test. See src/ui/failSafe.js and src/ui/offline.js.
   ========================================================================= */
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { dismissHelp } from "./benchHelpers.js";

const clockIn = (page) => page.getByRole("heading", { name: /Clock in/i });

test("the game boots even when every third-party CDN hangs forever", async ({ page }) => {
  // A request that is never answered is worse than one that fails: it is
  // what a filtering proxy does. Nothing the game needs may wait on one.
  await page.route(/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net/, () => {});
  const t0 = Date.now();
  await page.goto("/");
  await expect(clockIn(page)).toBeAttached({ timeout: 20000 });
  await expect(page.locator("canvas")).toBeVisible();
  expect(Date.now() - t0).toBeLessThan(20000);
});

test("the manifest and its icons resolve under the Pages base path", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toBe("/PhlebLearn/manifest.webmanifest");
  const res = await request.get(href);
  expect(res.status()).toBe(200);
  const manifest = await res.json();
  expect(manifest.start_url).toBe("./");
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
  for(const icon of manifest.icons){
    const r = await request.get("/PhlebLearn/" + icon.src);
    expect(r.status(), icon.src).toBe(200);
    expect(r.headers()["content-type"]).toContain("image/png");
  }
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  expect((await request.get(apple)).status()).toBe(200);
});

test("after one visit, the game opens with no network at all", async ({ page, context }) => {
  await page.goto("/");
  await dismissHelp(page);
  await expect(clockIn(page)).toBeVisible({ timeout: 20000 });
  // The worker registers a moment after load, precaches, and claims the page.
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return !!(reg && reg.active && navigator.serviceWorker.controller);
  }, null, { timeout: 30000, polling: 500 });
  await page.waitForFunction(async () => {
    const c = await caches.open("tiny-vials-v1");
    const keys = await c.keys();
    return keys.some(k => /assets\/build\/index-.*\.js$/.test(k.url)) && keys.some(k => /assets\/build\/three-.*\.js$/.test(k.url));
  }, null, { timeout: 30000, polling: 500 });

  await context.setOffline(true);
  await page.reload();
  await expect(clockIn(page)).toBeVisible({ timeout: 30000 });
  await expect(page.locator("canvas")).toBeVisible();
  await context.setOffline(false);
});

test("a browser with no WebGL is told what to do, not shown a stack trace", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...rest){
      if(/webgl/i.test(String(type))) return null;
      return real.call(this, type, ...rest);
    };
  });
  await page.goto("/");
  const msg = page.locator("#loadingMsg");
  await expect(msg).toContainText("can't draw the 3D room", { timeout: 20000 });
  await expect(msg).toContainText("hardware acceleration");
  await expect(page.locator(".loading .problem-actions button")).toHaveText("Reload");
  await expect(page.locator(".loading .problem-actions a")).toHaveAttribute("href", /github\.com\/cvree\/PhlebLearn\/issues\/new/);
});

test("an uncaught bug puts up one card that owns up to it, and Keep going really keeps going", async ({ page }) => {
  await page.goto("/");
  await dismissHelp(page);
  await expect(clockIn(page)).toBeVisible({ timeout: 20000 });

  // Thrown from a timer, so it is genuinely uncaught — not a rejected
  // evaluate() promise that Playwright would swallow.
  await page.evaluate(() => { setTimeout(() => { throw new Error("readiness probe"); }, 0); });
  const card = page.locator("#problemCard");
  await expect(card).toBeVisible();
  await expect(card).toContainText("Something went wrong");
  await expect(card).toContainText("not something you did");
  const report = card.getByRole("link", { name: "Report it" });
  const href = await report.getAttribute("href");
  expect(href).toContain("github.com/cvree/PhlebLearn/issues/new");
  expect(new URL(href).searchParams.get("body")).toContain("readiness probe");

  // The same error again does not stack a second card.
  await card.getByRole("button", { name: "Keep going" }).click();
  await expect(card).toBeHidden();
  await page.evaluate(() => { setTimeout(() => { throw new Error("readiness probe"); }, 0); });
  await page.waitForTimeout(300);
  await expect(card).toBeHidden();

  // …and the game behind it still works.
  await page.locator("#modeLearn").click();
  await expect(page.getByRole("heading", { name: /Patient 1 of/i })).toBeVisible({ timeout: 8000 });
});

test("losing the GPU says so, and the card goes when the GPU comes back", async ({ page }) => {
  await page.goto("/");
  await dismissHelp(page);
  await expect(clockIn(page)).toBeVisible({ timeout: 20000 });
  const lost = await page.evaluate(() => {
    const c = document.querySelector("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    const ext = gl && gl.getExtension("WEBGL_lose_context");
    if(!ext) return false;
    window.__loseCtx = ext;
    ext.loseContext();
    return true;
  });
  test.skip(!lost, "this renderer has no WEBGL_lose_context");
  const card = page.locator("#problemCard");
  await expect(card).toContainText("The 3D view paused");
  await page.evaluate(() => window.__loseCtx.restoreContext());
  await expect(card).toBeHidden({ timeout: 5000 });
});

test("progress survives a wiped browser: save a backup, start over, load it back", async ({ page }, testInfo) => {
  await page.goto("/");
  await dismissHelp(page);
  await expect(clockIn(page)).toBeVisible({ timeout: 20000 });

  // A learner with some history, written the way the game writes it.
  await page.evaluate(() => {
    const k = "phleb_shift_3d_v1";
    const s = JSON.parse(localStorage.getItem(k) || "{}");
    Object.assign(s, { xp: 321, coins: 45, earned: 120, seenHelp: true });
    localStorage.setItem(k, JSON.stringify(s));
  });
  await page.reload();
  await expect(page.locator("#tXp")).toHaveText("321", { timeout: 20000 });

  // Save a backup.
  await page.keyboard.press("Escape");
  await expect(page.locator("#settings.show")).toBeVisible();
  await expect(page.locator("#buildTag")).toHaveText(/^v\d+\.\d+\.\d+/);
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#exportSave").click()]);
  expect(download.suggestedFilename()).toMatch(/^tiny-vials-progress-\d{4}-\d\d-\d\d\.json$/);
  const file = testInfo.outputPath("backup.json");
  await download.saveAs(file);
  const backup = JSON.parse(readFileSync(file, "utf8"));
  expect(backup.app).toBe("tiny-vials");
  expect(backup.save.xp).toBe(321);

  // Start over — confirmed.
  page.once("dialog", d => d.accept());
  await page.locator("#resetSave").click();
  await page.waitForLoadState("load");
  await dismissHelp(page);
  await expect(page.locator("#tXp")).toHaveText("0", { timeout: 20000 });

  // Load the backup back.
  await page.keyboard.press("Escape");
  await expect(page.locator("#settings.show")).toBeVisible();
  page.once("dialog", d => { expect(d.message()).toContain("321 XP"); d.accept(); });
  await page.locator("#importFile").setInputFiles(file);
  await page.waitForLoadState("load");
  await expect(page.locator("#tXp")).toHaveText("321", { timeout: 20000 });
  await expect(page.locator("#tCoins")).toHaveText("45");
});

test("a file that is not a backup is refused and changes nothing", async ({ page }) => {
  await page.goto("/");
  await dismissHelp(page);
  await expect(clockIn(page)).toBeVisible({ timeout: 20000 });
  await page.keyboard.press("Escape");
  await page.locator("#importFile").setInputFiles({ name: "junk.json", mimeType: "application/json", buffer: Buffer.from('{"hello":1}') });
  await expect(page.locator("body")).toContainText("isn't a Tiny Vials backup", { timeout: 5000 });
  await expect(page.locator("#tXp")).toHaveText("0");
});
