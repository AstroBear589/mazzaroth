/* mz-os (preview): the phone is the only in-game menu.
   Custom app icons, app-styled back buttons inside the phone screen, an iPhone-style app switcher
   (swipe up halfway from the home bar), recents, one phone for every menu, brighter title buttons,
   and no phone notification tiles or camera dot. No em or en dashes in player-facing copy. */
(function () {
  "use strict";
  var BUILD = "032d39p";
  var PAL = {"resume": ["#0b3d2a", "#1fa75a"], "search": ["#13255e", "#3b82f6"], "wallet": ["#0d0b2a", "#2962FF"], "markets": ["#052e1a", "#16a34a"], "map": ["#0b3a5a", "#0891b2"], "quests": ["#5a2e06", "#f59e0b"], "lore": ["#241f6b", "#6366f1"], "legends": ["#5e0f14", "#ef4444"], "stand": ["#6b1240", "#ec4899"], "manual": ["#0f3d3a", "#14b8a6"], "settings": ["#262b3a", "#6b7280"], "controls": ["#2d0a52", "#9333ea"], "save": ["#0b4a5e", "#22d3ee"], "weather": ["#13255e", "#0ea5e9"], "livesky": ["#04061a", "#2a1f6b"], "radio": ["#5a1d06", "#ea580c"], "music": ["#3f0f63", "#c026d3"], "pets": ["#5c2a0a", "#d97706"], "gym": ["#5e0f14", "#dc2626"], "idle": ["#1f2937", "#f97316"], "house": ["#0f3d22", "#22c55e"], "land": ["#2f4a0e", "#84cc16"], "hangar": ["#16202e", "#64748b"], "taxes": ["#3a1c05", "#ca8a04"], "bug": ["#4a0b1c", "#e11d48"], "help": ["#0a4a6e", "#38bdf8"], "xbox": ["#0f3d1c", "#16a34a"], "photo": ["#1f2937", "#eab308"], "clip": ["#3d0442", "#a21caf"], "share": ["#05402f", "#10b981"], "arcade": ["#7a1340", "#f43f5e"], "privacy": ["#1a1748", "#4f46e5"], "look": ["#5c135f", "#e879f9"], "mode": ["#13255e", "#7c3aed"], "modefree": ["#0b3a5a", "#7c3aed"], "passport": ["#0f3d3a", "#0d9488"], "book": ["#2d0a52", "#7e22ce"], "goals": ["#5a2e06", "#fbbf24"], "board": ["#16202e", "#f59e0b"], "shop": ["#5a1d06", "#f97316"], "bag": ["#4a2a06", "#a16207"], "security": ["#0b1230", "#2962FF"], "securitycenter": ["#0f1c4a", "#1d4ed8"], "calls": ["#0f3d22", "#22c55e"], "messages": ["#13255e", "#3b82f6"], "chat": ["#2d1263", "#8b5cf6"], "title": ["#07140f", "#145a3c"], "dex": ["#0b1a4a", "#2962FF"], "lend": ["#123d14", "#65a30d"], "dao": ["#241f6b", "#4338ca"], "festivals": ["#6b1240", "#f472b6"], "multi": ["#0b3a5a", "#0284c7"], "split": ["#16202e", "#0ea5e9"], "solo": ["#1a1748", "#6d28d9"], "wheel": ["#2e1604", "#b8860b"], "daily": ["#5a1d06", "#fb923c"], "codex": ["#2e1604", "#b45309"], "photo2": ["#1f2937", "#eab308"], "menu": ["#0a1a4a", "#2962FF"]};
  var ALIAS = {"x-bag": "bag", "x-modefreeroam": "modefree", "x-photo": "photo", "x-book": "book", "x-goals": "goals", "x-board": "board", "x-land": "land", "x-dex": "dex", "x-lend": "lend", "x-dao": "dao", "x-securitycenter": "securitycenter", "x-festivals": "festivals", "x-onlinemultiplayerandsquads": "multi", "x-2psplitscreen": "split", "x-playsolo": "solo", "x-idletraining": "idle", "x-mazzarothwheel": "wheel", "x-dailyquests": "daily", "x-anunnakicodex": "codex", "multi": "multi", "radio": "radio"};
  var LS_RECENTS = "mz.pm.recents";
  var SKIP_RECENT = { resume: 1, title: 1, search: 1 };

  function $(id) { return document.getElementById(id); }
  function q(sel, root) { return (root || document).querySelector(sel); }
  function PM() { return window.MZ_PHONEMENU || null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---------- icons ---------- */
  function iconKey(id, icon) {
    id = String(id || "");
    if (PAL[id]) return id;
    if (ALIAS[id] && PAL[ALIAS[id]]) return ALIAS[id];
    var bare = id.replace(/^x-/, "");
    if (PAL[bare]) return bare;
    if (icon && icon !== "help" && PAL[icon]) return icon;
    return "";
  }
  function hue(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
  function monogram(id, name) {
    var h = hue(id || name || "app");
    var letters = String(name || id || "?").replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join("") || "M";
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(' + h + ',60%,16%)"/><stop offset="1" stop-color="hsl(' + ((h + 40) % 360) + ',70%,42%)"/></linearGradient></defs><rect width="128" height="128" rx="28" fill="url(#g)"/><circle cx="64" cy="64" r="36" fill="none" stroke="#FFD36B" stroke-width="4" opacity=".8"/><text x="64" y="78" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="40" fill="#fff">' + esc(letters) + '</text><rect x="1" y="1" width="126" height="126" rx="27" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2"/></svg>';
    return "data:image/svg+xml," + encodeURIComponent(svg);
  }
  /* One icon per xApp: the wallet xApps (Ursa DEX, Create NFT, ...) use the same detailed art everywhere. */
  var XICO = { dex: "dex", "x-dex": "dex", ursa: "dex", exchange: "dex", create: "create", "x-create": "create", nft: "create",
    weekly: "weekly", biz: "biz", business: "biz", plots: "plots", guard: "guard", pnp: "pnp" };
  var PHONE_TILE = { calls: "calls", incall: "calls", texts: "messages", thread: "messages", wallet: "wallet", chat: "chat", quests: "quests",
    settings: "settings", livesky: "livesky", skyweather: "weather", skywx: "weather", people: "multi", create: "create", dex: "dex", markets: "markets", map: "map" };
  function iconSrc(id, icon, name) {
    var xk = XICO[String(id || "")];
    if (xk) return "icons/xico/" + xk + ".svg";
    var k = iconKey(id, icon);
    return k ? "icons/apps/" + k + ".svg" : monogram(id, name);
  }
  window.MZ_PHONE_ICON = function (a) {
    if (!a) return "";
    return '<img class="pmos-ico" src="' + esc(iconSrc(a.id, a.icon, a.name)) + '" alt="" draggable="false" decoding="sync" width="54" height="54">';
  };
  function theme(id) {
    var k = iconKey(id, "");
    if (id === "wallet") return ["#000000", "#1E1E28", "#2962FF"];
    var p = PAL[k] || ["#14122a", "#2a3a6a"];
    return [p[0], p[1], p[1]];
  }

  /* ---------- state ---------- */
  var os = { app: "", page: "", sw: false, swSel: 0, recents: [], gest: null, justDragged: 0 };
  try { var r0 = JSON.parse(lsGet(LS_RECENTS) || "[]"); if (Array.isArray(r0)) os.recents = r0.filter(function (x) { return typeof x === "string"; }).slice(0, 12); } catch (e) {}
  function saveRecents() { lsSet(LS_RECENTS, JSON.stringify(os.recents.slice(0, 12))); }
  function touchRecent(id) {
    if (!id || SKIP_RECENT[id]) return;
    os.recents = [id].concat(os.recents.filter(function (x) { return x !== id; })).slice(0, 12);
    saveRecents();
  }
  function appMeta(id) {
    var list = [];
    try { list = PM() && PM().apps ? PM().apps() : []; } catch (e) {}
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return { id: id, name: id.replace(/^x-/, ""), icon: "" };
  }

  /* ---------- per-app back button inside the phone screen ---------- */
  var CHEV = '<svg class="pmos-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function styleAppbar(id) {
    var pm = $("mz-pm");
    if (!pm) return;
    var bar = q(".pm-appbar", pm);
    var back = q(".pm-back", pm);
    if (!bar || !back) return;
    var t = theme(id);
    pm.setAttribute("data-pmapp", id || "");
    pm.style.setProperty("--os-a", t[0]);
    pm.style.setProperty("--os-b", t[1]);
    pm.style.setProperty("--os-c", t[2]);
    var meta = appMeta(id);
    var want = id + "|" + (meta.name || "");
    if (back.getAttribute("data-os") !== want) {
      back.setAttribute("data-os", want);
      back.innerHTML = CHEV + '<img class="pmos-bico" src="' + esc(iconSrc(id, meta.icon, meta.name)) + '" alt="" aria-hidden="true"><span>Back</span>';
      back.setAttribute("aria-label", "Back from " + (meta.name || "app"));
    }
  }

  /* ---------- wallet-aware back ---------- */
  function walletBack() {
    var pw = $("mz-pw");
    if (!pw) return false;
    var notice = $("mz-pw-notice");
    if (notice) return true; /* must tap I understand */
    var sheetX = q("#mz-pw-sheet [data-act=closesheet]", pw);
    if (sheetX) { sheetX.click(); return true; }
    var setBack = q('[data-act="set"][data-k=""]', pw);
    if (setBack) { setBack.click(); return true; }
    var dx = q(".dx-x[data-act=dexclose]", pw) || q('[data-act="dexback"]', pw);
    if (dx) { dx.click(); return true; }
    var homeTab = q('.pw-nav [data-act=tab][data-k=home]', pw);
    if (homeTab && !homeTab.classList.contains("on")) { homeTab.click(); return true; }
    if (pw.classList.contains("xapp-on") && window.MZ_PHONE_WALLET) { window.MZ_PHONE_WALLET.goHome(); return true; }
    return false;
  }

  /* ---------- app switcher ---------- */
  function screenEl() { return q("#mz-pm .pm-screen"); }
  function ensureSwitcher() {
    var scr = screenEl();
    if (!scr) return null;
    var sw = q(".pmos-sw", scr);
    if (sw) return sw;
    sw = document.createElement("div");
    sw.className = "pmos-sw";
    sw.setAttribute("role", "dialog");
    sw.setAttribute("aria-label", "Open apps");
    sw.hidden = true;
    sw.innerHTML = '<div class="pmos-sw-h">Open apps <small>Swipe a card up to close it. Tap a card to open it.</small></div><div class="pmos-sw-row" tabindex="-1"></div><p class="pmos-sw-empty" hidden>No open apps. Tap anywhere to go back.</p>';
    scr.appendChild(sw);
    sw.addEventListener("click", function (e) {
      if (os.justDragged && Date.now() - os.justDragged < 350) { e.preventDefault(); e.stopPropagation(); return; }
      var card = e.target.closest && e.target.closest(".pmos-card");
      e.preventDefault();
      e.stopPropagation();
      if (card) { openCard(card.getAttribute("data-id")); return; }
      closeSwitcher(true);
    });
    var row = q(".pmos-sw-row", sw);
    row.addEventListener("wheel", function (e) {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { row.scrollLeft += e.deltaY; e.preventDefault(); }
    }, { passive: false });
    bindCardDrag(row);
    return sw;
  }
  function previewFor(id, isCur) {
    var t = theme(id);
    var meta = appMeta(id);
    var art = '<div class="pmos-prev" style="background:linear-gradient(160deg,' + t[0] + "," + t[1] + ')"><img src="' + esc(iconSrc(id, meta.icon, meta.name)) + '" alt=""><b>' + esc(meta.name || id) + "</b></div>";
    if (!isCur) return art;
    var body = q("#mz-pm .pm-body");
    if (!body || body.hidden || !body.firstElementChild) return art;
    try {
      var c = body.cloneNode(true);
      c.removeAttribute("hidden");
      c.className = "pmos-live";
      var all = c.querySelectorAll("[id]");
      for (var i = 0; i < all.length; i++) all[i].removeAttribute("id");
      c.querySelectorAll("canvas,iframe,video,script").forEach(function (n) { n.remove(); });
      var w = document.createElement("div");
      w.className = "pmos-livewrap";
      w.appendChild(c);
      return w.outerHTML;
    } catch (e) { return art; }
  }
  function renderSwitcher() {
    var sw = ensureSwitcher();
    if (!sw) return;
    var row = q(".pmos-sw-row", sw);
    var cur = (PM() && PM().page && PM().page() === "app") ? PM().app() : "";
    var ids = os.recents.slice();
    if (cur && !SKIP_RECENT[cur]) ids = [cur].concat(ids.filter(function (x) { return x !== cur; }));
    os.swIds = ids;
    row.innerHTML = ids.map(function (id, i) {
      var meta = appMeta(id);
      return '<div class="pmos-card' + (i === os.swSel ? " sel" : "") + '" data-id="' + esc(id) + '" role="button" tabindex="0" aria-label="' + esc(meta.name || id) + '">' +
        '<div class="pmos-card-h"><img src="' + esc(iconSrc(id, meta.icon, meta.name)) + '" alt=""><span>' + esc(meta.name || id) + "</span></div>" +
        '<div class="pmos-card-b">' + previewFor(id, id === cur) + "</div></div>";
    }).join("");
    q(".pmos-sw-empty", sw).hidden = ids.length > 0;
  }
  function openSwitcher() {
    var pm = PM();
    if (!pm || !pm.isOpen()) return;
    var sw = ensureSwitcher();
    if (!sw) return;
    os.sw = true;
    os.swSel = 0;
    renderSwitcher();
    sw.hidden = false;
    var scr = screenEl();
    if (scr) scr.classList.add("pmos-sw-on");
    requestAnimationFrame(function () { sw.classList.add("on"); selectCard(0, true); });
  }
  function closeSwitcher(restore) {
    var sw = q("#mz-pm .pmos-sw");
    os.sw = false;
    var scr = screenEl();
    if (scr) { scr.classList.remove("pmos-sw-on"); scr.style.transform = ""; }
    if (!sw) return;
    sw.classList.remove("on");
    setTimeout(function () { if (!os.sw) sw.hidden = true; }, 220);
  }
  function selectCard(i, instant) {
    var cards = document.querySelectorAll("#mz-pm .pmos-card");
    if (!cards.length) return;
    os.swSel = Math.max(0, Math.min(cards.length - 1, i));
    for (var k = 0; k < cards.length; k++) cards[k].classList.toggle("sel", k === os.swSel);
    try { cards[os.swSel].scrollIntoView({ behavior: instant ? "auto" : "smooth", inline: "center", block: "nearest" }); } catch (e) {}
  }
  function openCard(id) {
    var pm = PM();
    closeSwitcher(false);
    if (!pm || !id) return;
    if (pm.page() === "app" && pm.app() === id) return;
    pm.openApp(id);
  }
  function killCard(id, el) {
    os.recents = os.recents.filter(function (x) { return x !== id; });
    saveRecents();
    var pm = PM();
    if (pm && pm.page() === "app" && pm.app() === id) { try { pm.goHome(); } catch (e) {} }
    var finish = function () { if (os.sw) { renderSwitcher(); selectCard(Math.min(os.swSel, (os.swIds || []).length - 1), true); } };
    if (el) { el.classList.add("gone"); setTimeout(finish, 200); } else finish();
  }
  function bindCardDrag(row) {
    var d = null;
    row.addEventListener("pointerdown", function (e) {
      var card = e.target.closest && e.target.closest(".pmos-card");
      if (!card) return;
      d = { card: card, x: e.clientX, y: e.clientY, sl: row.scrollLeft, id: e.pointerId, mode: "", t: Date.now() };
    });
    row.addEventListener("pointermove", function (e) {
      if (!d || e.pointerId !== d.id) return;
      var dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.mode && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
        d.mode = Math.abs(dy) > Math.abs(dx) && dy < 0 ? "up" : "x";
        try { row.setPointerCapture(e.pointerId); } catch (er) {}
      }
      if (d.mode === "up") {
        d.card.style.transition = "none";
        d.card.style.transform = "translateY(" + Math.min(0, dy) + "px)";
        d.card.style.opacity = String(Math.max(0.2, 1 + dy / 400));
      } else if (d.mode === "x" && e.pointerType === "mouse") {
        row.scrollLeft = d.sl - dx;
      }
    });
    function end(e) {
      if (!d || (e && e.pointerId !== d.id)) return;
      var dy = (e ? e.clientY : d.y) - d.y;
      var card = d.card, mode = d.mode, id = card.getAttribute("data-id");
      d = null;
      if (mode) os.justDragged = Date.now();
      card.style.transition = "";
      if (mode === "up" && dy < -Math.max(70, card.offsetHeight * 0.25)) {
        card.style.transform = "translateY(-120%)";
        card.style.opacity = "0";
        killCard(id, card);
      } else {
        card.style.transform = "";
        card.style.opacity = "";
      }
    }
    row.addEventListener("pointerup", end);
    row.addEventListener("pointercancel", function (e) { if (d && d.mode === "up") end(e); else d = null; });
  }

  /* ---------- home bar gesture ---------- */
  function ensureGesture() {
    var bez = q("#mz-pm .pm-bezel");
    if (!bez || q(".pmos-gz", bez)) return;
    var gz = document.createElement("div");
    gz.className = "pmos-gz";
    gz.setAttribute("aria-hidden", "true");
    gz.innerHTML = '<i class="pmos-bar"></i>';
    bez.appendChild(gz);
    gz.addEventListener("pointerdown", function (e) {
      if (!PM() || !PM().isOpen()) return;
      var scr = screenEl();
      os.gest = { y: e.clientY, t: performance.now(), id: e.pointerId, h: scr ? scr.getBoundingClientRect().height : 600, dy: 0 };
      try { gz.setPointerCapture(e.pointerId); } catch (er) {}
      if (scr) scr.style.transition = "none";
      e.preventDefault();
    });
    gz.addEventListener("pointermove", function (e) {
      var g = os.gest;
      if (!g || e.pointerId !== g.id) return;
      g.dy = Math.max(0, g.y - e.clientY);
      var scr = screenEl();
      if (scr && !os.sw) {
        var p = Math.min(1, g.dy / g.h);
        scr.style.transform = "translateY(" + (-g.dy * 0.45) + "px) scale(" + (1 - p * 0.32) + ")";
        scr.style.borderRadius = (18 + p * 22) + "px";
      }
    });
    function up(e) {
      var g = os.gest;
      if (!g || (e && e.pointerId !== g.id)) return;
      os.gest = null;
      var dt = Math.max(1, performance.now() - g.t);
      var v = g.dy / dt;
      var scr = screenEl();
      if (scr) { scr.style.transition = ""; scr.style.transform = ""; scr.style.borderRadius = ""; }
      var pm = PM();
      if (!pm) return;
      if (g.dy < 10) { /* tap acts like the home bar */
        if (os.sw) { closeSwitcher(true); return; }
        var hb = q("#mz-pm .pm-homebar");
        if (hb) hb.click();
        return;
      }
      os.justDragged = Date.now();
      if (g.dy > g.h * 0.62 || (v > 1.1 && g.dy > 70)) { closeSwitcher(false); goPhoneHome(); return; }
      if (g.dy > g.h * 0.28) { if (!os.sw) openSwitcher(); return; }
    }
    gz.addEventListener("pointerup", up);
    gz.addEventListener("pointercancel", up);
  }
  function goPhoneHome() {
    var pm = PM();
    if (!pm) return;
    if (pm.page() !== "home") pm.goHome();
  }

  /* ---------- keyboard and controller in the switcher ---------- */
  window.addEventListener("keydown", function (e) {
    var pm = PM();
    if (!pm || !pm.isOpen()) return;
    var tag = (e.target && e.target.tagName) || "";
    var typing = tag === "INPUT" || tag === "TEXTAREA" || (e.target && e.target.isContentEditable);
    if (e.key === "Tab" && !typing) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (os.sw) closeSwitcher(true); else openSwitcher();
      return;
    }
    if (!os.sw) return;
    var stop = function () { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); };
    if (e.key === "ArrowLeft") { stop(); selectCard(os.swSel - 1); }
    else if (e.key === "ArrowRight") { stop(); selectCard(os.swSel + 1); }
    else if (e.key === "Enter" || e.key === " ") { stop(); var id = (os.swIds || [])[os.swSel]; if (id) openCard(id); }
    else if (e.key === "ArrowUp" || e.key === "Delete" || e.key === "Backspace") {
      stop(); var id2 = (os.swIds || [])[os.swSel];
      var cards = document.querySelectorAll("#mz-pm .pmos-card");
      if (id2) killCard(id2, cards[os.swSel]);
    }
    else if (e.key === "Escape" || e.key === "Home") { stop(); closeSwitcher(true); if (e.key === "Home") goPhoneHome(); }
    else stop();
  }, true);
  var padPrev = {};
  function pollPad() {
    var pm = PM();
    if (!pm || !pm.isOpen()) { padPrev = {}; return; }
    var pads = [];
    try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { return; }
    var p = pads && (pads[0] || pads[1] || pads[2] || pads[3]);
    if (!p) return;
    function edge(i) { var b = p.buttons[i] && p.buttons[i].pressed; var was = padPrev[i]; padPrev[i] = b; return b && !was; }
    var view = edge(8), lb = edge(4), rb = edge(5), a = edge(0), b = edge(1), y = edge(3), l = edge(14), r = edge(15), u = edge(12);
    if (view) { if (os.sw) closeSwitcher(true); else openSwitcher(); return; }
    if (!os.sw) return;
    if (lb || l) selectCard(os.swSel - 1);
    else if (rb || r) selectCard(os.swSel + 1);
    else if (a) { var id = (os.swIds || [])[os.swSel]; if (id) openCard(id); }
    else if (y || u) { var id2 = (os.swIds || [])[os.swSel]; var cards = document.querySelectorAll("#mz-pm .pmos-card"); if (id2) killCard(id2, cards[os.swSel]); }
    else if (b) closeSwitcher(true);
  }
  setInterval(pollPad, 60);

  /* ---------- one phone for every menu ---------- */
  function inPlay() { try { return !!(PM() && PM().isInPlay && PM().isInPlay()); } catch (e) { return false; } }
  function shown(el) {
    if (!el || el.hidden || el.classList.contains("hidden")) return false;
    var cs = getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden";
  }
  var redirecting = 0;
  function redirectOutsideMenus() {
    var pm = PM();
    if (!pm || pm.isOpen() || redirecting || !inPlay()) return;
    if (document.body.classList.contains("mz45-split")) return; /* split screen pause stays full screen */
    var full = $("mz-full"), phone = $("mz-phone");
    var openFull = full && full.classList.contains("on") && shown(full) && !full.closest("#mz-pm");
    var openPhone = phone && phone.classList.contains("on") && shown(phone) && !phone.closest("#mz-pm");
    if (!openFull && !openPhone) return;
    var app = "";
    if (phone && (phone.querySelector("#mz-pw") || /wallet/i.test(phone.getAttribute("data-app") || ""))) app = "wallet";
    redirecting = 1;
    try {
      pm.open();
      if (pm.isOpen() && app) pm.openApp(app);
    } catch (e) {}
    setTimeout(function () { redirecting = 0; }, 400);
  }

  /* ---------- phone notification tiles and camera dot ---------- */
  /* In-game phone home tiles: swap the letter tiles for the same detailed icons the phone menu uses. */
  function paintPhoneTiles() {
    var tiles = document.querySelectorAll("#mz-phone .homescreen .icon[data-app], #mz-phone .dock-icons .icon[data-app]");
    for (var i = 0; i < tiles.length; i++) {
      var b = tiles[i], g = b.querySelector(".g");
      if (!g || g.getAttribute("data-mzos")) continue;
      var app = b.getAttribute("data-app") || "";
      var key = PHONE_TILE[app] || app;
      g.setAttribute("data-mzos", "1");
      g.classList.add("mzos-tile");
      g.innerHTML = '<img class="pmos-ico" src="' + esc(iconSrc(key, "", b.getAttribute("aria-label") || app)) + '" alt="" draggable="false">';
    }
  }
  /* The new wallet replaces the legacy phone wallet panel: fill the slot right away. */
  /* The phone is the menu: the old full-screen pause menu never shows during play; every path opens the phone. */
  function redirectPause() {
    var pz = $("pause");
    if (!pz || pz.classList.contains("hidden") || pz.closest("#mz-pm")) return;
    if (document.body.classList.contains("mz45-split")) return;
    var pm = PM();
    if (!pm || !inPlay()) return;
    pz.classList.add("hidden");
    window.__mzPauseRedirected = 1;
    if (!pm.isOpen()) { try { pm.open(); } catch (e) {} }
  }
  function hookMenuKeys() {
    if (hookMenuKeys.done) return; hookMenuKeys.done = 1;
    document.addEventListener("click", function (e) {
      var t = e.target && e.target.closest && e.target.closest("#b-h29menu");
      if (!t) return;
      var pm = PM(); if (!pm || !inPlay()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (pm.isOpen()) { pm.close(); return; }
      try { if (window.__game && typeof window.__game.pauseOpen === "function") { window.__game.pauseOpen(); redirectPause(); if (pm.isOpen()) return; } } catch (e2) {}
      pm.open();
    }, true);
  }
  /* Lock screen with the wallpaper: shown when the phone wakes after a while; any tap, key or button unlocks. */
  var lockWas = false, lockClosedAt = 0, lockSeen = false;
  function lockTick() {
    var pm = PM(); var open = !!(pm && pm.isOpen());
    if (open && !lockWas && (!lockSeen || Date.now() - lockClosedAt > 300000)) showLock();
    if (!open && lockWas) lockClosedAt = Date.now();
    lockWas = open;
  }
  function showLock() {
    var bez = document.querySelector("#mz-pm .pm-bezel");
    if (!bez || bez.querySelector(".pmos-lock")) return;
    lockSeen = true;
    var d = new Date(), tz = {};
    var t = "", dt = "";
    try { t = d.toLocaleTimeString("en-US", Object.assign({ hour: "numeric", minute: "2-digit" }, tz)).replace(/\s?[AP]M$/, ""); dt = d.toLocaleDateString("en-US", Object.assign({ weekday: "long", month: "long", day: "numeric" }, tz)); } catch (e) {}
    var el = document.createElement("div");
    el.className = "pmos-lock"; el.setAttribute("data-mz-info-done", "1");
    el.innerHTML = '<div class="lk-time">' + esc(t) + '</div><div class="lk-date">' + esc(dt) + '</div><div class="lk-hint">Tap or press any button to open</div>';
    bez.appendChild(el);
    var gone = false;
    function off(e) {
      if (gone) return; gone = true;
      if (e && e.type === "click") { e.preventDefault(); e.stopPropagation(); }
      el.classList.add("out"); setTimeout(function () { el.remove(); }, 260);
      window.removeEventListener("keydown", off, true);
    }
    el.addEventListener("click", off);
    el.addEventListener("touchstart", off, { passive: true });
    window.addEventListener("keydown", off, true);
    setTimeout(off, 2400);
  }
  /* The in-game phone hosted inside the phone menu never sits on its old lock screen (the phone has its own). */
  function unlockHosted() {
    var ph = $("mz-phone");
    if (!ph || !ph.classList.contains("lock-on") || !ph.closest("#mz-pm")) return;
    try { if (window.__phone && typeof window.__phone.unlock === "function") window.__phone.unlock(); } catch (e) {}
  }
  /* ---------- Messages, Calls and Chat: native phone screens. Only Story Mode contacts and @astrobear589.com mail. ---------- */
  var comms = { kind: "", sub: null, call: null };
  var STORY_IDS = { nova: 1, vega: 1, banker: 1 };
  function abMail(x) { return /@astrobear589\.com\s*$/i.test(String(x || "")); }
  function okContact(c) { return !!c && (STORY_IDS[c.id] || c.typ === "story" || abMail(c.id) || abMail(c.email)); }
  function tfmt(t) { try { return new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } }
  function avatar(name, id) {
    if (abMail(id)) return '<span class="cm-av ab"><img src="mz-emblem.webp" alt=""></span>';
    var l = String(name || "?").replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase();
    return '<span class="cm-av" style="--h:' + hue(id || name) + '">' + esc(l || "?") + "</span>";
  }
  function commsRender(kind, sub) {
    var body = document.querySelector("#mz-pm .pm-body");
    if (!body) return;
    comms.kind = kind; comms.sub = sub || null;
    var ph = window.__phone || {}, html = "";
    if (kind === "calls") {
      if (comms.call) {
        html = '<div class="cm-call">' + avatar(comms.call.name, comms.call.id) + "<h3>" + esc(comms.call.name) + '</h3><p class="cm-mut">Calling</p><button type="button" class="cm-hang" data-cm="hang">Hang up</button><p class="cm-mut cm-small">Words always show on screen. Voice follows your game speech setting.</p></div>';
      } else {
        var cs = []; try { cs = (ph.contacts ? ph.contacts() : []).filter(okContact); } catch (e) {}
        html = '<p class="cm-sub">Story Mode contacts and the Astro Bear team.</p><div class="cm-list">' +
          (cs.map(function (c) { return '<div class="cm-row">' + avatar(c.name, c.id) + '<div class="cm-txt"><b>' + esc(c.name) + "</b><span>" + esc(c.role || c.blurb || "Contact") + '</span></div><button type="button" class="cm-btn" data-cm="call" data-id="' + esc(c.id) + '">Call</button></div>'; }).join("") ||
          '<div class="cm-empty">No contacts yet. Story Mode adds them as you meet people.</div>') + "</div>";
      }
    } else {
      var th = []; try { th = (ph.threads ? ph.threads() : []) || []; } catch (e) {}
      th = th.filter(function (c) { return kind === "chat" ? (c.kind === "group" || c.kind === "planet") : (c.kind !== "group" && c.kind !== "planet"); });
      if (sub) {
        var c = null; for (var i = 0; i < th.length; i++) if (th[i].id === sub) c = th[i];
        var msgs = (c && c.msgs) || [];
        try { if (ph.chat && ph.chat.read) ph.chat.read(sub); } catch (e) {}
        html = '<div class="cm-thread"><div class="cm-msgs">' + (msgs.map(function (m) {
          var me = m.from && m.from.typ === "player";
          return '<div class="cm-bub' + (me ? " me" : "") + '">' + (me ? "" : '<span class="cm-who">' + esc(m.from && m.from.name || "") + "</span>") + esc(m.body) + '<span class="cm-t">' + esc(tfmt(m.t)) + "</span></div>";
        }).join("") || '<div class="cm-empty">No messages yet.</div>') + '</div><div class="cm-comp"><input class="cm-in" maxlength="500" autocomplete="off" placeholder="Message"><button type="button" class="cm-send" data-cm="send" aria-label="Send">Send</button></div><p class="cm-mut cm-small">Never paste a seed or a secret here.</p></div>';
      } else {
        html = '<p class="cm-sub">' + (kind === "chat" ? "Crew chats from Story Mode." : "Story Mode messages and mail from the Astro Bear team.") + '</p><div class="cm-list">' +
          (th.map(function (c) {
            var last = (c.msgs || [])[c.msgs.length - 1], firstIn = (c.msgs || []).filter(function (m) { return m.from && m.from.typ !== "player"; })[0];
            if ((!c.title || c.title === "Chat" || /^(dm|mail):/.test(c.title)) && firstIn) c = Object.assign({}, c, { title: firstIn.from.name + (abMail(firstIn.from.id) ? " \u00b7 " + firstIn.from.id : "") });
            var other = (c.members || []).filter(function (x) { return !/^(me|player)/.test(x); })[0] || c.id;
            return '<button type="button" class="cm-row" data-cm="open" data-id="' + esc(c.id) + '">' + avatar(c.title, last && last.from && last.from.id || other) + '<div class="cm-txt"><b>' + esc(c.title || "Chat") + "</b><span>" + esc(last ? String(last.body).slice(0, 70) : "No messages yet") + '</span></div><div class="cm-meta">' + esc(last ? tfmt(last.t) : "") + (c.unread ? '<i class="cm-badge">' + (c.unread | 0) + "</i>" : "") + "</div></button>";
          }).join("") || '<div class="cm-empty">' + (kind === "chat" ? "No crew chats yet." : "No messages yet. Story Mode and the Astro Bear team will reach you here.") + "</div>") + "</div>";
      }
    }
    body.innerHTML = '<div class="pmos-comms" data-mz-info-done="1">' + html + "</div>";
    var root = body.firstChild;
    var ms = root.querySelector(".cm-msgs"); if (ms) ms.scrollTop = ms.scrollHeight;
    root.addEventListener("click", function (e) {
      var t = e.target.closest("[data-cm]"); if (!t) return;
      e.preventDefault(); e.stopPropagation();
      var a = t.getAttribute("data-cm"), id = t.getAttribute("data-id");
      if (a === "open") commsRender(kind, id);
      else if (a === "call") { var who = null; try { who = (ph.contacts() || []).filter(function (c) { return c.id === id; })[0]; } catch (e2) {} comms.call = { id: id, name: who ? who.name : id }; try { ph.call(id); } catch (e3) {} try { var mp = $("mz-phone"); if (mp && !mp.closest("#mz-pm")) mp.classList.add("hidden"); } catch (e4) {} commsRender("calls"); }
      else if (a === "hang") { comms.call = null; try { ph.hangup(); } catch (e5) {} commsRender("calls"); }
      else if (a === "send") sendMsg();
    });
    var inp = root.querySelector(".cm-in");
    if (inp) inp.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); sendMsg(); } });
    function sendMsg() {
      var v = (inp && inp.value || "").trim(); if (!v || !comms.sub) return;
      try { if (ph.chat && ph.chat.send) ph.chat.send({ ch: comms.sub, kind: "dm", body: v }); } catch (e) {}
      commsRender(kind, comms.sub);
      setTimeout(function () { if (comms.kind === kind && comms.sub && document.querySelector("#mz-pm .pmos-comms")) commsRender(kind, comms.sub); }, 2600);
    }
  }
  function fillWalletSlot() {
    var slot = document.querySelector("#mz-phone .mz-pw-slot");
    if (!slot || document.querySelector("#mz-phone #mz-pw")) return;
    var now = Date.now();
    if (fillWalletSlot._t && now - fillWalletSlot._t < 1500) return;
    fillWalletSlot._t = now;
    try { if (window.MZ_PHONE_WALLET) window.MZ_PHONE_WALLET.open({ keep: 1 }); } catch (e) {}
  }
  /* Quiet play: ambient bottom toasts about markets, economies, planet chatter and filler are muted.
     Toasts that answer something the player just did (within 2.5 s of an input) still show. */
  var lastInput = 0, muted = [];
  ["keydown", "pointerdown", "touchstart", "wheel"].forEach(function (ev) { window.addEventListener(ev, function () { lastInput = Date.now(); }, true); });
  function padInput() {
    try {
      var pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (var i = 0; i < pads.length; i++) { var g = pads[i]; if (!g) continue; for (var b = 0; b < g.buttons.length; b++) if (g.buttons[b] && g.buttons[b].pressed) { lastInput = Date.now(); return; } }
    } catch (e) {}
  }
  var NOISE = /(market|econom|exchange|prices?\b|headline|\bnews\b|ticker|booming|sliding|is steady|is heated|tides are moving|is quiet|under pressure|own market|play tokens only|planet music|supply rates|borrow rates|utilization|bank run|whale|stablecoin|inflation|trade route|weekly reward|rates are|shops are wary|merchants|vault shares|kept moving while you were away)/i;
  function quietToast() {
    var t = $("toast");
    if (!t || t.classList.contains("hidden")) { if (t) quietToast._last = ""; return; }
    var s = (t.textContent || "").trim();
    if (!s || s === quietToast._last) return;
    quietToast._last = s;
    if (NOISE.test(s) && Date.now() - lastInput > 2500) {
      t.classList.add("hidden");
      muted.push({ at: Date.now(), text: s.slice(0, 120) });
      if (muted.length > 40) muted.shift();
    }
  }
  function hookToast() {
    var t = $("toast");
    if (!t || t._mzosQuiet) return;
    t._mzosQuiet = 1;
    try { new MutationObserver(quietToast).observe(t, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["class"] }); } catch (e) {}
  }
  function stripBanners() {
    var b = document.querySelectorAll("#mz-phone .banners .banner, #mz-pm .banners .banner");
    for (var i = 0; i < b.length; i++) b[i].remove();
  }

  /* ---------- title: Continue and Multiplayer look active ---------- */
  function fixTitle() {
    var c = $("tt-continue");
    if (c && (c.disabled || c.classList.contains("dim") || c.getAttribute("aria-disabled") === "true")) {
      c.disabled = false;
      c.setAttribute("aria-disabled", "false");
      c.classList.remove("dim");
      c.setAttribute("data-mzos-lit", "1");
    }
    var m = $("mz45-mpbtn");
    if (m && (m.disabled || m.classList.contains("dim"))) { m.classList.remove("dim"); m.disabled = false; }
  }
  window.addEventListener("click", function (e) {
    var c = e.target && e.target.closest && e.target.closest("#tt-continue");
    if (!c) return;
    var note = $("tt-cont-note");
    var noSave = note && /^No save on this device/i.test(note.textContent || "") && !window.__mz44inSession;
    if (!noSave) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    note.classList.remove("mzos-flash"); void note.offsetWidth; note.classList.add("mzos-flash");
    var n = $("tt-new");
    if (n) try { n.focus({ preventScroll: true }); } catch (er) {}
  }, true);


  /* ---------- phone layouts: Landscape (default on wide screens), Tall, Compact (kept for embedded hosts) ---------- */
  var LAYOUT_KEY = "mz.phone.layout", LAYOUTS = { auto: 1, landscape: 1, tall: 1, compact: 1 };
  function urlLayout() {
    try { var m = /[?&]phone=(landscape|tall|compact)(?:&|$)/i.exec(location.search || ""); return m ? m[1].toLowerCase() : ""; } catch (e) { return ""; }
  }
  function layoutPref() {
    var u = urlLayout(); if (u) return u;
    try { var v = localStorage.getItem(LAYOUT_KEY) || ""; if (LAYOUTS[v]) return v; } catch (e) {}
    return "auto";
  }
  function layoutNow() {
    if (window.__mzEmbed && !urlLayout()) return "compact"; /* embedded hosts: upright Compact */
    var p = layoutPref(), wide = window.innerWidth > window.innerHeight || !!(document.body && document.body.classList.contains("forced"));
    if (p === "compact") return "compact";
    if (p === "tall") return "tall";
    return wide ? "landscape" : "tall";
  }
  function setLayout(v) {
    if (!LAYOUTS[v]) return false;
    try { if (v === "auto") localStorage.removeItem(LAYOUT_KEY); else localStorage.setItem(LAYOUT_KEY, v); } catch (e) {}
    applyLayout(); paintLayoutPickers(); return true;
  }
  /* hosted canvases (Map and others) size themselves on resize; nudge them once the app sits in the phone */
  function kickResize() {
    [80, 450, 1100].forEach(function (ms) { setTimeout(function () { try { window.dispatchEvent(new Event("resize")); } catch (e) {} }, ms); });
  }
  function applyLayout() {
    var el = $("mz-pm"); if (!el) return;
    var l = layoutNow();
    if (el.getAttribute("data-pml") !== l) { el.setAttribute("data-pml", l); if (os.app) kickResize(); }
    /* Compact on a portrait screen stays upright: the game turns its stage sideways there, so the phone sits outside it */
    var wantOut = l === "compact" && document.body && document.body.classList.contains("forced");
    if (wantOut && el.parentElement !== document.documentElement) {
      if (!os.pmHome) os.pmHome = el.parentElement;
      document.documentElement.appendChild(el); el.setAttribute("data-upright", "1"); kickResize();
    } else if (!wantOut && os.pmHome && el.parentElement === document.documentElement) {
      try { os.pmHome.appendChild(el); } catch (e) {}
      el.removeAttribute("data-upright"); os.pmHome = null; kickResize();
    }
    try { var ht = /[?&]phonetop=(\d{1,3})(?:&|$)/.exec(location.search || ""); if (ht && el.getAttribute("data-hosttop") !== ht[1]) { el.setAttribute("data-hosttop", ht[1]); el.style.setProperty("--mz-host-top", (+ht[1]) + "px"); } } catch (e) {}
  }
  var LAYOUT_LABELS = [["auto", "Landscape", "Fills a wide screen, more icons per row"], ["tall", "Tall", "A standing phone in the middle"], ["compact", "Compact", "Small phone window for embedded screens"]];
  function layoutPickerHtml() {
    var cur = layoutPref(); if (cur === "landscape") cur = "auto";
    var locked = !!urlLayout();
    return '<div class="pmos-lay-h"><b>Phone layout</b><span>' + (locked ? "Set by the link that opened the game" : "Saved with your progress") + '</span></div><div class="pmos-seg" role="radiogroup" aria-label="Phone layout">' +
      LAYOUT_LABELS.map(function (o) {
        return '<button type="button" role="radio" aria-checked="' + (cur === o[0]) + '" class="' + (cur === o[0] ? "on" : "") + '" data-pml-set="' + o[0] + '"' + (locked ? " disabled" : "") + ' title="' + o[2] + '">' + o[1] + "</button>";
      }).join("") + "</div>";
  }
  function paintLayoutPickers() {
    var html = layoutPickerHtml();
    [].forEach.call(document.querySelectorAll(".pmos-layout"), function (box) { if (box.getAttribute("data-h") !== html) { box.innerHTML = html; box.setAttribute("data-h", html); } });
  }
  function injectLayoutPicker() {
    var cc = document.querySelector("#mz-pm .pm-body #credits .credits-card") || document.querySelector("#mz-pm .pm-body #credits");
    var spots = [cc, document.querySelector("#mz-pm .pm-menuapp")];
    spots.forEach(function (host) {
      if (!host || host.querySelector(":scope > .pmos-layout")) return;
      var box = document.createElement("div"); box.className = "pmos-layout";
      var h = host.querySelector(":scope > h2");
      if (h && h.nextSibling) host.insertBefore(box, h.nextSibling); else host.insertBefore(box, host.firstChild);
    });
    paintLayoutPickers();
  }
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest && e.target.closest("[data-pml-set]");
    if (!b || b.disabled) return;
    e.preventDefault(); e.stopPropagation();
    setLayout(b.getAttribute("data-pml-set"));
  }, true);
  window.addEventListener("resize", applyLayout);

  /* ---------- watcher ---------- */
  /* title screen: the Play on Xbox badge lives in the game's start panel, which sits under the title layer; lift it out while the title shows */
  function xbBadge() {
    try {
      var on = document.body.classList.contains("mz-title-on");
      if (on) {
        var st = $("mz-pad-stack-start"), b = st && st.querySelector("#xb-badge");
        if (b && !document.querySelector("body > #xb-badge[data-mz-xb]")) { os.xbHome = st; os.xbNext = b.nextSibling; document.body.appendChild(b); b.setAttribute("data-mz-xb", "1"); }
      } else {
        var b2 = document.querySelector("body > #xb-badge[data-mz-xb]");
        if (b2 && os.xbHome) { try { os.xbHome.insertBefore(b2, os.xbNext && os.xbNext.parentNode === os.xbHome ? os.xbNext : os.xbHome.firstChild); } catch (e) { os.xbHome.appendChild(b2); } b2.removeAttribute("data-mz-xb"); }
      }
    } catch (e) {}
  }
  function tick() {
    var pm = PM();
    ensureGesture();
    if (pm && pm.isOpen()) {
      var page = pm.page(), app = pm.app() || "";
      if (page === "app" && app) {
        if (app !== os.app) { touchRecent(app); kickResize(); }
        styleAppbar(app);
      } else {
        var el = $("mz-pm"); if (el) el.removeAttribute("data-pmapp");
      }
      os.app = page === "app" ? app : "";
      os.page = page;
    } else {
      if (os.sw) closeSwitcher(false);
      os.app = ""; os.page = "";
    }
    redirectOutsideMenus();
    paintPhoneTiles();
    padInput();
    hookToast();
    quietToast();
    redirectPause(); hookMenuKeys(); lockTick(); unlockHosted(); fillWalletSlot(); applyLayout(); injectLayoutPicker(); xbBadge();
    fixTitle();
    stripBanners();
  }
  function boot() {
    tick();
    setInterval(tick, 250);
    try {
      var t = 0;
      new MutationObserver(function () {
        if (t) return;
        t = setTimeout(function () { t = 0; tick(); }, 40);
      }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden", "disabled"] });
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.MZ_PHONE_OS = { muted: function () { return muted.slice(); },
    comms: function (k) { comms.sub = null; commsRender(k); return true; },
    build: BUILD,
    capturing: function () { return !!os.sw; },
    back: function () {
      if (os.sw) { closeSwitcher(true); return true; }
      if (comms.sub && document.querySelector("#mz-pm .pmos-comms")) { commsRender(comms.kind, null); return true; }
      var pm = PM();
      if (pm && pm.page() === "app") {
        if (pm.app() === "wallet") {
          if (walletBack()) return true;
          /* Wallet home: one step back to the phone home. */
          try { pm.goHome(); return true; } catch (e) {}
        }
      }
      return false;
    },
    openSwitcher: openSwitcher,
    closeSwitcher: closeSwitcher,
    switcherOpen: function () { return !!os.sw; },
    recents: function () { return os.recents.slice(); },
    iconSrc: iconSrc,
    layout: function () { return layoutNow(); },
    layoutPref: function () { return layoutPref(); },
    setLayout: setLayout
  };
})();
