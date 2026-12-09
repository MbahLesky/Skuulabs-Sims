// encrypt.js: locks a built page with a passcode. Runs in Node, at build time only.
//
// How it works (the same idea as a password-protected zip file):
//   1. The passcode is stretched into a 256-bit key with PBKDF2. Stretching repeats a hash
//      many thousands of times, so guessing passcodes one after another is slow.
//   2. The whole page is encrypted with that key (AES-GCM). Without the key it is noise.
//      GCM also adds a check, so a wrong key is detected instead of giving garbage.
//   3. The browser does the same steps in reverse (see lock.js).
// The passcode itself is never written into the page.

const crypto = require('crypto');

const ITERATIONS = 150000;   // how many times the hash is repeated: slower to guess, ~0.5 s on a phone

// A fresh random salt for one build. Every page of the build shares it, so one unlock
// (one key) opens them all.
function newSalt() {
  return crypto.randomBytes(16);
}

function deriveKey(passcode, salt) {
  return crypto.pbkdf2Sync(passcode, salt, ITERATIONS, 32, 'sha256');
}

// Returns the data the lock page needs, all as base64 text
function encryptPage(html, key, salt) {
  const iv = crypto.randomBytes(12);            // must never repeat for the same key
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(html, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();              // the browser expects the check at the end
  return {
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    data: Buffer.concat([body, tag]).toString('base64'),
    iterations: ITERATIONS
  };
}

module.exports = { newSalt, deriveKey, encryptPage, ITERATIONS };
