/* Tiny Vials service worker — makes the game work offline after one visit,
   and lets it be installed to a home screen.

   Three rules, chosen so a deploy can never leave a player on a stale build:

   - THE PAGE ITSELF (navigations) is network-first. Online, you always get
     the index.html that was just deployed; offline, you get the last one.
   - HASHED BUILD FILES (assets/build/*) are cache-first. Their names change
     whenever their content does, so a cached copy is never wrong.
   - EVERYTHING ELSE same-origin is stale-while-revalidate: served from the
     cache at once, refreshed in the background.

   Cross-origin requests (the optional GSAP/Lenis decoration) and ranged
   requests (the lobby music streams in ranges, which the Cache API cannot
   store) pass straight through. Offline, the game simply has no tweens and
   no music, which is how it already behaves when a CDN is blocked.

   Registered by src/ui/offline.js, never under ?e2e=1. */
const CACHE = "tiny-vials-v1";
/* Some servers (vite preview, and any CDN in front of Pages) send
   `Vary: Origin`, and Vite marks the built script and stylesheet tags
   `crossorigin`, so the page's own requests carry an Origin header the
   precache did not. Nothing this game serves varies by origin. */
const MATCH = { ignoreVary: true };
const BUILD = "/assets/build/";

/** Every build file index.html names (entry JS, CSS, modulepreloads). */
function buildFilesIn(html){
  const out = new Set();
  for (const m of html.matchAll(/assets\/build\/[^"'\s)]+/g)) out.add(m[0]);
  return out;
}

self.addEventListener("install", (event) => {
  // Precache the shell AND the build it names. The first visit downloaded
  // those files before this worker existed, so nothing passed through it to
  // be cached — without this, the second visit offline would get a page with
  // no scripts.
  event.waitUntil((async () => {
    try {
      const c = await caches.open(CACHE);
      const res = await fetch("./", { cache: "no-cache" });
      if (!res.ok) return;
      await c.put("./", res.clone());
      const html = await res.text();
      // relative to the worker's scope, which is the game's base path
      const files = [...buildFilesIn(html)].map((f) => "./" + f);
      await c.addAll([...files, "./manifest.webmanifest", "./assets/icons/icon-192.png", "./assets/icons/apple-touch-icon.png"]);
    } catch (_) { /* a failed precache just means no offline yet */ }
  })());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("tiny-vials-") && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

/** After a fresh index.html arrives, drop build files it no longer names, so
 *  the cache holds one build rather than every build ever deployed. */
async function pruneBuild(html){
  const wanted = buildFilesIn(html);
  if (!wanted.size) return;
  const c = await caches.open(CACHE);
  for (const req of await c.keys()) {
    const at = req.url.indexOf(BUILD);
    if (at < 0) continue;
    const rel = req.url.slice(at + 1);
    // Only the entry files are named in index.html. A lazily-imported chunk
    // is not, so .js chunks other than entries are kept rather than guessed at.
    if (!wanted.has(rel) && (/\.css$/.test(rel) || /\/(index|three)-[^/]+\.js$/.test(rel))) await c.delete(req);
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.search.includes("e2e=1")) return;

  if (req.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        if (fresh.ok) {
          const copy = fresh.clone();
          event.waitUntil((async () => {
            const c = await caches.open(CACHE);
            await c.put("./", copy.clone());
            await pruneBuild(await copy.text());
          })());
        }
        return fresh;
      } catch (_) {
        const c = await caches.open(CACHE);
        return (await c.match("./", MATCH)) || (await c.match(req, MATCH)) || Response.error();
      }
    })());
    return;
  }

  if (url.pathname.includes(BUILD)) {
    event.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req, MATCH);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) event.waitUntil(c.put(req, res.clone()));
      return res;
    })());
    return;
  }

  event.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, MATCH);
    const net = fetch(req).then((res) => {
      if (res.ok && res.type === "basic") c.put(req, res.clone());
      return res;
    }).catch(() => hit || Response.error());
    if (hit) { event.waitUntil(net); return hit; }
    return net;
  })());
});
