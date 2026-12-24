/* =========================================================================
   INTRODUCTION STATE — pure data and pure transitions.

   The transcript is the interaction. `say()` is the one write path both the
   pointer and the accessible controls call, so there is no way to reach a
   state through one input that the other cannot reach.

   Hand hygiene is a duration, not a flag: `scrubFor()` accumulates real
   seconds, and `dryFor()` accumulates the seconds between finishing and
   gloving. Both are injected rather than read from a clock, so the tests
   assert the same numbers the gesture produces.
   ========================================================================= */
import { ACT, actDef, IDENTIFIER, identified, historyOf, isUneasy, voiceOf } from "./introductionRules.js";

export function createIntroductionState(o){
  const opt = o || {};
  const now = opt.now == null ? Date.now() : opt.now;
  return {
    patient: opt.patient || null,
    tests: (opt.tests || []).slice(),
    tubeCount: opt.tubeCount == null ? 1 : opt.tubeCount,
    gloveMaterial: opt.gloveMaterial === "latex" ? "latex" : "nitrile",

    startedAt: now,
    finishedAt: null,

    /** everything said or done, in order — this is the session's own log */
    transcript: [],
    events: [],

    greeted: false,
    /** identifier source -> true once genuinely obtained */
    identifiers: { [IDENTIFIER.NAME]:false, [IDENTIFIER.DOB]:false, [IDENTIFIER.ID]:false },
    /** identifiers read out for the patient to agree with rather than asked for */
    leadingAsks: 0,
    identifiedAt: null,

    orderConfirmed: false,
    explained: false,
    asked: { allergies:false, fainting:false, arm:false },
    /** what the patient disclosed, from trigger data — never from text */
    disclosed: [],

    positioned: false,
    reclined: false,
    adhesiveNoted: false,
    /** beats said in answer to something disclosed — credit, never a penalty */
    answered: [],
    /** the first time the learner handled the patient or their equipment */
    firstTouchAt: null,
    touchedBeforeIdAt: null,

    scrubbing: false,
    scrubBout: 0,
    hygieneStartedAt: null,
    hygieneEndedAt: null,
    hygieneSeconds: 0,
    dryingSeconds: 0,
    regloves: 0,

    gloved: false,
    glovedAt: null,
    gloveContaminated: false,
    contaminatedBy: null,

    /** acts already performed, so the UI can grey them without asking twice */
    done: {},
  };
}

function recordEvent(state, type, data){
  state.events.push({ t: Date.now(), type, data: data == null ? null : data });
  if(state.events.length > 200) state.events.shift();
}

function line(def, state){
  const p = state.patient || {};
  return String(def.say || "")
    .replace("{name}", p.name || "you")
    .replace("{dob}", p.dob || "that date")
    .replace("{tests}", state.tests.length ? state.tests.join(", ") : "some blood work")
    .replace("{tubeCount}", state.tubeCount === 1 ? "one tube" : `${state.tubeCount} tubes`);
}

/**
 * What the learner would actually SAY, with the blanks filled in.
 *
 * The room offers the sentence rather than an instruction to produce one —
 * "You're Jane Cooper, is that right?" beside "Could you tell me your full
 * name, please?" — because the difference between those two is the entire
 * lesson, and it is invisible when both are described instead of quoted.
 */
export function sayLine(state, actId){
  const def = actDef(actId);
  return def ? line(def, state || {}) : "";
}

/**
 * Some patients answer "what's your name?" with what they are called rather
 * than what they are registered as — which is not an identifier, and is the
 * one identification trap this step could not previously express.
 *
 * Explicit trigger data, like every other disclosure here: the patient's own
 * event object says so. The first open ask gets the nickname and confirms
 * nothing; asking again gets the legal name.
 */
function givesNicknameFirst(state){
  const ev = state.patient && state.patient.event;
  return !!(ev && ev.type === "verify" && ev.nickname)
    && !state.done[ACT.ASK_NAME_OPEN];
}

export function nicknameOf(patient){
  const first = (patient && patient.first) || "";
  return first[0] === "A" ? "AJ" : first.slice(0, 3);
}

/* =========================================================================
   THE PATIENT'S VOICE.

   Everybody used to answer identically. "Hello." — from the frightened
   teenager, the man who has been fasting since nine, and the veteran who has
   been stuck four hundred times. Ten patients in a row said the same eleven
   sentences, which is the fastest way there is to teach somebody that the
   person in the chair is scenery.

   WHICH voice a patient answers in is `voiceOf()` in introductionRules.js —
   one resolution, shared with the room's reactive beats, so nobody is offered
   a reassurance in the middle of being cheerful. What lives HERE is only the
   wording. What a reply MEANS — whether the identifier landed, whether the
   allergy was disclosed — is identical across every voice, because that is
   what the rest of the game reads.

   Variants are chosen by how far into the conversation you are rather than at
   random, so the same conversation always plays the same way twice and the
   tests assert sentences rather than shrug at them.
   ========================================================================= */

