/* 032d39b: PlayStation controller prompts, Auto detect, Remap controller,
   and Xbox / PlayStation play notes (preview only).
   Start and multiplayer setup show Play on Xbox above PlayStation, stacked.

   game.js calls window.MZ_PAD_FAMILY when Controller prompts is Auto.
   Does not edit mz-xapp.js, mz-day4.js, mz-econ-live.js, or Atlantis Hoe.
   Testnet only. No em or en dashes in player-facing copy. */
(function () {
  "use strict";

  var BUILD = "032d39b";
  var PUBLIC_HOST = "mazzaroth.astrobear589.com";
  var MAP_KEY = "mz.padmap";
  var STEPS = [
    [0, "Jump / confirm", "Cross", "A"],
    [1, "Back / cancel", "Circle", "B"],
    [2, "Fire / trident", "Square", "X"],
    [3, "Action", "Triangle", "Y"],
    [4, "Shield", "L1", "LB"],
    [5, "Kick", "R1", "RB"],
    [6, "Brake", "L2", "LT"],
    [7, "Power", "R2", "RT"],
    [8, "Star map", "Share / Create", "View"],
    [9, "Settings", "Options", "Menu"],
    [10, "Sprint (click left stick)", "L3", "LS"],
    [11, "Camera (click right stick)", "R3", "RS"],
    [12, "D-pad up", "D-pad up", "D-pad up"],
    [13, "Hoverboard (D-pad down)", "D-pad down", "D-pad down"],
    [14, "D-pad left", "D-pad left", "D-pad left"],
    [15, "D-pad right", "D-pad right", "D-pad right"]
  ];

  function familyFromId(id) {
    var s = String(id || "").toLowerCase();
    if (!s) return "xbox";
    if (/xbox|x-?input|045e|microsoft/.test(s)) return "xbox";
    if (/054c|sony|playstation|dualshock|dualsense|dual shock/.test(s)) return "ps";
    if (/wireless controller/.test(s)) return "ps";
    if (/usb joystick|twin usb|generic|hid-compliant game controller|playstation 2|\bps2\b|dual shock 2/.test(s)) {
      return "generic";
    }
    return "xbox";
  }

  function isGenericId(id) {
    return familyFromId(id) === "generic";
  }

  /* Called from game.js HX() when Settings is Auto. Generic adapters stay on Xbox
     glyphs and get a PS2 note in Settings instead. */
  window.MZ_PAD_FAMILY = function (id) {
    return familyFromId(id) === "ps" ? "ps" : "xbox";
  };

  function gamePublicUrl() {
    var host = "", path = "/", proto = "https:";
    try {
      host = String(location.host || "");
      path = String(location.pathname || "/").replace(/index\.html$/i, "");
      proto = String(location.protocol || "https:");
    } catch (e) {}
    if (!path) path = "/";
    var looksPublic = /astrobear589\.com$/i.test(host) && !/here\.now$/i.test(host);
    if (looksPublic) return proto + "//" + host + path;
    return "https://" + PUBLIC_HOST + "/";
  }

  function fillUrls() {
    var url = gamePublicUrl() || ("https://" + PUBLIC_HOST + "/");
    var nodes = document.querySelectorAll(".xb-url, #xb29 .xb-url, .xb-set .xb-url");
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].textContent !== url) nodes[i].textContent = url;
      if (nodes[i].getAttribute("title") !== url) nodes[i].setAttribute("title", url);
    }
    return url;
  }

  function css() {
    if (document.getElementById("mz-pad-ps-css")) return;
    var s = document.createElement("style");
    s.id = "mz-pad-ps-css";
    s.textContent = [
      "#xb29 .xb-url,.xb-set .xb-url{display:inline-block;margin:4px 0 2px;padding:7px 12px;border-radius:8px;background:#1a1400;border:2px solid #F5B800;color:#ffe27a!important;font:800 17px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.01em;word-break:break-all;user-select:all}",
      "#xb29 .xb-ps-note,.xb-set .xb-ps-note,#mz-pad-ps-note{margin:10px 0 0;padding:10px 12px;border-radius:10px;background:rgba(35,80,180,.22);border:1.5px solid #7ea6ff;color:#e8f0ff;font:600 14px/1.45 system-ui}",
      "#xb29 .xb-ps-note b,.xb-set .xb-ps-note b,#mz-pad-ps-note b{color:#b9d0ff}",
      "#ps-badge{display:inline-flex;align-items:center;gap:8px;margin:8px auto 2px;padding:6px 14px;border-radius:999px;background:rgba(35,80,180,.2);border:1.5px solid #7ea6ff;color:#c9dbff;font:800 13px system-ui;letter-spacing:.04em;cursor:pointer}",
      "#ps-badge:hover,#ps-badge:focus{background:rgba(35,80,180,.4);outline:2px solid #c9dbff}",
      "#mz-ps29{position:fixed!important;inset:0!important;z-index:2147483200!important;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.82)!important}",
      "#mz-ps29.hidden{display:none!important}",
      "#mz-ps29 .card{max-width:min(520px,92vw);max-height:88vh;overflow:auto;text-align:left;border:2px solid #7ea6ff;background:#050505!important;color:#fff!important;font:600 16px/1.5 system-ui;padding:20px 22px;border-radius:16px}",
      "#mz-ps29 h2{color:#c9dbff;margin:0 0 8px}",
      "#mz-ps29 .xb-url{display:inline-block;margin:4px 0 2px;padding:7px 12px;border-radius:8px;background:#1a1400;border:2px solid #F5B800;color:#ffe27a!important;font:800 17px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;word-break:break-all}",
      "#mz-ps29 .mz-ps-close,#mz-remap .mz-ps-close{background:#7ea6ff;color:#061018;border:0;border-radius:10px;padding:9px 18px;font-weight:800;cursor:pointer}",
      "#mz-pad-remap-btn,#mz-pad-clear-btn{margin:6px 6px 0 0;padding:8px 14px;border-radius:10px;border:1.5px solid #7ea6ff;background:rgba(35,80,180,.25);color:#e8f0ff;font:800 13px system-ui;cursor:pointer}",
      "#mz-remap{position:fixed;inset:0;z-index:2147483300;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.86)}",
      "#mz-remap.hidden{display:none!important}",
      "#mz-remap .card{max-width:min(480px,92vw);padding:20px 22px;border-radius:16px;border:2px solid #F5B800;background:#080808;color:#fff;font:600 16px/1.45 system-ui}",
      "#mz-remap h2{color:#ffe27a;margin:0 0 8px}",
      "#mz-remap .mz-remap-act{font:800 22px/1.3 system-ui;color:#fff;margin:12px 0 6px}",
      "#mz-remap .mz-remap-sub{color:#ffe27a}",
      "body.pad-on.pad-ps .cin-skip .cin-pad{background:#1a1030;color:#9ecbff}",
      "body.pad-on.pad-ps #trainask-no .ta-pad{background:#1a1030;color:#9ecbff}",
      ".mz-pad-stack{display:flex!important;flex-direction:column!important;align-items:stretch;gap:8px;margin:10px auto 6px;width:min(460px,100%);max-width:100%;box-sizing:border-box}",
      "body:not(.mz45-loading) .mz-pad-stack #xb-badge,body:not(.mz45-loading) .start-card #xb-badge,body:not(.mz45-loading) #mz-pad-stack-start #xb-badge,body:not(.mz45-loading) .mz-pad-stack .mz-xb-badge,body:not(.mz45-loading) .mz-pad-stack .mz-ps-badge,body:not(.mz45-loading) .mz-pad-stack #ps-badge{display:inline-flex!important;visibility:visible!important;opacity:1!important}",
      ".mz-pad-stack #xb-badge,.mz-pad-stack #ps-badge,.mz-pad-stack .mz-xb-badge,.mz-pad-stack .mz-ps-badge{flex-direction:row;align-items:center;justify-content:flex-start;gap:10px;width:100%;box-sizing:border-box;margin:0!important;border-radius:14px;padding:8px 14px;cursor:pointer;text-align:left}",
      ".mz-pad-stack .mz-pad-lab{display:flex;flex-direction:column;align-items:flex-start;gap:1px;min-width:0}",
      ".mz-pad-stack .mz-pad-lab b{font:800 13px/1.2 system-ui;letter-spacing:.04em;text-transform:none}",
      ".mz-pad-stack .mz-pad-lab span{font:600 11px/1.3 system-ui;opacity:.9;letter-spacing:0;text-transform:none}",
      ".mz-pad-stack .mz-pad-note{margin:0;font:600 12px/1.35 system-ui;color:#e8f0ff;text-align:center;opacity:.95}",
      "#ps-badge,.mz-ps-badge{display:inline-flex;align-items:center;gap:8px;margin:8px auto 2px;padding:6px 14px;border-radius:999px;background:rgba(35,80,180,.2);border:1.5px solid #7ea6ff;color:#c9dbff;font:800 13px system-ui;letter-spacing:.04em;cursor:pointer}",
      "#ps-badge:hover,#ps-badge:focus,.mz-ps-badge:hover,.mz-ps-badge:focus{background:rgba(35,80,180,.4);outline:2px solid #c9dbff}",
      ".mz-xb-badge{display:inline-flex;align-items:center;gap:8px;margin:0;padding:6px 14px;border-radius:999px;background:rgba(16,124,16,.18);border:1.5px solid #3fd13f;color:#9ff59f;font:800 13px system-ui;letter-spacing:.04em;cursor:pointer}",
      ".mz-xb-badge:hover,.mz-xb-badge:focus{background:rgba(16,124,16,.38);outline:2px solid #9ff59f}"
    ].join("");
    document.head.appendChild(s);
  }

  var PS_NOTE = [
    "<b>PlayStation controllers:</b> plug a PS4 or PS5 controller into a PC (USB or Bluetooth), then press any button. ",
    "PS5 does not have a full web browser, so play this game on a PC, not on the console itself. ",
    "A PS2 controller needs a USB adapter. If the buttons feel wrong, open Settings and use Remap controller."
  ].join("");

  function ensurePsNote(root) {
    if (!root || root.querySelector(".xb-ps-note")) return;
    var p = document.createElement("p");
    p.className = "xb-ps-note";
    p.innerHTML = PS_NOTE;
    var steps = root.querySelector(".xb-steps");
    if (steps && steps.parentNode) steps.parentNode.insertBefore(p, steps.nextSibling);
    else root.appendChild(p);
  }

  function openPsHelp() {
    var box = document.getElementById("mz-ps29");
    if (!box) {
      box = document.createElement("div");
      box.id = "mz-ps29";
      box.className = "overlay";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-label", "Play with a PlayStation controller");
      box.innerHTML = '<div class="card"><h2>Play with a PlayStation controller</h2>' +
        "<p>The Mazzaroth runs in a web browser on a PC or Mac. Plug in a PS4 or PS5 controller, or pair it over Bluetooth, then press any button.</p>" +
        '<p>The game\'s public address is <b class="xb-url"></b></p>' +
        '<p class="xb-ps-note">' + PS_NOTE + "</p>" +
        '<p>In Settings you can set Controller prompts to Auto, Xbox, or PlayStation. Auto reads the controller name and switches the on-screen buttons (Cross, Circle, Square, Triangle, L1, L2, R1, R2, Share / Create, Options, L3, R3, PS, touchpad).</p>' +
        '<div class="xb-btns"><button class="mz-ps-close" type="button">Got it</button></div></div>';
      document.body.appendChild(box);
      box.addEventListener("click", function (e) { if (e.target === box) closePsHelp(); });
      box.querySelector(".mz-ps-close").addEventListener("click", function (e) {
        e.stopPropagation();
        closePsHelp();
      });
    }
    box.classList.remove("hidden");
    fillUrls();
    var closeBtn = box.querySelector(".mz-ps-close");
    if (closeBtn) closeBtn.focus();
  }

  function closePsHelp() {
    var box = document.getElementById("mz-ps29");
    if (box) box.classList.add("hidden");
  }

  var XBOX_ICON = '<svg viewBox="0 0 48 32" width="30" height="20" aria-hidden="true"><path d="M12 4h24c6 0 10 6 11 14s-2 12-6 12c-3 0-5-3-8-6H15c-3 3-5 6-8 6-4 0-7-4-6-12S6 4 12 4z" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M13 12v8M9 16h8" stroke="currentColor" stroke-width="2.6"/><circle cx="33" cy="13" r="2" fill="currentColor"/><circle cx="37" cy="18" r="2" fill="currentColor"/></svg>';
  var PS_ICON = '<svg viewBox="0 0 48 32" width="30" height="20" aria-hidden="true"><path d="M8 18c0-7 7-12 16-12s16 5 16 12-7 10-16 10S8 25 8 18z" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="20" cy="17" r="2.1" fill="currentColor"/><circle cx="28" cy="17" r="2.1" fill="currentColor"/><path d="M14 17h4M30 17h4M24 13v3" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
  var PAD_NOTE = "Works with an Xbox or PlayStation controller.";

  function openXboxHelp() {
    fillUrls();
    try {
      if (window.__game && window.__game.xbox && typeof window.__game.xbox.open === "function") {
        window.__game.xbox.open();
        setTimeout(fillUrls, 0);
        setTimeout(fillUrls, 50);
        return;
      }
    } catch (e) {}
    var xb = document.getElementById("xb29");
    if (xb) {
      xb.classList.remove("hidden");
      fillUrls();
    }
  }

  function unhidePad(el) {
    if (!el) return;
    el.classList.remove("mz-dedupe-hide", "hidden");
    el.removeAttribute("data-mz-dedupe");
    if (el.hidden) el.hidden = false;
  }

  function paintXboxBtn(b, useId) {
    if (useId) b.id = "xb-badge";
    b.classList.add("mz-xb-badge");
    b.type = "button";
    b.setAttribute("aria-label", "Play on Xbox. Xbox or PlayStation controller.");
    b.innerHTML = XBOX_ICON + '<span class="mz-pad-lab"><b>Play on Xbox</b><span>Xbox or PlayStation controller</span></span>';
  }

  function paintPsBtn(b, useId) {
    if (useId) b.id = "ps-badge";
    b.classList.add("mz-ps-badge");
    b.type = "button";
    b.setAttribute("aria-label", "Play with a PlayStation controller");
    b.innerHTML = PS_ICON + '<span class="mz-pad-lab"><b>Play with a PlayStation controller</b><span>PlayStation controller</span></span>';
  }

  function bindOnce(el, key, fn) {
    if (!el || el[key]) return;
    el[key] = true;
    el.addEventListener("click", function (e) {
      e.stopPropagation();
      fn();
    });
  }

  function ensureNote(stack) {
    var n = stack.querySelector(".mz-pad-note");
    if (!n) {
      n = document.createElement("p");
      n.className = "mz-pad-note";
    }
    if (n.textContent !== PAD_NOTE) n.textContent = PAD_NOTE;
    if (n.parentNode !== stack || n !== stack.lastElementChild) stack.appendChild(n);
  }

  /* Xbox on top, PlayStation under it, never side by side. */
  function fillStack(stack, ids) {
    var xb = stack.querySelector("#xb-badge, .mz-xb-badge");
    var ps = stack.querySelector("#ps-badge, .mz-ps-badge");
    if (!xb) {
      xb = document.createElement("button");
      paintXboxBtn(xb, !!ids);
      stack.insertBefore(xb, stack.firstChild);
    } else {
      if (!xb.querySelector(".mz-pad-lab b")) paintXboxBtn(xb, !!ids && !document.getElementById("xb-badge"));
      if (xb.previousElementSibling) stack.insertBefore(xb, stack.firstChild);
    }
    unhidePad(xb);
    bindOnce(xb, "_mzPadXb", openXboxHelp);
    if (!ps) {
      ps = document.createElement("button");
      paintPsBtn(ps, !!ids);
      if (xb.nextSibling) stack.insertBefore(ps, xb.nextSibling);
      else stack.appendChild(ps);
    } else {
      if (!ps.querySelector(".mz-pad-lab b")) paintPsBtn(ps, !!ids && !document.getElementById("ps-badge"));
      if (ps.previousElementSibling !== xb) {
        if (xb.nextSibling) stack.insertBefore(ps, xb.nextSibling);
        else stack.appendChild(ps);
      }
    }
    unhidePad(ps);
    bindOnce(ps, "_mzPadPsBtn", openPsHelp);
    ensureNote(stack);
  }

  function adoptStartBadges(stack) {
    var xb = document.getElementById("xb-badge");
    var ps = document.getElementById("ps-badge");
    if (xb && xb.parentNode !== stack) stack.insertBefore(xb, stack.firstChild);
    if (ps && ps.parentNode !== stack) {
      var x = stack.querySelector("#xb-badge, .mz-xb-badge");
      if (x && x.nextSibling) stack.insertBefore(ps, x.nextSibling);
      else stack.appendChild(ps);
    }
  }

  function placeStartStack() {
    var launch = document.querySelector(".start-card #launch") || document.getElementById("launch");
    if (!launch || !launch.parentNode) return;
    var stack = document.getElementById("mz-pad-stack-start");
    if (!stack) {
      stack = document.createElement("div");
      stack.id = "mz-pad-stack-start";
      stack.className = "mz-pad-stack";
      launch.insertAdjacentElement("afterend", stack);
    }
    adoptStartBadges(stack);
    fillStack(stack, true);
  }

  function placeLobbyStacks() {
    var secs = document.querySelectorAll("#mz45-lobby section.lb-p[data-half]");
    for (var i = 0; i < secs.length; i++) {
      var sec = secs[i];
      var half = sec.getAttribute("data-half") || ("p" + (i + 1));
      var stack = sec.querySelector(":scope > .mz-pad-stack");
      if (!stack) {
        stack = document.createElement("div");
        stack.className = "mz-pad-stack";
        stack.setAttribute("data-pad-for", half);
        var anchor = sec.querySelector(".lb-note");
        if (anchor && anchor.parentNode === sec) sec.insertBefore(stack, anchor);
        else sec.appendChild(stack);
      }
      fillStack(stack, false);
    }
  }

  function addPsBadge() {
    placeStartStack();
    placeLobbyStacks();
  }

  var memMap = null;
  try {
    var _bootMap = localStorage.getItem(MAP_KEY);
    if (_bootMap) {
      var _parsed = JSON.parse(_bootMap);
      if (_parsed && typeof _parsed === "object" && Object.keys(_parsed).length) memMap = _parsed;
    }
  } catch (e) {}

  function loadMap() {
    if (memMap && typeof memMap === "object" && Object.keys(memMap).length) return memMap;
    try {
      var raw = localStorage.getItem(MAP_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || typeof o !== "object") return null;
      memMap = o;
      return o;
    } catch (e) { return memMap; }
  }

  function saveMap(map) {
    memMap = (map && Object.keys(map).length) ? map : null;
    try {
      if (!memMap) localStorage.removeItem(MAP_KEY);
      else localStorage.setItem(MAP_KEY, JSON.stringify(memMap));
    } catch (e) {}
  }

  function emptyButtons(n) {
    var a = [];
    for (var i = 0; i < n; i++) a[i] = { pressed: false, touched: false, value: 0 };
    return a;
  }

  function adapt(pad) {
    if (!pad) return pad;
    if (pad._mzPadAdapted) return pad;
    var map = loadMap();
    var needs = !!(map && Object.keys(map).length) || (pad.mapping && pad.mapping !== "standard");
    if (!needs) return pad;
    if (!map || !Object.keys(map).length) return pad;
    var buttons = emptyButtons(Math.max(17, (pad.buttons && pad.buttons.length) || 0));
    for (var std = 0; std <= 16; std++) {
      var src = map.hasOwnProperty(String(std)) ? map[String(std)] : std;
      var b = pad.buttons && pad.buttons[src];
      if (b) buttons[std] = b;
    }
    return {
      id: pad.id,
      index: pad.index || 0,
      connected: !!pad.connected,
      mapping: "standard",
      axes: pad.axes || [0, 0, 0, 0],
      buttons: buttons,
      timestamp: pad.timestamp || Date.now(),
      _mzPadAdapted: true,
      _raw: pad
    };
  }

  function wrapGetGamepads() {
    if (!navigator.getGamepads) return;
    if (navigator.getGamepads._mzPadPs) return;
    var prev = navigator.getGamepads.bind(navigator);
    function wrapped() {
      var src;
      try { src = window.__mzPadMock ? [window.__mzPadMock, null, null, null] : prev(); }
      catch (e) { src = prev(); }
      var len = src && typeof src.length === "number" ? src.length : 0;
      var out = new Array(len);
      for (var i = 0; i < len; i++) out[i] = adapt(src[i] || null);
      return out;
    }
    wrapped._mzPadPs = true;
    try { navigator.getGamepads = wrapped; }
    catch (e) {
      try { Object.defineProperty(navigator, "getGamepads", { configurable: true, value: wrapped }); }
      catch (e2) {}
    }
  }

  function firstPad() {
    try {
      if (window.__mzPadMock) return window.__mzPadMock;
      var list = navigator.getGamepads ? navigator.getGamepads() : [];
      for (var i = 0; i < (list ? list.length : 0); i++) {
        if (list[i] && list[i].connected !== false) return list[i]._raw || list[i];
      }
    } catch (e) {}
    return null;
  }

  function connectedId() {
    var p = firstPad();
    if (p && p.id) return p.id;
    try {
      var g = window.__game && window.__game.pad && window.__game.pad();
      return (g && g.id) || "";
    } catch (e) { return ""; }
  }

  function mappingOf(pad) {
    if (pad && pad._raw) return pad._raw.mapping || "";
    return (pad && pad.mapping) || "";
  }

  function refreshStatus() {
    var t = document.getElementById("pad-status");
    var id = connectedId();
    var gen = isGenericId(id);
    var extra = document.getElementById("mz-pad-ps-status");
    if (!extra) {
      extra = document.createElement("p");
      extra.id = "mz-pad-ps-status";
      extra.className = "qnote";
      if (t && t.parentNode) t.parentNode.insertBefore(extra, t.nextSibling);
    }
    var map = loadMap();
    var pad = firstPad();
    var bits = [];
    if (gen) {
      bits.push("This looks like a generic USB adapter (common with PS2 controllers). Button numbers can vary. Use Remap controller if Jump, fire, or the menus feel wrong.");
    }
    if (pad && mappingOf(pad) && mappingOf(pad) !== "standard" && !(map && Object.keys(map).length)) {
      bits.push("This controller is not using the browser's standard button map. Open Remap controller and press the button for each action.");
    }
    if (map && Object.keys(map).length) {
      bits.push("A custom controller map is saved on this device and in your Save Code.");
    }
    extra.textContent = bits.join(" ");
    extra.style.display = bits.length ? "" : "none";
  }

  function addSettingsExtras() {
    var status = document.getElementById("pad-status");
    if (!status || document.getElementById("mz-pad-ps-note")) return;
    var note = document.createElement("p");
    note.id = "mz-pad-ps-note";
    note.innerHTML = PS_NOTE;
    status.parentNode.insertBefore(note, status.nextSibling);

    var row = document.createElement("div");
    row.id = "mz-pad-remap-row";
    row.innerHTML = '<button type="button" id="mz-pad-remap-btn">Remap controller</button>' +
      '<button type="button" id="mz-pad-clear-btn">Clear controller map</button>' +
      '<p class="qnote" id="mz-pad-ps-status"></p>';
    note.parentNode.insertBefore(row, note.nextSibling);
    document.getElementById("mz-pad-remap-btn").addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      startRemap();
    });
    document.getElementById("mz-pad-clear-btn").addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      saveMap(null);
      refreshStatus();
    });

    var ref = document.getElementById("pad-ref");
    if (ref && !ref.querySelector(".mz-pad-ps-ref")) {
      var p = document.createElement("p");
      p.className = "qnote mz-pad-ps-ref";
      p.textContent = "PlayStation: plug the controller into a PC. Auto switches the prompts to Cross, Circle, Square, Triangle, L1, L2, R1, R2, L3, R3, Share / Create, Options, PS, and touchpad. PS5 has no full web browser, so this is a PC (or Mac) path, not a console browser path.";
      ref.appendChild(p);
    }
    refreshStatus();
  }

  var remap = { on: false, i: 0, map: {}, prev: [] };

  function startRemap() {
    remap.on = true;
    remap.i = 0;
    remap.map = {};
    remap.prev = [];
    var box = document.getElementById("mz-remap");
    if (!box) {
      box = document.createElement("div");
      box.id = "mz-remap";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-label", "Remap controller");
      box.innerHTML = '<div class="card"><h2>Remap controller</h2>' +
        '<p>Press the controller button for each action. Esc or Circle / B (after the first step) cancels. Deadzones stay the same.</p>' +
        '<div class="mz-remap-act" id="mz-remap-act"></div>' +
        '<div class="mz-remap-sub" id="mz-remap-sub"></div>' +
        '<p class="qnote" id="mz-remap-hint"></p>' +
        '<button type="button" class="mz-ps-close" id="mz-remap-cancel">Cancel</button></div>';
      document.body.appendChild(box);
      document.getElementById("mz-remap-cancel").addEventListener("click", function (e) {
        e.stopPropagation();
        stopRemap(false);
      });
      addEventListener("keydown", function (e) {
        if (remap.on && e.key === "Escape") {
          e.preventDefault();
          stopRemap(false);
        }
      }, true);
    }
    box.classList.remove("hidden");
    showRemapStep();
  }

  function showRemapStep() {
    var step = STEPS[remap.i];
    if (!step) {
      saveMap(remap.map);
      stopRemap(true);
      return;
    }
    var act = document.getElementById("mz-remap-act");
    var sub = document.getElementById("mz-remap-sub");
    var hint = document.getElementById("mz-remap-hint");
    if (act) act.textContent = "Press the button for " + step[1];
    if (sub) sub.textContent = "PlayStation: " + step[2] + "   ·   Xbox: " + step[3];
    if (hint) hint.textContent = "Step " + (remap.i + 1) + " of " + STEPS.length + ". The map is saved on this device and in your Save Code.";
  }

  function stopRemap(ok) {
    remap.on = false;
    var box = document.getElementById("mz-remap");
    if (box) box.classList.add("hidden");
    refreshStatus();
    try {
      if (ok) {
        var toast = window.__game && (window.__game.toast || window.__game.tip);
        if (typeof toast === "function") toast("Controller map saved", 2000);
      }
    } catch (e) {}
  }

  function pollRemap() {
    if (!remap.on) return;
    var pad = firstPad();
    if (!pad || !pad.buttons) return;
    var cur = [];
    var i;
    for (i = 0; i < pad.buttons.length; i++) cur[i] = !!(pad.buttons[i] && pad.buttons[i].pressed);
    if (!remap.prev.length) {
      remap.prev = cur;
      return;
    }
    for (i = 0; i < cur.length; i++) {
      if (cur[i] && !remap.prev[i]) {
        if (remap.i > 0 && i === (remap.map["1"] != null ? remap.map["1"] : 1)) {
          /* Circle / B cancels after the first capture, same idea as other menus. */
          if (STEPS[remap.i][0] !== 1) {
            stopRemap(false);
            remap.prev = cur;
            return;
          }
        }
        remap.map[String(STEPS[remap.i][0])] = i;
        remap.i += 1;
        showRemapStep();
        break;
      }
    }
    remap.prev = cur;
  }

  function hookXboxPopup() {
    fillUrls();
    var xb = document.getElementById("xb29");
    if (xb) ensurePsNote(xb);
    var sets = document.querySelectorAll(".xb-set");
    for (var i = 0; i < sets.length; i++) ensurePsNote(sets[i]);
    addPsBadge();
    var badge = document.getElementById("xb-badge");
    if (badge && !badge._mzPadPs) {
      badge._mzPadPs = true;
      badge.addEventListener("click", function () { setTimeout(fillUrls, 0); setTimeout(fillUrls, 50); }, true);
    }
    if (xb && !xb._mzPadPs) {
      xb._mzPadPs = true;
      var mo = new MutationObserver(function () {
        fillUrls();
        ensurePsNote(xb);
      });
      mo.observe(xb, { attributes: true, attributeFilter: ["class"] });
    }
  }

  function hook() {
    css();
    wrapGetGamepads();
    hookXboxPopup();
    addSettingsExtras();
  }

  var ticks = 0;
  function tick() {
    ticks += 1;
    wrapGetGamepads();
    hookXboxPopup();
    addSettingsExtras();
    pollRemap();
    if (ticks % 8 === 0) refreshStatus();
  }

  /* Dash check on player-facing strings. */
  [PS_NOTE, PAD_NOTE, "Play on Xbox", "Xbox or PlayStation controller", "Play with a PlayStation controller", "Press the button for Jump / confirm", "A custom controller map is saved on this device and in your Save Code."].forEach(function (s) {
    if (/[\u2013\u2014\u2015]/.test(s)) throw new Error("dash in mz-pad-ps copy");
  });

  window.MZ_PAD_PS = {
    build: BUILD,
    familyFromId: familyFromId,
    publicUrl: gamePublicUrl,
    fillUrls: fillUrls,
    startRemap: startRemap,
    stopRemap: stopRemap,
    loadMap: loadMap,
    saveMap: saveMap,
    isGeneric: isGenericId,
    mock: function (pad) {
      window.__mzPadMock = pad || null;
      try { dispatchEvent(new Event("gamepadconnected")); } catch (e) {}
      try { refreshStatus(); } catch (e) {}
      return pad;
    },
    connectedId: connectedId
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
  setInterval(tick, 250);
})();
