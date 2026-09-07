/* =========================================================================
   INTRODUCTION AND IDENTIFICATION — clinical judgement only.

   This is the one rubric row that had no instrumentation at all, and the
   brief is explicit about what it must not be: an "Introduction complete"
   button. What the learner does here is CHOOSE WHAT TO SAY AND IN WHAT
   ORDER, and the order is most of the judgement.

   Two things drive everything below.

   1. ASKING IS NOT THE SAME AS CONFIRMING. "You're Jane Cooper, aren't you?"
      gets a yes from anybody. An identifier only counts when the learner
      asked OPEN and the patient supplied it. A leading question still
      produces the answer — patients are agreeable — which is exactly why it
      is dangerous and why it is recorded rather than blocked.

   2. CLINICAL FACTS ARE TRIGGER DATA, NEVER TEXT. Whether this patient has a
      latex allergy or a history of fainting is `patient.history.latexAllergy`
      and `patient.history.faintHistory` — booleans on the encounter, decided
      when the patient was generated. Nothing here reads a sentence to find
      out. The same rule the anticoagulated patient already follows.

   Pure: named state in, plain data out. No DOM, no THREE.
   ========================================================================= */

/** Everything the learner can do in this step. */
export const ACT = {
  GREET:            "greet",
  ASK_NAME_OPEN:    "askNameOpen",
  ASK_NAME_LEADING: "askNameLeading",
  ASK_DOB_OPEN:     "askDobOpen",
  ASK_DOB_LEADING:  "askDobLeading",
  CHECK_WRISTBAND:  "checkWristband",
  CONFIRM_ORDER:    "confirmOrder",
  EXPLAIN:          "explain",
  ASK_ALLERGIES:    "askAllergies",
  ASK_FAINTING:     "askFainting",
  ASK_ARM:          "askArm",
  POSITION:         "position",
  HAND_HYGIENE:     "handHygiene",
  GLOVE:            "glove",
  TOUCH_PHONE:      "touchPhone",
  TOUCH_DOOR:       "touchDoor",

  /* ---- the beats that only exist because of what they just told you ----
     None of these is on the list when you walk in. Each becomes sayable the
     moment its trigger fires — a fainting history, a latex rash, an arm with
     a fistula in it — and stops being sayable once it is said. This is the
     difference between a conversation and a checklist: the checklist is the
     same every time, and a conversation is made of what the other person
     said. */
  REASSURE:         "reassure",
  RECLINE:          "recline",
  SWITCH_NITRILE:   "switchNitrile",
  NOTE_ADHESIVE:    "noteAdhesive",
  SMALL_TALK:       "smallTalk",
};

/** The three identifier sources, and which acts obtain each. */
export const IDENTIFIER = { NAME:"name", DOB:"dob", ID:"id" };

