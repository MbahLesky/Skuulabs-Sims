// FLOW: everything that moves by itself: the flask warming and cooling, the reaction going
// cloudy, a bottle pouring while it is held over its cylinder, and the stopwatch counting.
// Part of the Rates of reaction sim (see parts/state.js).
//
// One loop runs once per screen frame while anything moves, and stops when all is still.
// The lab clock (simTime) only moves here, so the tests can run it on without waiting.

var running = false;
var lastTick = 0;
var lastShown = '';
var tipAnim = null;        // a cylinder or the flask tipping out: { item, target, until }

// What the flask's temperature is heading for now, and how fast
function flaskTarget() {
    var inBath = state.flask.at === 'bath' && !(carry && carry.item === 'flask');
    if (inBath) return { T: state.bath || LIM.room, tau: LIM.warmTau };
    return { T: LIM.room, tau: LIM.coolTau };
}

// Run dt seconds of lab time
function flowStep(dt) {
    simTime += dt;
    var f = state.flask, target = flaskTarget();
    f.temp = model.approach(f.temp, target.T, dt, target.tau);
    // A bottle held over its cylinder pours into it
    if (carry && carry.pouring) pourIntoCylinder(carry.pouring, POUR_RATE[carry.pouring] * dt);
}

function busy(now) {
    var target = flaskTarget();
    return state.watch.running || (carry && carry.pouring) || now < watchPressedUntil ||
        (tipAnim && now < tipAnim.until) || Math.abs(state.flask.temp - target.T) > 0.05 ||
        (state.reaction && progress() < 1.6);
}

// What the panel shows that changes by itself: rewritten only when it changes
function shownNow() {
    return [state.watch.running ? Math.floor(simTime - state.watch.startAt) : -1,
        Math.round(state.flask.temp * 2), Math.round(state.cyl.A), Math.round(state.cyl.B * 5),
        Math.round(progress() * 10)].join(',');
}

function tick() {
    var now = clock();
    var dt = Math.min(0.1, (now - lastTick) / 1000);   // never a big jump (after the tab was hidden)
    lastTick = now;
    flowStep(dt);
    soundTick(dt);
    var shown = shownNow();
    if (shown !== lastShown) { lastShown = shown; refresh(); }
    api.redraw();
    if (busy(now) && window.requestAnimationFrame) window.requestAnimationFrame(tick);
    else { running = false; soundTick(0); refresh(); api.redraw(); }
}

function startLoop() {
    if (running || !window.requestAnimationFrame || !api) return;
    running = true;
    lastTick = clock();
    window.requestAnimationFrame(tick);
}

// The stopwatch's reading now
function watchTime() {
    return state.watch.running ? simTime - state.watch.startAt : state.watch.time;
}
