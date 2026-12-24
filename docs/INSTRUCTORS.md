# Tiny Vials for instructors

A guide for anyone putting this in front of a class: what it is, what it
grades, how to run a session, and what it will not do.

**Play it:** https://cvree.github.io/PhlebLearn/ — free, in the browser, no
accounts.

---

## What it is

A 3D venipuncture practical. The learner performs the draw rather than
answering questions about it: they identify the patient out loud, prepare
the cart, tie and tension a tourniquet, find the vein by touch, clean,
assemble, insert at an angle measured in degrees, fill tubes in order of
draw, withdraw, engage the safety, hold pressure and invert. Every grade
comes from something they physically did, measured in real units (seconds
of tourniquet time, degrees of entry, millilitres per tube, grams of
pressure held).

Two procedures: a straight needle at the antecubital fossa, and a butterfly
on the back of the hand. Complications (hematoma, blown vein, collapse,
nerve contact, arterial puncture, vasovagal response) arise from what the
learner did, and the lab accepts or rejects each tube with a stated reason.

## Two modes

| | Learn | Play |
|---|---|---|
| During the draw | One live line of coaching per step; will not advance until the step is right | Nothing: no hints, no verdicts, no step counter |
| Patients per session | 3 | 6 |
| At the end | Debrief and a compact rubric summary | Debrief and the full practical report, with replay |
| Use it for | First contact, remediation | Assessment practice |

A sensible first session is one Learn round, followed by Play once learners can finish a Learn draw without the coach
stopping them.

## Study: the written questions

Study is open to every learner from the clock-in screen, in any order with
the draws. It has 99 multiple-choice questions in ten topics with an
explanation for each, an order of draw drill, a tube guide, and a timed
30-question practice exam. Missed questions return in the next set; a
question counts as learned after a right answer on two different days.

The questions follow common US practice (CLSI order of draw). **They have not
been reviewed by a clinical educator. Read them against your own program
before you assign them.** They live in `src/study/cards.js`, one short entry
each: `q`, `options` (the right answer first; the app shuffles them) and `why`.

## The practical report (Play)

Seven rubric rows, each scored 0–4:

1. Introduction and identification
2. Patient preparation (tourniquet, palpation, antisepsis)
3. Equipment and supplies (work-area prep, assembly, uncapping)
4. Venipuncture technique (insertion, collection, withdrawal, winged set)
5. Post-draw protocol (withdrawal, pressure and bandage, inversion)
6. Complication recognition and response
7. Specimen integrity

Bands: 4 Excellent (90+), 3 Proficient (78+), 2 Developing (60+),
1 Beginning (35+), 0 Not performed. A 4 also has to clear explicit gates,
such as sequence and tolerances, so a technically completed step is not
automatically Excellent.

**Pass:** 80% overall, no row below 2, and no automatic-failure event.
There are twelve automatic failures by default: hand-recapping, sharps to
normal waste, an unshielded sharp carried or set down, a tube for another
patient staged, fewer than two identifiers, a winged set carried by its
tubing, infiltration missed or ignored, a complication never acted on or
carried on through, and blind probing.

The report also lists specimen results, patient outcomes, the strongest
actions, a practice plan in which every entry cites a measurement, and a
replay of the attempt.

**Handing it in:** at the bottom of the report, *🖨️ Print or save as PDF*
produces a clean sheet with a blank line for the learner's name, the date,
the simulated patient, the procedure and the build number. The game never
asks for or stores a name.

## Using your programme's own rubric

Every threshold above is a **documented default**, our choice rather than
any programme's published policy. All of it lives in one data file,
[`src/venipuncture/rubric/policy.js`](../src/venipuncture/rubric/policy.js),
including the bands, pass mark, excellence gates, and which events are
automatic failures. To grade against your own:

1. Fork the repository.
2. Edit `policy.js` (it is commented line by line; no other file holds a
   grading number).
3. `npm install && npm run verify`. The unit tests check that every field
   your policy names really exists on the measurements, so a typo fails
   loudly instead of silently blocking every Excellent.
4. Publish your fork to GitHub Pages (see [DEPLOYMENT.md](DEPLOYMENT.md)).

If you would like your programme's policy supported upstream, open an issue
with it.

## Before the first class

- **Try it on the actual machines.** It needs WebGL, which is on in every
  current browser but can be switched off on managed laptops (look for
  "hardware acceleration" in browser settings). If it is off, the game says
  so on the loading screen instead of failing silently.
- **Network filters are fine.** The game needs no third-party service to run.
  It loads from GitHub Pages only.
- **Offline after one visit.** Once a device has opened the game it starts
  without a connection, and it can be installed: *Share → Add to Home
  Screen* on iPad, or *Install* in Chrome/Edge (also offered in Settings).
- **Tablets work best.** Touch suits the hand interactions. Laptops with a
  trackpad or mouse work too. A phone works, but the panel takes up a lot
  of the screen.
- **Accessibility:** every 3D step has a *Use controls* alternative that is
  graded identically, and Settings has a global Buttons mode, left-handed
  mode, reduced motion and keyboard access (Esc opens Settings).

## Progress, privacy and shared computers

- Progress (XP, coins, rank, stars, per-mode bests) is stored **only in that
  browser**. There are no accounts and no analytics, and nothing about the
  learner leaves the device.
- On a shared or wiped-nightly computer, learners should use **Settings →
  Your progress → Save backup** before leaving and **Load backup** next
  time. The same file moves progress between devices.
- **Start over** in the same place clears everything on that device.

## What it is not

- **Not certification.** It is a study simulation. Real blood collection
  needs approved training, supervised clinical practice and your employer's
  policy, and the game says so on every screen.
- **Placeholder 3D art.** The objects are simple shapes built in code;
  licensed models are planned (see `docs/ASSET_MANIFEST.md`). Labels,
  colours and positions are correct, and the graphics are not
  photorealistic.
- **No instructor dashboard yet.** Results live on the learner's device and
  in the printed report. There is no cohort view.
- **Not validated in a study yet.** If you would like to run one (for example
  pre/post knowledge tests plus an OSCE-style checklist against video
  instruction), please get in touch through the issue tracker.

## Problems and feedback

*Settings → Report a problem or send feedback* opens a pre-filled GitHub
issue with the build number and browser. If the game hits a bug, the card
that appears has a *Report it* link that includes the error. Nothing is
ever sent automatically.
