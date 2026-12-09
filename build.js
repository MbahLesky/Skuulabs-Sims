// build.js: builds one sim, or the showcase page, into a single offline HTML file.
//   node build.js density       ->  dist/density.html
//   node build.js --showcase    ->  dist/showcase.html
//   node build.js --all         ->  every sim, the showcase and the index
// Every build also rewrites dist/index.html, the page that links to everything built.
// No dependencies: it only uses the two modules that ship with Node.

const fs = require('fs');
const path = require('path');

const root = __dirname;
const tokens = require('./packages/tokens/tokens.js');
const lock = require('./packages/lock/encrypt.js');

// ---------- Small helpers ----------

// Print a message and stop with an error code
function fail(message) {
  console.error(message);
  process.exit(1);
}

// Read a file, given a path relative to the project root
function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

// ---------- Tokens ----------

// Each group gets a one-letter prefix: water in apparatus becomes --a-water
const PREFIX = { apparatus: 'a', interface: 'i', motion: 'm' };

// Tokens as CSS variables, for the stylesheets
function tokensToCss() {
  const lines = Object.keys(PREFIX).map(group =>
    Object.keys(tokens[group])
      .map(name => `  --${PREFIX[group]}-${name}: ${tokens[group][name]};`)
      .join('\n')
  ).join('\n');
  return `:root {\n${lines}\n}`;
}

// Tokens as plain data, for the canvas, which can't read CSS variables
function tokensToJs() {
  return 'window.SKUU_TOKENS = ' + JSON.stringify(tokens) + ';';
}

// ---------- Components ----------

const COMPONENTS_DIR = path.join(root, 'packages', 'lab-components');

// Every .js file under a folder, including inside sub-folders, in a fixed order.
// The function calls itself for each sub-folder (this is called recursion).
function listJsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))   // alphabetical, so builds are repeatable
    .flatMap(entry => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return listJsFiles(full);
      return entry.name.endsWith('.js') ? [full] : [];
    });
}

// Join component files into one block of text, each with a label comment
function joinComponents(files) {
  return files.map(file => {
    const name = path.relative(COMPONENTS_DIR, file).split(path.sep).join('/');
    return `// ----- component: ${name} -----\n` + fs.readFileSync(file, 'utf8');
  }).join('\n');
}

// ---------- Template and safety checks ----------

// Replace every {{MARKER}} with its text. The replacement is a function, so the inserted
// code is copied exactly as written, with no special handling of "$" characters.
function fillTemplate(template, parts) {
  const html = template.replace(/\{\{([A-Z_]+)\}\}/g, (match, name) => {
    if (!(name in parts)) fail(`Unknown marker ${match} in the template`);
    return parts[name];
  });
  const leftover = html.match(/\{\{[A-Z_]+\}\}/);
  if (leftover) fail(`Unfilled marker left in the output: ${leftover[0]}`);
  return html;
}

