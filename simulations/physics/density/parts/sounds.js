// SOUNDS: when to play the water, splash, knock and beep sounds (the sounds themselves
// belong to the lab components).
// Part of the Density sim. The build joins every file listed in sim.config.js (parts) into
// ONE function, in that order, so they share their variables: state, model, LIM, api ...
// (see parts/state.js). Nothing here leaks into the page.

// ---------- Sounds ----------
// Each sound belongs to what makes it: water.sounds, solidObject.sounds, massBalance.sounds.
// The sim only says when, and how big.

function objectSize() { return state.volume / LIM.volume.max; }

function splashSound() {
    window.SKUU_LAB.water.sounds.splash(objectSize());
}

// The object comes to rest: a knock in its material (muffled under water), and the
// balance beeps once it has a reading
function landSound(position, inWater) {
    var lab = window.SKUU_LAB;
    lab.solidObject.sounds.knock(state.material, objectSize(), inWater);
    if (position === POS.balance) lab.massBalance.sounds.beep(0.3);
}

// Running water, matched to what is drawn: the tap's stream, louder with more flow and
// higher as the cylinder fills, and the overflow pouring into the catch beaker.
function waterSounds(L, level, frame, open, caught) {
    var water = window.SKUU_LAB.water.sounds;
    water.flow('tap', open, level / L.brim);
    var pouring = overflowing && state.flow > 0 ? open : (frame && frame.spilling ? 0.5 : 0);
    water.flow('overflow', 0.6 * pouring, caught / LIM.catchCapacity);
}
