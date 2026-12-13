// FLOW: what moves by itself. While the computer is on, its fans turn and the screen goes
// through its start-up; one that overheats switches itself off after a few seconds. A part
// just put in settles. One loop runs once per screen frame while anything moves, and stops
// when all is still.
// Part of the Assemble a computer sim (see parts/state.js).

var running = false;
var dropAnim = null;       // a part just fitted: { until }
var SHUT_AFTER = { noCooler: 2500, noPaste: 4200 };   // ms before an overheating computer switches off
var BIOS_TIME = 1500;      // ms of the start-up screen before the desktop shows

function busy(now) {
    return state.build.on || (dropAnim && now < dropAnim.until);
}

function tick() {
    var now = clock();
    // An overheating computer switches itself off, and the bench says what happened
    var run = state.run;
    if (run && SHUT_AFTER[run.result] && now - run.start > SHUT_AFTER[run.result]) {
        switchOff();
        say('result_' + run.result, { gb: memoryGb() });
    }
    api.redraw();
    if (busy(now) && window.requestAnimationFrame) window.requestAnimationFrame(tick);
    else { running = false; dropAnim = null; refresh(); api.redraw(); }
}

function startLoop() {
    if (running || !window.requestAnimationFrame || !api) return;
    running = true;
    window.requestAnimationFrame(tick);
}

// How long the computer has been on, in ms (0 when off)
function onFor(now) { return state.run ? Math.max(0, now - state.run.start) : 0; }

// The processor's temperature now, in °C: it climbs to the run's temperature at start-up
function cpuTemp(now) {
    var r = state.run;
    if (!r) return null;
    var end = model.powerTest(state.build).temp;
    if (end === null) return null;
    var climb = (SHUT_AFTER[r.result] || 2000) * 0.75;   // hot before it switches off
    var k = Math.min(1, onFor(now) / climb);
    return Math.round(30 + (end - 30) * k);
}

// The cooler fan's angle: it turns while the computer is on
function fanSpin(now) { return state.run ? (onFor(now) / 1000) * 14 % (Math.PI * 2) : 0; }

// What the monitor shows now: { screen, lines }
function screenNow(now, t) {
    var r = state.run;
    if (!r) return { screen: 'off', lines: [] };
    if (r.result === 'noCpu' || r.result === 'noRam') return { screen: 'nosignal', lines: [t('screenNoSignal')] };
    var temp = cpuTemp(now), lines = [t('screenStart'), fill(t('screenMemory'), { gb: memoryGb() })];
    var hot = temp !== null && temp >= 80;
    if (temp !== null) lines.push({ text: fill(t('screenTemp'), { temp: temp }), warn: hot });
    if (r.result === 'noCooler' || r.result === 'noPaste') {
        if (hot) lines.push({ text: t('screenHot'), warn: true });
        return { screen: 'bios', lines: lines };
    }
    if (r.result === 'noBoot') { lines.push({ text: t('screenNoBoot'), warn: true }); return { screen: 'bios', lines: lines }; }
    if (onFor(now) < BIOS_TIME) return { screen: 'bios', lines: lines };
    return { screen: 'desktop', lines: [t('screenWelcome')] };
}
