/* =========================================================================
   PROGRESS BACKUP and the problem report — unit tests.

   A backup is the only way a learner on a shared computer keeps their
   progress, so a file the game wrote must always read back, and a file it
   did not write must be refused with a sentence a learner can act on.
   ========================================================================= */
import test from "node:test";
import assert from "node:assert/strict";

import { makeBackup, readBackup, backupFileName, describeSave, BACKUP_FORMAT } from "../src/game/backup.js";
import { reportUrl, APP_VERSION, ISSUES_URL } from "../src/version.js";
import { isNoise } from "../src/ui/failSafe.js";

const defaults = () => ({ xp: 0, coins: 0, earned: 0, badges: [], seenHelp: false, modeProgress: {}, addedLater: "fresh" });

test("a backup the game wrote reads back to the same save", () => {
  const save = { xp: 420, coins: 37, earned: 310, badges: ["first"], seenHelp: true, modeProgress: { learn: { attempts: 3 } } };
  const back = readBackup(makeBackup(save, { version: "1.0.0", now: Date.UTC(2026, 10, 26) }), defaults);
  for(const k of Object.keys(save)) assert.deepEqual(back[k], save[k], k);
});

test("an older backup gains fields added since, instead of missing them", () => {
  const back = readBackup(makeBackup({ xp: 5, coins: 1 }), defaults);
  assert.equal(back.addedLater, "fresh");
  assert.deepEqual(back.badges, []);
});

test("the bare save object (copied out of storage by hand) is accepted too", () => {
  const back = readBackup(JSON.stringify({ xp: 9, coins: 2 }), defaults);
  assert.equal(back.xp, 9);
});

test("files that are not backups are refused, with a sentence a learner can read", () => {
  for(const bad of ["", "not json", "[]", "{}", JSON.stringify({ app: "tiny-vials", save: { xp: "lots" } }),
                    JSON.stringify({ app: "something-else", save: { xp: 1, coins: 1 } }), JSON.stringify({ xp: NaN, coins: 1 })]){
    assert.throws(() => readBackup(bad, defaults), (e) => /Tiny Vials backup/.test(e.message), bad);
  }
});

test("a backup from a newer format says to update, rather than half-loading", () => {
  const text = JSON.stringify({ app: "tiny-vials", format: BACKUP_FORMAT + 1, save: { xp: 1, coins: 1 } });
  assert.throws(() => readBackup(text, defaults), /newer version/);
});

test("a hand-edited file cannot put the economy somewhere the game cannot", () => {
  const back = readBackup(JSON.stringify({ xp: -50, coins: 12.7, earned: -1 }), defaults);
  assert.equal(back.xp, 0);
  assert.equal(back.coins, 12);
  assert.equal(back.earned, 0);
});

test("the file name carries the date, and the summary reads as English", () => {
  assert.equal(backupFileName(Date.UTC(2026, 10, 26, 12)), "tiny-vials-progress-2026-11-26.json");
  assert.equal(describeSave({ xp: 10, coins: 3, shifts: 1 }), "10 XP, 3 coins, 1 shift played");
  assert.equal(describeSave({ xp: 0, coins: 0 }), "0 XP, 0 coins, 0 shifts played");
});

test("outside a Vite build the version reads 'dev' rather than throwing", () => {
  assert.equal(APP_VERSION, "dev");
});

test("a problem report links to the issue form and carries the error, nothing personal", () => {
  const url = new URL(reportUrl({ title: "Bug: boom", error: "TypeError: x is undefined", where: "draw" }));
  assert.equal(url.origin + url.pathname, ISSUES_URL);
  assert.equal(url.searchParams.get("title"), "Bug: boom");
  const body = url.searchParams.get("body");
  assert.match(body, /Build: dev/);
  assert.match(body, /Screen: draw/);
  assert.match(body, /TypeError: x is undefined/);
});

test("cross-origin 'Script error.' and ResizeObserver warnings are not reported as bugs", () => {
  assert.ok(isNoise("Script error."));
  assert.ok(isNoise("ResizeObserver loop completed with undelivered notifications."));
  assert.ok(!isNoise("TypeError: Cannot read properties of undefined"));
});
