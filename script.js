(function () {
  'use strict';

  var EASE = 'cubic-bezier(.2,.9,.25,1)';

  function hexRgb(hex) {
    return [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16); }).join(',');
  }

  // ---- flip cards (Make / Play / Adapt / diverge) ----------------------------------
  var LENSES = ['make', 'play', 'adapt', 'diverge'];
  var showBack = {};

  LENSES.forEach(function (key) {
    var inner = document.getElementById(key + '-flip');
    if (!inner) return;
    var front = inner.querySelector('.gz-flip-front');
    var back = inner.querySelector('.gz-flip-back');
    var frontBtn = front.querySelector('[data-flip-toggle]');
    var backBtn = back.querySelector('[data-flip-toggle]');

    showBack[key] = function (open, moveFocus) {
      inner.style.transform = open ? 'rotateY(180deg)' : 'rotateY(0deg)';
      var visible = open ? back : front;
      var hidden = open ? front : back;
      visible.inert = false;
      visible.setAttribute('aria-hidden', 'false');
      visible.style.pointerEvents = 'auto';
      frontBtn.tabIndex = open ? -1 : 0;
      backBtn.tabIndex = open ? 0 : -1;
      if (moveFocus) (open ? backBtn : frontBtn).focus({ preventScroll: true });
      hidden.inert = true;
      hidden.setAttribute('aria-hidden', 'true');
      hidden.style.pointerEvents = 'none';
    };

    back.inert = true;
    front.addEventListener('click', function () { showBack[key](true, true); });
    backBtn.addEventListener('click', function () { showBack[key](false, true); });
  });

  // The hero shortcuts open the relevant card face. Other navigation keeps the front.
  document.querySelectorAll('[data-show-back]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      showBack[link.hash.slice(1)](true);
    });
  });

  // ---- magnet-tile hover backgrounds -----------------------------------------------------
  var ICON_SRC = {
    Make: 'lens-icons/make-icon.svg',
    Play: 'lens-icons/play-icon.svg',
    Adapt: 'lens-icons/adapt-icon.svg',
    diverge: 'lens-icons/divergence-icon.svg'
  };
  // Use the same source for inline lens artwork and every magnet tile.
  document.querySelectorAll('img[data-gz-icon]').forEach(function (img) {
    img.src = ICON_SRC[img.dataset.gzIcon];
  });
  // one theme per lens: the tile fill, its hard drop-shadow accent, and how the icon is tinted.
  var TILE_THEMES = {
    Make: { fill: '#084a8c', shadow: '#f9b233', tint: 'brightness(0) invert(1)' },
    Play: { fill: '#e8323a', shadow: '#084a8c', tint: 'brightness(0) invert(1)' },
    Adapt: { fill: '#1fb755', shadow: '#e8323a', tint: 'brightness(0) invert(1)' },
    diverge: { fill: '#f9b233', shadow: '#1fb755', tint: 'brightness(0)' }
  };
  var ALL_LENSES = ['Make', 'Play', 'Adapt', 'diverge'];
  var COLS = 20, ROWS = 10, GAP = 10, RADIUS = 170;

  var TILE_CONFIGS = [
    { sectionId: 'g-hero', tilesId: 'tiles-hero', lenses: ALL_LENSES, dark: false },
    { sectionId: 'make', tilesId: 'tiles-make', lenses: ['Make'], dark: false },
    { sectionId: 'play', tilesId: 'tiles-play', lenses: ['Play'], dark: false },
    { sectionId: 'adapt', tilesId: 'tiles-adapt', lenses: ['Adapt'], dark: true },
    { sectionId: 'diverge', tilesId: 'tiles-diverge', lenses: ['diverge'], dark: true },
    { sectionId: 'make-it-matter', tilesId: 'tiles-mim', lenses: ALL_LENSES, dark: false }
  ];

  TILE_CONFIGS.forEach(function (cfg) {
    var section = document.getElementById(cfg.sectionId);
    var container = document.getElementById(cfg.tilesId);
    if (!section || !container) return;

    var lineRgb = cfg.dark ? '0,0,0' : '255,255,255';
    var themePrep = cfg.lenses.map(function (name) {
      var th = TILE_THEMES[name];
      return {
        fillRgb: hexRgb(th.fill),
        shadowRgb: hexRgb(th.shadow),
        iconUrl: ICON_SRC[name],
        tint: th.tint
      };
    });

    // Keep the existing staggered grid. Crop excess tracks at the edges instead
    // of stretching the cells when the section has a different aspect ratio.
    var pitch = 0;
    container.style.gap = GAP + 'px';
    container.style.gridTemplateColumns = 'repeat(' + COLS + ', var(--tile-size))';
    container.style.gridTemplateRows = 'repeat(' + ROWS + ', var(--tile-size))';
    var tiles = [];
    for (var r = 0; r < ROWS; r++) {
      var rowShiftCss = (r % 2 === 0) ? '0' : '50%';
      for (var c = 0; c < COLS; c++) {
        var idx = r * COLS + c;
        var theme = themePrep[idx % themePrep.length];

        var el = document.createElement('div');
        el.className = 'gz-tile';

        var icon = document.createElement('div');
        icon.className = 'gz-tile-icon';
        icon.style.backgroundImage = 'url(' + theme.iconUrl + ')';
        icon.style.filter = theme.tint;
        el.appendChild(icon);
        container.appendChild(el);

        tiles.push({
          el: el, icon: icon, row: r, col: c,
          rowShiftCss: rowShiftCss,
          fillRgb: theme.fillRgb, shadowRgb: theme.shadowRgb
        });
      }
    }

    var mag = { x: -9999, y: -9999 };
    var pending = 0;
    var gridSize = new ResizeObserver(function (entries) {
      var rect = entries[0].contentRect;
      pitch = Math.ceil(Math.max((rect.width + GAP) / COLS, (rect.height + GAP) / ROWS));
      container.style.setProperty('--tile-size', Math.max(0, pitch - GAP) + 'px');
    });
    gridSize.observe(container);

    function update() {
      pending = 0;
      var half = (pitch - GAP) / 2;
      for (var i = 0; i < tiles.length; i++) {
        var t = tiles[i];
        var rowShift = (t.row % 2 === 0) ? 0 : half;
        var dx = mag.x - (t.col * pitch + half + rowShift);
        var dy = mag.y - (t.row * pitch + half);
        var dist = Math.hypot(dx, dy);
        var v = dist >= RADIUS ? 0 : 1 - dist / RADIUS;
        var e = v * v;
        var lift = (4.5 * v).toFixed(1);
        var eStr = e.toFixed(3);

        t.el.style.zIndex = v > 0 ? Math.round(v * 100) : 0;
        t.el.style.backgroundColor = 'rgba(' + t.fillRgb + ',' + eStr + ')';
        t.el.style.borderColor = 'rgba(' + lineRgb + ',' + (0.3 * e).toFixed(3) + ')';
        t.el.style.transform = 'translateX(' + t.rowShiftCss + ') translateY(-' + lift + 'px)';
        t.el.style.boxShadow = e > 0.01 ? '9px 9px 0 rgba(' + t.shadowRgb + ',' + eStr + ')' : 'none';
        t.icon.style.opacity = eStr;
      }
    }

    section.addEventListener('mousemove', function (e) {
      var r = section.getBoundingClientRect();
      mag = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (!pending) pending = requestAnimationFrame(update);
    });

    section.addEventListener('mouseleave', function () {
      cancelAnimationFrame(pending);
      mag = { x: -9999, y: -9999 };
      update();
    });
  });

  // ---- rail progress, scroll-triggered reveals, section tracking ------------------------
  var railLinks = Array.prototype.slice.call(document.querySelectorAll('[data-rail]'));
  var current = 0;

  function updateRail() {
    railLinks.forEach(function (a) {
      var sectionIdx = Number(a.dataset.rail);
      var active = current === sectionIdx;
      if (active) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
      a.style.background = active ? a.dataset.color : 'transparent';
      a.style.color = active ? a.dataset.fg : '#8c8c94';
      a.style.borderColor = active ? a.dataset.color : '#3f3f46';
      a.style.boxShadow = active ? '4px 4px 0 #f7f7f7' : 'none';
    });
  }

  var scrollRoot = document.getElementById('gz-scroll');
  var sections = Array.prototype.slice.call(scrollRoot.querySelectorAll('section[data-gz-section]'));

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) {
        var key = en.target.id;
        if (showBack[key]) showBack[key](false);
        return;
      }
      if (en.intersectionRatio < 0.5) return;
      var idx = sections.indexOf(en.target);
      if (idx !== current) {
        current = idx;
        updateRail();
      }
      en.target.querySelectorAll('[data-reveal]').forEach(function (el, i) {
        el.animate(
          [{ opacity: 0, transform: 'translateY(44px)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 620, delay: 90 * i, easing: EASE, fill: 'backwards' }
        );
      });
      var letter = en.target.querySelector('[data-letter]');
      if (letter) {
        var style = getComputedStyle(letter);
        var t = style.transform;
        var base = (t && t !== 'none') ? t + ' ' : '';
        letter.animate(
          [{ opacity: 0, transform: base + 'translateX(var(--letter-entry, 80px))' },
           { opacity: style.opacity, transform: base + 'translateX(0px)' }],
          { duration: 800, easing: EASE, fill: 'backwards' }
        );
      }
    });
  }, { root: scrollRoot, threshold: 0.5 });

  sections.forEach(function (s) { io.observe(s); });
})();
