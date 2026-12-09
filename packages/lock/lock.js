// lock.js: runs in the browser on a locked page. It turns the passcode into the key, decrypts
// the real page and shows it. The key (never the passcode) is kept for a while, so a refresh
// or another Skuulabs page opens without asking again.
(function () {
    var L = window.SKUU_LOCK;          // { salt, iv, data, iterations, hours } from the build
    var STORE = 'skuulabs-unlock';     // where the key is kept between pages
    var main = document.querySelector('.lock');
    var form = document.querySelector('form');
    var input = document.getElementById('passcode');
    var button = form.querySelector('button');
    var message = document.querySelector('.message');

    function bytes(base64) {
        var text = atob(base64);
        var out = new Uint8Array(text.length);
        for (var i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
        return out;
    }
    function base64(buffer) {
        return btoa(String.fromCharCode.apply(null, new Uint8Array(buffer)));
    }

    // Passcode -> 256-bit key, with the same settings as the build (packages/lock/encrypt.js)
    function deriveKey(passcode) {
        return crypto.subtle.importKey('raw', new TextEncoder().encode(passcode), 'PBKDF2', false, ['deriveBits'])
            .then(function (base) {
                return crypto.subtle.deriveBits(
                    { name: 'PBKDF2', salt: bytes(L.salt), iterations: L.iterations, hash: 'SHA-256' }, base, 256);
            });
    }

    // Key -> the page's HTML. Rejects if the key is wrong (AES-GCM checks it).
    function decrypt(rawKey) {
        return crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt'])
            .then(function (key) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(L.iv) }, key, bytes(L.data)); })
            .then(function (plain) { return new TextDecoder().decode(plain); });
    }

    // Replace this lock page with the real one. Its scripts run as if it had loaded normally.
    // Only once this page has finished loading: replacing a page that is still loading leaves
    // parts of both.
    function show(html) {
        if (document.readyState !== 'complete') {
            window.addEventListener('load', function () { show(html); });
            return;
        }
        document.open();
        document.write(html);
        document.close();
    }

    // The saved session, if it is for this build and has not run out
    function savedKey() {
        try {
            var s = JSON.parse(localStorage.getItem(STORE));
            if (s && s.salt === L.salt && s.expires > Date.now()) return bytes(s.key);
            localStorage.removeItem(STORE);    // old or from another build: forget it
        } catch (e) { /* storage blocked or damaged: just ask */ }
        return null;
    }
    function saveKey(rawKey) {
        try {
            localStorage.setItem(STORE, JSON.stringify({
                salt: L.salt, key: base64(rawKey), expires: Date.now() + L.hours * 3600 * 1000
            }));
        } catch (e) { /* private mode: it still works, it just asks again next time */ }
    }

    function ask(text) {
        main.hidden = false;
        message.textContent = text || '';
        input.focus();
    }

    if (!window.crypto || !crypto.subtle) {
        // Browsers only allow this on https:// or on a file opened from the device
        ask('Open this page over https:// or from the device. · Ouvrez cette page en https:// ou depuis l’appareil.');
        button.disabled = true;
        return;
    }

    form.addEventListener('submit', function (event) {
        event.preventDefault();
        button.disabled = true;
        message.textContent = 'Checking… · Vérification…';
        var rawKey;
        deriveKey(input.value)
            .then(function (k) { rawKey = k; return decrypt(k); })
            .then(function (html) { saveKey(rawKey); show(html); })
            .catch(function () {
                button.disabled = false;
                input.select();
                ask('Wrong passcode. · Code d’accès incorrect.');
            });
    });

    var key = savedKey();
    if (key) decrypt(key).then(show, function () { ask(); });
    else ask();
})();
