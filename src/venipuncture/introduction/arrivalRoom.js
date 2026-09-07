/* =========================================================================
   THE ARRIVAL ROOM — where you meet the patient.

   This replaces the introduction STEP. Not the competency: two-identifier
   patient identification is the most load-bearing rule in California
   phlebotomy practice, it is a rubric row, and a simulator that skips it
   teaches a habit that gets people hurt. What is deleted is the SCREEN.

   WHAT WAS WRONG WITH THE SCREEN. `introduce` was step 1 of 16, with a
   progress bar, a step counter, and five `<fieldset>`s holding thirteen
   written sentences the learner clicked. That is a multiple-choice question
   about a conversation. It is also, structurally, the exact thing
   ARCHITECTURE.md's own rule says to delete: *if the draw already makes the
   learner do the thing, the screen that asks them about it is deleted, and
   the score reads what they did instead.*

   WHAT WAS STILL WRONG AFTER THAT. The fieldsets went and a shorter list
   arrived in their place, and a list is a list: three buttons describing
   things to do, over a row of chips grading you on how many you had done, in
   a room where nobody had said anything until you clicked. It read as a form
   with fewer fields.

   WHAT IS HERE NOW. A conversation, laid out as one, with the person you are
   having it with at the top of it:

     the patient      who is doing something when you walk in, answers in
                      their own voice, and whose disclosures OPEN the next
                      thing worth saying — see liveActs() and openDisclosures()
     what you'd say   quoted, not described. "You're Jane Cooper, is that
                      right?" beside "Could you tell me your full name?" is
                      the whole lesson of the room, and it is invisible when
                      both are paraphrased as instructions
     the requisition  a real sheet, read, and the thing identifiers are
                      checked AGAINST
     the wristband    the third identifier, and the mismatch case
     the sink         hand hygiene as a duration you hold, not a flag
     the glove box    latex and nitrile, and everything you touch after

   AND IT IS QUIETER. What you know about this person is a sentence in their
   own row now rather than a scoreboard of red pills. Two identifiers short
   thirty seconds into meeting somebody is not a failure state, it is simply
   where you are; the only red left in the room is for the two things that can
   actually hurt the patient in the chair. See toneFor() in the rules.

   WHAT IS UNCHANGED. `say()` is still the one write path, so this and the
   accessible controls land in identical states and the grader cannot tell
   them apart. The rubric row keeps its instrumentation.

   ONE GATE, AND ONLY ONE. You cannot start the draw until two identifiers
   match. Everything else here — the leading question, the missed allergy ask,
   the ungloved hands, the phone answered with gloves on — is recorded and
   reported, never blocked. The draw has to be able to go wrong for the report
   to mean anything.

   DOM only, like every other `*Coach.js`: it renders into a host it is given
   and calls pure helpers. It decides nothing.
   ========================================================================= */
import {
  ACT, ACT_DEFS, actDef, liveActs, mayStartDraw, nextAction, nextIssue, toneFor,
  HYGIENE_GOOD_S, DRY_MIN_S, REQUIRED_IDENTIFIERS, identifiersObtained, IDENTIFIER,
} from "./introductionRules.js";
import { sayLine, openingLine } from "./introductionState.js";
import { stepGuideHTML, guideSignature } from "../stepGuide.js";

/* How this room is worked — behind the one disclosure now rather than spread
   across a teaching card on the panel and a paragraph under it. See
   stepGuide.js. */
const HOW = `<p><b>Ask them to state their name and date of birth</b> — ask, do not read it out for them to
  agree with. A patient will agree to a name that is not theirs.</p>
  <p><b>Check what they say against the requisition</b>, and read the whole order: name, DOB, tests, date,
  provider. If something is missing or does not match, hold the draw and clarify before drawing.</p>
  <p><b>Listen to the answers.</b> A latex rash, a fainting history, an arm they would rather you left
  alone — every one of those changes what you do next, and the room will offer you the thing that
  answers it.</p>
  <p><b>Then wash your hands for the full ${HYGIENE_GOOD_S} seconds, let them dry, and glove.</b> Gloves
  over wet hands tear, and anything you touch after gloving — a phone, a curtain — contaminates them.</p>`;

