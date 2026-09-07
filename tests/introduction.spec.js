/* =========================================================================
   INTRODUCTION AND IDENTIFICATION — unit tests for the pure layers.

   The row the rubric had nothing to feed it. What matters here is not that
   the questions were asked but HOW and IN WHAT ORDER, so most of these are
   about the difference between asking and confirming, and about what was
   already touched by the time the identity was settled.

   No DOM, no THREE.
   ========================================================================= */
import test from "node:test";
import assert from "node:assert/strict";

import {
  ACT, ACT_DEFS, actDef, IDENTIFIER, evaluateIntroduction, nextAction, nextIssue,
  identifiersObtained, identified, historyOf, missedQuestions,
  HYGIENE_GOOD_S, HYGIENE_MIN_S, DRY_MIN_S, REQUIRED_IDENTIFIERS,
} from "../src/venipuncture/introduction/introductionRules.js";
import {
  createIntroductionState, say, beginScrub, scrubFor, endScrub, scrubBout,
  dryFor, chooseGloves, reglove, finish,
} from "../src/venipuncture/introduction/introductionState.js";
import {
  measureIntroduction, applyIntroductionOutcome,
} from "../src/venipuncture/introduction/introductionScoring.js";

const PATIENT = {
  name: "Jane Cooper", first: "Jane", dob: "04/11/1968", id: "CJ12345",
  orders: ["CBC"], history: {},
};
const LATEX = Object.assign({}, PATIENT, { history: { latexAllergy: true } });
const FAINTER = Object.assign({}, PATIENT, { history: { faintHistory: true } });

function fresh(patient, o){
  return createIntroductionState(Object.assign({ patient: patient || PATIENT, tests: ["CBC"], tubeCount: 1, now: 1000 }, o || {}));
}

/** Everything done properly, in the right order. */
function textbook(patient){
  const s = fresh(patient);
  say(s, ACT.GREET, { now: 1000 });
  say(s, ACT.ASK_NAME_OPEN, { now: 2000 });
  say(s, ACT.ASK_DOB_OPEN, { now: 3000 });
  say(s, ACT.CONFIRM_ORDER, { now: 4000 });
  say(s, ACT.EXPLAIN, { now: 5000 });
  say(s, ACT.ASK_ALLERGIES, { now: 6000 });
  say(s, ACT.ASK_FAINTING, { now: 7000 });
  say(s, ACT.POSITION, { now: 8000 });
  scrubBout(s, 24, { now: 9000 });
  dryFor(s, 8);
  say(s, ACT.GLOVE, { now: 20000 });
  return s;
}

/* -------------------------------------------------------------------------
   ASKING IS NOT CONFIRMING
   ------------------------------------------------------------------------- */


/* =========================================================================
   THE NICKNAME PATIENT

   This used to be a separate multiple-choice screen before the draw ("the
   patient gives only a nickname — what do you do?"), asked in addition to
   this step doing identification properly. It lives here now, where the
   learner has to notice that what they were told is not a legal name.
   ========================================================================= */

test("a nickname patient's first open ask confirms nothing, and says so out loud", () => {
  const s = createIntroductionState({
    patient: { name: "Alice Nguyen", first: "Alice", dob: "01/02/1990", id: "AN1",
      history: {}, event: { type: "verify", nickname: true } },
    now: 1000,
  });
  say(s, ACT.ASK_NAME_OPEN, { now: 1000 });
  assert.equal(s.identifiers.name, false, "a nickname is not an identifier");
  assert.match(s.transcript[0].reply, /calls me/i);
  assert.equal(s.leadingAsks, 0);

  // asking again gets the legal name
  say(s, ACT.ASK_NAME_OPEN, { now: 2000 });
  assert.equal(s.identifiers.name, true);
  assert.match(s.transcript[1].reply, /Alice Nguyen/);
});

test("an ordinary patient states their name the first time, as before", () => {
  const s = createIntroductionState({
    patient: { name: "Omar Haddad", first: "Omar", dob: "03/04/1970", id: "OH1", history: {} },
    now: 1000,
  });
  say(s, ACT.ASK_NAME_OPEN, { now: 1000 });
  assert.equal(s.identifiers.name, true);
  assert.match(s.transcript[0].reply, /Omar Haddad/);
});

