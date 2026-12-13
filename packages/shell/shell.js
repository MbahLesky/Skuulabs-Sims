// Everything is wrapped in one function so no variable leaks into the global space.
(function () {
  // C is this sim's config (title, subject). S is the sim's own code.
  // Both are created by the sim's files, which load before this one.
  var C = window.SKUU_CONFIG;
  var S = window.SKUU_SIM;
  var lang = 'en'; // English is the default language

  // Parameters chosen from outside the sim, for example by an experiment in the mobile app.
  // 1. The app sets window.SKUU_PARAMS before the page loads. If it exists, we use it.
  // 2. Otherwise we read the address, for example density.html?material=iron&locked=1
  //    (handy for testing in a browser, or for a link on a website).
  // The shell only reads them. Each sim checks its own values, because only the sim
  // knows which materials or ranges make sense.
  function readParams() {
    if (window.SKUU_PARAMS && typeof window.SKUU_PARAMS === 'object') return window.SKUU_PARAMS;
    var params = {};
    var query = window.location.search.replace(/^\?/, '');
    if (!query) return params;
    query.split('&').forEach(function (pair) {
      var parts = pair.split('=');
      var key = decodeURIComponent(parts[0] || '');
      if (key) params[key] = decodeURIComponent((parts[1] || '').replace(/\+/g, ' '));
    });
    return params;
  }
  var params = readParams();
  if (params.lang === 'en' || params.lang === 'fr') lang = params.lang;

  // The shell's own words, in both languages. The sim supplies its own words separately.
  var UI = {
    en: {
      controls: 'Controls',
      instructions: 'Instructions',
      panelTip: 'Show or hide the side panel',
      restore: 'Restore defaults',
      restoreTip: 'Reset the simulation to its starting state',
      language: 'Language',
      soundTip: 'Sound effects on or off',
      canvasLabel: 'Simulation canvas',
      stepLabel: 'Current step',
      footer: 'Skuulabs'
    },
    fr: {
      controls: 'Commandes',
      instructions: 'Consignes',
      panelTip: 'Afficher ou masquer le panneau latéral',
      restore: 'Rétablir les valeurs par défaut',
      restoreTip: 'Remettre la simulation à son état initial',
      language: 'Langue',
      soundTip: 'Activer ou couper les effets sonores',
      canvasLabel: 'Zone de simulation',
      stepLabel: 'Étape en cours',
      footer: 'Skuulabs'
    }
  };

  // Small shortcuts for finding elements on the page
  function $(sel) { return document.querySelector(sel); }
  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  var canvas = $('#canvas');
  var ctx = canvas.getContext('2d'); // the 2D drawing tool for the canvas

  // Look up a word by its key. Try the shell's dictionary first, then the sim's,
  // and if neither has it, show the key itself so a missing translation is easy to spot.
  function t(key) {
    if (UI[lang][key]) return UI[lang][key];
    var strings = S && S.strings && S.strings[lang];
    return (strings && strings[key]) || key;
  }

  // Resize the canvas to its container and ask the sim to draw.
  // On sharp screens (dpr above 1) the canvas gets more pixels than its CSS size,
  // otherwise drawings look blurry. setTransform scales our drawing back to match.
  var lastSize = '';
  function draw() {
    var rect = canvas.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    // Only resize the canvas when its size really changed. Resizing wipes it and is slow,
    // and while an object is being dragged we draw many times a second.
    var size = rect.width + 'x' + rect.height + '@' + dpr;
    if (size !== lastSize) {
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      lastSize = size;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);   // start each frame from a clean canvas
    // The sim draws using the width and height we give it, and the lookup function t
    if (S && S.draw) S.draw(ctx, rect.width, rect.height, t);
  }

  // Update everything the learner can see or hear to the current language.
  // No reload needed: we just rewrite the text in place.
  function applyLanguage() {
    document.documentElement.lang = lang;   // tells browsers and screen readers the language
    document.title = C.title[lang];         // the browser tab title
    $('#sim-title').textContent = C.title[lang];
    $('#sim-subject').textContent = C.subject[lang];

    // Every element marked data-i18n gets its text from the dictionary
    all('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    // Every element marked data-i18n-tip gets a tooltip and an accessible label
    all('[data-i18n-tip]').forEach(function (el) {
      var text = t(el.getAttribute('data-i18n-tip'));
      el.title = text;
      el.setAttribute('aria-label', text);
    });
    // The language buttons: mark the active one and set their tooltips
    all('[data-lang]').forEach(function (btn) {
      var code = btn.getAttribute('data-lang');
      var tip = btn.getAttribute('data-tip-' + lang);
      btn.setAttribute('aria-pressed', String(code === lang));
      btn.title = tip;
      btn.setAttribute('aria-label', tip);
    });

    // Let the sim update any words of its own, then redraw the canvas
    if (S && S.onLang) S.onLang(lang, t);
    draw();
  }

  // Clicking EN or FR changes the language and updates everything
  all('[data-lang]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      lang = btn.getAttribute('data-lang');
      applyLanguage();
    });
  });

  // Sound on/off. The sound helper remembers the choice for every sim.
  var sound = window.SKUU_LAB && window.SKUU_LAB.sound;
  var soundButton = $('#sound');
  if (sound) {
    soundButton.setAttribute('aria-pressed', String(sound.isEnabled()));
    soundButton.addEventListener('click', function () {
      sound.setEnabled(!sound.isEnabled());
      soundButton.setAttribute('aria-pressed', String(sound.isEnabled()));
    });
  } else {
    soundButton.hidden = true;
  }

  // The side panel folds away like a sidebar, so the bench can take the whole width.
  // ?panel=closed (or SKUU_PARAMS.panel) starts it closed, for an experiment page that
  // gives its own instructions around the sim.
  var app = $('.app');
  var panelButton = $('#panel-toggle');
  function setPanel(open) {
    app.classList.toggle('panel-closed', !open);
    $('#panel').hidden = !open;
    panelButton.setAttribute('aria-pressed', String(open));
    draw();
  }
  panelButton.addEventListener('click', function () {
    setPanel(panelButton.getAttribute('aria-pressed') !== 'true');
  });

  // Restore defaults: ask the sim to reset itself, then redraw
  $('#restore').addEventListener('click', function () {
    if (S && S.reset) S.reset();
    draw();
  });

  // Give the sim what it needs to start: the canvas, a redraw function,
  // the empty controls area to fill with its own controls, the step card (for sims that
  // guide the learner step by step; it stays hidden unless the sim fills it), the word
  // lookup, and the parameters from outside
  // The instructions box is closed at first: the sim puts its task, hints and explanations
  // there, so the controls and the results are what the learner sees first.
  var instructions = $('#instructions-body');
  if (S && S.init) S.init({ canvas: canvas, redraw: draw, controls: $('#controls'), step: $('#step'), instructions: instructions, t: t, params: params });
  $('#instructions').hidden = !instructions.children.length;
  if (params.panel === 'closed') setPanel(false);

  // Redraw whenever the canvas changes size (window resize, phone rotation).
  // Older browsers without ResizeObserver fall back to the window resize event.
  if (window.ResizeObserver) new ResizeObserver(draw).observe(canvas);
  else window.addEventListener('resize', draw);

  // Start up: apply the language (English unless the parameters chose French),
  // which also draws for the first time
  applyLanguage();
})();