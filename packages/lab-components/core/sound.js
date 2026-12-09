/*
 * SOUND ENGINE
 *
 * Makes sounds in the browser with the Web Audio API, so there are no sound files: the page
 * stays one small file that works offline. Like shapes.js it draws nothing, and the build
 * includes it in every sim.
 *
 * It knows nothing about water or metal. It only offers three building blocks:
 *   loop(name, level, shape)  a hiss that keeps going (running water is one)
 *   burst(shape)              a short hiss (a splash, the thud of a knock)
 *   tone(shape)               a short note that can slide in pitch (a bubble, a ring, a beep)
 * The materials and instruments build their own sounds from these: water.sounds,
 * solidObject.sounds, massBalance.sounds. So water sounds the same in every sim.
 *
 * How:
 *   - "Noise" is random numbers played as sound: a hiss with every pitch in it.
 *   - A filter keeps only some pitches of it. Low = rumble, high = hiss.
 *   - A gain is a volume knob. Ramping it smoothly avoids clicks.
 *
 * Browsers only allow sound after the user clicks or presses a key, so nothing plays before
 * that. The on/off choice is kept in the browser for every sim.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    var STORE = 'skuulabs-sound';
    var audio = null;         // the AudioContext, made on first use
    var noise = null;         // 2 seconds of noise, shared by every sound
    var loops = {};           // the hisses that keep going, by name
    var enabled = true;

    try { enabled = localStorage.getItem(STORE) !== 'off'; } catch (e) { /* storage blocked */ }

    function clamp01(v) { return Math.max(0, Math.min(1, v || 0)); }

    // The audio system, or null if the browser has none
    function context() {
        if (audio) return audio;
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audio = new AC();
        noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
        var data = noise.getChannelData(0);
        for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        return audio;
    }

    // The first click or key press unlocks sound (a browser rule)
    function unlock() {
        if (audio && audio.state === 'suspended') audio.resume();
    }
    document.addEventListener('pointerdown', unlock, true);
    document.addEventListener('keydown', unlock, true);

    function noiseSource(ac) {
        var src = ac.createBufferSource();
        src.buffer = noise;
        src.loop = true;
        src.loopStart = Math.random();          // start somewhere new, so sounds don't repeat exactly
        return src;
    }

    // A hiss that keeps going while level > 0. Call it again to change it; level 0 fades it out.
    //   name:  each name is a separate sound ('tap', 'overflow' ...)
    //   level: 0 (silent) to 1 (loudest)
    //   shape: { freq: centre pitch in Hz, q: how narrow (higher = more of a whistle),
    //            wobble: how much the pitch wanders, in Hz (makes water gurgle), gain: loudness }
    function loop(name, level, shape) {
        level = enabled ? clamp01(level) : 0;
        var l = loops[name];
        if (!l && level === 0) return;
        var ac = context();
        if (!ac) return;
        shape = shape || {};
        var now = ac.currentTime;

        if (!l) {
            l = loops[name] = { src: noiseSource(ac), band: ac.createBiquadFilter(), gain: ac.createGain(),
                wobble: ac.createOscillator(), depth: ac.createGain() };
            l.band.type = 'bandpass';
            l.gain.gain.value = 0;
            l.wobble.frequency.value = 5 + Math.random() * 3;    // a few wanders a second
            l.wobble.connect(l.depth);
            l.depth.connect(l.band.frequency);
            l.src.connect(l.band);
            l.band.connect(l.gain);
            l.gain.connect(ac.destination);
            l.src.start();
            l.wobble.start();
        }
        l.band.frequency.setTargetAtTime(shape.freq || 1000, now, 0.1);
        l.band.Q.setTargetAtTime(shape.q || 1, now, 0.1);
        l.depth.gain.setTargetAtTime(shape.wobble || 0, now, 0.1);
        l.gain.gain.setTargetAtTime((shape.gain || 0.2) * Math.sqrt(level), now, 0.08);

        if (level === 0) {
            // Fade out, then stop and forget it, so nothing keeps running in the background
            delete loops[name];
            l.src.stop(now + 0.5);
            l.wobble.stop(now + 0.5);
        }
    }

    // A short hiss. shape: { from, to: pitch at the start and end (Hz), time: seconds,
    //   loudness: 0 to 1, delay: seconds before it starts }
    function burst(shape) {
        if (!enabled) return;
        var ac = context();
        if (!ac) return;
        var at = ac.currentTime + (shape.delay || 0);
        var src = noiseSource(ac);
        var filter = ac.createBiquadFilter();
        var gain = ac.createGain();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(shape.from, at);
        filter.frequency.exponentialRampToValueAtTime(shape.to || shape.from, at + shape.time);
        envelope(gain, at, shape.loudness, shape.time);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ac.destination);
        src.start(at);
        src.stop(at + shape.time + 0.05);
    }

    // A short note. shape: { freq, to: pitch at the end (Hz, optional), time: seconds,
    //   loudness: 0 to 1, delay: seconds, wave: 'sine' (pure) or 'triangle', 'square' (buzzier) }
    function tone(shape) {
        if (!enabled) return;
        var ac = context();
        if (!ac) return;
        var at = ac.currentTime + (shape.delay || 0);
        var osc = ac.createOscillator();
        var gain = ac.createGain();
        osc.type = shape.wave || 'sine';
        osc.frequency.setValueAtTime(shape.freq, at);
        if (shape.to) osc.frequency.exponentialRampToValueAtTime(shape.to, at + shape.time);
        envelope(gain, at, shape.loudness, shape.time);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(at);
        osc.stop(at + shape.time + 0.05);
    }

    // Volume: up almost at once, then dies away. "Exponential" fades sound natural to the ear.
    function envelope(gain, at, loudness, time) {
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, loudness), at + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + time);
    }

    function setEnabled(on) {
        enabled = !!on;
        try { localStorage.setItem(STORE, enabled ? 'on' : 'off'); } catch (e) { /* not kept, still works */ }
        if (!enabled) Object.keys(loops).forEach(function (name) { loop(name, 0); });
    }

    window.SKUU_LAB.sound = {
        title: 'Sound engine',
        category: 'core',
        description: 'Makes sounds in code (no sound files): loop() for a steady hiss, burst() and tone() for short sounds. Materials build their sounds from these.',
        loop: loop,
        burst: burst,
        tone: tone,
        isEnabled: function () { return enabled; },
        setEnabled: setEnabled,
        running: function () { return Object.keys(loops); }   // for tests: which loops are playing
    };
})();