function esc(s){
  return String(s == null ? "" : s).replace(/[&<>"]/g,
    c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
}

/* ---------- who is in the room ---------------------------------------------
   The patient existed only as a name on a requisition and a string of replies
   with no face attached. Everything below is data the encounter has been
   generating for every patient since archetypes landed and never once put on
   screen: a mood, an age, a register, a thing they are doing when you come in.
   ---------------------------------------------------------------------------- */

const MOOD_FACE = {
  Calm:"🙂", Nervous:"😬", Chatty:"😄", Tired:"😴", Cheerful:"😊", Shy:"😳",
  Anxious:"😰", Curious:"🤔", Grumpy:"😒", Brave:"😤", Sleepy:"🥱", Bubbly:"🤗",
  Quiet:"😐", Impatient:"🙄", Stoic:"😑",
};
function faceOf(p){ return MOOD_FACE[p && p.mood] || "🙂"; }

function presenceHTML(p, state){
  const sub = [p.ageCat || (p.age != null ? `${p.age}` : ""), (p.mood || "").toLowerCase()]
    .filter(Boolean).join(" · ");
  return `<div class="arr-who">
    <span class="arr-face" aria-hidden="true">${faceOf(p)}</span>
    <span class="arr-whotext">
      <b>${esc(p.name || "Your patient")}</b>${sub ? ` <span class="arr-sub">${esc(sub)}</span>` : ""}
      <span class="arr-doing">${esc(openingLine(p))}</span>
    </span>
  </div>`;
}

/* ---------- the conversation ------------------------------------------------ */

/**
 * The last few exchanges, most recent last — as a conversation looks.
 *
 * Short on purpose. The old panel printed a running transcript of eight
 * exchanges, which turned a conversation into a document, and a document is
 * something you read rather than something you are having. What replaced that
 * was two flat paragraphs with an arrow between them, which is a document with
 * fewer lines.
 */
function conversationHTML(state, p){
  const recent = state.transcript.slice(-3);
  if(!recent.length) return "";
  const face = faceOf(p);
  return `<div class="arr-said">${recent.map((t, i) => {
    const last = i === recent.length - 1;
    return `<div class="arr-turn${last ? " fresh" : ""}">
      <p class="arr-you">${esc(t.said)}</p>
      ${t.reply ? `<p class="arr-them"><span class="arr-lip" aria-hidden="true">${face}</span>${esc(t.reply)}</p>` : ""}
    </div>`;
  }).join("")}</div>`;
}

/* ---------- the requisition and the band ------------------------------------ */

/**
 * The requisition, as a thing on the counter rather than a quiz about one.
 *
 * The old screen asked "is this requisition ready to use?" and offered three
 * sentences. The order is either complete or it is not, the learner can read
 * it, and the only decision that matters is whether they HOLD the draw — so
 * that is the only control.
 */
function requisitionHTML(p, held){
  const flaw = p.reqIssue && p.reqIssue.flaw;
  const missing = () => `<span class="arr-missing">(missing)</span>`;
  return `<div class="arr-card arr-req">
    <div class="arr-card-h">Requisition</div>
    <div class="arr-row"><span>Patient</span><b>${flaw === "name" ? esc(p.first + " " + p.decoyLast) : esc(p.name)}</b></div>
    <div class="arr-row"><span>DOB</span><b>${flaw === "dob" ? missing() : esc(p.dob)}</b></div>
    <div class="arr-row"><span>MRN</span><b>${esc(p.id)}</b></div>
    <div class="arr-row"><span>Collected</span><b>${flaw === "date" ? missing() : "today"}</b></div>
    <div class="arr-row"><span>Ordered by</span><b>${flaw === "prov" ? missing() : esc(p.provider)}</b></div>
    <div class="arr-row"><span>Tests</span><b>${(p.orders || []).map(esc).join(", ")}</b></div>
    <button class="stg-mini arr-hold${held ? " on" : ""}" id="arrHold">
      ${held ? "✓ Held — flagged for clarification" : "Hold this draw and clarify"}
    </button>
  </div>`;
}

/** The band on the wrist. Reading it is the third identifier. */
function wristbandHTML(p, read){
  if(!read){
    return `<button class="stg-mini arr-band" data-arr="${ACT.CHECK_WRISTBAND}">
      🏷️ Lean in and read their wristband
    </button>`;
  }
  const mismatch = p.reqIssue && p.reqIssue.flaw === "name";
  return `<div class="arr-card arr-bandcard${mismatch ? " bad" : ""}">
    <div class="arr-card-h">Wristband</div>
    <div class="arr-row"><span>Name</span><b>${esc(p.name)}</b></div>
    <div class="arr-row"><span>MRN</span><b>${esc(p.id)}</b></div>
    ${mismatch ? `<p class="arr-warn">This does not match the name on the requisition.</p>` : ""}
  </div>`;
}

/* ---------- what you know, and what is on your hands ------------------------ */

/**
 * One line, in plain words, of where this conversation has got to.
 *
 * This was three coloured pills, two of which were red for the whole opening
 * of every encounter — a scoreboard on a conversation thirty seconds old.
 * Nothing here goes red for being INCOMPLETE. Contaminated gloves do, because
 * that is a thing that has gone wrong rather than a thing not done yet.
 */
function readinessHTML(state){
  const ids = identifiersObtained(state);
  const enough = ids.length >= REQUIRED_IDENTIFIERS;
  const named = { [IDENTIFIER.NAME]:"their name", [IDENTIFIER.DOB]:"their date of birth", [IDENTIFIER.ID]:"their band" };
  const known = enough
    ? `You know who this is — ${ids.map(k => named[k] || k).join(" and ")}.`
    : ids.length
      ? `So far you have ${ids.map(k => named[k] || k).join(" and ")}. One more source and you know who this is.`
      : `You do not know who this is yet.`;

  return `<div class="arr-state">
    <p class="arr-known${enough ? " good" : ""}" data-live="ids">${esc(known)}</p>
    <div class="arr-hands">
      <span class="arr-chip ${state.hygieneSeconds >= HYGIENE_GOOD_S ? "good" : (state.hygieneSeconds > 0 ? "wait" : "")}" data-live="hygiene">
        hands ${Math.round(state.hygieneSeconds)}s
      </span>
      <span class="arr-chip ${state.gloveContaminated ? "bad" : (state.gloved ? "good" : "")}" data-live="gloves">
        ${state.gloveContaminated ? `gloves contaminated (${esc(state.contaminatedBy)})`
          : state.gloved ? `${esc(state.gloveMaterial)} gloves on`
          : `${esc(state.gloveMaterial)} gloves, off`}
      </span>
      ${state.reclined ? `<span class="arr-chip good">laid back</span>` : ""}
    </div>
  </div>`;
}

/**
 * The sink and the glove box.
 *
 * Hand hygiene is a DURATION here, as it always was in the model — the button
 * is held, and the seconds accumulate for as long as it is. The bar inside it
 * fills as they do, so the hold has something to say for itself; the fixed-time
 * control beside it is the accessible path to the same helper, which is why
 * both land in identical state.
 */
function sinkHTML(state){
  const other = state.gloveMaterial === "latex" ? "nitrile" : "latex";
  const pct = Math.min(100, Math.round((state.hygieneSeconds / HYGIENE_GOOD_S) * 100));
  const drying = state.hygieneEndedAt != null && !state.gloved && state.dryingSeconds < DRY_MIN_S;
  return `<div class="arr-kit">
    <button class="stg-mini arr-rub" id="arrRub" data-hold="1">
      <span class="arr-fill" data-live="rubfill" style="width:${pct}%"></span>
      <span class="arr-rublabel">🚰 Hold to rub your hands</span>
    </button>
    <button class="stg-mini" data-arr-scrub="20">Rub for a full ${HYGIENE_GOOD_S} seconds</button>
    ${state.gloved
      ? (state.gloveContaminated
          ? `<button class="stg-mini" id="arrReglove">🧤 Change to fresh gloves</button>`
          : "")
      : `<button class="stg-mini${drying ? " damp" : ""}" data-arr="${ACT.GLOVE}">🧤 Put on ${esc(state.gloveMaterial)} gloves</button>
         <button class="stg-mini" data-arr-glove="${other}">Switch to ${esc(other)}</button>`}
    ${state.gloved ? `
      <button class="stg-mini ghost" data-arr="${ACT.TOUCH_PHONE}">📱 Answer your phone</button>
      <button class="stg-mini ghost" data-arr="${ACT.TOUCH_DOOR}">🪟 Pull the curtain across</button>` : ""}
  </div>`;
}

/* ---------- what you could say ---------------------------------------------- */

/**
 * One thing you could say, QUOTED.
 *
 * A button reading "Ask them to state their full name" is an instruction to
 * produce a sentence; a button reading "Could you tell me your full name,
 * please?" is the sentence. That matters most for the leading pair, where the
 * difference between the two is the whole trap and is invisible the moment
 * either one is paraphrased. The paraphrase survives as the accessible label,
 * so a screen reader still hears what KIND of move this is.
 */
function actHTML(state, id){
  const def = actDef(id);
  if(!def) return "";
  const spoken = sayLine(state, id);
  const beat = !!def.after;
  return `<button class="stg-mini arr-act${def.leading ? " leading" : ""}${beat ? " beat" : ""}"
    data-arr="${id}" aria-label="${esc(def.label)}" title="${esc(def.label)}">
    <span class="arr-say">${esc(spoken)}</span>
  </button>`;
}

/* ---------- render ---------------------------------------------------------- */

/**
 * @param {HTMLElement} host
 * @param {object} o  {state, patient, result, guided, held, handlers}
 */
export function renderArrivalRoom(host, o){
  const { state, result } = o;
  const p = o.patient || {};
  const guided = !!o.guided;
  const issue = nextIssue(result);
  const canStart = mayStartDraw(state);

  const acts = liveActs(state, 3);

  /* Re-rendering wholesale would destroy a button while a hand is holding it
     down, and the hygiene clock ticks every frame. Same signature-and-patch
     shape the other coaches use. */
  const signature = [
    guided, canStart, state.transcript.length, state.gloved, state.gloveContaminated,
    state.gloveMaterial, state.positioned, state.reclined, !!o.held,
    state.done[ACT.CHECK_WRISTBAND] ? 1 : 0,
    identifiersObtained(state).join(","), acts.join(","),
    issue ? issue.code : "-",
    guideSignature(),
  ].join("|");
  if(host.dataset.arrSig === signature){ patchLive(host, state); return; }
  host.dataset.arrSig = signature;

  host.innerHTML = `
    <div class="arrival">
      ${presenceHTML(p, state)}
      ${conversationHTML(state, p)}
      ${readinessHTML(state)}

      ${guided ? stepGuideHTML({
          id: "introduce",
          ready: canStart,
          /* Almost never red. Being short of an identifier is where you are,
             not an alarm; contaminated gloves are an alarm. See toneFor(). */
          tone: canStart && !issue ? "ready" : toneFor(issue),
          lead: canStart ? "You know who this is." : "",
          line: nextAction(state),
          how: HOW,
        }) : ""}

      ${acts.length ? `<div class="arr-acts">
        ${acts.map(id => actHTML(state, id)).join("")}
      </div>` : ""}

      <div class="arr-things">
        ${requisitionHTML(p, o.held)}
        ${wristbandHTML(p, !!state.done[ACT.CHECK_WRISTBAND])}
      </div>

      ${sinkHTML(state)}

      ${/* Same rule as the supply cart's: the button is here when there is
           something to press it for. Before two identifiers match there is
           nothing to press, and a disabled bar reading "Identify them first
           (0/2)" was a third copy of what the readiness line and the guidance
           line both already say. */
        canStart ? `<button class="btn vp-tap" id="arrStart">Prepare your work area ▶</button>` : ""}
    </div>`;

  const h = o.handlers || {};
  host.querySelectorAll("[data-arr]").forEach(b => {
    b.onclick = () => h.onAct && h.onAct(b.dataset.arr);
  });
  host.querySelectorAll("[data-arr-scrub]").forEach(b => {
    b.onclick = () => h.onScrub && h.onScrub(Number(b.dataset.arrScrub));
  });
  host.querySelectorAll("[data-arr-glove]").forEach(b => {
    b.onclick = () => h.onGloveMaterial && h.onGloveMaterial(b.dataset.arrGlove);
  });
  const rub = host.querySelector("#arrRub");
  if(rub && h.onRubStart){
    rub.onpointerdown = e => { e.preventDefault(); try{ rub.setPointerCapture(e.pointerId); }catch(_){} h.onRubStart(); };
    rub.onpointerup = () => h.onRubEnd && h.onRubEnd();
    rub.onpointercancel = () => h.onRubEnd && h.onRubEnd();
    rub.onpointerleave = () => h.onRubEnd && h.onRubEnd();
  }
  const re = host.querySelector("#arrReglove");
  if(re) re.onclick = () => h.onReglove && h.onReglove();
  const hold = host.querySelector("#arrHold");
  if(hold) hold.onclick = () => h.onHold && h.onHold();
  const start = host.querySelector("#arrStart");
  if(start) start.onclick = () => { if(canStart && h.onStart) h.onStart(); };
}

/** The hygiene clock moves every frame; the room around it does not. */
function patchLive(host, state){
  const el = host.querySelector('[data-live="hygiene"]');
  if(el){
    const text = `hands ${Math.round(state.hygieneSeconds)}s`;
    if(el.textContent.trim() !== text) el.textContent = text;
    el.classList.remove("good", "bad", "wait");
    if(state.hygieneSeconds >= HYGIENE_GOOD_S) el.classList.add("good");
    else if(state.hygieneSeconds > 0) el.classList.add("wait");
  }
  const fill = host.querySelector('[data-live="rubfill"]');
  if(fill){
    const pct = Math.min(100, Math.round((state.hygieneSeconds / HYGIENE_GOOD_S) * 100));
    if(fill.dataset.pct !== String(pct)){
      fill.dataset.pct = String(pct);
      fill.style.width = `${pct}%`;
    }
  }
}

export { ACT_DEFS, DRY_MIN_S };