// The output must work fully offline: no links to the internet
function checkOffline(html) {
  const external = /(src|href)\s*=\s*["']https?:|url\(\s*["']?https?:|@import|https?:\/\/cdn/i;
  if (external.test(html)) fail('External reference found. Pages must work fully offline.');
}

// ---------- The passcode lock ----------

// The passcode comes from an environment variable, never from a file in the project, so it
// is not saved in Git. Set it before building:  SKUU_PASSCODE=... node build.js --all
// No passcode: the pages are built open, as before (handy while developing).
const PASSCODE = process.env.SKUU_PASSCODE || '';
const UNLOCK_HOURS = Number(process.env.SKUU_UNLOCK_HOURS) > 0 ? Number(process.env.SKUU_UNLOCK_HOURS) : 8;
let lockKey = null;    // worked out once per build: stretching the passcode is slow on purpose
let lockSalt = null;

if (PASSCODE) {
  if (PASSCODE.length < 8) console.warn('Warning: SKUU_PASSCODE is short. Use at least 8 characters.');
  lockSalt = lock.newSalt();
  lockKey = lock.deriveKey(PASSCODE, lockSalt);
  console.log(`Locking pages with SKUU_PASSCODE (unlock lasts ${UNLOCK_HOURS} h).`);
} else if (process.env.VERCEL) {
  // Vercel sets VERCEL=1 while it builds. A site deployed without the passcode would be open
  // to everyone, so stop instead of publishing it.
  fail('SKUU_PASSCODE is not set in the Vercel project. Add it under Settings > Environment Variables.');
} else {
  console.warn('Warning: SKUU_PASSCODE is not set. Pages are built UNLOCKED.');
}

// Wrap a finished page in the lock page: the page goes inside, encrypted
function lockPage(html) {
  const data = Object.assign(lock.encryptPage(html, lockKey, lockSalt), { hours: UNLOCK_HOURS });
  return fillTemplate(read('packages/lock/lock.html'), {
    TITLE: 'Skuulabs',
    TOKENS_CSS: tokensToCss(),
    LOCK_CSS: read('packages/lock/lock.css'),
    LOCK_DATA: JSON.stringify(data),     // only base64 text and numbers, safe inside <script>
    LOCK_JS: read('packages/lock/lock.js')
  });
}

// Write dist/<name>.html and report its size
function writeOutput(name, html) {
  if (lockKey) {
    html = lockPage(html);
    checkOffline(html);
  }
  const sizeKb = Buffer.byteLength(html, 'utf8') / 1024;
  if (sizeKb > 1024) console.warn(`Warning: ${sizeKb.toFixed(0)} KB is over the 1 MB budget.`);
  const distDir = path.join(root, 'dist');
  fs.mkdirSync(distDir, { recursive: true });
  const outFile = path.join(distDir, name + '.html');
  fs.writeFileSync(outFile, html);
  console.log(`Built ${path.relative(root, outFile)} (${sizeKb.toFixed(1)} KB)`);
}

// ---------- Building a sim ----------

// Every sim folder: simulations/<subject>/<slug>, as { subject, slug, dir }
function listSims() {
  const simsDir = path.join(root, 'simulations');
  return fs.readdirSync(simsDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .flatMap(subject => fs.readdirSync(path.join(simsDir, subject.name), { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => ({ subject: subject.name, slug: entry.name, dir: path.join(simsDir, subject.name, entry.name) })))
    .filter(sim => fs.existsSync(path.join(sim.dir, 'sim.config.js')))
    .sort((a, b) => (a.subject + a.slug).localeCompare(b.subject + b.slug));
}

// sim.config.js is written for the browser (it assigns to window), so we run it here
// against a stand-in window object, only to read its values.
function readConfig(simDir) {
  const fakeWindow = {};
  new Function('window', fs.readFileSync(path.join(simDir, 'sim.config.js'), 'utf8'))(fakeWindow);
  if (!fakeWindow.SKUU_CONFIG) fail('sim.config.js must set window.SKUU_CONFIG');
  return fakeWindow.SKUU_CONFIG;
}

// Look for simulations/<subject>/<slug>. Fail if there are none or more than one.
function findSimDir(slug) {
  const simsDir = path.join(root, 'simulations');
  const matches = fs.readdirSync(simsDir)
    .map(subject => path.join(simsDir, subject, slug))
    .filter(p => fs.existsSync(p) && fs.statSync(p).isDirectory());
  if (matches.length === 0) fail(`No sim called "${slug}" found under simulations/<subject>/`);
  if (matches.length > 1) fail(`Slug "${slug}" exists in more than one subject folder:\n${matches.join('\n')}`);
  return matches[0];
}

// A sim's code is sim.js, or, for a bigger sim, its parts plus sim.js. The parts are listed in
// sim.config.js (parts: ['state.js', ...]) and joined, in that order and with sim.js last, into
// ONE function: they share their variables, and nothing leaks into the page.
function simCode(simDir, config) {
  const sim = fs.readFileSync(path.join(simDir, 'sim.js'), 'utf8');
  if (!config.parts) return sim;
  const parts = config.parts.map(name => {
    const file = path.join(simDir, 'parts', name);
    if (!fs.existsSync(file)) fail(`Part "${name}" not found. Expected: ${path.relative(root, file)}`);
    return `// ----- part: ${name} -----\n` + fs.readFileSync(file, 'utf8');
  });
  return '(function () {\n' + parts.join('\n') + '\n// ----- sim.js -----\n' + sim + '\n})();';
}

function buildSim(slug) {
  const simDir = findSimDir(slug);
  const readSim = fileName => fs.readFileSync(path.join(simDir, fileName), 'utf8');

  const config = readConfig(simDir);

    // Everything in lab-components/core is always included, so sims never list it
  const coreFiles = listJsFiles(path.join(COMPONENTS_DIR, 'core'));

  // Only the components the sim asks for. "glassware/graduated-cylinder" maps to
  // packages/lab-components/glassware/graduated-cylinder.js
  const files = (config.components || []).map(name => {
    const file = path.join(COMPONENTS_DIR, name + '.js');
    if (!fs.existsSync(file)) fail(`Component "${name}" not found. Expected: ${path.relative(root, file)}`);
    return file;
  });

  const html = fillTemplate(read('packages/shell/shell.html'), {
    TITLE: slug,
    TOKENS_CSS: tokensToCss(),
    SHELL_CSS: read('packages/shell/shell.css'),
    TOKENS_JS: tokensToJs(),
    COMPONENTS_JS: joinComponents(coreFiles.concat(files)),   // core helpers first, always
    CONFIG: readSim('sim.config.js'),
        // model.js (the science) goes first, if the sim has one, then the sim's code
    SIM_JS: (fs.existsSync(path.join(simDir, 'model.js')) ? readSim('model.js') + '\n' : '') + simCode(simDir, config),
    SHELL_JS: read('packages/shell/shell.js')
  });

  checkOffline(html);
  writeOutput(slug, html);
}

// ---------- Building the showcase ----------

function buildShowcase() {
  const html = fillTemplate(read('packages/showcase/showcase.html'), {
    TITLE: 'Skuulabs showcase',
    TOKENS_CSS: tokensToCss(),
    SHOWCASE_CSS: read('packages/showcase/showcase.css'),
    TOKENS_JS: tokensToJs(),
    // Unlike a sim, the showcase includes EVERY component, since it shows the whole library
    COMPONENTS_JS: joinComponents(listJsFiles(COMPONENTS_DIR)),
    SHOWCASE_JS: read('packages/showcase/showcase.js')
  });

  checkOffline(html);
  writeOutput('showcase', html);
}

// ---------- Building the index ----------

// Text that goes inside HTML must not be read as HTML: "<" would start a tag
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// One link card. href is a plain relative link, so the page also works from a phone's storage.
function card(href, title, titleFr, description) {
  return `<li><a class="card" href="${escapeHtml(href)}">` +
    `<strong>${escapeHtml(title)}</strong>` +
    (titleFr ? `<span class="fr">${escapeHtml(titleFr)}</span>` : '') +
    (description ? `<span class="desc">${escapeHtml(description)}</span>` : '') +
    `</a></li>`;
}

// The index lists only pages that exist in dist, so it never links to a missing file.
// Sims are grouped by subject, with the names from each sim.config.js.
function buildIndex() {
  const distDir = path.join(root, 'dist');
  const isBuilt = name => fs.existsSync(path.join(distDir, name + '.html'));

  const bySubject = {};
  listSims().filter(sim => isBuilt(sim.slug)).forEach(sim => {
    const config = readConfig(sim.dir);
    const key = config.subject ? config.subject.en + ' · ' + config.subject.fr : sim.subject;
    (bySubject[key] = bySubject[key] || []).push(
      card(sim.slug + '.html', config.title.en, config.title.fr, config.description && config.description.en));
  });

  const subjects = Object.keys(bySubject);
  const simList = subjects.length === 0
    ? '<p class="empty">No simulation built yet. Run: node build.js &lt;slug&gt;</p>'
    : subjects.map(subject => `<section class="group"><h2>${escapeHtml(subject)}</h2>` +
        `<ul class="cards">${bySubject[subject].join('')}</ul></section>`).join('\n');

  const devList = isBuilt('showcase')
    ? `<ul class="cards">${card('showcase.html', 'Component showcase', 'Vitrine des composants', 'Every token, material and component in the shared library.')}</ul>`
    : '<p class="empty">Not built yet. Run: node build.js --showcase</p>';

  const html = fillTemplate(read('packages/index/index.html'), {
    TITLE: 'Skuulabs',
    TOKENS_CSS: tokensToCss(),
    INDEX_CSS: read('packages/index/index.css'),
    SIM_LIST: simList,
    DEV_LIST: devList,
    BUILT_ON: new Date().toISOString().slice(0, 10)
  });

  checkOffline(html);
  writeOutput('index', html);
}

// ---------- Start here ----------

const arg = process.argv[2];
if (!arg) fail('Usage: node build.js <sim-slug>   or   --showcase   or   --index   or   --all');
if (arg === '--all') {
  listSims().forEach(sim => buildSim(sim.slug));
  buildShowcase();
} else if (arg === '--showcase') buildShowcase();
else if (arg !== '--index') buildSim(arg);
buildIndex();   // always last, so it sees everything that was just built