export { voiceOf };

/** Deterministic: the same conversation plays the same way twice. */
function variant(list, state){
  if(!list || !list.length) return "";
  return list[(state.transcript.length + list.length) % list.length];
}

/* One entry per act that has anything worth saying differently. `_` is what
   anybody says; a voice key overrides it. The pieces a reply has to CONTAIN —
   the name, the date, the MRN, the word "latex" — are interpolated into every
   variant, so no voice can quietly stop disclosing something. */
const VOICES = {
  [ACT.GREET]: {
    _: ["Hello."],
    easy: ["Hello! Lovely, someone who smiles.", "Hi there — go on then."],
    gentle: ["Hello, love.", "Hello. You're very kind."],
    tired: ["Hi. Sorry — I've been here since eight.", "Hello. Long morning."],
    frightened: ["Hi. …Is it going to take long?", "Hello. Sorry, I'm not good with this."],
    child: ["Hi!", "Hello. Are you the blood person?"],
    wry: ["Morning. Let's see how you get on.", "Hello. You'll be the fourth today."],
    "matter-of-fact": ["Hello.", "Morning."],
  },
  [ACT.ASK_NAME_OPEN]: {
    _: ["{name}."],
    easy: ["{name}. Nice to meet you.", "{name}, that's me."],
    gentle: ["{name}, dear."],
    tired: ["{name}."],
    frightened: ["{name}. Sorry, I'm a bit shaky."],
    child: ["{name}!"],
    wry: ["{name} — same as it says on your sheet."],
    "matter-of-fact": ["{name}."],
  },
  [ACT.ASK_DOB_OPEN]: {
    _: ["{dob}."],
    easy: ["{dob}. Don't do the maths."],
    gentle: ["{dob}, dear."],
    frightened: ["{dob}."],
    child: ["{dob}. Mum told me to remember it."],
    wry: ["{dob}. And before you ask, yes, really."],
    "matter-of-fact": ["{dob}."],
  },
  [ACT.CONFIRM_ORDER]: {
    _: ["That's what they said, yes."],
    easy: ["That's the one, yes."],
    tired: ["If you say so. Nobody tells me anything."],
    frightened: ["I — think so, yes."],
    wry: ["That's what the letter said, anyway."],
  },
  [ACT.EXPLAIN]: {
    _: ["Okay. Thank you for telling me."],
    easy: ["Right you are. Thanks for saying."],
    gentle: ["Thank you, love. That does help."],
    frightened: ["Okay. Okay. Thank you — I'd rather know."],
    child: ["Okay. Will it be quick?"],
    wry: ["I know the drill, but thank you."],
  },
  [ACT.POSITION]: {
    _: ["That's comfortable, thanks."],
    gentle: ["That's better on my shoulder, thank you."],
    frightened: ["Thanks. Can I look away?"],
    wry: ["I've had worse chairs."],
  },
};

/**
 * The patient's reply, decided from trigger DATA on the patient object.
 * A leading question still gets an answer — that is the whole hazard.
 */
