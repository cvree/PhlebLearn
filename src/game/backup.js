/* =========================================================================
   PROGRESS BACKUP — a save that can leave the browser it was made in.

   The whole save lives in one localStorage key. That is right for a game
   with no accounts, and wrong for the place this one is most likely to be
   played: a classroom or library computer that wipes its browser every
   night, or a student who starts on a school laptop and carries on at home
   on an iPad. Without this, every one of them starts at Fresh Gloves every
   time.

   So the save can be written to a small file and read back. Pure — no DOM,
   no storage — so the parse rules can be tested without a browser; the
   Settings overlay does the downloading and file-picking.
   ========================================================================= */

export const BACKUP_APP = "tiny-vials";
export const BACKUP_FORMAT = 1;

/**
 * The file's contents for a save.
 * @param {object} save   the live save (SS)
 * @param {{version?:string, now?:number}} [meta]
 */
export function makeBackup(save, meta = {}){
  return JSON.stringify({
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    exportedAt: new Date(meta.now || Date.now()).toISOString(),
    version: meta.version || "",
    save,
  }, null, 1);
}

/** "tiny-vials-progress-2026-11-26.json" */
export function backupFileName(now = Date.now()){
  return `tiny-vials-progress-${new Date(now).toISOString().slice(0, 10)}.json`;
}

function looksLikeSave(o){
  return !!o && typeof o === "object" && !Array.isArray(o)
    && typeof o.xp === "number" && typeof o.coins === "number"
    && Number.isFinite(o.xp) && Number.isFinite(o.coins);
}

/**
 * Reads a backup file back into a save, laid over a fresh default so a file
 * from an older build gains any fields added since. Throws an Error whose
 * message is fit to show a learner as-is.
 *
 * Accepts the bare save object too, which is what a learner gets if they
 * copied the localStorage value by hand.
 *
 * @param {string} text
 * @param {() => object} defaults   gameState's defaultSS
 */
export function readBackup(text, defaults){
  let data;
  try{ data = JSON.parse(String(text || "")); }
  catch(_){ throw new Error("That file isn't a Tiny Vials backup — it couldn't be read."); }

  let save = null;
  if(data && data.app === BACKUP_APP){
    if(typeof data.format === "number" && data.format > BACKUP_FORMAT){
      throw new Error("That backup was made by a newer version of Tiny Vials. Reload the game to update, then try again.");
    }
    save = data.save;
  }else if(looksLikeSave(data)){
    save = data;
  }
  if(!looksLikeSave(save)){
    throw new Error("That file isn't a Tiny Vials backup.");
  }
  // Never negative, never fractional: a hand-edited file must not be able to
  // put the economy into a state the game itself cannot produce.
  const clean = Object.assign(defaults(), save);
  clean.xp = Math.max(0, Math.floor(clean.xp));
  clean.coins = Math.max(0, Math.floor(clean.coins));
  if(typeof clean.earned === "number") clean.earned = Math.max(0, Math.floor(clean.earned));
  return clean;
}

/** One line for the confirm dialog: what the file holds. */
export function describeSave(save){
  const shifts = save.shifts || 0;
  return `${save.xp} XP, ${save.coins} coins, ${shifts} shift${shifts === 1 ? "" : "s"} played`;
}
