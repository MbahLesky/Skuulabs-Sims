# Osmosis in potato strips (GCE O Level Biology): specification

Status: v1.0 built. Decisions: five sucrose solutions (0, 0.2, 0.4, 0.6, 0.8 mol/dm³) in
test tubes, one strip in each; the strips are blotted and weighed before and after 30 minutes;
the sim works out the percentage change from the masses the learner types and plots it; the
learner reads where the line crosses 0 % and answers two questions. Repeats are optional.
The French terms are to be checked by a teacher.

## 1. Learning goals

A learner who finishes the experiment can:

1. Blot a strip of potato, weigh it on a balance and record the mass to 0.01 g.
2. Leave strips in sucrose solutions of different concentrations for the same time, then blot
   and weigh them again.
3. Work out (and read) the percentage change in mass, and say why a percentage is used.
4. Plot it against the concentration and find where it crosses 0 %: the solution with the same
   water potential as the cells.
5. Explain it by osmosis: water moves from a higher to a lower water potential through the
   partially permeable membranes, into the cells from a weak solution and out into a strong one.

## 2. The experiment

> Cut five strips of potato of the same size. Blot each one dry, weigh it and record its mass.
> Place one strip in each of the sucrose solutions, 0.0 to 0.8 mol/dm³, and leave them for
> 30 minutes. Remove each strip, blot it dry and weigh it again. Calculate the percentage
> change in mass, plot it against the concentration and find the concentration at which there
> is no change in mass.

## 3. What the learner does

All by hand on the bench (each also has a button in the closed "Keyboard controls" group):

- Drag a strip from the white tile onto the paper towel (it is blotted), onto the balance (it
  is weighed: the balance shows 0.01 g) and into a tube. Out of a tube the same way. Used
  strips go in the waste beaker. The tile gets more strips when it runs out.
- Type each mass in the table (the sim never types it). The percentage change is worked out.
- The stopwatch starts by itself when the first strip goes into a solution and runs in real
  time while any strip is in a solution; the strips soak as it runs. The Wait buttons (5, 10,
  30 min) jump ahead, with the stopwatch counting on quickly. It stops when no strip is left in
  a solution. Pressing it says how it works.
- Refused, with the reason: two strips on the balance or in a tube, a used strip back on the
  tile, a third strip on the towel, a strip moved from one solution to another.

## 4. Model

The potato (from `?seed=`, otherwise new each visit) matches 0.26 to 0.36 mol/dm³ sucrose.
A strip heads for a change of 0.30·tanh((c_eq − c)/0.45) of its mass (plus its own ±1.2 %),
with a time constant of 8 min (97 % after 30 min). A fresh strip has 0.04 g of sap on it; a
strip out of a solution 0.15 g; blotting takes it all off. Strips weigh 1.80 to 2.60 g.
In strong solutions the strips go soft: they droop when held and lean in the tube.

## 5. Feedback (taught, never forced)

The review names each slip and why it matters, with an optional "Repeat this concentration":
weighed without blotting (before or after), a mass that matches no reading of that strip
(misread or typed in the wrong row), a strip never weighed, a strip out before 25 minutes. The
crossing is checked against the learner's own points (±0.05 mol/dm³), and the potato's true
value is given. The two questions (why the mass changes; why a percentage) are chosen from
buttons and can be changed. A strip thrown away before its final weighing, or a row with no
mass at start, gets a "Start this concentration again" in the card.

## 6. Settings

`?seed=n` (the same potato every time), `?locked=1`. Instructions sit in the shell's closed
Instructions box; controls and the results table come first in the panel.

## 7. Sounds

All from the shared sounds, played in `parts/sounds.js`: a strip put down pats (softer on
paper), blotting rustles the paper towel, the balance beeps when a strip settles on it, a strip
into a tube touches the glass and splashes, a strip out of a tube drips, into the waste it pats
the glass, the stopwatch clicks as a wait starts and ends (and when pressed). A strip let go of
where it cannot go goes back with a pat. The header's sound button turns them all off.
