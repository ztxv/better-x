/*
 * What moves on the page. Everything here follows the scroll position, except the themes on the
 * display at the top (they have a pause button) and the search in the library tile (it plays once).
 * With reduced motion, each scene is shown already finished.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var all = function (selector, from) { return Array.prototype.slice.call((from || document).querySelectorAll(selector)); };
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.toggle('still', still);
  var clamp = function (n) { return n < 0 ? 0 : n > 1 ? 1 : n; };
  var ease = function (n) { n = clamp(n); return n * n * (3 - 2 * n); };
  /** How far through a tall, pinned section the page is, 0 to 1. */
  var through = function (section) {
    var box = section.getBoundingClientRect();
    return clamp(-box.top / (box.height - innerHeight));
  };
  var near = function (section) {
    var box = section.getBoundingClientRect();
    return box.bottom > -200 && box.top < innerHeight + 200;
  };

  /* ---------------------------------------------------------------- the display */
  var hero = $('hero');
  var stage = hero.querySelector('.stage');
  var screens = all('.screen img', hero);
  var at = 0;
  var timer = null;
  function show(next) {
    screens[at].classList.remove('on');
    at = next % screens.length;
    screens[at].classList.add('on');
    $('hero-name').textContent = screens[at].dataset.name;
    document.documentElement.style.setProperty('--glow', screens[at].dataset.glow);
  }
  function play(on) {
    clearInterval(timer);
    timer = on ? setInterval(function () { if (near(stage) && !document.hidden) show(at + 1); }, 3600) : null;
    $('hero-pause').parentNode.classList.toggle('paused', !on);
    $('hero-pause').setAttribute('aria-label', on ? 'Pause the themes' : 'Play the themes');
  }
  $('hero-pause').addEventListener('click', function () {
    if (!timer) show(at + 1);
    play(!timer);
  });
  play(!still);
  // The later screens are fetched once the page is up, so the first change isn't to a blank one.
  addEventListener('load', function () { screens.forEach(function (img) { img.loading = 'eager'; }); });
  function drawHero() {
    var box = stage.getBoundingClientRect();
    stage.style.setProperty('--p', still ? 1 : ease((innerHeight * 0.66 - box.top) / (innerHeight * 0.6)).toFixed(4));
  }

  /* ---------------------------------------------------------------- the feed */
  var clean = $('clean-scene');
  var feed = clean.querySelector('.feed');
  var inner = clean.querySelector('.feed-in');
  var cells = all('.cell', inner).map(function (node) {
    return { node: node, junk: node.dataset.junk === undefined ? -1 : Number(node.dataset.junk), h: 0 };
  });
  var words = all('.says p', clean);
  var KINDS = words.length - 1;
  function measure() {
    var wide = inner.clientWidth;
    cells.forEach(function (cell) {
      cell.h = all('img', cell.node).reduce(function (sum, img) { return sum + (img.getAttribute('height') / img.getAttribute('width')) * wide; }, 0);
    });
  }
  /** Where the middle of the feed's view should be while kind `k` leaves; past the last, its top. */
  function middle(k) {
    var view = feed.clientHeight;
    if (k >= KINDS) return view * 0.5 - view * 0.14;
    var y = 0;
    for (var i = 0; i < cells.length; i++) {
      if (cells[i].junk === k) return y + cells[i].h / 2;
      if (cells[i].junk < 0 || cells[i].junk > k) y += cells[i].h;
    }
    return y;
  }
  function drawClean() {
    var q = still ? KINDS + 1 : through(clean) * (KINDS + 0.9) - 0.1;
    var k = Math.min(Math.max(Math.floor(q), 0), KINDS);
    var t = clamp(q - k);
    var hush = k < KINDS ? ease(t / 0.22) * (1 - ease((t - 0.5) / 0.3)) : 0;
    cells.forEach(function (cell) {
      var left = 1;
      if (cell.junk >= 0) left = cell.junk < k ? 0 : cell.junk === k ? 1 - ease((t - 0.5) / 0.4) : 1;
      var seen = cell.junk === k ? 1 - ease((t - 0.36) / 0.3) : left ? 1 - 0.66 * hush : 0;
      cell.node.style.height = (cell.h * left).toFixed(1) + 'px';
      cell.node.style.opacity = seen.toFixed(3);
      cell.node.style.transform = cell.junk === k && seen < 1 ? 'scale(' + (0.9 + 0.1 * seen).toFixed(4) + ')' : '';
      cell.node.style.filter = cell.junk === k && seen < 1 && seen > 0 ? 'blur(' + ((1 - seen) * 14).toFixed(1) + 'px)' : '';
    });
    var target = k < KINDS ? middle(k) + (middle(k + 1) - middle(k)) * ease((t - 0.5) / 0.5) : middle(KINDS);
    inner.style.transform = 'translate3d(0,' + (feed.clientHeight / 2 - target).toFixed(1) + 'px,0)';
    words.forEach(function (word, i) {
      word.classList.toggle('is', i === k);
      word.classList.toggle('was', i < k);
    });
    clean.classList.toggle('done', k === KINDS);
  }

  /* ---------------------------------------------------------------- the themes */
  var apart = $('themes');
  var sheets = all('.sheet', apart);
  function drawApart() {
    var p = still ? 1 : through(apart);
    var tilt = ease(p / 0.5);
    var open = ease((p - 0.16) / 0.72);
    var small = innerWidth < 760;
    var gap = 2 + open * Math.min(innerHeight * 0.05, small ? 30 : 52);
    apart.style.setProperty('--open', open.toFixed(3));
    var size = 1 - tilt * (small ? 0.26 : 0.38);
    var mid = (sheets.length - 1) / 2;
    sheets.forEach(function (sheet, i) {
      sheet.style.transform = 'scale(' + size.toFixed(4) + ') rotateX(' + (tilt * 58).toFixed(2) + 'deg) rotateZ(' + (tilt * 44).toFixed(2) + 'deg) translateZ(' + ((i - mid * open - (1 - open) * (sheets.length - 1)) * gap).toFixed(1) + 'px)';
    });
  }

  /* ---------------------------------------------------------------- the sentence */
  var lit = document.querySelector('.lit');
  var said = lit.textContent.trim().split(/\s+/);
  lit.innerHTML = '';
  said.forEach(function (word, i) {
    if (i) lit.append(' ');
    var span = document.createElement('span');
    span.textContent = word;
    lit.append(span);
  });
  var spans = all('span', lit);
  function drawLit() {
    var box = lit.getBoundingClientRect();
    var p = still ? 1 : clamp((innerHeight * 0.86 - box.top) / (innerHeight * 0.36 + box.height));
    spans.forEach(function (span, i) { span.style.opacity = (0.2 + 0.8 * clamp(p * (spans.length + 4) - i - 1)).toFixed(3); });
  }

  /* ---------------------------------------------------------------- following the scroll */
  var due = false;
  function draw() {
    due = false;
    if (near(hero)) drawHero();
    if (near(clean)) drawClean();
    if (near(apart)) drawApart();
    if (near(lit)) drawLit();
  }
  function ask() { if (!due) { due = true; requestAnimationFrame(draw); } }
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', function () { measure(); ask(); });
  measure();
  drawHero(); drawClean(); drawApart(); drawLit();

  /* ---------------------------------------------------------------- the search, typed once */
  var typing = $('typing');
  var frames = all('img', typing);
  function frame(n) { frames.forEach(function (img, i) { img.classList.toggle('on', i === n); }); }
  if (!still) {
    frame(0);
    new IntersectionObserver(function (entries, watch) {
      if (!entries[0].isIntersecting) return;
      watch.disconnect();
      frames.forEach(function (img, n) { if (n) setTimeout(function () { frame(n); }, 700 + n * 210); });
    }, { threshold: 0.45 }).observe(typing);
  }

  /* ---------------------------------------------------------------- the film */
  var film = $('film');
  var video = film.querySelector('video');
  $('film-open').addEventListener('click', function () { film.showModal(); video.play().catch(function () {}); });
  $('film-close').addEventListener('click', function () { film.close(); });
  film.addEventListener('click', function (event) { if (event.target === film) film.close(); });
  film.addEventListener('close', function () { video.pause(); });
})();