function replyTo(def, state){
  const p = state.patient || {};
  const h = historyOf(p);
  const voiced = () => {
    const table = VOICES[def.id];
    if(!table) return null;
    const v = voiceOf(p);
    const said = variant(table[v] || table._, state);
    return said
      .replace("{name}", p.name || "…")
      .replace("{dob}", p.dob || "…");
  };

  switch(def.id){
    case ACT.GREET: return voiced();
    case ACT.ASK_NAME_OPEN:
      return givesNicknameFirst(state)
        ? `Oh — everyone just calls me ${nicknameOf(p)}.`
        : voiced();
    /* The agreeable "yes" does NOT vary, and that is deliberate. Every patient
       agrees with a name read out to them — the frightened one, the bored one,
       the one who has done this two hundred times. If the reply changed with
       the person, a learner could start reading the trap off the tone of the
       answer instead of off what they asked. */
    case ACT.ASK_NAME_LEADING: return "…yes, that's right.";
    case ACT.ASK_DOB_OPEN: return voiced();
    case ACT.ASK_DOB_LEADING: return "Yes, that's me.";
    case ACT.CHECK_WRISTBAND: return `(band reads ${p.name || "—"} · ${p.id || "—"})`;
    case ACT.CONFIRM_ORDER: return voiced();
    case ACT.EXPLAIN: return voiced();
    case ACT.ASK_ALLERGIES:
      if(h.latexAllergy) return "Latex, yes — my skin comes up in a rash.";
      if(h.adhesiveAllergy) return "Just sticking plasters, they bring me out in a rash.";
      return "None that I know of.";
    case ACT.ASK_FAINTING:
      return h.faintHistory ? "I have, actually. Last time I went right out." : "No, I'm fine with needles.";

    /* Asking which arm is the ONLY way to find out that one of them is off
       limits — it is never printed on the requisition. See game/archetypes.js,
       where the side is rolled and deliberately withheld. */
    case ACT.ASK_ARM: {
      if(p.contraindicatedSide) return `Not the ${p.contraindicatedSide}, please — I've had surgery on that side.`;
      if(p.knowsTheirVein) return "There's a good one on the back of my left hand, if you struggle.";
      return "Either's fine by me.";
    }

    case ACT.POSITION: return voiced();

    /* The beats. Somebody who has just been answered notices. */
    case ACT.REASSURE:
      return isUneasy(p) ? "…thank you. That does help, actually." : "Thanks. I'm alright, honestly.";
    case ACT.RECLINE: return "Oh — yes. That's what they did last time.";
    case ACT.SWITCH_NITRILE: return "Thank you. People forget.";
    case ACT.NOTE_ADHESIVE: return "That'd be kind, thank you.";
    case ACT.SMALL_TALK: return smallTalkReply(p, state);

    case ACT.HAND_HYGIENE: return null;
    case ACT.GLOVE: return null;
    default: return null;
  }
}

/**
 * What they say while your hands dry.
 *
 * Their archetype's OWN lines, which the game has been generating for every
 * patient and never once said out loud. Half of them are clinically useful —
 * the veteran telling you where their good vein is, the fasting patient
 * telling you why theirs are flat — so the dead five seconds before gloves go
 * on is where the patient tells you how to draw them.
 */
function smallTalkReply(patient, state){
  const lines = (patient && patient.archetypeLines) || [];
  if(lines.length) return variant(lines, state);
  return "Not much. Home, and then I'm going back to bed.";
}

/**
 * What is going on in the room before you have said a word.
 *
 * Not speech — nothing has been said yet — but the thing you would actually
 * notice walking in, which is what a real introduction starts from. Pure, and
 * derived from the same archetype and mood data as the voice.
 */
export function openingLine(patient){
  const p = patient || {};
  const v = voiceOf(p);
  if(p.contraindicatedSide) return "One sleeve is already rolled up. The other arm stays where it is.";
  switch(v){
    case "frightened": return "Sitting well back in the chair, both sleeves down, watching the tray.";
    case "child": return "Swinging their legs, sleeve already pushed up, entirely unbothered.";
    case "tired": return "Slumped a little, coat still on, phone face-down on their knee.";
    case "wry": return "Sleeve up before you reach the chair. They have done this before.";
    case "gentle": return "Settled, hands folded, waiting patiently for you to be ready.";
    case "easy": return ["Grumpy", "Impatient", "Anxious", "Nervous"].includes(p.mood)
      ? "Looks up as you come in, and does not smile."
      : "Looks up and smiles as you come in.";
    default: return "Sitting in the chair with a sleeve half rolled, waiting.";
  }
}

/**
 * The one write path. Returns the state.
 *
 * @param {object} state
 * @param {string} actId
 * @param {object} [o]  { now }
 */
