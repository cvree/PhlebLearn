/* =========================================================================
   FLAIR — the three things a player can say about their game in one breath.

     "Three stars on that one."         patientStars()
     "I'm a Vein Whisperer now."        rankFor()
     "Did today's patient, day 6."      daily helpers

   Everything in here READS what the draw already measured; nothing here is a
   new measurement and nothing here pays out. Stars are the debrief's own
   verdict compressed into a glyph a player can chase, the rank is lifetime XP
   given a name, and the daily patient is the ordinary patient generator run
   from a seed instead of from Math.random.

   Pure. No DOM, no game state, no clock except what is passed in.
   ========================================================================= */

/* ---------- patient stars ------------------------------------------------ */

/** The thresholds, stated once, so the debrief can print them honestly. */
export const STAR_RULES = [
  { stars: 1, text: "Finish the draw" },
  { stars: 2, text: "Every tube accepted, technique 70+" },
  { stars: 3, text: "One stick, technique 88+, nothing missed" },
];

/**
 * 1–3 stars for one patient, or 0 when nothing was drawn at all.
 *
 * @param {object} o
 *   accepted, total        specimens the lab accepted / received
 *   technique              mean section score 0–100, or null if none measured
 *   oneStick               in the vein first time, no re-approach
 *   missedComplication     anything missed, made worse, or a faint
 */
export function patientStars(o){
  const x = o || {};
  const total = x.total || 0;
  if(!total) return 0;
  const allAccepted = (x.accepted || 0) >= total;
  const tech = typeof x.technique === "number" ? x.technique : 0;
  let stars = 1;
  if(allAccepted && tech >= 70) stars = 2;
  if(stars === 2 && tech >= 88 && x.oneStick && !x.missedComplication) stars = 3;
  return stars;
}

/** Mean of the section scores the draw produced, or null. */
export function techniqueScore(sections){
  const s = (sections || []).map(v => v && typeof v.score === "number" ? v.score : null).filter(v => v != null);
  if(!s.length) return null;
  return Math.round(s.reduce((a, b) => a + b, 0)/s.length);
}

/** The line under the stars. Short, and never sarcastic about a bad draw. */
export function starLine(stars){
  return ["Nothing reached the lab this time.",
          "Done. The next one can be better.",
          "Good draw. Clean specimens.",
          "Textbook. Frame that one."][Math.max(0, Math.min(3, stars|0))];
}

/* ---------- rank ladder -------------------------------------------------- */

/** Lifetime XP thresholds. A good draw is ~200 XP, a poor one ~60. */
export const RANKS = [
  { at: 0,    title: "Fresh Gloves",       emoji: "🧤" },
  { at: 150,  title: "Tourniquet Tamer",   emoji: "🎗️" },
  { at: 400,  title: "Vein Spotter",       emoji: "🔍" },
  { at: 800,  title: "Steady Hand",        emoji: "✋" },
  { at: 1400, title: "Flash Chaser",       emoji: "⚡" },
  { at: 2200, title: "Order-of-Draw Ace",  emoji: "🧪" },
  { at: 3300, title: "Vein Whisperer",     emoji: "🩸" },
  { at: 4700, title: "Butterfly Pro",      emoji: "🦋" },
  { at: 6500, title: "Lab Favourite",      emoji: "🏅" },
  { at: 9000, title: "Phlebotomy Legend",  emoji: "👑" },
];
/** Past the top rank, every this-many XP is another Legend star. */
export const LEGEND_STEP = 3000;

/**
 * Where lifetime XP puts the player.
 * @returns {{level:number, title:string, emoji:string, at:number, next:number, progress:number}}
 *   level is 1-based; progress is 0–1 toward `next`.
 */
