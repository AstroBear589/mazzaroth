/* Mazzaroth split-screen HUD, full-screen pause, and setup notice (preview overlay).
   Testnet only. Test money is TestXRP. */
(function () {
  "use strict";
  var BUILD = "032d39j";
  var NOTE_LINE = "Split screen needs two controllers, a computer keyboard plus a controller, or two keyboards. It cannot be played with two players on one shared keyboard.";
  var NOTE_MORE = "Player 1 uses the left half with a keyboard (W A S D) or the first Xbox or PlayStation controller. Player 2 uses the right half with a second keyboard (I J K L) or a second controller. You can also mix a computer keyboard for one player and a controller for the other. Two people cannot share one keyboard.";
  var MENU_SVG = '<span class="mz-pm-btn-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="6.2" y="2.4" width="11.6" height="19.2" rx="2.4" stroke="currentColor" stroke-width="1.7"/><path d="M12 6.2l.72 1.7 1.84.12-1.4 1.18.46 1.78L12 9.96l-1.62 1.02.46-1.78-1.4-1.18 1.84-.12z" fill="#F5B800"/><rect x="10.4" y="17.7" width="3.2" height="1.3" rx="0.65" fill="#F5B800"/></svg></span>';

  function $(id) { return document.getElementById(id); }
  function d2() { try { return window.__game && window.__game.d2; } catch (e) { return null; } }

  function isForceLand() {
    try {
      if (window.__mzForceLand) return true;
      if (window.__mzStage && window.__mzStage.on) return true;
      if (document.documentElement && document.documentElement.classList.contains("mz-force-land")) return true;
      if (document.body && document.body.classList.contains("mz-force-land")) return true;
    } catch (e) {}
    return false;
  }

  /* Landscape game size. On a portrait phone, title.js sets --appw/--apph and __mzStage
     to the rotated stage (about 740 by 360), not the portrait viewport. */
  function stage() {
    try {
      var g = window.__game && typeof window.__game.layout === "function" ? window.__game.layout() : null;
      if (g && g.appW > 40 && g.appH > 40) return { w: g.appW, h: g.appH, on: !!(g.forced || isForceLand()) };
    } catch (e) {}
    try {
      var st = window.__mzStage;
      if (st && st.w > 40 && st.h > 40) return { w: st.w, h: st.h, on: !!st.on };
    } catch (e2) {}
    var appw = 0, apph = 0;
    try {
      var cs = window.getComputedStyle(document.documentElement);
      appw = parseFloat(cs.getPropertyValue("--appw")) || 0;
      apph = parseFloat(cs.getPropertyValue("--apph")) || 0;
    } catch (e3) {}
    var on = isForceLand();
    if (appw > 40 && apph > 40) return { w: appw, h: apph, on: on };
    if (on) return { w: window.innerHeight || 0, h: window.innerWidth || 0, on: true };
    return { w: window.innerWidth || 0, h: window.innerHeight || 0, on: false };
  }

  function midX() { return stage().w / 2; }

  /* Map a viewport rect into landscape game space. Matches the game's pointer map:
     when force-land, gameX = viewportY, gameY = innerWidth - viewportX. */
  var _basis = null, _basisAt = 0;
  function appBasis() {
    var now = Date.now();
    if (_basis && now - _basisAt < 400) return _basis;
    var app = $("app");
    if (!app) return null;
    var w = app.offsetWidth || 0, h = app.offsetHeight || 0;
    if (w < 40 || h < 40) return null;
    function mark(x, y) {
      var d = document.createElement("div");
      d.style.cssText = "position:absolute;left:" + x + "px;top:" + y + "px;width:0;height:0;margin:0;padding:0;border:0;pointer-events:none;opacity:0";
      app.appendChild(d);
      var r = d.getBoundingClientRect();
      app.removeChild(d);
      return { x: r.left, y: r.top };
    }
    var o = mark(0, 0), a = mark(w, 0), b = mark(0, h);
    _basisAt = now;
    _basis = { w: w, h: h, o: o, a: a, b: b };
    return _basis;
  }

  function toGameRect(r) {
    var st = stage();
    if (!st.on) {
      return { x: r.left, y: r.top, w: r.width, h: r.height, right: r.right };
    }
    var basis = appBasis();
    if (basis) {
      var ux = basis.a.x - basis.o.x, uy = basis.a.y - basis.o.y;
      var vx = basis.b.x - basis.o.x, vy = basis.b.y - basis.o.y;
      var det = ux * vy - uy * vx;
      function inv(px, py) {
        var dx = px - basis.o.x, dy = py - basis.o.y;
        if (!det) return { x: px, y: py };
        return { x: (dx * vy - dy * vx) / det * basis.w, y: (ux * dy - uy * dx) / det * basis.h };
      }
      var pts = [inv(r.left, r.top), inv(r.right, r.top), inv(r.left, r.bottom), inv(r.right, r.bottom)];
      var xs = [pts[0].x, pts[1].x, pts[2].x, pts[3].x];
      var ys = [pts[0].y, pts[1].y, pts[2].y, pts[3].y];
      var x = Math.min.apply(null, xs), y = Math.min.apply(null, ys);
      var x2 = Math.max.apply(null, xs), y2 = Math.max.apply(null, ys);
      return { x: x, y: y, w: x2 - x, h: y2 - y, right: x2 };
    }
    var iw = window.innerWidth || st.h || 0;
    var corners = [
      [r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]
    ];
    var xs2 = [], ys2 = [], i, gx, gy;
    for (i = 0; i < 4; i++) {
      gx = corners[i][1];
      gy = iw - corners[i][0];
      xs2.push(gx);
      ys2.push(gy);
    }
    var x0 = Math.min.apply(null, xs2);
    var y0 = Math.min.apply(null, ys2);
    var x1 = Math.max.apply(null, xs2);
    var y1 = Math.max.apply(null, ys2);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, right: x1 };
  }

  function isSplitOn() {
    try {
      if (document.body && document.body.classList.contains("mz45-split")) return true;
      var api = d2();
      if (api && typeof api.split === "function") {
        var s = api.split();
        if (s && s.on) return true;
      }
    } catch (e) {}
    return false;
  }

  function titleUp() {
    var b = document.body;
    if (!b) return false;
    var t = $("mz-title");
    if (t) {
      try {
        var st = window.getComputedStyle(t);
        if (st.display === "none" || t.classList.contains("out")) return false;
      } catch (e) {}
      if (t.hasAttribute("hidden")) return false;
    }
    if (b.classList.contains("mz-title-on") || b.classList.contains("mz-title-flow") || b.classList.contains("tt-settings")) return true;
    return false;
  }

  function isPlayScreen() {
    var b = document.body;
    if (!b) return false;
    if (titleUp()) return false;
    if (b.classList.contains("mz-loading") || b.classList.contains("mz45-loading")) return false;
    var load = $("mz44-load");
    if (load && load.classList.contains("on")) return false;
    return true;
  }

  function boxOf(el) {
    if (!el) return null;
    var r = el.getBoundingClientRect();
    var g = toGameRect(r);
    return { id: el.id || "", x: g.x, y: g.y, w: g.w, h: g.h, right: g.right, visible: r.width > 2 && r.height > 2 };
  }

  function inLeft(el) {
    var b = boxOf(el);
    return !!(b && b.visible && b.right <= midX() + 16);
  }
  function inRight(el) {
    var b = boxOf(el);
    return !!(b && b.visible && b.x >= midX() - 16);
  }

  function vis(el) {
    if (!el) return false;
    try {
      var s = window.getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
      var r = el.getBoundingClientRect();
      return r.width > 2 && r.height > 2;
    } catch (e) { return false; }
  }

  function stageHost() {
    return $("app") || document.body;
  }

  function mountOnStage(el) {
    var host = stageHost();
    if (el && host && el.parentNode !== host) host.appendChild(el);
    return el;
  }

  function ensureHud2() {
    var h = $("mz45-hud2");
    if (!h) {
      h = document.createElement("div");
      h.id = "mz45-hud2";
      h.innerHTML = '<div class="d31-top"><div id="vit-p2" class="vit">' +
        '<div class="vrow hp"><span class="vl">HEALTH</span><div id="hp-bar-p2" class="vbar"><i></i></div><b id="hp-n-p2">100</b></div>' +
        '<div class="vrow pw"><span class="vl">POWER</span><div id="pw-bar-p2" class="vbar"><i></i></div><b id="pw-n-p2">0%</b></div>' +
        '</div><canvas id="minimap-p2" width="150" height="150" aria-label="Player 2 map"></canvas></div>';
    }
    mountOnStage(h);
    var vit = $("vit-p2");
    if (vit && $("vit") && !vit.className) vit.className = $("vit").className || "vit";
    return h;
  }

  function tickP2Bars() {
    var hp = 100;
    try {
      var api = d2();
      var split = api && typeof api.split === "function" ? api.split() : null;
      if (split && split.p2 && split.p2.hp != null) hp = Math.round(split.p2.hp);
    } catch (e) {}
    var hb = $("hp-bar-p2"), pb = $("pw-bar-p2"), hn = $("hp-n-p2"), pr = $("pw-n-p2"), v = $("vit-p2");
    if (hb && hb.firstElementChild && !hb.firstElementChild.style.width) hb.firstElementChild.style.width = hp + "%";
    if (pb && pb.firstElementChild && !pb.firstElementChild.style.width) pb.firstElementChild.style.width = "0%";
    if (hn && !hn.textContent) hn.textContent = String(hp);
    if (pr && !pr.textContent) pr.textContent = "0%";
    if (v && v.classList.contains("low") !== (hp < 30)) v.classList.toggle("low", hp < 30);
  }

  function ensureMenuP2() {
    var btn = $("mz-ss-menu-p2");
    if (btn) return btn;
    btn = document.createElement("button");
    btn.type = "button";
    btn.id = "mz-ss-menu-p2";
    btn.setAttribute("aria-label", "Player 2 menu");
    btn.setAttribute("title", "Player 2 menu");
    btn.innerHTML = MENU_SVG;
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      openPauseFull();
    }, true);
    mountOnStage(btn);
    return btn;
  }

  function unscopePause() {
    ["pause", "mzp", "mz-pm", "mz-full", "lore"].forEach(function (id) {
      var el = $(id);
      if (el && (el.classList.contains("mz45-half-p1") || el.classList.contains("mz45-half-p2") || el.classList.contains("mz45-half-both"))) el.classList.remove("mz45-half-p1", "mz45-half-p2", "mz45-half-both");
    });
    var p2 = $("pause-p2");
    if (p2) {
      if (!p2.classList.contains("hidden")) p2.classList.add("hidden");
      if (p2.classList.contains("mz45-show")) p2.classList.remove("mz45-show");
    }
  }

  function isPaused() {
    var b = document.body;
    if (!b) return false;
    if (b.classList.contains("pause-on") || b.classList.contains("mz-phonemenu-on") || b.classList.contains("mz-fullmenu-on")) return true;
    var pau = $("pause");
    if (pau && !pau.classList.contains("hidden") && vis(pau)) return true;
    try { if (window.MZ_PHONEMENU && window.MZ_PHONEMENU.isOpen && window.MZ_PHONEMENU.isOpen()) return true; } catch (e) {}
    return false;
  }

  function openPauseFull() {
    if (!isSplitOn()) return;
    document.body.classList.add("mz-inplay");
    unscopePause();
    try {
      if (window.MZ_PHONEMENU && typeof window.MZ_PHONEMENU.open === "function") {
        window.MZ_PHONEMENU.open();
        unscopePause();
        if (isPaused()) return;
      }
    } catch (e) {}
    try {
      var api = d2();
      if (api && typeof api._qaPauseFor === "function") {
        api._qaPauseFor("both");
        unscopePause();
        if (isPaused()) return;
      }
    } catch (e2) {}
    var pau = $("pause");
    if (pau) {
      pau.classList.remove("hidden", "mz45-half-p1", "mz45-half-p2");
      document.body.classList.add("pause-on");
    }
    unscopePause();
  }

  function closePauseFull() {
    try { if (window.MZ_PHONEMENU && typeof window.MZ_PHONEMENU.close === "function") window.MZ_PHONEMENU.close(); } catch (e) {}
    try {
      var api = d2();
      if (api && typeof api._qaUnpause === "function") api._qaUnpause();
    } catch (e2) {}
    var pau = $("pause");
    if (pau) pau.classList.add("hidden");
    document.body.classList.remove("pause-on", "mz-phonemenu-on");
    unscopePause();
  }

  function apiSplitOn() {
    try {
      var api = d2();
      if (api && typeof api.split === "function") {
        var s = api.split();
        if (s && s.on) return true;
      }
    } catch (e) {}
    return false;
  }

  /* Place only the Player 2 HUD and menu into the right half, using the landscape
     stage size. Do not restyle or pin Player 1 HUD chrome. Another worker owns that look. */
  function pinSplitLayout() {
    var mid = Math.floor(midX());
    if (mid < 40) return;
    if ($("mz45-hud2")) mountOnStage($("mz45-hud2"));
    if ($("mz-ss-menu-p2")) mountOnStage($("mz-ss-menu-p2"));
    function clearPin(el) {
      if (!el || !el.style) return;
      ["left", "right", "top", "bottom", "width", "height", "max-width", "transform", "padding", "position"].forEach(function (p) {
        el.style.removeProperty(p);
      });
    }
    /* Drop leftover pixel pins from older overlay builds. CSS uses left:50% / width:50% of #app. */
    clearPin($("mz45-hud2"));
    clearPin($("mz-ss-menu-p2"));
    var vit2 = $("vit-p2");
    if (vit2) {
      vit2.style.removeProperty("max-width");
      vit2.style.removeProperty("min-width");
    }
    var mm2 = $("minimap-p2");
    if (mm2) {
      mm2.style.removeProperty("display");
      mm2.style.removeProperty("width");
      mm2.style.removeProperty("height");
    }
  }

  function syncHud() {
    var split = isSplitOn() || apiSplitOn();
    var play = isPlayScreen();
    var paused = isPaused();
    if (split && document.body) {
      if (!document.body.classList.contains("mz45-split")) document.body.classList.add("mz45-split");
    }
    if (split && play) {
      try {
        if (!document.body.classList.contains("mz-inplay")) document.body.classList.add("mz-inplay");
        /* Visibility is owned by mz-phonemenu state rules. We only mark play. */
      } catch (e) {}
      var hud = $("hud");
      if (hud && !paused && hud.classList.contains("hidden")) hud.classList.remove("hidden");
      if (!paused) {
        ensureHud2();
        ensureMenuP2();
        pinSplitLayout();
        tickP2Bars();
      }
    }
    if (split && paused) unscopePause();
  }

  function makeNote(kind) {
    var el = document.createElement("div");
    el.className = "mz-ss-note mz45-keep" + (kind ? " mz-ss-note-" + kind : "");
    el.setAttribute("role", "note");
    el.setAttribute("data-mz-ss-note", kind || "1");
    var wrap = document.createElement("div");
    wrap.className = "mz-info";
    wrap.setAttribute("data-mz-info-done", "1");
    var line = document.createElement("div");
    line.className = "mz-info-line";
    var p = document.createElement("p");
    p.className = "mz-info-summary mz-ss-note-line";
    p.textContent = NOTE_LINE;
    p.setAttribute("data-line", "1");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mz-info-btn mz-ss-info";
    btn.textContent = "i";
    btn.setAttribute("aria-label", "More about split screen controls");
    btn.setAttribute("aria-expanded", "false");
    var more = document.createElement("div");
    more.className = "mz-info-details mz-ss-note-more";
    more.hidden = true;
    more.id = "mz-ss-more-" + (kind || "x") + "-" + Math.random().toString(36).slice(2, 7);
    more.textContent = NOTE_MORE;
    btn.setAttribute("aria-controls", more.id);
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      var open = more.hasAttribute("hidden");
      if (open) more.removeAttribute("hidden");
      else more.setAttribute("hidden", "");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    line.appendChild(p);
    line.appendChild(btn);
    wrap.appendChild(line);
    wrap.appendChild(more);
    el.appendChild(wrap);
    return el;
  }

  function placeNote(host, kind) {
    if (!host) return null;
    var existing = host.querySelector('.mz-ss-note[data-mz-ss-note="' + kind + '"]') || host.querySelector(".mz-ss-note");
    if (existing) return existing;
    var note = makeNote(kind);
    if (kind === "lobby") {
      var top = host.querySelector(".lb-top") || host.querySelector(".lb-scroll");
      if (top && top.parentNode === host) host.insertBefore(note, top.nextSibling);
      else host.insertBefore(note, host.firstChild);
    } else {
      host.appendChild(note);
    }
    return note;
  }

  function injectNotices() {
    var pane = document.querySelector('#mz-title [data-scr-pane="start"]');
    if (pane) placeNote(pane, "title");
    var lobby = $("mz45-lobby");
    if (lobby) placeNote(lobby, "lobby");
  }

  function hookP1Menu() {
    var btn = $("b-h29menu");
    if (!btn || btn.dataset.mzSsHook) return;
    btn.dataset.mzSsHook = "1";
    btn.addEventListener("click", function () {
      if (!isSplitOn()) return;
      setTimeout(unscopePause, 0);
    }, true);
  }

  var startedObs = false;
  function boot() {
    if (startedObs) return;
    startedObs = true;
    injectNotices();
    hookP1Menu();
    syncHud();
    var obs = new MutationObserver(function () {
      injectNotices();
      hookP1Menu();
      syncHud();
      try { obs.takeRecords(); } catch (e) {} /* mz-split-loopfix */
    });
    try {
      obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden"] });
    } catch (e) {}
    setInterval(function () {
      try { injectNotices(); hookP1Menu(); syncHud(); } catch (err) {}
    }, 400);
    document.addEventListener("keydown", function (e) {
      if (!isSplitOn() || !isPlayScreen()) return;
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.code === "Escape") setTimeout(function () { if (isPaused()) unscopePause(); }, 0);
    }, true);
    window.addEventListener("resize", function () { _basis = null; try { if (isSplitOn()) pinSplitLayout(); } catch (e) {} });
    window.addEventListener("mz-stage-resize", function () { _basis = null; try { if (isSplitOn()) pinSplitLayout(); } catch (e) {} });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  function info() {
    var vit1 = $("vit") || document.querySelector("#hud-tl #vit");
    var vit2 = $("vit-p2");
    var menu1 = $("b-h29menu");
    var menu2 = $("mz-ss-menu-p2");
    var pau = $("pause");
    var pm = $("mz-pm");
    var notes = document.querySelectorAll(".mz-ss-note");
    var noteVis = false;
    for (var i = 0; i < notes.length; i++) if (vis(notes[i])) noteVis = true;
    var full = null;
    var box;
    if (pau && !pau.classList.contains("hidden")) {
      box = boxOf(pau);
      if (box && box.visible) {
        full = { w: box.w, left: box.x, half: pau.classList.contains("mz45-half-p1") || pau.classList.contains("mz45-half-p2") };
      }
    }
    if (pm && pm.classList.contains("on")) {
      box = boxOf(pm);
      if (box && box.visible) {
        full = { w: box.w, left: box.x, half: false, phone: true };
      }
    }
    var st = stage();
    return {
      build: BUILD,
      split: isSplitOn(),
      play: isPlayScreen(),
      paused: isPaused(),
      stage: st,
      vit1: boxOf(vit1),
      vit2: boxOf(vit2),
      menu1: boxOf(menu1),
      menu2: boxOf(menu2),
      vit1Left: inLeft(vit1) && vis(vit1),
      vit2Right: inRight(vit2) && vis(vit2),
      menu1Left: inLeft(menu1) && vis(menu1),
      menu2Right: inRight(menu2) && vis(menu2),
      noticeVisible: noteVis,
      noticeCount: notes.length,
      pause: full,
      pauseFull: !!(full && full.w >= st.w * 0.85 && full.left <= 40 && !full.half)
    };
  }

  window.MZ_SPLITSCREEN = {
    build: BUILD,
    isSplitOn: isSplitOn,
    isPaused: isPaused,
    ensureHud: function () { syncHud(); return info(); },
    openPause: openPauseFull,
    closePause: closePauseFull,
    unscopePause: unscopePause,
    noticeLine: NOTE_LINE,
    info: info
  };
  try {
    Object.assign(window.__game || (window.__game = {}), { splitScreen: window.MZ_SPLITSCREEN });
  } catch (e) {}
})();