export const ACT_DEFS = [
  { id:ACT.GREET, label:"Introduce yourself and say what you're here for",
    say:"Hello, I'm your phlebotomist. I'm here to collect a blood sample for your doctor." },

  { id:ACT.ASK_NAME_OPEN, label:"Ask them to state their full name", open:true, identifier:IDENTIFIER.NAME,
    say:"Could you tell me your full name, please?" },
  { id:ACT.ASK_NAME_LEADING, label:"Confirm the name off the requisition", open:false, identifier:IDENTIFIER.NAME,
    leading:true, say:"You're {name}, is that right?" },

  { id:ACT.ASK_DOB_OPEN, label:"Ask them to state their date of birth", open:true, identifier:IDENTIFIER.DOB,
    say:"And your date of birth?" },
  { id:ACT.ASK_DOB_LEADING, label:"Read the date of birth out for them to agree with", open:false,
    identifier:IDENTIFIER.DOB, leading:true, say:"Date of birth {dob}, yes?" },

  { id:ACT.CHECK_WRISTBAND, label:"Read the wristband and match it to the requisition", open:true,
    identifier:IDENTIFIER.ID, say:"Let me just check your band against the order." },

  { id:ACT.CONFIRM_ORDER, label:"Confirm what has been ordered and by whom",
    say:"Your doctor has asked for {tests}. Does that match what you were told?" },
  { id:ACT.EXPLAIN, label:"Explain what is about to happen",
    say:"I'll put a band on your arm, clean the skin, and take {tubeCount}. It takes about a minute." },
  { id:ACT.ASK_ALLERGIES, label:"Ask about allergies", asks:"allergies",
    say:"Any allergies I should know about — latex, adhesive, anything like that?" },
  { id:ACT.ASK_FAINTING, label:"Ask whether they have ever felt faint during a blood draw", asks:"fainting",
    say:"Have you ever felt faint or lightheaded having blood taken?" },

  { id:ACT.ASK_ARM, label:"Ask whether either arm is off limits", asks:"arm", bonus:true,
    say:"Is there an arm you'd rather I used — any surgery, a line, a fistula on either side?" },

  { id:ACT.POSITION, label:"Seat them properly and support the arm", touches:true,
    say:"Let's get you comfortable — sit right back, and rest your arm on this." },

  { id:ACT.HAND_HYGIENE, label:"Wash and rub your hands", hygiene:true,
    say:"(washing hands)" },
  { id:ACT.GLOVE, label:"Put gloves on", gloves:true, touches:true,
    say:"(gloving)" },

  { id:ACT.TOUCH_PHONE, label:"Answer your phone", contaminates:"a phone",
    say:"(picks up the phone)" },
  { id:ACT.TOUCH_DOOR, label:"Pull the curtain across", contaminates:"the curtain",
    say:"(pulls the curtain)" },

  /* ---- the reactive beats ---------------------------------------------------
     `after` is the disclosure that makes each one sayable — it is read by
     `liveActs()` and by nothing else. `bonus:true` means exactly what it says:
     doing it earns credit and NOT doing it is never a mistake. The room already
     has enough things that count against you; what it did not have was
     anything that counted for you. */
  { id:ACT.REASSURE, label:"Talk them through it", after:"nerves", bonus:true,
    say:"You're in good hands. I'll tell you before anything happens, and it's over in a minute." },
  { id:ACT.RECLINE, label:"Lay the chair back before you start", after:"fainting", bonus:true,
    touches:true, reclines:true,
    say:"Since you've gone down before, let's lie you back for this one — much safer." },
  { id:ACT.SWITCH_NITRILE, label:"Change the gloves on the tray for nitrile", after:"latex", bonus:true,
    switchesGloves:"nitrile",
    say:"Thank you for telling me — I'll use nitrile, no latex anywhere near you." },
  { id:ACT.NOTE_ADHESIVE, label:"Plan a wrap instead of tape", after:"adhesive", bonus:true,
    notesAdhesive:true,
    say:"No plasters then — I'll wrap it with gauze and a bandage instead." },
  { id:ACT.SMALL_TALK, label:"Chat while your hands dry", after:"drying", bonus:true, repeatable:true,
    say:"So what have they got you in for today — anything nice planned after?" },
];

export function actDef(id){ return ACT_DEFS.find(a => a.id === id) || null; }

/* ---------- thresholds ------------------------------------------------------
   These are the step's own clinical constants. The RUBRIC's excellent band for
   hand-hygiene duration lives in rubric/policy.js and is configurable there;
   these are the point at which the technique itself is wrong rather than
   merely short of excellent. */
export const HYGIENE_MIN_S = 15;     // below this the rub has not been done
export const HYGIENE_GOOD_S = 20;    // the widely taught minimum
export const DRY_MIN_S = 5;          // gloves over wet hands tear and slip
export const REQUIRED_IDENTIFIERS = 2;

/** The identifiers this attempt has actually obtained. */
export function identifiersObtained(state){
  return Object.keys(state.identifiers).filter(k => state.identifiers[k]);
}

