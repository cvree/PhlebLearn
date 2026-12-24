/* =========================================================================
   WHEN TO ASK AGAIN — spaced repetition, and nothing else.

   A card sits in a box from 0 to 5. Right moves it up one box and further
   into the future; wrong sends it back to the start. That is the Leitner
   system, chosen over anything cleverer because a learner can be told how it
   works in one sentence and can see that it is doing it.

   Pure. Time and randomness are arguments, so tests/study.spec.js can move a
   learner through a month in a millisecond. State lives in SS.study.
   ========================================================================= */
import { CARDS, TOPIC_IDS, cardById } from "./cards.js";

export const DAY = 86400000;
/** Days until a card in each box is asked again. Box 0 is "again this session". */
export const INTERVALS = [0, 1, 3, 7, 16, 35];
export const TOP_BOX = INTERVALS.length - 1;
/** From this box up, a card has been remembered across days, not minutes. */
export const KNOWN_BOX = 2;
export const SESSION_SIZE = 10;
const NEW_PER_SESSION = 6;

const pad = n => String(n).padStart(2, "0");
/** Local calendar day, because "today" is the learner's today. */
export function dayKey(now){ const d = new Date(now); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }

/** Any save, however old or damaged, as a usable study record. */
export function normaliseStudy(raw){
  const s = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const obj = v => v && typeof v === "object" && !Array.isArray(v) ? v : {};
  const cards = {};
  for(const [id, r] of Object.entries(obj(s.cards))){
    if(!cardById(id) || !r || typeof r !== "object") continue;
    cards[id] = {
      box: Math.max(0, Math.min(TOP_BOX, Math.floor(+r.box || 0))),
      due: Number.isFinite(+r.due) ? +r.due : 0,
      seen: Math.max(0, +r.seen || 0), right: Math.max(0, +r.right || 0),
    };
  }
  return {
    cards,
    focus: Array.isArray(s.focus) ? [...new Set(s.focus.filter(t => TOPIC_IDS.includes(t)))] : [],
    lastDay: typeof s.lastDay === "string" ? s.lastDay : "",
    streak: Math.max(0, Math.floor(+s.streak || 0)),
    exams: Array.isArray(s.exams) ? s.exams.filter(e => e && Number.isFinite(e.pct)).slice(-20) : [],
    drill: obj(s.drill),
  };
}

