/* 032d38o: Day 4 Xaman xApp plug and play (preview only).
   One switch turns on in-wallet signing and the compact layout together.
   Detection runs in <head> before the main menu, so there is no flash.
   Outside Xaman this file is a no-op: layout, controls, QR sign-in and
   saves stay exactly as they are. Testnet only. No em or en dashes. */
(function () {
  "use strict";

  /* Master plug-and-play switch. Set to false to disable the whole layer. */
  var SWITCH = { enabled: true };

  var TESTNET_HINT = "This is XRPL Testnet only. Nothing here is real money.";
  var state = {
    on: false,
    reason: "off",
    style: "",
    ott: "",
    account: "",
    landscape: false,
    readySent: false,
    switchOn: !!SWITCH.enabled
  };

  function qp() {
    try { return new URLSearchParams(window.location.search || ""); } catch (e) { return new URLSearchParams(); }
  }

  function detect() {
    if (!SWITCH.enabled) return { on: false, reason: "switch-off" };
    var q = qp();
    /* Preview-only test hook so we can check the compact layout without
       being inside the Xaman app. Never used as a real xApp signal. */
    var force = q.get("mzXapp") === "1";
    var ott = q.get("xAppToken") || q.get("xAppOTT") || q.get("xummOtt") || "";
    var style = q.get("xAppStyle") || q.get("xappstyle") || "";
    var webView = false;
    try { webView = !!(window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === "function"); } catch (e) {}
    var ua = "";
    try { ua = String(navigator.userAgent || ""); } catch (e) {}
    var uaHint = /Xaman|Xumm/i.test(ua);
    var on = !!(force || ott || style || webView);
    var reason = !on ? "browser" : (webView ? "webview" : (ott ? "ott" : (style ? "xAppStyle" : "preview-hook")));
    return { on: on, reason: reason, ott: ott, style: style, force: force, webView: webView, uaHint: uaHint };
  }

  function applyDetect() {
    var d = detect();
    state.on = d.on;
    state.reason = d.reason;
    state.style = d.style || "";
    state.ott = d.ott || "";
    try {
      var el = document.documentElement;
      if (d.on) {
        el.classList.add("mz-xapp");
        if (d.style) el.setAttribute("data-xapp-style", String(d.style).toLowerCase());
        el.setAttribute("data-mz-xapp", d.reason);
      } else {
        el.classList.remove("mz-xapp", "mz-xapp-land", "mz-xapp-port");
        el.removeAttribute("data-xapp-style");
        el.removeAttribute("data-mz-xapp");
      }
    } catch (e) {}
    return d;
  }

  /* Inject compact CSS immediately so the title menu never paints at
     full landscape size inside the smaller xApp window. */
  function injectCss() {
    if (document.getElementById("mz-xapp-css")) return;
    var s = document.createElement("style");
    s.id = "mz-xapp-css";
    s.textContent = [
      /* First paint: no white flash (Xaman xApp requirements). */
      "html.mz-xapp,html.mz-xapp body{background:transparent}",
      "html.mz-xapp.mz-xapp-ready,html.mz-xapp.mz-xapp-ready body,html.mz-xapp body.mz-title-on,html.mz-xapp body.boot-ready{background:#05040c}",
      "html.mz-xapp,html.mz-xapp body{width:100%;max-width:100%;min-height:100%;overflow:hidden;touch-action:manipulation;-webkit-text-size-adjust:100%}",
      "html.mz-xapp body{padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0);box-sizing:border-box}",
      "html.mz-xapp #loader{background:#05040c}",
      /* Title / main menu: one column, no overflow, 40px taps, 16px type. */
      "html.mz-xapp #mz-title{align-items:stretch;justify-content:flex-start}",
      "html.mz-xapp #mz-title .tt-wrap{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;width:100%;height:100%;max-width:100%;padding:8px 10px;gap:8px;overflow:auto;-webkit-overflow-scrolling:touch}",
      "html.mz-xapp #mz-title .tt-bear,html.mz-xapp #mz-title .tt-ship{width:min(42vw,180px);max-height:18vh;grid-column:auto}",
      "html.mz-xapp.mz-xapp-port #mz-title .tt-bear,html.mz-xapp.mz-xapp-port #mz-title .tt-ship{display:none}",
      "html.mz-xapp #mz-title .tt-logo{width:min(22vh,120px)}",
      "html.mz-xapp #mz-title .tt-btn,html.mz-xapp #mz-title button,html.mz-xapp #start button,html.mz-xapp #pathpick button,html.mz-xapp #pause button,html.mz-xapp #mz-econ .side button,html.mz-xapp #mz-econ .btn,html.mz-xapp #mz-real .tabs button,html.mz-xapp #mz-real .pills button,html.mz-xapp #mz-real .btn,html.mz-xapp .hud-btn,html.mz-xapp .tbtn{min-height:40px;min-width:40px;font-size:16px}",
      "html.mz-xapp #mz-title,html.mz-xapp #mz-econ,html.mz-xapp #mz-real,html.mz-xapp #pause,html.mz-xapp #start,html.mz-xapp #pathpick,html.mz-xapp #mz-settings{font-size:16px}",
      /* Markets and real-world panels fill the smaller window. */
      "html.mz-xapp #mz-econ{inset:0;border-radius:0;z-index:24010;flex-direction:column}",
      "html.mz-xapp #mz-econ .side{width:100%;flex:0 0 auto;flex-direction:row;flex-wrap:wrap;max-height:28vh;overflow:auto;border-right:0;border-bottom:1px solid #232c44}",
      "html.mz-xapp #mz-econ .main{flex:1;min-height:0}",
      "html.mz-xapp #mz-real{inset:0;border-radius:0}",
      "html.mz-xapp #mz-s1-beat,html.mz-xapp #mz-d3-lock{padding:8px}",
      "html.mz-xapp #mz-s1-beat .bx,html.mz-xapp #mz-d3-lock .bx{max-width:100%;max-height:100%;overflow:auto}",
      /* Landscape inside Xaman, only if the viewport is actually wide. */
      "html.mz-xapp.mz-xapp-land #mz-title .tt-wrap{flex-direction:row;flex-wrap:nowrap;align-items:center;justify-content:space-between}",
      "html.mz-xapp.mz-xapp-land #mz-title .tt-bear,html.mz-xapp.mz-xapp-land #mz-title .tt-ship{display:block;width:min(22vw,140px);max-height:40vh}",
      "html.mz-xapp.mz-xapp-land #mz-econ{flex-direction:row}",
      "html.mz-xapp.mz-xapp-land #mz-econ .side{width:160px;flex:0 0 160px;flex-direction:column;max-height:none;border-bottom:0;border-right:1px solid #232c44}",
      "html.mz-xapp #mz-xapp-banner{position:fixed;left:8px;right:8px;bottom:8px;z-index:23990;background:rgba(8,14,28,.92);color:#eef2fa;border:1px solid rgba(240,199,94,.4);border-radius:10px;padding:8px 10px;font:16px/1.35 system-ui,sans-serif;pointer-events:none}",
      "html.mz-xapp #mz-xapp-banner b{color:#f0c75e}"
    ].join("");
    var host = document.head || document.documentElement;
    host.appendChild(s);
  }

  function layoutMode() {
    if (!state.on) return "off";
    var w = 0, h = 0;
    try { w = window.innerWidth || document.documentElement.clientWidth || 0; } catch (e) {}
    try { h = window.innerHeight || document.documentElement.clientHeight || 0; } catch (e) {}
    /* Landscape only when the window is actually wider than it is tall.
       If Xaman keeps the shell in portrait, we stay on the compact portrait layout. */
    var land = w > h && w >= 500;
    state.landscape = land;
    try {
      document.documentElement.classList.toggle("mz-xapp-land", land);
      document.documentElement.classList.toggle("mz-xapp-port", !land);
    } catch (e) {}
    return land ? "landscape" : "portrait";
  }

  function xappPost(cmd, extra) {
    if (!state.on) return false;
    var msg = { command: cmd };
    if (extra) {
      var k;
      for (k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) msg[k] = extra[k];
    }
    try {
      if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === "function") {
        window.ReactNativeWebView.postMessage(JSON.stringify(msg));
        return true;
      }
    } catch (e) {}
    try {
      if (window.__mzXapp && window.__mzXapp._posted) window.__mzXapp._posted.push(msg);
    } catch (e2) {}
    return false;
  }

  function uuidFrom(url) {
    var s = String(url || "");
    var m = s.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    return m ? m[0] : "";
  }

  function isXamanSignUrl(url) {
    var s = String(url || "");
    if (!s) return false;
    return /xumm\.app\/sign|xumm:\/\/|xaman\.app\/sign|link\.xumm\.app|xumm\.app\/payload/i.test(s) && !!uuidFrom(s);
  }

  function openSignRequest(payloadOrUuid) {
    if (!state.on) return { ok: false, reason: "not-xapp" };
    var uuid = "";
    if (typeof payloadOrUuid === "string") uuid = uuidFrom(payloadOrUuid) || payloadOrUuid;
    else if (payloadOrUuid && typeof payloadOrUuid === "object") {
      uuid = payloadOrUuid.uuid || (payloadOrUuid.next && (uuidFrom(payloadOrUuid.next.always) || uuidFrom(payloadOrUuid.next.no_push_msg_received))) || "";
    }
    if (!uuid) return { ok: false, reason: "no-uuid" };
    xappPost("openSignRequest", { uuid: uuid });
    return { ok: true, uuid: uuid, via: "xapp" };
  }

  function openBrowser(url) {
    if (!state.on) return false;
    xappPost("openBrowser", { url: String(url || "") });
    return true;
  }

  function sendReady() {
    if (!state.on || state.readySent) return;
    state.readySent = true;
    xappPost("ready");
    try { document.documentElement.classList.add("mz-xapp-ready"); } catch (e) {}
  }

  function hookSigning() {
    if (!state.on || window.__mzXappOpenHook) return;
    window.__mzXappOpenHook = true;
    var rawOpen = window.open;
    window.open = function (url, name, specs) {
      try {
        if (state.on && isXamanSignUrl(url)) {
          openSignRequest(url);
          return null;
        }
        if (state.on && url && /^(https?:)?\/\//i.test(String(url)) && !isSameOrigin(url)) {
          /* External pages must use openBrowser inside an xApp (Xaman requirements).
             Sign URLs are handled above. Other http links open in the OS browser. */
          openBrowser(url);
          return null;
        }
      } catch (e) {}
      return rawOpen ? rawOpen.call(window, url, name, specs) : null;
    };
    document.addEventListener("click", function (ev) {
      if (!state.on) return;
      var a = ev.target && ev.target.closest && ev.target.closest("a[href]");
      if (!a) return;
      var href = a.getAttribute("href") || "";
      if (isXamanSignUrl(href)) {
        ev.preventDefault();
        ev.stopPropagation();
        openSignRequest(href);
      }
    }, true);
  }

  function isSameOrigin(url) {
    try { return new URL(url, window.location.href).origin === window.location.origin; } catch (e) { return false; }
  }

  function listenNative() {
    if (!state.on) return;
    function onMsg(ev) {
      var data = ev && ev.data;
      if (typeof data === "string") {
        try { data = JSON.parse(data); } catch (e) { return; }
      }
      if (!data || typeof data !== "object") return;
      try {
        if (data.method === "payloadResolved" || data.event === "payload" || data.command === "payloadResolved") {
          var detail = { uuid: data.uuid || (data.payload && data.payload.uuid) || "", signed: !!(data.signed || data.data && data.data.signed) };
          document.dispatchEvent(new CustomEvent("mz-xapp-payload", { detail: detail }));
        }
        if (data.account || (data.ott && data.ott.account)) {
          state.account = data.account || data.ott.account;
        }
      } catch (e) {}
    }
    window.addEventListener("message", onMsg);
    document.addEventListener("message", onMsg);
  }

  function banner() {
    if (!state.on || document.getElementById("mz-xapp-banner")) return;
    function go() {
      if (document.getElementById("mz-xapp-banner")) return;
      var b = document.createElement("div");
      b.id = "mz-xapp-banner";
      b.setAttribute("role", "status");
      b.innerHTML = "<b>Xaman xApp</b> Sign requests open in this wallet. " + TESTNET_HINT;
      (document.body || document.documentElement).appendChild(b);
      setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 6000);
    }
    if (document.body) go();
    else document.addEventListener("DOMContentLoaded", go);
  }

  function watchReady() {
    if (!state.on) return;
    function check() {
      try {
        var loader = document.getElementById("loader");
        var gone = !loader || loader.classList.contains("gone") || loader.classList.contains("done");
        var ready = document.body && (document.body.classList.contains("boot-ready") || document.body.classList.contains("mz-title-on"));
        if (gone || ready) sendReady();
      } catch (e) {}
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", check);
    else check();
    setTimeout(sendReady, 4000);
    try {
      var mo = new MutationObserver(check);
      mo.observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["class"] });
    } catch (e) {}
  }

  /* Public plug-and-play API. Other game code can ask, but does not have to. */
  function publish() {
    window.MZ_XAPP_SWITCH = SWITCH;
    window.MZ_XAPP = {
      build: "032d38o",
      enabled: SWITCH.enabled,
      on: state.on,
      reason: state.reason,
      style: state.style,
      landscape: function () { return state.landscape; },
      account: function () { return state.account || ""; },
      sign: openSignRequest,
      openSignRequest: openSignRequest,
      openBrowser: openBrowser,
      ready: sendReady,
      isXamanSignUrl: isXamanSignUrl,
      testnet: true,
      docs: {
        xapps: "https://docs.xaman.dev/environments/xapps-dapps",
        sign: "https://docs.xaman.dev/js-ts-sdk/examples-user-stories/sign-requests-payloads/xapp",
        requirements: "https://docs.xaman.dev/environments/xapps-dapps/requirements",
        review: "https://docs.xaman.dev/environments/xapps-dapps/xapp-publishing-and-review",
        style: "https://docs.xaman.dev/environments/xapps-dapps/style-guide"
      }
    };
    window.__mzXapp = window.MZ_XAPP;
    window.__mzXapp._posted = window.__mzXapp._posted || [];
  }

  /* Run now, in <head>, before the main menu markup is parsed. */
  var first = applyDetect();
  if (first.on) {
    injectCss();
    layoutMode();
  }
  publish();
  if (!first.on) return;

  function onResize() { layoutMode(); }
  try {
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
  } catch (e) {}
  hookSigning();
  listenNative();
  watchReady();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { layoutMode(); banner(); });
  else { layoutMode(); banner(); }
})();