/** True once enough identifiers are in hand to say who this is. */
export function identified(state){
  return identifiersObtained(state).length >= REQUIRED_IDENTIFIERS;
}

/**
 * The disclosures this patient WOULD make, from explicit trigger data. Never
 * inferred from any sentence.
 */
export function historyOf(patient){
  const h = (patient && patient.history) || {};
  return {
    latexAllergy: !!h.latexAllergy,
    adhesiveAllergy: !!h.adhesiveAllergy,
    faintHistory: !!h.faintHistory,
  };
}

/** Anything the learner has not covered that this patient needed. */
export function missedQuestions(state){
  const out = [];
  if(!state.asked.allergies) out.push("allergies");
  if(!state.asked.fainting) out.push("fainting");
  if(!state.orderConfirmed) out.push("order");
  if(!state.explained) out.push("explanation");
  return out;
}

function issue(code, severity, message, data){
  return { code, severity, message, data: data == null ? null : data };
}

/**
 * @param {object} state  introductionState
 * @returns {{ready, issues, blocking, checks}}
 */
export function evaluateIntroduction(state){
  const issues = [];
  const ids = identifiersObtained(state);

  if(!state.greeted) issues.push(issue("noGreeting", "warn",
    "You have not introduced yourself or said what you are here to do."));

  if(ids.length === 0) issues.push(issue("noIdentifiers", "block",
    "Nobody has been identified yet. Ask them to state their name."));
  else if(ids.length < REQUIRED_IDENTIFIERS) issues.push(issue("oneIdentifier", "block",
    `Only one identifier (${ids[0]}) has been obtained. Two are needed before anything is collected.`));

  if(state.leadingAsks > 0) issues.push(issue("leadingQuestion", "warn",
    `${state.leadingAsks} identifier${state.leadingAsks === 1 ? " was" : "s were"} read out for the patient to agree with rather than asked for.`));

  if(state.touchedBeforeIdAt != null) issues.push(issue("touchedBeforeId", "warn",
    "You started handling the patient before their identity was settled."));

  if(!state.orderConfirmed) issues.push(issue("orderNotConfirmed", "warn",
    "The order has not been confirmed with the patient."));
  if(!state.explained) issues.push(issue("notExplained", "warn",
    "The patient has not been told what is about to happen."));
  if(!state.asked.allergies) issues.push(issue("allergiesNotAsked", "warn",
    "Allergies have not been asked about."));
  if(!state.asked.fainting) issues.push(issue("faintingNotAsked", "warn",
    "You have not asked whether they have ever felt faint during a draw."));

  if(!state.positioned) issues.push(issue("notPositioned", "warn",
    "The patient is not seated with the arm supported."));

  if(state.hygieneSeconds < HYGIENE_MIN_S) issues.push(issue("handsNotWashed", "block",
    state.hygieneSeconds === 0
      ? "Your hands have not been washed."
      : `Only ${Math.round(state.hygieneSeconds)}s of hand hygiene — ${HYGIENE_GOOD_S}s is the taught minimum.`));

  if(state.gloved && state.dryingSeconds < DRY_MIN_S && state.hygieneSeconds > 0){
    issues.push(issue("glovedWet", "warn",
      "Gloves went on before your hands were dry."));
  }
  if(state.gloved && state.hygieneEndedAt == null) issues.push(issue("glovedBeforeHygiene", "block",
    "Gloves went on before your hands were washed at all."));
  if(!state.gloved) issues.push(issue("notGloved", "block", "You are not gloved."));
  if(state.gloveContaminated) issues.push(issue("gloveContaminated", "block",
    `Your gloves touched ${state.contaminatedBy} after you put them on.`));

  const h = historyOf(state.patient);
  if(h.latexAllergy && state.gloved && state.gloveMaterial === "latex"){
    issues.push(issue("latexOnAllergicPatient", "block",
      "This patient told you they react to latex, and you are wearing latex gloves."));
  }
  if(h.latexAllergy && !state.asked.allergies) issues.push(issue("allergyMissed", "warn",
    "This patient has an allergy that would have changed what you used, and you did not ask."));
  if(h.faintHistory && !state.asked.fainting) issues.push(issue("faintRiskMissed", "warn",
    "This patient has fainted during a draw before, and you did not ask."));

  const blocking = issues.filter(i => i.severity === "block");
  return {
    ready: blocking.length === 0,
    issues,
    blocking,
    checks: {
      identified: identified(state),
      identifiers: ids,
      greeted: state.greeted,
      orderConfirmed: state.orderConfirmed,
      explained: state.explained,
      allergies: state.asked.allergies,
      fainting: state.asked.fainting,
      positioned: state.positioned,
      handsWashed: state.hygieneSeconds >= HYGIENE_MIN_S,
      handsDry: state.dryingSeconds >= DRY_MIN_S,
      gloved: state.gloved && !state.gloveContaminated,
    },
  };
}

