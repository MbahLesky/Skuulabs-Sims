# Acid–base titration (GCE O Level Chemistry): specification

Status: v1.1 built (hands-on steps and real mistakes). Decisions: the learner chooses the indicator; the learner types the
readings; the French terms are to be checked by a teacher.

Changes from the draft, made while building:
- v1.1: every step is done by hand on the bench (drag the funnel, tip the FA 1 bottle over it,
  dip the pipette and work the filler with a lens on the mark, tap the dropper, drag the flask
  onto the tile, circle it to swirl, drag the eye level with the meniscus). Each has a panel
  control too, for the keyboard. The "Next:" hint gives the procedure, never the technique.
- v1.1: careless technique is allowed and changes the titre (model.js `TECHNIQUE`): burette
  not rinsed with FA 1, pipette not rinsed with FA 2, flask rinsed with FA 2, pipette off the
  mark, air left in the jet, funnel left in (it drips), eye not level (parallax in the lens).
  Once the calculation is right, a technique review compares the answer with the label and
  asks which mistakes explain the difference, then shows what happened in each titration.
- The burette is filled by the learner (no random initial reading); before titrating, the
  waste beaker stands under it to run off the air and bring the level to or below 0.00.
- The results table has one ROW per titration (Rough, 1, 2, 3), not one column: it fits the
  narrow panel. The readings are the same as on a GCE answer paper.
- The flask is drawn as a 100 cm³ conical flask, so 25 cm³ is deep enough to show its colour.
- A coloured solution is water with a tint (`water.fill`'s `tint`), not a separate
  `materials/solution` component. The stand is `fittings/retort-stand`, the tile `fittings/white-tile`.
- Each titration starts with a clean flask, washed with water and rinsed again by the learner.
- An overshot ACCURATE titration must be repeated; an overshot rough one is fine (that is its job).

## 1. Learning goals

A learner who finishes the experiment can:

1. Fill and read a burette correctly: bottom of the meniscus, to the nearest 0.05 cm³.
2. Use a pipette to measure exactly 25.0 cm³ into a conical flask.
3. Add an indicator and recognise the end point (the first permanent colour change).
4. Do a rough titration first, then accurate ones, slowing to drop by drop near the end point.
5. Fill in the GCE results table (final reading, initial reading, volume used) and choose concordant titres (within 0.10 cm³).
6. Work out the concentration of an unknown solution from the mean titre and the equation (moles, mole ratio, mol/dm³ and g/dm³).

## 2. The experiment, as in a GCE paper

> **FA 1** is a solution of hydrochloric acid of unknown concentration.
> **FA 2** is 0.100 mol/dm³ sodium hydroxide.
> Put FA 1 in the burette. Pipette 25.0 cm³ of FA 2 into a conical flask, add 2–3 drops of
> the indicator and titrate. Repeat to obtain consistent results.

The sim randomises the unknown concentration each time, so every learner gets their own titre and cannot copy another's.

### Reactions (v1)

| Burette (FA 1) | Flask (FA 2) | Ratio acid:base | Indicator |
|---|---|---|---|
| HCl | NaOH | 1 : 1 | phenolphthalein or methyl orange |
| H₂SO₄ | NaOH | 1 : 2 | phenolphthalein or methyl orange |
| HCl | Na₂CO₃ | 2 : 1 | methyl orange |

Choosing the wrong indicator for Na₂CO₃ (phenolphthalein) gives a blurred, early end point, as in the real lab. This is a teaching point.

## 3. What the learner does (steps)

1. **Burette:** fill it with FA 1 from a beaker through a funnel. Remove the funnel. Read the initial reading (it need not be 0.00).
2. **Pipette:** draw FA 2 up past the mark with the pipette filler, adjust to the mark, and run it into the flask.
3. **Indicator:** add 2–3 drops. The flask turns pink (phenolphthalein) or yellow (methyl orange).
4. **White tile:** put the flask on it, so the colour change is easy to see.
5. **Titrate:** open the burette tap by dragging its handle (the same idea as the Density tap). The flow ranges from a fast stream to one drop at a time. A **Swirl** button, or shaking the flask, mixes the solution.
   - Near the end point, a flash of the new colour appears where the drops land and disappears when swirled (real behaviour).
   - At the end point the colour changes for good. One drop too many overshoots, and the learner must start that titration again.
6. **Read the burette** (final reading) with the meniscus lens, and type the readings into the results table. The sim checks them: right to ±0.05 cm³, and written to 2 decimal places.
7. **Repeat:** rough titration first, then accurate ones until two agree within 0.10 cm³.
8. **Calculate:** the learner fills in the steps; a "Show calculation" option shows the worked answer, like Density.

## 4. Screen

Left to right on the bench: the reagent bottles (FA 1, FA 2, indicator), the burette on its stand above the conical flask on a white tile, and the pipette. The results table and the calculation are in the panel. The meniscus lens zooms on the burette when the learner reads it.

On a phone the table goes under the scene, as with Density.

## 5. Modular parts

New components (they only draw, each with its contract and showcase specimens):

| Component | Notes |
|---|---|
| `glassware/burette` | 0–50 cm³ scale **read downwards**, tap reusing the tap's handle helpers |
| `glassware/pipette` | 25.0 cm³ bulb pipette with its mark, plus a filler |
| `glassware/conical-flask` | swirl animation, holds a coloured solution |
| `fittings/stand-and-clamp` | retort stand, burette clamp |
| `apparatus/white-tile` | small, but a real GCE detail |
| `materials/solution` | a liquid with a colour: water's drawing, with a tint. Water stays as it is |
| `materials/indicators` | colour data for each indicator in acid and in alkali, with the colour at mid-change |

Reused: `measurement/meniscus-lens` (extended for downward scales), `glassware/beaker`, the water sounds (`flow`), plus a new `water.sounds.drip`.

Pure functions in `model.js`, with tests:
- moles, mole ratio, end-point volume;
- the colour from the excess of acid or alkali;
- rounding to 0.05 cm³;
- the concordance check (0.10 cm³);
- the calculation steps.

No physics in the components, as before.

## 6. Bilingual terms (to check with a teacher)

burette – burette · pipette – pipette · conical flask – erlenmeyer / fiole conique · indicator – indicateur coloré · end point – point d’équivalence / virage · titre – volume versé · concordant – concordants · rough titration – dosage rapide · phenolphthalein – phénolphtaléine · methyl orange – hélianthine (méthylorange)

## 7. Teacher / experiment parameters

As with Density, through the address or `SKUU_PARAMS`:
- `reaction`, `concentration` (fix the unknown instead of random), `indicator`
- `locked=1`
- `seed` (a whole class gets the same unknown)

## 8. Version 1 vs later

**v1:** the three reactions above, the full procedure, the results table with checking, the calculation, sounds, EN/FR.

**Later:**
- the A Level options: back titration and redox (KMnO₄), and uncertainty;
- a pH curve view;
- a "find the mass of Na₂CO₃ in a sample" question.