test("an open question obtains an identifier", () => {
  const s = fresh();
  say(s, ACT.ASK_NAME_OPEN);
  assert.deepEqual(identifiersObtained(s), [IDENTIFIER.NAME]);
  assert.equal(s.leadingAsks, 0);
});

test("a leading question also obtains it — the patient agrees, which is the hazard", () => {
  const s = fresh();
  say(s, ACT.ASK_NAME_LEADING);
  assert.deepEqual(identifiersObtained(s), [IDENTIFIER.NAME]);
  assert.equal(s.leadingAsks, 1);
  assert.equal(s.transcript[0].reply, "…yes, that's right.");
});

test("a leading question is recorded as a mistake, not refused", () => {
  const s = fresh();
  say(s, ACT.ASK_NAME_LEADING);
  say(s, ACT.ASK_DOB_LEADING);
  const m = measureIntroduction(s);
  assert.equal(m.identifiersUsed, 2);
  assert.equal(m.leadingQuestions, 2);
  assert.ok(m.mistakes.some(x => x.code === "leadingQuestion"));
});

test("one identifier is a critical event; two is the requirement", () => {
  const one = fresh();
  say(one, ACT.ASK_NAME_OPEN);
  assert.equal(identified(one), false);
  assert.ok(measureIntroduction(one).criticalEvents.includes("oneIdentifier"));

  const two = fresh();
  say(two, ACT.ASK_NAME_OPEN);
  say(two, ACT.ASK_DOB_OPEN);
  assert.equal(identified(two), true);
  assert.ok(!measureIntroduction(two).criticalEvents.includes("oneIdentifier"));
  assert.equal(REQUIRED_IDENTIFIERS, 2);
});

test("the wristband is a third identifier source, and reads back real data", () => {
  const s = fresh();
  say(s, ACT.ASK_NAME_OPEN);
  say(s, ACT.CHECK_WRISTBAND);
  assert.equal(identified(s), true);
  assert.match(s.transcript[1].reply, /CJ12345/);
});

test("asking the same thing twice does not manufacture a second identifier", () => {
  const s = fresh();
  say(s, ACT.ASK_NAME_OPEN);
  say(s, ACT.ASK_NAME_OPEN);
  assert.equal(identifiersObtained(s).length, 1);
  assert.equal(identified(s), false);
});

/* -------------------------------------------------------------------------
   ORDER: WHAT WAS TOUCHED BEFORE THE IDENTITY WAS SETTLED
   ------------------------------------------------------------------------- */

test("positioning the patient before identifying them is recorded", () => {
  const s = fresh();
  say(s, ACT.POSITION, { now: 1000 });
  say(s, ACT.ASK_NAME_OPEN, { now: 2000 });
  say(s, ACT.ASK_DOB_OPEN, { now: 3000 });
  const m = measureIntroduction(s);
  assert.equal(m.identifiedBeforeTouching, false);
  assert.ok(m.mistakes.some(x => x.code === "touchedBeforeId"));
});

test("identifying first clears that gate", () => {
  const m = measureIntroduction(textbook());
  assert.equal(m.identifiedBeforeTouching, true);
  assert.ok(!m.mistakes.some(x => x.code === "touchedBeforeId"));
});

/* -------------------------------------------------------------------------
   HAND HYGIENE IS A DURATION
   ------------------------------------------------------------------------- */

test("the held rub and the accessible control land in the same state", () => {
  const held = fresh();
  beginScrub(held, { now: 1000 });
  for(let i = 0; i < 40; i++) scrubFor(held, 0.5);
  endScrub(held, { now: 21000 });

  const clicked = fresh();
  scrubBout(clicked, 20, { now: 1000 });

  assert.equal(held.hygieneSeconds, clicked.hygieneSeconds);
  assert.equal(held.hygieneEndedAt != null, clicked.hygieneEndedAt != null);
});

test("a bout of rubbing logs one event, not one per frame", () => {
  const s = fresh();
  beginScrub(s, { now: 1000 });
  for(let i = 0; i < 60; i++) scrubFor(s, 1/60);
  endScrub(s, { now: 2000 });
  assert.equal(s.events.filter(e => e.type === "scrub").length, 1);
});