/* What a standing disclosure asks you to do about it, in the same voice as
   the rest of the guidance. Keyed on the same `after` values `liveActs` uses,
   so the line and the button on offer are never telling different stories. */
const BEAT_PROMPT = {
  latex:    "They just told you they react to latex, and there is latex on your tray. Change it.",
  fainting: "They have gone down during a draw before — lie them back before you go anywhere near them.",
  adhesive: "Plasters bring them out in a rash. Plan a gauze wrap now, not at the end.",
  nerves:   "They are not comfortable. A sentence about what happens next is worth more than anything else you could say.",
  drying:   "Hands have to be dry before gloves go on. Talk to them while they dry.",
};

/**
 * The single next thing worth doing — Learn mode's prompt.
 *
 * A disclosure that is standing open beats anything still on the interview
 * list, because that is how a conversation works: somebody has just told you
 * something, and the next thing you say is about THAT.
 */
export function nextAction(state){
  const r = evaluateIntroduction(state);
  if(!state.greeted) return "Introduce yourself and say what you are here to do.";
  for(const key of openDisclosures(state)){
    if(key !== "drying" && BEAT_PROMPT[key]) return BEAT_PROMPT[key];
  }
  if(!identified(state)) return "Ask them to state their name and date of birth — ask, do not read it out for them.";
  if(!state.orderConfirmed) return "Confirm what has been ordered.";
  if(!state.explained) return "Tell them what is about to happen.";
  if(!state.asked.allergies) return "Ask about allergies before you pick your gloves.";
  if(!state.asked.fainting) return "Ask whether they have ever felt faint having blood taken.";
  if(!state.asked.arm) return "Ask whether either arm is off limits — it is the only way to find out.";
  if(!state.positioned) return "Seat them properly and support the arm.";
  if(state.hygieneSeconds < HYGIENE_GOOD_S) return `Wash your hands — keep rubbing for ${HYGIENE_GOOD_S}s.`;
  if(state.hygieneEndedAt != null && !state.gloved && state.dryingSeconds < DRY_MIN_S) return BEAT_PROMPT.drying;
  if(!state.gloved) return "Your hands are dry. Glove up.";
  if(state.gloveContaminated) return "Change those gloves — they have touched something since you put them on.";
  return r.ready ? "Ready to prepare your work area." : r.blocking[0].message;
}

/** The most useful issue to show, most serious first. */
export function nextIssue(result){
  if(!result || !result.issues.length) return null;
  return result.blocking[0] || result.issues[0];
}

/* =========================================================================
   HOW THIS PATIENT SOUNDS.

   One resolution, used by everything. The replies in introductionState.js are
   worded from it and the room's reactive beats are gated on it, because
   deriving those separately produced patients who answered "Hello! Lovely,
   someone who smiles" and were offered a reassurance in the same breath.

   Trigger data, like every other fact about a patient in this branch:
   `patient.voice` is written by the archetype, `patient.mood` is rolled when
   the patient is generated, and nothing anywhere reads a sentence to work out
   who it is talking to.
   ========================================================================= */
