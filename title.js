// Safe storage + boot helpers: Firefox Focus / private iOS WebKit can throw on storage.
(function () {
  function wrap(name) {
    try {
      var s = window[name];
      if (!s) throw new Error('missing');
      var k = '__mz_ok__';
      s.setItem(k, '1');
      s.removeItem(k);
    } catch (e) {
      var mem = {};
      var fake = {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
        setItem: function (k, v) { try { mem[k] = String(v); } catch (e2) {} },
        removeItem: function (k) { try { delete mem[k]; } catch (e2) {} },
        clear: function () { mem = {}; },
        key: function (i) { return Object.keys(mem)[i] || null; },
        get length() { return Object.keys(mem).length; }
      };
      try { Object.defineProperty(window, name, { value: fake, configurable: true }); }
      catch (e2) { try { window[name] = fake; } catch (e3) {} }
    }
  }
  wrap('localStorage');
  wrap('sessionStorage');
})();

// 031t: lock landscape and CSS-rotate the page when a phone is held upright. No rotate popup. Do not wrap/move DOM nodes (that breaks boot).
(function () {
  function mobile() {
    try {
      return !!(window.matchMedia && (
        window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(max-width: 900px)').matches ||
        window.matchMedia('(max-height: 900px)').matches ||
        /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '')
      ));
    } catch (e) { return false; }
  }
  function apply() {
    var on = !window.__mzEmbed && mobile() && window.innerHeight > window.innerWidth; /* mz-embed: embedded hosts stay upright */
    document.documentElement.classList.toggle('mz-force-land', on);
    if (document.body) document.body.classList.toggle('mz-force-land', on);
    var w = on ? window.innerHeight : window.innerWidth;
    var h = on ? window.innerWidth : window.innerHeight;
    document.documentElement.style.setProperty('--appw', w + 'px');
    document.documentElement.style.setProperty('--apph', h + 'px');
    window.__mzForceLand = on;
    window.__mzStage = { w: w, h: h, on: on };
    try { window.dispatchEvent(new Event('mz-stage-resize')); } catch (e) {}
  }
  function lockLand() {
    try {
      var o = screen.orientation;
      if (o && o.lock) o.lock('landscape').catch(function () {});
      else if (screen.lockOrientation) screen.lockOrientation('landscape');
    } catch (e) {}
  }
  function boot() {
    apply();
    lockLand();
    window.addEventListener('resize', apply);
    window.addEventListener('mz-embed-resize', apply); /* mz-embed */
    window.addEventListener('orientationchange', function () { setTimeout(apply, 60); });
    document.addEventListener('pointerdown', lockLand, true);
    document.addEventListener('touchstart', lockLand, true);
    document.addEventListener('click', lockLand, true);
  }
  if (document.body) boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();

// 031s Title Menu (GB-108). Pure black title before the heavy 3D boot: spinning Mazzaroth logo, Ursa One, Astro Bear.
// Start Game / Settings / Controls. Start Game -> New Game / Continue. New Game -> Web2 / Web3 / Developer -> launch above Earth.
// The game (game.js + /modules/) loads behind it; the 3D world draws nothing until the player launches.
(function () {
  'use strict';
  var doc = document, $ = function (i) { return doc.getElementById(i); };
  var me = doc.currentScript, GAME = (me && me.getAttribute('data-game')) || 'game.js';
  var qs = location.search, SKIP = /[?&](qa|notitle|world|cityqa|fresh)(=|&|$)/.test(qs);
  function injectGame(retry) {
    if (window.__mzGameStarted) return;
    retry = retry === true; // rAF / setTimeout pass a timestamp; only an explicit retry may re-inject
    if (window.__mzGameInjected && !retry) return;
    if (retry && window.__mzGameStatus !== 'error') return; // never load a second copy while the first is downloading or running
    window.__mzGameInjected = true;
    window.__mzGameStatus = retry ? 'download' : (window.__mzGameStatus || 'download');
    var s = doc.createElement('script');
    var src = GAME;
    if (retry) src += (src.indexOf('?') >= 0 ? '&' : '?') + 'r=' + Date.now();
    s.src = src;
    s.async = false;
    s.onload = function () { if (!window.__mzGameStatus || window.__mzGameStatus === 'download') window.__mzGameStatus = 'loaded'; };
    s.onerror = function () {
      window.__mzGameStatus = 'error';
      window.__mzGameInjected = false;
      setTimeout(function () { injectGame(true); }, 1600);
    };
    doc.body.appendChild(s);
  }
  var T = $('mz-title');
  if (SKIP || !T) { if (T) T.remove(); doc.body.classList.remove('mz-title-on'); injectGame(); return; }

  var KEEP = /^mz\.(diff|cam|shipcam|sens|q|aim|assist\.[mt]|padstyle|radio\.(vol|st|x)|tut|look|vol|a11y|kbd|tx|bright|playmode|guide)$/, PROTECT = /^mz\.(tw\.|wallet)|seed|secret|priv/i;
  function save() { try { var s = JSON.parse(localStorage.getItem('mz.save') || 'null'); return s && s.v === 1 && s.cp && s.cp.w ? s : null; } catch (e) { return null; } }
  var PREF = /^mz\.(a11y|aim|assist\.[mpt]|bright|cam|shipcam|sens|kbd|remap|padstyle|rumble|vol|voice|pmusic|radio\.(vol|st|x)|gfx|gfx2|gfxq|gfxtier|small|freeze|lock|tx|diff|guide|navhud|dev|dev\.net|dev\.insp|dbg\.optout|dbg\.pid|dbg\.did|dbg\.last|liveweather\.v1)$/;
  var ACCT = /^mz\.(xaman\.|wallet$|wallet\.via$)/;
  // keys a fresh boot writes on its own (defaults), so they alone do not count as "previous progress"
  var BOOTK = /^mz\.(arcade\.rewards|bag|fstyle|style|idle|lb|lclock|look|tax\.v31|liveweather\.v1)$/;
  var st = { scr: 'main', busy: false, go: '' };

  // apply saved brightness / text size on the title before game.js is ready
  try {
    var _br = localStorage.getItem('mz.bright');
    if (_br) { document.documentElement.style.setProperty('--mz-bright', String(Math.max(60, Math.min(140, +_br || 100)) / 100)); document.documentElement.classList.add('mz43-bright'); }
    var _tx = localStorage.getItem('mz.tx');
    if (_tx) document.body.classList.add('gp-tx-' + (_tx === 'lg' ? 'lg' : _tx === 'sm' ? 'sm' : 'md'));
  } catch (e) {}

  try { st.go = sessionStorage.getItem('mz.title.go') || ''; sessionStorage.removeItem('mz.title.go'); } catch (e) {}
  // 031t6o: wipe again on the fresh page, before game.js loads: an unload-time autosave of the old session must not survive
  if (st.go === 'new') wipeAll();

  // ---------- screens ----------
  function screen(n) {
    st.scr = n; T.setAttribute('data-scr', n);
    var all = T.querySelectorAll('[data-scr-pane]'); for (var i = 0; i < all.length; i++) all[i].hidden = all[i].getAttribute('data-scr-pane') !== n;
    if (n === 'start') paintContinue();
    focusFirst();
  }
  function paintContinue() {
    var s = save(), b = $('tt-continue'), note = $('tt-cont-note');
    if (window.__mz44inSession) { b.disabled = false; b.setAttribute('aria-disabled', 'false'); b.classList.remove('dim'); note.textContent = 'Back to the game you were just playing.'; return; }
    b.disabled = !s; b.setAttribute('aria-disabled', s ? 'false' : 'true'); b.classList.toggle('dim', !s);
    if (s) { var d = s.t ? new Date(s.t) : null, where = (s.cp && s.cp.w) || ''; var nm = { eph: 'the Ephemeris Observatory', station: 'near the Observatory' }[where] || (where ? where.charAt(0).toUpperCase() + where.slice(1) : '');
      note.textContent = 'Saved on this device' + (nm ? ' \u00b7 ' + nm : '') + (d ? ' \u00b7 ' + d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''); }
    else note.textContent = 'No save on this device yet. Start a New Game; it saves automatically.';
  }
  function items() {
    var c = settingsOpen() ? $('credits') : T.querySelector('[data-scr-pane="' + st.scr + '"]');
    if (!c) return [];
    var q = c.querySelectorAll('button, input, a[href]'), out = [];
    for (var i = 0; i < q.length; i++) { var e = q[i]; if (e.offsetParent !== null && !e.closest('[hidden]')) out.push(e); }
    return out;
  }
  function focusFirst() { setTimeout(function () { var L = items(); var prefer = (st.scr === 'main'); for (var pass = 0; pass < (prefer ? 2 : 1); pass++) { for (var i = 0; i < L.length; i++) { if (L[i].disabled) continue; if (prefer && pass === 0 && L[i].getAttribute('data-act') !== 'start') continue; try { L[i].focus({ preventScroll: true }); } catch (e) { L[i].focus(); } return; } } }, 0); }
  function move(d) { var L = items(); if (!L.length) return; var i = L.indexOf(doc.activeElement); for (var k = 0; k < L.length; k++) { i = (i + d + L.length) % L.length; if (!L[i].disabled) { L[i].focus(); return; } } }
  function back() {
    if (settingsOpen()) return closeSettings();
    if (st.scr !== 'main') { var from = st.scr; screen('main'); setTimeout(function () { var b = T.querySelector('[data-scr-pane="main"] [data-act="' + from + '"]'); if (b) b.focus(); }, 0); } // focus returns to the button you came from
  }

  // ---------- settings: the game's own Settings panel, above the title ----------
  function settingsOpen() { var c = $('credits'); return !!(c && !c.classList.contains('hidden') && doc.body.classList.contains('tt-settings')); }
  function openSettings() { var c = $('credits'); if (!c) return; doc.body.classList.add('tt-settings'); c.classList.remove('hidden'); $('tt-set-note').hidden = !!window.__ready; focusFirst(); }
  function closeSettings() { var c = $('credits'); if (c) c.classList.add('hidden'); doc.body.classList.remove('tt-settings'); var b = T.querySelector('[data-act="settings"]'); if (b) b.focus(); }
  doc.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-close="credits"]'); if (b && doc.body.classList.contains('tt-settings')) { e.stopPropagation(); closeSettings(); } }, true);

  // ---------- launch ----------
  function showBootLoad(title, msg, pct) {
    var el = $('mz44-load'); if (!el) return;
    var tEl = $('mz44-load-title'), mEl = $('mz44-load-msg'), fEl = $('mz44-load-fill'), pEl = $('mz44-load-pct');
    if (tEl) tEl.textContent = title || 'Loading';
    if (mEl) mEl.textContent = msg || 'Please wait';
    var n = Math.max(0, Math.min(99, pct == null ? 18 : pct));
    if (fEl) fEl.style.width = n + '%';
    if (pEl) pEl.textContent = n + '%';
    el.classList.add('on');
    el.setAttribute('aria-busy', 'true');
  }
  function hideBootLoad() {
    var el = $('mz44-load'); if (!el) return;
    var fEl = $('mz44-load-fill'), pEl = $('mz44-load-pct');
    if (fEl) fEl.style.width = '100%';
    if (pEl) pEl.textContent = '100%';
    setTimeout(function () { el.classList.remove('on'); el.setAttribute('aria-busy', 'false'); }, 120);
  }
  window.__mz44showLoad = showBootLoad;
  window.__mz44hideLoad = hideBootLoad;
  function bootStatus(fallback) {
    try {
      if (window.__mzBootErr) return 'Still starting: ' + String(window.__mzBootErr).slice(0, 90);
      var gs = window.__mzGameStatus || '';
      if (gs === 'error') return 'The game file did not load. Retrying\u2026';
      if (!window.__mzGameStarted) {
        if (gs === 'loaded') return 'Starting the game\u2026';
        return 'Downloading the game\u2026';
      }
      var realT = doc.querySelector('#loader .ld-t');
      var txt = realT && realT.textContent ? String(realT.textContent).replace(/\s+/g, ' ').trim() : '';
      if (txt && !/^Loading the sky\u2026?$/i.test(txt)) return txt;
    } catch (e) {}
    return fallback || 'Getting the game ready';
  }
  function whenReady(label, fn) {
    if (window.__ready) { try { return fn(); } catch (e) { console.warn('whenReady', e); return; } }
    st.busy = true; T.classList.add('waiting');
    if ($('tt-wait')) $('tt-wait').textContent = label;
    var started = Date.now();
    var tick = 18;
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      clearInterval(iv);
      st.busy = false;
      T.classList.remove('waiting');
      hideBootLoad();
      try { fn(); } catch (e) { console.warn('whenReady', e); }
    }
    function paint() {
      var real = 0;
      try { real = parseInt((($('ld-pct') || {}).textContent || '0'), 10) || 0; } catch (e) {}
      var waited = Date.now() - started;
      if (real > 0) tick = Math.max(tick, Math.min(99, real));
      else if (waited < 20000) tick = Math.min(90, tick + 3);
      else tick = Math.min(99, Math.max(tick, 90 + Math.floor((waited - 20000) / 2500)));
      var title = (waited > 20000 && !window.__ready) ? 'Still loading' : 'Loading';
      showBootLoad(title, bootStatus(label), tick);
    }
    showBootLoad('Loading', bootStatus(label), tick);
    setTimeout(function () { if (!done) { try { if (typeof window.__mzForceReady === 'function') window.__mzForceReady('title-cap2'); } catch (e) {} window.__ready = true; finish(); } }, 34000);
    var iv = setInterval(function () {
      try { paint(); } catch (e) {}
      if (window.__ready) return finish();
      // 031t6l: hard ceiling. However the game is doing, never keep the player behind this curtain past 30 s.
      if (Date.now() - started > 30000) {
        try { if (typeof window.__mzForceReady === 'function') window.__mzForceReady('title-cap'); } catch (e) {}
        window.__ready = true; return finish();
      }
      var waited = Date.now() - started;
      if (waited > 12000 && window.__mzGameStatus === 'error') {
        try { injectGame(true); } catch (e) {}
      }
      if (waited > 22000 && !window.__mzForceReadyOnce) {
        window.__mzForceReadyOnce = true;
        try { if (typeof window.__mzForceReady === 'function') window.__mzForceReady('title-timeout'); } catch (e) {}
      }
      if (waited > 28000 && window.__ready) return finish();
      if (waited > 32000 && (window.__ready || window.__game)) return finish();
    }, 80);
  }
  function closeTitle() {
    T.classList.add('out'); doc.body.classList.remove('mz-title-on', 'tt-settings');
    stopPad(); setTimeout(function () { T.style.display = 'none'; }, 420);
  }
  function doContinue() {
    if (window.__mz44inSession) { // 031t6j: Back to Title mid-game, then Continue: resume the live session as it was
      window.__mz44inSession = false; closeTitle();
      doc.body.classList.remove('mz-title-flow', 'mz-pregame', 'mz-onb');
      try { if (typeof window.showTouchControls === 'function') window.showTouchControls(); } catch (e) {}
      return;
    }
    if (!save()) return;
    whenReady('Loading your save\u2026', function () {
      doc.body.classList.add('mz-title-flow'); closeTitle();
      /* mz-hud-lock: #launch starts the new-game look flow and hides HUDs. Continue should load the save. */
      try { window.__game.start(true); } catch (e) {
        var la = $('launch'); if (la && !la.disabled) la.click();
      }
    });
  }
  // 031t6o: NEW GAME = a completely fresh game. If this device holds ANY earlier game data (a save, or progress keys
  // such as Stardust, quests, story, look, training, fleet alert...), ask first in a popup. Yes wipes every game key and
  // reloads with a clean memory, then opens Web2 / Web3 / Developer. No closes the popup and stays on the main menu.
  // Kept: device preferences only (volume, sensitivity, controls, graphics, accessibility) and the player's own Xaman
  // wallet link (an account login, not progress).
  function keep(k) { if (ACCT.test(k)) return true; if (k === 'mz.q') { var v = localStorage.getItem(k) || ''; return !/^\s*[{\[]/.test(v); } return PREF.test(k); }
  function hasProgress() {
    if (save()) return true;
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^mz/.test(k) && !keep(k) && !BOOTK.test(k)) return true; } } catch (e) {}
    return !!window.__mz44inSession;
  }
  function wipeAll() {
    var n = 0;
    try {
      var del = [], tw = {};
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^mz/.test(k) && !keep(k)) del.push(k); }
      // the in-game testnet wallet seed is not progress you can see, but losing it is irreversible: park it in a key the game never reads
      try { var sd = localStorage.getItem('mz.tw.s'); if (sd) localStorage.setItem('mzvault.tw', JSON.stringify({ t: Date.now(), s: sd })); } catch (e) {}
      del.forEach(function (k) { localStorage.removeItem(k); n++; });
      var sk = []; for (var j = 0; j < sessionStorage.length; j++) { var q = sessionStorage.key(j); if (/^mz/.test(q)) sk.push(q); }
      sk.forEach(function (q) { sessionStorage.removeItem(q); });
    } catch (e) {}
    window.__mzWiped = n; return n;
  }
  window.__mzNewGameQA = { hasProgress: hasProgress, keep: keep };
  function ncClose() { var m = $('mz-newconfirm'); if (m) m.remove(); doc.body.classList.remove('mz-nc-on'); }
  function ncOpen() {
    if ($('mz-newconfirm')) return;
    if (!$('mz-nc-css')) { var cs = doc.createElement('style'); cs.id = 'mz-nc-css'; cs.textContent =
      '#mz-newconfirm{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.82);padding:max(10px,env(safe-area-inset-top)) 14px max(10px,env(safe-area-inset-bottom));box-sizing:border-box;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y}' +
      '#mz-newconfirm .nc{width:min(440px,100%);max-height:100%;overflow:auto;box-sizing:border-box;background:#000;border:2px solid #d8b24a;border-radius:14px;padding:18px 18px 16px;color:#f3ead2;text-align:center;font-family:inherit;box-shadow:0 0 28px rgba(216,178,74,.28)}' +
      '#mz-newconfirm h2{margin:0 0 8px;font-size:20px;letter-spacing:.12em;color:#ffd77a}' +
      '#mz-newconfirm p{margin:0 0 6px;font-size:15px;line-height:1.4}#mz-newconfirm p.q{font-weight:700;margin:10px 0 14px;color:#fff}' +
      '#mz-newconfirm .row{display:flex;gap:12px;justify-content:center;pointer-events:none}#mz-newconfirm .row button{pointer-events:auto}' +
      '#mz-newconfirm button{flex:1 1 0;min-height:48px;font:700 17px/1 inherit;letter-spacing:.1em;border-radius:10px;cursor:pointer;touch-action:manipulation;border:2px solid #d8b24a;background:#111;color:#f3ead2}' +
      '#mz-newconfirm button[data-nc=yes]{background:#7a1414;border-color:#ff6b5a;color:#fff}' +
      '#mz-newconfirm button:focus-visible{outline:3px solid #fff;outline-offset:2px}' +
      '@media (max-height:430px){#mz-newconfirm .nc{padding:10px 14px}#mz-newconfirm h2{font-size:16px;margin-bottom:4px}#mz-newconfirm p{font-size:13px}#mz-newconfirm p.q{margin:6px 0 8px}#mz-newconfirm button{min-height:42px}}';
      doc.head.appendChild(cs); }
    var m = doc.createElement('div'); m.id = 'mz-newconfirm'; m.setAttribute('role', 'alertdialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'mz-nc-h');
    m.innerHTML = '<div class="nc"><h2 id="mz-nc-h">START A NEW GAME?</h2><p>Starting a new game will delete <b>any and all previous progress</b>: your save, story, character, Stardust, quests and training.</p><p class="q">Are you sure you want to continue?</p><div class="row"><button type="button" data-nc="no">NO</button><button type="button" data-nc="yes">YES</button></div></div>';
    var done = false;
    function act(e) {
      var b = e.target.closest && e.target.closest('[data-nc]'); e.stopPropagation(); if (e.cancelable) e.preventDefault();
      // BH-130: only a tap that is really ON a button counts (the gap between NO and YES, the row, the box and the backdrop do nothing)
      if (b) { var pt = (e.changedTouches && e.changedTouches[0]) || e, px = pt.clientX, py = pt.clientY;
        if (typeof px === 'number' && (px || py)) { var r = b.getBoundingClientRect(), under = doc.elementFromPoint(px, py);
          if (px < r.left || px > r.right || py < r.top || py > r.bottom || !under || under.closest('[data-nc]') !== b) b = null; } }
      if (!b || done) return; done = true; var a = b.getAttribute('data-nc');
      if (a === 'no') { ncClose(); st.confirm = false; screen('main'); return; }
      ncClose();
      // 031t6q: nothing saved and no game running: the loaded game is already fresh, go straight on
      if (!hasProgress()) { newGo(); return; }
      wipeAll();
      try { sessionStorage.setItem('mz.title.go', 'new'); } catch (e2) {}
      window.__mz44inSession = false; st.busy = true; location.reload();
    }
    m.addEventListener('click', act, true);
    m.addEventListener('touchend', function (e) { var b = e.target.closest && e.target.closest('[data-nc]'); if (b) act(e); }, { capture: true, passive: false });
    ['mousedown', 'pointerdown', 'touchstart', 'keydown'].forEach(function (t) { m.addEventListener(t, function (e) { e.stopPropagation(); if (t === 'keydown' && e.key === 'Escape') { e.preventDefault(); if (!done) { done = true; ncClose(); screen('main'); } } }, true); });
    doc.body.appendChild(m); doc.body.classList.add('mz-nc-on');
    try { m.querySelector('[data-nc=no]').focus({ preventScroll: true }); } catch (e) {}
  }
  // 031t6q: NEW GAME always asks first (phone and desktop), whether or not this device has a save. The reload after
  // YES (st.go === 'new') is the only path that skips it: the player already said yes.
  var ncSkip = false;
  function newGo() { ncSkip = true; doNew(); setTimeout(function () { if (!st.busy && !$('mz-newconfirm') && window.__ready && doc.body.classList.contains('mz-title-on') && st.scr === 'start') forcePath(); }, 900); }
  function doNew() {
    if ($('mz-newconfirm')) return;
    if (!ncSkip) { ncOpen(); return; }
    ncSkip = false;
    // nothing that counts as progress on this device: the loaded game is already a fresh one (do not clear the
    // defaults it just wrote at boot, the running session reads some of them back)
    window.__mzNewGame = true;
    whenReady('Loading the sky\u2026', function () {
      doc.body.classList.add('mz-title-flow'); closeTitle();
      // same pure-black look as the title for the path step and the start card (inline: the menu skin uses !important rules)
      ['pathpick', 'start'].forEach(function (id) { var e = $(id); if (e) { e.style.setProperty('background', '#000', 'important'); e.style.setProperty('backdrop-filter', 'none', 'important'); } });
      try { if (window.__game && window.__game.pathShow) window.__game.pathShow(); } catch (e) {}
      try {
        var p = document.getElementById('pathpick');
        if (p && p.classList.contains('hidden')) {
          p.classList.remove('hidden');
          p.style.removeProperty('display');
          document.body.classList.add('pp-on');
        }
      } catch (e2) {}
    });
  }
  window.__titleScreen = screen;
  // 032d2c: Online and 2P Battle go straight to setup (no Continue / New Game question, nothing is wiped)
  window.__mzTitleSetupGo = function () { if (st.busy) return false; ncSkip = true; doNew(); setTimeout(function () { if (!st.busy && !$('mz-newconfirm') && window.__ready && doc.body.classList.contains('mz-title-on') && st.scr === 'start') forcePath(); }, 900); return true; };
  // 031t6r (#9): phones come back from the Xaman app on a fresh page load. Pick the new game flow back up (no wipe, no
  // confirm) instead of dropping the player on the main menu; the game then finishes the sign in and opens Difficulty.
  window.__titleXamanResume = function (k) { window.__mzPathPicked = k === 'dev' ? 'dev' : 'web3'; ncSkip = true; doNew(); };
  (function () {
    try {
      var k = null;
      // 031t6t: Firefox and Chrome on Android often reload the tab when the player comes back from Xaman, without the
      // token in the address. A fresh Xaman hand off (pending or done, under 20 minutes) also picks the new game flow back up.
      try { var pd = JSON.parse(localStorage.getItem('mz.xaman.pending') || sessionStorage.getItem('mz.xaman.pending') || 'null'); if (pd && (pd.k === 'web3' || pd.k === 'dev') && Date.now() - pd.t < 20 * 60 * 1000) k = pd.k; } catch (e) {}
      if (k) { window.__mzXamanResume = k; setTimeout(function () { window.__titleXamanResume(k); }, 0); return; }
      if (!/[?#&](access_token|authorization_code|error_description)=/.test(location.href)) return;
      try { k = sessionStorage.getItem('mz.xaman.intent'); } catch (e) {}
      if (!k) { try { var o = JSON.parse(localStorage.getItem('mz.xaman.intent') || 'null'); if (o && o.k && Date.now() - o.t < 20 * 60 * 1000) k = o.k; } catch (e) {} }
      if (k !== 'web3' && k !== 'dev') return;
      window.__mzXamanResume = k;
      setTimeout(function () { window.__titleXamanResume(k); }, 0);
    } catch (e) {}
  })();
  // 031t6m: NEW GAME must always fire. On short phone viewports (iOS Firefox Focus with its toolbar) the
  // flex pane used to squash the button so its subtitle spilled over the greyed CONTINUE, and a tap on that
  // text hit the disabled CONTINUE, which swallows clicks. The CSS no longer squashes it; as a belt-and-braces
  // measure a tap that lands on a disabled CONTINUE (no save) near NEW GAME, or a touch that ends on NEW GAME,
  // starts the new game directly. Deduped so click + touchend never double-fire.
  var newAt = 0;
  function forcePath() {
    try { doc.body.classList.add('mz-title-flow'); closeTitle(); } catch (e) {}
    try { if (window.__game && window.__game.pathShow) window.__game.pathShow(); } catch (e) {}
    try { var p = $('pathpick'); if (p) { p.classList.remove('hidden'); p.style.removeProperty('display'); doc.body.classList.add('pp-on'); } } catch (e) {}
  }
  function fireNew() {
    var t = Date.now(); if (t - newAt < 900) return; newAt = t; if (st.busy) return;
    var had = true; try { doNew(); } catch (e) { console.warn('doNew', e); }
    // watchdog: with no save, if the game was ready and the title is somehow still up, finish the hand-off
    if (!had) setTimeout(function () { if (!st.busy && !$('mz-newconfirm') && window.__ready && doc.body.classList.contains('mz-title-on') && st.scr === 'start') forcePath(); }, 700);
  }
  var tsX = 0, tsY = 0;
  T.addEventListener('touchstart', function (e) { var t = e.touches && e.touches[0]; if (t) { tsX = t.clientX; tsY = t.clientY; } }, { passive: true });
  function nearNew(x, y) { var n = $('tt-new'); if (!n || !x && !y) return false; var r = n.getBoundingClientRect(); return x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 34; }
  function actAt(e, x, y) {
    var b = e.target && e.target.closest && e.target.closest('[data-act]');
    if (b && b.getAttribute('data-act') === 'new') return 'new';
    if (b && b.disabled && b.id === 'tt-continue' && nearNew(x, y)) return 'new';
    return null;
  }
  T.addEventListener('touchend', function (e) {
    if (st.scr !== 'start') return; var t = e.changedTouches && e.changedTouches[0]; if (!t) return;
    if (Math.abs(t.clientX - tsX) > 12 || Math.abs(t.clientY - tsY) > 12) return; // a scroll, not a tap
    var tgt = document.elementFromPoint(t.clientX, t.clientY) || e.target;
    if (actAt({ target: tgt }, t.clientX, t.clientY) === 'new') { if (e.cancelable) e.preventDefault(); fireNew(); }
  }, { passive: false });
  T.addEventListener('click', function (e) {
    if (actAt(e, e.clientX, e.clientY) === 'new') { e.preventDefault(); fireNew(); return; }
    var b = e.target.closest && e.target.closest('[data-act]'); if (!b || b.disabled || st.busy) return; e.preventDefault();
    var a = b.getAttribute('data-act');
    if (a === 'controls') screen('controls'); else if (a === 'settings') openSettings(); else if (a === 'start') screen('start');
    else if (a === 'back') back(); else if (a === 'new') doNew(); else if (a === 'continue') doContinue();
  });

  // ---------- keyboard ----------
  addEventListener('keydown', function (e) {
    if (!doc.body.classList.contains('mz-title-on')) return;
    var k = e.key, set = settingsOpen();
    if (set && e.target && e.target.type === 'range' && /Arrow(Left|Right)/.test(k)) return; // sliders keep left / right
    if (/^Arrow(Up|Left)$/.test(k)) move(-1); else if (/^Arrow(Down|Right)$/.test(k)) move(1);
    else if (k === 'Enter' || k === ' ') { var a = doc.activeElement; if (a && a !== doc.body && (T.contains(a) || set)) a.click(); else focusFirst(); }
    else if (k === 'Escape' || k === 'Backspace') back();
    else if (k === 'Tab') return;
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  addEventListener('keyup', function (e) { if (doc.body.classList.contains('mz-title-on')) e.stopImmediatePropagation(); }, true);

  // ---------- gamepad ----------
  var padR = 0, prev = {}, rep = 0;
  function pad() {
    padR = requestAnimationFrame(pad);
    var gp = null; try { var g = navigator.getGamepads ? navigator.getGamepads() : []; for (var i = 0; i < g.length; i++) if (g[i] && g[i].connected) { gp = g[i]; break; } } catch (e) {}
    if (!gp || !doc.body.classList.contains('mz-title-on')) return;
    var b = function (n) { return !!(gp.buttons[n] && gp.buttons[n].pressed); }, ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    var now = { U: b(12) || ay < -0.6, D: b(13) || ay > 0.6, L: b(14) || ax < -0.6, R: b(15) || ax > 0.6, A: b(0), B: b(1) }, t = performance.now();
    var dir = now.U || now.L ? -1 : now.D || now.R ? 1 : 0, was = prev.U || prev.L ? -1 : prev.D || prev.R ? 1 : 0;
    if (dir && (dir !== was || t > rep)) { move(dir); rep = t + (dir !== was ? 380 : 160); }
    if (now.A && !prev.A) { var a = doc.activeElement; if (a && a !== doc.body) a.click(); else focusFirst(); }
    if (now.B && !prev.B) back();
    prev = now;
  }
  function stopPad() { cancelAnimationFrame(padR); }
  addEventListener('gamepadconnected', function () { focusFirst(); });
  pad();

  // ---------- loading line (mirrors the game's loader) ----------
  var pr = $('tt-load');
  function hideLoad() {
    if (!pr) return;
    pr.textContent = 'Ready'; pr.classList.add('ok');
    pr.style.display = 'none';
    var foot = pr.closest && pr.closest('.tt-foot'); if (foot) foot.style.display = 'none';
    try { var n = $('tt-set-note'); if (n) n.hidden = true; } catch (e) {}
  }
  var li = setInterval(function () {
    if (window.__ready) { hideLoad(); clearInterval(li); return; }
    if (!doc.body.classList.contains('mz-title-on') || !pr) return;
    var p = $('ld-pct'), tEl = doc.querySelector('#loader .ld-t');
    if (!window.__mzGameStarted) {
      pr.textContent = bootStatus('Downloading the game\u2026');
      pr.classList.remove('ok');
      return;
    }
    var label = (tEl && tEl.textContent ? tEl.textContent.replace(/\u2026$/, '') : 'Loading');
    var pct = p ? p.textContent : '0%';
    pr.textContent = label + ' \u00b7 ' + pct;
  }, 50);
  if (window.__ready) hideLoad();

  // ---------- live XRPL ledger time (GB-112 #9): testnet ledger index + ledger clock, ticking every second ----------
  var LG = { idx: 0, off: 0, closeMs: 0, busy: false, ok: false };
  try { var lc = JSON.parse(localStorage.getItem('mz.lclock') || 'null'); if (lc) { LG.off = +lc.offset || 0; LG.idx = +lc.lastIndex || 0; } } catch (e) {}
  function ledFetch() {
    if (LG.busy || !doc.body.classList.contains('mz-title-on')) return; LG.busy = true;
    var ctl = window.AbortController ? new AbortController() : null; var to = setTimeout(function () { try { ctl && ctl.abort(); } catch (e) {} }, 3500);
    fetch('https://s.altnet.rippletest.net:51234/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method: 'ledger', params: [{ ledger_index: 'validated' }] }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); }).then(function (j) { var L = j && j.result && j.result.ledger; if (L) { LG.idx = +L.ledger_index || LG.idx; var ct = +L.close_time; if (ct > 0) { LG.closeMs = (ct + 946684800) * 1000; LG.off = LG.closeMs - Date.now(); } LG.ok = true; } })
      .catch(function () {}).then(function () { clearTimeout(to); LG.busy = false; });
  }
  function ledPaint() {
    var n = $('tt-led-n'), t = $('tt-led-t'); if (!n || !t) return;
    var lc = window.__ledgerClock, idx = LG.idx, ms = Date.now() + LG.off;
    try { if (lc && lc.ledgerIndex && lc.ledgerIndex()) idx = Math.max(idx, lc.ledgerIndex()); if (lc && lc.now) ms = lc.now(); } catch (e) {}
    n.textContent = idx ? 'L#' + idx.toLocaleString('en-US') : 'syncing\u2026';
    t.textContent = new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });
    window.__mzTitleLedger = { idx: idx, live: LG.ok, text: n.textContent + ' ' + t.textContent };
  }
  ledPaint(); ledFetch(); var lgI = setInterval(function () { if (!doc.body.classList.contains('mz-title-on')) { clearInterval(lgI); return; } ledPaint(); }, 1000); var lgF = setInterval(function () { if (!doc.body.classList.contains('mz-title-on')) { clearInterval(lgF); return; } ledFetch(); }, 4000);

  // ---------- live XRPL ledger time (GB-112 #9): painted on the title from first load, before game.js boots ----------
  (function ledgerChip() {
    var nEl = $('tt-led-n'), tEl = $('tt-led-t');
    if (!nEl || !tEl) return;
    var st = { idx: 0, close: 0, at: 0 };
    function rippleDate(ripple) { return new Date((Number(ripple) + 946684800) * 1000); }
    function fmt(d) { try { return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short' }); } catch (e) { return d.toISOString().slice(11, 19); } }
    function paint() {
      var idx = st.idx;
      try { if (window.__ledgerClock && typeof window.__ledgerClock.ledgerIndex === 'function') { var i = window.__ledgerClock.ledgerIndex(); if (i) idx = i; } } catch (e) {}
      var t = st.close ? fmt(new Date(rippleDate(st.close).getTime() + Math.max(0, Date.now() - st.at))) : fmt(new Date());
      nEl.textContent = idx ? ('L#' + Number(idx).toLocaleString('en-US')) : 'syncing\u2026';
      tEl.textContent = t;
      window.__mzLedger = { index: idx || 0, time: t, close: st.close };
    }
    function apply(idx, close) {
      if (idx) st.idx = +idx;
      if (close) { st.close = +close; st.at = Date.now(); }
      paint();
    }
    function pollHttp() {
      try {
        fetch('https://s.altnet.rippletest.net:51234', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method: 'ledger', params: [{ ledger_index: 'validated' }] }) })
          .then(function (r) { return r.json(); })
          .then(function (j) {
            var led = j && j.result && (j.result.ledger || j.result.closed || j.result);
            if (led) apply(led.ledger_index || led.seqNum, led.ledger_time || led.close_time);
          }).catch(function () {});
      } catch (e) {}
    }
    function openWs() {
      var urls = ['wss://s.altnet.rippletest.net:51233', 'wss://testnet.xrpl-labs.com'], i = 0, sock = null, stopped = false;
      function go() {
        if (stopped) return;
        try { sock = new WebSocket(urls[i % urls.length]); } catch (e) { i++; setTimeout(go, 1800); return; }
        sock.onopen = function () { try { sock.send(JSON.stringify({ id: 1, command: 'ledger', ledger_index: 'validated' })); sock.send(JSON.stringify({ id: 2, command: 'subscribe', streams: ['ledger'] })); } catch (e) {} };
        sock.onmessage = function (ev) {
          try {
            var m = JSON.parse(ev.data);
            var led = m.ledger || (m.result && (m.result.ledger || m.result));
            if (led && (led.ledger_index || led.seqNum || led.ledger_time)) apply(led.ledger_index || led.seqNum, led.ledger_time || led.close_time);
          } catch (e) {}
        };
        sock.onclose = function () { if (!stopped) { i++; setTimeout(go, 2200); } };
        sock.onerror = function () { try { sock.close(); } catch (e) {} };
      }
      go();
      // stop the title socket once the game's own clock is live, so we are not double-subscribed
      var iv = setInterval(function () {
        try { if (window.__ledgerClock && window.__ledgerClock.ledgerIndex && window.__ledgerClock.ledgerIndex()) { stopped = true; clearInterval(iv); try { sock && sock.close(); } catch (e) {} } } catch (e) {}
      }, 4000);
    }
    paint();
    openWs();
    pollHttp();
    setInterval(paint, 1000);
    setInterval(pollHttp, 16000);
  })();

  // ---------- boot ----------
  if (st.go === 'new') { showBootLoad('Loading', 'Starting a New Game', 22); screen('start'); ncSkip = true; doNew(); } else screen('main');
  // the game loads after the title has painted (two frames), well before the window load event
  requestAnimationFrame(function () { requestAnimationFrame(function () { injectGame(false); }); });
  setTimeout(function () { injectGame(false); }, 0);
  setTimeout(function () { injectGame(false); }, 400);
  // 031t6q: every button in the main menu (title, its sub-screens, Settings, the New Game popup and the setup screens)
  // plays the same chime as the Character Select Voice toggles. Uses the game's own sfx when it is up (same volume and
  // mute rules), otherwise a tiny Web Audio copy that honours the saved volume. The AudioContext starts on the tap itself.
  (function () {
    var ax = null, last = 0;
    function vol() { try { var v = JSON.parse(localStorage.getItem('mz.vol') || 'null'); if (!v) return 1; if (v.mute) return 0; var m = v.m == null ? 1 : +v.m, f = v.fx == null ? 1 : +v.fx; return Math.max(0, Math.min(1, m * f)); } catch (e) { return 1; } }
    function chime() {
      var t0 = Date.now(); if (t0 - last < 90) return; last = t0; window.__mzPickAt = performance.now(); window.__mzUiChimes = (window.__mzUiChimes || 0) + 1;
      try { if (typeof window.__mzUiPick === 'function' && window.__mzUiPick()) return; } catch (e) {}
      var v = vol(); if (!v) return;
      try {
        ax = ax || new (window.AudioContext || window.webkitAudioContext)(); if (ax.state !== 'running') ax.resume();
        var t = ax.currentTime, out = ax.createGain(); out.gain.value = 0.16 * v; out.connect(ax.destination);
        [[1046, 1100, 0, 0.22, 'sine', 0.9], [1568, 1600, 0.07, 0.26, 'sine', 0.7], [2093, 2150, 0.14, 0.34, 'triangle', 0.45]].forEach(function (a) {
          var o = ax.createOscillator(), g = ax.createGain(); o.type = a[4];
          o.frequency.setValueAtTime(a[0], t + a[2]); o.frequency.exponentialRampToValueAtTime(a[1], t + a[2] + a[3]);
          g.gain.setValueAtTime(0.0001, t + a[2]); g.gain.exponentialRampToValueAtTime(a[5], t + a[2] + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + a[2] + a[3]);
          o.connect(g); g.connect(out); o.start(t + a[2]); o.stop(t + a[2] + a[3] + 0.02);
        });
      } catch (e) {}
    }
    var MENUS = '#mz-title, #credits, #mz43-set, #mz-newconfirm, #pathpick, #start, #signpick, #look, #mz-gfxpick';
    function menuBtn(t) { var b = t && t.closest && t.closest('button, [data-act], .tt-btn, [role=button], .lkc, .chip'); return (b && !b.disabled && b.closest(MENUS)) ? b : null; }
    var tDown = null, tAt = 0;
    doc.addEventListener('click', function (e) {
      if (!menuBtn(e.target)) return;
      if (Date.now() - tAt < 700) return; // this tap already chimed on touch
      chime();
    }, true);
    // phones: the title screens act on touch and swallow the click, so chime on a real tap (not a scroll swipe)
    doc.addEventListener('pointerdown', function (e) { tDown = (e.pointerType === 'mouse') ? null : { x: e.clientX, y: e.clientY, b: menuBtn(e.target) }; }, true);
    doc.addEventListener('pointerup', function (e) {
      var d = tDown; tDown = null; if (!d || !d.b || e.pointerType === 'mouse') return;
      if (Math.abs(e.clientX - d.x) > 14 || Math.abs(e.clientY - d.y) > 14) return;
      tAt = Date.now(); chime();
    }, true);
    window.__mzMenuChime = chime;
  })();
  window.__mzTitle = { screen: screen, state: function () { return { scr: st.scr, save: !!save(), busy: st.busy, settings: settingsOpen(), on: doc.body.classList.contains('mz-title-on') }; } };
})();

// 031t6r (#6): the main menu theme starts as the page loads (or on the very first tap / key if the browser blocks sound
// until then) and loops through the whole menu and setup flow. game.js stops it when the loading screen / training starts.
// 031t6s (t5161u): only ONE music track may ever play. Every <audio> that plays a radio/ song is a music element;
// when one starts, every other music element is paused. The title theme hands over to the game radio at the same spot.
(function () {
  'use strict';
  try {
    var MUS = [], P = HTMLMediaElement.prototype.play;
    var isMusic = function (el) { var s = (el && (el.currentSrc || el.src)) || ''; return /\/radio\//.test(s) || /^radio\//.test(el.getAttribute && el.getAttribute('src') || ''); };
    var file = function (el) { return ((el.currentSrc || el.src || '') + '').split('?')[0].split('/').pop(); };
    HTMLMediaElement.prototype.play = function () {
      try {
        if (isMusic(this)) {
          if (MUS.indexOf(this) < 0) MUS.push(this);
          var T = window.__mzTitleAudio, me = this;
          if (T && T !== me && !T.paused) {
            // hand the title theme over: same song continues from the same second, the title copy stops for good
            try { if (file(T) === file(me) && Math.abs((me.currentTime || 0) - T.currentTime) > 0.5) me.currentTime = T.currentTime; } catch (e) {}
            try { if (window.__mzTitleMusic && window.__mzTitleMusic.kill) window.__mzTitleMusic.kill(); else T.pause(); } catch (e) {}
          }
          for (var i = 0; i < MUS.length; i++) { var o = MUS[i]; if (o !== me && !o.paused) { try { o.pause(); } catch (e) {} } }
        }
      } catch (e) {}
      return P.apply(this, arguments);
    };
    window.__mzMusicEls = function () { return MUS.map(function (e) { return { f: file(e), paused: e.paused, t: +e.currentTime.toFixed(1) }; }); };
  } catch (e) {}
})();
(function () {
  'use strict';
  if (/[?&](qa|notitle|world|cityqa|fresh|noradio)(=|&|$)/.test(location.search)) return;
  function vol() { try { var v = JSON.parse(localStorage.getItem('mz.vol') || 'null') || {}; if (v.mute) return 0; var m = v.m == null ? 1 : +v.m; return Math.max(0, Math.min(1, m * 0.7)); } catch (e) { return 0.7; } }
  function off() { try { return localStorage.getItem('mz.radio.st') === '"off"' || localStorage.getItem('mz.radio.st') === 'off'; } catch (e) { return false; } }
  var a = null, stopped = false;
  try { a = new Audio('radio/twelve/13-the-mazzaroth.mp3'); a.loop = true; a.preload = 'auto'; a.volume = vol(); } catch (e) { return; }
  window.__mzTitleAudio = a;
  function play() { if (stopped || !a || off() || vol() === 0) return; a.volume = vol(); if (!a.paused) return; try { var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  window.__mzTitleMusic = { stop: function () { if (stopped) return; stopped = true; var v0 = a.volume, t0 = Date.now(); var iv = setInterval(function () { var k = 1 - (Date.now() - t0) / 900; if (k <= 0) { clearInterval(iv); a.pause(); return; } a.volume = Math.max(0, v0 * k); }, 60); },
    kill: function () { stopped = true; try { a.pause(); } catch (e) {} },
    stopped: function () { return stopped; }, play: play, sync: function (muted) { if (stopped) return; if (muted) { if (!a.paused) a.pause(); } else play(); } };
  play();
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(function (t) { document.addEventListener(t, play, { capture: true, passive: true }); });
})();
