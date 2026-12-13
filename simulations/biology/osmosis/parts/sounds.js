// SOUNDS: when the bench makes a noise. The sounds themselves are shared, so they are the
// same in every sim: the potato strip (put down), the paper towel (blot), the balance (beep),
// glass (a tube touched), water (a splash, drips) and the stopwatch (click). This part only
// decides when.
// Part of the Osmosis sim (see parts/state.js).

function sfx() { return window.SKUU_LAB; }

// A strip picked up: out of a tube it drips; off anything else, a soft lift
function soundPickUp(s) {
    if (s.at === 'tube') {
        sfx().water.sounds.drip();
        setTimeout(function () { sfx().water.sounds.drip(); }, 160);
    } else sfx().potatoStrip.sounds.setDown(true);
}

// Let go with nowhere to put it (or refused): it goes back where it was, with a soft pat
function soundPutBack(s, where) {
    if (where === 'tube' || (where && where.indexOf('tube') === 0)) sfx().water.sounds.splash(0.05);
    else sfx().potatoStrip.sounds.setDown(where === 'towel');
}

// On the paper towel: put down and patted dry
function soundBlot() {
    sfx().potatoStrip.sounds.setDown(true);
    sfx().paperTowel.sounds.blot();
}

// On the balance: put down on the pan, and the beep as the reading settles
function soundOnBalance() {
    sfx().potatoStrip.sounds.setDown(false);
    sfx().massBalance.sounds.beep(0.35);
}

// Into a tube: it touches the glass and drops into the solution
function soundIntoTube() {
    sfx().glass.sounds.touch(0.1);
    sfx().water.sounds.splash(0.08);
}

// Into the waste beaker: a pat on the glass
function soundToWaste() {
    sfx().potatoStrip.sounds.setDown(false);
    sfx().glass.sounds.setDown(0.4, true);
}

// The stopwatch pressed
function soundWatchPress() { sfx().stopwatch.sounds.click(); }

// Time passes: the stopwatch's button clicks as the wait starts and as it ends
function soundWait() {
    sfx().stopwatch.sounds.click();
    setTimeout(function () { sfx().stopwatch.sounds.click(); }, 850);
}
