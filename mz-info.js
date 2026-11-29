/* mz-info: tuck long extra detail behind an i button.
   Legal notices stay visible in short plain language.
   No em or en dashes in player-facing copy. */
(function () {
  "use strict";
  var BUILD = "mz-info";
  var uid = 0;
  var scanTimer = 0;
  var converted = [];

  var LEGAL_RE = /\b(locked|testnet only|testnet|real money|real-money|licensed operator|can not be redeemed|cannot be redeemed|cashed out|cash out|never tradeable|no real value|founder flag|legal review|mainnet|casino|tax professional|not filed|not real money|stardust|xrpt|testxrp|rlusd|play money|not financial advice|circuit breakers|risk disclosure)\b/i;

  var SKIP_CLOSEST = "a,button,input,textarea,select,label,option,script,style,svg,code,pre,textarea,.mz-info,.mz-info-details,#mz-econ-live-ticker";
  var SKIP_IDS = {
    "mz-d4-tip": 1,
    "mz-econ-xrp": 1,
    "mz-econ-pc": 1,
    "mz-econ-sd": 1,
    "mz-econ-pcn": 1,
    "mz-rlusd-st": 1,
    "mz-d4-slide-msg": 1,
    "mz-d4-qmsg": 1,
    "mz-d4-bal": 1,
    "mz-d4-to": 1,
    "mz-d4-amt": 1,
    "mz-d4-req-addr": 1,
    "mz-pw-send-msg": 1,
    "mz-pw-link-msg": 1,
    "mz-pw-to": 1,
    "mz-pw-amt": 1,
    "mz-pw-qr": 1
  };

  var ROOT_IDS = [
    "mz-econ", "mz-real", "mz-econ-b", "mz-real-b", "mz-d4-panel",
    "mz-s1-beat", "mz-d3-lock", "pause", "start", "pathpick",
    "mz-settings", "mz-title", "mz-fgs", "mz-d4-farm-card", "mz-econ-guide-wrap",
    "mz-pm", "mz-pw", "mz-mk", "mz-phone"
  ];

  function $(id) { return document.getElementById(id); }

  function injectCss() {
    if (document.getElementById("mz-info-css")) return;
    if (document.querySelector('link[href*="mz-info.css"]')) return;
    var s = document.createElement("style");
    s.id = "mz-info-css";
    s.textContent = "";
    /* Loaded from mz-info.css when linked. Fallback rules are minimal. */
    s.textContent = [
      ".mz-info{display:block;margin:0 0 8px;color:inherit;font:inherit;line-height:1.4}",
      ".mz-info-line{display:flex;align-items:flex-start;gap:8px}",
      ".mz-info-summary,.mz-info-legal{flex:1 1 auto;min-width:0;margin:0}",
      ".mz-info-btn{appearance:none;-webkit-appearance:none;flex:0 0 auto;box-sizing:border-box;width:40px;height:40px;min-width:40px;min-height:40px;padding:0;margin:0;border-radius:50%;border:1px solid rgba(240,199,94,.55);background:#1c2744;color:#f0c75e;font:700 16px/1 system-ui,sans-serif;cursor:pointer;touch-action:manipulation}",
      ".mz-info-btn:hover,.mz-info-btn:focus{outline:2px solid #f0c75e;outline-offset:2px}",
      ".mz-info-btn[aria-expanded=\"true\"]{background:#f0c75e;color:#141414}",
      ".mz-info-details{margin:8px 0 0;padding:8px 10px;border:1px solid rgba(154,168,196,.25);border-radius:8px;background:rgba(8,14,28,.65);line-height:1.45}",
      ".mz-info-details[hidden]{display:none !important}",
      "html.mz-xapp .mz-info,html.mz-xapp .mz-info-summary,html.mz-xapp .mz-info-legal,html.mz-xapp .mz-info-details{font-size:16px}",
      "html.mz-xapp .mz-info-btn{min-height:40px;min-width:40px;font-size:16px}"
    ].join("");
    (document.head || document.documentElement).appendChild(s);
  }

  function sentences(text) {
    var t = String(text || "").replace(/\s+/g, " ").trim();
    if (!t) return [];
    var parts = t.split(/(?<=[.!?])\s+(?=[A-Z0-9])/);
    if (parts.length === 1) return [t];
    return parts.filter(Boolean);
  }

  function isLegalText(text) {
    return LEGAL_RE.test(String(text || ""));
  }

  function legalSummary(text) {
    var bits = sentences(text);
    var keep = [];
    var i;
    for (i = 0; i < bits.length; i++) {
      if (LEGAL_RE.test(bits[i])) keep.push(bits[i]);
      if (keep.length >= 2) break;
    }
    if (!keep.length) keep = bits.slice(0, 2);
    var out = keep.join(" ");
    if (out.length > 320) out = bits[0] || out.slice(0, 280);
    return out;
  }

  function shortSummary(text) {
    var bits = sentences(text);
    var first = bits[0] || String(text || "").replace(/\s+/g, " ").trim();
    if (first.length > 140) {
      var cut = first.slice(0, 130);
      var sp = cut.lastIndexOf(" ");
      first = (sp > 80 ? cut.slice(0, sp) : cut) + "...";
    }
    return first;
  }

  function shouldWrapText(text, legal) {
    var t = String(text || "").replace(/\s+/g, " ").trim();
    if (t.length < 100) return false;
    var bits = sentences(t);
    if (legal) {
      /* Short legal notices stay fully on screen. Only long extra detail is tucked. */
      if (t.length <= 420 && bits.length <= 4) return false;
      return bits.length > 4 || t.length > 420;
    }
    return bits.length > 2 || t.length > 140;
  }

  function bindToggle(btn, details) {
    if (!btn || btn.getAttribute("data-mz-info-bound")) return;
    btn.setAttribute("data-mz-info-bound", "1");
    function toggle(ev) {
      if (ev) {
        ev.preventDefault();
        ev.stopPropagation();
      }
      var open = details.hasAttribute("hidden");
      if (open) details.removeAttribute("hidden");
      else details.setAttribute("hidden", "");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    }
    btn.addEventListener("click", toggle);
    btn.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        ev.stopPropagation();
        toggle(ev);
      }
    });
  }

  function htmlBlock(opts) {
    opts = opts || {};
    uid += 1;
    var id = opts.id || ("mz-info-d-" + uid);
    var legalVis = opts.legal ? String(opts.legal) : "";
    var summary = opts.summary ? String(opts.summary) : "";
    var details = opts.details ? String(opts.details) : "";
    var open = !!opts.open;
    var btn = "<button type=\"button\" class=\"mz-info-btn\" aria-label=\"Details\" title=\"Details\" aria-expanded=\"" + (open ? "true" : "false") + "\" aria-controls=\"" + id + "\">i</button>";
    var vis;
    if (legalVis) {
      vis = "<p class=\"mz-info-legal\">" + legalVis + "</p>";
    } else {
      vis = "<p class=\"mz-info-summary\">" + summary + "</p>";
    }
    return "<div class=\"mz-info" + (legalVis ? " mz-info-legal-block" : "") + "\" data-mz-info-done=\"1\">" +
      "<div class=\"mz-info-line\">" + vis + btn + "</div>" +
      "<div class=\"mz-info-details\" id=\"" + id + "\"" + (open ? "" : " hidden") + ">" + details + "</div></div>";
  }

  function wrapElement(el, opts) {
    if (!el || el.nodeType !== 1) return false;
    if (el.getAttribute("data-mz-info-done") || el.closest(".mz-info") || el.closest("#mz-econ-live-ticker")) return false;
    if (el.querySelector && el.querySelector("button,input,textarea,select,a.btn,.mz-info-btn")) return false;
    opts = opts || {};
    var text = opts.text != null ? String(opts.text) : (el.innerText || el.textContent || "");
    text = text.replace(/\s+/g, " ").trim();
    if (!text) return false;
    var legal = opts.legalVisible || (opts.forceLegal || isLegalText(text) ? legalSummary(text) : "");
    var summary = opts.summary || (legal ? legal : shortSummary(text));
    var details = opts.details || text;
    if (!opts.force && !shouldWrapText(text, !!legal)) return false;
    var html = htmlBlock({
      legal: legal && legal !== summary ? legal : (legal || ""),
      summary: legal ? "" : summary,
      details: details,
      id: opts.id
    });
    /* If legal was also used as summary, htmlBlock already prefers legal. */
    if (legal) {
      html = htmlBlock({ legal: legal, details: details, id: opts.id });
    }
    var wrap = document.createElement("div");
    wrap.innerHTML = html;
    var node = wrap.firstChild;
    var idKeep = el.id;
    el.parentNode.insertBefore(node, el);
    el.parentNode.removeChild(el);
    if (idKeep && !node.id) node.id = idKeep;
    bindToggle(node.querySelector(".mz-info-btn"), node.querySelector(".mz-info-details"));
    converted.push({
      kind: legal ? "legal" : "info",
      summary: (legal || summary).slice(0, 120),
      chars: text.length
    });
    return true;
  }

  function candidates(root) {
    var scope = root || document;
    var list = [];
    var sel = "p, .mut, .qnote, .mz-res, .mz-legal, .note, li, .card, .pw-mut, .pw-legal, .pw-sub";
    var nodes;
    try { nodes = scope.querySelectorAll(sel); }
    catch (e) { return list; }
    var i, el;
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i];
      if (!el || el.nodeType !== 1) continue;
      if (el.getAttribute("data-mz-info-done") || el.closest("[data-mz-info-done]")) continue;
      if (el.closest("#mz-econ-live-ticker")) continue;
      if (el.id && SKIP_IDS[el.id]) continue;
      if (el.closest(SKIP_CLOSEST) && !el.classList.contains("mut") && !el.classList.contains("qnote") && !el.classList.contains("mz-legal") && el.tagName !== "P") continue;
      if (el.classList.contains("mz-legal") || el.closest(".mz-legal")) continue;
      /* Phone chrome already keeps a short legal line on screen and has its own i. */
      if (el.classList.contains("pm-legal") || el.closest(".pm-legal") || el.closest(".pm-pop") || el.closest(".pm-status")) continue;
      if (el.classList.contains("pw-legal") || el.classList.contains("pw-sub") || el.classList.contains("pw-net")) continue;
      if (el.closest("nav, .side, .tabs, .pills, .hd, .top, .pw-tabs, .pw-acts, .pm-appbar, .pm-dock")) continue;
      if (el.querySelector("button,input,textarea,select,table,ul,ol,.card")) continue;
      list.push(el);
    }
    return list;
  }

  function scan(root) {
    injectCss();
    var scopes = [];
    var i, id, el;
    if (root && root.nodeType === 1) scopes.push(root);
    else {
      for (i = 0; i < ROOT_IDS.length; i++) {
        id = ROOT_IDS[i];
        el = $(id);
        if (el) scopes.push(el);
      }
      try {
        document.querySelectorAll("[role='dialog'], .qnote, .pm-body, .pm-home, #mz-pw, #mz-mk").forEach(function (n) {
          var host = n;
          if (scopes.indexOf(host) < 0) scopes.push(host);
        });
      } catch (e) {}
    }
    for (i = 0; i < scopes.length; i++) {
      candidates(scopes[i]).forEach(function (node) {
        try { wrapElement(node); } catch (err) {}
      });
    }
    document.querySelectorAll(".mz-info-btn").forEach(function (btn) {
      var details = btn.getAttribute("aria-controls") ? $(btn.getAttribute("aria-controls")) : (btn.parentNode && btn.parentNode.parentNode && btn.parentNode.parentNode.querySelector(".mz-info-details"));
      if (details) bindToggle(btn, details);
    });
    return converted.slice();
  }

  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(function () {
      scanTimer = 0;
      scan();
    }, 60);
  }

  function hook() {
    injectCss();
    scan();
    if (window.__mzInfoMo) return;
    var mo = new MutationObserver(function () { scheduleScan(); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    window.__mzInfoMo = mo;
  }

  window.MZ_INFO = {
    build: BUILD,
    html: htmlBlock,
    wrap: wrapElement,
    scan: scan,
    hook: hook,
    isLegal: isLegalText,
    legalSummary: legalSummary,
    shortSummary: shortSummary,
    shouldWrap: shouldWrapText,
    bind: bindToggle,
    converted: function () { return converted.slice(); }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
})();