test("a short rub is a mistake with the real number in it", () => {
  const s = textbook();
  s.hygieneSeconds = 8;
  const m = measureIntroduction(s);
  const short = m.mistakes.find(x => x.code === "shortHandHygiene");
  assert.ok(short);
  assert.match(short.message, /8s/);
  assert.match(short.message, new RegExp(`${HYGIENE_GOOD_S}s`));
});

test("no hand hygiene at all is critical, and blocks", () => {
  const s = fresh();
  say(s, ACT.ASK_NAME_OPEN);
  say(s, ACT.ASK_DOB_OPEN);
  say(s, ACT.GLOVE);
  const r = evaluateIntroduction(s);
  assert.equal(r.ready, false);
  assert.ok(r.blocking.some(i => i.code === "handsNotWashed"));
  assert.ok(measureIntroduction(s, r).criticalEvents.includes("noHandHygiene"));
});

test("rubbing again restarts the drying clock", () => {
  const s = fresh();
  scrubBout(s, 20, { now: 1000 });
  dryFor(s, 6);
  assert.equal(s.dryingSeconds, 6);
  scrubBout(s, 5, { now: 2000 });
  assert.equal(s.dryingSeconds, 0);
});

test("gloves over wet hands is measured, not assumed", () => {
  const s = fresh();
  scrubBout(s, 22, { now: 1000 });
  dryFor(s, 1);
  say(s, ACT.GLOVE, { now: 2000 });
  const m = measureIntroduction(s);
  assert.equal(m.dryingSeconds, 1);
  assert.ok(m.mistakes.some(x => x.code === "glovedWet"));
  assert.ok(DRY_MIN_S > 1);
});

test("gloving before washing at all is its own critical event", () => {
  const s = fresh();
  say(s, ACT.GLOVE, { now: 1000 });
  scrubBout(s, 25, { now: 2000 });
  const m = measureIntroduction(s);
  assert.equal(m.gloveAfterHygiene, false);
  assert.ok(m.criticalEvents.includes("glovedBeforeHygiene"));
});

/* -------------------------------------------------------------------------
   GLOVES AFTER GLOVING
   ------------------------------------------------------------------------- */

test("touching something after gloving contaminates the gloves", () => {
  const s = textbook();
  say(s, ACT.TOUCH_PHONE, { now: 21000 });
  const m = measureIntroduction(s);
  assert.equal(m.gloveContaminated, true);
  assert.ok(m.criticalEvents.includes("gloveContaminated"));
});

test("touching something BEFORE gloving does not", () => {
  const s = fresh();
  say(s, ACT.TOUCH_PHONE, { now: 1000 });
  say(s, ACT.GLOVE, { now: 2000 });
  assert.equal(s.gloveContaminated, false);
});

test("changing gloves is a real recovery from a recoverable error", () => {
  const s = textbook();
  say(s, ACT.TOUCH_PHONE, { now: 21000 });
  reglove(s, { now: 22000 });
  const m = measureIntroduction(s);
  assert.equal(m.gloveContaminated, false);
  assert.equal(m.regloves, 1);
  assert.ok(!m.criticalEvents.includes("gloveContaminated"));
});

/* -------------------------------------------------------------------------
   CLINICAL FACTS ARE TRIGGER DATA
   ------------------------------------------------------------------------- */

test("what the patient discloses comes from data on the patient, not from text", () => {
  assert.deepEqual(historyOf(LATEX), { latexAllergy: true, adhesiveAllergy: false, faintHistory: false });
  const s = fresh(LATEX);
  say(s, ACT.ASK_ALLERGIES);
  assert.match(s.transcript[0].reply, /Latex/);
  const plain = fresh(PATIENT);
  say(plain, ACT.ASK_ALLERGIES);
  assert.match(plain.transcript[0].reply, /None/);
});

test("latex gloves on a latex-allergic patient is a critical event", () => {
  const s = textbook(LATEX);
  assert.equal(s.gloveMaterial, "nitrile");   // default in these tests
  const latexed = fresh(LATEX);
  say(latexed, ACT.ASK_NAME_OPEN); say(latexed, ACT.ASK_DOB_OPEN);
  chooseGloves(latexed, "latex");
  scrubBout(latexed, 25, { now: 1000 });
  dryFor(latexed, 8);
  say(latexed, ACT.GLOVE, { now: 2000 });
  const m = measureIntroduction(latexed);
  assert.ok(m.criticalEvents.includes("latexOnAllergicPatient"));
});

