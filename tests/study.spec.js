/* The written half: the bank is well formed, and the schedule does what it
   tells the learner it does. */
import test from "node:test";
import assert from "node:assert/strict";
import { CARDS, TOPICS, TUBE_GUIDE, GROUP_WHY, cardById } from "../src/study/cards.js";
import {
  normaliseStudy, answer, buildSession, dueCards, topicProgress, liveStreak, focusOn, settleFocus,
  buildExam, gradeExam, INTERVALS, TOP_BOX, DAY, EXAM_SIZE, SESSION_SIZE, CATEGORY_TOPICS,
} from "../src/study/schedule.js";
import { makeRound, checkPick, DRILL_LEVELS } from "../src/study/orderDrill.js";
import { TUBES } from "../src/config.js";
import { FEEDBACK } from "../src/game/scoring.js";
import { INVERSIONS } from "../src/venipuncture/inversion/inversionRules.js";

const NOON = new Date(2026, 5, 10, 12).getTime();

test("every card has four different answers, a reason, and its own id", () => {
  assert.equal(new Set(CARDS.map(c => c.id)).size, CARDS.length);
  for(const c of CARDS){
    assert.equal(new Set(c.options).size, 4, c.id);
    assert.ok(c.why.length > 25, c.id);
  }
  for(const t of TOPICS) assert.ok(CARDS.filter(c => c.topic === t.id).length >= 8, t.id);
});

test("the right answer cannot be found by picking the longest one", () => {
  const longest = CARDS.filter(c => c.options.slice(1).every(o => o.length < c.options[0].length)).length;
  assert.ok(longest/CARDS.length < 0.5, `${longest} of ${CARDS.length}`);
});

test("a right answer moves a card further away, a wrong one brings it back now", () => {
  const s = normaliseStudy(null), id = CARDS[0].id;
  let now = NOON;
  for(let box = 1; box <= TOP_BOX; box++){
    answer(s, id, true, now);
    assert.equal(s.cards[id].box, box);
    assert.equal(dueCards(s, now).length, 0);
    now += INTERVALS[box]*DAY;
    assert.equal(dueCards(s, now).length, 1, `due again after ${INTERVALS[box]} days`);
  }
  answer(s, id, false, now);
  assert.equal(s.cards[id].box, 0);
  assert.equal(dueCards(s, now).length, 1);
});

test("answering the same card over and over in one evening does not make it known", () => {
  const s = normaliseStudy(null), id = CARDS[0].id;
  for(let i = 0; i < 6; i++) answer(s, id, true, NOON + i*60000);
  assert.equal(s.cards[id].box, 1);
  assert.equal(topicProgress(s).reduce((n, t) => n + t.known, 0), 0);
});

test("tomorrow means tomorrow, not twenty-four hours later", () => {
  const s = normaliseStudy(null), id = CARDS[0].id;
  answer(s, id, true, new Date(2026, 5, 10, 21).getTime());
  assert.equal(dueCards(s, new Date(2026, 5, 11, 7).getTime()).length, 1);
});

test("a set is full, has no repeats, and puts the draw's mistakes in it", () => {
  const s = normaliseStudy(null);
  focusOn(s, ["orderOfDraw"]);
  const set = buildSession(s, { now: NOON });
  assert.equal(set.length, SESSION_SIZE);
  assert.equal(new Set(set.map(c => c.id)).size, SESSION_SIZE);
  assert.ok(set.filter(c => c.topic === "order").length >= 6);
  assert.ok(buildSession(s, { topic:"safety", now: NOON }).every(c => c.topic === "safety"));
});

test("a set is still full for someone who has finished the whole bank", () => {
  const s = normaliseStudy(null);
  CARDS.forEach(c => answer(s, c.id, true, NOON));
  assert.equal(buildSession(s, { now: NOON }).length, SESSION_SIZE);
});

test("every scoring category leads to a topic with questions, and clears once answered", () => {
  for(const c of Object.keys(FEEDBACK)){
    assert.ok(CATEGORY_TOPICS[c], c);
    CATEGORY_TOPICS[c].forEach(t => assert.ok(TOPICS.some(x => x.id === t), t));
  }
  const s = normaliseStudy(null);
  focusOn(s, ["labeling", "safety"]);
  settleFocus(s, [1,1,1,0].map(ok => ({ topic:"identity", ok:!!ok })));
  assert.deepEqual(s.focus, ["safety"]);
});

test("a study streak counts days and breaks on a missed one", () => {
  const s = normaliseStudy(null);
  answer(s, CARDS[0].id, true, NOON); answer(s, CARDS[1].id, true, NOON + 1000);
  assert.equal(liveStreak(s, NOON), 1);
  answer(s, CARDS[2].id, true, NOON + DAY);
  assert.equal(liveStreak(s, NOON + DAY), 2);
  assert.equal(liveStreak(s, NOON + 3*DAY), 0);
});

test("an exam covers every topic and grades itself", () => {
  const e = buildExam();
  assert.equal(e.length, EXAM_SIZE);
  assert.equal(new Set(e.map(c => c.id)).size, EXAM_SIZE);
  assert.equal(new Set(e.map(c => c.topic)).size, TOPICS.length);
  const g = gradeExam(e.map((c, i) => ({ topic:c.topic, ok:i < 24 })));
  assert.equal(g.pct, 80);
  assert.equal(g.topics.reduce((n, t) => n + t.total, 0), EXAM_SIZE);
});

test("damaged saves become an empty record rather than a crash", () => {
  for(const bad of [undefined, null, 3, "x", [], { cards:[], focus:"id", exams:{} }, { cards:{ nope:{ box:3 }, "tu-01":null } }]){
    const s = normaliseStudy(bad);
    assert.deepEqual(s.cards, {}); assert.deepEqual(s.focus, []); assert.deepEqual(s.exams, []);
  }
  const kept = normaliseStudy({ cards:{ "tu-01":{ box:99, due:5, seen:2, right:1 } } });
  assert.equal(kept.cards["tu-01"].box, TOP_BOX);
});

test("the drill accepts the order of draw, and either order within a pair", () => {
  assert.deepEqual(Object.keys(TUBE_GUIDE).sort(), Object.keys(TUBES).sort());
  const all = Object.keys(TUBES).sort((a, b) => TUBES[a].order - TUBES[b].order);
  let left = all.slice();
  for(const k of all){ assert.ok(checkPick(k, left).ok, k); left = left.filter(x => x !== k); }
  assert.ok(checkPick("sst", ["red", "sst", "lavender"]).ok);
  assert.equal(checkPick("lavender", ["lightblue", "lavender"]).ok, false);
  assert.equal(checkPick("lavender", ["lightblue", "lavender"]).why, GROUP_WHY[2]);
});

test("a short round never holds two tubes that could swap", () => {
  for(const l of DRILL_LEVELS) for(let i = 0; i < 40; i++){
    const r = makeRound(l);
    assert.equal(r.keys.length, l.count);
    if(l.count < 8) assert.equal(new Set(r.keys.map(k => TUBE_GUIDE[k].group)).size, l.count);
    r.keys.forEach(k => assert.ok(TUBE_GUIDE[k].tests.includes(r.tests[k])));
  }
});

test("the guide's mixing counts agree with what the draw grades", () => {
  for(const [k, inv] of Object.entries(INVERSIONS)) assert.ok(parseInt(TUBE_GUIDE[k].mix, 10) <= Math.max(inv.min, inv.ideal) , k);
  assert.ok(cardById("tu-07").options[0].includes("3"));
});
