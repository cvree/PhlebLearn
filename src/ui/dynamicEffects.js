/* Progressive-enhancement wiring for the CDN-loaded GSAP/Lenis libraries:
   click sparks on tap and smooth-scroll on the long overlay cards. Every one of
   these is optional — the game runs fine with plain CSS animations if a
   CDN is blocked. */
import { REDUCED } from "../game/gameState.js";
import { clickSpark } from "./notifications.js";

export function initReactBits(){
  document.addEventListener("pointerdown",(e)=>{
    if(REDUCED) return;
    const t=e.target;
    if(t.closest && t.closest(".btn,.opt,.chk,.scorecell,.badgechip,.floatbtn,.vp-tap,.vp-vein,.sb-tile,.shop-tags button")){
      clickSpark(e.clientX,e.clientY, t.closest(".opt.bad,.btn.gold")?18: t.closest(".btn.mint,.opt.good")?150:265);
    }
  },{passive:true});
}

export function initLenis(){
  if(REDUCED || !window.Lenis) return;
  const targets=[document.querySelector(".shop-card"),document.querySelector(".sticker-card")].filter(Boolean);
  window.__lenisList=[];
  targets.forEach(node=>{
    try{
      const l=new window.Lenis({ wrapper:node, content:node.firstElementChild||node, duration:0.9,
        smoothWheel:true, syncTouch:true, easing:(t)=>Math.min(1,1.001-Math.pow(2,-10*t)) });
      window.__lenisList.push(l);
      function raf(t){ l.raf(t); requestAnimationFrame(raf); }
      requestAnimationFrame(raf);
    }catch(e){}
  });
}

/* The two decoration libraries, fetched AFTER the room is up.

   They used to be `<script defer>` tags in index.html. Deferred scripts run
   before the deferred module, so the game itself waited on two third-party
   CDNs it does not need — and a school network that blocks jsdelivr (common)
   held the loading screen for however long the connection took to give up.
   Now nothing stands between the player and the first frame, and offline play
   simply has no tweens. FX.gsap reads window.gsap on every call, so GSAP
   arriving a second late just means the animations start a second late.

   Vanta is gone rather than deferred: its only job was a backdrop behind the
   loading screen, and it could not start until the whole bundle had loaded,
   by which point boot tore it down ~60ms later. Nobody ever saw it. */
const OPTIONAL_LIBS = [
  { src: "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js", ready: () => !!window.gsap },
  { src: "https://cdn.jsdelivr.net/npm/@studio-freight/lenis@1.0.42/dist/lenis.min.js", ready: () => !!window.Lenis, then: initLenis },
];

export function loadOptionalLibs(){
  if(REDUCED) return;
  if(typeof navigator !== "undefined" && navigator.onLine === false) return;
  const go = () => OPTIONAL_LIBS.forEach(lib => {
    if(lib.ready()){ if(lib.then) lib.then(); return; }
    const el = document.createElement("script");
    el.src = lib.src; el.async = true; el.crossOrigin = "anonymous";
    el.onload = () => { try{ if(lib.then) lib.then(); }catch(_){} };
    el.onerror = () => el.remove();
    document.head.appendChild(el);
  });
  if("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 2500 });
  else setTimeout(go, 800);
}
