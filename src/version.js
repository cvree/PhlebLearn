/* The build's own name for itself, stamped in by vite.config.js's `define`.

   A leaf with no imports. Under `node --test` there is no Vite, so the
   identifiers are undefined and this reads "dev" rather than throwing — which
   is why it is a `typeof` check and not a bare reference.

   It exists for one reason: when a learner reports a problem, the first
   question is which build they were on, and they cannot be expected to know. */
/* global __APP_VERSION__, __APP_COMMIT__ */
export const APP_VERSION = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "dev";
export const APP_COMMIT = typeof __APP_COMMIT__ !== "undefined" ? __APP_COMMIT__ : "";
export const APP_BUILD = APP_COMMIT ? `${APP_VERSION} (${APP_COMMIT})` : APP_VERSION;

/** Where a "Report a problem" link goes. A public issue form, opened in a new
 *  tab for the learner to read and submit themselves — nothing is ever sent
 *  automatically, and nothing about the learner is put in it. */
export const ISSUES_URL = "https://github.com/cvree/PhlebLearn/issues/new";

/**
 * A prefilled issue link. The body carries only what a bug report needs: the
 * build, the browser, which screen, and the error text if there was one.
 * @param {{title?:string, error?:string, where?:string}} [info]
 */
export function reportUrl(info = {}){
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const lines = [
    "**What happened?**",
    "",
    "<!-- What were you doing, and what did you expect? -->",
    "",
    "---",
    `Build: ${APP_BUILD}`,
    `Browser: ${ua}`,
    info.where ? `Screen: ${info.where}` : "",
    info.error ? "\nError:\n```\n" + String(info.error).slice(0, 1500) + "\n```" : "",
  ].filter(l => l !== "");
  const q = new URLSearchParams({ title: info.title || "Problem report", body: lines.join("\n") });
  return `${ISSUES_URL}?${q.toString()}`;
}
