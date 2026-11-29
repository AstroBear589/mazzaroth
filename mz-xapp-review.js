/* 032d39q: Xaman xApp review layer (preview). Loaded as one extra script.
   Active only in embedded mode (xAppToken, ?embed=xapp, or UA xumm/xapp|xaman).
   Outside that, this file is a no-op. Testnet only. TestXRP label.
   No wallet brand names in the game UI. Never stores or prints API secrets. */
(function () {
  "use strict";

  var BUILD = "032d39q";
  var SUPPORT = "support@astrobear589.com";
  var LEGAL = "legal@astrobear589.com";
  var PRIVACY = "privacy.html";
  var TERMS = "terms.html";
  var RISK = "risk.html";
  var SDK_SRC = "https://xumm.app/assets/cdn/xumm.min.js";
  var PAYLOAD_URLS = ["/api/xumm/payload", "/api/xaman/payload"];
  var CONNECT_RE = /^\s*(connect(\s+a)?(\s+browser)?\s+wallet|link\s+a\s+wallet|connect\s+xaman|reconnect\s+xaman|sign\s+in\s+with\s+xaman|sign\s+in\s+with\s+xumm|login\s+with\s+xaman|login\s+with\s+xumm|disconnect\s+xaman|disconnect\s+xumm|use\s+xaman\s+in\s+this\s+app|sign\s+in\s+with\s+wallet)\s*$/i;
  var BRAND_UI_RE = /\b(xaman|xumm|magnetic)\b/i;

  var state = {
    on: false,
    reason: "browser",
    style: "",
    ott: false,
    account: "",
    network: "",
    sdk: null,
    sdkReady: false,
    payloadBackend: "unknown"
  };

  function qp() {
    try { return new URLSearchParams(location.search || ""); } catch (e) { return new URLSearchParams(); }
  }

  /* Same embedded-mode test as the 032d39o head snippet. */
  function detect() {
    var q = "";
    var ua = "";
    try { q = location.search || ""; } catch (e) {}
    try { ua = String(navigator.userAgent || ""); } catch (e2) {}
    var ott = /[?&]xAppToken=/.test(q);
    var embed = /[?&]embed=xapp(?:&|$)/i.test(q);
    var uaHit = /xumm\/xapp|xaman/i.test(ua);
    var on = !!(ott || embed || uaHit || window.__mzEmbed);
    var reason = ott ? "ott" : (uaHit ? "ua" : (embed ? "embed" : (window.__mzEmbed ? "flag" : "browser")));
    var style = "";
    try { style = qp().get("xAppStyle") || qp().get("xappstyle") || ""; } catch (e3) {}
    return { on: on, reason: reason, ott: ott, embed: embed, uaHit: uaHit, style: style };
  }

  function isRealHost() {
    return !!(state.ott || state.reason === "ua" || (function () {
      try { return !!(window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === "function"); }
      catch (e) { return false; }
    })());
  }

  function applyDetect() {
    var d = detect();
    state.on = d.on;
    state.reason = d.reason;
    state.ott = d.ott;
    state.style = d.style || "";
    try {
      var el = document.documentElement;
      if (d.on) {
        el.classList.add("mz-xar");
        el.setAttribute("data-mz-xar", d.reason);
        if (d.style) el.setAttribute("data-xapp-style", String(d.style).toLowerCase());
      }
    } catch (e) {}
    return d;
  }

  function injectCss() {
    if (document.getElementById("mz-xar-css")) return;
    var s = document.createElement("style");
    s.id = "mz-xar-css";
    s.textContent = [
      "html.mz-xar #mz-xapp-banner{display:none!important}",
      "html.mz-xar[data-xapp-style=light],html.mz-xar[data-xapp-style=LIGHT]{color-scheme:light}",
      "html.mz-xar[data-xapp-style=dark],html.mz-xar[data-xapp-style=moonlight],html.mz-xar[data-xapp-style=royal],html.mz-xar[data-xapp-style=DARK],html.mz-xar[data-xapp-style=MOONLIGHT],html.mz-xar[data-xapp-style=ROYAL]{color-scheme:dark}",
      "html.mz-xar #dv-xaman,html.mz-xar [data-k=tap-xaman],html.mz-xar .xm-box,html.mz-xar .xm-how,html.mz-xar .mz-xar-hide-connect{display:none!important}",
      "html.mz-xar #mz-xar-legal{display:none;position:fixed;left:8px;right:8px;top:max(8px,env(safe-area-inset-top,0px));bottom:auto;z-index:23980;align-items:center;gap:8px;background:rgba(8,12,24,.92);color:#eef2fa;border:1px solid rgba(240,199,94,.45);border-radius:10px;padding:8px 10px;font:16px/1.35 system-ui,sans-serif;pointer-events:auto;box-sizing:border-box;max-width:100%}",
      "html.mz-xar body.mz-title-on #mz-xar-legal,html.mz-xar body.mz-phonemenu-on #mz-xar-legal,html.mz-xar body.mz-settings-on #mz-xar-legal{display:flex}",
      "html.mz-xar body.mz-inplay #mz-xar-legal,html.mz-xar body.on-foot #mz-xar-legal,html.mz-xar.mz-embed-play #mz-xar-legal{display:none!important}",
      "html.mz-xar #mz-xar-legal p{margin:0;flex:1;min-width:0;font-size:16px}",
      "html.mz-xar #mz-xar-legal a{color:#f0c75e;text-decoration:underline}",
      "html.mz-xar #mz-xar-info{flex:0 0 40px;width:40px;height:40px;min-width:40px;min-height:40px;border-radius:20px;border:1px solid rgba(240,199,94,.6);background:#161b2e;color:#f0c75e;font:700 16px/1 system-ui,sans-serif;cursor:pointer}",
      "html.mz-xar #mz-xar-panel{display:none;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:23990;width:min(420px,calc(100vw - 24px));max-height:min(70vh,560px);overflow:auto;background:#0c1020;color:#eef2fa;border:1px solid rgba(240,199,94,.5);border-radius:12px;padding:16px;font:16px/1.4 system-ui,sans-serif;box-sizing:border-box}",
      "html.mz-xar #mz-xar-panel.open{display:block}",
      "html.mz-xar body.mz-inplay #mz-xar-panel,html.mz-xar body.on-foot #mz-xar-panel,html.mz-xar.mz-embed-play #mz-xar-panel{display:none!important}",
      "html.mz-xar #mz-xar-panel h2{margin:0 0 8px;font-size:18px;color:#f0c75e}",
      "html.mz-xar #mz-xar-panel p{margin:0 0 8px}",
      "html.mz-xar #mz-xar-panel a{color:#f0c75e}",
      "html.mz-xar #mz-xar-panel .mz-xar-close{min-width:40px;min-height:40px;font-size:16px;margin-top:8px}",
      "html.mz-xar #mz-xar-frame{position:fixed;inset:8%;z-index:23995;display:none;background:#0c1020;border:1px solid rgba(240,199,94,.5);border-radius:12px;overflow:hidden}",
      "html.mz-xar #mz-xar-frame.open{display:flex;flex-direction:column}",
      "html.mz-xar body.mz-inplay #mz-xar-frame,html.mz-xar body.on-foot #mz-xar-frame{display:none!important}",
      "html.mz-xar #mz-xar-frame iframe{flex:1;width:100%;border:0;background:#fff}",
      "html.mz-xar #mz-xar-frame .mz-xar-close{min-height:40px;font-size:16px}"
    ].join("");
    (document.head || document.documentElement).appendChild(s);
  }

  function hideConnect(root) {
    if (!state.on) return;
    var scope = root && root.querySelectorAll ? root : document;
    try {
      var nodes = scope.querySelectorAll ? scope.querySelectorAll("button, a, [role=button]") : [];
      var i, el, txt;
      for (i = 0; i < nodes.length; i++) {
        el = nodes[i];
        if (el.id === "mz-xar-info" || (el.closest && el.closest("#mz-xar-legal, #mz-xar-panel, #mz-xar-frame"))) continue;
        txt = (el.getAttribute && (el.getAttribute("aria-label") || "")) + " " + (el.textContent || "");
        txt = String(txt).replace(/\s+/g, " ").trim();
        if (CONNECT_RE.test(txt) || el.id === "dv-xaman" || (el.getAttribute && el.getAttribute("data-k") === "tap-xaman")) {
          el.classList.add("mz-xar-hide-connect");
          el.setAttribute("hidden", "");
          el.setAttribute("aria-hidden", "true");
        }
      }
    } catch (e) {}
  }

  function watchConnect() {
    hideConnect(document);
    try {
      var mo = new MutationObserver(function (muts) {
        var i;
        for (i = 0; i < muts.length; i++) {
          if (muts[i].addedNodes && muts[i].addedNodes.length) hideConnect(muts[i].target || document);
        }
      });
      mo.observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
  }

  function isSameOrigin(url) {
    try { return new URL(url, location.href).origin === location.origin; } catch (e) { return false; }
  }

  function isHttpUrl(url) {
    try {
      var u = new URL(url, location.href);
      return u.protocol === "http:" || u.protocol === "https:" || u.protocol === "mailto:";
    } catch (e) { return false; }
  }

  function postNative(cmd, extra) {
    var msg = { command: cmd };
    var k;
    if (extra) for (k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) msg[k] = extra[k];
    try {
      if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === "function") {
        window.ReactNativeWebView.postMessage(JSON.stringify(msg));
        return true;
      }
    } catch (e) {}
    return false;
  }

  function openBrowser(url) {
    if (!state.on) return false;
    var href = String(url || "");
    if (!href) return false;
    try {
      if (state.sdk && state.sdk.xapp && typeof state.sdk.xapp.openBrowser === "function") {
        state.sdk.xapp.openBrowser({ url: href });
        return true;
      }
    } catch (e) {}
    return postNative("openBrowser", { url: href });
  }

  function openSignRequest(uuid) {
    if (!state.on) return { ok: false, reason: "not-embedded" };
    var id = String(uuid || "").trim();
    if (!id) return { ok: false, reason: "no-uuid" };
    if (state.network && !/^TESTNET$/i.test(state.network) && !/^TEST/i.test(state.network)) {
      return { ok: false, reason: "testnet-only" };
    }
    try {
      if (state.sdk && state.sdk.xapp && typeof state.sdk.xapp.openSignRequest === "function") {
        state.sdk.xapp.openSignRequest({ uuid: id });
        return { ok: true, uuid: id, via: "sdk" };
      }
    } catch (e) {}
    postNative("openSignRequest", { uuid: id });
    return { ok: true, uuid: id, via: "native" };
  }

  function legalPages() {
    return /\/(privacy|terms|risk|creators|operators|share)\.html(?:[?#]|$)/i;
  }

  function openLegalPage(href) {
    var url = new URL(href, location.href);
    var frame = document.getElementById("mz-xar-frame");
    if (!frame) {
      frame = document.createElement("div");
      frame.id = "mz-xar-frame";
      frame.innerHTML = '<button type="button" class="mz-xar-close">Close</button><iframe title="Legal"></iframe>';
      (document.body || document.documentElement).appendChild(frame);
      frame.querySelector(".mz-xar-close").addEventListener("click", function () {
        frame.classList.remove("open");
        var ifr = frame.querySelector("iframe");
        if (ifr) ifr.src = "about:blank";
      });
    }
    var ifr = frame.querySelector("iframe");
    if (ifr) ifr.src = url.pathname + url.search + url.hash;
    frame.classList.add("open");
    var panel = document.getElementById("mz-xar-panel");
    if (panel) panel.classList.remove("open");
  }

  function hookLinks() {
    if (!state.on || window.__mzXarHook) return;
    window.__mzXarHook = true;
    document.addEventListener("click", function (ev) {
      if (!state.on) return;
      var a = ev.target && ev.target.closest && ev.target.closest("a[href]");
      if (!a || (a.closest && a.closest("#mz-xar-frame"))) return;
      if (a.closest && a.closest("#mz-xar-legal, #mz-xar-panel") && legalPages().test(a.getAttribute("href") || "")) {
        ev.preventDefault();
        ev.stopPropagation();
        openLegalPage(a.href);
        return;
      }
      var href = a.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#" || /^(javascript:|tel:)/i.test(href)) return;
      var abs = a.href || href;
      var external = !isSameOrigin(abs) || a.getAttribute("target") === "_blank";
      if (external && isHttpUrl(abs)) {
        ev.preventDefault();
        ev.stopPropagation();
        openBrowser(abs);
      }
    }, true);

    var rawOpen = window.open;
    window.open = function (url, name, specs) {
      try {
        if (state.on && url && isHttpUrl(url) && !isSameOrigin(url)) {
          openBrowser(url);
          return null;
        }
      } catch (e) {}
      return rawOpen ? rawOpen.call(window, url, name, specs) : null;
    };
  }

  function legalBar() {
    if (!state.on || document.getElementById("mz-xar-legal")) return;
    function go() {
      if (document.getElementById("mz-xar-legal")) return;
      var bar = document.createElement("div");
      bar.id = "mz-xar-legal";
      bar.setAttribute("role", "contentinfo");
      bar.innerHTML = '<p>Testnet only. TestXRP is not real money. <a href="mailto:' + SUPPORT + '">Support</a> · <a href="' + PRIVACY + '">Privacy</a> · <a href="' + TERMS + '">Terms</a></p><button type="button" id="mz-xar-info" aria-label="More legal information">i</button>';
      var panel = document.createElement("div");
      panel.id = "mz-xar-panel";
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-labelledby", "mz-xar-panel-title");
      panel.innerHTML = [
        "<h2 id=\"mz-xar-panel-title\">Support and legal</h2>",
        "<p>The Mazzaroth is a Testnet game. In-game balances are TestXRP and are not real money.</p>",
        "<p>Support: <a href=\"mailto:" + SUPPORT + "\">" + SUPPORT + "</a></p>",
        "<p>Legal: <a href=\"mailto:" + LEGAL + "\">" + LEGAL + "</a></p>",
        "<p><a href=\"" + PRIVACY + "\">Privacy policy</a> · <a href=\"" + TERMS + "\">Terms of use</a> · <a href=\"" + RISK + "\">Risk disclosure</a></p>",
        "<p>Made by Astro Bear Star Cubs. Not affiliated with the wallet app that opened this game.</p>",
        "<button type=\"button\" class=\"mz-xar-close\">Close</button>"
      ].join("");
      (document.body || document.documentElement).appendChild(bar);
      (document.body || document.documentElement).appendChild(panel);
      document.getElementById("mz-xar-info").addEventListener("click", function () {
        panel.classList.add("open");
      });
      panel.querySelector(".mz-xar-close").addEventListener("click", function () {
        panel.classList.remove("open");
      });
    }
    if (document.body) go();
    else document.addEventListener("DOMContentLoaded", go);
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var el = document.createElement("script");
      el.src = src;
      el.async = true;
      el.onload = function () { resolve(); };
      el.onerror = function () { reject(new Error("load-failed")); };
      (document.head || document.documentElement).appendChild(el);
    });
  }

  function publicApiKey() {
    try {
      var k = window.MZ_XAMAN_KEY;
      return (typeof k === "string" && k.length > 8) ? k : "";
    } catch (e) { return ""; }
  }

  function setAccount(addr, network) {
    if (addr) state.account = String(addr);
    if (network) state.network = String(network);
    try { window.__mzXappAccount = state.account; } catch (e) {}
    try {
      document.dispatchEvent(new CustomEvent("mz-xapp-account", {
        detail: { account: state.account, network: state.network, testnet: isTestnet() }
      }));
    } catch (e2) {}
    publish();
  }

  function isTestnet() {
    var n = String(state.network || "");
    if (!n) return true;
    return /TEST/i.test(n);
  }

  function sendReady() {
    try {
      if (state.sdk && state.sdk.xapp && typeof state.sdk.xapp.ready === "function") state.sdk.xapp.ready();
      else postNative("ready");
    } catch (e) {}
  }

  function initSdk() {
    if (!state.on || !isRealHost()) {
      sendReady();
      return Promise.resolve();
    }
    var chain = Promise.resolve();
    if (!publicApiKey()) {
      chain = loadScript("js/xaman-cfg.js").catch(function () {});
    }
    return chain.then(function () {
      if (typeof window.Xumm !== "function") return loadScript(SDK_SRC);
    }).then(function () {
      var key = publicApiKey();
      if (!key || typeof window.Xumm !== "function") {
        sendReady();
        return;
      }
      /* Public API key only. Never pass or read an API secret here. Do not call authorize(). */
      var xumm = new window.Xumm(key);
      state.sdk = xumm;
      var done = function () { sendReady(); state.sdkReady = true; publish(); };
      try {
        if (typeof xumm.on === "function") {
          xumm.on("ready", done);
          xumm.on("success", function () {
            Promise.resolve(xumm.user && xumm.user.account).then(function (acct) {
              return Promise.resolve(xumm.user && xumm.user.networkType).then(function (net) {
                setAccount(acct || "", net || "");
              });
            }).catch(function () {});
          });
        }
      } catch (e) {}
      try {
        Promise.resolve(xumm.user && xumm.user.account).then(function (acct) {
          return Promise.resolve(xumm.user && xumm.user.networkType).then(function (net) {
            if (acct) setAccount(acct, net || "");
          });
        }).catch(function () {});
      } catch (e2) {}
      setTimeout(done, 4000);
    }).catch(function () { sendReady(); });
  }

  /* Sign requests must be created on a server (backend payload creation only). */
  function createSignRequest(txjson, opts) {
    opts = opts || {};
    if (!state.on) return Promise.resolve({ ok: false, reason: "not-embedded" });
    if (!isTestnet()) {
      return Promise.resolve({
        ok: false,
        reason: "testnet-only",
        message: "This game is Testnet only. Switch this wallet to the XRPL Testnet to sign in-game transactions."
      });
    }
    if (state.payloadBackend === "missing") {
      return Promise.resolve(backendNeeded());
    }
    var i = 0;
    function tryNext() {
      if (i >= PAYLOAD_URLS.length) {
        state.payloadBackend = "missing";
        return Promise.resolve(backendNeeded());
      }
      var url = PAYLOAD_URLS[i++];
      return fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          txjson: txjson,
          options: { submit: true, return_url: { app: "https://xumm.app" } },
          user_account: state.account || undefined,
          testnet: true
        })
      }).then(function (res) {
        if (!res.ok) return tryNext();
        return res.json().then(function (j) {
          var uuid = j && (j.uuid || j.payload || (j.data && j.data.uuid));
          state.payloadBackend = "ok";
          if (uuid && opts.open !== false) openSignRequest(uuid);
          return { ok: true, uuid: uuid, via: "backend", url: url };
        });
      }).catch(function () { return tryNext(); });
    }
    return tryNext();
  }

  function backendNeeded() {
    return {
      ok: false,
      reason: "backend-missing",
      need: "Add a server route (for example POST /api/xumm/payload) that uses the app API secret only on the server, creates a Testnet sign request, and returns the payload uuid. The developer console has backend payload creation only turned on, so the browser cannot create payloads. Do not put the API secret in client code."
    };
  }

  function publish() {
    window.MZ_XAPP_REVIEW = {
      build: BUILD,
      on: state.on,
      reason: state.reason,
      style: state.style,
      account: function () { return state.account || ""; },
      network: function () { return state.network || ""; },
      testnet: isTestnet,
      sdkReady: state.sdkReady,
      openBrowser: openBrowser,
      openSignRequest: openSignRequest,
      createSignRequest: createSignRequest,
      payloadBackend: state.payloadBackend,
      testXrpLabel: "TestXRP"
    };
  }

  var first = applyDetect();
  publish();
  if (!first.on) return;
  injectCss();
  hookLinks();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      legalBar();
      watchConnect();
    });
  } else {
    legalBar();
    watchConnect();
  }
  initSdk();
})();
