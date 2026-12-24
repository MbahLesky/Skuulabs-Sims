(function () {
  var tokens = window.SKUU_TOKENS;

  // ---------- Small helpers ----------

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function isColour(value) {
    return typeof value === 'string' && (value.indexOf('#') === 0 || value.indexOf('rgb') === 0);
  }

  // Upper-case first letter, for section titles made from category names
  function titleCase(word) {
    return word.charAt(0).toUpperCase() + word.slice(1);
  }

  // Every item the search box can hide: { node, text, section }
  var items = [];

  function addItem(node, section, words) {
    var text = words.join(' ').toLowerCase();
    node.setAttribute('data-find', text);
    items.push({ node: node, text: text, section: section });
  }

  // ---------- Tokens ----------

  var tokenSection = document.getElementById('sec-tokens');
  var colourBox = document.getElementById('token-colours');
  var otherBox = document.getElementById('token-other');

  Object.keys(tokens).forEach(function (group) {
    Object.keys(tokens[group]).forEach(function (name) {
      var value = String(tokens[group][name]);
      var label = group + ' / ' + name;

      if (isColour(value)) {
        // A compact row: the colour on the left, its name and value on the right
        var card = el('div', 'swatch');
        var chip = el('div', 'chip');
        chip.style.background = value;
        var text = el('div', 'swatch-text');
        text.appendChild(el('div', 'name', label));
        text.appendChild(el('div', 'value', value));
        card.appendChild(chip);
        card.appendChild(text);
        colourBox.appendChild(card);
        addItem(card, tokenSection, ['token', group, name, value]);
      } else {
        var row = el('div', 'value-row');
        row.appendChild(el('span', 'name', label));
        row.appendChild(el('span', 'value', value));
        otherBox.appendChild(row);
        addItem(row, tokenSection, ['token', group, name, value]);
      }
    });
  });

  // ---------- Materials and components ----------

  var lab = window.SKUU_LAB || {};          // the registry: every component adds itself here
  var showBoxes = document.getElementById('show-boxes');

  // The box shapes every specimen is drawn in (sizes in CSS pixels)
  var SHAPES = [
    { name: 'Tall',   w: 120, h: 220 },
    { name: 'Wide',   w: 240, h: 120 },
    { name: 'Square', w: 160, h: 160 },
    { name: 'Large',  w: 220, h: 440 }
  ];
  // The one shape a closed card shows, so the page stays short
  var PREVIEW = { name: 'Square', w: 160, h: 160 };
  var PAD = 8;                               // space between the canvas edge and the box
  var CATEGORY_ORDER = ['glassware', 'fittings', 'materials', 'measurement', 'computing', 'maths', 'interaction'];

  // Canvases only get painted once they are visible: a closed card paints just its preview.
  // Each card keeps its own list, so opening it paints its canvases then, not at page load.
  var previewJobs = [];
  var cards = [];                            // { node, details, jobs, painted }

  // Paint one specimen into one canvas, in one box shape
  function paint(canvas, component, specimen, shape) {
    var dpr = window.devicePixelRatio || 1;
    // More pixels inside the canvas on sharp screens, same size on the page
    canvas.width = Math.round(shape.w * dpr);
    canvas.height = Math.round(shape.h * dpr);
    canvas.style.width = shape.w + 'px';
    canvas.style.height = shape.h + 'px';

    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, shape.w, shape.h);

    // The box the component is allowed to draw in
    var box = { x: PAD, y: PAD, w: shape.w - 2 * PAD, h: shape.h - 2 * PAD };

    // save and restore undo anything the component changes (colours, fonts, transforms)
    // so one component can never affect the next one.
    var failure = null;
    ctx.save();
    try {
      component.draw(ctx, box, specimen.props);
    } catch (err) {
      failure = err;
      console.error('Component failed:', specimen.label, err);
    }
    ctx.restore();

    // A bug in one component shows up on its own canvas, and every other card still works
    if (failure) {
      ctx.save();
      ctx.fillStyle = tokens.interface.text;
      ctx.font = '12px ' + tokens.interface.fontStack;
      ctx.textBaseline = 'top';
      ctx.fillText('Error:', PAD, PAD, box.w);
      ctx.fillText(String(failure.message), PAD, PAD + 16, box.w);
      ctx.restore();
    }

    // Optional dashed outline of the box
    if (showBoxes.checked) {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = tokens.interface.textMuted;
      ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
      ctx.restore();
    }
  }

  // A canvas in a figure with a caption, and the job that paints it
  function makeFigure(component, title, specimen, shape, caption) {
    var figure = el('figure', 'shape');
    var canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', title + ', ' + specimen.label + ', ' + shape.name + ' box');
    // Sized before painting, so a closed card already takes its final space
    canvas.style.width = shape.w + 'px';
    canvas.style.height = shape.h + 'px';
    figure.appendChild(canvas);
    figure.appendChild(el('figcaption', null, caption));
    return { figure: figure, job: function () { paint(canvas, component, specimen, shape); } };
  }

  // Build one card from one component, following the standard contract.
  // Closed, it shows the first specimen in one box. Open, it shows every specimen in every box.
  function makeCard(key, component, section) {
    var title = component.title || key;
    var category = component.category || 'uncategorised';
    var card = el('article', 'card');
    card.id = 'c-' + key;
    card.appendChild(el('h4', null, title));
    card.appendChild(el('div', 'meta', category + ' · SKUU_LAB.' + key));
    if (component.description) card.appendChild(el('p', 'desc', component.description));
    addItem(card, section, [title, 'SKUU_LAB.' + key, category, component.description || '']);

    // Components with sounds get a button for each, to hear them on their own
    if (component.soundDemos && component.soundDemos.length) {
      var sounds = el('div', 'sounds');
      component.soundDemos.forEach(function (demo) {
        var button = el('button', 'sound-demo', '▶ ' + demo.label);
        button.type = 'button';
        button.addEventListener('click', demo.play);
        sounds.appendChild(button);
      });
      card.appendChild(sounds);
    }

    // Components with nothing to draw (like a helper) get a card with no canvases
    var specimens = component.specimens || [];
    if (typeof component.draw !== 'function' || specimens.length === 0) {
      card.appendChild(el('p', 'empty', 'Nothing to draw.'));
      return card;
    }

    // The preview: first specimen, one box
    var preview = makeFigure(component, title, specimens[0], PREVIEW,
      specimens[0].label + (specimens.length > 1 ? ' (1 of ' + specimens.length + ')' : ''));
    preview.figure.classList.add('preview');
    card.appendChild(preview.figure);
    previewJobs.push(preview.job);

    // Everything else, folded away until asked for
    var details = el('details', 'more');
    var summary = el('summary', null,
      specimens.length + (specimens.length === 1 ? ' specimen' : ' specimens') + ' in ' + SHAPES.length + ' boxes');
    details.appendChild(summary);

    var entry = { node: card, details: details, jobs: [], painted: false };
    specimens.forEach(function (specimen) {
      var block = el('div', 'specimen');
      block.appendChild(el('div', 'specimen-label', specimen.label));
      var row = el('div', 'shapes');
      SHAPES.forEach(function (shape) {
        var f = makeFigure(component, title, specimen, shape, shape.name);
        row.appendChild(f.figure);
        entry.jobs.push(f.job);
      });
      block.appendChild(row);
      details.appendChild(block);
    });

    // Open: the card takes the whole row, so the boxes have room, and its canvases get painted
    details.addEventListener('toggle', function () {
      card.classList.toggle('open', details.open);
      if (details.open && !entry.painted) {
        entry.jobs.forEach(function (job) { job(); });
        entry.painted = true;
      }
    });

    card.appendChild(details);
    cards.push(entry);
    return card;
  }

  // One section of the page: a heading and a grid of cards
  var library = document.getElementById('library');
  var noMatch = document.getElementById('no-match');

  function makeSection(id, title, entries) {
    var section = el('section', 'lib-section');
    section.id = id;
    section.setAttribute('data-title', title);
    section.appendChild(el('h2', null, title));
    var grid = el('div', 'cards');
    entries.forEach(function (e) { grid.appendChild(makeCard(e.key, e.component, section)); });
    section.appendChild(grid);
    library.insertBefore(section, tokenSection);   // components first, tokens last
    return section;
  }

  // Turn the registry into a list: materials first, then each category in a fixed order,
  // with any unknown categories after the known ones
  var entries = Object.keys(lab).map(function (key) { return { key: key, component: lab[key] }; });
  var categories = CATEGORY_ORDER.slice();
  var materialsIndex = categories.indexOf('materials');
  categories.splice(materialsIndex, 1);
  categories.unshift('materials');
  entries.forEach(function (e) {
    var c = e.component.category || 'uncategorised';
    if (categories.indexOf(c) === -1) categories.push(c);
  });

  categories.forEach(function (category) {
    var inCategory = entries.filter(function (e) { return (e.component.category || 'uncategorised') === category; });
    if (inCategory.length === 0) return;
    makeSection('sec-' + category, titleCase(category), inCategory);
  });

  // ---------- Contents: one link per section, with a count ----------

  var tocList = document.getElementById('toc-links');
  var sections = Array.prototype.slice.call(document.querySelectorAll('.lib-section'));
  var tocLinks = {};

  sections.forEach(function (section) {
    var li = el('li');
    var a = el('a');
    a.href = '#' + section.id;
    a.appendChild(el('span', 'toc-name', section.getAttribute('data-title')));
    a.appendChild(el('span', 'toc-count'));
    li.appendChild(a);
    tocList.appendChild(li);
    tocLinks[section.id] = a;
  });

  // ---------- Search ----------

  var find = document.getElementById('find');
  var findStatus = document.getElementById('find-status');

  function applyFind() {
    var words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
    var shown = {};
    var shownCards = 0;
    items.forEach(function (item) {
      // Every word has to appear somewhere in the item, in any order
      var match = words.every(function (w) { return item.text.indexOf(w) !== -1; });
      item.node.hidden = !match;
      if (match) {
        shown[item.section.id] = (shown[item.section.id] || 0) + 1;
        if (item.node.classList.contains('card')) shownCards++;
      }
    });

    var total = {};
    items.forEach(function (item) { total[item.section.id] = (total[item.section.id] || 0) + 1; });

    var anything = false;
    sections.forEach(function (section) {
      var n = shown[section.id] || 0;
      section.hidden = n === 0;
      if (n > 0) anything = true;
      // The "Other values" heading goes with its list
      var others = section.querySelector('#token-other');
      if (others) {
        var heading = others.previousElementSibling;
        var anyOther = Array.prototype.some.call(others.children, function (c) { return !c.hidden; });
        heading.hidden = !anyOther;
      }
      var link = tocLinks[section.id];
      link.querySelector('.toc-count').textContent = words.length ? n + '/' + total[section.id] : String(n);
      link.classList.toggle('none', n === 0);
    });
    noMatch.hidden = anything;
    findStatus.textContent = words.length
      ? shownCards + (shownCards === 1 ? ' component matches' : ' components match')
      : '';
  }

  find.addEventListener('input', applyFind);
  // Escape empties the box, the quick way back to everything
  find.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && find.value) {
      find.value = '';
      applyFind();
    }
  });
  applyFind();

  // ---------- Open all and close all (only the cards the search is showing) ----------

  function setAll(open) {
    cards.forEach(function (c) {
      if (!c.node.hidden) c.details.open = open;
    });
  }
  document.getElementById('open-all').addEventListener('click', function () { setAll(true); });
  document.getElementById('close-all').addEventListener('click', function () { setAll(false); });

  // ---------- Highlight the section being read ----------

  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (seen) {
      seen.forEach(function (s) {
        if (s.isIntersecting) {
          Object.keys(tocLinks).forEach(function (id) { tocLinks[id].classList.toggle('current', id === s.target.id); });
        }
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    sections.forEach(function (s) { observer.observe(s); });
  }

  // ---------- Painting ----------

  // Paint the previews once, and repaint whatever is painted when the checkbox changes
  function paintAll() {
    previewJobs.forEach(function (job) { job(); });
    cards.forEach(function (c) {
      if (c.painted) c.jobs.forEach(function (job) { job(); });
    });
  }
  showBoxes.addEventListener('change', paintAll);
  paintAll();
})();