export function rankFor(xp){
  const v = Math.max(0, Math.floor(xp || 0));
  let i = 0;
  for(let k = 0; k < RANKS.length; k++){ if(v >= RANKS[k].at) i = k; }
  const top = RANKS[RANKS.length - 1];
  if(i === RANKS.length - 1){
    const extra = Math.floor((v - top.at)/LEGEND_STEP);
    const at = top.at + extra*LEGEND_STEP;
    const next = at + LEGEND_STEP;
    return {
      level: RANKS.length + extra,
      title: extra ? `${top.title} ${roman(extra + 1)}` : top.title,
      emoji: top.emoji, at, next,
      progress: (v - at)/(next - at),
    };
  }
  const r = RANKS[i], n = RANKS[i + 1];
  return { level: i + 1, title: r.title, emoji: r.emoji, at: r.at, next: n.at, progress: (v - r.at)/(n.at - r.at) };
}

/** Did going from `before` to `after` XP cross into a new rank? */
export function rankedUp(before, after){
  return rankFor(after).level > rankFor(before).level;
}

function roman(n){
  const map = [[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]];
  let s = "";
  for(const [v, t] of map){ while(n >= v){ s += t; n -= v; } }
  return s;
}

/* ---------- shift title -------------------------------------------------- */

/** What the shift as a whole gets called, from its stars. */
export function shiftTitle(stars, patients){
  const max = Math.max(1, (patients || 0)*3);
  const r = (stars || 0)/max;
  if(r >= 1)    return { title: "Flawless Shift",            emoji: "🏆", tone: "gold" };
  if(r >= 0.8)  return { title: "Golden Gloves",             emoji: "✨", tone: "gold" };
  if(r >= 0.6)  return { title: "Solid Shift",               emoji: "💪", tone: "good" };
  if(r >= 0.4)  return { title: "Rough Morning",             emoji: "☕", tone: "warm" };
  return               { title: "Tomorrow's Another Shift",  emoji: "🌅", tone: "warm" };
}

/* ---------- the daily patient --------------------------------------------- */

/** Local calendar date as YYYY-MM-DD. */
export function dateKey(d){
  const t = d || new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

/** The key for the day before `key`. */
export function prevDateKey(key){
  const [y, m, d] = key.split("-").map(Number);
  return dateKey(new Date(y, m - 1, d - 1));
}

/** Deterministic 32-bit hash of a string (FNV-1a). */
export function hashString(s){
  let h = 0x811c9dc5;
  for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/** mulberry32: a small, good-enough seeded PRNG returning [0,1). */
export function seededRandom(seed){
  let a = seed >>> 0;
  return function(){
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0)/4294967296;
  };
}

/**
 * Runs `fn` with Math.random replaced by today's seeded generator, so the
 * ordinary patient generator produces the same patient all day.
 */
export function withSeed(key, fn){
  const real = Math.random;
  Math.random = seededRandom(hashString("tiny-vials:" + key));
  try{ return fn(); }
  finally{ Math.random = real; }
}

/** A fresh daily record. */
export function normaliseDaily(d){
  const x = d && typeof d === "object" ? d : {};
  return {
    started: typeof x.started === "string" ? x.started : null,
    last: typeof x.last === "string" ? x.last : null,
    streak: x.streak | 0,
    bestStreak: x.bestStreak | 0,
    history: x.history && typeof x.history === "object" ? x.history : {},
  };
}

/** Can today's patient still be attempted? */
export function dailyAvailable(d, today){
  const x = normaliseDaily(d);
  return x.started !== today;
}

/** The streak as it stands today: it survives only if yesterday was played. */
export function liveStreak(d, today){
  const x = normaliseDaily(d);
  if(!x.last) return 0;
  if(x.last === today || x.last === prevDateKey(today)) return x.streak;
  return 0;
}

/** Marks today's attempt as begun (one attempt a day, whatever happens next). */
export function startDaily(d, today){
  const x = normaliseDaily(d);
  x.started = today;
  if(!(today in x.history)) x.history[today] = 0;
  return x;
}

/** Records today's result. Playing on consecutive days builds the streak. */
export function finishDaily(d, today, stars){
  const x = normaliseDaily(d);
  if(x.last !== today){
    x.streak = x.last === prevDateKey(today) ? x.streak + 1 : 1;
    x.last = today;
  }
  x.bestStreak = Math.max(x.bestStreak, x.streak);
  x.history[today] = Math.max(x.history[today] || 0, stars | 0);
  return x;
}