export function say(state, actId, o){
  const def = actDef(actId);
  if(!def || state.finishedAt != null) return state;
  const now = (o && o.now != null) ? o.now : Date.now();

  const wasIdentified = identified(state);

  if(def.id === ACT.GREET) state.greeted = true;

  // Read BEFORE the transcript entry is written, because whether this ask
  // produced an identifier and what the patient said are the same moment.
  const nicknameOnly = def.id === ACT.ASK_NAME_OPEN && givesNicknameFirst(state);
  if(def.identifier && !nicknameOnly){
    // A leading question still produces the identifier: the patient agrees.
    // That is exactly why it is unsafe, so it is recorded, not refused.
    state.identifiers[def.identifier] = true;
    if(def.leading) state.leadingAsks++;
  }
  if(def.id === ACT.CONFIRM_ORDER) state.orderConfirmed = true;
  if(def.id === ACT.EXPLAIN) state.explained = true;
  if(def.asks) state.asked[def.asks] = true;

  if(def.id === ACT.POSITION) state.positioned = true;
  if(def.reclines) state.reclined = true;
  if(def.notesAdhesive) state.adhesiveNoted = true;
  /* A beat that changes the tray changes it here, through the same one write
     path, so there is no way to answer a disclosure that the grader cannot
     see. Gloves already on are not swappable — you take them off. */
  if(def.switchesGloves && !state.gloved) state.gloveMaterial = def.switchesGloves;
  if(def.after) state.answered.push(def.after);

  if(def.hygiene){
    if(state.hygieneStartedAt == null) state.hygieneStartedAt = now;
  }
  if(def.gloves){
    state.gloved = true;
    state.glovedAt = now;
  }
  if(def.contaminates && state.gloved){
    state.gloveContaminated = true;
    state.contaminatedBy = def.contaminates;
  }

  if(def.touches){
    if(state.firstTouchAt == null) state.firstTouchAt = now;
    if(!wasIdentified && state.touchedBeforeIdAt == null) state.touchedBeforeIdAt = now;
  }

  const reply = replyTo(def, state);
  if(def.asks && reply) state.disclosed.push({ about: def.asks, said: reply });

  state.transcript.push({ t: now, act: def.id, said: line(def, state), reply });
  state.done[def.id] = (state.done[def.id] || 0) + 1;
  recordEvent(state, def.id, def.identifier ? { identifier: def.identifier, leading: !!def.leading } : null);

  if(!wasIdentified && identified(state)) state.identifiedAt = now;
  return state;
}

/* ---------- hand hygiene, as a duration ------------------------------------
   Three calls rather than one, because the pointer holds a button down for a
   real length of time and the display has to move while it does. Accumulating
   through `scrubFor()` sixty times a second would put sixty entries in the
   event log and reset the drying clock on every frame, so the log entry and
   the phase changes belong to begin/end and only the arithmetic to the tick.
   The accessible "rub for 5 seconds" control calls all three in order, so
   both paths land in exactly the same state. */

export function beginScrub(state, o){
  const now = (o && o.now != null) ? o.now : Date.now();
  if(state.scrubbing) return state;
  state.scrubbing = true;
  state.scrubBout = 0;
  if(state.hygieneStartedAt == null) state.hygieneStartedAt = now;
  // rubbing again after starting to dry restarts the drying clock
  state.dryingSeconds = 0;
  return state;
}

/** Accumulates real seconds of hand rubbing. Silent: called every frame. */
export function scrubFor(state, seconds){
  const s = Math.max(0, seconds || 0);
  if(!s) return state;
  state.hygieneSeconds += s;
  state.scrubBout = (state.scrubBout || 0) + s;
  state.dryingSeconds = 0;
  return state;
}

export function endScrub(state, o){
  const now = (o && o.now != null) ? o.now : Date.now();
  if(!state.scrubbing) return state;
  state.scrubbing = false;
  state.hygieneEndedAt = now;
  recordEvent(state, "scrub", { seconds: Math.round((state.scrubBout || 0)*10)/10 });
  state.scrubBout = 0;
  return state;
}

/** The whole rub in one call — what the accessible control uses. */
export function scrubBout(state, seconds, o){
  beginScrub(state, o);
  scrubFor(state, seconds);
  return endScrub(state, o);
}

/** Accumulates the seconds between finishing the rub and gloving. */
export function dryFor(state, seconds){
  if(state.hygieneEndedAt == null || state.gloved || state.scrubbing) return state;
  state.dryingSeconds += Math.max(0, seconds || 0);
  return state;
}

/** Changes which gloves are on the tray, before they go on. */
export function chooseGloves(state, material){
  if(state.gloved) return state;
  state.gloveMaterial = material === "latex" ? "latex" : "nitrile";
  recordEvent(state, "chooseGloves", { material: state.gloveMaterial });
  return state;
}

/** Fresh gloves after a contamination — the recoverable error. */
export function reglove(state, o){
  if(!state.gloved) return state;
  const now = (o && o.now != null) ? o.now : Date.now();
  state.gloveContaminated = false;
  state.contaminatedBy = null;
  state.glovedAt = now;
  state.regloves = (state.regloves || 0) + 1;
  recordEvent(state, "reglove", null);
  return state;
}

export function finish(state, o){
  const now = (o && o.now != null) ? o.now : Date.now();
  if(state.finishedAt == null) state.finishedAt = now;
  return state;
}

export function secondsSince(state, now){
  const t = now == null ? Date.now() : now;
  return Math.max(0, ((state.finishedAt || t) - state.startedAt) / 1000);
}