const MOOD_VOICE = {
  Nervous:"frightened", Anxious:"frightened", Shy:"frightened",
  Tired:"tired", Sleepy:"tired",
  Chatty:"easy", Cheerful:"easy", Bubbly:"easy", Brave:"easy",
  Grumpy:"wry", Impatient:"wry", Stoic:"matter-of-fact", Quiet:"matter-of-fact",
};

/** Which register this patient answers in. Archetype first, then mood. */
export function voiceOf(patient){
  const p = patient || {};
  return p.voice || MOOD_VOICE[p.mood] || "matter-of-fact";
}

/** A patient who is visibly on edge before you have said a word. */
export function isUneasy(patient){
  const v = voiceOf(patient);
  return v === "frightened" || v === "child";
}

/* =========================================================================
   WHAT IS LIVE RIGHT NOW — the few things worth saying at this moment.

   The introduction used to render as five fieldsets holding thirteen written
   sentences, and the learner clicked one. That is a multiple-choice question
   about a conversation, not a conversation, and it is the single largest
   reason the step read as a form.

   A real introduction has two or three live moves at any moment: you have not
   said hello yet, so say hello; you have their name but not their date of
   birth, so ask for it. This returns exactly those.

   TWO RULES ARE LOAD-BEARING.

   1. WHERE AN ACT HAS A LEADING VARIANT — reading the name off the requisition
      for the patient to agree with, rather than asking them to state it — the
      two are returned TOGETHER, always. Choosing wrongly has to be as easy as
      choosing rightly, or the trap teaches nothing; a patient will agree to a
      name that is not theirs, and that is the entire lesson. Hiding the
      leading variant would be the game refusing to let the learner make the
      mistake it exists to warn them about.

   2. WHAT THEY JUST TOLD YOU COMES FIRST. A patient who says they have fainted
      before has, at that moment, made one thing the obvious next move: lie
      them back. So the beats a disclosure opens jump the queue ahead of the
      rest of the interview, and drop out of it again once they are said. The
      list is not a checklist being worked through in a fixed order — it is
      what this conversation, with this person, is about right now.

   Pure. The arrival room renders what this returns; it decides nothing.
   ========================================================================= */

/** Acts that are never "next" — they are objects in the room, not moves. */
const NOT_A_MOVE = [ACT.HAND_HYGIENE, ACT.GLOVE, ACT.TOUCH_PHONE, ACT.TOUCH_DOOR];

/**
 * WHICH DISCLOSURES ARE STANDING OPEN.
 *
 * A disclosure is something the patient has actually said in this transcript —
 * or, for nerves, something plainly visible about them. Each one unlocks the
 * one beat that answers it, and closes again the moment that beat is said.
 *
 * @returns {string[]} the `after` keys that are live
 */
export function openDisclosures(state){
  const s = state || {};
  const h = historyOf(s.patient);
  const done = s.done || {};
  const asked = s.asked || {};
  const out = [];

  // Nerves are answerable from the moment you have said hello — you do not
  // have to have asked a question to see that somebody is frightened.
  if(s.greeted && isUneasy(s.patient) && !done[ACT.REASSURE]) out.push("nerves");
  if(asked.fainting && h.faintHistory && !done[ACT.RECLINE]) out.push("fainting");
  if(asked.allergies && h.latexAllergy && s.gloveMaterial === "latex" && !s.gloved
     && !done[ACT.SWITCH_NITRILE]) out.push("latex");
  if(asked.allergies && h.adhesiveAllergy && !done[ACT.NOTE_ADHESIVE]) out.push("adhesive");

  /* The one beat that is opened by a CLOCK rather than by something said.
     Hands have to dry before gloves go on, which used to be five seconds of
     nothing — the learner watching a number climb. Five seconds is exactly
     long enough for one more exchange, so the room offers one. */
  if(s.hygieneEndedAt != null && !s.gloved && !s.scrubbing && s.dryingSeconds < DRY_MIN_S){
    out.push("drying");
  }
  return out;
}

