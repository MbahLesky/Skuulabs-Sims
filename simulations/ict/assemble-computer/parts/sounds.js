// SOUNDS: when the bench makes a noise. The sounds themselves are shared, in the components
// (pcPart: seat, latch, screw, plug, snap, squeeze, lift; pcCase: fan, button, beep), so they
// are the same in every sim. This part only decides when.
// Part of the Assemble a computer sim (see parts/state.js).

function sfx() { return window.SKUU_LAB; }

// A part picked up off the mat or out of the case
function soundPickUp() { sfx().pcPart.sounds.lift(); }

// A part goes in: each makes the noise of fitting it
function soundFit(part) {
    var s = sfx().pcPart.sounds;
    if (part === 'cpu') s.seat();
    else if (part === 'paste') s.squeeze();
    else if (part === 'ram') s.latch();
    else if (part === 'ssd') { s.latch(); setTimeout(s.screw, 200); }
    else if (part === 'plug') s.plug();
    else s.screw();                       // the cooler and the power supply are screwed in
}

// A part taken out: screws undone, a latch opened, a plug pulled
function soundRemove(part) {
    var s = sfx().pcPart.sounds;
    if (part === 'ram' || part === 'ssd') s.latch();
    else if (part === 'plug') s.plug();
    else if (part === 'cpu') s.lift();
    else s.screw();
}

// It does not go: put back down on the mat with a soft knock
function soundRefuse() { sfx().pcPart.sounds.lift(); }
// Let go over nothing: back in its place
function soundPutBack() { sfx().pcPart.sounds.lift(); }
// A loose part turned in the hand
function soundTurn() { sfx().pcPart.sounds.lift(); }
// The wrist strap's clip
function soundStrap() { sfx().pcPart.sounds.snap(); }
// The power button
function soundButton() { sfx().pcCase.sounds.button(); }
// The fans: on (1) or off (0)
function soundFan(level) { sfx().pcCase.sounds.fan(level); }

// Switch-on: the fans, then the start-up beeps (one short: all well; long ones: no memory)
function soundStart(r) {
    var c = sfx().pcCase.sounds;
    if (r.fans) c.fan(1);
    if (r.result === 'noRam') for (var i = 0; i < r.beeps; i++) c.beep(true, 0.5 + i * 0.8);
    else if (r.beeps) c.beep(false, 0.6);
}
