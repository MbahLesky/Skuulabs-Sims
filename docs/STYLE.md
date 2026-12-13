# Skuulabs sim style guide

Every new experiment follows this guide, so that all sims look, feel and behave the same.
Density and Titration are the reference sims: when this guide is unclear, do what they do.

## 1. What a sim is

- One HTML file per sim, offline, with no network calls. `node build.js --all` builds it into `dist/`.
- A sim lives in `simulations/<subject>/<slug>/`:

  | File | Job |
  |---|---|
  | `sim.config.js` | id (= folder name), EN/FR title, subject and description, version, `parts`, `components` |
  | `model.js` | the science only: pure functions, no drawing, no DOM. Tested in `tests/` |
  | `parts/*.js` | the sim, split by job (state, words, layout, drawing, actions, pointer/dragging, panel…). Joined in the order of `parts`, with `sim.js` last, in one shared scope |
  | `sim.js` | exposes `window.SKUU_SIM = { strings, init, onLang, draw, reset, _debug }` |
  | `SPEC.md` | the syllabus target, the procedure and the mistakes the sim teaches (for bigger sims) |

- The shell (`packages/shell`) gives the page: header, canvas, panel, language and sound buttons,
  the step card, and the passcode lock. A sim never builds its own page chrome.

## 2. Layout

- **Desktop (wider than 860px):** the panel on the left, the bench (the canvas) on the right, all in one screen.
- **Narrow (860px or less):** the bench first, then the panel below; the page scrolls.
- **The panel shows controls and results first.** A sim's task, hints and explanations go in
  the shell's **Instructions** box (`api.instructions`), which is closed at first: the sims are
  placed inside experiment pages that give their own instructions. Order in the panel: controls,
  message, results table (and graph, review), "Keyboard controls", then Instructions.
- **The panel folds away** with the header's panel button, like a sidebar, and the bench takes
  the width. `?panel=closed` (or `SKUU_PARAMS.panel`) starts it closed.
- The bench is the experiment. Keep it uncluttered: equipment only, no text blocks on it except
  the short bench message (§6) and labels that are part of the apparatus (bottle labels, scales).
- Lay out with fractions of the canvas size, and check 1280×800, 390×844 (phone) and a short
  landscape screen (≤520px tall). Nothing may overlap or be cut off at any of them.

## 3. Colours, type and motion: the tokens

- Never write a colour, a font or a duration in a sim. Use `packages/tokens/tokens.js`:
  - `apparatus.*` for anything drawn on the bench (glass, water, metal, indicators…);
  - `interface.*` for the page (text, textMuted, surface, background, border, accent, good, bad, focus, radius, fontStack, fontMono);
  - motion (`fast`…) for animations.
- In CSS they are variables: `--a-…`, `--i-…`, `--m-…`.
- A new colour goes into the tokens first, with a comment saying what it is for.
- Right and wrong are `good` and `bad`, always with words too, never colour alone.

## 4. Controls: compact by default

The shell's styles set the sizes. Don't override them in a sim.

| Control | Mouse | Touch (`pointer: coarse`) |
|---|---|---|
| Button (`.btn`) | 36px high, 0.9rem text | 44px |
| Button in the step card | 32px | 44px |
| Slider | 28px | 44px |
| Checkbox row (`.check`) | 32px, 18px box | 44px |
| Number field (`.field`) | 30px | 40px |

- Group related controls in a `.group` with a short `.group-title`. Put choices side by side in a `.btn-row`.
- A choice of one from several is a row of buttons with `aria-pressed`, not a drop-down.
- Labels are short verbs: "Pour 10 cm³ of FA 1", not "Click here to pour".
- Every control has a tooltip (`title`) saying what it does and how to do the same on the bench.

## 5. The step card (only for sims with a procedure)

- Use it when the experiment is a **procedure with an order** (titration, preparing a solution…).
  A free exploration (density) has no steps and leaves the card hidden.
- The shell gives `api.step`, a hidden element over the top-left corner of the bench
  (add the class `right` to use the top-right corner if that one is free). On narrow screens
  it becomes a strip under the bench.
