/* =========================================================================
   STUDY — the desk next to the draw room.

   Four things, one overlay: a short set of questions chosen by what is due,
   an order-of-draw drill, a guide to the tubes, and a timed practice exam.
   The rules live in src/study/ and are pure; this file draws them and saves.

   Everything is a real button and one render function per view, so it works
   from a keyboard: 1 to 4 answer, Enter moves on.
   ========================================================================= */
import { $ } from "../dom.js";
import { TUBES } from "../config.js";
import { SS, saveSS } from "../game/gameState.js";
import { sfx } from "../audio/audioManager.js";
import { confetti } from "./notifications.js";
import { overlayOpened, overlayClosed } from "./overlayFocus.js";
import { CARDS, TUBE_GUIDE, topicOf } from "../study/cards.js";
import {
  normaliseStudy, answer, buildSession, dueCards, topicProgress, liveStreak, settleFocus,
  shuffled, buildExam, gradeExam, dayKey, EXAM_SIZE, EXAM_MINUTES,
} from "../study/schedule.js";
import { DRILL_LEVELS, levelById, makeRound, checkPick } from "../study/orderDrill.js";

let view = null;          // the view on screen: { name, ...its own state }
let clock = 0;            // the one interval a timed view may own
let leaving = false;      // an exam in progress has been asked to close once
let onClosed = () => {};

const hex = n => "#" + n.toString(16).padStart(6, "0");
const record = () => (SS.study = normaliseStudy(SS.study));
const mmss = s => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2, "0")}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

/* ---------- open and close ------------------------------------------------ */
export function studyOpen(){ const o = $("studyOverlay"); return !!(o && o.classList.contains("show")); }

/** @param {{topic?:string, closed?:Function}} [o]  `topic` goes straight into that topic's questions. */
export function openStudy(o = {}){
  const el = $("studyOverlay");
  if(!el) return;
  onClosed = o.closed || (() => {});
  record();
  el.classList.add("show");
  if(o.topic) startSession(o.topic); else show({ name:"home" });
  overlayOpened(el, "Study");
}

export function closeStudy(){
  if(view && view.name === "exam" && !leaving){
    leaving = true;
    render();
    return;
  }
  stopClock();
  view = null; leaving = false;
  const el = $("studyOverlay");
  if(el){ el.classList.remove("show"); overlayClosed(el); }
  onClosed();
}

function stopClock(){ clearInterval(clock); clock = 0; }

function show(next){
  stopClock();
  leaving = false;
  view = next;
  render();
  const box = $("studyContent");
  if(box) box.parentElement.scrollTop = 0;
}

const VIEWS = { home, quiz, result, drill, tubes, exam, examResult };
function render(){
  const box = $("studyContent");
  if(!box || !view) return;
  const home = view.name === "home";
  const title = { home:"Study", quiz:view.title, result:"How that went", drill:"Order of draw", tubes:"Tube guide", exam:"Practice exam", examResult:"Exam result" }[view.name];
  box.innerHTML = `<div class="st-head">
      ${home ? "" : `<button class="st-back" data-act="home" aria-label="Back to Study">←</button>`}
      <h3>${title}</h3>
      <button class="shop-close" data-act="close">${home ? "Done" : "Close"}</button>
    </div><div class="st-body">${VIEWS[view.name](view)}</div>`;
  const first = box.querySelector("[data-first]");
  if(first) first.focus({ preventScroll:true });
}

