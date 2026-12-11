# Food tests (GCE O Level Biology): specification

Status: v1.0 built. Decisions: two unknown foods (A and B), the four standard tests, one
biuret reagent (not NaOH then CuSO₄), the learner records what they see and what it means,
repeats are optional. The French terms are to be checked by a teacher (francophone syllabuses
often use Fehling’s solution where GCE uses Benedict’s).

## 1. Learning goals

A learner who finishes the experiment can:

1. Carry out the four food tests: iodine (starch), Benedict’s heated in a water bath (reducing
   sugar), biuret (protein), and the ethanol emulsion test (fat).
2. Describe what they see in the words of a GCE answer (“blue-black”, “brick red”, “milky white
   emulsion”, “stays blue”).
3. Draw the right conclusion from each observation, and tell an observation from a conclusion.
4. Explain why technique matters: Benedict’s must be heated, for long enough; the fat must be
   shaken with the ethanol before the water goes in; one clean tube per test.

## 2. The experiment, as in a GCE paper

> **A** and **B** are solutions of two foods. Carry out the following tests on each and record
> your observations and conclusions in a table.

The foods are random (two different ones from: glucose, starch, egg white, milk, vegetable oil,
sucrose, onion juice, groundnut paste, potato extract), so learners cannot copy each other.
Sucrose is there on purpose: a sugar that is not a reducing sugar.

## 3. What the learner does

All by hand on the bench (each also has a button in the closed “Keyboard controls” group):

- Drag a dropper from its bottle on the shelf over a tube in the rack; press it to squeeze
  1 cm³ (iodine: 2 drops). The rack is split into one tall column per tube, so the dropper is
  aimed by its column alone.
- Press a tube to shake it. Drag a tube into the water bath (its timer shows how long), back to
  the rack, or onto the waste beaker to empty and wash it. The bench is split into three tall
  drop zones: rack, bath, beaker.
- The step card gives the procedure of the test being done, one step at a time: choose a test,
  put 2 cm³ of the food in a clean tube, add the reagent (and heat / shake), then record: first
  what is seen, then what it means. Doing a test on the bench without choosing it first makes it
  the card’s test.

## 4. Technique the sim lets go wrong (model.js `mistakes`)

| Mistake | What it does |
|---|---|
| Benedict’s not heated | stays blue: reducing sugar wrongly “absent” |
| Heated too short (< 90 s of lab time) | the colour has not finished (green instead of brick red) |
| Fat not shaken with the ethanol | hardly any emulsion: fat wrongly “absent” |
| Water before the ethanol | weak emulsion |
| Both foods in one tube | the result is for a mixture |
| Two test reagents in one tube | no meaningful colour |
| Very little food solution | weak result |

## 5. Checking and review

“Check my results” looks at three things per row: the colour written is what the tube showed;
the conclusion follows from that colour; the conclusion is true of the food. Each wrong row gets
a reason in the review (misread, wrong reasoning, or the test not done properly, with the
technique mistakes found in that tube) and an optional “Repeat this test”. Once all eight are
recorded and checked, the foods are revealed.

## 6. Modular parts

New components: `glassware/test-tube`, `fittings/test-tube-rack`, `fittings/water-bath`
(with its timer), `materials/food-reagents` (the colours). New tokens for the test colours, the
rack and the hot plate. Reused: `reagent-bottle`, `dropper`, `beaker`, `water` (and its sounds).

## 7. Teacher parameters

`foods=milk,glucose` (fixes A and B), `seed=12` (a class gets the same foods), `locked=1`.

## 8. Later

- NaOH then copper(II) sulfate as two bottles for the biuret test (too much CuSO₄ hides the violet);
- semi-quantitative Benedict’s (compare the colours of several sugar solutions);
- the non-reducing sugar test (boil with acid, neutralise, then Benedict’s).