- It shows **one step at a time**: a small kicker (e.g. "Titration: rough"), the step as a title
  ("Fill the burette with FA 1"), and one or two lines saying **how to do it on the bench**
  ("Put the funnel in the top of the burette. Then drag the FA 1 bottle over it and tip it to pour.").
- **Buttons in the card are for choices and declarations only:** what to rinse with, "End point
  reached", "Next titration". Anything the hand does in the lab (pour, pipette, add a drop, move
  the flask) is done on the bench, never by a button in the card.
- When the step changes, add the class `pop` again so the card pops in, and move the focus to
  the new step's first control if the learner was using the card with the keyboard.
- The card gives the **procedure, never the technique**. It says "Fill the burette with FA 1";
  it never says "take the funnel out" or "remove the air bubble". Getting those right is what
  the sim assesses.
- Fine controls the learner can use at any time (the tap, zoom, eye height) stay in the panel.
- The bench actions also exist as buttons, for keyboard and screen-reader users, in a
  **"Keyboard controls"** group (`<details class="group">`) that is **closed by default**, so the
  experiment is done by hand, not by clicking through buttons.

## 6. Feedback

- **Bench message:** short (one sentence), drawn on the front of the bench, shown for about
  6 seconds. It is used for refusals ("Add the indicator first.") and for what just happened.
  The same text goes to the panel's `.message` (with `aria-live`) for screen readers.
- Refuse an impossible action with a reason; let a possible but wrong action happen, and
  count it as a mistake.
- **Mistakes are taught after, not during.** Record each technique mistake; at the end, the
  review says what went wrong, what it did to the result, and how to do it right. A result
  close to the true value is not proof of good technique: say so when mistakes were made.
- Numbers the learner types are checked with the same rounding the syllabus uses (e.g. burette
  readings to 0.05 cm³).

## 7. The bench: drawing and dragging

- Draw equipment with the components in `packages/lab-components` (`draw(ctx, box, props)` and
  `layout`). A new piece of equipment becomes a component, in the right folder, listed in
  `components` of the sim's config, and shown in the showcase.
- Everything that can be moved in the lab can be dragged on the bench. A press does what the
  hand would do (squeeze the filler, swirl the flask, turn the tap's handle).
- Every bench action also has a button in the closed "Keyboard controls" group (§5), for the
  keyboard and screen readers.
- Show the real thing: a meniscus, parallax, air in the jet, a colour change that fades back
  if not swirled. Zoom lenses help to read; they never read for the learner.

## 8. Words: English and French

- All text lives in `words.js` (`strings.en`, `strings.fr`), with the same keys in both.
  No text in drawing or panel code.
- Use `{name}` placeholders and the sim's `fill()`; never join sentences from pieces.
- Use the syllabus's words (GCE: "titre", "end point", "FA 1"). French follows the French
  syllabus, not a word-for-word translation.
- Check no key is missing: no `snake_case` word or `{placeholder}` may show on screen.

## 9. Sound

- Sounds belong to what makes them (`water.sounds.splash`, `massBalance.sounds.beep`), in the
  component, not in the sim. They are short and quiet, and respect the sound button.

## 10. Accessibility

- Every button and input has an accessible name. Sliders have `aria-valuetext` in words.
- The canvas has a text description of the scene, kept up to date (what a sighted learner sees).
- Everything can be done with the keyboard. The focus ring uses `interface.focus`.
- Respect `prefers-reduced-motion`.

## 11. Before a pull request

- [ ] `node build.js --all` builds with no warnings except the passcode one (local builds).
- [ ] The model tests pass (`node simulations/<subject>/<slug>/tests/*.test.js`).
- [ ] A browser run: a whole procedure done by hand on the bench, and once with the controls only.
- [ ] No overlap at 1280×800, 390×844 and a short landscape screen.
- [ ] French: every text switches, no missing key.
- [ ] Every control has a name and a tooltip; the scene description makes sense.
- [ ] Screenshots shown and approved before the commit.