test("gloves cannot be changed once they are on — you have to take them off", () => {
  const s = fresh();
  say(s, ACT.GLOVE);
  chooseGloves(s, "latex");
  assert.equal(s.gloveMaterial, "nitrile");
});

test("not asking a patient who had something to disclose costs more than not asking one who did not", () => {
  const asked = textbook(FAINTER);
  const notAsked = textbook(FAINTER);
  notAsked.asked.fainting = false;
  const plain = textbook(PATIENT);
  plain.asked.fainting = false;
  assert.ok(measureIntroduction(notAsked).score < measureIntroduction(plain).score);
  assert.ok(measureIntroduction(asked).score > measureIntroduction(notAsked).score);
  assert.match(measureIntroduction(notAsked).mistakes.find(m => m.code === "faintingNotAsked").message, /gone out/);
});

/* -------------------------------------------------------------------------
   THE MEASUREMENT THE RUBRIC READS
   ------------------------------------------------------------------------- */

test("a textbook introduction is ready, scores well and names no critical event", () => {
  const s = textbook();
  const r = evaluateIntroduction(s);
  assert.equal(r.ready, true, r.blocking.map(i => i.code).join(","));
  const m = measureIntroduction(s, r);
  assert.equal(m.criticalEvents.length, 0);
  assert.equal(m.mistakes.length, 0);
  assert.ok(m.score >= 90, `scored ${m.score}`);
});

test("the measurement carries the three fields the rubric policy grades on", () => {
  const m = measureIntroduction(textbook());
  assert.equal(typeof m.identifiedBeforeTouching, "boolean");
  assert.equal(typeof m.gloveAfterHygiene, "boolean");
  assert.equal(typeof m.handHygieneSeconds, "number");
  assert.equal(typeof m.score, "number");
  assert.ok(Array.isArray(m.mistakes));
  assert.equal(typeof m.narrative, "string");
});

test("the narrative cites what was actually done", () => {
  const s = textbook();
  const m = measureIntroduction(s);
  assert.match(m.narrative, /name and dob|dob and name/i);
  assert.match(m.narrative, /24s of hand hygiene/);
  assert.match(m.narrative, /gloves on/);
});

test("missed questions are listed by name", () => {
  const s = fresh();
  say(s, ACT.ASK_NAME_OPEN); say(s, ACT.ASK_DOB_OPEN);
  assert.deepEqual(missedQuestions(s).sort(), ["allergies", "explanation", "fainting", "order"]);
  assert.equal(measureIntroduction(s).questionsMissed, 4);
});

test("the outcome gates the next step on being identified AND clean", () => {
  const good = {};
  applyIntroductionOutcome(good, measureIntroduction(textbook()));
  assert.equal(good.introOk, true);

  const bad = {};
  const s = textbook();
  s.identifiers.dob = false;
  applyIntroductionOutcome(bad, measureIntroduction(s));
  assert.equal(bad.introOk, false);
});

test("every act in the catalog is reachable and has something to say", () => {
  for(const def of ACT_DEFS){
    assert.equal(actDef(def.id), def);
    assert.ok(def.label && def.label.length > 3, `${def.id} has no label`);
    assert.ok(typeof def.say === "string", `${def.id} has nothing to say`);
  }
});

test("nextAction moves through the interview and stops asking for what is done", () => {
  const s = fresh();
  assert.match(nextAction(s), /Introduce yourself/);
  say(s, ACT.GREET);
  assert.match(nextAction(s), /state their name/);
  say(s, ACT.ASK_NAME_OPEN); say(s, ACT.ASK_DOB_OPEN);
  assert.match(nextAction(s), /ordered/);
});

test("nextIssue reports the most serious thing first", () => {
  const s = fresh();
  const r = evaluateIntroduction(s);
  assert.equal(nextIssue(r).severity, "block");
});

test("finishing stops the transcript accepting more", () => {
  const s = textbook();
  finish(s, { now: 30000 });
  const before = s.transcript.length;
  say(s, ACT.EXPLAIN, { now: 31000 });
  assert.equal(s.transcript.length, before);
});

/* -------------------------------------------------------------------------
   THE ARRIVAL ROOM

   The introduction stopped being step 1 of 16 and became a room you meet the
   patient in, before the procedure starts. The COMPETENCY did not move: two
   identifiers, from the patient's own mouth or their band, before anything is
   collected. What went is the screen — five fieldsets holding thirteen written
   sentences, which is a multiple-choice question about a conversation.

   `liveActs` is what replaced them: the two or three things actually worth
   saying at this moment.
   ------------------------------------------------------------------------- */