/**
 * The interview, in the order it is actually conducted.
 *
 * Each entry is a GROUP, and a group is kept whole — which is how an open ask
 * and its leading twin stay side by side however few slots are left.
 */
function interviewGroups(state){
  const s = state || {};
  const ids = s.identifiers || {};
  const asked = s.asked || {};
  const groups = [];
  if(!s.greeted) groups.push([ACT.GREET]);
  if(!ids[IDENTIFIER.NAME]) groups.push([ACT.ASK_NAME_OPEN, ACT.ASK_NAME_LEADING]);
  if(!ids[IDENTIFIER.DOB]) groups.push([ACT.ASK_DOB_OPEN, ACT.ASK_DOB_LEADING]);
  if(!ids[IDENTIFIER.ID]) groups.push([ACT.CHECK_WRISTBAND]);
  if(!s.orderConfirmed) groups.push([ACT.CONFIRM_ORDER]);
  if(!s.explained) groups.push([ACT.EXPLAIN]);
  if(!asked.allergies) groups.push([ACT.ASK_ALLERGIES]);
  if(!asked.fainting) groups.push([ACT.ASK_FAINTING]);
  if(!asked.arm) groups.push([ACT.ASK_ARM]);
  if(!s.positioned) groups.push([ACT.POSITION]);
  return groups;
}

/** The beats a standing disclosure has opened, most recently opened first. */
function beatGroups(state){
  const open = openDisclosures(state);
  return ACT_DEFS
    .filter(d => d.after && open.indexOf(d.after) >= 0)
    .map(d => [d.id]);
}

export function liveActs(state, limit){
  const n = limit == null ? 3 : limit;
  const s = state || {};
  const done = s.done || {};

  // What they just said, then the interview. Never the other way round.
  const groups = beatGroups(s).concat(interviewGroups(s));

  const out = [];
  for(const g of groups){
    const fresh = g.filter(id => {
      if(NOT_A_MOVE.indexOf(id) >= 0) return false;
      const def = actDef(id);
      if(!def) return false;
      /* AN ASK THAT DID NOT LAND WHAT IT WAS FOR IS STILL WORTH ASKING. The
         nickname patient answers the first open ask with what they are CALLED,
         which confirms nothing — and the room used to take the question away
         afterwards, leaving the LEADING twin as the only way forward. That is
         the room herding a learner into the one mistake it exists to warn them
         about. The group above is already gated on the identifier still being
         missing, so this cannot re-offer an ask that worked. */
      if(def.identifier) return true;
      return def.repeatable || !done[id];
    });
    if(!fresh.length) continue;
    // A group is taken whole or not at all, so the pair never splits.
    if(out.length && out.length + fresh.length > n) break;
    out.push(...fresh);
    if(out.length >= n) break;
  }
  return out;
}

/**
 * True once the learner has everything they need to start touching the
 * patient: two identifiers, from the patient's own mouth or their band.
 *
 * This is the ONE gate the arrival room enforces. Everything else it measures
 * — the leading question, the missing allergy ask, the ungloved hands — is
 * recorded and reported rather than blocked, because the draw has to be able
 * to go wrong for the report to mean anything.
 */
export function mayStartDraw(state){ return identified(state); }

/* =========================================================================
   HOW SERIOUSLY TO SAY IT.

   `evaluateIntroduction` grades severity by what a mistake does to a REPORT.
   The room has a different question to answer — how alarmed should the person
   in the middle of the conversation sound? — and the honest answer is: almost
   never. Being three identifiers short thirty seconds into meeting somebody is
   not an alarm, it is simply where you are. Two things here can actually hurt
   the patient in front of you, and only those two get the red voice.
   ========================================================================= */
const HARM = ["gloveContaminated", "latexOnAllergicPatient", "glovedBeforeHygiene"];
export function toneFor(issue){
  if(!issue) return "warn";
  return HARM.indexOf(issue.code) >= 0 ? "block" : "warn";
}
