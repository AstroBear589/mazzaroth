/* Mazzaroth phone menu (preview). The pause / game menu is the in-game phone.
   Reuses Day 4 wallet (MZ_DAY4) when present. Testnet only.
   No em or en dashes in player-facing copy. */
(function () {
  "use strict";

  var BUILD = "032d39h";
  var COLS = 4;
  var PER = 16;
  var LEGAL = "Preview. XRPL Testnet only. TestXRP has no real money value.";
  var LEGAL_MORE = "<p>This preview runs on the XRPL Testnet. TestXRP, test Stardust, and testnet NFTs have no real money value and are not for sale here. The game does not ask for a seed and does not send funds on its own.</p><p>Chat house rules. Be kind. Do not share personal information such as a real name, phone number, address or school. Do not harass anyone. Voice is never recorded.</p><p>Prizes are in-game only. Nothing in this preview is a financial offer. NASA or ESA imagery does not mean NASA or ESA endorse this game.</p>";

  var state = {
    open: false,
    page: "home",
    stack: ["home"],
    app: null,
    focus: 0,
    leaf: 0,
    hold: 0,
    parked: [],
    pop: false,
    ready: false,
    pulls: []
  };

  var HOST_IDS = [
    "credits","quests","quest","wallet","radio","smap","arcade","story","look",
    "ledger","lore","mzp","mz-full","mz-org","mz-dex","mz-lend","mz-d4-panel",
    "lw-panel","lw-sky","xb29","mz44-modepick","mz-phone","mz-econ","mz-econ-live",
    "mz-tax-ui","mz-tax-dlg","mz-music","mz-petab","mz45-house","mz45-petpick",
    "mz-ctl-save","kbd-guide","dguide","mz-sky","ex-story","mz-storypick",
    /* mz-os hook */ "mzs","mz-land","ex-book","ex-emote","petpick","sign-pick","ew-atlas","pathpick","idle-ui","idle-pick","mz-lab"
  ];

  var SKIP_HOST = {
    "start":1,"rotate":1,"mz-title":1,"mz44-load":1,"loader":1,"hud":1,"app":1,
    "b-h29menu":1,"h29menu":1,"mz-pm":1,"pause":1
  };

  function g(){ return window.__game || {}; }
  function $(id){ return document.getElementById(id); }
  function dashFree(s){ return !/[\u2013\u2014]/.test(String(s || "")); }
  function esc(s){
    return String(s || "").replace(/[&<>"]/g, function (c) {
      return ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c];
    });
  }
  function norm(s){
    return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
  }
  function vis(el){
    if (!el || el.hidden || el.classList.contains("hidden")) return false;
    var cs = window.getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.02;
  }
  /* Open panels must be hosted even if our off-screen CSS has set opacity to 0. */
  function isOpenPanel(el){
    if (!el || SKIP_HOST[el.id]) return false;
    if (el.closest && el.closest("#mz-pm")) return false;
    if (el.hidden && !el.classList.contains("hidden") && el.id !== "pause" && !PZ_STRAY[el.id] && window.getComputedStyle(el).display !== "none") el.hidden = false;
    if (el.hidden) return false;
    /* Day 4 and similar panels use the hidden property. A leftover .hidden class from our last close must not hide a panel that was just reopened. */
    if (el.id === "mz-d4-panel" && !el.hidden) {
      el.classList.remove("hidden");
      return true;
    }
    if (el.classList.contains("hidden")) return false;
    if (el.classList.contains("on")) return true;
    if (el.classList.contains("overlay") || el.getAttribute("role") === "dialog") return true;
    if (HOST_IDS.indexOf(el.id) >= 0) return true;
    return vis(el);
  }

  function flagStarted(v){
    if (typeof v === "function") {
      try { return !!v(); } catch (e) { return false; }
    }
    return !!v;
  }

  function elVisible(el){
    if (!el || el.hidden || el.classList.contains("hidden")) return false;
    try {
      var st = window.getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) <= 0.05) return false;
      var r = el.getBoundingClientRect();
      return r.width > 2 && r.height > 2;
    } catch (e) { return false; }
  }

  function isLoadingScreen(){
    var load = $("mz44-load");
    if (load && load.classList.contains("on")) return true;
    var b = document.body;
    if (b && b.classList.contains("mz45-loading")) return true;
    var loader = $("loader");
    if (loader && !loader.classList.contains("gone") && !loader.classList.contains("hidden")) {
      try {
        var ls = window.getComputedStyle(loader);
        if (ls.display !== "none" && ls.visibility !== "hidden" && Number(ls.opacity) > 0.05) return true;
      } catch (eL) {}
    }
    return false;
  }

  function titleShowing(){
    var b = document.body;
    if (!b) return false;
    if (!b.classList.contains("mz-title-on") && !b.classList.contains("tt-settings")) return false;
    var t = $("mz-title");
    if (!t) return true;
    return elVisible(t);
  }

  function pregameShowing(){
    var ids = ["start","look","signpick","pathpick","mz-gfxpick","identity","mz-newconfirm"];
    var i, el;
    for (i = 0; i < ids.length; i++) {
      el = $(ids[i]);
      if (elVisible(el)) return true;
    }
    return false;
  }

  /* Title, visible path/look/sign overlays, and loading are not play.
     Leftover mz-title-flow, mz-onb, or mz-pregame after Continue must not
     block play. title.js adds mz-title-flow, and start() does not always clear it.
     Menus stay "in play" so HUDs return as soon as the menu closes. */
  function isBlockedScreen(){
    if (titleShowing()) return true;
    if (isLoadingScreen()) return true;
    if (pregameShowing()) return true;
    return false;
  }

  function playFlagOn(){
    try { if (typeof d !== "undefined" && d && d.started) return true; } catch (e0) {}
    try { if (flagStarted(g().started)) return true; } catch (e1) {}
    try {
      var why = g().hudWhy;
      if (typeof why === "function") {
        var w = why();
        if (w && w.started) return true;
      }
    } catch (e1b) {}
    try {
      var ship = window.__mzShip;
      if (ship && flagStarted(ship.started)) return true;
    } catch (e2) {}
    var b = document.body;
    if (b && (b.classList.contains("mz44-play") || b.classList.contains("mz44-hud") ||
        b.classList.contains("on-foot") || b.classList.contains("v29hud") ||
        b.classList.contains("mz45-split"))) return true;
    /* Class only. Do not use computed style: a hide rule on #hud would
       deadlock if we required a visible HUD before setting body.mz-inplay. */
    var hud = $("hud");
    if (hud && !hud.classList.contains("hidden")) return true;
    return false;
  }

  /* mz-hud-restore isInPlay / mz-hud-restore play detection */
  /* mz-hud-lock: once the game has started, leftover #look / #start from Continue
     must not keep isBlockedScreen true, or the HUDs stay hidden. */
  function isInPlay(){
    if (titleShowing()) return false;
    if (isLoadingScreen()) return false;
    return playFlagOn();
  }

  function hideLeftoverPregame(){
    var ids = ["start","look","signpick","pathpick","mz-gfxpick","identity","mz-newconfirm","mz-footnext","mz44-back-float"];
    var i, el;
    for (i = 0; i < ids.length; i++) {
      el = $(ids[i]);
      if (!el) continue;
      if (elVisible(el) || !el.classList.contains("hidden")) {
        el.classList.add("hidden");
        el.style.setProperty("display", "none", "important");
      }
    }
    try { document.body.classList.remove("looking", "sp-on", "modal-on", "dlg", "mz-footnext-on", "mz-ui-busy", "mz-fullmenu-on", "mz-ovl-open"); } catch (eH) {}
  }

  function syncPlayClass(){
    var on = isInPlay();
    var b = document.body;
    if (!b) return on;
    b.classList.toggle("mz-inplay", on);
    b.classList.toggle("mz-hud-block", !on && (titleShowing() || isLoadingScreen() || (!playFlagOn() && pregameShowing())));
    var load = $("mz44-load");
    b.classList.toggle("mz-loading", !!(load && load.classList.contains("on")));
    if (on) {
      /* Clear leftover flow classes so title-flow hide rules unhide the HUD. */
      b.classList.remove("mz-title-flow", "mz-onb", "mz-pregame", "path-pending", "pp-on");
      hideLeftoverPregame();
      var hud = $("hud");
      if (hud) hud.classList.remove("hidden");
      var nav = $("navhud");
      if (nav) nav.classList.remove("hidden");
      stylePhoneBtn();
    } else if (state.open) closeMenu(true);
    return on;
  }

  /* mz-hud-lock: keep the original hamburger. Do not replace it with a phone icon. */
  var BTN_GLYPH = "\u2630";

  function stylePhoneBtn(){
    var btn = $("b-h29menu");
    if (!btn || btn._mzPmStyling) return;
    btn._mzPmStyling = true;
    try {
      var ic = btn.querySelector(".mz-pm-btn-ic");
      if (ic && ic.parentNode) ic.parentNode.removeChild(ic);
      if (btn.dataset.mzPmIcon) delete btn.dataset.mzPmIcon;
      var text = (btn.textContent || "").replace(/\s+/g, "");
      if (!text) btn.textContent = BTN_GLYPH;
      if (btn.classList.contains("touch-only")) btn.classList.remove("touch-only");
    } finally {
      btn._mzPmStyling = false;
    }
  }

  function watchPhoneBtn(){
    stylePhoneBtn();
    var btn = $("b-h29menu");
    if (!btn || btn._mzPmObs) return;
    var mo = new MutationObserver(function () {
      if (btn._mzPmStyling) return;
      stylePhoneBtn();
    });
    mo.observe(btn, { childList: true, characterData: true, subtree: true });
    btn._mzPmObs = mo;
  }

  function ico(id, a, b, inner){
    return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="pg-'+id+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient></defs><rect width="64" height="64" rx="14" fill="url(#pg-'+id+')"/>'+inner+"</svg>";
  }
  var ICONS = {
    resume: ico("resume","#0d3b2a","#166a3a",'<path d="M26 18l22 14-22 14V18z" fill="#F5B800"/><circle cx="32" cy="32" r="22" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="2"/>'),
    map: ico("map","#0a2a4a","#123a6a",'<circle cx="32" cy="32" r="16" fill="none" stroke="#7ad0ff" stroke-width="2"/><ellipse cx="32" cy="32" rx="8" ry="16" fill="none" stroke="#21E46B" stroke-width="1.5"/><path d="M16 32h32M32 16c6 6 6 26 0 32M32 16c-6 6-6 26 0 32" fill="none" stroke="#ffd36b" stroke-width="1.4"/><circle cx="44" cy="20" r="2" fill="#F5B800"/>'),
    wallet: ico("wallet","#2a1848","#3a1460",'<rect x="14" y="22" width="36" height="24" rx="4" fill="#1a1030" stroke="#F5B800" stroke-width="2"/><path d="M14 28h36" stroke="#21E46B" stroke-width="2"/><circle cx="42" cy="38" r="3.2" fill="#F5B800"/><path d="M20 18h18c2 0 4 1.4 4 4v2H20z" fill="#7ad0ff"/>'),
    markets: ico("markets","#102010","#1a3a18",'<path d="M16 46h32" stroke="#bfe9ff" stroke-width="1.6"/><path d="M20 40V30M28 40V18M36 40V26M44 40V22" stroke="#21E46B" stroke-width="3" stroke-linecap="round"/><path d="M20 22l8-8 8 6 8-10" fill="none" stroke="#F5B800" stroke-width="1.8"/><circle cx="44" cy="10" r="2" fill="#F5B800"/>'),
    search: ico("search","#142038","#1c3058",'<circle cx="28" cy="28" r="11" fill="none" stroke="#7ad0ff" stroke-width="2.4"/><path d="M36 36l12 12" stroke="#F5B800" stroke-width="3" stroke-linecap="round"/><circle cx="28" cy="28" r="4" fill="#21E46B"/>'),
    settings: ico("settings","#201830","#302048",'<circle cx="32" cy="32" r="8" fill="none" stroke="#ffd36b" stroke-width="2.4"/><path d="M32 12v6M32 46v6M12 32h6M46 32h6M18 18l4 4M42 42l4 4M18 46l4-4M42 22l4-4" stroke="#7ad0ff" stroke-width="2.2" stroke-linecap="round"/><circle cx="32" cy="32" r="3" fill="#21E46B"/>'),
    controls: ico("controls","#1a1028","#2a1838",'<rect x="14" y="22" width="16" height="16" rx="3" fill="none" stroke="#7ad0ff" stroke-width="2"/><path d="M22 25v10M17 32h10" stroke="#F5B800" stroke-width="2"/><circle cx="42" cy="26" r="3.2" fill="#e14b4b"/><circle cx="48" cy="34" r="3.2" fill="#21E46B"/><circle cx="36" cy="34" r="3.2" fill="#3b82f6"/><circle cx="42" cy="42" r="3.2" fill="#F5B800"/>'),
    save: ico("save","#14283a","#1c3a50",'<path d="M20 14h20l10 10v26H20V14z" fill="none" stroke="#7ad0ff" stroke-width="2"/><rect x="24" y="14" width="12" height="10" fill="#F5B800"/><rect x="24" y="32" width="16" height="14" rx="2" fill="#21E46B"/>'),
    quests: ico("quests","#2a2010","#3a3018",'<path d="M20 14h24v36l-12-6-12 6V14z" fill="#1a1030" stroke="#F5B800" stroke-width="2"/><path d="M26 26h12M26 34h12" stroke="#7ad0ff" stroke-width="2"/>'),
    lore: ico("lore","#1a1830","#282448",'<path d="M16 18c8 0 12 4 16 4s8-4 16-4v30c-8 0-12 4-16 4s-8-4-16-4V18z" fill="none" stroke="#ffd36b" stroke-width="2"/><path d="M32 22v30" stroke="#21E46B" stroke-width="1.6"/>'),
    legends: ico("legends","#241018","#3a1820",'<rect x="14" y="16" width="22" height="28" rx="2" fill="#1a1030" stroke="#F5B800" stroke-width="2"/><rect x="28" y="22" width="22" height="28" rx="2" fill="#2a1840" stroke="#7ad0ff" stroke-width="2"/><path d="M34 30h10M34 36h8" stroke="#21E46B" stroke-width="1.8"/>'),
    stand: ico("stand","#201010","#381818",'<path d="M16 46h32L42 22H22z" fill="#1a1030" stroke="#F5B800" stroke-width="2"/><rect x="26" y="14" width="12" height="10" fill="#7ad0ff"/><circle cx="32" cy="34" r="4" fill="#21E46B"/>'),
    manual: ico("manual","#102028","#183040",'<rect x="16" y="14" width="32" height="38" rx="3" fill="#0c1520" stroke="#7ad0ff" stroke-width="2"/><path d="M24 24h16M24 32h16M24 40h10" stroke="#ffd36b" stroke-width="2"/><path d="M44 44l6 8-8-3" fill="#F5B800"/>'),
    radio: ico("radio","#101828","#182438",'<circle cx="32" cy="34" r="10" fill="none" stroke="#7ad0ff" stroke-width="2"/><circle cx="32" cy="34" r="4" fill="#F5B800"/><path d="M32 14v8M20 22c6-6 18-6 24 0M16 16c10-9 22-9 32 0" fill="none" stroke="#21E46B" stroke-width="1.8"/>'),
    music: ico("music","#181028","#281840",'<path d="M28 18v22a6 6 0 1 1-3-5V24l16-4v16a6 6 0 1 1-3-5V18z" fill="#F5B800"/><path d="M14 48c6-6 30-6 36 0" fill="none" stroke="#7ad0ff" stroke-width="1.6"/>'),
    pets: ico("pets","#2a2018","#3a2a1c",'<circle cx="24" cy="24" r="6" fill="#F5B800"/><circle cx="40" cy="24" r="6" fill="#F5B800"/><ellipse cx="32" cy="38" rx="14" ry="12" fill="#ffd36b"/><circle cx="27" cy="36" r="2" fill="#1a1030"/><circle cx="37" cy="36" r="2" fill="#1a1030"/>'),
    gym: ico("gym","#141414","#242018",'<path d="M12 32h6l4-8 8 20 6-16 4 8h8" fill="none" stroke="#21E46B" stroke-width="2.4" stroke-linejoin="round"/><circle cx="14" cy="32" r="4" fill="#F5B800"/><circle cx="50" cy="32" r="4" fill="#F5B800"/>'),
    house: ico("house","#102418","#183820",'<path d="M12 32l20-16 20 16v18H12V32z" fill="#1a1030" stroke="#21E46B" stroke-width="2"/><rect x="28" y="34" width="8" height="16" fill="#F5B800"/><circle cx="48" cy="18" r="4" fill="#7ad0ff"/>'),
    taxes: ico("taxes","#1c1828","#2a2438",'<path d="M16 36l16-16 16 16M20 36h24v12H20z" fill="none" stroke="#ffd36b" stroke-width="2"/><path d="M32 20v28M24 44h16" stroke="#7ad0ff" stroke-width="1.8"/>'),
    bug: ico("bug","#1a1020","#2a1830",'<ellipse cx="32" cy="34" rx="12" ry="14" fill="#2a1848" stroke="#7ad0ff" stroke-width="2"/><circle cx="32" cy="22" r="7" fill="#F5B800"/><path d="M20 28l-8-6M44 28l8-6M20 40l-8 6M44 40l8 6" stroke="#21E46B" stroke-width="2"/>'),
    help: ico("help","#102030","#183048",'<circle cx="32" cy="32" r="20" fill="none" stroke="#7ad0ff" stroke-width="2"/><path d="M24 26c0-6 16-8 16 2 0 6-8 6-8 12" fill="none" stroke="#F5B800" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="46" r="2.2" fill="#F5B800"/>'),
    xbox: ico("xbox","#102010","#1c3018",'<rect x="12" y="28" width="40" height="16" rx="8" fill="#1a1030" stroke="#21E46B" stroke-width="2"/><circle cx="24" cy="36" r="5" fill="none" stroke="#7ad0ff" stroke-width="1.8"/><circle cx="40" cy="32" r="2.2" fill="#e14b4b"/><circle cx="46" cy="36" r="2.2" fill="#3b82f6"/><circle cx="40" cy="40" r="2.2" fill="#F5B800"/>'),
    title: ico("title","#180c1c","#2a1430",'<path d="M18 44V22l14-8 14 8v22" fill="none" stroke="#F5B800" stroke-width="2.2"/><path d="M32 14v30" stroke="#7ad0ff" stroke-width="1.6"/><circle cx="32" cy="44" r="3" fill="#21E46B"/>'),
    weather: ico("weather","#0c1c38","#143060",'<circle cx="28" cy="30" r="14" fill="#1a3058" stroke="#7ad0ff" stroke-width="2"/><path d="M22 28c4 8 12 12 16 6" fill="none" stroke="#21E46B" stroke-width="2"/><path d="M40 18l8-6M44 24l8 0M42 12l4 8" stroke="#F5B800" stroke-width="1.6"/>'),
    livesky: ico("livesky","#080818","#101028",'<path d="M32 12l2.4 8 8 .4-6.2 5 2 8L32 29l-6.2 4.4 2-8-6.2-5 8-.4z" fill="#F5B800"/><circle cx="16" cy="44" r="1.6" fill="#fff"/><circle cx="48" cy="40" r="1.2" fill="#fff"/><circle cx="40" cy="50" r="1.4" fill="#7ad0ff"/>'),
    photo: ico("photo","#1c1c14","#2c2c1c",'<rect x="12" y="22" width="40" height="26" rx="4" fill="#14140c" stroke="#ffd36b" stroke-width="2"/><circle cx="32" cy="35" r="8" fill="none" stroke="#7ad0ff" stroke-width="2"/><rect x="22" y="16" width="10" height="6" fill="#21E46B"/>'),
    share: ico("share","#14201c","#1c3028",'<circle cx="20" cy="32" r="5" fill="#F5B800"/><circle cx="44" cy="20" r="5" fill="#21E46B"/><circle cx="44" cy="44" r="5" fill="#7ad0ff"/><path d="M24 30l16-8M24 34l16 8" stroke="#ffd36b" stroke-width="2"/>'),
    arcade: ico("arcade","#201018","#301020",'<rect x="20" y="14" width="24" height="14" rx="3" fill="#1a1030" stroke="#F5B800" stroke-width="2"/><rect x="16" y="28" width="32" height="22" rx="3" fill="#180c14" stroke="#7ad0ff" stroke-width="2"/><circle cx="28" cy="40" r="3" fill="#21E46B"/><circle cx="38" cy="40" r="3" fill="#e14b4b"/>'),
    privacy: ico("privacy","#101828","#182438",'<path d="M32 12l18 8v14c0 12-8 20-18 24C22 54 14 46 14 34V20z" fill="#101828" stroke="#7ad0ff" stroke-width="2"/><path d="M32 28v10" stroke="#F5B800" stroke-width="2.4" stroke-linecap="round"/><circle cx="32" cy="24" r="2.4" fill="#F5B800"/>'),
    look: ico("look","#201818","#302420",'<circle cx="32" cy="24" r="8" fill="#ffd36b"/><path d="M16 50c2-12 12-16 16-16s14 4 16 16" fill="#1a1030" stroke="#7ad0ff" stroke-width="2"/>'),
    mode: ico("mode","#141428","#202040",'<path d="M16 40c8-16 24-16 32 0" fill="none" stroke="#7ad0ff" stroke-width="2"/><circle cx="24" cy="28" r="4" fill="#F5B800"/><circle cx="40" cy="22" r="3" fill="#21E46B"/><path d="M16 44h32" stroke="#ffd36b" stroke-width="2"/>'),
    calls: ico("calls","#102418","#1c3824",'<rect x="22" y="12" width="20" height="36" rx="4" fill="#0c1c14" stroke="#21E46B" stroke-width="2"/><path d="M26 22c6 8 6 12 12 16" stroke="#F5B800" stroke-width="2" fill="none"/><rect x="29" y="42" width="6" height="2" rx="1" fill="#7ad0ff"/>'),
    messages: ico("messages","#102030","#183048",'<path d="M14 18h36v24H26l-8 8v-8H14V18z" fill="#102030" stroke="#7ad0ff" stroke-width="2"/><path d="M22 28h20M22 34h14" stroke="#F5B800" stroke-width="2"/>'),
    chat: ico("chat","#182010","#283018",'<circle cx="24" cy="30" r="10" fill="#102010" stroke="#21E46B" stroke-width="2"/><circle cx="42" cy="34" r="8" fill="#102010" stroke="#F5B800" stroke-width="2"/>'),
    photo2: ico("photo2","#1c1c14","#2c2c1c",''),
    clip: ico("clip","#181018","#281828",'<rect x="18" y="16" width="28" height="32" rx="4" fill="#140c14" stroke="#7ad0ff" stroke-width="2"/><path d="M28 28l12 8-12 8V28z" fill="#F5B800"/>'),
    hangar: ico("hangar","#101820","#182838",'<path d="M10 44l22-22 22 22" fill="none" stroke="#7ad0ff" stroke-width="2"/><path d="M20 44V30h24v14" fill="#1a1030" stroke="#F5B800" stroke-width="2"/><path d="M16 36h8l8-6 8 6h8" fill="none" stroke="#21E46B" stroke-width="1.8"/>'),
    land: ico("land","#102010","#1c3018",'<path d="M12 40l10-8 10 4 10-10 10 8v10H12z" fill="#163018" stroke="#21E46B" stroke-width="2"/><rect x="26" y="26" width="10" height="10" fill="#F5B800"/>'),
    dex: ico("dex","#101818","#182424",'<path d="M20 20l24 24M44 20L20 44" stroke="#F5B800" stroke-width="2.4"/><circle cx="20" cy="20" r="5" fill="#21E46B"/><circle cx="44" cy="44" r="5" fill="#7ad0ff"/>'),
    lend: ico("lend","#182010","#243018",'<circle cx="24" cy="32" r="10" fill="none" stroke="#F5B800" stroke-width="2"/><circle cx="40" cy="32" r="10" fill="none" stroke="#21E46B" stroke-width="2"/><path d="M32 26v12" stroke="#7ad0ff" stroke-width="2"/>'),
    bag: ico("bag","#1c1810","#2c2418",'<path d="M18 24h28l-2 24H20z" fill="#1a1030" stroke="#F5B800" stroke-width="2"/><path d="M26 24v-6a6 6 0 0 1 12 0v6" fill="none" stroke="#7ad0ff" stroke-width="2"/>'),
    book: ico("book","#181420","#281c30",'<path d="M16 16h14v32H16zM34 16h14v32H34z" fill="#1a1030" stroke="#ffd36b" stroke-width="2"/><path d="M30 16v32M34 16v32" stroke="#21E46B" stroke-width="1.4"/>'),
    goals: ico("goals","#201808","#302410",'<path d="M32 12l4 12h12l-10 8 4 12-10-8-10 8 4-12-10-8h12z" fill="#F5B800"/>'),
    passport: ico("passport","#102018","#183028",'<rect x="18" y="12" width="28" height="40" rx="3" fill="#0c1814" stroke="#21E46B" stroke-width="2"/><circle cx="32" cy="28" r="7" fill="none" stroke="#F5B800" stroke-width="2"/><path d="M24 44h16" stroke="#7ad0ff" stroke-width="2"/>'),
    board: ico("board","#101018","#1c1c28",'<rect x="14" y="16" width="36" height="32" rx="3" fill="#101018" stroke="#7ad0ff" stroke-width="2"/><path d="M20 24h24M20 32h18M20 40h12" stroke="#F5B800" stroke-width="2"/>'),
    security: ico("security","#141018","#241828",'<rect x="22" y="28" width="20" height="18" rx="3" fill="#1a1030" stroke="#F5B800" stroke-width="2"/><path d="M26 28v-6a6 6 0 0 1 12 0v6" fill="none" stroke="#7ad0ff" stroke-width="2"/><circle cx="32" cy="38" r="2.4" fill="#21E46B"/>'),
    shop: ico("shop","#1c1410","#2c2018",'<path d="M14 26h36l-4 22H18z" fill="#1a1030" stroke="#F5B800" stroke-width="2"/><path d="M18 26l4-10h20l4 10" fill="none" stroke="#7ad0ff" stroke-width="2"/>'),
    multi: ico("multi","#101828","#182438",'<circle cx="22" cy="26" r="7" fill="#ffd36b"/><circle cx="42" cy="26" r="7" fill="#7ad0ff"/><path d="M12 48c2-10 10-14 20-14s18 4 20 14" fill="none" stroke="#21E46B" stroke-width="2"/>'),
    festivals: ico("festivals","#201010","#301818",'<path d="M16 44c8-20 24-20 32 0" fill="none" stroke="#7ad0ff" stroke-width="2"/><path d="M32 12v16" stroke="#F5B800" stroke-width="2"/><circle cx="32" cy="30" r="4" fill="#21E46B"/>')
  };

  var ALIAS = {
    "phone wallet":"wallet",
    "wallet":"wallet",
    "photo mode":"photo",
    "photo":"photo",
    "photomode":"photo",
    "land and houses":"land",
    "house / land":"land",
    "house land":"land",
    "housing":"land",
    "land houses and market":"land",
    "pets and garage":"pets",
    "menu and search":"search",
    "back to title":"title",
    "story / free roam":"mode",
    "story free roam":"mode",
    "atlas":"map",
    "map":"map",
    "sky events":"livesky",
    "live sky":"livesky",
    "sky weather":"weather",
    "exchange (dex)":"dex",
    "exchange dex":"dex",
    "dex":"dex",
    "bank and lending":"lend",
    "lending":"lend",
    "planet taxes and treasury":"taxes",
    "privacy and terms":"privacy",
    "field manual":"manual",
    "ledger legends":"legends",
    "observatory comic stand":"stand",
    "comic stand":"stand",
    "collection book":"book",
    "goals and streak":"goals",
    "earth passport":"passport",
    "report a bug":"bug",
    "cloud saves":"save",
    "idle training gym":"gym",
    "character":"look",
    "play on xbox":"xbox",
    "weapon shop":"shop",
    "leaderboards":"board",
    "upcoming festivals":"festivals",
    "planet music":"music",
    "mazzaroth rewards":"goals",
    "accessibility":"settings",
    "ship hangar":"hangar",
    "phone":"SKIP",
    "resume":"resume"
  };

  function hasFn(obj, name){ return !!(obj && typeof obj[name] === "function"); }
  function day4(){ return window.MZ_DAY4 && typeof window.MZ_DAY4.open === "function" ? window.MZ_DAY4 : null; }
  function openDay4(which, tab){
    var d4 = day4();
    if (!d4) return false;
    d4.open(which, tab);
    var p = $("mz-d4-panel");
    if (p) { p.hidden = false; p.classList.remove("hidden"); p.classList.add("on"); }
    return true;
  }

  function openWallet(){
    /* mz-os hook: Wallet is the phone wallet app */
    if (window.MZ_PHONE_WALLET && typeof window.MZ_PHONE_WALLET.open === "function") { window.MZ_PHONE_WALLET.open(); return; }
    var d4 = day4();
    if (openDay4("wallet", "home")) return;
    var G = g();
    if (hasFn(G, "phoneOpen")) { try { G.phoneOpen("wallet"); return; } catch (e) {} }
    if (window.__phone && hasFn(window.__phone, "open")) { try { window.__phone.open("wallet"); return; } catch (e2) {} }
    if (typeof Tl === "function") { Tl("wallet"); return; }
    if (typeof zs === "function") { zs("wallet"); return; }
    if (typeof Ur === "function") Ur("wallet");
  }
  function openMarkets(){
    var G = g();
    if (hasFn(G, "econOpen")) { G.econOpen(); return; }
    if (window.__econ && hasFn(window.__econ, "open")) { window.__econ.open(); return; }
    if (hasFn(G, "dexOpen")) { G.dexOpen(); return; }
    if (typeof dexOpen === "function") dexOpen();
  }
  function openMap(){
    var G = g();
    if (hasFn(G, "mapOpen")) { G.mapOpen(); return; }
    var atlas = $("b-atlas");
    if (atlas) { atlas.click(); return; }
    if (typeof atlasOpen === "function") { atlasOpen(); return; }
    if (typeof smapOpen === "function") { smapOpen(); return; }
    if (typeof Xp === "function") { Xp("system"); return; }
    if (typeof Ur === "function") Ur("smap");
  }

  /* Curated apps that map onto real, already-shipped openers. Inventory still adds any extra pause items. */
  function curated(){
    var G = g();
    var d4 = day4();
    var list = [];
    function add(id, name, icon, hint, ok, run){
      if (!ok) return;
      list.push({ id: id, name: name, icon: icon, hint: hint || "", run: run, dock: false });
    }
    add("resume","Resume","resume","Go back to the game", true, function () { closeAndResume(); });
    add("menu","Menu","menu","Everything from the main menu", true, function () { paintMenuApp(); });
    add("search","Search","search","Search screens, settings, missions, and places", true, function () {
      if (hasFn(G, "orgOpen")) G.orgOpen();
      else if (typeof zs === "function") zs("org");
    });
    add("wallet","Wallet","wallet","Testnet wallet and trust lines", true, openWallet);
    add("markets","Markets","markets","Planet coins, real world markets, swap, pools, and lending",
      hasFn(G,"econOpen") || (window.__econ && hasFn(window.__econ,"open")) || hasFn(G,"dexOpen") || typeof dexOpen === "function",
      openMarkets);
    add("map","Map","map","The galaxy and city map",
      hasFn(G,"mapOpen") || $("b-atlas") || typeof atlasOpen === "function" || typeof smapOpen === "function" || $("smap") || $("minimap"),
      openMap);
    add("quests","Quests","quests","Your quest list", true, function () {
      if (typeof zs === "function") zs("quests"); else if (typeof Ur === "function") Ur("quests");
    });
    add("lore","Ledger Lore","lore","XRPL fact cards you have unlocked", true, function () {
      if (hasFn(G,"loreShow")) G.loreShow();
      else if (typeof zs === "function") zs("lore");
      else if (typeof Ts === "function") Ts((window.Vn && Vn.got) || []);
    });
    add("legends","Ledger Legends","legends","Ledger lessons in comic form", !!d4, function () { openDay4("legends","issues"); });
    add("stand","Comic Stand","stand","Observatory Comic Stand", !!d4, function () { openDay4("stand","stand"); });
    add("manual","Field Manual","manual","How markets, coins, and wallets work", !!d4, function () { openDay4("manual","start"); });
    add("settings","Settings","settings","Graphics, controls, and more", true, function () {
      if (typeof zs === "function") zs("credits"); else if (typeof Ur === "function") Ur("credits");
    });
    add("controls","Controls","controls","Keyboard, touch, and controller layout",
      !!(window.__mzTitle && typeof window.__mzTitle.screen === "function") || $("kbd-guide") || $("dguide"),
      function () {
        if (window.__mzTitle && typeof window.__mzTitle.screen === "function") {
          /* Stay in the phone: ask the title module for the controls pane only if we can host it.
             Prefer in-game guides when present. */
          if ($("kbd-guide") || $("dguide")) {
            var g1 = $("kbd-guide") || $("dguide");
            if (g1) { g1.classList.remove("hidden"); g1.hidden = false; return; }
          }
          /* mz-os hook: stay in the phone. Settings holds the control presets. */
          setTimeout(function () { try { var c = document.getElementById("credits"); if (!c) return; var hs = c.querySelectorAll("h3,h4,b,strong,label,p,div,span"); for (var i = 0; i < hs.length; i++) { if (/^(Controls|Control preset|Keyboard|Gaming PC)/i.test((hs[i].textContent || "").trim())) { hs[i].scrollIntoView({ block: "start" }); break; } } } catch (eC) {} }, 900);
        }
      });
    add("save","Save","save","Cloud slots and Save Code",
      hasFn(G,"saveOpen") || $("mz-ctl-save") || document.querySelector("[data-pause-x='save'], #pause-more"),
      function () {
        if (hasFn(G,"saveOpen")) G.saveOpen();
        else if (typeof zs === "function") zs("credits");
      });
    add("weather","Sky Weather","weather","Live space weather and sky conditions",
      hasFn(G,"openLiveWeather") || hasFn(G,"phoneOpen") || true,
      function () {
        if (hasFn(G,"openLiveWeather")) G.openLiveWeather();
        else if (hasFn(G,"phoneOpen")) G.phoneOpen("skywx");
      });
    add("livesky","Live Sky","livesky","Live sky from sky.astrobear589.com", true, function () {
      var ok = false;
      try { if (hasFn(G,"phoneOpen")) ok = G.phoneOpen("livesky") !== false; } catch (e) {}
      if (!ok) openLiveSkyFrame();
    });
    add("radio","Radio","radio","Stations and in-game radio", $("radio") || hasFn(G,"radioOpen") || typeof radioOpen === "function", function () {
      if (hasFn(G,"radioOpen")) G.radioOpen();
      else if (typeof radioOpen === "function") radioOpen();
      else if (typeof Ur === "function") Ur("radio");
    });
    add("music","Music","music","Planet music and song picks", hasFn(window,"__mzMusicPick") || !!(window.__mzMusicPick), function () {
      try { window.__mzMusicPick(); } catch (e) {}
    });
    add("pets","Pets","pets","Companions and garage", hasFn(G,"petsOpen") || typeof petsOpen === "function", function () {
      if (typeof petsOpen === "function") petsOpen(); else G.petsOpen();
    });
    add("gym","Gym","gym","Idle training gym", hasFn(G,"idleOpen"), function () { G.idleOpen(); });
    add("house","Houses","house","Land, houses, and plots", hasFn(G,"landOpen") || typeof lifeHouseOpen === "function", function () {
      if (hasFn(G,"landOpen")) G.landOpen(); else lifeHouseOpen();
    });
    add("hangar","Hangar","hangar","Ship paint and upgrades", hasFn(G,"hgrOpen") || typeof Td === "function", function () {
      if (typeof Td === "function") Td(); else G.hgrOpen();
    });
    add("taxes","Taxes","taxes","Planet taxes and treasury", hasFn(G,"taxOpen") || $("mz-tax-ui"), function () {
      if (hasFn(G,"taxOpen")) G.taxOpen();
    });
    add("dex","Exchange","dex","Swap TestXRP and planet coins",
      !hasFn(G,"econOpen") && (hasFn(G,"dexOpen") || typeof dexOpen === "function"),
      function () { if (hasFn(G,"dexOpen")) G.dexOpen(); else dexOpen(); });
    add("lend","Lending","lend","Borrow or lend test coins",
      !hasFn(G,"econOpen") && (hasFn(G,"bankOpen") || typeof lendOpen === "function" || $("mz-lend")),
      function () { if (hasFn(G,"bankOpen")) G.bankOpen(); else if (typeof lendOpen === "function") lendOpen(); });
    add("bug","Report a bug","bug","Send a bug report from the game", $("pause-bug") || typeof t2 === "function" || typeof fB === "function", function () {
      if ($("pause-bug")) $("pause-bug").click();
      else if (typeof t2 === "function") t2({ kind: "bug" });
      else if (typeof fB === "function") fB();
    });
    add("help","Guide","help","Field guide and help", $("dguide") || typeof guideOpen === "function" || !!d4, function () {
      if (d4) openDay4("manual","start");
      else if ($("dguide")) { $("dguide").classList.remove("hidden"); }
    });
    add("xbox","Play on Xbox","xbox","Play in the Xbox web browser", $("xb29") || typeof xbOpen === "function", function () {
      var x = $("xb29");
      if (x) { x.classList.remove("hidden"); return; }
      var b = document.querySelector("[data-pause-x='xbox'], #btn-xbox, button[aria-label='Play on Xbox']");
      if (b) b.click();
    });
    add("photo","Photo","photo","Snap a photo", typeof dp === "function" || hasFn(G,"photoOpen"), function () {
      if (typeof dp === "function") dp(); else G.photoOpen();
    });
    add("clip","Clip","clip","Record a short silent clip", hasFn(G,"clipStart"), function () { G.clipStart(); });
    add("share","Share","share","Share a photo or clip", hasFn(G,"shareOpen"), function () { G.shareOpen(); });
    add("arcade","Arcade","arcade","Ares Arcade games", hasFn(G,"arcadeOpen"), function () { G.arcadeOpen(); });
    add("privacy","Privacy","privacy","What is stored and what is not", hasFn(G,"privOpen") || true, function () {
      if (hasFn(G,"privOpen")) G.privOpen();
      else if (typeof Ur === "function") { /* fall through to in-phone legal pop */ showLegal(); }
    });
    add("look","Character","look","Your look and outfit", $("look") || hasFn(G,"mz43look"), function () {
      var el = $("look");
      if (el) { el.classList.remove("hidden"); el.style.removeProperty("display"); }
      if (hasFn(G,"mz43look")) G.mz43look();
    });
    add("mode","Story mode","mode","Story or Free Roam", true, function () {
      var b = document.querySelector("[data-pause-x='mode'], #pause-mode");
      if (b) b.click();
    });
    add("passport","Passport","passport","Stamps from Earth landmarks", $("pause-passport") || hasFn(G,"natGo"), function () {
      if ($("pause-passport")) $("pause-passport").click();
    });
    add("book","Collection","book","Everything you have found", typeof vl === "function", function () { vl(); });
    add("goals","Goals","goals","Daily goals and your streak", typeof yT === "function", function () { yT(); });
    add("shop","Shop","shop","Weapon shop and armory", window.__shop && hasFn(window.__shop,"open"), function () { window.__shop.open(); });
    add("security","Security","security","Safety and sign in options", $("security") || hasFn(G,"secOpen"), function () {
      if (hasFn(G,"secOpen")) G.secOpen();
    });
    add("calls","Calls","calls", "Calls on the in-game phone", !!(window.__phone && hasFn(window.__phone,"open")), function () { if (window.MZ_PHONE_OS && window.MZ_PHONE_OS.comms) { window.MZ_PHONE_OS.comms("calls"); return; } window.__phone.open("calls"); });
    add("messages","Messages","messages","Messages on the in-game phone", !!(window.__phone && hasFn(window.__phone,"open")), function () { if (window.MZ_PHONE_OS && window.MZ_PHONE_OS.comms) { window.MZ_PHONE_OS.comms("messages"); return; } window.__phone.open("texts"); });
    add("chat","Chat","chat","Chat on the in-game phone", !!(window.__phone && hasFn(window.__phone,"open")), function () { if (window.MZ_PHONE_OS && window.MZ_PHONE_OS.comms) { window.MZ_PHONE_OS.comms("chat"); return; } window.__phone.open("chat"); });
    add("title","Main menu","title","Back to the title screen", true, function () {
      closeAndResume();
      setTimeout(function () {
        try {
          if (window.__mzTitle && typeof window.__mzTitle.screen === "function") {
            document.body.classList.add("mz-title-on");
            var t = $("mz-title");
            if (t) { t.style.removeProperty("display"); t.classList.remove("out","hidden"); }
            window.__mzTitle.screen("main");
          }
        } catch (e) {}
      }, 40);
    });
    return list;
  }

  function discoverExtras(have){
    var out = [];
    var pause = $("pause");
    if (!pause) return out;
    var nodes = pause.querySelectorAll("#pause-main button, #pause-more button, #pause-quest button");
    for (var i = 0; i < nodes.length; i++) {
      var F = nodes[i];
      var label = (F.childNodes[0] && F.childNodes[0].nodeType === 3 ? F.childNodes[0].textContent : F.textContent) || "";
      label = label.replace(/\s+/g, " ").trim();
      if (!label) continue;
      var key = ALIAS[norm(label)] || norm(label).replace(/\s/g, "");
      if (key === "SKIP" || key === "resume" || have[key] || have[norm(label)]) continue;
      if (/^menu and search$/i.test(label) || /^ledger lore$/i.test(label)) continue;
      if (!dashFree(label)) continue;
      (function (btn, id, name) {
        out.push({
          id: "x-" + id,
          name: name,
          icon: ICONS[id] ? id : "help",
          hint: btn.title || btn.getAttribute("aria-label") || ("Open " + name),
          run: function () { btn.click(); }
        });
      })(F, key.replace(/\s/g, "-"), label);
      have[key] = 1;
    }
    return out;
  }

  function inventory(){
    var list = curated();
    var have = {};
    list.forEach(function (a) { have[a.id] = 1; have[norm(a.name)] = 1; });
    discoverExtras(have).forEach(function (a) { list.push(a); });
    /* Hide bare DEX / Lending when Markets already covers them. */
    var hasMarkets = list.some(function (a) { return a.id === "markets"; });
    if (hasMarkets) {
      list = list.filter(function (a) { return a.id !== "dex" && a.id !== "lend"; });
    }
    list.forEach(function (a) {
      if (!dashFree(a.name) || !dashFree(a.hint || "")) {
        a.name = String(a.name).replace(/[\u2013\u2014]/g, " to ");
        a.hint = String(a.hint || "").replace(/[\u2013\u2014]/g, " to ");
      }
    });
    return list;
  }

  function shell(){
    var el = $("mz-pm");
    if (el) return el;
    el = document.createElement("div");
    el.id = "mz-pm";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Phone");
    el.innerHTML =
      '<div class="pm-stage"><div class="pm-device"><div class="pm-bezel">' +
      '<div class="pm-notch" aria-hidden="true"></div>' +
      '<div class="pm-status"><span class="pm-sig">NOVA</span><span class="pm-time"></span><span class="pm-pill">TESTNET</span></div>' +
      '<div class="pm-appbar" hidden><button type="button" class="pm-back" data-k="back">Back</button><h2 class="pm-app-title"></h2><button type="button" class="pm-tohome" data-k="home">Home</button></div>' +
      '<div class="pm-screen"><div class="pm-home"></div><div class="pm-body" hidden></div>' +
      '<div class="pm-pop" hidden><h3>About this preview</h3><div class="pm-pop-body"></div><button type="button" data-k="popx">Close</button></div></div>' +
      '<div class="pm-legal"><span>' + esc(LEGAL) + '</span><button type="button" class="pm-i" data-k="info" aria-label="More details">i</button></div>' +
      '<button type="button" class="pm-homebar" data-k="homebar" aria-label="Go home"></button>' +
      "</div></div></div>";
    (document.getElementById("app") || document.body).appendChild(el);
    el.addEventListener("click", onClick);
    el.addEventListener("keydown", onKey);
    var inpHold = 0;
    el.addEventListener("input", function (e) {
      if (e.target && e.target.classList.contains("pm-search")) {
        clearTimeout(inpHold);
        inpHold = setTimeout(paintHome, 40);
      }
    });
    return el;
  }

  function tickClock(){
    var el = document.querySelector("#mz-pm .pm-time");
    if (!el) return;
    try {
      el.textContent = new Date().toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
    } catch (e) {
      el.textContent = "";
    }
  }

  /* mz-os hook: Menu app grid (every pause pill, nothing lost) */
  var HOME_IDS = { resume:1, menu:1, map:1, wallet:1, markets:1, messages:1, calls:1, quests:1, settings:1, save:1, shop:1, weather:1, livesky:1, chat:1 };
  function paintMenuApp(){
    var body = document.querySelector("#mz-pm .pm-body");
    if (!body) return;
    var all = inventory().filter(function (a) { return a.id !== "menu" && a.id !== "resume"; });
    body.innerHTML = '<div class="pm-menuapp" data-mz-info-done="1"><div class="pm-mgrid">' + all.map(iconBtn).join("") + '</div></div>';
  }
  function appsForHome(){
    var q = "";
    var inp = document.querySelector("#mz-pm .pm-search");
    if (inp) q = norm(inp.value);
    var all = inventory();
    var dockIds = { resume:1, map:1, wallet:1, markets:1 };
    var dock = [];
    var rest = [];
    all.forEach(function (a) {
      if (q && (norm(a.name + " " + (a.hint || "") + " " + a.id).indexOf(q) < 0)) return;
      if (!q && !HOME_IDS[a.id]) return;
      if (dockIds[a.id]) dock.push(a);
      else rest.push(a);
    });
    /* Keep dock order: Resume, Map, Wallet, Markets */
    var order = ["resume","map","wallet","markets"];
    dock.sort(function (a, b) { return order.indexOf(a.id) - order.indexOf(b.id); });
    return { dock: dock, rest: rest, all: all };
  }

  function iconBtn(a){
    /* mz-os hook: custom app icon art */
    var svg = (window.MZ_PHONE_ICON && window.MZ_PHONE_ICON(a)) || ICONS[a.icon] || ICONS.help;
    return '<button type="button" class="pm-icon" data-app="'+esc(a.id)+'" aria-label="'+esc(a.name)+'"><span class="pm-ico">'+svg+'</span><span class="pm-label">'+esc(a.name)+"</span></button>";
  }

  function paintHome(){
    var home = document.querySelector("#mz-pm .pm-home");
    if (!home) return;
    var pack = appsForHome();
    var pages = [];
    for (var i = 0; i < pack.rest.length || i === 0; i += PER) {
      pages.push(pack.rest.slice(i, i + PER));
      if (!pack.rest.length) break;
    }
    if (!pages.length) pages = [[]];
    if (state.leaf >= pages.length) state.leaf = 0;
    var html = '<input class="pm-search" type="search" autocomplete="off" spellcheck="false" placeholder="Search apps">';
    html += '<div class="pm-pages">';
    pages.forEach(function (pg, n) {
      html += '<div class="pm-page" data-leaf="'+n+'"'+(n === state.leaf ? "" : ' hidden')+">";
      html += pg.map(iconBtn).join("") || '<p class="pm-empty" style="grid-column:1/-1;color:#c9d4ea;font:600 13px system-ui">No apps match that search.</p>';
      html += "</div>";
    });
    html += "</div>";
    html += '<div class="pm-dots">'+pages.map(function (_, n){ return "<i"+(n===state.leaf?' class="on"':'')+"></i>"; }).join("")+"</div>";
    html += '<div class="pm-dock">'+pack.dock.map(iconBtn).join("")+"</div>";
    var prev = home.querySelector(".pm-search");
    var keep = prev ? prev.value : "";
    home.innerHTML = html;
    var inp = home.querySelector(".pm-search");
    if (inp && keep) { inp.value = keep; }
    syncFocus();
  }

  function showHome(){
    state.page = "home";
    state.app = null;
    state.stack = ["home"];
    var home = document.querySelector("#mz-pm .pm-home");
    var body = document.querySelector("#mz-pm .pm-body");
    var bar = document.querySelector("#mz-pm .pm-appbar");
    if (home) home.hidden = false;
    if (body) { releaseHosted(); body.hidden = true; body.innerHTML = ""; }
    if (bar) bar.hidden = true;
    paintHome();
  }

  function setAppChrome(name){
    var bar = document.querySelector("#mz-pm .pm-appbar");
    var t = document.querySelector("#mz-pm .pm-app-title");
    if (bar) bar.hidden = false;
    if (t) t.textContent = name || "";
    var home = document.querySelector("#mz-pm .pm-home");
    var body = document.querySelector("#mz-pm .pm-body");
    if (home) home.hidden = true;
    if (body) body.hidden = false;
  }

  function openLiveSkyFrame(){
    var body = document.querySelector("#mz-pm .pm-body");
    if (!body) return;
    body.innerHTML = '<iframe class="pm-frame" title="Live Sky" src="https://sky.astrobear589.com/" style="position:absolute;inset:0;width:100%;height:100%;border:0;background:#000" referrerpolicy="no-referrer-when-downgrade" allow="geolocation; fullscreen"></iframe>';
  }

  function park(el){
    if (!el || el.dataset.mzPmParked === "1") return;
    state.parked.push({ el: el, parent: el.parentNode, next: el.nextSibling });
    el.dataset.mzPmParked = "1";
    el.classList.add("mz-ph-hosted");
  }
  function releaseHosted(){
    var body = document.querySelector("#mz-pm .pm-body");
    state.parked.slice().forEach(function (p) {
      try {
        p.el.classList.remove("mz-ph-hosted");
        p.el.dataset.mzPmParked = "";
        if (p.el.id === "mz-d4-panel" && day4() && typeof day4().close === "function") {
          day4().close();
        } else {
          p.el.classList.add("hidden");
          p.el.hidden = true;
          p.el.classList.remove("on");
        }
        if (p.parent) {
          if (p.next && p.next.parentNode === p.parent) p.parent.insertBefore(p.el, p.next);
          else p.parent.appendChild(p.el);
        }
      } catch (e) {}
    });
    state.parked = [];
    if (body) {
      /* leave no leftover nodes */
      Array.prototype.slice.call(body.childNodes).forEach(function (n) {
        if (n.classList && n.classList.contains("pm-frame")) n.remove();
      });
    }
  }

  function hostEl(el){
    var body = document.querySelector("#mz-pm .pm-body");
    if (!el || !body) return;
    park(el);
    el.hidden = false;
    el.classList.remove("hidden");
    el.classList.add("on","mz-ph-hosted");
    el.style.removeProperty("display");
    el.style.removeProperty("opacity");
    el.style.removeProperty("pointer-events");
    el.style.removeProperty("left");
    body.appendChild(el);
  }

  function clearPulls(){
    (state.pulls || []).forEach(function (id) { clearTimeout(id); });
    state.pulls = [];
  }
  function schedulePull(){
    clearPulls();
    [30, 120, 400].forEach(function (ms) {
      state.pulls.push(setTimeout(function () {
        if (state.open && state.page !== "home") pullVisible();
      }, ms));
    });
  }
  function hideLooseOverlays(){
    var nodes = document.querySelectorAll('.overlay, [role="dialog"], #mz-d4-panel, #mz-dex, #mz-org, #lw-panel, #lw-sky, #xb29, #mzp, #arcade');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el || el.id === "mz-pm" || el.id === "start" || el.id === "mz-title" || el.id === "rotate" || el.id === "mz44-load") continue;
      if (el.closest && el.closest("#mz-pm")) continue;
      el.classList.add("hidden");
      el.hidden = true;
      el.classList.remove("on","show");
    }
  }
  function pullVisible(){
    if (!state.open || state.page === "home") return;
    var i, el;
    for (i = 0; i < HOST_IDS.length; i++) {
      el = $(HOST_IDS[i]);
      if (!el || el.closest("#mz-pm")) continue;
      if (SKIP_HOST[el.id]) continue;
      if (isOpenPanel(el)) hostEl(el);
    }
    /* Catch other dialogs that just appeared */
    var extra = document.querySelectorAll('.overlay:not(.hidden), [role="dialog"].on, [role="dialog"]:not([hidden])');
    for (i = 0; i < extra.length; i++) {
      el = extra[i];
      if (!el || el.id === "mz-pm" || el.closest("#mz-pm") || SKIP_HOST[el.id]) continue;
      if (el.id === "pause" || el.id === "start" || el.id === "mz-title" || el.id === "rotate") continue;
      if (isOpenPanel(el)) hostEl(el);
    }
  }

  function openApp(id){
    var pack = inventory();
    var app = null;
    for (var i = 0; i < pack.length; i++) if (pack[i].id === id) { app = pack[i]; break; }
    if (!app) return;
    if (app.id === "resume") { closeAndResume(); return; }
    if (app.id === "title") { app.run(); return; }
    state.page = "app";
    state.app = app;
    state.stack = ["home", app.id];
    setAppChrome(app.name);
    withHold(function () { app.run(); });
    setTimeout(function () { pauseFallback(app); }, 320);
    pullVisible();
    schedulePull();
    syncFocus();
  }

  var PZ_LABEL = { settings:["Settings"], quests:["Quests"], map:["Atlas","Map"], save:["Cloud saves"], look:["Character"], weather:["Sky Weather"], house:["Housing","Land and houses"], security:["Security"], music:["Planet music","Music"], controls:["Settings"], mode:["Mode","Story / Free Roam"], photo:["Photo"], book:["Collection book"], goals:["Goals and streak"], passport:["Earth Passport"], bug:["Report a bug"], dex:["DEX"], lend:["Lending"], clip:["Clip"], share:["Share"], privacy:["Privacy and terms"], gym:["Idle training"], legends:["Ledger Legends"], stand:["Comic Stand"], manual:["Field Manual"], lore:["Ledger Lore"], search:["Menu and search"], taxes:["Planet taxes and treasury"], markets:["Markets"] };
  var PZ_STRAY = { "kbd-guide":1, "mz-ctl-save":1, "mz-petab":1, "dguide":1 };
  function bodyHasContent(){
    var body = document.querySelector("#mz-pm .pm-body"); if (!body) return true;
    for (var i = 0; i < body.children.length; i++) { var c = body.children[i]; if (PZ_STRAY[c.id]) continue; var r = c.getBoundingClientRect(); if (r.height > 40 && vis(c)) return true; }
    return false;
  }
  function pauseFallback(app){
    if (!state.open || !state.app || state.app.id !== app.id || app.id === "menu" || app.id === "wallet") return;
    if (bodyHasContent()) return;
    var pz = $("pause");
    try { if ((!pz || pz.classList.contains("hidden")) && window.__game && typeof window.__game.pauseOpen === "function") { window.__mzPauseRedirected = 1; window.__game.pauseOpen(); pz = $("pause"); } } catch (eP) {}
    if (!pz) return;
    var labels = PZ_LABEL[app.id] || [app.name], btns = pz.querySelectorAll("button");
    for (var k = 0; k < labels.length; k++) for (var i = 0; i < btns.length; i++) {
      var t = (btns[i].childNodes[0] && btns[i].childNodes[0].nodeType === 3 ? btns[i].childNodes[0].textContent : btns[i].textContent) || "";
      if (norm(t) === norm(labels[k])) { var b = btns[i]; withHold(function () { b.click(); }); pullVisible(); schedulePull(); return; }
    }
  }
  function showLegal(){
    var pop = document.querySelector("#mz-pm .pm-pop");
    var body = document.querySelector("#mz-pm .pm-pop-body");
    if (!pop || !body) return;
    body.innerHTML = LEGAL_MORE;
    pop.hidden = false;
    state.pop = true;
  }
  function hideLegal(){
    var pop = document.querySelector("#mz-pm .pm-pop");
    if (pop) pop.hidden = true;
    state.pop = false;
  }

  function goHome(){
    hideLegal();
    clearPulls();
    releaseHosted();
    hideLooseOverlays();
    showHome();
  }

  function innerAppBack(){
    var body = document.querySelector("#mz-pm .pm-body");
    if (!body) return false;
    /* Day 4 tabs: go to the first tab if another is selected. */
    var on = body.querySelector(".tabs button.on, [role='tablist'] button.on, .fm-tabs button.on, .side [data-t].on, .cm-tabs button.on");
    var first = body.querySelector(".tabs button, [role='tablist'] button, .fm-tabs button, .side [data-t], .cm-tabs button");
    if (on && first && on !== first) { first.click(); return true; }
    /* Generic visible Back that is not our chrome and not Back to title */
    var btns = body.querySelectorAll("button, [data-k='back']");
    for (var i = 0; i < btns.length; i++) {
      var t = btns[i];
      if (t.closest(".pm-appbar")) continue;
      var label = (t.textContent || t.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().toLowerCase();
      if (label === "back" || label === "back to app" || t.getAttribute("data-k") === "back") {
        if (/back to title/.test(label)) continue;
        t.click();
        return true;
      }
    }
    return false;
  }

  function back(){
    if (!state.open) return;
    /* mz-os hook: app switcher and in-app back */
    try { if (window.MZ_PHONE_OS && typeof window.MZ_PHONE_OS.back === "function" && window.MZ_PHONE_OS.back()) return; } catch (eOs) {}
    if (state.pop) { hideLegal(); return; }
    if (state.page === "home") { closeAndResume(); return; }
    if (innerAppBack()) return;
    goHome();
  }

  function closeMenu(silent){
    hideLegal();
    clearPulls();
    releaseHosted();
    hideLooseOverlays();
    state.open = false;
    state.page = "home";
    state.app = null;
    state.stack = ["home"];
    var el = $("mz-pm");
    if (el) el.classList.remove("on");
    document.body.classList.remove("mz-phonemenu-on","pause-on");
    var btn = $("b-h29menu");
    if (btn) btn.classList.remove("on");
    if (!silent) { /* caller handles da */ }
  }

  function closeAndResume(){
    closeMenu(true);
    state.hold++;
    try {
      if (typeof da === "function") da();
      else if (typeof ft === "function") ft();
      else if (window.__game && typeof window.__game.pauseClose === "function") { window.__mzPauseRedirected = 0; window.__game.pauseClose(); }
    } catch (e) {}
    setTimeout(function () { state.hold = Math.max(0, state.hold - 1); }, 0);
  }

  function openMenu(){
    if (!isInPlay()) return;
    var el = shell();
    state.open = true;
    el.classList.add("on");
    document.body.classList.add("mz-phonemenu-on","pause-on");
    var btn = $("b-h29menu");
    if (btn) btn.classList.add("on");
    var pause = $("pause");
    if (pause) pause.classList.add("hidden");
    tickClock();
    goHome();
    try { if (typeof d !== "undefined" && d) d.modal = true; } catch (e) {}
  }

  function withHold(fn){
    state.hold++;
    try { fn(); } catch (e) { console.warn("mz-phonemenu app", e); }
    setTimeout(function () { state.hold = Math.max(0, state.hold - 1); }, 80);
  }

  function onClick(e){
    var t = e.target.closest("[data-k], [data-app], .pm-icon, .pm-i, .pm-homebar");
    if (!t) return;
    var k = t.getAttribute("data-k");
    var app = t.getAttribute("data-app") || (t.closest("[data-app]") && t.closest("[data-app]").getAttribute("data-app"));
    if (app) { e.preventDefault(); e.stopPropagation(); openApp(app); return; }
    if (k === "back") { e.preventDefault(); back(); return; }
    if (k === "home" || k === "homebar") {
      e.preventDefault();
      if (state.page === "home") closeAndResume();
      else goHome();
      return;
    }
    if (k === "info") { e.preventDefault(); if (state.pop) hideLegal(); else showLegal(); return; }
    if (k === "popx") { e.preventDefault(); hideLegal(); return; }
  }

  function focusables(){
    var el = $("mz-pm");
    if (!el || !state.open) return [];
    if (state.pop) return Array.prototype.slice.call(el.querySelectorAll(".pm-pop button"));
    if (state.page === "home") {
      return Array.prototype.slice.call(el.querySelectorAll(".pm-search, .pm-page:not([hidden]) .pm-icon, .pm-dock .pm-icon, .pm-i, .pm-homebar"));
    }
    return Array.prototype.slice.call(el.querySelectorAll(".pm-back, .pm-tohome, .pm-i, .pm-homebar, .pm-body button, .pm-body [data-focus], .pm-body .icon"));
  }
  function syncFocus(){
    var list = focusables();
    if (!list.length) return;
    if (state.focus >= list.length) state.focus = 0;
    if (state.focus < 0) state.focus = list.length - 1;
    list.forEach(function (n, i) { n.classList.toggle("foc", i === state.focus); });
  }
  function moveFocus(dx, dy){
    var list = focusables();
    if (!list.length) return;
    if (state.page === "home" && (dx || dy)) {
      /* Grid-ish: search is 0, then icons in 4 columns, then dock. */
      if (dy) state.focus += dy * COLS;
      else state.focus += dx;
    } else {
      state.focus += dx || dy;
    }
    syncFocus();
    try { list[state.focus] && list[state.focus].focus && list[state.focus].focus(); } catch (e) {}
  }
  function activateFocus(){
    var list = focusables();
    var n = list[state.focus] || list[0];
    if (n) try { n.click(); } catch (e) {}
  }

  function onKey(e){
    if (!state.open) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); back(); return; }
    if (e.key === "ArrowLeft") { e.preventDefault(); moveFocus(-1, 0); }
    else if (e.key === "ArrowRight") { e.preventDefault(); moveFocus(1, 0); }
    else if (e.key === "ArrowUp") { e.preventDefault(); moveFocus(0, -1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); moveFocus(0, 1); }
    else if (e.key === "Enter" && e.target && e.target.classList && !e.target.classList.contains("pm-search")) {
      e.preventDefault(); activateFocus();
    }
  }

  document.addEventListener("keydown", function (e) {
    if (!state.open) return;
    if (e.key === "Escape" || e.code === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      back();
    }
  }, true);

  var padT = 0;
  function handlePad(ev){
    if (!state.open) return false;
    /* mz-os hook */ if (window.MZ_PHONE_OS && window.MZ_PHONE_OS.capturing && window.MZ_PHONE_OS.capturing()) return true;
    var now = performance.now();
    if (ev.a) { activateFocus(); return true; }
    if (ev.b) { back(); return true; }
    if (now - padT < 160) return true;
    if (ev.dx || ev.dy) { padT = now; moveFocus(ev.dx || 0, ev.dy || 0); return true; }
    return true;
  }
  function pollPad(){
    if (!state.open) return;
    /* mz-os hook */ if (window.MZ_PHONE_OS && window.MZ_PHONE_OS.capturing && window.MZ_PHONE_OS.capturing()) return;
    try {
      var pads = navigator.getGamepads ? navigator.getGamepads() : [];
      var p = pads && (pads[0] || pads[1] || pads[2] || pads[3]);
      if (!p) return;
      var now = performance.now();
      if (now - padT < 160) return;
      var up = p.buttons[12] && p.buttons[12].pressed;
      var down = p.buttons[13] && p.buttons[13].pressed;
      var left = p.buttons[14] && p.buttons[14].pressed;
      var right = p.buttons[15] && p.buttons[15].pressed;
      var a = p.buttons[0] && p.buttons[0].pressed;
      var b = p.buttons[1] && p.buttons[1].pressed;
      if (up || down || left || right || a || b) {
        padT = now;
        if (a) activateFocus();
        else if (b) back();
        else moveFocus((right?1:0)+(left?-1:0), (down?1:0)+(up?-1:0));
      }
    } catch (e) {}
  }
  setInterval(pollPad, 50);

  function hookFn(name, wrap){
    if (typeof window[name] !== "function") return false;
    if (window[name]._mzPm) return true;
    var orig = window[name];
    var next = wrap(orig);
    next._mzPm = true;
    try { Object.assign(next, orig); } catch (e) {}
    window[name] = next;
    return true;
  }

  function hookAll(){
    hookFn("Qc", function (orig) {
      return function () {
        var r = orig.apply(this, arguments);
        openMenu();
        return r;
      };
    });
    hookFn("jr", function (orig) {
      return function () {
        var r = orig.apply(this, arguments);
        if (isInPlay()) openMenu();
        return r;
      };
    });
    hookFn("da", function (orig) {
      return function () {
        if (state.hold && state.open) return;
        closeMenu(true);
        return orig.apply(this, arguments);
      };
    });
    hookFn("ft", function (orig) {
      return function () {
        if (state.hold && state.open) {
          /* Keep the game paused; hide leftover overlays that are not hosted. */
          return;
        }
        return orig.apply(this, arguments);
      };
    });
    hookFn("Nd", function (orig) {
      return function () {
        if (state.open) { closeAndResume(); return; }
        return orig.apply(this, arguments);
      };
    });
    /* If pause opens through Wx */
    hookFn("Wx", function (orig) {
      return function () {
        var r = orig.apply(this, arguments);
        if (isInPlay() && !state.open) openMenu();
        return r;
      };
    });
  }

  function boot(){
    shell();
    watchPhoneBtn();
    hookAll();
    syncPlayClass();
    tickClock();
    setInterval(function () { tickClock(); syncPlayClass(); hookAll(); watchPhoneBtn(); }, 500);
    try {
      var moT = 0;
      var mo = new MutationObserver(function () {
        if (moT) return;
        moT = setTimeout(function () {
          moT = 0;
          syncPlayClass();
          watchPhoneBtn();
          if (state.open && state.page !== "home") pullVisible();
        }, 30);
      });
      mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class","hidden"] });
    } catch (e) {}
    state.ready = true;
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.MZ_PHONEMENU = {
    build: BUILD,
    open: openMenu,
    openApp: openApp,
    close: closeAndResume,
    goHome: goHome,
    back: back,
    isOpen: function () { return !!state.open; },
    page: function () { return state.page; },
    app: function () { return state.app && state.app.id; },
    apps: function () { return inventory().map(function (a) { return { id: a.id, name: a.name, icon: a.icon, hint: a.hint }; }); },
    handlePad: handlePad,
    syncPlay: syncPlayClass,
    isInPlay: isInPlay,
    legal: LEGAL
  };
  try {
    Object.assign(window.__game || (window.__game = {}), {
      phoneMenuOpen: openMenu,
      phoneMenuClose: closeAndResume,
      phoneMenuHome: goHome
    });
  } catch (e) {}
})();