import { liveActs, mayStartDraw } from "../src/venipuncture/introduction/introductionRules.js";

const PT = { name:"Camila Kowalski", first:"Camila", dob:"12/20/2000", id:"MRN-4471" };
function room(){
  return createIntroductionState({ patient: PT, tests:["CBC"], tubeCount: 2 });
}

test("an open ask and its leading twin are always offered together", () => {
  // This is the entire lesson of the step: a patient will agree to a name that
  // is not theirs. Choosing wrongly has to be as easy as choosing rightly, so
  // hiding the leading variant would be the game refusing to let the learner
  // make the mistake it exists to warn them about.
  const s = room();
  say(s, ACT.GREET);
  const acts = liveActs(s);
  assert.ok(acts.includes(ACT.ASK_NAME_OPEN));
  assert.ok(acts.includes(ACT.ASK_NAME_LEADING));

  say(s, ACT.ASK_NAME_OPEN);
  const next = liveActs(s);
  assert.ok(next.includes(ACT.ASK_DOB_OPEN));
  assert.ok(next.includes(ACT.ASK_DOB_LEADING), "the pair must never split");
});

test("a pair is taken whole or not at all, however few slots are left", () => {
  const s = room();
  // One slot: not enough for the greeting AND a pair, so only the greeting.
  assert.deepEqual(liveActs(s, 1), [ACT.GREET]);
  // Two: still not enough for greeting + pair, and the pair must not be cut
  // in half to fit — which would leave the open ask without its twin.
  assert.deepEqual(liveActs(s, 2), [ACT.GREET]);
  assert.deepEqual(liveActs(s, 3), [ACT.GREET, ACT.ASK_NAME_OPEN, ACT.ASK_NAME_LEADING]);
});

test("it offers what is live, not everything that exists", () => {
  const s = room();
  assert.ok(liveActs(s).length <= 3, "three at a time, not thirteen");
  // …and nothing already done comes back round
  say(s, ACT.GREET);
  assert.ok(!liveActs(s, 9).includes(ACT.GREET));
});

test("the room runs out of things to say once everything is covered", () => {
  const s = room();
  [ACT.GREET, ACT.ASK_NAME_OPEN, ACT.ASK_DOB_OPEN, ACT.CHECK_WRISTBAND,
   ACT.CONFIRM_ORDER, ACT.EXPLAIN, ACT.ASK_ALLERGIES, ACT.ASK_FAINTING,
   ACT.ASK_ARM, ACT.POSITION].forEach(a => say(s, a));
  assert.deepEqual(liveActs(s, 12), []);
});

test("the sink and the gloves are objects in the room, never things to say", () => {
  // They are reachable the whole time — hand hygiene is a duration you hold —
  // so they must never take a conversational slot from an ask.
  const s = room();
  for(let i = 0; i < 12; i++){
    const acts = liveActs(s, 9);
    assert.ok(!acts.includes(ACT.HAND_HYGIENE));
    assert.ok(!acts.includes(ACT.GLOVE));
    assert.ok(!acts.includes(ACT.TOUCH_PHONE));
    if(!acts.length) break;
    say(s, acts[0]);
  }
});

test("two identifiers is the one gate, and it is the only one", () => {
  const s = room();
  assert.equal(mayStartDraw(s), false);

  say(s, ACT.ASK_NAME_OPEN);
  assert.equal(mayStartDraw(s), false, "one identifier is not identification");

  say(s, ACT.ASK_DOB_OPEN);
  assert.equal(mayStartDraw(s), true);

  /* And nothing else blocks. Ungloved, unwashed, having asked nothing about
     allergies and never having introduced yourself — the draw can still be
     started, and every one of those is recorded and reported. The draw has to
     be able to go wrong for the report to mean anything. */
  const r = evaluateIntroduction(s);
  assert.equal(r.ready, false, "…and the rules still say it was done badly");
  assert.ok(r.issues.length > 0);
});

