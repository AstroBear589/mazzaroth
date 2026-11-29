/* 032d39b: hide older duplicate menu entries; keep the newest or most complete version.
   Reversible: only adds class mz-dedupe-hide. Does not delete nodes or change game.js.
   Never fold the title / start pane. Hidden Multiplayer New Game and Continue
   buttons share labels with #tt-new and #tt-continue, so folding the pane hid
   the real start options. Only visible nodes are considered elsewhere. */
(function () {
  if (window.MZ_MENU_DEDUPE) return;
  var BUILD = "032d39b";
  window.MZ_MENU_DEDUPE = { build: BUILD };

  function css() {
    if (document.getElementById("mz-dedupe-css")) return;
    var s = document.createElement("style");
    s.id = "mz-dedupe-css";
    s.textContent = ".mz-dedupe-hide{display:none!important;visibility:hidden!important}";
    document.head.appendChild(s);
  }

  function isTitleSafe(el) {
    if (!el) return false;
    if (el.id === "tt-new" || el.id === "tt-continue" || el.id === "xb-badge" || el.id === "ps-badge") return true;
    try {
      if (el.closest && (
        el.closest("#mz-title") ||
        el.closest(".mz-pad-stack") ||
        el.closest("#mz-pad-stack-start") ||
        el.closest("#xb29") ||
        el.closest("#mz-ps29")
      )) return true;
    } catch (e) {}
    if (el.classList && (el.classList.contains("mz-xb-badge") || el.classList.contains("mz-ps-badge") || el.classList.contains("mz-pad-stack"))) return true;
    return false;
  }

  function isShown(el) {
    if (!el || el.hidden) return false;
    if (el.classList.contains("hidden") || el.classList.contains("mz-dedupe-hide")) return false;
    var n = el;
    while (n && n.nodeType === 1) {
      if (n.hidden || (n.classList && n.classList.contains("hidden"))) return false;
      if (n.getAttribute && n.getAttribute("hidden") != null && n.getAttribute("hidden") !== "false") return false;
      n = n.parentElement;
    }
    try {
      var cs = window.getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return false;
    } catch (e2) {}
    return true;
  }

  function hide(el, why) {
    if (!el || el.classList.contains("mz-dedupe-hide")) return;
    if (isTitleSafe(el)) return;
    el.classList.add("mz-dedupe-hide");
    el.setAttribute("data-mz-dedupe", why || "1");
  }

  function unhide(el) {
    if (!el) return;
    el.classList.remove("mz-dedupe-hide");
    el.removeAttribute("data-mz-dedupe");
  }

  function restoreTitle() {
    ["tt-new", "tt-continue", "xb-badge", "ps-badge"].forEach(function (id) { unhide(document.getElementById(id)); });
    var title = document.getElementById("mz-title");
    if (title) Array.prototype.forEach.call(title.querySelectorAll(".mz-dedupe-hide"), unhide);
    Array.prototype.forEach.call(document.querySelectorAll(".mz-pad-stack .mz-dedupe-hide, #mz-pad-stack-start .mz-dedupe-hide, #xb-badge.mz-dedupe-hide, #ps-badge.mz-dedupe-hide"), unhide);
  }

  function norm(t) {
    return String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  }

  function labelOf(b) {
    if (!b) return "";
    var sub = b.querySelector(".pq-sub, span");
    if (b.childNodes[0] && b.childNodes[0].nodeType === 3) {
      return (b.childNodes[0].textContent || "").trim();
    }
    if (sub && b.childNodes.length) {
      return (b.childNodes[0].textContent || "").trim();
    }
    return (b.textContent || "").trim();
  }

  function skipKey(k) {
    return !k || k.length < 4 || /^(back|close|next|off|on|yes|no|auto|copy|open|done|save)$/.test(k);
  }

  /* Keep the last (newest) button in DOM order when two share a label. */
  function hideDupButtons(list, why) {
    var buttons = Array.prototype.slice.call(list || []);
    var keys = {};
    buttons.forEach(function (b, i) {
      if (isTitleSafe(b)) return;
      if (!isShown(b)) return;
      if (b.classList.contains("mz-dedupe-hide")) return;
      var k = norm(labelOf(b));
      if (skipKey(k)) return;
      if (keys[k] != null) {
        hide(buttons[keys[k]], why + ":" + k);
      }
      keys[k] = i;
    });
  }

  function dedupePause() {
    var more = document.getElementById("pause-more");
    var main = document.getElementById("pause-main");
    if (more) {
      var keepLand = more.querySelector('[data-pause-x="land"]');
      if (keepLand) {
        ["#pause-house", '[data-pause-x="mz-land"]', '[data-pause-x="mz-land-v31"]'].forEach(function (sel) {
          more.querySelectorAll(sel).forEach(function (el) {
            if (el !== keepLand) hide(el, "older-land");
          });
        });
      }
      var keepMode = more.querySelector('[data-pause-x="mode"]');
      var oldMode = document.getElementById("pause-mode");
      if (keepMode && oldMode && oldMode !== keepMode) hide(oldMode, "older-mode");
      var photo = document.getElementById("pause-photo");
      var photo2 = document.getElementById("pause-photo2");
      if (photo && photo2) hide(photo2, "older-photo");
      if (main) {
        var mainBtns = main.querySelectorAll("button");
        var has = function (k) {
          return Array.prototype.some.call(mainBtns, function (b) { return norm(labelOf(b)) === k; });
        };
        if (has("markets")) {
          more.querySelectorAll('[data-pause-x="mz-econ"]').forEach(function (el) { hide(el, "markets-in-main"); });
        }
        if (has("security") || has("securitycenter")) {
          more.querySelectorAll('[data-pause-x="mz-sec"]').forEach(function (el) { hide(el, "security-in-main"); });
        }
      }
      hideDupButtons(more.querySelectorAll("button"), "pause-more");
    }
    if (main) hideDupButtons(main.querySelectorAll("button"), "pause-main");
  }

  function dedupeTitle() {
    /* Never fold #mz-title. Hidden Multiplayer "New Game" / "Continue" nodes
       sit in the start pane with #tt-new and #tt-continue. */
    restoreTitle();
  }

  function rowKey(row) {
    var raw = "";
    if (row.childNodes[0] && row.childNodes[0].nodeType === 3) raw = row.childNodes[0].textContent;
    else raw = (row.innerText || "").split("\n")[0];
    return norm(raw);
  }

  function dedupeSettings() {
    var card = document.querySelector("#credits .credits-card, #credits .card");
    var mz43 = document.getElementById("mz43-set");
    if (!card || !mz43) return;
    var dup = {
      mastervolume: 1,
      musicvolume: 1,
      sfxvolume: 1,
      soundeffects: 1,
      mute: 1,
      soundmute: 1,
      sound: 1,
      brightness: 1,
      textsize: 1,
      quality: 1,
      graphics: 1,
      graphicsquality: 1,
      preset: 1,
      mouselooksensitivity: 1,
      mouseandlooksensitivity: 1,
      highcontrast: 1,
      reducemotion: 1,
      desktopcontrols: 1,
      desktopcontrolsgamingpclaptoptrackpad: 1
    };
    Array.prototype.forEach.call(card.children, function (row) {
      if (mz43.contains(row) || row === mz43) return;
      if (row.classList.contains("mz-t6r-cut") || row.classList.contains("mz-dedupe-hide")) return;
      var k = rowKey(row);
      if (k.indexOf("desktopcontrols") === 0 || dup[k]) hide(row, "older-settings-row:" + k);
    });
  }

  function dedupeStartCard() {
    var card = document.querySelector("#start .start-card");
    if (!card) return;
    function keepLast(nodes, why) {
      if (nodes.length < 2) return;
      for (var i = 0; i < nodes.length - 1; i++) hide(nodes[i], why);
    }
    keepLast(card.querySelectorAll(".diff-start"), "older-diff");
    keepLast(card.querySelectorAll(".fs-start"), "older-fs");
    var pms = [];
    Array.prototype.forEach.call(card.querySelectorAll(".sens-row, #mz43-pm"), function (r) {
      if (r.id === "mz43-pm" || norm(rowKey(r)).indexOf("playmode") === 0) pms.push(r);
    });
    keepLast(pms, "older-playmode");
    var start = document.getElementById("start");
    if (start && start.classList.contains("mz-onb-skin") && card.querySelector(".mz-onb-logo, .mz-onb-brand")) {
      Array.prototype.forEach.call(card.children, function (el) {
        if (el.tagName === "P" && !el.className && !el.id) hide(el, "old-start-intro");
      });
    }
  }

  function dedupePath() {
    var p = document.getElementById("pathpick");
    if (!p) return;
    var wrap = p.querySelector(".pp-wrap") || p;
    hideDupButtons(wrap.querySelectorAll(":scope > button, :scope > .pp-card, :scope > [data-path]"), "pathpick");
  }

  function run() {
    css();
    try { restoreTitle(); } catch (e0) {}
    try { dedupePause(); } catch (e) {}
    try { dedupeTitle(); } catch (e) {}
    try { dedupeSettings(); } catch (e) {}
    try { dedupeStartCard(); } catch (e) {}
    try { dedupePath(); } catch (e) {}
  }

  var tmo = 0;
  function hook() {
    run();
    try {
      var mo = new MutationObserver(function () {
        if (tmo) return;
        tmo = setTimeout(function () { tmo = 0; run(); }, 80);
      });
      mo.observe(document.documentElement, { childList: true, subtree: true });
    } catch (e2) {}
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
})();
