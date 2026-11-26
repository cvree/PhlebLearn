/* =========================================================================
   WHAT A LEARNER SEES WHEN SOMETHING BREAKS.

   Three failures a real classroom hits that no test runner does:

   1. NO WEBGL. A locked-down school laptop with hardware acceleration off,
      or an old browser. Three.js throws "Error creating WebGL context" and
      the loading screen used to print exactly that, in red, to a student.

   2. THE GPU IS TAKEN BACK. An iPad that backgrounds the tab, a laptop low
      on memory. The canvas goes blank mid-draw with no explanation. Three.js
      already asks the browser to restore the context; this says what is
      happening while it does, and offers a reload if it never comes back.

   3. A BUG. Any uncaught exception used to leave the panel frozen in
      whatever state it was in, with nothing on screen saying so. Now there
      is a card that says it is the game's fault, offers to carry on or
      reload, and links a prefilled report the learner can choose to send.

   Under ?e2e=1 nothing is drawn — errors are recorded on
   window.__phlebErrors instead — because a card appearing over the canvas
   would turn one real bug into 250 unrelated pointer failures.
   ========================================================================= */
import { reportUrl } from "../version.js";

const CARD_ID = "problemCard";
let current = null;      // the key of whatever the card is showing

function el(tag, attrs = {}, text){
  const n = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
  if(text != null) n.textContent = text;
  return n;
}

/**
 * Shows the one problem card, replacing whatever it showed before.
 * @param {string} key   identifies the problem, so it can be hidden by name
 * @param {{icon?:string, title:string, body:string, actions:Array<{label:string, primary?:boolean, href?:string, run?:()=>void}>}} opts
 */
export function showProblem(key, opts){
  let host = document.getElementById(CARD_ID);
  if(!host){
    host = el("div", { id: CARD_ID, class: "problem-card", role: "alertdialog", "aria-modal": "false", "aria-labelledby": "problemTitle" });
    document.body.appendChild(host);
  }
  host.replaceChildren();
  const head = el("div", { class: "problem-head" });
  head.append(el("span", { class: "problem-icon", "aria-hidden": "true" }, opts.icon || "🩹"),
              el("h3", { id: "problemTitle" }, opts.title));
  const body = el("p", { class: "problem-body" }, opts.body);
  const row = el("div", { class: "problem-actions" });
  opts.actions.forEach(a => {
    let b;
    if(a.href){
      b = el("a", { class: "btn" + (a.primary ? "" : " ghost"), href: a.href, target: "_blank", rel: "noopener" }, a.label);
    }else{
      b = el("button", { class: "btn" + (a.primary ? "" : " ghost"), type: "button" }, a.label);
      b.onclick = () => a.run && a.run();
    }
    row.appendChild(b);
  });
  host.append(head, body, row);
  host.hidden = false;
  current = key;
  const first = row.querySelector("button, a");
  if(first) try{ first.focus({ preventScroll: true }); }catch(_){}
}

/** Hides the card, but only if it is still showing `key` (or any, if omitted). */
export function hideProblem(key){
  const host = document.getElementById(CARD_ID);
  if(!host || (key && current !== key)) return;
  host.hidden = true;
  current = null;
}

const reload = { label: "Reload", primary: true, run: () => location.reload() };

/* ---------- 1. boot failure ------------------------------------------------ */

/**
 * Called when the 3D room could not be created at all. Replaces the loading
 * screen's text, because that is the only thing on screen.
 */
export function showBootFailure(err){
  const msg = String((err && err.message) || err || "");
  const noGL = /webgl|context/i.test(msg);
  const box = document.getElementById("loadingMsg");
  if(!box) return;
  box.replaceChildren();
  if(noGL){
    box.append(
      el("b", {}, "This browser can't draw the 3D room."),
      el("br"),
      document.createTextNode("Tiny Vials needs WebGL. Try turning on hardware acceleration in your browser's settings, updating the browser, or opening the game in a current Chrome, Edge, Firefox or Safari."),
    );
  }else{
    box.append(el("b", {}, "The draw room didn't start."), el("br"),
      document.createTextNode("Reloading usually fixes it. If it keeps happening, please let us know."));
  }
  const row = el("div", { class: "problem-actions" });
  const r = el("button", { class: "btn", type: "button" }, "Reload");
  r.onclick = () => location.reload();
  const rep = el("a", { class: "btn ghost", href: reportUrl({ title: noGL ? "3D room won't start (WebGL)" : "Game won't start", error: msg, where: "loading" }), target: "_blank", rel: "noopener" }, "Report a problem");
  row.append(r, rep);
  box.after(row);
}

/* ---------- 2. the GPU taken back ----------------------------------------- */

export function installContextGuard(canvas){
  if(!canvas) return;
  let timer = 0;
  canvas.addEventListener("webglcontextlost", () => {
    showProblem("context", {
      icon: "🖥️",
      title: "The 3D view paused",
      body: "Your device took the graphics back — this happens when a tab sits in the background or memory runs low. Trying to bring it back now…",
      actions: [ { label: "Wait", run: () => hideProblem("context") }, reload ],
    });
    clearTimeout(timer);
    timer = setTimeout(() => {
      showProblem("context", {
        icon: "🖥️",
        title: "The 3D view didn't come back",
        body: "Reload to carry on. Your coins, rank, stars and room are saved; the patient in the chair will start over.",
        actions: [ reload ],
      });
    }, 6000);
  }, false);
  canvas.addEventListener("webglcontextrestored", () => {
    clearTimeout(timer);
    hideProblem("context");
  }, false);
}

/* ---------- 3. a bug ------------------------------------------------------ */

/** Errors that are noise, not bugs: cross-origin scripts we cannot see into,
 *  and a browser warning that some engines report through window.onerror. */
export function isNoise(text){
  return /^Script error\.?$/i.test(text) || /ResizeObserver loop/i.test(text);
}

/**
 * @param {{ e2e?: boolean, where?: () => string }} [opts]
 */
export function installCrashGuard(opts = {}){
  const seen = new Set();
  let shown = 0;
  const handle = (err, fallback) => {
    const text = String((err && (err.stack || err.message)) || fallback || err || "Unknown error");
    const first = text.split("\n")[0];
    if(isNoise(first)) return;
    (window.__phlebErrors = window.__phlebErrors || []).push(text);
    if(opts.e2e) return;
    // One card per distinct error, and no more than three a session: a bug
    // that fires every frame must not become a card that fires every frame.
    if(seen.has(first) || shown >= 3) return;
    seen.add(first); shown++;
    const where = (() => { try{ return opts.where ? opts.where() : ""; }catch(_){ return ""; } })();
    showProblem("crash", {
      icon: "🩹",
      title: "Something went wrong",
      body: "That's a bug in the game, not something you did. You can try to carry on, or reload — your coins, rank, stars and room are saved; the patient in the chair will start over.",
      actions: [
        { label: "Keep going", run: () => hideProblem("crash") },
        reload,
        { label: "Report it", href: reportUrl({ title: "Bug: " + first.slice(0, 80), error: text, where }) },
      ],
    });
  };
  window.addEventListener("error", e => {
    // Resource failures (an image, a CDN script) arrive here too, with a
    // target that is the element rather than the window. Not bugs.
    if(e && e.target && e.target !== window) return;
    handle(e && e.error, e && e.message);
  });
  window.addEventListener("unhandledrejection", e => handle(e && e.reason));
}