test("a leading question still gets you through the gate, which is the hazard", () => {
  // The patient agrees. That is exactly why it is dangerous, and exactly why
  // it is recorded rather than refused.
  const s = room();
  say(s, ACT.ASK_NAME_LEADING);
  say(s, ACT.ASK_DOB_LEADING);
  assert.equal(mayStartDraw(s), true);
  assert.equal(s.leadingAsks, 2);
  const m = measureIntroduction(s, evaluateIntroduction(s));
  assert.equal(m.leadingQuestions, 2);
  assert.ok(m.mistakes.some(x => x.code === "leadingQuestion"));
  assert.ok(m.score < 80, `a fully-led identification should score badly, got ${m.score}`);
});

/* =========================================================================
   THE CONVERSATION FLOWS

   What the room offers used to be the same ten things in the same order for
   every patient, and the score could only ever go down. Two changes:

   1. WHAT THEY JUST TOLD YOU OPENS THE NEXT THING WORTH SAYING. A fainting
      history makes "lie them back" sayable; a latex rash makes "change the
      gloves on the tray" sayable; neither exists before the disclosure and
      neither survives being said. That is `openDisclosures()`, and it is
      trigger data throughout — no sentence is read anywhere.

   2. ACTING ON IT EARNS SOMETHING. Everything the step measured was a
      subtraction, which is a step that teaches you to get through it. The
      credit is bonus-only: nothing below has a matching penalty for being
      left undone.
   ------------------------------------------------------------------------- */
import {
  openDisclosures, isUneasy,
} from "../src/venipuncture/introduction/introductionRules.js";
import { openingLine, voiceOf, sayLine } from "../src/venipuncture/introduction/introductionState.js";
import { actedOnDisclosures } from "../src/venipuncture/introduction/introductionScoring.js";

const NERVOUS = Object.assign({}, PATIENT, { mood: "Nervous" });
const ADHESIVE = Object.assign({}, PATIENT, { history: { adhesiveAllergy: true } });
const ONE_ARMED = Object.assign({}, PATIENT, { contraindicatedSide: "left" });

test("a fainting history opens the beat that answers it, and closes it once said", () => {
  const s = fresh(FAINTER);
  assert.ok(!liveActs(s, 12).includes(ACT.RECLINE), "nothing to answer yet");

  say(s, ACT.ASK_FAINTING);
  assert.deepEqual(openDisclosures(s), ["fainting"]);
  // and it does not wait its turn behind the rest of the interview
  assert.equal(liveActs(s)[0], ACT.RECLINE);

  say(s, ACT.RECLINE);
  assert.equal(s.reclined, true);
  assert.ok(!liveActs(s, 12).includes(ACT.RECLINE));
});

test("a patient who never disclosed anything is never offered a beat", () => {
  // The beats are answers. With nothing said to answer, the room is the
  // interview and nothing else.
  const s = fresh(PATIENT);
  for(let i = 0; i < 14; i++){
    const acts = liveActs(s, 12);
    for(const a of acts) assert.ok(!actDef(a).after, `${a} should not be live`);
    if(!acts.length) break;
    say(s, acts[0]);
  }
});

test("changing the gloves on the tray is a thing they said, not a setting", () => {
  const s = fresh(LATEX);
  chooseGloves(s, "latex");
  assert.ok(!liveActs(s, 12).includes(ACT.SWITCH_NITRILE));

  say(s, ACT.ASK_ALLERGIES);
  assert.match(s.transcript[0].reply, /Latex/);
  assert.equal(liveActs(s)[0], ACT.SWITCH_NITRILE);

  say(s, ACT.SWITCH_NITRILE);
  assert.equal(s.gloveMaterial, "nitrile", "the one write path changed the tray");
  assert.ok(!liveActs(s, 12).includes(ACT.SWITCH_NITRILE));
});

test("gloves already on cannot be swapped by talking about them", () => {
  const s = fresh(LATEX);
  chooseGloves(s, "latex");
  say(s, ACT.GLOVE);
  say(s, ACT.SWITCH_NITRILE);
  assert.equal(s.gloveMaterial, "latex", "you take them off, you do not re-describe them");
});

