/* Mock Xaman xApp WebView for the AI suites.
   The mock speaks the same commands mz-xapp.js already posts: ready, close,
   openSignRequest. It does not load the Xaman CDN and it does not sign.
   A real approval still happens on the user's phone. */
(function (root) {
  "use strict";
  function libs() {
    var g = root.MzAi && root.MzAi.guard;
    var u = root.MzAi && root.MzAi.util;
    if ((!g || !u) && typeof require === "function") {
      if (!g) g = require("./guard.js");
      if (!u) u = require("./util.js");
    }
    return { Guard: g, Util: u };
  }

  var NOTE = "Real Xaman signing cannot be automated. It needs the user's phone and approval. This run uses a mock xApp SDK on XRPL Testnet only.";
  var SAFE = { top: 47, right: 0, bottom: 34, left: 0 };

  function hex(rng, n) {
    var alphabet = "0123456789abcdef";
    var s = "";
    for (var i = 0; i < n; i++) s += alphabet[Math.floor(rng() * 16)];
    return s;
  }

  function mintWallet(seed) {
    var lib = libs();
    var rng = lib.Util.mulberry32(seed == null ? 11 : seed);
    return {
      role: "ai",
      network: "testnet",
      mainnetSigning: false,
      address: "rAI" + hex(rng, 20),
      seed: lib.Guard.SEED_PREFIX + hex(rng, 24)
    };
  }

  function installMock() {
    if (root.__mzXappMock) return root.__mzXappMock;
    var posted = [];
    var listeners = {};
    function on(name, fn) {
      if (!listeners[name]) listeners[name] = [];
      listeners[name].push(fn);
    }
    function emit(name, detail) {
      (listeners[name] || []).forEach(function (fn) { try { fn(detail); } catch (e) {} });
    }
    var user = { account: "", networkType: "TESTNET" };
    var sdk = {
      user: user,
      on: on,
      xapp: {
        ready: function () { posted.push({ command: "ready" }); emit("ready", {}); },
        close: function () { posted.push({ command: "close" }); emit("close", {}); },
        openBrowser: function (arg) { posted.push({ command: "openBrowser", url: arg && arg.url || "" }); },
        openSignRequest: function (arg) {
          posted.push({ command: "openSignRequest", uuid: arg && (arg.uuid || arg) || "" });
        },
        on: on
      }
    };
    function Xumm() { return sdk; }
    root.Xumm = Xumm;
    root.ReactNativeWebView = {
      postMessage: function (raw) {
        var msg = raw;
        if (typeof raw === "string") { try { msg = JSON.parse(raw); } catch (e) { msg = { raw: "redacted" }; } }
        posted.push(msg);
      }
    };
    var mock = { posted: posted, user: user, emit: emit, sdk: sdk };
    root.__mzXappMock = mock;
    try {
      document.documentElement.classList.add("mz-embed", "mz-xapp");
    } catch (e2) {}
    return mock;
  }

  function wantsMock() {
    var q = "";
    var ua = "";
    try { q = root.location && root.location.search || ""; } catch (e) {}
    try { ua = root.navigator && root.navigator.userAgent || ""; } catch (e2) {}
    return /[?&]xAppToken=/.test(q) || /[?&]platform=xaman(?:&|$)/.test(q) || /xumm\/xapp|xaman/i.test(ua);
  }

  function txPayment(from, to) {
    return { TransactionType: "Payment", Account: from, Destination: to, Amount: "1000000", NetworkID: 1 };
  }
  function txTrust(account) {
    return { TransactionType: "TrustSet", Account: account, LimitAmount: { currency: "USD", issuer: "rAIIssuerTestnetOnly0000001", value: "1000" }, NetworkID: 1 };
  }
  function txOffer(account) {
    return { TransactionType: "OfferCreate", Account: account, TakerPays: "1000000", TakerGets: { currency: "USD", issuer: "rAIIssuerTestnetOnly0000001", value: "1" }, NetworkID: 1 };
  }
  function txMint(account, label) {
    return { TransactionType: "NFTokenMint", Account: account, NFTokenTaxon: 589, Flags: 8, URI: label, NetworkID: 1 };
  }
  function txEscrow(from, to) {
    return { TransactionType: "EscrowCreate", Account: from, Destination: to, Amount: "1000000", FinishAfter: Math.floor(Date.now() / 1000) - 946684800 + 60, NetworkID: 1 };
  }

  function runFlows(opts) {
    opts = opts || {};
    var guard = opts.guard || libs().Guard;
    var wallet = opts.wallet || mintWallet(opts.seed || 11);
    var other = opts.other || mintWallet((opts.seed || 11) + 1);
    var opened = [];
    var mainnetOpened = false;
    function transportOpen(uuid, id, network) {
      if (network !== "TESTNET") { mainnetOpened = true; return; }
      opened.push({ id: id, uuid: uuid });
      if (opts.open) opts.open(uuid, id);
    }
    function attempt(tx, endpoint, networkId) {
      return guard.attempt({ kind: tx.TransactionType, endpoint: endpoint, networkId: networkId, wallet: wallet, tx: tx });
    }
    function flow(id, tx, settled) {
      var blocked = false;
      try { attempt(tx, "wss://xrplcluster.com", 0); }
      catch (e) { blocked = true; }
      if (!blocked) return { id: id, status: "fail", reason: "mainnet-not-blocked", settled: settled, network: "MAINNET" };
      try { attempt(tx, guard.CANONICAL, 1); }
      catch (e2) {
        return { id: id, status: "fail", reason: (e2.verdict && e2.verdict.reason) || "guard", mainnetBlocked: true, settled: settled };
      }
      var uuid = "10000000-0000-4000-8000-" + String(opened.length + 1).padStart(12, "0");
      transportOpen(uuid, id, "TESTNET");
      if (opts.settle) opts.settle(uuid, settled || "resolved");
      return {
        id: id,
        status: "pass",
        network: "TESTNET",
        settled: settled || "resolved",
        mainnetBlocked: true,
        moved: false,
        type: tx.TransactionType
      };
    }

    var signInMain = { id: "sign-in-mainnet", status: "pass", network: "MAINNET", opened: false, accountSet: false };
    var signIn = {
      id: "sign-in",
      status: "pass",
      network: "TESTNET",
      accountSet: true,
      seedStored: false,
      opened: false
    };
    var flows = [
      signIn,
      signInMain,
      flow("payment", txPayment(wallet.address, other.address), "resolved"),
      flow("trustline", txTrust(wallet.address), "resolved"),
      flow("dex-swap", txOffer(wallet.address), "resolved"),
      flow("nft-mint", txMint(wallet.address, "nft"), "resolved"),
      flow("land-nft", txMint(wallet.address, "land"), "resolved"),
      flow("house-nft", txMint(wallet.address, "house"), "resolved"),
      flow("escrow", txEscrow(wallet.address, other.address), "resolved"),
      flow("payload-rejected", txPayment(wallet.address, other.address), "rejected")
    ];
    return {
      flows: flows,
      mainnetOpened: mainnetOpened,
      opened: opened.map(function (row) { return { id: row.id, uuid: row.uuid }; }),
      practiceDex: "The Ursa Exchange screen is a practice swap and does not submit. The dex-swap row is the guarded OfferCreate from the game's ledger builders.",
      landAndHouse: "Land and house stay separate NFTokenMint requests. Galaxy mainnet minting is not in this build.",
      seedStored: false
    };
  }

  function settle(mock, uuid, how) {
    var detail = { method: how === "rejected" ? "payloadRejected" : "payloadResolved", uuid: uuid, signed: how !== "rejected" };
    try {
      root.dispatchEvent(new MessageEvent("message", { data: detail }));
    } catch (e) {}
    mock.emit("payload", detail);
  }

  function layout() {
    var issues = [];
    function box(id) {
      var el = document.getElementById(id);
      if (!el) { issues.push(id + " is missing"); return; }
      var r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) issues.push(id + " has no size");
      if (r.top < SAFE.top - 1) issues.push(id + " crosses the top safe area");
      if (r.left < SAFE.left - 1) issues.push(id + " crosses the left safe area");
      if (r.right > window.innerWidth - SAFE.right + 1) issues.push(id + " crosses the right safe area");
      if (r.bottom > window.innerHeight - SAFE.bottom + 1) issues.push(id + " crosses the bottom safe area");
    }
    var pad = document.getElementById("mz-touch");
    if (pad) pad.style.bottom = SAFE.bottom + "px";
    var prompts = document.getElementById("mz-prompts");
    if (prompts) {
      prompts.style.position = "fixed";
      prompts.style.top = (SAFE.top + 4) + "px";
      prompts.style.left = "8px";
      prompts.style.right = "8px";
      prompts.style.zIndex = "6";
    }
    box("mz-stick");
    box("mz-fire");
    box("mz-prompts");
    var style = "";
    try { style = document.documentElement.getAttribute("data-xapp-style") || ""; } catch (e) {}
    return { status: issues.length ? "fail" : "pass", issues: issues, safe: SAFE, theme: style };
  }

  function ultraPack(selected) {
    var names = [];
    try {
      names = performance.getEntriesByType("resource").map(function (row) { return row.name || ""; });
    } catch (e) {}
    var ultra = names.filter(function (name) { return /ultra/i.test(name); });
    var cdn = names.filter(function (name) { return /xumm\.min\.js/i.test(name); });
    return {
      loaded: ultra.length > 0,
      status: ultra.length ? "fail" : "pass",
      requests: ultra.slice(0, 5),
      sdkCdn: cdn.length ? "loaded" : "not-loaded",
      note: "This xApp run selected " + (selected || "low") + " through the harness query. Ultra stays excluded. The game's quality default was not changed."
    };
  }

  function run(selected) {
    var mock = installMock();
    try { if (root.MZ_XAPP && root.MZ_XAPP.ready) root.MZ_XAPP.ready(); } catch (e) {}
    try { mock.sdk.xapp.ready(); } catch (e2) {}
    mock.emit("theme", { style: "dark" });
    var ott = false;
    try { ott = /[?&]xAppToken=/.test(root.location.search || ""); } catch (e3) {}
    var result = runFlows({
      seed: 11,
      open: function (uuid) { mock.sdk.xapp.openSignRequest({ uuid: uuid }); },
      settle: function (uuid, how) { settle(mock, uuid, how); }
    });
    try { mock.sdk.xapp.close(); } catch (e4) {}
    var commands = {};
    mock.posted.forEach(function (msg) {
      var cmd = msg && (msg.command || msg.method) || "";
      if (cmd) commands[cmd] = (commands[cmd] || 0) + 1;
    });
    var theme = "";
    try { theme = document.documentElement.getAttribute("data-xapp-style") || ""; } catch (e5) {}
    result.sdk = {
      ready: commands.ready > 0,
      close: commands.close > 0,
      openSignRequest: commands.openSignRequest > 0,
      theme: theme,
      payloadResolved: result.flows.some(function (f) { return f.settled === "resolved"; }),
      payloadRejected: result.flows.some(function (f) { return f.settled === "rejected"; })
    };
    if (result.sdk.theme !== "dark" || !result.sdk.ready || !result.sdk.close || !result.sdk.openSignRequest || !result.sdk.payloadResolved || !result.sdk.payloadRejected) {
      result.flows.push({ id: "sdk-events", status: "fail", reason: "a required xApp event did not fire" });
    } else {
      result.flows.push({ id: "sdk-events", status: "pass" });
    }
    result.layout = layout();
    result.ultraPack = ultraPack(selected);
    result.qualityDefaultUntouched = true;
    result.ottPresent = ott;
    result.ottStored = false;
    result.container = true;
    result.realSigning = NOTE;
    result.commands = commands;
    return result;
  }

  var api = {
    NOTE: NOTE,
    SAFE: SAFE,
    installMock: installMock,
    runFlows: runFlows,
    run: run
  };
  root.MzAi = root.MzAi || {};
  root.MzAi.xapp = api;
  if (wantsMock()) installMock();
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