/* ---------- home ---------------------------------------------------------- */
function home(){
  const s = SS.study, now = Date.now();
  const due = dueCards(s, now).length, progress = topicProgress(s);
  const known = progress.reduce((n, t) => n + t.known, 0);
  const streak = liveStreak(s, now), met = Object.keys(s.cards).length;
  const lede = s.focus.length
    ? `Your recent draws point to <b>${s.focus.slice(0, 3).map(t => topicOf(t).name.toLowerCase()).join(", ")}</b>. Those questions come first.`
    : due ? `${plural(due, "question")} due today. Answering just as you start to forget is what makes it stick.`
    : met ? "Nothing is due today. A new set still helps, or pick a topic below."
    : "The written half of the job. Questions you miss come back soon, and questions you know come back later.";
  const last = s.exams[s.exams.length - 1];
  const best = s.drill.all;
  return `
    <p class="st-lede">${lede}</p>
    <button class="btn st-start" data-act="session" data-first>Start 10 questions</button>
    <div class="st-stats">
      <span><b>${known}</b> of ${CARDS.length} learned</span>
      ${streak ? `<span><b>${streak}</b>-day streak</span>` : ""}
    </div>
    <div class="st-tools">
      <button class="st-tool" data-act="drill"><b>Order of draw drill</b><span>${best ? `All 8 tubes in ${best}s` : "Put the tubes in order, fast"}</span></button>
      <button class="st-tool" data-act="tubes"><b>Tube guide</b><span>What each one holds, and why</span></button>
      <button class="st-tool" data-act="exam"><b>Practice exam</b><span>${last ? `Last score ${last.pct}%` : `${EXAM_SIZE} questions, ${EXAM_MINUTES} minutes`}</span></button>
    </div>
    <h4>Topics</h4>
    <div class="st-topics">${progress.map(t => {
      const def = topicOf(t.id);
      return `<button class="st-topic${s.focus.includes(t.id) ? " focus" : ""}" data-act="topic" data-id="${t.id}">
        <span class="st-ico" aria-hidden="true">${def.icon}</span>
        <span class="st-tname">${def.name}${s.focus.includes(t.id) ? ` <em>from your draws</em>` : ""}</span>
        <span class="st-tnum">${t.known}/${t.total}</span>
        <span class="st-bar" aria-hidden="true"><i style="width:${t.met/t.total*100}%"></i><b style="width:${t.known/t.total*100}%"></b></span>
      </button>`; }).join("")}</div>
    <p class="st-note">A question counts as learned once you get it right on two different days. Facilities differ on some details, so your program's rules win.</p>`;
}

/* ---------- questions ----------------------------------------------------- */
function deal(card){ return { card, options: shuffled(card.options), picked: null }; }

function startSession(topic){
  const cards = buildSession(SS.study, { topic });
  show({ name:"quiz", title: topic ? topicOf(topic).name : "Questions", topic, items: cards.map(deal), at:0 });
}

function questionHTML(it, showVerdict){
  const right = it.card.options[0];
  return `<p class="st-q">${it.card.q}</p>
    <div class="st-opts" role="group" aria-label="Answers">${it.options.map((o, i) => {
      const mark = !showVerdict ? (it.picked === o ? " picked" : "")
        : o === right ? " right" : o === it.picked ? " wrong" : " dim";
      return `<button class="st-opt${mark}" data-act="pick" data-i="${i}" ${showVerdict ? "disabled" : ""}>
        <kbd aria-hidden="true">${i + 1}</kbd><span>${o}</span></button>`; }).join("")}</div>`;
}

function quiz(v){
  const it = v.items[v.at], done = it.picked != null, ok = it.picked === it.card.options[0];
  const lastOne = v.at + 1 >= v.items.length;
  return `
    <div class="st-prog"><span style="width:${(v.at + (done ? 1 : 0))/v.items.length*100}%"></span></div>
    <p class="st-meta">${v.at + 1} of ${v.items.length}${v.topic ? "" : ` · ${topicOf(it.card.topic).name}`}</p>
    ${questionHTML(it, done)}
    <div aria-live="polite">${done ? `<div class="st-why ${ok ? "ok" : "no"}">
      <b>${ok ? "Correct." : `The answer is: ${it.card.options[0]}`}</b><br>${it.card.why}</div>` : ""}</div>
    ${done ? `<button class="btn" data-act="next" data-first>${lastOne ? "See how you did" : "Next question"}</button>` : ""}`;
}

function pick(i){
  const v = view, it = v.items[v.at];
  if(!it || !it.options[i]) return;
  if(v.name === "exam"){ it.picked = it.options[i]; leaving = false; sfx("tap"); render(); return; }
  if(it.picked != null) return;
  it.picked = it.options[i];
  const ok = it.picked === it.card.options[0];
  answer(SS.study, it.card.id, ok);
  saveSS();
  sfx(ok ? "good" : "bad");
  render();
}