test("the five seconds your hands dry is a beat rather than a wait", () => {
  const s = fresh();
  assert.ok(!openDisclosures(s).includes("drying"));
  scrubBout(s, 20, { now: 1000 });
  assert.ok(openDisclosures(s).includes("drying"));
  assert.equal(liveActs(s)[0], ACT.SMALL_TALK);

  // small talk is the one repeatable move — a conversation is not a checklist
  say(s, ACT.SMALL_TALK);
  assert.ok(liveActs(s, 12).includes(ACT.SMALL_TALK));

  dryFor(s, DRY_MIN_S);
  assert.ok(!openDisclosures(s).includes("drying"));
  assert.ok(!liveActs(s, 12).includes(ACT.SMALL_TALK));
});

test("small talk is where the patient tells you how to draw them", () => {
  // Every patient has had archetype lines generated for them since archetypes
  // landed, and the introduction never once said them out loud. Half of them
  // are clinically useful, which is what makes the drying seconds worth having.
  const s = fresh(Object.assign({}, PATIENT, {
    archetypeLines: ["There's one on the back of my left hand that always works."],
  }));
  scrubBout(s, 20, { now: 1000 });
  say(s, ACT.SMALL_TALK);
  assert.match(s.transcript[0].reply, /back of my left hand/);
});

test("asking which arm is the only way the off-limits side is ever disclosed", () => {
  // It is rolled onto the patient and printed on no requisition anywhere.
  const s = fresh(ONE_ARMED);
  say(s, ACT.ASK_ARM);
  assert.match(s.transcript[0].reply, /Not the left/);
  assert.equal(s.asked.arm, true);

  const ordinary = fresh(PATIENT);
  say(ordinary, ACT.ASK_ARM);
  assert.match(ordinary.transcript[0].reply, /Either/);
});

test("acting on what you heard is credit, and ignoring it is never a penalty", () => {
  const ignored = textbook(FAINTER);
  const acted = textbook(FAINTER);
  say(acted, ACT.RECLINE, { now: 21000 });

  const a = measureIntroduction(acted), i = measureIntroduction(ignored);
  assert.ok(a.creditEarned > 0);
  assert.equal(i.creditEarned, 0);
  // …and the one that did nothing about it still has nothing held against it
  assert.deepEqual(i.mistakes, []);
  assert.ok(!i.missedQuestions.includes("recline"));
  assert.ok(a.actedOn.some(x => x.code === "laidBack"));
});

test("credit is only earned for a disclosure that was actually made", () => {
  // No fainting history, so laying them back answers nothing and earns nothing.
  const s = textbook(PATIENT);
  say(s, ACT.RECLINE, { now: 21000 });
  assert.ok(!measureIntroduction(s).actedOn.some(x => x.code === "laidBack"));

  // Nor does gloving in nitrile on a patient with no latex allergy.
  assert.ok(!measureIntroduction(textbook(PATIENT)).actedOn.some(x => x.code === "avoidedLatex"));
});

test("a plaster allergy is answerable, and answering it is worth something", () => {
  const s = fresh(ADHESIVE);
  say(s, ACT.ASK_ALLERGIES);
  assert.match(s.transcript[0].reply, /plaster/i);
  assert.equal(liveActs(s)[0], ACT.NOTE_ADHESIVE);
  say(s, ACT.NOTE_ADHESIVE);
  assert.equal(s.adhesiveNoted, true);
  assert.ok(measureIntroduction(s).actedOn.some(x => x.code === "plannedWrap"));
});

test("a frightened patient can be reassured, and only a frightened one", () => {
  assert.equal(isUneasy(NERVOUS), true);
  assert.equal(isUneasy(PATIENT), false);

  const s = fresh(NERVOUS);
  assert.ok(!liveActs(s, 12).includes(ACT.REASSURE), "you have not said hello yet");
  say(s, ACT.GREET);
  assert.equal(liveActs(s)[0], ACT.REASSURE);
  say(s, ACT.REASSURE);
  assert.ok(measureIntroduction(s).actedOn.some(x => x.code === "reassured"));

  const calm = fresh(PATIENT);
  say(calm, ACT.GREET);
  assert.ok(!liveActs(calm, 12).includes(ACT.REASSURE));
});

/* -------------------------------------------------------------------------
   THE PATIENT HAS A VOICE

   Everybody used to answer identically, which teaches a learner faster than
   anything else that the person in the chair is scenery. The wording varies
   with the archetype and the mood; what the reply MEANS never does.
   ------------------------------------------------------------------------- */

