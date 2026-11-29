// 032d38m: Atlantis Hoe plays when the player gets close to Atlantis or enters the dome, and fades out on leaving.
// Uses window.__game.uwAtl('state') (r, walk, built). Respects mz.vol mute/music volume.
// Only one radio/ track plays: this script fades the radio down, then starts Atlantis Hoe, and resumes radio on leave.
(function () {
  'use strict';
  if (/[?&]noradio(=|&|$)/.test(location.search)) return;
  var SRC = 'radio/atlantis/atl-hoe.mp3';
  var NEAR = 460, CLOSE = 260, FADE_MS = 900;
  var a = null, want = 0, cur = 0, resumeRadio = false, starting = false;

  function vol() {
    try {
      var v = JSON.parse(localStorage.getItem('mz.vol') || 'null') || {};
      if (v.mute) return 0;
      var m = v.m == null ? 1 : +v.m;
      return Math.max(0, Math.min(1, m * 0.7));
    } catch (e) { return 0.7; }
  }

  function ss(lo, hi, x) {
    var t = (x - lo) / (hi - lo);
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return t * t * (3 - 2 * t);
  }

  function atlState() {
    try {
      if (window.__game && typeof window.__game.uwAtl === 'function') {
        return window.__game.uwAtl('state') || {};
      }
    } catch (e) {}
    return {};
  }

  function target() {
    var s = atlState();
    if (s.walk || (document.body && document.body.classList.contains('uw-walk'))) return 1;
    var r = s.r;
    if (typeof r !== 'number') return 0;
    // r defaults to 0 before the city is streamed; that is not "at the citadel"
    if (!s.built && !s.building && r === 0) return 0;
    if (r >= NEAR) return 0;
    if (r <= CLOSE) return 1;
    return 1 - ss(CLOSE, NEAR, r);
  }

  function isAtl(el) {
    var s = ((el && (el.currentSrc || el.src)) || '') + '';
    return s.indexOf('atl-hoe') >= 0;
  }

  function radioEl() {
    try {
      var els = document.querySelectorAll('audio');
      for (var i = 0; i < els.length; i++) {
        var s = (els[i].currentSrc || els[i].src || '') + '';
        if ((/\/radio\//.test(s) || /^radio\//.test(els[i].getAttribute('src') || '')) && !isAtl(els[i])) return els[i];
      }
    } catch (e) {}
    return null;
  }

  function ensure() {
    if (a) return a;
    try {
      a = new Audio(SRC);
      a.loop = true;
      a.preload = 'auto';
      a.volume = 0;
    } catch (e) { return null; }
    return a;
  }

  function playAtl() {
    var el = ensure();
    if (!el) return;
    var v = vol();
    el.volume = Math.max(0, Math.min(1, v * cur));
    if (el.paused && v > 0 && cur > 0.02) {
      starting = true;
      try {
        var p = el.play();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
      starting = false;
    }
  }

  function tick() {
    var v = vol();
    var t = v <= 0 ? 0 : target();
    want = t;
    var step = 1 / (FADE_MS / 60);
    if (cur < want) cur = Math.min(want, cur + step);
    else if (cur > want) cur = Math.max(want, cur - step);

    var re = radioEl();
    if (cur > 0.02) {
      if (re && !re.paused) {
        resumeRadio = true;
        try { re.volume = Math.max(0, (re.volume || 0) * 0.82); } catch (e) {}
        if (cur > 0.45) {
          try { re.pause(); } catch (e) {}
        }
      }
      playAtl();
    } else {
      if (a && !a.paused) {
        try { a.volume = 0; a.pause(); } catch (e) {}
      }
      if (resumeRadio && re && re.paused && v > 0) {
        resumeRadio = false;
        try {
          var p = re.play();
          if (p && p.catch) p.catch(function () {});
        } catch (e) {}
      }
    }
    if (a) {
      try { a.volume = Math.max(0, Math.min(1, v * cur)); } catch (e) {}
      if (v === 0 && !a.paused) { try { a.pause(); } catch (e) {} }
    }
  }

  window.__mzAtlHoe = {
    src: SRC,
    want: function () { return +want.toFixed(3); },
    cur: function () { return +cur.toFixed(3); },
    state: function () {
      var s = atlState();
      return { want: +want.toFixed(3), cur: +cur.toFixed(3), vol: vol(), paused: !a || a.paused, t: a ? +a.currentTime.toFixed(1) : 0, r: s.r, walk: !!s.walk, built: !!s.built };
    }
  };

  setInterval(tick, 60);
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(function (ev) {
    document.addEventListener(ev, function () { if (want > 0.02 && vol() > 0) playAtl(); }, { capture: true, passive: true });
  });
})();
