// Tests for the passcode lock. Run from the project root with:
//   node packages/lock/tests/encrypt.test.js
// It locks a page the way the build does, then opens it the way the browser does (Web Crypto,
// which Node also has), so we know the two sides agree.

const assert = require('assert');
const { webcrypto } = require('crypto');
const lock = require('../encrypt.js');

const subtle = webcrypto.subtle;
const b = s => Buffer.from(s, 'base64');

// The same steps as packages/lock/lock.js
async function open(locked, passcode) {
  const base = await subtle.importKey('raw', new TextEncoder().encode(passcode), 'PBKDF2', false, ['deriveBits']);
  const raw = await subtle.deriveBits({ name: 'PBKDF2', salt: b(locked.salt), iterations: locked.iterations, hash: 'SHA-256' }, base, 256);
  const key = await subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const plain = await subtle.decrypt({ name: 'AES-GCM', iv: b(locked.iv) }, key, b(locked.data));
  return new TextDecoder().decode(plain);
}

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok    ' + name); }
  catch (e) { failed++; console.log('FAIL  ' + name + '\n      ' + e.message); }
}

(async () => {
  const page = '<!DOCTYPE html><p>Density · Masse volumique — 2,7 g/cm³</p>';
  const salt = lock.newSalt();
  const key = lock.deriveKey('right-passcode', salt);
  const locked = lock.encryptPage(page, key, salt);

  await test('The right passcode opens the page, accents and all', async () => {
    assert.strictEqual(await open(locked, 'right-passcode'), page);
  });
  await test('A wrong passcode is refused', async () => {
    await assert.rejects(open(locked, 'wrong-passcode'));
  });
  await test('The locked data holds neither the page nor the passcode', () => {
    const text = JSON.stringify(locked);
    assert.ok(!text.includes('Density') && !text.includes('right-passcode'));
  });
  await test('A changed byte is detected (the page cannot be tampered with)', async () => {
    const data = b(locked.data); data[5] ^= 1;
    await assert.rejects(open(Object.assign({}, locked, { data: data.toString('base64') }), 'right-passcode'));
  });
  await test('Two pages of one build share the salt, so one unlock opens both', async () => {
    const other = lock.encryptPage('<p>Index</p>', key, salt);
    assert.strictEqual(other.salt, locked.salt);
    assert.notStrictEqual(other.iv, locked.iv);      // but never the same iv
    assert.strictEqual(await open(other, 'right-passcode'), '<p>Index</p>');
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
