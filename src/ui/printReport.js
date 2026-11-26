/* =========================================================================
   PRINT OR SAVE THE PRACTICAL REPORT.

   A practical that only exists on the screen it was taken on cannot be
   handed in. The report is already pure data rendered to HTML
   (rubric/rubricReport.js → ui/reportView.js), so printing it is a matter
   of putting that HTML on a clean sheet with the facts an instructor needs
   at the top — and a line for the learner's name, because the game never
   asks for one and never stores one.

   "Save as PDF" is the browser's own print destination on every platform,
   which is why there is no PDF library here.
   ========================================================================= */
import { APP_BUILD } from "../version.js";

function esc(s){ return String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c])); }

/**
 * @param {HTMLElement} source   the element holding the rendered report
 * @param {{patient?:string, procedure?:string, mode?:string}} [meta]
 */
export function printReport(source, meta = {}){
  if(!source) return;
  let sheet = document.getElementById("printSheet");
  if(!sheet){
    sheet = document.createElement("div");
    sheet.id = "printSheet";
    document.body.appendChild(sheet);
  }
  const when = new Date().toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" });
  sheet.innerHTML = `
    <header class="ps-head">
      <div class="ps-brand">🩸 Tiny Vials — practical report</div>
      <table class="ps-meta">
        <tr><th>Learner</th><td class="ps-blank"></td><th>Date</th><td>${esc(when)}</td></tr>
        <tr><th>Patient (simulated)</th><td>${esc(meta.patient || "—")}</td><th>Mode</th><td>${esc(meta.mode || "Play")}</td></tr>
        <tr><th>Procedure</th><td>${esc(meta.procedure || "—")}</td><th>Build</th><td>${esc(APP_BUILD)}</td></tr>
      </table>
    </header>
    <div class="ps-body">${source.innerHTML}</div>
    <footer class="ps-foot">Study simulation only. Grading thresholds are documented defaults
      (src/venipuncture/rubric/policy.js), not any programme's published policy, and this
      report does not certify competence.</footer>`;
  // The replay and evidence are folded on screen; on paper they are the point.
  sheet.querySelectorAll("details").forEach(d => d.setAttribute("open", ""));
  sheet.querySelectorAll("button").forEach(b => b.remove());
  document.body.classList.add("printing");
  const done = () => { document.body.classList.remove("printing"); removeEventListener("afterprint", done); };
  addEventListener("afterprint", done);
  try{ window.print(); }catch(_){ done(); }
}