test("the voice comes from the archetype, then the mood, and never from a sentence", () => {
  assert.equal(voiceOf({ voice: "wry", mood: "Nervous" }), "wry");
  assert.equal(voiceOf({ mood: "Nervous" }), "frightened");
  assert.equal(voiceOf({}), "matter-of-fact");
});

test("a voice changes the wording and never what the reply establishes", () => {
  const plain = fresh(PATIENT);
  const scared = fresh(Object.assign({}, PATIENT, { mood: "Anxious" }));
  say(plain, ACT.GREET);
  say(scared, ACT.GREET);
  assert.notEqual(plain.transcript[0].reply, scared.transcript[0].reply);

  // …and the name still lands, in both, as the same identifier
  say(plain, ACT.ASK_NAME_OPEN);
  say(scared, ACT.ASK_NAME_OPEN);
  for(const s of [plain, scared]){
    assert.equal(s.identifiers.name, true);
    assert.match(s.transcript[1].reply, /Jane Cooper/);
  }
});

test("the agreeable yes is the same from everybody, which is why it is a trap", () => {
  // If the reply changed with the person, a learner could read the trap off
  // the tone of the answer instead of off what they asked.
  for(const mood of ["Nervous", "Grumpy", "Cheerful", undefined]){
    const s = fresh(Object.assign({}, PATIENT, { mood }));
    say(s, ACT.ASK_NAME_LEADING);
    assert.equal(s.transcript[0].reply, "…yes, that's right.");
  }
});

test("the same conversation plays the same way twice", () => {
  const a = textbook(NERVOUS), b = textbook(NERVOUS);
  assert.deepEqual(a.transcript.map(t => t.reply), b.transcript.map(t => t.reply));
});

test("the room says what is going on in it before anybody has spoken", () => {
  assert.match(openingLine(ONE_ARMED), /other arm/i);
  assert.ok(openingLine(NERVOUS).length > 10);
  assert.ok(openingLine({}).length > 10);
});

test("what you would say is offered as the sentence, not as a description of it", () => {
  // The difference between the open ask and its leading twin is the whole
  // lesson of the room, and it is invisible the moment either is paraphrased.
  const s = fresh();
  assert.match(sayLine(s, ACT.ASK_NAME_OPEN), /Could you tell me your full name/);
  assert.match(sayLine(s, ACT.ASK_NAME_LEADING), /You're Jane Cooper, is that right\?/);
  assert.equal(sayLine(s, "nonsense"), "");
});

test("an ask that landed nothing stays on offer, beside its leading twin", () => {
  /* The nickname patient answers the first open ask with what they are CALLED.
     The room used to take the question away afterwards, which left the LEADING
     variant as the only way forward — the room herding a learner into the one
     mistake it exists to warn them about. */
  const s = createIntroductionState({
    patient: { name: "Alice Nguyen", first: "Alice", dob: "01/02/1990", id: "AN1",
      history: {}, event: { type: "verify", nickname: true } },
    now: 1000,
  });
  say(s, ACT.ASK_NAME_OPEN);
  assert.equal(s.identifiers.name, false);

  const again = liveActs(s, 3);
  assert.ok(again.includes(ACT.ASK_NAME_OPEN), "ask them again");
  assert.ok(again.includes(ACT.ASK_NAME_LEADING), "and the pair still never splits");

  // …and once it lands, it goes, however many times it was asked
  say(s, ACT.ASK_NAME_OPEN);
  assert.equal(s.identifiers.name, true);
  assert.ok(!liveActs(s, 12).includes(ACT.ASK_NAME_OPEN));
});

test("credit for the latex is for changing the gloves, not for the tray's default", () => {
  // The tray starts latex in play, so "not latex" is normally proof enough —
  // and it is not proof at all in a fixture that starts nitrile. Credit for
  // acting on a disclosure must never be payable for having done nothing.
  const untouched = fresh(LATEX);          // nitrile by default here
  say(untouched, ACT.ASK_ALLERGIES);
  assert.ok(!measureIntroduction(untouched).actedOn.some(x => x.code === "avoidedLatex"));

  const changed = fresh(LATEX);
  chooseGloves(changed, "latex");
  say(changed, ACT.ASK_ALLERGIES);
  say(changed, ACT.SWITCH_NITRILE);
  assert.equal(changed.gloveMaterial, "nitrile");
  assert.ok(measureIntroduction(changed).actedOn.some(x => x.code === "avoidedLatex"));
});