function next(){
  const v = view;
  if(v.items[v.at].picked == null) return;
  if(v.at + 1 < v.items.length){ v.at++; render(); return; }
  const results = resultsOf(v.items);
  settleFocus(SS.study, results);
  saveSS();
  const right = results.filter(r => r.ok).length;
  sfx("win");
  if(right === results.length) confetti(60);
  show({ name:"result", topic:v.topic, items:v.items, right });
}
const resultsOf = items => items.map(it => ({ id:it.card.id, topic:it.card.topic, ok: it.picked === it.card.options[0] }));

function missedHTML(items){
  const missed = items.filter(it => it.picked !== it.card.options[0]);
  if(!missed.length) return "";
  return `<h4>Worth another look</h4><ul class="st-missed">${missed.map(it => `<li>
    <p>${it.card.q}</p>
    ${it.picked ? `<p class="you">You said: ${it.picked}</p>` : `<p class="you">Not answered</p>`}
    <p class="ans">${it.card.options[0]}</p><p class="why">${it.card.why}</p></li>`).join("")}</ul>`;
}

function result(v){
  const n = v.items.length, missed = n - v.right;
  return `<div class="st-score"><b>${v.right}</b> of ${n} right</div>
    <p class="st-lede center">${missed ? `The ${missed === 1 ? "one" : missed} you missed will come back in your next set.` : "Every one right. These come back later, spaced further apart each time."}</p>
    <button class="btn" data-act="again" data-first>${v.topic ? "More on this topic" : "Another 10"}</button>
    <button class="btn ghost" data-act="home">Back to Study</button>
    ${missedHTML(v.items)}`;
}

/* ---------- order-of-draw drill ------------------------------------------- */
/** One tube, drawn. Colour is never the only cue: the name is always there too. */
function tubeHTML(key, small){
  const t = TUBES[key];
  return `<span class="st-tube${small ? " sm" : ""}${key === "bloodculture" ? " bottle" : ""}" style="--cap:${hex(t.color)}" aria-hidden="true"><i></i></span>`;
}

function startDrill(id){
  const level = levelById(id), r = makeRound(level);
  show({ name:"drill", level, tests:r.tests, counter:r.keys, rack:[], misses:0, started:0, seconds:null, note:null, wrong:null });
}

function drill(v){
  const done = !v.counter.length;
  const best = SS.study.drill[v.level.id];
  return `
    <div class="st-tabs" role="group" aria-label="Difficulty">${DRILL_LEVELS.map(l =>
      `<button data-act="level" data-id="${l.id}" aria-pressed="${l.id === v.level.id}">${l.name}</button>`).join("")}</div>
    <p class="st-lede">${done ? "" : v.level.fromTests ? "Each test needs its own tube. Tap the test whose tube is drawn first, then the next." : "Tap the tube you would draw first, then the next."}</p>
    <div class="st-rack" aria-label="Your rack">${Array.from({ length: v.rack.length + v.counter.length }, (_, i) => {
      const k = v.rack[i];
      return `<span class="st-slot${k ? " full" : ""}">${k ? `${tubeHTML(k, true)}<small>${TUBES[k].name}</small>` : `<em>${i + 1}</em>`}</span>`; }).join("")}</div>
    ${done ? `
      <div class="st-score"><b>${v.seconds}s</b> ${v.misses ? `with ${plural(v.misses, "wrong pick")}` : "and no mistakes"}</div>
      <p class="st-lede center">${v.record ? "That is your best time at this level." : v.misses ? "Only a round with no mistakes counts toward your best time." : best ? `Your best is ${best}s.` : ""}</p>
      <button class="btn" data-act="redrill" data-first>Go again</button>`
    : `<div class="st-counter${v.level.fromTests ? " tests" : ""}">${v.counter.map(k => `<button class="st-pick${v.wrong === k ? " shake" : ""}" data-act="tube" data-id="${k}">
        ${v.level.fromTests ? `<b>${v.tests[k]}</b>` : `${tubeHTML(k)}<b>${TUBES[k].name}</b>`}</button>`).join("")}</div>`}
    <div aria-live="polite">${v.note && !done ? `<div class="st-why ${v.note.ok ? "ok" : "no"}"><b>${v.note.ok ? "Right." : "Not yet."}</b> ${v.note.why}</div>` : ""}</div>
    ${done ? "" : `<p class="st-note">Red and gold can go in either order, and so can the two greens.</p>`}`;
}

