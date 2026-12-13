# Simple pendulum (GCE O Level Physics): specification

Status: v1.0 built. Decisions: g is found from the gradient of T² against l (not from one
length); the learner types l and n, the stopwatch's times are written in for them; T and T²
are worked out from what they typed; at least five lengths (a teacher can ask for more);
repeats are optional. The French terms are to be checked by a teacher.

## 1. Learning goals

A learner who finishes the experiment can:

1. Set up a simple pendulum and measure its length l to the **centre of the bob**.
2. Time a number of complete oscillations and find the period T = t ÷ n.
3. Explain why at least 20 oscillations are timed (reaction time), and why the swing is kept small.
4. Plot T² against l, draw a line of best fit, and find g = 4π² ÷ gradient.
5. Explain why a graph is used: a systematic length error moves the line, not its gradient.

## 2. The experiment, as in a GCE paper

> Set up the pendulum so that l, the distance from the bottom of the split cork to the centre
> of the bob, is about 30 cm. Displace the bob slightly and release it. Measure the time t for
> a number n of complete oscillations. Repeat for l = 40, 50, 60 and 70 cm. Plot a graph of
> T² against l and use its gradient to find g.

## 3. What the learner does

All by hand on the bench (each also has a button in the closed “Keyboard controls” group):

- Drag the bob up or down to pull the thread through the cork (15 to 80 cm). A magnifier
  beside the bob shows the rule's millimetres and the bob's edges: it helps to read, it does
  not read for them.
- Drag the bob, or the thread anywhere along its lower part, sideways and let go: it swings
  (at its real period, damped slowly), and a faint plumb line shows the vertical while it is
  held aside. Only a clearly vertical drag on the bob changes the length. Press it to catch it.
- **Release** (a bench button by the stopwatch) lets the bob go from 8°, a small swing; pressed
  while it swings, it catches it and lets go from 8° again. Easier than a drag on a phone.
- Press the stopwatch: start (always from zero), stop. A stop writes the time into the table.
- **Auto-start** (a toggle by the stopwatch, off at first): when on, letting the bob go (by hand,
  with Release or the keyboard) starts the stopwatch from zero, unless it is already running.
  The learner still stops it. The panel's note says why many oscillations are timed: each press
  is late by the reaction time (about 0.2 s), and over 20 oscillations that error is shared.
- **The counter** shows how many times the bob has passed the middle since the stopwatch
  started (two passes are one oscillation, shown as "= 3½ oscillations"). It keeps its count
  when the stopwatch stops and starts from 0 with a new timing. On a narrow bench it runs along
  the front of the bench; Release and Auto-start stack above the stopwatch.
- Type l (from the rule) and n (as counted) into the table. An optional second timing per
  length is averaged.
- After five lengths, drag the two ends of the line on the graph, then “Find g from my line”.

## 4. Technique the sim lets go wrong (model.js `rowMistakes`)

| Mistake | What it does |
|---|---|
| l measured to the top of the bob | every point moves left by the radius: the line crosses the T² axis above the origin; g unchanged |
| l measured to the bottom of the bob | the same, the other way |
| l misread | a point off the line |
| fewer than 10 oscillations | the learner's own reaction time is a big share of t |
| oscillations miscounted | T is wrong by a whole swing's share |
| let go from more than 15° | T is a little longer than 2π√(l/g) |
| line not a fair best fit (gradient off by more than 6 %) | g is wrong: the review shows the best line, dashed |

## 5. Checking and review

“Find g from my line” works out the gradient of the learner's line and g. The review then
says, for each row, what went wrong and how to do it right, with an optional “Repeat this
length”; and for the graph, whether the line was fair and what a line missing the origin
means. A g close to 9.81 m/s² with mistakes made says so: close is not proof of good technique.

## 6. Modular parts

New components: `fittings/pendulum` (bob, thread, split cork), `measurement/metre-rule`
(also used close up in the magnifier), `measurement/stopwatch` (with its click). New tokens for
the thread, the brass bob, the cork, the rule and the stopwatch. Reused: `retort-stand`.

## 7. Teacher parameters

`readings=6` (lengths needed before the graph, 5 to 8), `locked=1`.

## 8. Later

- A fiducial mark at the centre of the swing (start the timing as the bob passes it);
- a teacher-set g (the Moon, Mars) for a "which planet?" variant;
- the learner types t too, and works out T and T² themselves.
