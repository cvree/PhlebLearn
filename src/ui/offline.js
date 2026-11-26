/* Offline play and "install to home screen".

   The service worker (public/sw.js) is registered only in a production build
   and never under ?e2e=1 — main.js decides the second. A dev server has no
   hashed assets for it to reason about, and a browser test must always see
   the build it was pointed at.

   The install button lives in Settings and stays hidden until the browser
   offers to install (Chrome, Edge, Android). Safari never offers, so Settings
   carries the one-line Share → Add to Home Screen instruction instead. */

let deferredPrompt = null;

export function registerServiceWorker(){
  if(!("serviceWorker" in navigator)) return;
  if(!(import.meta.env && import.meta.env.PROD)) return;
  const url = (import.meta.env.BASE_URL || "/") + "sw.js";
  // After load, so the worker's own install never competes with the room
  // being built.
  const go = () => navigator.serviceWorker.register(url).catch(() => {});
  if(document.readyState === "complete") setTimeout(go, 1500);
  else addEventListener("load", () => setTimeout(go, 1500), { once: true });
}

/** True when running as an installed app rather than in a browser tab. */
export function isInstalled(){
  try{
    return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  }catch(_){ return false; }
}

/**
 * Wires the Settings install button. Safe to call before the button exists;
 * it is looked up whenever the browser's offer arrives.
 */
export function wireInstallButton(){
  const sync = () => {
    const b = document.getElementById("installBtn");
    if(b) b.hidden = !deferredPrompt || isInstalled();
  };
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    sync();
  });
  addEventListener("appinstalled", () => { deferredPrompt = null; sync(); });
  const b = document.getElementById("installBtn");
  if(b) b.onclick = async () => {
    if(!deferredPrompt) return;
    deferredPrompt.prompt();
    try{ await deferredPrompt.userChoice; }catch(_){}
    deferredPrompt = null;
    sync();
  };
  sync();
}
