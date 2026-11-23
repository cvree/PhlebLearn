/* =========================================================================
   FLAIR — unit tests for stars, ranks, shift titles and the daily patient.
   ========================================================================= */
import test from "node:test";
import assert from "node:assert/strict";

import {
  patientStars, techniqueScore, starLine, RANKS, LEGEND_STEP, rankFor, rankedUp,
  shiftTitle, dateKey, prevDateKey, hashString, seededRandom, withSeed,
  normaliseDaily, dailyAvailable, liveStreak, startDaily, finishDaily,
} from "../src/game/flair.js";

test("no specimens means no stars; finishing at all is one", () => {
  assert.equal(patientStars({ total: 0 }), 0);
  assert.equal(patientStars({ total: 2, accepted: 0, technique: 95, oneStick: true }), 1);
});

test("two stars needs every tube accepted AND decent technique", () => {
  assert.equal(patientStars({ total: 2, accepted: 2, technique: 70 }), 2);
  assert.equal(patientStars({ total: 2, accepted: 2, technique: 69 }), 1);
  assert.equal(patientStars({ total: 3, accepted: 2, technique: 99, oneStick: true }), 1);
});

test("three stars needs one stick, 88+, and nothing missed", () => {
  const base = { total: 2, accepted: 2, technique: 90, oneStick: true, missedComplication: false };
  assert.equal(patientStars(base), 3);
  assert.equal(patientStars({ ...base, oneStick: false }), 2);
  assert.equal(patientStars({ ...base, missedComplication: true }), 2);
  assert.equal(patientStars({ ...base, technique: 87 }), 2);
});

test("technique is the mean of measured sections", () => {
  assert.equal(techniqueScore([{ score: 80 }, { score: 90 }, { score: null }]), 85);
  assert.equal(techniqueScore([]), null);
  assert.equal(typeof starLine(3), "string");
});

test("rank ladder starts at level 1 and climbs at each threshold", () => {
  assert.equal(rankFor(0).level, 1);
  assert.equal(rankFor(0).title, RANKS[0].title);
  assert.equal(rankFor(RANKS[1].at - 1).level, 1);
  assert.equal(rankFor(RANKS[1].at).level, 2);
  const r = rankFor((RANKS[1].at + RANKS[2].at)/2);
  assert.ok(r.progress > 0.49 && r.progress < 0.51);
});

test("past the top rank, Legend keeps counting", () => {
  const top = RANKS[RANKS.length - 1].at;
  assert.equal(rankFor(top).level, RANKS.length);
  assert.equal(rankFor(top + LEGEND_STEP).level, RANKS.length + 1);
  assert.match(rankFor(top + LEGEND_STEP).title, / II$/);
  assert.ok(rankFor(top + LEGEND_STEP*1.5).progress > 0.4);
});

test("rankedUp only fires on a real crossing", () => {
  assert.equal(rankedUp(100, 149), false);
  assert.equal(rankedUp(100, 150), true);
});

test("shift title tracks the share of possible stars", () => {
  assert.equal(shiftTitle(18, 6).title, "Flawless Shift");
  assert.equal(shiftTitle(15, 6).title, "Golden Gloves");
  assert.equal(shiftTitle(11, 6).title, "Solid Shift");
  assert.equal(shiftTitle(0, 6).tone, "warm");
});

test("dates and seeds are deterministic", () => {
  assert.equal(dateKey(new Date(2026, 0, 5)), "2026-01-05");
  assert.equal(prevDateKey("2026-03-01"), "2026-02-28");
  assert.equal(hashString("a"), hashString("a"));
  assert.notEqual(hashString("a"), hashString("b"));
  const a = seededRandom(7), b = seededRandom(7);
  for(let i = 0; i < 5; i++){ const v = a(); assert.equal(v, b()); assert.ok(v >= 0 && v < 1); }
});

test("withSeed reproduces the same draws and restores Math.random", () => {
  const real = Math.random;
  const one = withSeed("2026-11-23", () => [Math.random(), Math.random()]);
  const two = withSeed("2026-11-23", () => [Math.random(), Math.random()]);
  assert.deepEqual(one, two);
  assert.equal(Math.random, real);
  assert.throws(() => withSeed("x", () => { throw new Error("boom"); }));
  assert.equal(Math.random, real);
});

test("one daily attempt per day, and a streak that needs consecutive days", () => {
  let d = normaliseDaily(null);
  assert.equal(dailyAvailable(d, "2026-11-23"), true);
  d = startDaily(d, "2026-11-23");
  assert.equal(dailyAvailable(d, "2026-11-23"), false);
  d = finishDaily(d, "2026-11-23", 2);
  assert.equal(d.streak, 1);
  assert.equal(liveStreak(d, "2026-11-24"), 1);
  d = finishDaily(startDaily(d, "2026-11-24"), "2026-11-24", 3);
  assert.equal(d.streak, 2);
  assert.equal(d.bestStreak, 2);
  assert.equal(d.history["2026-11-24"], 3);
  // a missed day breaks it
  assert.equal(liveStreak(d, "2026-11-26"), 0);
  d = finishDaily(d, "2026-11-26", 1);
  assert.equal(d.streak, 1);
  assert.equal(d.bestStreak, 2);
});
