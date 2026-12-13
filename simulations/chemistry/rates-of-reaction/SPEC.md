# Rates of reaction: temperature (GCE O Level Chemistry): specification

Status: v1.0 built. Decisions: the "disappearing cross" method with fixed volumes of FA 1
(sodium thiosulfate, 50 cm³) and FA 2 (hydrochloric acid, 5 cm³); temperature is the only
thing changed; the rate is taken as 1/t; at least five temperatures (a teacher can ask for
3 to 8); repeats are optional. The French terms are to be checked by a teacher.

## 1. Learning goals

A learner who finishes the experiment can:

1. Measure fixed volumes with measuring cylinders and warm FA 1 to a chosen temperature.
2. Start the stopwatch when the acid is added and stop it when the cross can no longer be seen.
3. Read the temperature of the mixture and record it with t and 1/t.
4. Plot 1/t against temperature and describe the trend: the higher the temperature, the faster.
5. Explain it: particles move faster, collide more often and more of the collisions have
   enough energy to react.

## 2. The experiment

> Measure 50 cm³ of FA 1 into a conical flask and warm it to about 30 °C. Place the flask on a
> paper marked with a cross. Add 5 cm³ of FA 2, start the stopwatch and swirl. Record the time t
> for the cross to disappear and the temperature of the mixture. Repeat at about 40, 50 and
> 60 °C and at room temperature. Plot 1/t against temperature.

## 3. What the learner does

All by hand on the bench (each also has a button in the closed "Keyboard controls" group):

- Drag a bottle to its cylinder to pour (release when the magnifier shows the right mark);
  drag a cylinder to the flask to empty it in, or to the waste beaker.
- Drag the flask to the water bath to warm it, then to the cross paper. Set the bath (Off,
  30 to 60 °C) on its plate or with the bench buttons. A close-up shows the thermometer.
- Adding FA 2 starts the reaction; a top view shows the cross fading as sulfur clouds it.
- Press the stopwatch (or the Start/Stop button) to start and stop it, then type the
  temperature read off the thermometer.
- Empty the flask into the waste before the next run.

## 4. Model

t(20 °C) = 60 s, scaled by Arrhenius with Ea = 42 kJ/mol (30 °C → 34 s, 40 → 20 s,
50 → 12 s, 60 → 7.6 s), and by the volumes used (t ∝ (50/v1)(5/v2)^0.25). The flask warms
towards the bath (τ = 6 s) and cools slowly on the bench (τ = 400 s).

## 5. Feedback (taught, never forced)

The review names each slip and why it matters, with an optional "Repeat this temperature":
wrong FA 1 or FA 2 volume, temperature typed as the bath setting or misread, stopwatch
started late or early, stopped early (cross still visible) or late. The trend and the
reason are chosen from buttons and can be changed.

## 6. Settings

`?readings=3..8` (default 5), `?locked=1`. Instructions sit in the shell's closed
Instructions box; controls and the results table come first in the panel.

## 7. Sounds

All from the shared sounds (no sound files), played in `parts/sounds.js`: water runs while a
bottle pours (and for the pour buttons); a cylinder tipped into the flask touches glass and
pours; tipped into the waste it splashes; the flask emptied gurgles; the flask set down clinks
(softly on the paper, with a splash in the bath); anything let go of goes back with a clink;
the bath's knob clicks and the hot water simmers and bubbles, more when hotter; the stopwatch
clicks. The header's sound button turns them all off.