function pickTube(key){
  const v = view;
  if(!v.started) v.started = Date.now();
  const r = checkPick(key, v.counter);
  v.note = r; v.wrong = r.ok ? null : key;
  if(r.ok){
    v.counter = v.counter.filter(k => k !== key);
    v.rack.push(key);
    if(v.level.fromTests) v.note = { ok:true, why:`${v.tests[key]} goes in ${TUBES[key].name.toLowerCase()}. ${r.why}` };
  }else v.misses++;
  if(!v.counter.length){
    v.seconds = Math.max(1, Math.round((Date.now() - v.started)/100)/10);
    const best = SS.study.drill[v.level.id];
    if(!v.misses && (!best || v.seconds < best)){ SS.study.drill[v.level.id] = v.seconds; v.record = true; saveSS(); confetti(40); }
    sfx("win");
  }else sfx(r.ok ? "good" : "bad");
  render();
}

/* ---------- the tube guide ------------------------------------------------ */
function tubes(){
  return `<p class="st-lede">In the order you draw them.</p>
    <ol class="st-guide">${Object.entries(TUBE_GUIDE).map(([k, g]) => `<li>
      ${tubeHTML(k)}
      <div><h4>${TUBES[k].name}</h4>
        <p class="add">${TUBES[k].additive}</p>
        <p>${g.how}</p>
        <p class="watch">${g.watch}</p>
        <dl><div><dt>Invert</dt><dd>${g.mix}</dd></div><div><dt>Goes to</dt><dd>${g.dept}</dd></div><div><dt>Used for</dt><dd>${g.tests.join(", ")}</dd></div></dl>
      </div></li>`).join("")}</ol>
    <p class="st-note">Tube choice for a test can vary by lab. Check your lab's test directory when you are not sure.</p>
    <button class="btn" data-act="drill">Try the drill</button>`;
}

/* ---------- the practice exam --------------------------------------------- */
function startExam(){
  show({ name:"exam", items: buildExam().map(deal), at:0, ends: Date.now() + EXAM_MINUTES*60000 });
  clock = setInterval(() => {
    if(!view || view.name !== "exam"){ stopClock(); return; }
    const left = (view.ends - Date.now())/1000;
    if(left <= 0){ finishExam(); return; }
    const el = $("stTimer"); if(el){ el.textContent = mmss(left); el.classList.toggle("low", left < 120); }
  }, 500);
}

function exam(v){
  const it = v.items[v.at], unanswered = v.items.filter(x => x.picked == null).length;
  const lastOne = v.at + 1 >= v.items.length;
  if(leaving) return `<div class="st-score">Leave the exam?</div>
    <p class="st-lede center">Your answers so far will not be scored or saved.</p>
    <button class="btn" data-act="stay" data-first>Keep going</button>
    <button class="btn ghost" data-act="close">Leave</button>`;
  return `
    <div class="st-prog"><span style="width:${(v.items.length - unanswered)/v.items.length*100}%"></span></div>
    <p class="st-meta">${v.at + 1} of ${v.items.length} <b id="stTimer" class="st-timer">${mmss(Math.max(0, (v.ends - Date.now())/1000))}</b></p>
    ${questionHTML(it, false)}
    <div class="st-nav">
      <button class="btn ghost" data-act="prev" ${v.at ? "" : "disabled"}>Back</button>
      <button class="btn" data-act="${lastOne ? "finish" : "skip"}">${lastOne ? "Finish exam" : it.picked == null ? "Skip for now" : "Next"}</button>
    </div>
    ${lastOne && unanswered ? `<p class="st-note center">${plural(unanswered, "question")} not answered yet.</p>` : ""}`;
}

