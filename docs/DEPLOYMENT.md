# Deployment

## GitHub Pages setup

- Repo: `cvree/PhlebLearn`, a **project page** (not a user/org root page), so
  it's served from `https://cvree.github.io/PhlebLearn/` — every path
  underneath that prefix.
- Pages config: legacy build, branch **`gh-pages`**, path `/`. `main` holds
  source only; the built `dist/` output is published to the root of the
  orphan-style `gh-pages` branch. Verify with:

  ```bash
  gh api repos/cvree/PhlebLearn/pages
  ```

## Build

```bash
npm install
npm run build
```

Outputs to `dist/`:
- `dist/index.html`
- `dist/assets/build/*.js` / `*.css` (hashed, cache-busted)
- `dist/assets/audio/`, `dist/assets/models/`, `dist/assets/textures/`,
  `dist/assets/icons/` (copied verbatim from `public/assets/`)
- `dist/phlebshift3dlab.html` (a redirect stub to `./`, preserving the old
  bookmarked URL from before Phase 0 — see `public/phlebshift3dlab.html`)

## The base-path pitfall (read this before touching `vite.config.js`)

`vite.config.js` sets `base: "/PhlebLearn/"` **unconditionally** — not
`command === "build" ? "/PhlebLearn/" : "/"`. That conditional looks
reasonable and is wrong: `vite preview` does not report `command: "build"`
when it re-reads the config, so a conditional base silently makes `vite
preview` serve everything at `/` while `dist/index.html` (built with the
`/PhlebLearn/` prefix baked into every asset URL) requests
`/PhlebLearn/assets/build/...`. The preview server's SPA fallback then
returns `index.html` with a **200 status** for those requests — so a naive
check ("did the page return 200?") passes while the app is actually
completely broken (blank canvas, no JS ever executes). This exact bug shipped
partway through Phase 0 and was only caught by testing the real preview
server, not just `npm run build`'s exit code — see `docs/TESTING.md`.

Local dev gets `/` back via an explicit CLI override instead:
`"dev": "vite --base /"` in `package.json`. `--base` on the command line wins
over the config file, so dev stays at `http://localhost:5173/` for
convenience while build and preview both consistently use `/PhlebLearn/`.

## Verifying before merge

```bash
npm run verify
```

Runs, in order: unit tests → production build → Playwright smoke tests
**against that exact build** via `vite preview`. See `docs/TESTING.md`.

## Publishing to GitHub Pages

The Pages source is the `gh-pages` branch at `/`, so the **built** files live
at the root of `gh-pages` while `main` keeps source only. The workflow:

1. On the feature branch: `npm run verify` passes.
2. Merge to `main` and push.
3. `npm run build`, then publish `dist/*` to the root of `gh-pages`:

   ```bash
   npm run build
   git worktree add ../phleblearn-pages gh-pages
   # replace the tracked files at the worktree root with dist/*, keep .nojekyll
   ```

   (`.github/workflows/ci.yml` now tests every push, but it deliberately
   does not deploy: a prior commit removed an Actions-based Pages deploy in
   favour of this branch-based one, and publishing stays a manual step.)
4. Push `gh-pages`.
5. Poll `gh api repos/cvree/PhlebLearn/pages/builds/latest` until
   `status: "built"`.
6. Load `https://cvree.github.io/PhlebLearn/` in a real browser and confirm
   it works (console clean, canvas renders, Clock In screen appears) — a
   200 response is not sufficient proof, per the base-path pitfall above.

## The service worker (offline play and install)

`public/sw.js` is copied verbatim to `dist/sw.js` and registered by
`src/ui/offline.js` in production builds only, never under `?e2e=1`. It is
written so that **a deploy can never strand a player on an old build**:

- The page itself is fetched **network-first**, so anyone online always gets
  the `index.html` that was just published.
- Hashed files under `assets/build/` are **cache-first**; their names change
  whenever their content does.
- On install the worker precaches `index.html` and every build file it names,
  and after each fresh `index.html` it drops build files the new page no
  longer references.

You do not need to change anything in `sw.js` for an ordinary deploy. Bump
`CACHE` (`tiny-vials-v1` → `-v2`) only if you change the worker's caching
rules themselves; the old cache is deleted on activation.

After publishing, the step-6 check above should include a second load: an
open tab picks up the new build on its next navigation.

## Social card and icons

`public/assets/social-card.png` (1200×630, the `og:image`) and the PNG icons
in `public/assets/icons/` are committed files. The `og:image` URL in
`index.html` is absolute (`https://cvree.github.io/PhlebLearn/…`), as link
unfurlers require; update it if the site ever moves.

