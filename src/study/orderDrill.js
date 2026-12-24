/* The order-of-draw drill's rules. Pure: which tubes, what goes next, and why
   a wrong pick is wrong. Tubes in one group may go in either order. */
import { TUBE_GUIDE, GROUP_WHY } from "./cards.js";
import { shuffled } from "./schedule.js";

export const DRILL_LEVELS = [
  { id:"three", name:"3 tubes", count:3 },
  { id:"five",  name:"5 tubes", count:5 },
  { id:"all",   name:"All 8",   count:8 },
  { id:"tests", name:"From the tests", count:4, fromTests:true },
];
export const levelById = id => DRILL_LEVELS.find(l => l.id === id) || DRILL_LEVELS[0];

/** A round: tubes to place, each carrying one test for the "from the tests" level. */
export function makeRound(level, rng = Math.random){
  let keys = shuffled(Object.keys(TUBE_GUIDE), rng);
  if(level.count < keys.length){
    /* One tube per group, or a short round could be two interchangeable
       tubes and ask almost nothing. */
    const seen = new Set();
    keys = keys.filter(k => { const g = TUBE_GUIDE[k].group; if(seen.has(g)) return false; seen.add(g); return true; }).slice(0, level.count);
  }
  return { keys, tests: Object.fromEntries(keys.map(k => [k, shuffled(TUBE_GUIDE[k].tests, rng)[0]])) };
}

/** Is `key` a correct next pick, given what is still on the counter? */
export function checkPick(key, remaining){
  const first = Math.min(...remaining.map(k => TUBE_GUIDE[k].group));
  if(TUBE_GUIDE[key].group === first) return { ok:true, why: GROUP_WHY[first] };
  return { ok:false, why: GROUP_WHY[first] };
}