export function shuffled(list, rng = Math.random){
  const a = list.slice();
  for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(rng()*(i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Records one answer. Mutates and returns the study record. */
export function answer(study, id, ok, now = Date.now()){
  const r = study.cards[id] || (study.cards[id] = { box:0, due:0, seen:0, right:0 });
  r.seen++;
  if(ok){
    r.right++;
    /* Only a card that was DUE climbs. Otherwise answering the same card five
       times in one evening would call it known for a month. */
    if(r.seen === 1 || r.due <= now) r.box = Math.min(TOP_BOX, r.box + 1);
    r.due = Math.max(r.due, startOfDay(now) + INTERVALS[r.box]*DAY);
  }else{
    r.box = 0; r.due = now;
  }
  touchDay(study, now);
  return study;
}
/* Due at the start of a day, not 24 hours after the answer, or a learner who
   studies at 8 one evening and 7 the next finds nothing waiting. */
function startOfDay(now){ const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime(); }

function touchDay(study, now){
  const today = dayKey(now);
  if(study.lastDay === today) return;
  study.streak = study.lastDay === yesterday(now) ? study.streak + 1 : 1;
  study.lastDay = today;
}
function yesterday(now){ const d = new Date(now); d.setDate(d.getDate() - 1); return dayKey(d.getTime()); }

/** The streak as it stands today: a missed day has already broken it. */
export function liveStreak(study, now = Date.now()){
  return study.lastDay === dayKey(now) || study.lastDay === yesterday(now) ? study.streak : 0;
}

export function dueCards(study, now = Date.now()){
  return CARDS.filter(c => { const r = study.cards[c.id]; return r && r.due <= now; });
}

/**
 * The next set of questions: what is due, then what the last draw got wrong,
 * then something new. A `topic` limits it to that topic, and then it always
 * returns questions even when nothing is due.
 */
export function buildSession(study, { topic = null, size = SESSION_SIZE, now = Date.now(), rng = Math.random } = {}){
  const pool = topic ? CARDS.filter(c => c.topic === topic) : CARDS;
  const picked = new Set();
  const take = (list, max = Infinity) => {
    let n = 0;
    for(const c of list){ if(picked.size >= size || n >= max) break; if(!picked.has(c.id)){ picked.add(c.id); n++; } }
  };
  const rec = c => study.cards[c.id];
  const due = shuffled(pool.filter(c => rec(c) && rec(c).due <= now), rng).sort((a, b) => rec(a).box - rec(b).box);
  const fresh = shuffled(pool.filter(c => !rec(c)), rng);
  if(!topic){
    const inFocus = c => study.focus.includes(c.topic);
    take(due.filter(inFocus));
    take(fresh.filter(inFocus), NEW_PER_SESSION);
    take(due);
    take(fresh.filter(c => !inFocus(c)), NEW_PER_SESSION);
  }else{
    take(due); take(fresh);
  }
  // Still short: the ones coming due soonest. Practising early does no harm.
  take(pool.filter(c => rec(c)).sort((a, b) => rec(a).due - rec(b).due));
  // And a beginner, with nothing met yet to fill up on, still gets a full set.
  take(fresh);
  return shuffled([...picked], rng).map(cardById);
}

/** Per topic: how many cards exist, have been met, and are known. */
export function topicProgress(study){
  return TOPIC_IDS.map(id => {
    const all = CARDS.filter(c => c.topic === id);
    const recs = all.map(c => study.cards[c.id]).filter(Boolean);
    return { id, total: all.length, met: recs.length, known: recs.filter(r => r.box >= KNOWN_BOX).length };
  });
}

/* ---------- from the draw to the desk ------------------------------------- */
/** Which topics a missed scoring category belongs to. Keys are FEEDBACK's. */
export const CATEGORY_TOPICS = {
  patientId:["identity"], requisition:["identity"], labeling:["identity"],
  tubeSelect:["tubes"], orderOfDraw:["order"], siteSelect:["site"],
  supplyStaging:["technique","tubes"], handling:["handling"], specimenQuality:["handling"],
  professional:["patient"], safety:["safety"], complications:["problems"],
};
/** Puts the topics behind a draw's mistakes at the front of the queue. */
export function focusOn(study, categories){
  const topics = categories.flatMap(c => CATEGORY_TOPICS[c] || []);
  study.focus = [...new Set([...topics, ...study.focus])];
  return study.focus;
}
/** A focus topic is done once the session answered most of its questions right. */
export function settleFocus(study, results){
  study.focus = study.focus.filter(t => {
    const r = results.filter(x => x.topic === t);
    return !(r.length >= 2 && r.filter(x => x.ok).length/r.length >= 0.75);
  });
  return study.focus;
}

/* ---------- the practice exam --------------------------------------------- */
export const EXAM_SIZE = 30;
export const EXAM_MINUTES = 30;
/** An even spread over every topic, so no exam can miss one out. */
export function buildExam(rng = Math.random, size = EXAM_SIZE){
  const piles = shuffled(TOPIC_IDS, rng).map(t => shuffled(CARDS.filter(c => c.topic === t), rng));
  const out = [];
  while(out.length < size && piles.some(p => p.length)) for(const p of piles) if(out.length < size && p.length) out.push(p.pop());
  return shuffled(out, rng);
}
/** @param {Array<{topic:string, ok:boolean}>} results */
export function gradeExam(results){
  const right = results.filter(r => r.ok).length;
  const topics = TOPIC_IDS.map(id => {
    const rs = results.filter(r => r.topic === id);
    return { id, total: rs.length, right: rs.filter(r => r.ok).length };
  }).filter(t => t.total);
  return { right, total: results.length, pct: results.length ? Math.round(right/results.length*100) : 0, topics };
}