function finishExam(){
  const v = view, results = resultsOf(v.items), g = gradeExam(results), s = SS.study;
  results.forEach(r => answer(s, r.id, r.ok));
  s.exams = s.exams.concat({ day: dayKey(Date.now()), pct: g.pct, right: g.right, total: g.total }).slice(-20);
  saveSS();
  sfx("win");
  if(g.pct >= 80) confetti(80);
  show({ name:"examResult", items: v.items, grade: g });
}

function examResult(v){
  const g = v.grade, past = SS.study.exams.slice(0, -1);
  const best = past.length ? Math.max(...past.map(e => e.pct)) : null;
  const weak = g.topics.slice().sort((a, b) => a.right/a.total - b.right/b.total);
  return `<div class="st-score"><b>${g.pct}%</b> ${g.right} of ${g.total} right</div>
    <p class="st-lede center">${best == null ? "This is your starting point. Missed questions are now at the front of your queue."
      : g.pct > best ? `Your best yet, up from ${best}%.` : `Your best is ${best}%. Missed questions are now at the front of your queue.`}</p>
    <div class="st-topics">${weak.map(t => `<div class="st-topic flat">
      <span class="st-ico" aria-hidden="true">${topicOf(t.id).icon}</span><span class="st-tname">${topicOf(t.id).name}</span>
      <span class="st-tnum">${t.right}/${t.total}</span>
      <span class="st-bar" aria-hidden="true"><b style="width:${t.right/t.total*100}%"></b></span></div>`).join("")}</div>
    <button class="btn" data-act="session" data-first>Study what I missed</button>
    <p class="st-note">This is practice, not a prediction of your score on a certification exam.</p>
    ${missedHTML(v.items)}`;
}

/* ---------- input --------------------------------------------------------- */
const ACTIONS = {
  close: () => { sfx("tap"); closeStudy(); },
  home: () => { sfx("tap"); if(view.name === "exam" && !leaving){ leaving = true; render(); } else show({ name:"home" }); },
  stay: () => { leaving = false; render(); },
  session: () => { sfx("tap"); startSession(null); },
  topic: b => { sfx("tap"); startSession(b.dataset.id); },
  again: () => { sfx("tap"); startSession(view.topic); },
  pick: b => pick(+b.dataset.i),
  next: () => { sfx("tap"); next(); },
  drill: () => { sfx("tap"); startDrill("three"); },
  level: b => { sfx("tap"); startDrill(b.dataset.id); },
  redrill: () => { sfx("tap"); startDrill(view.level.id); },
  tube: b => pickTube(b.dataset.id),
  tubes: () => { sfx("tap"); show({ name:"tubes" }); },
  exam: () => { sfx("tap"); startExam(); },
  prev: () => { view.at = Math.max(0, view.at - 1); render(); },
  skip: () => { view.at++; render(); },
  finish: () => finishExam(),
};

export function wireStudy(){
  const el = $("studyOverlay");
  if(!el) return;
  el.addEventListener("click", e => {
    if(e.target === el){ closeStudy(); return; }
    const b = e.target.closest("[data-act]");
    if(b && ACTIONS[b.dataset.act]) ACTIONS[b.dataset.act](b);
  });
  addEventListener("keydown", e => {
    if(!studyOpen() || e.ctrlKey || e.metaKey || e.altKey || leaving) return;
    if((view.name === "quiz" || view.name === "exam") && /^[1-4]$/.test(e.key)) pick(+e.key - 1);
  });
}

/** What the clock-in screen says about this, in one line. */
export function studyLine(){
  const s = record(), due = dueCards(s).length;
  if(s.focus.length) return `From your draws: ${s.focus.slice(0, 2).map(t => topicOf(t).name.toLowerCase()).join(", ")}`;
  if(due) return `${plural(due, "question")} due today`;
  const known = topicProgress(s).reduce((n, t) => n + t.known, 0);
  return known ? `${known} of ${CARDS.length} learned` : `${CARDS.length} questions, a tube drill and a practice exam`;
}
