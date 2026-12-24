/* The Study area in a real browser: the written half of the job.
   What the schedule does with an answer is tested in study.spec.js; this is
   whether a person can get in, answer, be told why, and get out again. */
import { test, expect } from "@playwright/test";
import { dismissHelp, chooseRoute } from "./benchHelpers.js";
import { CARDS } from "../src/study/cards.js";

const rightAnswer = q => CARDS.find(c => c.q === q).options[0];

async function open(page){
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("/");
  await dismissHelp(page);
  await page.locator("#openStudy").click();
  await expect(page.locator("#studyOverlay")).toBeVisible();
  return errors;
}

async function answer(page, correctly){
  const q = await page.locator(".st-q").textContent();
  const right = rightAnswer(q);
  const options = page.locator(".st-opt");
  for(let i = 0; i < 4; i++){
    const isRight = (await options.nth(i).textContent()).includes(right);
    if(isRight === correctly){ await options.nth(i).click(); return right; }
  }
}

test("a set of ten questions explains every answer and ends with a score", async ({ page }) => {
  const errors = await open(page);
  await page.locator('[data-act="session"]').click();
  await expect(page.locator(".st-meta")).toContainText("1 of 10");
  const right = await answer(page, false);
  await expect(page.locator(".st-why.no")).toContainText(right);
  await page.locator('[data-act="next"]').click();
  for(let i = 1; i < 10; i++){
    await answer(page, true);
    await expect(page.locator(".st-why.ok")).toBeVisible();
    await page.locator('[data-act="next"]').click();
  }
  await expect(page.locator(".st-score")).toContainText("9 of 10 right");
  await expect(page.locator(".st-missed li")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("answers survive closing the page", async ({ page }) => {
  await open(page);
  await page.locator('[data-act="session"]').click();
  await answer(page, true);
  await page.reload();
  const met = await page.evaluate(() => Object.values(localStorage).some(v => /"cards":\{"[^}]+"box"/.test(v)));
  expect(met).toBe(true);
});

test("number keys answer and Escape closes", async ({ page }) => {
  await open(page);
  await page.locator('[data-act="session"]').click();
  await page.keyboard.press("2");
  await expect(page.locator(".st-why")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#studyOverlay")).toBeHidden();
});

test("the order of draw drill turns away a wrong tube and says why", async ({ page }) => {
  await open(page);
  await page.locator('[data-act="drill"]').click();
  await page.locator('[data-act="level"][data-id="all"]').click();
  await page.locator('[data-act="tube"][data-id="lavender"]').click();
  await expect(page.locator(".st-why.no")).toBeVisible();
  for(const t of ["bloodculture", "lightblue"]) await page.locator(`[data-act="tube"][data-id="${t}"]`).click();
  await expect(page.locator(".st-slot.full")).toHaveCount(2);
});

test("the practice exam asks before it lets you leave", async ({ page }) => {
  await open(page);
  await page.locator('[data-act="exam"]').click();
  await expect(page.locator("#stTimer")).toBeVisible();
  await page.keyboard.press("1");
  // an exam says nothing about an answer until it is over
  await expect(page.locator(".st-why")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.locator('[data-act="stay"]').click();
  await expect(page.locator("#stTimer")).toBeVisible();
});

test("Study fits a phone without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await open(page);
  for(const act of ["session", "home", "drill", "home", "tubes"]){
    await page.locator(`[data-act="${act}"]`).first().click();
    const over = await page.locator("#studyCard").evaluate(el => el.scrollWidth - el.clientWidth);
    expect(over, act).toBeLessThanOrEqual(1);
  }
});

test("a draw that went badly reaches its debrief and sets what Study asks first", async ({ page }) => {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("/?e2e=1");
  await page.waitForFunction(() => !!window.__phlebTest);
  await page.evaluate(() => window.__phlebTest.gotoProcedureStep("insert", ["lightblue"], "final", "straight-antecubital"));
  await page.evaluate(() => window.__phlebTest.finishDraw());
  await page.locator("#lblMatch").click();
  await chooseRoute(page);
  await page.locator("#print").click();
  // this patient may have something to ask first
  const reply = page.locator("#opts .opt").first();
  await expect(page.locator(".debrief").or(reply).first()).toBeVisible();
  if(await reply.isVisible()){ await reply.click(); await page.locator("#exDone").click(); }
  await expect(page.locator(".debrief")).toBeVisible();
  const focus = await page.evaluate(() => JSON.parse(localStorage.getItem("phleb_shift_3d_v1")).study.focus);
  expect(focus.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
