/* Pulse launch page — scroll choreography and interactions (concept) */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduced = function () { return root.classList.contains('rm'); };
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  requestAnimationFrame(function () { root.classList.add('is-loaded'); });

  /* ---------- scroll scenes ---------- */
  var scenes = [].map.call(document.querySelectorAll('[data-scene]'), function (el) {
    var pinned = !!el.querySelector('.hero__stage, .film__stage, .wrist__stage');
    var vars = [].map.call(el.querySelectorAll('[data-var]'), function (v) {
      var r = v.getAttribute('data-range').split(',').map(parseFloat);
      return { el: v, name: '--' + v.getAttribute('data-var'), a: r[0], b: r[1], inv: v.hasAttribute('data-invert'), rm: v.hasAttribute('data-rm') ? parseFloat(v.getAttribute('data-rm')) : 1, last: -1 };
    });
    var counters = [].slice.call(el.querySelectorAll('[data-count]'));
    return { el: el, pinned: pinned, vars: vars, counters: counters };
  });

  function sceneProgress(s, vh) {
    var r = s.el.getBoundingClientRect();
    if (s.pinned) return clamp(-r.top / Math.max(1, r.height - vh));
    return clamp((vh - r.top) / (vh + r.height));
  }

  function updateScenes() {
    var vh = window.innerHeight, rm = reduced();
    scenes.forEach(function (s) {
      var p = rm ? 0 : sceneProgress(s, vh);
      s.vars.forEach(function (v) {
        var t = rm ? v.rm : ease(clamp((p - v.a) / (v.b - v.a)));
        if (v.inv && !rm) t = 1 - t;
        t = Math.round(t * 1000) / 1000;
        if (t !== v.last) { v.el.style.setProperty(v.name, t); v.last = t; }
      });
      s.counters.forEach(function (c) {
        var host = c.closest('[data-var]');
        var t = host ? parseFloat(host.style.getPropertyValue('--' + c.getAttribute('data-count-var'))) || 0 : 1;
        c.textContent = Math.round(parseInt(c.getAttribute('data-count'), 10) * (rm ? 1 : t));
      });
    });
  }

  /* ---------- statement: words light up with scroll ---------- */
  var words = [];
  [].forEach.call(document.querySelectorAll('[data-words]'), function (p) {
    function split(node, cls) {
      [].slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            var s = document.createElement('span');
            s.className = 'w' + (cls ? ' ' + cls : '');
            s.textContent = part;
            frag.appendChild(s);
            words.push(s);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1) {
          split(n, n.className || cls);
        }
      });
    }
    split(p, '');
    p._words = words.slice();
  });
  var statement = document.querySelector('[data-words]');
  function updateWords() {
    if (!statement) return;
    var r = statement.getBoundingClientRect(), vh = window.innerHeight;
    var t = clamp((vh * .82 - r.top) / (r.height + vh * .35));
    var n = reduced() ? words.length : Math.round(t * words.length);
    for (var i = 0; i < words.length; i++) {
      var on = i < n;
      if (words[i]._on !== on) { words[i].classList.toggle('on', on); words[i]._on = on; }
    }
  }

  /* ---------- header ---------- */
  var header = document.querySelector('.site-header');

  // The logo links to #top, the sticky header, which is always "in view", so the browser
  // would not move. Scroll to 0 ourselves and keep the address free of the anchor.
  var brand = document.querySelector('.brand');
  if (brand) brand.addEventListener('click', function (e) {
    e.preventDefault();
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo({ top: 0, left: 0, behavior: reduced() ? 'instant' : 'smooth' });
  });

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      updateScenes();
      updateWords();
      header.classList.toggle('is-scrolled', window.scrollY > 8);
      maybePlayFilm();
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /* ---------- reveals (visible at rest; only below-the-fold items are armed) ---------- */
  var rvEls = [].slice.call(document.querySelectorAll('.rv'));
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.remove('rv-armed'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    rvEls.forEach(function (el) {
      if (el.getBoundingClientRect().top > window.innerHeight) {
        var sibs = [].slice.call(el.parentNode.children).filter(function (c) { return c.classList.contains('rv'); });
        el.style.transitionDelay = (sibs.indexOf(el) * 0.08) + 's';
        el.classList.add('rv-armed');
        io.observe(el);
      }
    });
  }

  /* ---------- film ---------- */
  var video = document.getElementById('film-video');
  var playBtn = document.getElementById('film-play');
  var mutedByPolicy = false;
  var soundHint = document.getElementById('film-sound-hint');
  var filmFrame = document.querySelector('.hero__film');
  var heroCopy = document.querySelector('.hero__copy');
  var heroSec = document.querySelector('.hero');
  var userPaused = false;
  var FULL_AT = .66;   // scene progress where the film frame is full screen (film range ends at .62)

  // The film plays only at full screen. Before that the button scrolls the page there.
  function filmState() {
    var shrink = parseFloat(filmFrame.style.getPropertyValue('--t-shrink'));
    if (isNaN(shrink)) shrink = 1;
    return { full: !reduced() && shrink <= .01, rest: shrink >= .97 };
  }
  function setPlayLabel() {
    if (!video) return;
    var st = filmState(), inFullscreen = document.fullscreenElement === video;
    if (st.full || inFullscreen) {
      var playing = !video.paused;
      playBtn.textContent = playing ? 'Metti in pausa' : 'Riprendi il film';
      playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    } else {
      playBtn.textContent = 'Guarda il film';
      playBtn.removeAttribute('aria-pressed');
    }
  }
  // The film always plays with sound. Browsers refuse sound until the visitor has clicked,
  // tapped or pressed a key on the page (scrolling does not count); until then it plays muted
  // and the sound comes on at the first such interaction.
  function playFilm() {
    if (!video) return;
    video.muted = false;
    var pr = video.play();
    if (pr && pr.catch) pr.catch(function () {
      mutedByPolicy = true;
      video.muted = true;
      soundHint.hidden = false;
      var p2 = video.play();
      if (p2 && p2.catch) p2.catch(function () {});
    });
  }
  function unmuteOnGesture() {
    if (!video || !mutedByPolicy) return;
    mutedByPolicy = false;
    soundHint.hidden = true;
    video.muted = false;
    if (!video.paused) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
  }
  ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) {
    document.addEventListener(ev, unmuteOnGesture, { capture: true, passive: true });
  });
  function maybePlayFilm() {
    if (heroCopy) {
      // the headline leaves as the film grows; keep it out of tab order while hidden
      var tc = parseFloat(heroCopy.style.getPropertyValue('--t-copy')) || 0;
      heroCopy.inert = !reduced() && tc < .05;
    }
    if (!video) return;
    if (reduced()) { setPlayLabel(); return; }
    var st = filmState();
    var r = heroSec.getBoundingClientRect();
    var inView = r.bottom > 80 && r.top < window.innerHeight;
    if (st.full && inView) {
      if (!userPaused && video.paused) playFilm();
    } else {
      soundHint.hidden = true;
      if (!video.paused) video.pause();
      userPaused = false;
      if (st.rest && video.currentTime > 0 && !video.seeking) video.currentTime = 0;
    }
    setPlayLabel();
  }
  function scrollToFullFilm() {
    var top = heroSec.getBoundingClientRect().top + window.scrollY;
    var y = top + FULL_AT * (heroSec.offsetHeight - window.innerHeight) + 4;
    window.scrollTo({ top: y, behavior: 'smooth' });
  }
  if (video) {
    video.addEventListener('play', setPlayLabel);
    video.addEventListener('pause', setPlayLabel);
    playBtn.addEventListener('click', function () {
      if (reduced()) {
        // no scroll animation: open the film in the browser's own full screen instead
        if (document.fullscreenElement === video) { video.paused ? playFilm() : video.pause(); return; }
        if (video.requestFullscreen) {
          video.requestFullscreen().then(playFilm).catch(function () {});
        }
        return;
      }
      if (!filmState().full) { userPaused = false; scrollToFullFilm(); return; }
      if (video.paused) { userPaused = false; playFilm(); } else { userPaused = true; video.pause(); }
    });
    document.addEventListener('fullscreenchange', function () {
      if (document.fullscreenElement !== video && reduced()) { video.pause(); video.currentTime = 0; }
      setPlayLabel();
    });
  }

  /* ---------- bento: expanding cards ---------- */
  var cards = [].slice.call(document.querySelectorAll('[data-card]'));
  function setOpen(card, open) {
    card.classList.toggle('is-open', open);
    var btn = card.querySelector('.card__toggle');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    var title = card.querySelector('h3').textContent;
    btn.setAttribute('aria-label', (open ? 'Chiudi: ' : 'Mostra i dettagli: ') + title);
  }
  function toggleCard(card) {
    var willOpen = !card.classList.contains('is-open');
    var apply = function () {
      cards.forEach(function (c) { setOpen(c, c === card ? willOpen : false); });
    };
    if (document.startViewTransition && !reduced()) {
      var vt = document.startViewTransition(apply);
      vt.finished.then(function () { if (willOpen) ensureVisible(card); });
    } else { apply(); if (willOpen) ensureVisible(card); }
  }
  function ensureVisible(card) {
    var r = card.getBoundingClientRect();
    if (r.top < 80 || r.top > window.innerHeight * .6) {
      window.scrollTo({ top: window.scrollY + r.top - 96, behavior: reduced() ? 'auto' : 'smooth' });
    }
  }
  cards.forEach(function (card) {
    card.querySelector('.card__toggle').addEventListener('click', function (e) { e.stopPropagation(); toggleCard(card); });
    card.addEventListener('click', function (e) {
      if (e.target.closest('button, a, input, select')) return;
      toggleCard(card);
    });
  });
  // colourway swatches
  [].forEach.call(document.querySelectorAll('.c-editions'), function (card) {
    var imgs = card.querySelectorAll(':scope > .card__media img');
    [].forEach.call(card.querySelectorAll('.swatch'), function (sw) {
      sw.addEventListener('click', function (e) {
        e.stopPropagation();
        var i = +sw.getAttribute('data-ed');
        [].forEach.call(card.querySelectorAll('.swatch'), function (o) { o.setAttribute('aria-pressed', o === sw ? 'true' : 'false'); });
        [].forEach.call(imgs, function (im, k) { im.classList.toggle('on', k === i); });
      });
    });
  });

  // spec views: one colourway for all three views
  [].forEach.call(document.querySelectorAll('[data-cw-group]'), function (group) {
    var target = document.querySelector('[data-cw-target]');
    [].forEach.call(group.querySelectorAll('.swatch'), function (sw) {
      sw.addEventListener('click', function () {
        var cw = sw.getAttribute('data-cw');
        [].forEach.call(group.querySelectorAll('.swatch'), function (o) { o.setAttribute('aria-pressed', o === sw ? 'true' : 'false'); });
        [].forEach.call(target.querySelectorAll('img[data-cw]'), function (im, k) {
          var on = im.getAttribute('data-cw') === cw;
          im.style.transitionDelay = on && !reduced() ? (Math.floor(k / 3) * 0.08) + 's' : '0s';
          im.classList.toggle('on', on);
        });
      });
    });
  });

  /* ---------- app previews ---------- */
  var screens = {};
  [].forEach.call(document.querySelectorAll('.screen'), function (s) { screens[s.id.replace('screen-', '')] = s; });
  var tabs = [].slice.call(document.querySelectorAll('.segmented [role="tab"]'));
  var steps = [].slice.call(document.querySelectorAll('#app-steps .step'));
  var mobileDesc = document.getElementById('app-mobile-desc');
  steps.forEach(function (st) { mobileDesc.appendChild(st.cloneNode(true)); });
  var mobileSteps = [].slice.call(mobileDesc.querySelectorAll('.step'));
  var current = 'recovery';
  var wipeTimer;

  function setScreen(name) {
    if (name === current || !screens[name]) return;
    var prev = screens[current];
    clearTimeout(wipeTimer);
    Object.keys(screens).forEach(function (k) { screens[k].classList.remove('was-active'); });
    prev.classList.remove('is-active');
    prev.classList.add('was-active');
    screens[name].classList.add('is-active');
    wipeTimer = setTimeout(function () { prev.classList.remove('was-active'); }, reduced() ? 0 : 850);
    current = name;
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-go') === name;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    steps.concat(mobileSteps).forEach(function (st) { st.classList.toggle('is-active', st.getAttribute('data-step') === name); });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { setScreen(t.getAttribute('data-go')); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var n = tabs[(i + d + tabs.length) % tabs.length];
      n.focus(); n.click();
    });
  });
  if ('IntersectionObserver' in window) {
    var stepIO = new IntersectionObserver(function (entries) {
      if (!window.matchMedia('(min-width: 901px)').matches) return;
      entries.forEach(function (e) { if (e.isIntersecting) setScreen(e.target.getAttribute('data-step')); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(function (st) { stepIO.observe(st); });
  }

  /* ---------- FAQ: smooth height ---------- */
  [].forEach.call(document.querySelectorAll('.qa'), function (d) {
    var summary = d.querySelector('summary'), body = d.querySelector('.qa__body'), anim;
    summary.addEventListener('click', function (e) {
      if (reduced() || !body.animate) return;
      e.preventDefault();
      if (anim) anim.cancel();
      if (d.open) {
        var h = body.offsetHeight;
        anim = body.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.65,0,.35,1)' });
        anim.onfinish = function () { d.open = false; anim = null; };
      } else {
        d.open = true;
        var full = body.offsetHeight;
        anim = body.animate([{ height: '0px', opacity: 0 }, { height: full + 'px', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,.7,.1,1)' });
        anim.onfinish = function () { anim = null; };
      }
    });
  });

  /* ---------- demo form ---------- */
  var form = document.getElementById('demo-form');
  var fields = document.getElementById('form-fields');
  var done = document.getElementById('form-done');
  var email = document.getElementById('f-email'), emailErr = document.getElementById('f-email-err');
  var name = document.getElementById('f-name');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var ok = true;
    if (!name.value.trim()) { name.setAttribute('aria-invalid', 'true'); ok = false; } else name.removeAttribute('aria-invalid');
    var emailOk = email.value.trim() && email.checkValidity();
    emailErr.hidden = !!emailOk;
    if (!emailOk) { email.setAttribute('aria-invalid', 'true'); ok = false; } else email.removeAttribute('aria-invalid');
    if (!ok) { (name.value.trim() ? email : name).focus(); return; }
    var fmt = form.querySelector('input[name="format"]:checked').value.toLowerCase();
    document.getElementById('done-text').textContent =
      'Grazie, ' + name.value.trim().split(' ')[0] + '. In una versione reale ti scriveremmo a ' + email.value.trim() +
      ' per organizzare una demo ' + fmt + '. Questa è una pagina di concept, quindi non è stato inviato nulla.';
    fields.style.display = 'none';
    done.hidden = false;
    done.focus();
  });
  document.getElementById('form-reset').addEventListener('click', function () {
    done.hidden = true; fields.style.display = 'contents'; name.focus();
  });

  /* ---------- system reduced-motion setting ---------- */
  var mq = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  function onMotionChange(e) {
    root.classList.toggle('rm', e.matches);
    if (e.matches && video && !video.paused) video.pause();
    updateScenes(); updateWords(); maybePlayFilm();
  }
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', onMotionChange); else if (mq.addListener) mq.addListener(onMotionChange); }

  updateScenes();
  updateWords();
  maybePlayFilm();
})();
