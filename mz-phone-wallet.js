/* 032d39b: Xaman-like phone wallet and Mazzaroth DEX xApp (preview only).
   Styled from the in-game phone wallet SPEC. No Xaman or third-party brand names in the UI.
   Testnet only. Testnet XRP is labeled TestXRP. No em or en dashes in player-facing copy. */
(function () {
  "use strict";

  var BUILD = "032d39b";
  var TESTNET_RPC = "https://testnet.xrpl-labs.com/";
  var RPC_FALLBACK = "https://s.altnet.rippletest.net:51234/";
  var EXPLORER_TX = "https://testnet.xrpl.org/transactions/";
  var EXPLORER_ACCT = "https://testnet.xrpl.org/accounts/";
  var RLUSD_ISSUER = "rQhWct2fv4Vc4KRjRgMrxa8xPN9Zx9iLKV";
  var RLUSD_HEX = "524C555344000000000000000000000000000000";
  var LS_TRUST = "mz.rlusd.trust.set";
  var LS_HASH = "mz.rlusd.trust.hash";
  var LS_CREATED = "mz.pw.createdNfts";
  var LS_RECENT = "mz.pw.recentXapps";
  var PLANET = {
    TER: "Earth", LUN: "Moon", MRC: "Mercury", VEN: "Venus", MRS: "Mars",
    JUP: "Jupiter", SAT: "Saturn", URN: "Uranus", NEP: "Neptune", PLU: "Pluto",
    SUN: "Sun", ATL: "Atlantis", CHI: "Chiron", CER: "Ceres"
  };

  var st = {
    tab: "home",
    tokensTab: "tokens",
    sheet: "",
    evFilter: "all",
    evQ: "",
    xaTab: "home",
    info: "",
    dex: "",
    dexList: "trending",
    dexRange: "1W",
    dexToken: null,
    dexTrade: "buy",
    dexKind: "market",
    dexMenu: false,
    dexBook: false,
    dexNft: false,
    dexPort: false,
    dexHist: "open",
    embed: "",
    createStep: "form",
    createMsg: "",
    createHash: "",
    createId: "",
    settings: "",
    charts: {},
    busy: false
  };
  var live = { addr: "", via: "", xrp: null, reserve: null, lines: [], nfts: [], txs: [], err: "", busy: false, at: 0 };
  var paintedFor = "";
  var lastInfo = "";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }
  function hasDash(s) { return /[\u2013\u2014\u2015]/.test(String(s || "")); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function looksAddr(s) { return /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(String(s || "")); }
  function shortAddr(a) {
    a = String(a || "");
    if (a.length < 12) return a;
    return a.slice(0, 6) + "..." + a.slice(-4);
  }
  function rpcUrls() { return [TESTNET_RPC, RPC_FALLBACK]; }
  function rpc(body) {
    var urls = rpcUrls();
    function go(i) {
      if (i >= urls.length) return Promise.reject(new Error("offline"));
      var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      var to = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 6000) : null;
      return fetch(urls[i], {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(body),
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) { if (to) clearTimeout(to); return r.json(); }).catch(function () { if (to) clearTimeout(to); return go(i + 1); });
    }
    return go(0);
  }
  function decodeCur(code) {
    var c = String(code || "");
    if (c === "XRP" || c === "XRPT" || c === "TestXRP") return "TestXRP";
    if (c === "SDT" || c === "Stardust") return "Stardust";
    if (c === "RLUSD" || c === "TESTRLUSD" || c === RLUSD_HEX) return "test RLUSD";
    if (/^[0-9A-Fa-f]{40}$/.test(c)) {
      var s = "";
      for (var i = 0; i < 40; i += 2) {
        var n = parseInt(c.substr(i, 2), 16);
        if (!n) break;
        if (n >= 32 && n < 127) s += String.fromCharCode(n);
      }
      if (s === "RLUSD") return "test RLUSD";
      if (s === "XRPT" || s === "XRP") return "TestXRP";
      if (s) return s;
    }
    return c;
  }
  function isRlusdLine(L) {
    if (!L) return false;
    var cur = String(L.currency || L.cur || "");
    var iss = String(L.account || L.issuer || "");
    return (cur === RLUSD_HEX || decodeCur(cur) === "test RLUSD") && (!iss || iss === RLUSD_ISSUER);
  }
  function rlusdSet() {
    if (lsGet(LS_TRUST) === "1") return true;
    for (var i = 0; i < (live.lines || []).length; i++) if (isRlusdLine(live.lines[i])) return true;
    return false;
  }
  function phoneEl() { return document.getElementById("mz-phone"); }
  function phoneBody(p) {
    p = p || phoneEl();
    return p && (p.querySelector(".glass .body") || p.querySelector(".body"));
  }
  function api() { return window.__phone || (window.__game && window.__game.phone) || null; }
  function sessionAddr() {
    var addr = "", via = "";
    try {
      var G = window.__game && window.__game.wallet && window.__game.wallet();
      if (G && G.active && looksAddr(G.active.addr)) { addr = G.active.addr; via = G.active.via || ""; }
      if (!addr && G && G.live && looksAddr(G.live.addr)) addr = G.live.addr;
    } catch (e) {}
    if (!addr) {
      try {
        var w = api() && api().wallet && api().wallet();
        if (w && w.addr && looksAddr(w.addr)) addr = w.addr;
      } catch (e2) {}
    }
    if (!addr && looksAddr(lsGet("mz.wallet"))) addr = lsGet("mz.wallet");
    via = via || lsGet("mz.wallet.via") || "";
    live.addr = addr || live.addr;
    live.via = via || live.via;
    return { addr: addr, via: via };
  }

  function markSvg() {
    /* mz-os logo: Mazzaroth trident with the zodiac ring (same emblem as the title screen). */
    return '<img class="pw-mark" src="mz-emblem.webp" alt="" aria-hidden="true" draggable="false">';
  }
  function ico(name) {
    var p = {
      send: '<path d="M8 24L24 8M24 8H12M24 8v12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
      swap: '<path d="M10 8v10M10 8l-4 4M10 8l4 4M22 24V14M22 24l-4-4M22 24l4-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
      recv: '<path d="M8 8l16 16M24 24H12M24 24V12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
      home: '<path d="M6 14L16 6l10 8v12H6V14z" fill="none" stroke="currentColor" stroke-width="2"/>',
      ev: '<path d="M8 8h16v16H8zM8 13h16M13 8v16" fill="none" stroke="currentColor" stroke-width="2"/>',
      xapps: '<path d="M8 8h6v6H8zM18 8h6v6h-6zM8 18h6v6H8zM18 18h6v6h-6z" fill="none" stroke="currentColor" stroke-width="2"/>',
      set: '<path d="M10 9h12M10 16h12M10 23h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
      search: '<circle cx="14" cy="14" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19 19l6 6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
      burger: '<path d="M7 10h18M7 16h18M7 22h18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>'
    };
    return '<svg viewBox="0 0 32 32" aria-hidden="true">' + (p[name] || "") + "</svg>";
  }
  function iBtn(key) {
    return '<button type="button" class="pw-i" data-act="info" data-k="' + esc(key) + '" aria-label="Details">i</button>';
  }
  var INFO = {
    xalegal: "Fine print: Testnet only. Nothing here is real money. TestXRP is free test currency. Stardust (SDT) stays in the game and can not be redeemed, sold or cashed out. Planet prices are a shared game simulation that runs 24/7 with no circuit breakers. Real World prices are read only and never trade. Tax and entity tools are practice records, not tax, legal or financial advice. Business details you enter are kept short and never include full EIN or SSN numbers.",
    legal: "Testnet only. Nothing here is real money. Stardust stays in the game. Planet coins trade 24/7 with no circuit breakers. Real World Market prices are read only.",
    tokens: "Token rows come from the XRPL testnet account you linked, plus in-game balances. test RLUSD uses Ripple's official testnet issuer.",
    events: "Events are testnet ledger activity for the linked account, grouped by date. Planned, Requests, and Owned filter that list.",
    xapps: "xApps open inside this wallet. Ursa DEX is the in-wallet market desk. The other cards are Mazzaroth economy tools that used to live in Planet Markets.",
    dex: "Ursa DEX is a practice desk on XRPL Testnet. Real World prices are read only. You approve every ledger change in your testnet wallet.",
    create: "Create your own NFT mints an NFToken on XRPL Testnet from the wallet you linked. If no wallet is linked, you get a clearly labeled sandbox sample that is not on the ledger.",
    sec2fa: "Codes change every 30 seconds. After 2FA is on, the game asks for a code before wallet sends, business actions, settings changes and turning 2FA off. The game does not keep backup codes, so add the same account to a second authenticator app as your backup. Guest players can not turn on 2FA, so sign in with email first. The game never asks for your wallet seed.",
    settings: "These settings match a typical testnet wallet layout. Security can open the game's authenticator 2FA when that screen is available."
  };
  var LEGAL = "Testnet only, no real money. Stardust (SDT) is used in the game only and can not be redeemed or cashed out.";
  var LEGAL_XRP = "TestXRP is real testnet XRP. It has no real value.";
  var LEGAL_DEX = "Planet coins trade against TestXRP 24/7, with no circuit breakers. Real World Markets are read only prices.";

  var XAPPS = [
    { id: "dex", title: "Ursa DEX", desc: "Explore, trade, and NFT desk", cat: "Markets", g: "linear-gradient(160deg,#0b1a4a,#2962FF 60%,#00C853)" },
    { id: "create", title: "Create your own NFT", desc: "Mint a testnet collectible", cat: "NFTs", g: "linear-gradient(160deg,#2a1030,#7c4dff 55%,#F5C14A)" },
    { id: "weekly", title: "Weekly rewards", desc: "Claim weekly planet rewards", cat: "Economy", g: "linear-gradient(160deg,#1a1408,#F5C14A 70%,#8a5a00)" },
    { id: "biz", title: "Businesses", desc: "Shops and businesses you run", cat: "Economy", g: "linear-gradient(160deg,#0e1c18,#21E46B 70%,#0a4)" },
    { id: "open", title: "Open a business", desc: "Start a new shop on a planet", cat: "Economy", g: "linear-gradient(160deg,#101018,#5b8cff 70%,#1E1E28)" },
    { id: "plots", title: "Plots and taxes", desc: "Land plots and tax desk", cat: "Land", g: "linear-gradient(160deg,#1a1008,#c47a3a 70%,#3a2010)" },
    { id: "index", title: "Real world pull", desc: "How real prices reach the game", cat: "Economy", g: "linear-gradient(160deg,#081018,#3dd6ff 70%,#123)" },
    { id: "online", title: "Online economy", desc: "Shared live economy status", cat: "Economy", g: "linear-gradient(160deg,#14081a,#d46bff 70%,#321)" },
    { id: "guard", title: "Feed guard", desc: "Price feed safety checks", cat: "Security", g: "linear-gradient(160deg,#1a0808,#FF3D00 70%,#4a1008)" },
    { id: "tax", title: "Tax and entity", desc: "Tax and entity records", cat: "Land", g: "linear-gradient(160deg,#081410,#7ad0a8 70%,#123)" },
    { id: "pnp", title: "Plug and play", desc: "Drop-in economy modules", cat: "Tools", g: "linear-gradient(160deg,#101810,#9ae66b 70%,#1a2)" }
  ];
  var EMBED = {
    weekly: { kind: "econ", tab: "weekly", title: "Weekly rewards" },
    biz: { kind: "econ", tab: "biz", title: "Businesses" },
    open: { kind: "econ", tab: "open", title: "Open a business" },
    plots: { kind: "econ", tab: "plots", title: "Plots and taxes" },
    index: { kind: "real", tab: "index", title: "Real world pull" },
    online: { kind: "real", tab: "online", title: "Online economy" },
    guard: { kind: "real", tab: "guard", title: "Feed guard" },
    tax: { kind: "real", tab: "tax", title: "Tax and entity" },
    pnp: { kind: "real", tab: "pnp", title: "Plug and play" }
  };
  var HIDE_ECON = ["weekly", "biz", "open", "plots"];
  var HIDE_REAL = ["index", "online", "guard", "tax", "pnp"];

  var ZODIAC = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
  var ZSYM = ["\u2648","\u2649","\u264A","\u264B","\u264C","\u264D","\u264E","\u264F","\u2650","\u2651","\u2652","\u2653"];

  function svgNft(bg, fg, label) {
    var t = String(label || "").slice(0, 8);
    return "data:image/svg+xml," + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" rx="28" fill="'+bg+'"/>' +
      '<circle cx="128" cy="108" r="54" fill="none" stroke="'+fg+'" stroke-width="8"/>' +
      '<text x="128" y="118" text-anchor="middle" font-size="40" fill="'+fg+'" font-family="system-ui">'+t+'</text>' +
      '<text x="128" y="210" text-anchor="middle" font-size="18" fill="#fff" font-family="system-ui">Mazzaroth</text></svg>'
    );
  }
  function sampleNfts() {
    var out = [];
    var floors = [12, 18, 15, 14, 22, 11, 16, 25, 19, 13, 17, 21];
    ZODIAC.forEach(function (name, i) {
      out.push({
        id: "demo.mazzaroth.zodiac." + name.toLowerCase(),
        name: "Zodiac " + name,
        collection: "The Twelfth",
        img: svgNft("#12142a", "#F5C14A", ZSYM[i]),
        floor: floors[i],
        sales7: 3 + (i % 5),
        demo: true,
        kind: "zodiac"
      });
    });
    var planets = [
      ["Earth","earth.jpg", 9], ["Mars","mars.jpg", 8], ["Mercury","mercury.jpg", 6],
      ["Venus","venus.jpg", 7], ["Jupiter","jupiter.jpg", 11], ["Saturn","saturn.jpg", 10],
      ["Moon","moon.jpg", 5], ["Sun","sun.jpg", 14], ["Atlantis","atlantis.jpg", 20]
    ];
    planets.forEach(function (p) {
      out.push({
        id: "demo.mazzaroth.planet." + p[0].toLowerCase(),
        name: p[0] + " Plot",
        collection: "Planet plots",
        img: "nft/plots/" + p[1],
        floor: p[2],
        sales7: 2,
        demo: true,
        kind: "planet",
        fallback: svgNft("#1a1408", "#c47a3a", p[0].slice(0, 3))
      });
    });
    out.push({
      id: "demo.mazzaroth.trident",
      name: "The Trident",
      collection: "Relics",
      img: svgNft("#061018", "#7ad0ff", "\u03A8"),
      floor: 50,
      sales7: 1,
      demo: true,
      kind: "relic"
    });
    out.push({
      id: "demo.mazzaroth.ursa",
      name: "Ursa One",
      collection: "Relics",
      img: "title/ursa-one.webp",
      fallback: svgNft("#0b1020", "#F5C14A", "U1"),
      floor: 80,
      sales7: 4,
      demo: true,
      kind: "relic"
    });
    return out;
  }
  function createdNfts() {
    try { return JSON.parse(lsGet(LS_CREATED) || "[]") || []; } catch (e) { return []; }
  }
  function allNfts() {
    var liveN = (live.nfts || []).map(function (n) {
      return {
        id: n.NFTokenID || n.nft_id || n.id,
        name: n.name || "Testnet NFT",
        collection: n.collection || "On ledger",
        img: n.uri || n.image || svgNft("#1E1E28", "#2962FF", "NFT"),
        floor: n.floor != null ? n.floor : "",
        demo: false,
        kind: "ledger"
      };
    });
    return liveN.concat(createdNfts()).concat(sampleNfts());
  }

  function css() {
    if (document.getElementById("mz-pw-css")) return;
    var s = document.createElement("style");
    s.id = "mz-pw-css";
    s.textContent = [
      "#mz-pw{position:absolute;inset:0;display:flex;flex-direction:column;background:#000;color:#fff;font:16px/1.35 ui-sans-serif,system-ui,Roboto,sans-serif;overflow:hidden;z-index:6}",
      "#mz-pw *{box-sizing:border-box}",
      "#mz-pw button,#mz-pw input,#mz-pw select,#mz-pw textarea{font:inherit;color:inherit}",
      "#mz-pw .pw-top{display:flex;align-items:center;justify-content:space-between;padding:8px 12px 4px;min-height:44px;flex:0 0 auto}",
      "#mz-pw .pw-mark{width:28px;height:28px;display:block}",
      "#mz-pw .pw-net{display:flex;align-items:center;gap:6px;color:#b0b3c0;font-size:12px}",
      "#mz-pw .pw-dot{width:8px;height:8px;border-radius:50%;background:#00C853;display:inline-block}",
      "#mz-pw .pw-scroll{flex:1;min-height:0;overflow:auto;padding:0 12px 12px;-webkit-overflow-scrolling:touch}",
      "#mz-pw .pw-acct{background:#1E1E28;border-radius:16px;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;min-height:64px;width:100%;border:0;text-align:left}",
      "#mz-pw .pw-acct b{display:block;font-weight:800;font-size:18px}",
      "#mz-pw .pw-acct small{color:#9aa0b4}",
      "#mz-pw .pw-pills{display:flex;gap:8px;margin:12px 0}",
      "#mz-pw .pw-pill{flex:1;min-height:44px;border:0;border-radius:999px;background:#2962FF;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;gap:6px}",
      "#mz-pw .pw-pill svg{width:18px;height:18px}",
      "#mz-pw .pw-tabs{display:flex;align-items:center;gap:8px;margin:4px 0 8px}",
      "#mz-pw .pw-tab{min-height:40px;padding:0 14px;border:0;border-radius:999px;background:transparent;color:#9aa0b4;font-weight:700}",
      "#mz-pw .pw-tab.on{background:#fff;color:#000}",
      "#mz-pw .pw-add{margin-left:auto;min-height:40px;padding:0 12px;border:0;border-radius:999px;background:#1E1E28;color:#fff;font-weight:700}",
      "#mz-pw .pw-worth{display:flex;justify-content:space-between;align-items:center;padding:10px 4px 8px;color:#9aa0b4;font-weight:600}",
      "#mz-pw .pw-worth b{color:#fff}",
      "#mz-pw .pw-row{display:flex;align-items:center;gap:10px;padding:10px 4px;min-height:56px;width:100%;border:0;background:transparent;text-align:left}",
      "#mz-pw .pw-ico{width:36px;height:36px;border-radius:50%;background:#121216;display:flex;align-items:center;justify-content:center;font-weight:800;flex:0 0 auto}",
      "#mz-pw .pw-row .t{flex:1;min-width:0}",
      "#mz-pw .pw-row .t b{display:block}",
      "#mz-pw .pw-row .t small,#mz-pw .pw-mut{color:#9aa0b4}",
      "#mz-pw .pw-row .r{text-align:right}",
      "#mz-pw .pw-legal{margin:8px 0;color:#e8d9a8;font:600 13px/1.45 inherit}",
      "#mz-pw .pw-i{width:40px;height:40px;border-radius:50%;border:1px solid #3a3a4a;background:#121216;color:#fff;font:700 14px/1 inherit;flex:0 0 auto}",
      "#mz-pw .pw-infobox{background:#121216;border-radius:12px;padding:10px 12px;margin:0 0 10px;color:#c8cad6;font-size:14px}",
      "#mz-pw .pw-nav{flex:0 0 58px;display:flex;align-items:flex-end;justify-content:space-around;background:#000;border-top:1px solid #1E1E28;padding:4px 6px 8px;position:relative}",
      "#mz-pw .pw-nav button{flex:1;border:0;background:transparent;color:#8b8fa3;display:flex;flex-direction:column;align-items:center;gap:2px;min-height:48px;font-size:10px;font-weight:700}",
      "#mz-pw .pw-nav button.on{color:#fff}",
      "#mz-pw .pw-nav svg{width:22px;height:22px}",
      "#mz-pw .pw-fab{position:absolute;left:50%;top:-18px;transform:translateX(-50%);width:56px;height:56px;border-radius:50%;background:#2962FF;border:4px solid #000;display:flex;align-items:center;justify-content:center;z-index:2}",
      "#mz-pw .pw-fab svg{width:28px;height:28px}",
      "#mz-pw .pw-sheet{position:absolute;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;z-index:8}",
      "#mz-pw .pw-sheet .box{width:100%;background:#1E1E28;border-radius:20px 20px 0 0;padding:16px 16px 24px}",
      "#mz-pw .pw-sheet h3{margin:0 0 12px;font-size:18px}",
      "#mz-pw .pw-sheet .acts{display:grid;grid-template-columns:1fr 1fr;gap:8px}",
      "#mz-pw .pw-btn{min-height:44px;border:0;border-radius:999px;background:#121216;color:#fff;font-weight:700;padding:0 16px}",
      "#mz-pw .pw-btn.pri{background:#2962FF}",
      "#mz-pw .pw-btn.ok{background:#00C853;color:#000}",
      "#mz-pw .pw-btn.bad{background:#FF3D00}",
      "#mz-pw .pw-qr{display:flex;justify-content:center;margin:8px 0;background:#fff;border-radius:12px;padding:8px}",
      "#mz-pw .pw-search{width:100%;min-height:44px;border:0;border-radius:12px;background:#121216;padding:0 12px;margin:8px 0}",
      "#mz-pw .pw-date{color:#9aa0b4;font-size:12px;font-weight:700;margin:12px 0 4px;text-transform:uppercase}",
      "#mz-pw .xa-tabs{display:flex;gap:6px;overflow:auto;padding:4px 0}",
      "#mz-pw .xa-banner{min-height:72px;border-radius:16px;background:linear-gradient(135deg,#2962FF,#7c4dff);padding:14px;margin:10px 0;border:0;color:#fff;text-align:left;width:100%;font-weight:800}",
      "#mz-pw .xa-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
      "#mz-pw .xa-card{position:relative;border:0;border-radius:16px;min-height:148px;padding:12px;color:#fff;text-align:left;display:flex;flex-direction:column;justify-content:flex-end}",
      "#mz-pw .xa-card .ic{position:absolute;top:10px;left:10px;font-size:24px}",
      "#mz-pw .xa-card .pw-i{position:absolute;top:6px;right:6px}",
      "#mz-pw .xa-card b{display:block;font-size:15px}",
      "#mz-pw .xa-card small{color:rgba(255,255,255,.85)}",
      "#mz-pw .set-row{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:48px;padding:8px 4px;border:0;background:transparent;border-bottom:1px solid #1E1E28;text-align:left}",
      "#mz-pw.xapp-on .pw-nav{display:none}",
      "#mz-pw .dx-top{display:flex;align-items:center;gap:8px;padding:6px 10px;min-height:48px}",
      "#mz-pw .dx-top b{flex:1}",
      "#mz-pw .dx-x,#mz-pw .dx-more{width:40px;height:40px;border:0;border-radius:10px;background:#121216;color:#fff;font-weight:800}",
      "#mz-pw .dx-bar{display:flex;gap:8px;padding:0 10px 8px}",
      "#mz-pw .dx-bar input{flex:1;min-height:40px;border:0;border-radius:12px;background:#121216;padding:0 10px}",
      "#mz-pw .dx-bar .ham{width:40px;height:40px;border:0;border-radius:10px;background:#121216;color:#fff}",
      "#mz-pw .dx-bar .ham svg{width:22px;height:22px}",
      "#mz-pw .dx-card{background:#1E1E28;border-radius:16px;padding:12px;margin:0 0 10px}",
      "#mz-pw .dx-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}",
      "#mz-pw .dx-list button{display:flex;align-items:center;gap:8px;width:100%;border:0;background:transparent;padding:8px 0;min-height:52px;text-align:left}",
      "#mz-pw .up{color:#00C853}",
      "#mz-pw .dn{color:#FF3D00}",
      "#mz-pw .dx-actions{display:grid;gap:8px;margin:10px 0}",
      "#mz-pw .dx-actions button{min-height:44px;border:0;border-radius:12px;background:#2962FF;color:#fff;font-weight:700}",
      "#mz-pw .dx-pill{position:sticky;bottom:8px;margin:8px 0 0;min-height:44px;border-radius:999px;border:0;background:#121216;color:#fff;width:100%;font-weight:700}",
      "#mz-pw .chg{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}",
      "#mz-pw .chg div{background:#121216;border-radius:10px;padding:8px;text-align:center}",
      "#mz-pw .book-row{display:grid;grid-template-columns:1fr 1fr 1fr;position:relative;min-height:22px;font-size:13px}",
      "#mz-pw .book-row span{position:relative;z-index:1}",
      "#mz-pw .book-bar{position:absolute;inset:0 auto 0 0;opacity:.25}",
      "#mz-pw .ask .book-bar{background:#FF3D00}",
      "#mz-pw .bid .book-bar{background:#00C853}",
      "#mz-pw .spread{text-align:center;padding:6px;color:#9aa0b4}",
      "#mz-pw .dx-menu{position:absolute;inset:0;background:#000;z-index:9;overflow:auto;padding:12px}",
      "#mz-pw .nft-h{display:flex;gap:10px;overflow:auto}",
      "#mz-pw .nft-h .c{flex:0 0 140px;background:#1E1E28;border-radius:14px;padding:8px;border:0;color:#fff;text-align:left}",
      "#mz-pw .nft-h img,#mz-pw .nft-img{width:100%;height:88px;object-fit:cover;border-radius:10px;background:#121216}",
      "#mz-pw label.fld{display:block;margin:8px 0;font-weight:700}",
      "#mz-pw label.fld input,#mz-pw label.fld textarea,#mz-pw label.fld select{display:block;width:100%;margin-top:4px;min-height:40px;border:0;border-radius:10px;background:#121216;padding:8px}",
      "#mz-pw .presets{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}",
      "#mz-pw .presets button{border:2px solid transparent;background:#121216;border-radius:10px;padding:4px;min-height:64px}",
      "#mz-pw .presets button.on{border-color:#2962FF}",
      "#mz-pw .presets img{width:100%;height:48px;object-fit:cover;border-radius:6px}",
      "#mz-econ.mz-pw-embedded,#mz-real.mz-pw-embedded{position:relative !important;inset:auto !important;width:100% !important;height:100% !important;max-height:none !important;display:flex !important;flex-direction:column;background:#000;z-index:1;overflow:auto}",
      "#mz-econ.mz-pw-embedded .side button[data-t=\"weekly\"],#mz-econ.mz-pw-embedded .side button[data-t=\"biz\"],#mz-econ.mz-pw-embedded .side button[data-t=\"open\"],#mz-econ.mz-pw-embedded .side button[data-t=\"plots\"]{display:none !important}",
      "body.mz-pw-hide-moved #mz-econ:not(.mz-pw-embedded) .side button[data-t=\"weekly\"],body.mz-pw-hide-moved #mz-econ:not(.mz-pw-embedded) .side button[data-t=\"biz\"],body.mz-pw-hide-moved #mz-econ:not(.mz-pw-embedded) .side button[data-t=\"open\"],body.mz-pw-hide-moved #mz-econ:not(.mz-pw-embedded) .side button[data-t=\"plots\"]{display:none !important}",
      "body.mz-pw-hide-moved #mz-real:not(.mz-pw-embedded) [data-tab=\"index\"],body.mz-pw-hide-moved #mz-real:not(.mz-pw-embedded) [data-tab=\"online\"],body.mz-pw-hide-moved #mz-real:not(.mz-pw-embedded) [data-tab=\"guard\"],body.mz-pw-hide-moved #mz-real:not(.mz-pw-embedded) [data-tab=\"tax\"],body.mz-pw-hide-moved #mz-real:not(.mz-pw-embedded) [data-tab=\"pnp\"]{display:none !important}",
      ".icon[data-app=\"markets\"],.icon[data-mz-magdex],.icon[data-mz-markets]{display:none !important}"
    ].join("");
    document.head.appendChild(s);
  }

  function recentIds() {
    try { return JSON.parse(lsGet(LS_RECENT) || "[]") || []; } catch (e) { return []; }
  }
  function touchRecent(id) {
    var a = recentIds().filter(function (x) { return x !== id; });
    a.unshift(id);
    lsSet(LS_RECENT, JSON.stringify(a.slice(0, 8)));
  }
  /* mz-os xico: one detailed icon per xApp, used on cards, pills, headers and the phone. */
  var XICO_IDS = ["dex", "create", "weekly", "biz", "open", "plots", "index", "online", "guard", "tax", "pnp", "scan"];
  function xico(id, cls) { var k = XICO_IDS.indexOf(id) >= 0 ? id : "dex"; return '<img class="' + (cls || "xa-ico") + '" src="icons/xico/' + k + '.svg" alt="" draggable="false">'; }
  var XSHORT = { dex: "Ursa DEX", create: "Create NFT", weekly: "Weekly rewards", biz: "Businesses", open: "Open a business", plots: "Plots and taxes", index: "Real world pull", online: "Online economy", guard: "Feed guard", tax: "Tax and entity", pnp: "Plug and play" };
  function xappById(id) {
    for (var i = 0; i < XAPPS.length; i++) if (XAPPS[i].id === id) return XAPPS[i];
    return null;
  }

  function marketAssets() {
    var list = [];
    try {
      if (window.__mzReal && typeof window.__mzReal.assets === "function") list = window.__mzReal.assets() || [];
      else if (window.__mzReal && window.__mzReal.data && window.__mzReal.data.assets) list = window.__mzReal.data.assets;
    } catch (e) {}
    if (!list || !list.length) {
      try {
        var px = window.__mzEconLive && window.__mzEconLive.prices && window.__mzEconLive.prices();
        if (px) {
          list = Object.keys(PLANET).map(function (code) {
            var p = px[code] || px[PLANET[code]] || px[code.toLowerCase()];
            return { id: "planet-" + code, sym: code, name: PLANET[code], px: p, quote: "TestXRP", planet: PLANET[code], c24: null, mcap: null, vol: null };
          });
        }
      } catch (e2) {}
    }
    return (list || []).slice();
  }
  function fmtPx(a) {
    var v = a && (a.px != null ? a.px : a.price);
    if (v == null || v === "" || !isFinite(Number(v))) return "n/a";
    v = Number(v);
    if (v >= 1000) return String(Math.round(v));
    if (v >= 1) return v.toFixed(2);
    if (v >= 0.01) return v.toFixed(4);
    return v.toPrecision(3);
  }
  function fmtPct(v) {
    if (v == null || v === "" || !isFinite(Number(v))) return "n/a";
    var n = Number(v);
    var s = (n >= 0 ? "+" : "") + n.toFixed(2) + "%";
    return s;
  }
  function fmtCap(v) {
    if (v == null || v === "" || !isFinite(Number(v))) return "n/a";
    v = Number(v);
    if (v >= 1e9) return "$" + (v / 1e9).toFixed(2) + "B";
    if (v >= 1e6) return "$" + (v / 1e6).toFixed(2) + "M";
    if (v >= 1e3) return "$" + (v / 1e3).toFixed(1) + "K";
    return "$" + v.toFixed(0);
  }
  function pctClass(v) { return Number(v) >= 0 ? "up" : "dn"; }
  function filterMarkets(mode, q) {
    var list = marketAssets();
    q = String(q || "").toLowerCase().trim();
    if (q) list = list.filter(function (a) {
      return (String(a.sym || "") + " " + String(a.name || "") + " " + String(a.id || "")).toLowerCase().indexOf(q) >= 0;
    });
    if (mode === "gainers") list.sort(function (a, b) { return (Number(b.c24) || -Infinity) - (Number(a.c24) || -Infinity); });
    else if (mode === "losers") list.sort(function (a, b) { return (Number(a.c24) || Infinity) - (Number(b.c24) || Infinity); });
    else if (mode === "trending") list.sort(function (a, b) { return (Number(b.vol) || 0) - (Number(a.vol) || 0); });
    else list.sort(function (a, b) { return (Number(b.mcap) || 0) - (Number(a.mcap) || 0); });
    try { if (window.MZ_RW_MARKETS && typeof window.MZ_RW_MARKETS.setView === "function") window.MZ_RW_MARKETS.setView(mode === "trending" || mode === "gainers" || mode === "losers" ? mode : "all"); } catch (e) {}
    return list;
  }
  function chartPts(a, range, cb) {
    var key = (a && a.id) + ":" + range;
    if (st.charts[key]) { cb(st.charts[key]); return; }
    var pts = (a && (a.s7 || a.spark || a.series)) || [];
    function done(p, note) {
      var out = { pts: p || [], note: note || "" };
      if (out.pts.length > 1) st.charts[key] = out;
      cb(out);
    }
    if (a && a.cg && range !== "1W") {
      var days = range === "1D" ? 1 : range === "1M" ? 30 : 365;
      fetch("https://api.coingecko.com/api/v3/coins/" + encodeURIComponent(a.cg) + "/market_chart?vs_currency=usd&days=" + days).then(function (r) {
        if (!r.ok) throw new Error("http");
        return r.json();
      }).then(function (j) {
        var p = (j.prices || []).map(function (x) { return x[1]; }).filter(isFinite);
        if (p.length < 2) throw new Error("empty");
        var step = Math.max(1, Math.floor(p.length / 120));
        done(p.filter(function (_, i) { return i % step === 0 || i === p.length - 1; }), "");
      }).catch(function () { done(pts, pts.length > 1 ? range + " is not available, showing the saved 7 day series." : "Chart data is not available."); });
      return;
    }
    done(pts, pts.length > 1 ? "" : "Chart data is not available.");
  }
  function sparkSvg(pts, w, h) {
    w = w || 220; h = h || 80;
    if (!pts || pts.length < 2) return '<p class="pw-mut">Chart data is not available.</p>';
    var lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts), span = hi - lo || 1;
    var d = pts.map(function (p, i) {
      var x = (i * (w - 4) / (pts.length - 1) + 2).toFixed(1);
      var y = (h - 4 - (p - lo) / span * (h - 8)).toFixed(1);
      return x + "," + y;
    }).join(" ");
    var up = pts[pts.length - 1] >= pts[0];
    var col = up ? "#00C853" : "#FF3D00";
    return '<svg width="100%" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" style="height:' + h + 'px" role="img" aria-label="Price chart"><polyline fill="none" stroke="' + col + '" stroke-width="2" points="' + d + '"/></svg>';
  }

  function tokenRows() {
    var rows = [];
    var xrp = live.xrp;
    try {
      var w = api() && api().wallet && api().wallet();
      if (xrp == null && w && w.coins) {
        w.coins.forEach(function (c) {
          if (c.code === "XRP" || c.name === "XRPT" || c.name === "TestXRP") xrp = c.amt;
        });
      }
    } catch (e) {}
    rows.push({ sym: "TestXRP", iss: "XRPL Testnet", amt: xrp != null ? xrp : "n/a", usd: "", ico: "X" });
    var foundR = false;
    (live.lines || []).forEach(function (L) {
      var name = decodeCur(L.currency || L.cur);
      var iss = L.account || L.issuer || "";
      var bal = L.balance != null ? L.balance : L.bal;
      if (isRlusdLine(L)) {
        foundR = true;
        rows.push({ sym: "test RLUSD", iss: shortAddr(iss || RLUSD_ISSUER) + (rlusdSet() ? "  Trust line set" : ""), amt: bal != null ? bal : "none", usd: "", ico: "R", rlusd: true });
      } else if (name === "Stardust") {
        rows.push({ sym: "Stardust", iss: "Used in the game only. It can not be redeemed or cashed out.", amt: bal != null ? bal : "0", usd: "", ico: "S" });
      } else {
        rows.push({ sym: name, iss: iss ? shortAddr(iss) : (PLANET[name] || "token"), amt: bal != null ? bal : "0", usd: "", ico: String(name).slice(0, 2) });
      }
    });
    if (!foundR) {
      rows.push({ sym: "test RLUSD", iss: shortAddr(RLUSD_ISSUER) + (rlusdSet() ? "  Trust line set" : "  No trust line yet"), amt: rlusdSet() ? "0" : "none", usd: "", ico: "R", rlusd: true });
    }
    var hasS = rows.some(function (r) { return r.sym === "Stardust"; });
    if (!hasS) {
      var sdt = 0;
      try {
        var G = window.__game && window.__game.wallet && window.__game.wallet();
        if (G && G.live && G.live.sdt != null) sdt = G.live.sdt;
      } catch (e3) {}
      rows.push({ sym: "Stardust", iss: "Used in the game only. It can not be redeemed or cashed out.", amt: sdt, usd: "", ico: "S" });
    }
    return rows;
  }
  function accountWorth() {
    var x = Number(live.xrp);
    return isFinite(x) ? (isFinite(x) ? String(x) : "n/a") + " TestXRP" : "n/a";
  }

  function hostChrome() {
    return '<div class="pw-top">' + markSvg() + '<div class="pw-net"><span class="pw-dot"></span>XRPL Testnet</div></div>';
  }
  function navHtml() {
    return '<nav class="pw-nav" aria-label="Wallet">' +
      '<button type="button" data-act="tab" data-k="home" class="' + (st.tab === "home" && !st.sheet ? "on" : "") + '">' + ico("home") + "Home</button>" +
      '<button type="button" data-act="tab" data-k="events" class="' + (st.tab === "events" ? "on" : "") + '">' + ico("ev") + "Events</button>" +
      '<span style="width:56px;flex:0 0 56px"></span>' +
      '<button type="button" class="pw-fab" data-act="fab" aria-label="Open quick actions">' + markSvg() + "</button>" +
      '<button type="button" data-act="tab" data-k="xapps" class="' + (st.tab === "xapps" ? "on" : "") + '">' + ico("xapps") + "xApps</button>" +
      '<button type="button" data-act="tab" data-k="settings" class="' + (st.tab === "settings" ? "on" : "") + '">' + ico("set") + "Settings</button>" +
      "</nav>";
  }
  function infoBox() {
    if (!st.info) return "";
    var t = INFO[st.info] || st.info;
    return '<div class="pw-infobox" id="mz-pw-info">' + esc(t) + "</div>";
  }
  function legalBlock() {
    return '<p class="pw-legal">' + esc(LEGAL) + " " + iBtn("legal") + "</p>" +
      '<p class="pw-legal">' + esc(LEGAL_XRP) + "</p>" + infoBox();
  }

  function paintHome() {
    var s = sessionAddr();
    var name = "Account " + (s.addr ? shortAddr(s.addr) : "Guest");
    var rows = tokenRows();
    var html = hostChrome() + '<div class="pw-scroll">' +
      '<button type="button" class="pw-acct" data-act="acct"><div><b>' + esc(name) + "</b><small>" + esc(s.addr ? s.addr : "Link a testnet wallet") + "</small></div><span>›</span></button>" +
      '<div class="pw-pills">' +
      '<button type="button" class="pw-pill" data-act="send">' + ico("send") + "Send</button>" +
      '<button type="button" class="pw-pill" data-act="swap">' + ico("swap") + "Swap</button>" +
      '<button type="button" class="pw-pill" data-act="receive">' + ico("recv") + "Receive</button></div>" +
      '<div class="pw-tabs">' +
      '<button type="button" class="pw-tab' + (st.tokensTab === "tokens" ? " on" : "") + '" data-act="toktab" data-k="tokens">Tokens</button>' +
      '<button type="button" class="pw-tab' + (st.tokensTab === "nfts" ? " on" : "") + '" data-act="toktab" data-k="nfts">NFTs</button>' +
      '<button type="button" class="pw-add" data-act="addtok">+ Add a token</button></div>' +
      '<div class="pw-worth"><span>Account Worth</span><b>' + esc(accountWorth()) + "</b></div>" +
      legalBlock();
    if (live.err) html += '<p class="pw-mut">' + esc(live.err) + "</p>";
    if (st.tokensTab === "nfts") {
      html += allNfts().slice(0, 24).map(nftCard).join("") || '<p class="pw-mut">No NFTs yet.</p>';
    } else {
      rows.forEach(function (r) {
        html += '<button type="button" class="pw-row" data-act="token" data-k="' + esc(r.sym) + '">' + tokIco(r) + '<span class="t"><b>' + esc(r.sym) + "</b><small>" + esc(r.iss) + '</small></span><span class="r"><b>' + esc(String(r.amt)) + "</b><small>" + esc(r.usd || "") + "</small></span></button>";
      });
    }
    var hash = lsGet(LS_HASH);
    if (hash) html += '<p class="pw-mut">Last test RLUSD TrustSet: <a class="pw-txlink" href="' + EXPLORER_TX + encodeURIComponent(hash) + '" target="_blank" rel="noopener">View on the testnet explorer</a></p>';
    html += "</div>";
    return html;
  }
  function nftCard(n) {
    var img = n.img || n.fallback || "";
    var fl = n.floor !== "" && n.floor != null ? n.floor + " TestXRP" : "n/a";
    return '<button type="button" class="pw-row" data-act="nft" data-k="' + esc(n.id) + '"><img alt="" src="' + esc(img) + '" style="width:36px;height:36px;border-radius:8px;object-fit:cover;background:#121216" onerror="this.style.display=\'none\'"><span class="t"><b>' + esc(n.name) + "</b><small>" + esc(n.collection || "") + (n.demo ? "  Sample / demo" : "") + '</small></span><span class="r"><b>' + esc(fl) + "</b></span></button>";
  }
  function paintEvents() {
    var pills = [["all","All"],["planned","Planned"],["requests","Requests"],["owned","Owned"]];
    var html = hostChrome() + '<div class="pw-scroll"><div class="pw-tabs"><b style="flex:1">Events</b>' + iBtn("events") + "</div>" +
      '<input class="pw-search" data-act="evq" placeholder="Search events" value="' + esc(st.evQ) + '">' +
      '<div class="pw-tabs">' + pills.map(function (p) {
        return '<button type="button" class="pw-tab' + (st.evFilter === p[0] ? " on" : "") + '" data-act="evf" data-k="' + p[0] + '">' + p[1] + "</button>";
      }).join("") + "</div>" + legalBlock();
    var evs = eventsList();
    var q = st.evQ.toLowerCase();
    evs = evs.filter(function (e) {
      if (st.evFilter !== "all" && e.kind !== st.evFilter) return false;
      if (q && (e.name + " " + e.amt).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var day = "";
    evs.forEach(function (e) {
      if (e.day !== day) { day = e.day; html += '<div class="pw-date">' + esc(day) + "</div>"; }
      html += '<div class="pw-row"><span class="pw-ico">' + esc(e.ico) + '</span><span class="t"><b>' + esc(e.name) + "</b><small>" + esc(e.sub) + '</small></span><span class="r"><b>' + esc(e.amt) + "</b></span></div>";
    });
    if (!evs.length) html += '<p class="pw-mut">No events in this filter yet.</p>';
    return html + "</div>";
  }
  function eventsList() {
    var out = [];
    (live.txs || []).forEach(function (row) {
      var tx = row.tx || row.tx_json || row;
      var typ = tx.TransactionType || "Transaction";
      var hash = tx.hash || row.hash || "";
      var d = tx.date ? new Date((tx.date + 946684800) * 1000) : new Date();
      var day = isNaN(d.getTime()) ? "Recent" : d.toDateString();
      var kind = typ === "Payment" ? "requests" : typ.indexOf("NFToken") >= 0 ? "owned" : "all";
      out.push({ day: day, name: typ, sub: hash ? shortAddr(hash) : "", amt: typ === "Payment" ? "TestXRP" : "", ico: typ.slice(0, 1), kind: kind === "all" ? "planned" : kind });
    });
    if (!out.length) {
      out = [
        { day: "Sample / demo", name: "Sample receive", sub: "Preview only, not a ledger event", amt: "+10 TestXRP", ico: "R", kind: "requests" },
        { day: "Sample / demo", name: "Sample NFT", sub: "Preview only, not a ledger event", amt: "1 NFT", ico: "N", kind: "owned" }
      ];
    }
    return out;
  }
  function paintXapps() {
    var tabs = [["home","Home"],["az","A-Z"],["cat","Categories"]];
    var html = hostChrome() + '<div class="pw-scroll"><div class="xa-tabs">' + tabs.map(function (t) {
      return '<button type="button" class="pw-tab' + (st.xaTab === t[0] ? " on" : "") + '" data-act="xatab" data-k="' + t[0] + '">' + t[1] + "</button>";
    }).join("") + "</div>" +
      legalBlock();
    var list = XAPPS.slice();
    if (st.xaTab === "recent") {
      var rec = recentIds();
      list = rec.map(xappById).filter(Boolean).concat(list.filter(function (x) { return rec.indexOf(x.id) < 0; }));
    } else if (st.xaTab === "az") {
      list.sort(function (a, b) { return a.title.localeCompare(b.title); });
    }
    if (st.xaTab === "cat") {
      var cats = {};
      list.forEach(function (x) { (cats[x.cat] = cats[x.cat] || []).push(x); });
      Object.keys(cats).forEach(function (c) {
        html += '<div class="pw-date">' + esc(c) + "</div><div class=\"xa-grid\">" + cats[c].map(xappCard).join("") + "</div>";
      });
    } else {
      html += '<div class="pw-date">Our suggestions</div><div class="xa-grid">' + list.slice(0, 4).map(xappCard).join("") + "</div>";
      html += '<div class="pw-date">Popular</div><div class="xa-grid">' + list.slice(4).map(xappCard).join("") + "</div>";
    }
    return html + "</div>";
  }
  function xappCard(x) {
    if (!x) return "";
    return '<button type="button" class="xa-card" data-act="xapp" data-k="' + esc(x.id) + '" style="background:' + x.g + '"><span class="xa-art" aria-hidden="true" style="background-image:url(icons/xapps/' + esc(x.id) + '.svg)"></span>' + xico(x.id, "xa-cico") + iBtn("xapps") + "<b>" + esc(x.title) + "</b><small>" + esc(x.desc) + "</small></button>";
  }
  function paintSettings() {
    var items = [
      ["general","General"],["accounts","Accounts"],["address","Address book"],
      ["advanced","Advanced"],["security","Security"],["third","Third party apps"]
    ];
    var html = hostChrome() + '<div class="pw-scroll"><h2>Settings ' + iBtn("settings") + "</h2>" + legalBlock();
    if (st.settings) {
      html += '<button type="button" class="pw-btn" data-act="set" data-k="">Back</button>';
      if (st.settings === "security") {
        /* mz-os 2FA copy: who it is for, how to turn it on, and who does not need it. */
        html += '<h3>Security ' + iBtn("sec2fa") + '</h3>' +
          '<div class="pw-sec2fa">' +
          '<p><b>2FA is for players who sign in with an email account.</b> It adds a 6-digit code from an authenticator app before sends, business actions and settings changes.</p>' +
          '<p class="pw-mut" id="mz-pw-2fa-st">Checking your sign in...</p>' +
          '<button type="button" class="pw-btn pri" data-act="open2fa" data-k="signin">Sign in or create an email account</button>' +
          '<p class="pw-sec-h">Turn it on in 4 steps</p>' +
          '<ol class="pw-steps">' +
          '<li>Sign in with your email account.</li>' +
          '<li>Open Security and tap Turn on 2FA.</li>' +
          '<li>On a phone, tap Open in authenticator app, or Copy setup key. On a computer, scan the QR code.</li>' +
          '<li>Type the 6-digit code to finish.</li>' +
          '</ol>' +
          '<button type="button" class="pw-btn ok" data-act="open2fa" data-k="2fa">Open Security and 2FA</button>' +
          '<p class="pw-mut">Using your own XRPL wallet app? It already protects you with its own PIN and signing, so you do not need this.</p>' +
          '</div>';
      } else {
        var copy = {
          general: "Network is locked to XRPL Testnet in this preview.",
          accounts: sessionAddr().addr ? "Linked account " + sessionAddr().addr : "No testnet account linked yet.",
          address: "Save testnet addresses here in a later pass. Nothing is stored off this device.",
          advanced: "Advanced ledger flags stay testnet only.",
          third: "Third party apps are xApps inside this wallet. No outside brand names are required to use them."
        };
        html += "<p>" + esc(copy[st.settings] || "") + "</p>";
      }
    } else {
      items.forEach(function (it) {
        html += '<button type="button" class="set-row" data-act="set" data-k="' + it[0] + '"><span>' + esc(it[1]) + "</span><span>›</span></button>";
      });
    }
    return html + "</div>";
  }
  /* mz-os helpers: account list and the one-time layout notice. */
  var LS_ACCTS = "mz.wallet.accts";
  var LS_NOTICE = "mz.pw.notice";
  var NOTICE = "This practice wallet and exchange use the same layout as popular XRPL wallets and DEXs, so you'll feel at home when you move to real Web3 apps or play-to-win tournaments (coming later).";
  function pwAcctList() {
    try { var a = JSON.parse(lsGet(LS_ACCTS) || "[]"); return Array.isArray(a) ? a.filter(function (x) { return x && looksAddr(x.addr); }) : []; } catch (e) { return []; }
  }
  function pwAcctRemember(addr, name) {
    if (!looksAddr(addr)) return;
    var list = pwAcctList();
    if (list.some(function (x) { return x.addr === addr; })) return;
    list.push({ addr: addr, name: String(name || "").slice(0, 24) });
    lsSet(LS_ACCTS, JSON.stringify(list.slice(0, 12)));
  }
  function pwAccounts(cur) {
    if (cur) pwAcctRemember(cur, "");
    var list = pwAcctList();
    var out = list.map(function (x, i) {
      return { addr: x.addr, name: x.name || ("Account " + (i + 1)), cur: x.addr === cur };
    });
    if (!cur) out.unshift({ addr: "", name: "Guest account", cur: true });
    return out;
  }
  function noticeSeen() { return lsGet(LS_NOTICE) === "1"; }
  function noticeHtml() {
    if (noticeSeen()) return "";
    return '<div class="pw-notice" id="mz-pw-notice" data-mz-info-done="1" role="dialog" aria-modal="true" aria-labelledby="mz-pw-notice-t"><div class="box">' +
      '<img class="pw-notice-mark" src="mz-emblem.webp" alt="" aria-hidden="true">' +
      '<h3 id="mz-pw-notice-t">Welcome to your practice wallet</h3>' +
      "<p>" + esc(NOTICE) + "</p>" +
      '<button type="button" class="pw-understand" data-act="noticeok">I understand</button></div></div>';
  }
  function paintSheet() {
    if (st.sheet === "acct") {
      /* mz-os account sheet: only accounts made or linked in this wallet, plus the current one. */
      var s = sessionAddr();
      var accts = pwAccounts(s.addr);
      var rows = accts.map(function (a) {
        return '<button type="button" class="pw-accrow' + (a.cur ? " on" : "") + '" data-act="acctpick" data-k="' + esc(a.addr) + '">' +
          '<img class="pw-accmark" src="mz-emblem.webp" alt="" aria-hidden="true">' +
          '<span class="t"><b>' + esc(a.name) + '</b><small>' + esc(a.addr ? shortAddr(a.addr) : "Not linked yet") + '</small></span>' +
          (a.cur ? '<span class="pw-acccheck" aria-label="Selected"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#2962FF"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' : "") +
          "</button>";
      }).join("");
      var add = st.acctAdd
        ? '<div class="pw-accform"><label class="fld">Testnet r-address<input id="mz-pw-newacct" autocomplete="off" spellcheck="false" placeholder="r..."></label>' +
          '<label class="fld">Name (optional)<input id="mz-pw-newname" autocomplete="off" maxlength="24" placeholder="Account 2"></label>' +
          '<div class="acts"><button type="button" class="pw-btn pri" data-act="acctsave">Add account</button><button type="button" class="pw-btn" data-act="link">Connect a browser wallet</button></div>' +
          '<p class="pw-mut" id="mz-pw-acctmsg">Testnet only. The game never asks for a seed.</p></div>'
        : '<button type="button" class="pw-accadd" data-act="acctadd"><span class="plus" aria-hidden="true">+</span><span>Add account</span></button>';
      return '<div class="pw-sheet" id="mz-pw-sheet"><div class="box"><h3>Accounts</h3>' +
        '<div class="pw-acclist">' + rows + "</div>" + add +
        (s.addr ? '<p class="pw-accaddr">' + esc(s.addr) + "</p>" : "") +
        '<div class="acts">' +
        '<button type="button" class="pw-btn pri" data-act="copy">Copy</button>' +
        '<button type="button" class="pw-btn" data-act="share">Share</button>' +
        '<button type="button" class="pw-btn" data-act="request">Create Request Link</button>' +
        '<button type="button" class="pw-btn" data-act="closesheet">Close</button></div></div></div>';
    }
    if (st.sheet === "fab") {
      var sug = ["dex", "create", "weekly", "biz", "open", "plots"].map(xappById).filter(Boolean);
      var pills = sug.map(function (x) {
        return '<button type="button" class="pw-pill xa-pill" data-act="xapp" data-k="' + esc(x.id) + '">' + xico(x.id, "xa-pill-ico") + "<span>" + esc(XSHORT[x.id] || x.title) + "</span></button>";
      }).join("");
      return '<div class="pw-sheet xa-launch" id="mz-pw-sheet"><div class="box"><p class="xa-launch-h">Our suggestions</p><div class="xa-pills">' + pills + "</div>" +
        '<button type="button" class="pw-btn pri xa-scan" data-act="scan">' + xico("scan", "xa-btn-ico") + "<span>Scan QR code</span></button>" +
        '<button type="button" class="pw-btn xa-close" data-act="closesheet">Close</button></div></div>';
    }
    if (st.sheet === "send" || st.sheet === "receive" || st.sheet === "scan" || st.sheet === "addtok") {
      return paintToolSheet();
    }
    return "";
  }
  function paintToolSheet() {
    var s = sessionAddr();
    var body = "";
    if (st.sheet === "send") {
      body = '<p class="pw-mut">Send testnet TestXRP. You approve the payment in your wallet app. The game never asks for a seed.</p>' +
        '<label class="fld">To<input id="mz-pw-to" placeholder="r-address"></label>' +
        '<label class="fld">Amount<input id="mz-pw-amt" inputmode="decimal" placeholder="0"></label>' +
        '<button type="button" class="pw-btn pri" data-act="dosend">Send</button><p id="mz-pw-send-msg" class="pw-mut"></p>';
    } else if (st.sheet === "receive") {
      body = s.addr
        ? '<p class="pw-mut">Share this testnet address. This is not a mainnet request.</p><div class="pw-qr" id="mz-pw-qr"></div><p style="word-break:break-all"><b>' + esc(s.addr) + "</b></p>"
        : '<p class="pw-mut">Link a testnet wallet first, then a receive QR will appear here.</p><button type="button" class="pw-btn pri" data-act="link">Link a wallet</button>';
    } else if (st.sheet === "scan") {
      body = "<p>Scan a testnet payment QR with your camera. Camera scanning is not wired in this preview yet. Use Send and type or paste an r-address.</p>";
    } else {
      body = rlPickerHtml();
    }
    return '<div class="pw-sheet" id="mz-pw-sheet"><div class="box"><h3>' + esc(st.sheet === "addtok" ? "Add a token" : st.sheet.charAt(0).toUpperCase() + st.sheet.slice(1)) + "</h3>" + body +
      '<button type="button" class="pw-btn" style="margin-top:8px" data-act="closesheet">Close</button></div></div>';
  }

  function dexChrome(title) {
    return '<div class="dx-top">' + xico("dex", "xa-hico") + "<b>" + esc(title || "Ursa DEX") + "</b>" +
      '<button type="button" class="dx-more" data-act="dexmore" aria-label="More">...</button>' +
      '<button type="button" class="dx-x" data-act="dexclose" aria-label="Close">X</button></div>' +
      '<div class="dx-bar"><input class="pw-search" id="mz-dx-q" placeholder="Search tokens" data-act="dxq">' +
      '<button type="button" class="ham" data-act="dexmenu" aria-label="Menu">' + ico("burger") + "</button></div>";
  }
  function paintDex() {
    /* mz-dex hook */ if (window.MZ_DEX && typeof window.MZ_DEX.html === "function" && !st.dexMenu && ["", "token", "trade", "book", "chart", "hist", "market"].indexOf(st.dex || "") >= 0) { var _mzd = window.MZ_DEX.html({ page: st.dex || "", token: st.dexToken }); if (_mzd) return _mzd; }
    if (st.dexMenu) return paintDexMenu();
    if (st.dex === "token") return paintDexToken();
    if (st.dex === "trade") return paintDexTrade();
    if (st.dex === "book") return paintDexBook();
    if (st.dex === "nfts") return paintDexNfts();
    if (st.dex === "port") return paintDexPort();
    if (st.dex === "chart") return paintDexToken();
    if (st.dex === "hist") return paintDexTrade();
    if (st.dex === "market") { st.dexList = "trending"; return paintDexExplore(); }
    return paintDexExplore();
  }
  function paintDexExplore() {
    var q = (document.getElementById("mz-dx-q") && document.getElementById("mz-dx-q").value) || st.dxq || "";
    var list = filterMarkets(st.dexList, q).slice(0, 40);
    var xrp = null;
    list.forEach(function (a) { if (String(a.sym).toUpperCase() === "XRP" || a.id === "xrp") xrp = a; });
    if (!xrp && list[0]) xrp = list[0];
    var html = dexChrome("Ursa DEX") + '<div class="pw-scroll"><p>Explore the XRPL ecosystem</p><p class="pw-legal">' + esc(LEGAL_DEX) + " " + iBtn("dex") + "</p>" + infoBox();
    html += '<div class="dx-card"><div class="pw-tabs">' +
      [["1D","1D"],["1W","1W"],["1M","1M"],["1Y","1Y"]].map(function (r) {
        return '<button type="button" class="pw-tab' + (st.dexRange === r[0] ? " on" : "") + '" data-act="dxrange" data-k="' + r[0] + '">' + r[1] + "</button>";
      }).join("") + '</div><div id="mz-dx-chart">' + (xrp ? sparkSvg(xrp.s7 || xrp.spark, 260, 90) : '<p class="pw-mut">Chart data is not available.</p>') + "</div></div>";
    var pools = 0, liq = 0, vol = 0;
    try {
      if (window.__econ && typeof window.__econ.pool === "function") {
        Object.keys(PLANET).forEach(function (w) {
          var p = window.__econ.pool(w);
          if (p) { pools += 1; liq += Number(p.x || p.liq || 0) || 0; vol += Number(p.vol || 0) || 0; }
        });
      }
    } catch (e) {}
    html += '<div class="dx-stats"><div class="dx-card"><small>AMM Pools</small><b>' + (pools || "n/a") + "</b><div>Total Liquidity " + (liq ? liq.toFixed(2) + " TestXRP" : "n/a") + "</div><div>24h Volume " + (vol ? vol.toFixed(2) : "n/a") + "</div></div>" +
      '<div class="dx-card"><small>Farming Pools</small><b>n/a</b><div>This preview does not list farming apr yet.</div></div></div>';
    html += '<div class="pw-tabs">' +
      [["trending","Trending"],["gainers","Gainers"],["losers","Losers"]].map(function (t) {
        return '<button type="button" class="pw-tab' + (st.dexList === t[0] ? " on" : "") + '" data-act="dxlist" data-k="' + t[0] + '">' + t[1] + "</button>";
      }).join("") + '</div><div class="dx-list">';
    list.forEach(function (a, i) {
      var iss = a.issuer ? shortAddr(a.issuer) : (a.planet || a.name || "");
      html += '<button type="button" data-act="dxtoken" data-k="' + esc(a.id) + '"><span>' + (i + 1) + '</span><span class="pw-ico">' + esc(String(a.sym || "?").slice(0, 2)) + '</span><span class="t"><b>' + esc(a.sym || a.name) + "</b><small>" + esc(iss) + '</small></span><span class="r"><b>' + esc(fmtPx(a)) + '</b><small class="' + pctClass(a.c24) + '">' + esc(fmtPct(a.c24)) + "</small><small>" + esc(fmtCap(a.mcap)) + "</small></span></button>";
    });
    if (!list.length) html += '<p class="pw-mut">No tokens in this list yet.</p>';
    html += "</div>" + portPill() + "</div>";
    return html;
  }
  function portPill() {
    var s = sessionAddr();
    return '<button type="button" class="dx-pill" data-act="dexport">' + esc(s.addr ? shortAddr(s.addr) : "Not linked") + "  ⚙</button>";
  }
  function findAsset(id) {
    var list = marketAssets(), i, a;
    for (i = 0; i < list.length; i++) {
      a = list[i];
      if (a && (a.id === id || a.sym === id || String(a.id) === String(id))) return a;
    }
    return null;
  }
  function paintDexToken() {
    var a = findAsset(st.dexToken) || { id: st.dexToken, sym: st.dexToken, name: st.dexToken };
    var html = dexChrome(a.name || a.sym) + '<div class="pw-scroll">' +
      '<div class="pw-tabs"><button type="button" class="pw-btn" data-act="dexback">Back</button><b style="flex:1;text-align:center">' + esc(a.sym || a.name) + "</b>" +
      '<button type="button" class="pw-btn" data-act="share">Share</button><button type="button" class="pw-btn" data-act="star">★</button></div>' +
      '<p class="pw-mut">' + esc(a.id || "") + (a.issuer ? "  " + shortAddr(a.issuer) : "") + "</p>" +
      '<div class="pw-tabs">' + [["1D","1D"],["1W","1W"],["1M","1M"],["1Y","1Y"]].map(function (r) {
        return '<button type="button" class="pw-tab' + (st.dexRange === r[0] ? " on" : "") + '" data-act="dxrange" data-k="' + r[0] + '">' + r[1] + "</button>";
      }).join("") + '</div><div id="mz-dx-chart">' + sparkSvg(a.s7 || a.spark, 260, 110) + "</div>" +
      "<h2>" + esc(fmtPx(a)) + ' <span class="' + pctClass(a.c24) + '">' + esc(fmtPct(a.c24)) + "</span></h2>" +
      '<div class="dx-stats"><div class="dx-card">Volume 24h<br><b>' + esc(fmtCap(a.vol)) + "</b></div><div class=\"dx-card\">Market Cap<br><b>" + esc(fmtCap(a.mcap)) + "</b></div>" +
      '<div class="dx-card">Supply<br><b>' + esc(a.supply != null ? String(a.supply) : "n/a") + "</b></div><div class=\"dx-card\">Holders<br><b>" + esc(a.holders != null ? String(a.holders) : "n/a") + "</b></div>" +
      '<div class="dx-card">Trust lines<br><b>' + esc(a.trustlines != null ? String(a.trustlines) : "n/a") + "</b></div></div>" +
      '<div class="chg">' + [["1h", a.c1h],["24h", a.c24],["7d", a.c7],["1m", a.c1m],["3m", a.c3m],["6m", a.c6m]].map(function (c) {
        return "<div><small>" + c[0] + '</small><b class="' + pctClass(c[1]) + '">' + esc(fmtPct(c[1])) + "</b></div>";
      }).join("") + "</div>" +
      '<div class="dx-actions">' +
      '<button type="button" data-act="dexgo" data-k="trade">Trade</button>' +
      '<button type="button" data-act="dexamm">AMM Pool</button>' +
      '<button type="button" data-act="dextrust">Set trust line</button>' +
      '<button type="button" data-act="dexpro">DEX PRO</button></div>' +
      '<p class="pw-legal">' + esc(LEGAL_DEX) + "</p>" + portPill() + "</div>";
    setTimeout(function () {
      var a2 = findAsset(st.dexToken) || a;
      chartPts(a2, st.dexRange, function (out) {
        var el = document.getElementById("mz-dx-chart");
        if (!el) return;
        el.innerHTML = sparkSvg(out.pts, 260, 110) + (out.note ? '<p class="pw-mut">' + esc(out.note) + "</p>" : "");
      });
    }, 30);
    return html;
  }
  function needsTrust(sym) {
    if (!sym || sym === "TestXRP" || sym === "XRP" || sym === "XRPT") return false;
    if (decodeCur(sym) === "test RLUSD") return !rlusdSet();
    var lines = live.lines || [];
    for (var i = 0; i < lines.length; i++) if (decodeCur(lines[i].currency || lines[i].cur) === decodeCur(sym)) return false;
    return true;
  }
  function paintDexTrade() {
    var a = findAsset(st.dexToken) || { sym: st.dexToken || "TER", name: st.dexToken || "Earth" };
    var sym = a.sym || a.name || "token";
    var need = needsTrust(sym);
    var html = dexChrome("Trade") + '<div class="pw-scroll"><div class="pw-tabs">' +
      [["trade","Trade"],["chart","Chart"],["book","Order Book"],["hist","History"],["market","Market"]].map(function (t) {
        return '<button type="button" class="pw-tab' + ((st.dex === t[0] || (t[0] === "trade" && st.dex === "trade")) ? " on" : "") + '" data-act="dexgo" data-k="' + t[0] + '">' + t[1] + "</button>";
      }).join("") + "</div>" +
      '<div class="pw-tabs"><button type="button" class="pw-btn ' + (st.dexTrade === "buy" ? "ok" : "") + '" data-act="side" data-k="buy">Buy</button>' +
      '<button type="button" class="pw-btn ' + (st.dexTrade === "sell" ? "bad" : "") + '" data-act="side" data-k="sell">Sell</button></div>' +
      '<div class="pw-tabs"><button type="button" class="pw-tab' + (st.dexKind === "market" ? " on" : "") + '" data-act="kind" data-k="market">Market</button>' +
      '<button type="button" class="pw-tab' + (st.dexKind === "limit" ? " on" : "") + '" data-act="kind" data-k="limit">Limit</button></div>' +
      '<label class="fld">Amount (Receive)<input id="mz-dx-amt" inputmode="decimal" placeholder="0"></label>' +
      '<div class="pw-worth"><span>Balance ' + esc(String(live.xrp != null ? live.xrp : "n/a")) + ' TestXRP</span><button type="button" class="pw-btn pri" data-act="max">MAX</button></div>' +
      '<label class="fld">Total (Sell)<input id="mz-dx-tot" inputmode="decimal" placeholder="0"></label>' +
      (need
        ? '<button type="button" class="pw-btn pri" data-act="dextrust">Set trust line for ' + esc(sym) + "</button>"
        : '<button type="button" class="pw-btn pri" data-act="dotrade">' + (st.dexTrade === "buy" ? "Buy" : "Sell") + " " + esc(sym) + "</button>") +
      '<p id="mz-dx-msg" class="pw-mut"></p>' +
      '<div class="pw-tabs"><button type="button" class="pw-tab' + (st.dexHist === "open" ? " on" : "") + '" data-act="dxhist" data-k="open">Open Orders</button>' +
      '<button type="button" class="pw-tab' + (st.dexHist === "hist" ? " on" : "") + '" data-act="dxhist" data-k="hist">Trade History</button></div>' +
      '<p class="pw-mut">' + (st.dexHist === "open" ? "No open orders." : "No trade history yet.") + "</p>" +
      '<p class="pw-legal">' + esc(LEGAL_DEX) + "</p></div>";
    return html;
  }
  function paintDexBook() {
    var a = findAsset(st.dexToken) || { px: 1, sym: "TER" };
    var mid = Number(a.px) || 1;
    var asks = [], bids = [], i;
    for (i = 5; i >= 1; i--) asks.push({ p: mid * (1 + i * 0.004), amt: 20 * i, tot: 20 * i * mid });
    for (i = 1; i <= 5; i++) bids.push({ p: mid * (1 - i * 0.004), amt: 18 * i, tot: 18 * i * mid });
    var max = 100;
    function row(r, cls) {
      var w = Math.min(100, (r.tot / (mid * 200)) * 100);
      return '<div class="book-row ' + cls + '"><span class="book-bar" style="width:' + w + '%"></span><span>' + r.p.toFixed(4) + "</span><span>" + r.amt.toFixed(2) + "</span><span>" + r.tot.toFixed(2) + "</span></div>";
    }
    var html = dexChrome("Order book") + '<div class="pw-scroll"><div class="book-row"><b>Price (TestXRP)</b><b>Amount</b><b>Total</b></div>';
    asks.forEach(function (r) { html += row(r, "ask"); });
    html += '<div class="spread">Spread ' + (mid * 0.008).toFixed(4) + " TestXRP</div>";
    bids.forEach(function (r) { html += row(r, "bid"); });
    html += '<p class="pw-mut">Depth is a preview of the in-game book around the last price. It is not a mainnet book.</p></div>';
    return html;
  }
  function paintDexMenu() {
    var items = ["DEX","Swap","AMM Pools","Farming","Memepad","Market","DEX PRO","NFTs","XRPL Radar","Wallet Cleaner"];
    var map = { "DEX":"explore","Swap":"trade","AMM Pools":"amm","Farming":"farm","Memepad":"memo","Market":"market","DEX PRO":"pro","NFTs":"nfts","XRPL Radar":"radar","Wallet Cleaner":"clean" };
    var html = '<div class="dx-menu"><div class="dx-top">' + xico("dex", "xa-hico") + '<b>Ursa DEX</b><button type="button" class="dx-x" data-act="dexmenu">X</button></div>';
    items.forEach(function (it) {
      html += '<button type="button" class="set-row" data-act="ham" data-k="' + map[it] + '">' + esc(it) + " <span>›</span></button>";
    });
    return html + "</div>";
  }
  function paintDexNfts() {
    var nfts = allNfts();
    var html = dexChrome("NFTs") + '<div class="pw-scroll"><div class="nft-h">';
    nfts.slice(0, 8).forEach(function (n) {
      html += '<div class="c"><img class="nft-img" alt="" src="' + esc(n.img) + '" onerror="this.src=\'' + esc(n.fallback || n.img) + "'\"><b>" + esc(n.collection || n.name) + "</b><small>Floor " + esc(String(n.floor || "n/a")) + " TestXRP</small></div>";
    });
    html += '</div><h3>Trending collections</h3><div class="nft-h">';
    ["The Twelfth","Planet plots","Relics"].forEach(function (c) {
      var g = nfts.filter(function (n) { return n.collection === c; });
      var fl = g[0] ? g[0].floor : "n/a";
      var sales = g.reduce(function (s, n) { return s + (n.sales7 || 0); }, 0);
      html += '<button type="button" class="c"><b>' + esc(c) + "</b><div>Floor " + esc(String(fl)) + " TestXRP</div><small>7d sales " + sales + "</small></button>";
    });
    html += "</div><h3>Recent sales</h3>";
    nfts.slice(0, 6).forEach(function (n) {
      html += '<div class="pw-row"><span class="t"><b>' + esc(n.name) + "</b><small>" + esc(n.collection) + (n.demo ? "  Sample / demo" : "") + '</small></span><span class="r">' + esc(String(n.floor)) + " TestXRP</span></div>";
    });
    html += '<div class="pw-tabs"><button type="button" class="pw-tab on">All NFTs</button><button type="button" class="pw-tab">Watchlist</button></div>';
    nfts.forEach(function (n, i) {
      html += '<div class="pw-row"><span>' + (i + 1) + "</span><span class=\"t\"><b>" + esc(n.name) + "</b></span><span class=\"r\">" + esc(String(n.floor)) + " TestXRP</span></div>";
    });
    return html + "</div>";
  }
  function paintDexPort() {
    var s = sessionAddr();
    var html = dexChrome("Portfolio") + '<div class="pw-scroll"><p>' + esc(s.addr || "Not linked") + "</p>" +
      (s.addr ? '<button type="button" class="pw-btn" data-act="copy">Copy</button> ' : "") +
      '<button type="button" class="pw-btn pri" data-act="dexclose">View Wallet</button>' +
      '<div class="pw-pills"><button type="button" class="pw-pill" data-act="receive">Receive</button><button type="button" class="pw-pill" data-act="send">Send</button></div>' +
      '<div class="pw-tabs"><button type="button" class="pw-tab on">Tokens</button><button type="button" class="pw-tab">LPs</button><button type="button" class="pw-tab" data-act="toktab" data-k="nfts">NFTs</button><button type="button" class="pw-tab" data-act="tab" data-k="events">History</button></div>';
    tokenRows().forEach(function (r) {
      html += '<div class="pw-row"><span class="t"><b>' + esc(r.sym) + "</b></span><span class=\"r\">" + esc(String(r.amt)) + "</span></div>";
    });
    return html + "</div>";
  }
  function paintCreate() {
    var presets = [
      { id: "ursa", name: "Ursa One", src: "title/ursa-one.webp" },
      { id: "bear", name: "Astro Bear", src: "title/astro-bear.webp" },
      { id: "trident", name: "Trident", src: svgNft("#061018", "#7ad0ff", "\u03A8") },
      { id: "aries", name: "Aries", src: svgNft("#12142a", "#F5C14A", ZSYM[0]) },
      { id: "leo", name: "Leo", src: svgNft("#2a1808", "#F5C14A", ZSYM[4]) },
      { id: "earth", name: "Earth", src: "nft/plots/earth.jpg" },
      { id: "mars", name: "Mars", src: "nft/plots/mars.jpg" },
      { id: "sun", name: "Sun", src: "nft/plots/sun.jpg" }
    ];
    var html = '<div class="dx-top">' + xico("create", "xa-hico") + "<b>Create your own NFT</b><button type=\"button\" class=\"dx-x\" data-act=\"dexclose\" aria-label=\"Close\">X</button></div>" +
      '<div class="pw-scroll"><p class="pw-legal">' + esc(LEGAL) + " " + iBtn("create") + "</p>" + infoBox();
    if (st.createStep === "done") {
      html += "<h3>" + (st.createHash ? "Mint submitted" : "Sandbox sample created") + "</h3>" +
        "<p>" + esc(st.createMsg) + "</p>" +
        (st.createId ? "<p>NFT ID: " + esc(st.createId) + "</p>" : "") +
        (st.createHash ? '<p><a href="' + EXPLORER_TX + encodeURIComponent(st.createHash) + '" target="_blank" rel="noopener">View on the testnet explorer</a></p>' : '<p class="pw-mut">This sample is labeled demo and is not on the ledger.</p>') +
        '<button type="button" class="pw-btn pri" data-act="toktab" data-k="nfts">View in NFTs</button>';
      return html + "</div>";
    }
    html += '<label class="fld">Name<input id="mz-nft-name" placeholder="Name"></label>' +
      '<label class="fld">Description<textarea id="mz-nft-desc" rows="3" placeholder="What is this NFT?"></textarea></label>' +
      "<p>Image (preset Mazzaroth art)</p><div class=\"presets\" id=\"mz-nft-presets\">";
    presets.forEach(function (p, i) {
      html += '<button type="button" data-act="preset" data-k="' + p.id + '" data-src="' + esc(p.src) + '" class="' + (i === 0 ? "on" : "") + '"><img alt="" src="' + esc(p.src) + '"><small>' + esc(p.name) + "</small></button>";
    });
    html += '</div><label class="fld">Or upload a preview<input id="mz-nft-file" type="file" accept="image/*"></label>' +
      '<label class="fld">Taxon<input id="mz-nft-taxon" inputmode="numeric" value="0"></label>' +
      '<label class="fld">Transfer fee (0 to 50000 = 0% to 50%)<input id="mz-nft-fee" inputmode="numeric" value="0"></label>' +
      '<label class="fld"><input type="checkbox" id="mz-nft-tf" checked> Transferable</label>' +
      '<label class="fld"><input type="checkbox" id="mz-nft-burn" checked> Burnable</label>' +
      '<label class="fld"><input type="checkbox" id="mz-nft-only"> Only TestXRP</label>' +
      '<label class="fld"><input type="checkbox" id="mz-nft-tl"> Require trust line</label>' +
      '<button type="button" class="pw-btn pri" data-act="mint">Mint on XRPL Testnet</button>' +
      '<p id="mz-nft-msg" class="pw-mut"></p></div>';
    return html;
  }
  function paintEmbed() {
    var meta = EMBED[st.embed] || { title: "xApp" };
    var xid = XICO_IDS.indexOf(st.embed) >= 0 ? st.embed : "dex";
    return '<div class="dx-top">' + xico(xid, "xa-hico") + "<b>" + esc(XSHORT[st.embed] || meta.title) + "</b>" +
      '<button type="button" class="dx-x" data-act="dexclose" aria-label="Close">X</button></div>' +
      '<div class="pw-legal xa-legal" data-mz-info-done="1"><span>' + esc(LEGAL + (st.embed === "tax" || st.embed === "plots" ? " Not tax advice." : "")) + "</span>" + iBtn("xalegal") + "</div>" +
      '<div class="pw-scroll" id="mz-pw-embed" style="padding:0"></div>';
  }

  function isXappView() {
    return st.tab === "dex" || st.tab === "create" || st.tab === "embed";
  }
  function rootHtml() {
    var body = "";
    if (st.tab === "dex") body = paintDex();
    else if (st.tab === "create") body = paintCreate();
    else if (st.tab === "embed") body = paintEmbed();
    else if (st.tab === "events") body = paintEvents();
    else if (st.tab === "xapps") body = paintXapps();
    else if (st.tab === "settings") body = paintSettings();
    else body = paintHome();
    return '<div id="mz-pw" class="' + (isXappView() ? "xapp-on" : "") + '">' + body + (isXappView() ? "" : navHtml()) + paintSheet() + noticeHtml() + "</div>";
  }

  function fillQr(el, text) {
    if (!el || !text) return;
    el.innerHTML = "";
    try {
      if (window.QRCode) {
        new window.QRCode(el, { text: text, width: 160, height: 160, correctLevel: window.QRCode.CorrectLevel.M });
        return;
      }
    } catch (e) {}
    el.textContent = text;
  }
  function afterPaint() {
    if (st.tab === "settings" && st.settings === "security") {
      var stEl = document.getElementById("mz-pw-2fa-st");
      if (stEl && window.MZ_2FA && typeof window.MZ_2FA.status === "function") {
        Promise.resolve(window.MZ_2FA.status()).then(function (r) {
          var el2 = document.getElementById("mz-pw-2fa-st");
          if (!el2 || !r) return;
          el2.textContent = r.guest ? "You are not signed in with an email account yet." : (r.on ? "2FA is on for this account." : "You are signed in. 2FA is off.");
        }).catch(function () { var el3 = document.getElementById("mz-pw-2fa-st"); if (el3) el3.textContent = "Sign in with email to see your 2FA status."; });
      } else if (stEl) { stEl.textContent = "Sign in with email to see your 2FA status."; }
    }
    if (st.sheet === "acct" || st.sheet === "receive") {
      var s = sessionAddr();
      fillQr(document.getElementById("mz-pw-qr"), s.addr || "");
    }
    if (st.tab === "embed") setTimeout(function () { mountEmbed(); }, 20);
    if (st.tab === "dex" && (st.dex === "" || st.dex === "explore") && st.dexToken == null) {
      var a = filterMarkets(st.dexList, "")[0];
      if (a) chartPts(a, st.dexRange, function (out) {
        var el = document.getElementById("mz-dx-chart");
        if (el) el.innerHTML = sparkSvg(out.pts, 260, 90) + (out.note ? '<p class="pw-mut">' + esc(out.note) + "</p>" : "");
      });
    }
  }

  function paintWallet() {
    css();
    var bd = phoneBody();
    if (!bd) return;
    hideMovedTabs();
    var html = rootHtml();
    if (hasDash(html)) {
      html = html.replace(/[\u2013\u2014\u2015]/g, "-");
    }
    bd.innerHTML = html;
    var root = bd.querySelector("#mz-pw");
    if (root && !root._bound) {
      root.addEventListener("click", onClick);
      root.addEventListener("change", onChange);
      root.addEventListener("input", onInput);
      root._bound = 1;
    }
    afterPaint();
    paintedFor = (sessionAddr().addr || "") + ":" + st.tab + ":" + st.tokensTab;
  }

  function goHome() {
    st.tab = "home";
    st.sheet = "";
    st.dex = "";
    st.dexMenu = false;
    st.embed = "";
    st.createStep = "form";
    unmountEmbed();
    paintWallet();
  }
  function openDexInternal(page) {
    st.tab = "dex";
    st.sheet = "";
    st.dex = page || "";
    st.dexMenu = false;
    touchRecent("dex");
    paintWallet();
  }
  function openXapp(id) {
    touchRecent(id);
    st.sheet = "";
    if (id === "dex") { openDexInternal(""); return; }
    if (id === "create") { st.tab = "create"; st.createStep = "form"; st.createMsg = ""; paintWallet(); return; }
    if (EMBED[id]) { st.tab = "embed"; st.embed = id; paintWallet(); return; }
  }

  function onClick(ev) {
    var t = ev.target && ev.target.closest && ev.target.closest("[data-act]");
    if (!t) return;
    var act = t.getAttribute("data-act");
    var k = t.getAttribute("data-k") || "";
    ev.preventDefault();
    ev.stopPropagation();
    if (act === "tab") { st.tab = k; st.sheet = ""; st.settings = ""; unmountEmbed(); paintWallet(); if (k === "home") loadLive(false); return; }
    if (act === "fab") { st.sheet = st.sheet === "fab" ? "" : "fab"; paintWallet(); return; }
    if (act === "closesheet") { st.sheet = ""; paintWallet(); return; }
    if (act === "acct") { st.sheet = "acct"; st.acctAdd = false; paintWallet(); return; }
    if (act === "noticeok") {
      lsSet(LS_NOTICE, "1");
      try { if (window.__game && typeof window.__game.saveNow === "function") window.__game.saveNow(); } catch (eN) {}
      try { window.dispatchEvent(new CustomEvent("mz-pw-notice-ok")); } catch (eN2) {}
      paintWallet();
      return;
    }
    if (act === "acctadd") { st.acctAdd = true; paintWallet(); setTimeout(function () { var i = document.getElementById("mz-pw-newacct"); if (i) try { i.focus(); } catch (eF) {} }, 30); return; }
    if (act === "acctsave") {
      var na = (document.getElementById("mz-pw-newacct") || {}).value || "";
      var nn = (document.getElementById("mz-pw-newname") || {}).value || "";
      na = String(na).trim();
      if (!looksAddr(na)) { var m0 = document.getElementById("mz-pw-acctmsg"); if (m0) m0.textContent = "That does not look like a testnet r-address. Check it and try again."; return; }
      pwAcctRemember(na, nn);
      lsSet("mz.wallet", na);
      st.acctAdd = false;
      loadLive(true).then(function () { paintWallet(); }, function () { paintWallet(); });
      paintWallet();
      return;
    }
    if (act === "acctpick") {
      if (k && looksAddr(k) && k !== sessionAddr().addr) {
        lsSet("mz.wallet", k);
        loadLive(true).then(function () { paintWallet(); }, function () { paintWallet(); });
      }
      st.sheet = "";
      paintWallet();
      return;
    }
    if (act === "send") { st.sheet = "send"; paintWallet(); return; }
    if (act === "receive") { st.sheet = "receive"; paintWallet(); return; }
    if (act === "scan") { st.sheet = "scan"; paintWallet(); return; }
    if (act === "swap") { st.dexToken = st.dexToken || (filterMarkets("trending","")[0] && filterMarkets("trending","")[0].id); openDexInternal("trade"); return; }
    if (act === "toktab") {
      st.tokensTab = k;
      if (k === "nfts" && st.tab !== "home") { st.tab = "home"; st.sheet = ""; unmountEmbed(); }
      paintWallet();
      return;
    }
    if (act === "addtok") { st.sheet = "addtok"; paintWallet(); return; }
    if (act === "info") { st.info = (st.info === k) ? "" : k; paintWallet(); return; }
    if (act === "evf") { st.evFilter = k; paintWallet(); return; }
    if (act === "xatab") { st.xaTab = k; paintWallet(); return; }
    if (act === "xapp") { openXapp(k); return; }
    if (act === "set") { st.settings = k; paintWallet(); return; }
    if (act === "open2fa") {
      if (window.MZ_2FA && typeof window.MZ_2FA.openSecurity === "function") { try { window.MZ_2FA.openSecurity(); return; } catch (e2f) {} }
      openSecurity();
      return;
    }
    if (act === "dexclose") { goHome(); return; }
    if (act === "dexback") { st.dex = ""; paintWallet(); return; }
    if (act === "dexmenu") { st.dexMenu = !st.dexMenu; paintWallet(); return; }
    if (act === "dexmore") { st.dexMenu = true; paintWallet(); return; }
    if (act === "dxlist") { st.dexList = k; paintWallet(); return; }
    if (act === "dxrange") { st.dexRange = k; paintWallet(); return; }
    if (act === "dxtoken") { st.dexToken = k; st.dex = "token"; paintWallet(); return; }
    if (act === "dexgo") { st.dex = k === "book" ? "book" : k === "market" ? "" : k; if (k === "chart") st.dex = "token"; paintWallet(); return; }
    if (act === "dexport") { st.dex = "port"; paintWallet(); return; }
    if (act === "dexamm") { embedFromDex("pools"); return; }
    if (act === "dextrust") { doTrust(k); return; }
    if (act === "dexpro") { sayDex("DEX PRO is a layout match in this preview. It does not place mainnet orders."); return; }
    if (act === "side") { st.dexTrade = k; paintWallet(); return; }
    if (act === "kind") { st.dexKind = k; paintWallet(); return; }
    if (act === "max") { var inp = document.getElementById("mz-dx-tot") || document.getElementById("mz-dx-amt"); if (inp) inp.value = live.xrp != null ? String(live.xrp) : ""; return; }
    if (act === "dotrade") { doTrade(); return; }
    if (act === "dxhist") { st.dexHist = k; paintWallet(); return; }
    if (act === "ham") { st.dexMenu = false; handleHam(k); return; }
    if (act === "preset") {
      var box = t.parentNode;
      if (box) Array.prototype.forEach.call(box.querySelectorAll("button"), function (b) { b.classList.toggle("on", b === t); });
      st.presetSrc = t.getAttribute("data-src") || "";
      return;
    }
    if (act === "mint") { doMint(); return; }
    if (act === "copy") { copyText((sessionAddr().addr) || ""); return; }
    if (act === "share") { shareAddr(); return; }
    if (act === "request") { makeRequestLink(); return; }
    if (act === "link") { connectCrossmark(); return; }
    if (act === "dosend") { doSend(); return; }
    if (act === "trust-rlusd") { st.sheet = "addtok"; paintWallet(); return; }
    if (act === "rlpick") { rlusdTrust(); return; }
    if (act === "rlview") { rlView(); return; }
    if (act === "rlrefresh") { live.at = 0; loadLive(true).then(function () { if (rlusdSet()) { rl.ok = true; rl.msg = "Trust line set. test RLUSD is now in your wallet."; rl.step = "done"; } paintWallet(); }); return; }
  }
  function onChange(ev) {
    if (ev.target && ev.target.id === "mz-nft-file" && ev.target.files && ev.target.files[0]) {
      var f = ev.target.files[0];
      var r = new FileReader();
      r.onload = function () { st.presetSrc = String(r.result || ""); };
      r.readAsDataURL(f);
    }
  }
  function onInput(ev) {
    if (ev.target && ev.target.getAttribute("data-act") === "evq") {
      st.evQ = ev.target.value || "";
      return;
    }
    if (ev.target && ev.target.getAttribute("data-act") === "dxq") {
      st.dxq = ev.target.value || "";
    }
  }
  function handleHam(k) {
    if (k === "explore" || k === "market") { st.dex = ""; paintWallet(); return; }
    if (k === "trade") { openDexInternal("trade"); return; }
    if (k === "nfts") { openDexInternal("nfts"); return; }
    if (k === "amm") { embedFromDex("pools"); return; }
    if (k === "pro") { sayDex("DEX PRO is a layout match in this preview. It does not place mainnet orders."); st.dex = ""; paintWallet(); return; }
    sayDex("This desk is in the preview as a layout match. It does not move funds on mainnet.");
    paintWallet();
  }
  function sayDex(msg) {
    st.info = msg;
  }
  function embedFromDex(tab) {
    /* Keep the player inside the wallet: open the existing pools/swap engine in the embed chrome. */
    st.tab = "embed";
    st.embed = tab === "pools" ? "pools" : tab;
    if (!EMBED[st.embed]) {
      EMBED[st.embed] = { kind: "econ", tab: tab, title: tab === "pools" ? "AMM Pools" : "Markets" };
    }
    paintWallet();
  }
  function openSecurity() {
    try {
      if (window.__game && typeof window.__game.openSettings === "function") { window.__game.openSettings("security"); return; }
      var btn = document.querySelector('[data-app="security"], [data-pause-x="security"], #btn-security');
      if (btn) { btn.click(); return; }
    } catch (e) {}
    st.settings = "security";
    paintWallet();
  }

  function hideMovedTabs() {
    try { document.body.classList.add("mz-pw-hide-moved"); } catch (e) {}
    function hide(sel, attr, ids) {
      var root = document.querySelector(sel);
      if (!root) return;
      ids.forEach(function (id) {
        var b = root.querySelector('[' + attr + '="' + id + '"]');
        if (b) b.hidden = true;
      });
    }
    hide("#mz-econ", "data-t", HIDE_ECON);
    hide("#mz-real", "data-tab", HIDE_REAL);
  }
  function unmountEmbed() {
    ["mz-econ", "mz-real"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.classList.contains("mz-pw-embedded")) {
        el.classList.remove("mz-pw-embedded");
        el.hidden = true;
        if (el.parentNode && el.parentNode.id === "mz-pw-embed") document.body.appendChild(el);
      }
    });
  }
  function mountEmbed() {
    var meta = EMBED[st.embed];
    var stage = document.getElementById("mz-pw-embed");
    if (!meta || !stage) return;
    unmountEmbed();
    var el = null;
    if (meta.kind === "econ") {
      try {
        if (window.__game && typeof window.__game.econOpen === "function") window.__game.econOpen(meta.tab);
      } catch (e) {}
      el = document.getElementById("mz-econ");
      if (el) {
        var btn = el.querySelector('[data-t="' + meta.tab + '"]');
        if (btn) try { btn.click(); } catch (e2) {}
      }
    } else {
      try {
        var R = window.__mzReal || (window.__game && window.__game.real);
        if (R && typeof R.open === "function") R.open(meta.tab);
      } catch (e3) {}
      el = document.getElementById("mz-real");
      if (el) {
        var b2 = el.querySelector('[data-tab="' + meta.tab + '"]');
        if (b2) try { b2.click(); } catch (e4) {}
      }
    }
    if (!el) {
      stage.innerHTML = '<p class="pw-mut">This section is not on the page yet. It will appear here once the economy panel loads.</p><p data-embed-ok="1">' + esc(meta.title) + "</p>";
      return;
    }
    el.hidden = false;
    el.classList.add("mz-pw-embedded");
    stage.appendChild(el);
    relabelTestXrp(el);
    hideMovedTabs();
  }
  function relabelTestXrp(root) {
    if (!root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = w.nextNode())) {
      if (n.nodeValue && n.nodeValue.indexOf("XRPT") >= 0) n.nodeValue = n.nodeValue.split("XRPT").join("TestXRP");
      if (n.nodeValue && /Magnetic/i.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/Magnetic DEX/ig, "Ursa DEX").replace(/Magnetic 50/ig, "Meme 50").replace(/Magnetic/ig, "Ursa DEX");
    }
  }

  function copyText(t) {
    if (!t) return;
    try { navigator.clipboard.writeText(t); } catch (e) {}
  }
  function shareAddr() {
    var s = sessionAddr();
    if (!s.addr) return;
    if (navigator.share) { try { navigator.share({ text: s.addr }); return; } catch (e) {} }
    copyText(s.addr);
  }
  function makeRequestLink() {
    var s = sessionAddr();
    if (!s.addr) return;
    var url = location.origin + location.pathname + "?pay=" + encodeURIComponent(s.addr) + "&net=testnet";
    copyText(url);
    st.info = "Request link copied. It is testnet only.";
    paintWallet();
  }
  function connectCrossmark() {
    var cm = window.crossmark || (window.xrpl && window.xrpl.crossmark);
    if (cm && cm.methods && cm.methods.signIn) {
      Promise.resolve(cm.methods.signIn()).then(function (res) {
        var addr = (res && (res.address || (res.data && res.data.address))) || "";
        if (looksAddr(addr)) { lsSet("mz.wallet", addr); lsSet("mz.wallet.via", "crossmark"); loadLive(true).then(function () { paintWallet(); }); }
      }).catch(function () {});
      return;
    }
    st.info = "Paste or connect a testnet r-address in Link when Crossmark is not installed.";
    paintWallet();
  }
  function doSend() {
    var to = (document.getElementById("mz-pw-to") || {}).value || "";
    var amt = (document.getElementById("mz-pw-amt") || {}).value || "";
    var msg = document.getElementById("mz-pw-send-msg");
    function say(t) { if (msg) msg.textContent = t; }
    if (!looksAddr(to)) { say("Enter a valid testnet r-address."); return; }
    var s = sessionAddr();
    if (!s.addr) { say("Link a testnet wallet first."); return; }
    var drops = String(Math.round(Number(amt) * 1e6));
    if (!isFinite(Number(amt)) || Number(amt) <= 0) { say("Enter an amount greater than 0."); return; }
    var tx = { TransactionType: "Payment", Account: s.addr, Destination: to, Amount: drops };
    var cm = window.crossmark || (window.xrpl && window.xrpl.crossmark);
    if ((s.via === "crossmark" || cm) && cm && cm.methods && cm.methods.signAndSubmitAndWait) {
      say("Approve this testnet payment in Crossmark.");
      Promise.resolve(cm.methods.signAndSubmitAndWait(tx)).then(function (res) {
        var hash = res && (res.hash || (res.data && res.data.hash) || (res.result && res.result.hash));
        say(hash ? "Submitted. View on the testnet explorer." : "Submitted.");
      }).catch(function () { say("The payment was not sent. You can try again, or send from your wallet app."); });
      return;
    }
    if (window.MZ_XAPP && typeof window.MZ_XAPP.openSignRequest === "function") {
      window.MZ_XAPP.openSignRequest(tx);
      say("Payment is ready. Open your testnet wallet app to sign and submit it. Nothing was sent from this screen.");
      return;
    }
    say("Payment is ready. Open your testnet wallet app to sign and submit it. Nothing was sent from this screen.");
  }
  function doTrade() {
    var amt = Number((document.getElementById("mz-dx-amt") || {}).value || 0);
    var a = findAsset(st.dexToken) || {};
    var world = a.planetCode || a.world || (PLANET[a.sym] ? a.sym : "");
    var msg = document.getElementById("mz-dx-msg");
    function say(t) { if (msg) msg.textContent = t; }
    if (a.cg && !world) {
      try { if (window.__mzEconLive && window.__mzEconLive.showLock) window.__mzEconLive.showLock("trade"); } catch (e) {}
      say("Real World Markets are read only prices. This trade is not sent.");
      return;
    }
    if (!amt || amt <= 0) { say("Enter an amount greater than 0."); return; }
    try {
      if (window.__mzEconLive && typeof window.__mzEconLive.trade === "function" && world) {
        var r = window.__mzEconLive.trade(world, st.dexTrade, amt);
        say((r && r.ok) ? "Trade recorded in the in-game testnet book." : (r && r.error) || "The trade was not sent.");
        return;
      }
    } catch (e2) {}
    say("Trade stays on the in-game testnet book. Nothing was sent on mainnet.");
  }
  function toHexUri(s) {
    return Array.prototype.map.call(unescape(encodeURIComponent(String(s || ""))), function (ch) {
      return ch.charCodeAt(0).toString(16).padStart(2, "0");
    }).join("").toUpperCase();
  }
  function doMint() {
    var name = ((document.getElementById("mz-nft-name") || {}).value || "").trim() || "Mazzaroth NFT";
    var desc = ((document.getElementById("mz-nft-desc") || {}).value || "").trim() || "Testnet only. No real money value.";
    var taxon = parseInt((document.getElementById("mz-nft-taxon") || {}).value || "0", 10) || 0;
    var fee = parseInt((document.getElementById("mz-nft-fee") || {}).value || "0", 10) || 0;
    var src = st.presetSrc || "title/ursa-one.webp";
    var flags = 0;
    if ((document.getElementById("mz-nft-tf") || {}).checked) flags |= 8; /* tfTransferable */
    if ((document.getElementById("mz-nft-burn") || {}).checked) flags |= 1; /* tfBurnable */
    if ((document.getElementById("mz-nft-only") || {}).checked) flags |= 2; /* tfOnlyXRP */
    if ((document.getElementById("mz-nft-tl") || {}).checked) flags |= 4; /* tfTrustLine */
    var s = sessionAddr();
    var rec = { id: "sandbox." + Date.now(), name: name, collection: "Created by you", img: src, floor: 0, demo: true, kind: "created", desc: desc };
    function finish(extra) {
      var list = createdNfts();
      list.unshift(Object.assign({}, rec, extra || {}));
      lsSet(LS_CREATED, JSON.stringify(list.slice(0, 40)));
      st.createStep = "done";
      st.createId = (extra && extra.id) || rec.id;
      st.createHash = (extra && extra.hash) || "";
      st.createMsg = (extra && extra.msg) || (st.createHash
        ? "The NFTokenMint was submitted on XRPL Testnet."
        : "Sandbox sample created. This is clearly labeled as a demo and is not minted on the ledger.");
      paintWallet();
    }
    if (!s.addr) { finish({ msg: "No testnet wallet is linked, so this is a sandbox sample. It is not on the ledger. Link a wallet and mint again to submit an NFTokenMint on XRPL Testnet." }); return; }
    var tx = {
      TransactionType: "NFTokenMint",
      Account: s.addr,
      NFTokenTaxon: taxon,
      Flags: flags,
      URI: toHexUri(src.indexOf("data:") === 0 ? ("https://hearty-cottage-5pt6.here.now/title/ursa-one.webp") : (location.origin + "/" + src.replace(/^\//, "")))
    };
    if (fee > 0) tx.TransferFee = Math.min(50000, fee);
    var cm = window.crossmark || (window.xrpl && window.xrpl.crossmark);
    var msg = document.getElementById("mz-nft-msg");
    if (msg) msg.textContent = "Approve this NFTokenMint in your testnet wallet. Testnet only.";
    if ((s.via === "crossmark" || cm) && cm && cm.methods && cm.methods.signAndSubmitAndWait) {
      Promise.resolve(cm.methods.signAndSubmitAndWait(tx)).then(function (res) {
        var hash = res && (res.hash || (res.data && res.data.hash) || (res.result && res.result.hash));
        var nid = res && (res.NFTokenID || (res.data && res.data.NFTokenID));
        finish({ id: nid || rec.id, hash: hash || "", demo: !hash, msg: hash ? "The NFTokenMint was submitted on XRPL Testnet." : "The mint came back without a hash. The sample is saved here." });
      }).catch(function () {
        finish({ msg: "The mint was not signed. A sandbox sample is saved in this wallet so you can still preview the NFT tab. It is not on the ledger." });
      });
      return;
    }
    if (window.MZ_XAPP && typeof window.MZ_XAPP.openSignRequest === "function") {
      try { window.MZ_XAPP.openSignRequest(tx); } catch (e) {}
      finish({ msg: "The NFTokenMint is ready. Sign it in the wallet app. Until a hash is returned, this entry is a sandbox sample and is not on the ledger." });
      return;
    }
    finish({ msg: "No signing path is available in this session, so this is a sandbox sample. It is not on the ledger." });
  }

  /* mz-os rlusd: in-wallet test RLUSD trust line on XRPL Testnet only. Never mainnet. */
  var TESTNET_WSS = ["wss://s.altnet.rippletest.net:51233", "wss://testnet.xrpl-labs.com"];
  var rl = { busy: false, msg: "", ok: false, step: "" };
  function tokLogo(sym) {
    var s = String(sym || "");
    if (s === "TestXRP" || s === "XRP") return "icons/tok/xrp.svg";
    if (s === "test RLUSD" || s === "RLUSD") return "dex/icons/" + (window.MZ_DEX_RLUSD_ICON || "dex-rlusd-55f849.webp");
    if (s === "Stardust" || s === "SDT") return "icons/tok/stardust.svg";
    return "";
  }
  function tokIco(r) {
    var src = tokLogo(r.sym);
    if (!src) return '<span class="pw-ico">' + esc(r.ico) + "</span>";
    return '<span class="pw-ico pw-ico-img"><img src="' + esc(src) + '" alt="" draggable="false" onerror="this.parentNode.textContent=\'' + esc(String(r.ico || "").slice(0, 2)) + '\'"></span>';
  }
  function xrplLib() {
    return new Promise(function (res, rej) {
      if (window.XRPLGAME) return res(window.XRPLGAME);
      var s = document.createElement("script");
      s.src = "xrpl-game.js?v=1";
      s.onload = function () { if (window.XRPLGAME) res(window.XRPLGAME); else rej(new Error("lib")); };
      s.onerror = function () { rej(new Error("lib")); };
      document.head.appendChild(s);
    });
  }
  function gameSigner(lib, addr) {
    var seed = "";
    try { seed = localStorage.getItem("mz.tw.s") || ""; } catch (e) {}
    if (!seed) return null;
    try { var w = lib.Wallet.fromSeed(seed); return (!addr || w.classicAddress === addr) ? w : null; } catch (e2) { return null; }
  }
  function testnetClient(lib) {
    var i = 0;
    function tryOne() {
      if (i >= TESTNET_WSS.length) return Promise.reject(new Error("offline"));
      var c = new lib.Client(TESTNET_WSS[i++]);
      return c.connect().then(function () {
        return c.request({ command: "server_info" }).then(function (r) {
          var info = r && r.result && r.result.info;
          var nid = info && info.network_id;
          if (nid !== 1 && nid !== undefined) { try { c.disconnect(); } catch (e) {} throw new Error("not testnet"); }
          return c;
        });
      }, function () { try { c.disconnect(); } catch (e) {} return tryOne(); });
    }
    return tryOne();
  }
  function rlSay(msg, step) { rl.msg = msg; rl.step = step || rl.step; if (st.sheet === "addtok") paintWallet(); }
  function rlusdTrust() {
    if (rl.busy) return;
    if (rlusdSet()) { rl.ok = true; rlSay("Trust line set. test RLUSD is already in this wallet.", "done"); return; }
    var s = sessionAddr();
    rl.busy = true; rl.ok = false;
    rlSay("Connecting to XRPL Testnet...", "work");
    var client = null, lib = null, w = null;
    xrplLib().then(function (L) {
      lib = L;
      return testnetClient(lib);
    }).then(function (c) {
      client = c;
      w = gameSigner(lib, s.addr);
      if (!w && s.addr) {
        var cm = window.crossmark || (window.xrpl && window.xrpl.crossmark);
        if (cm && cm.methods && typeof cm.methods.signAndSubmitAndWait === "function") {
          rlSay("Approve the TrustSet in your browser wallet. Testnet only.", "sign");
          return Promise.resolve(cm.methods.signAndSubmitAndWait({ TransactionType: "TrustSet", Account: s.addr, LimitAmount: { currency: RLUSD_HEX, issuer: RLUSD_ISSUER, value: "1000000000" } })).then(function (res) {
            var r = res && (res.response || res);
            var d = r && (r.data || r);
            var code = d && d.meta && d.meta.TransactionResult || (d && d.resp && d.resp.result && d.resp.result.meta && d.resp.result.meta.TransactionResult);
            if (code && code !== "tesSUCCESS") throw new Error(code);
            return { hash: (d && (d.hash || (d.resp && d.resp.result && d.resp.result.hash))) || "" };
          });
        }
        rl.step = "external";
        throw new Error("external");
      }
      var made = false;
      if (!w) {
        w = lib.Wallet.generate();
        made = true;
      }
      return client.request({ command: "account_info", account: w.classicAddress, ledger_index: "validated" }).then(function () { return true; }, function () { return false; }).then(function (funded) {
        if (funded) return null;
        rlSay("Funding your game testnet account from the testnet faucet...", "work");
        return client.fundWallet(w);
      }).then(function () {
        if (made) {
          try { localStorage.setItem("mz.tw.s", w.seed); } catch (e) {}
          lsSet("mz.tw.a", w.classicAddress);
          lsSet("mz.wallet", w.classicAddress);
          try { pwAcctRemember(w.classicAddress, "Game testnet account"); } catch (e3) {}
        }
        rlSay("Setting the test RLUSD trust line on XRPL Testnet...", "work");
        var tx = { TransactionType: "TrustSet", Account: w.classicAddress, LimitAmount: { currency: RLUSD_HEX, issuer: RLUSD_ISSUER, value: "1000000000" } };
        return client.autofill(tx);
      }).then(function (prepared) {
        var signed = w.sign(prepared);
        return client.submitAndWait(signed.tx_blob);
      }).then(function (r) {
        var code = r && r.result && r.result.meta && r.result.meta.TransactionResult;
        if (code !== "tesSUCCESS") throw new Error(code || "failed");
        return { hash: r.result.hash };
      });
    }).then(function (res) {
      lsSet(LS_TRUST, "1");
      if (res && res.hash) lsSet(LS_HASH, res.hash);
      rl.busy = false; rl.ok = true;
      rlSay("Trust line set. test RLUSD is now in your wallet.", "done");
      try { if (client) client.disconnect(); } catch (e) {}
      live.at = 0;
      return loadLive(true).then(function () { paintWallet(); }, function () { paintWallet(); });
    }).catch(function (err) {
      rl.busy = false;
      try { if (client) client.disconnect(); } catch (e) {}
      var m = String(err && err.message || err || "");
      if (m === "external") rlSay("This account was linked from your own wallet app, so the game can not sign for it. In your wallet app on XRPL Testnet, add a trust line for currency RLUSD from issuer " + RLUSD_ISSUER + ", then come back and tap Refresh.", "external");
      else if (m === "not testnet") rlSay("Stopped: the node was not XRPL Testnet. Nothing was signed.", "error");
      else if (m === "offline" || m === "lib") rlSay("Could not reach XRPL Testnet right now. Nothing was signed. Try again in a moment.", "error");
      else rlSay("The trust line did not go through (" + m.slice(0, 40) + "). Nothing was charged. Try again.", "error");
    });
  }
  function rlView() {
    st.sheet = ""; st.tab = "home"; st.tokensTab = "tokens"; st.dex = ""; st.embed = "";
    paintWallet();
    setTimeout(function () {
      var row = document.querySelector('#mz-pw .pw-row[data-k="test RLUSD"]');
      if (row) { try { row.scrollIntoView({ block: "center" }); } catch (e) {} row.classList.add("pw-flash"); setTimeout(function () { row.classList.remove("pw-flash"); }, 2400); }
    }, 60);
  }
  function rlPickerHtml() {
    var set = rlusdSet();
    var html = '<p class="pw-mut">Pick a token to add. Adding a token sets a trust line on XRPL Testnet. Testnet only, no real money.</p>' +
      '<div class="pw-tokpick"><button type="button" class="pw-tokrow" data-act="rlpick"' + (rl.busy ? " disabled" : "") + ">" +
      tokIco({ sym: "test RLUSD", ico: "R" }) +
      '<span class="t"><b>test RLUSD</b><small>Ripple USD test token, issuer ' + esc(shortAddr(RLUSD_ISSUER)) + "</small></span>" +
      '<span class="pw-tokst' + (set ? " ok" : "") + '">' + (set ? "Trust line set" : rl.busy ? "Working" : "Add") + "</span></button></div>";
    if (rl.msg) html += '<p class="pw-rlmsg ' + esc(rl.step || "") + '" id="mz-pw-rlmsg" role="status" data-mz-info-done="1">' + esc(rl.msg) + "</p>";
    if (set || rl.ok) html += '<button type="button" class="pw-btn pri" style="width:100%" data-act="rlview">View in wallet</button>';
    if (rl.step === "external") html += '<button type="button" class="pw-btn" style="width:100%;margin-top:8px" data-act="rlrefresh">Refresh</button>';
    return html;
  }
  function openRlusdFromWallet() {
    try {
      var b = document.getElementById("mz-rlusd-trust");
      if (b) b.click();
    } catch (e) {}
  }
  function doTrust(sym) {
    var a = findAsset(st.dexToken) || { sym: sym };
    if (decodeCur(a.sym) === "test RLUSD" || !st.dexToken) { st.sheet = "addtok"; st.tab = "home"; st.dex = ""; paintWallet(); return; }
    st.info = "Set a testnet trust line for " + (a.sym || "this token") + " in your wallet app. This game will not sign on mainnet.";
    paintWallet();
  }

  function loadLive(force) {
    var s = sessionAddr();
    if (!s.addr) return Promise.resolve();
    if (!force && live.at && Date.now() - live.at < 8000) return Promise.resolve();
    live.busy = true;
    return Promise.all([
      rpc({ method: "account_info", params: [{ account: s.addr, ledger_index: "validated" }] }),
      rpc({ method: "account_lines", params: [{ account: s.addr, ledger_index: "validated" }] }),
      rpc({ method: "account_nfts", params: [{ account: s.addr, ledger_index: "validated" }] }),
      rpc({ method: "account_tx", params: [{ account: s.addr, ledger_index_min: -1, ledger_index_max: -1, limit: 20 }] })
    ]).then(function (arr) {
      var info = arr[0] && arr[0].result && arr[0].result.account_data;
      if (info) {
        live.xrp = info.Balance != null ? Number(info.Balance) / 1e6 : live.xrp;
        live.reserve = info.OwnerCount;
      }
      live.lines = (arr[1] && arr[1].result && arr[1].result.lines) || live.lines || [];
      live.nfts = (arr[2] && arr[2].result && arr[2].result.account_nfts) || live.nfts || [];
      live.txs = (arr[3] && arr[3].result && arr[3].result.transactions) || live.txs || [];
      live.err = "";
      live.at = Date.now();
      live.busy = false;
      if (phoneBody() && phoneBody().querySelector("#mz-pw") && st.tab === "home") paintWallet();
    }).catch(function () {
      live.busy = false;
      live.err = "Could not reach a testnet node right now. Your link is saved. Try again in a moment.";
      if (phoneBody() && phoneBody().querySelector("#mz-pw") && st.tab === "home") paintWallet();
    });
  }

  function openPhoneWallet(opts) {
    /* mz-os: the phone is the only menu. Outside the phone, open the phone and its Wallet app. */
    try {
      var PM = window.MZ_PHONEMENU;
      if (PM && typeof PM.isOpen === "function" && !PM.isOpen() && typeof PM.isInPlay === "function" && PM.isInPlay() &&
          !document.body.classList.contains("mz45-split") && !openPhoneWallet._via) {
        openPhoneWallet._via = 1;
        try { PM.open(); if (PM.isOpen()) { PM.openApp("wallet"); return true; } } finally { openPhoneWallet._via = 0; }
      }
    } catch (eR) {}
    var ph = api();
    try {
      if (ph && typeof ph.open === "function") {
        if (!ph.isOpen || !ph.isOpen()) ph.open("wallet");
        if (typeof ph.unlock === "function") ph.unlock();
        if (typeof ph.app === "function") ph.app("wallet");
      } else if (window.__game && typeof window.__game.phoneOpen === "function") {
        window.__game.phoneOpen("wallet");
        if (ph && typeof ph.unlock === "function") ph.unlock();
      }
    } catch (e) {}
    if (!(opts && opts.keep)) {
      st.tab = "home";
      st.sheet = "";
      st.dex = "";
      st.embed = "";
    }
    setTimeout(function () { paintWallet(); loadLive(false); }, 40);
    setTimeout(function () { paintWallet(); }, 160);
    return true;
  }

  function enhanceTrustModal(box) {
    if (!box || box.getAttribute("data-pw-trust")) return;
    box.setAttribute("data-pw-trust", "1");
    var act = box.querySelector("#mz-rlusd-actions") || document.createElement("div");
    act.id = "mz-rlusd-actions";
    if (!act.parentNode) {
      var host = box.querySelector(".bx") || box;
      host.appendChild(act);
    }
    if (!act.querySelector("[data-pw-view]")) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "pw-btn pri";
      b.setAttribute("data-pw-view", "1");
      b.textContent = "View in wallet";
      b.style.minHeight = "44px";
      b.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        box.classList.remove("on");
        openPhoneWallet({ keep: 1 });
        setTimeout(rlView, 80);
      });
      act.appendChild(b);
    }
    var s = sessionAddr();
    var say = box.querySelector("#mz-rlusd-st");
    function talk(t) { if (say) say.textContent = t; }
    if (s.addr) {
      rpc({ method: "account_lines", params: [{ account: s.addr, ledger_index: "validated" }] }).then(function (j) {
        live.lines = (j && j.result && j.result.lines) || live.lines;
        if (rlusdSet()) talk("Confirmed: this account already has a test RLUSD trust line on the XRPL testnet. Tap View in wallet to see it.");
      }).catch(function () {
        talk("Could not read trust lines from a testnet node right now. You can still sign the TrustSet in your testnet wallet, then tap View in wallet.");
      });
    }
    var hash = lsGet(LS_HASH);
    if (hash && !act.querySelector("a.pw-txlink")) {
      var a = document.createElement("p");
      a.innerHTML = 'TrustSet receipt: <a class="pw-txlink" href="' + EXPLORER_TX + encodeURIComponent(hash) + '" target="_blank" rel="noopener">View on the testnet explorer</a>';
      act.appendChild(a);
    }
  }
  function hookTrustButton() {
    document.addEventListener("click", function (ev) {
      var t = ev.target && ev.target.closest && ev.target.closest("#mz-rlusd-trust, [data-rlusd-trust]");
      if (!t) return;
      setTimeout(function () {
        var box = document.getElementById("mz-s1-beat");
        if (box) enhanceTrustModal(box);
      }, 80);
    }, true);
  }

  function retarget(el, label) {
    if (!el || el.getAttribute("data-pw-retarget")) return;
    el.setAttribute("data-pw-retarget", "1");
    if (label && /Magnetic/i.test(el.textContent || "")) el.textContent = label;
    if (label && el.getAttribute("aria-label") && /Magnetic/i.test(el.getAttribute("aria-label"))) el.setAttribute("aria-label", label);
    el.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      openPhoneWallet();
    }, true);
  }
  function scrubOutsideRoutes() {
    hideMovedTabs();
    document.querySelectorAll('[data-pause-x="mz-magdex"], [data-pause-x="mz-dex"], [data-pause-x="markets"], [data-pause-x="dex"]').forEach(function (b) {
      retarget(b, "Wallet");
    });
    document.querySelectorAll("button, a, [role='button']").forEach(function (b) {
      var lab = ((b.getAttribute("aria-label") || "") + " " + (b.textContent || "")).trim();
      if (/Magnetic\s*DEX/i.test(lab) || /^Magnetic$/i.test((b.textContent || "").trim())) retarget(b, "Wallet");
    });
    document.querySelectorAll('#mz-phone [data-app="markets"], #mz-phone [data-mz-magdex], #mz-phone [data-mz-markets]').forEach(function (b) {
      retarget(b, "Wallet");
    });
    wrapFn(window, "MZ_RW_MARKETS", "openDex", function () { openPhoneWallet(); });
    wrapFn(window, "__mzDex", "open", function () { openPhoneWallet(); });
    if (window.__game) {
      wrapFn(window.__game, null, "dexOpen", function () { openPhoneWallet(); });
    }
    wrapPhoneMarkets();
  }
  function wrapFn(host, child, name, fn) {
    try {
      var obj = child ? host[child] : host;
      if (!obj || typeof obj[name] !== "function" || obj[name]._pw) return;
      var orig = obj[name];
      obj[name] = function () { return fn.apply(this, arguments); };
      obj[name]._pw = true;
      obj[name]._orig = orig;
    } catch (e) {}
  }
  function wrapPhoneMarkets() {
    var ph = api();
    if (!ph || ph.app && ph.app._pwApp) return;
    if (ph && typeof ph.app === "function" && !ph.app._pwApp) {
      var orig = ph.app;
      ph.app = function (id) {
        if (id === "markets" || id === "dex" || id === "trade") {
          openPhoneWallet();
          return "wallet";
        }
        var r = orig.apply(this, arguments);
        if (id === "wallet") setTimeout(paintWallet, 40);
        return r;
      };
      ph.app._pwApp = true;
    }
    if (ph && typeof ph.open === "function" && !ph.open._pwOpen) {
      var o2 = ph.open;
      ph.open = function (id) {
        if (id === "markets" || id === "dex" || id === "trade") return openPhoneWallet();
        return o2.apply(this, arguments);
      };
      ph.open._pwOpen = true;
    }
  }
  function hookOpeners() {
    if (hookOpeners._on) return;
    hookOpeners._on = 1;
    document.addEventListener("click", function (ev) {
      var t = ev.target && ev.target.closest && ev.target.closest("#btn-wallet, [data-pause-x='wallet'], [data-pause-x='mz-d4-wallet'], #mz-d4-wallet, [data-app='wallet']");
      if (!t) return;
      if (t.closest && t.closest("#mz-pm .pm-icon, #mz-pm .pm-dock")) return; /* mz-os: the phone menu opens Wallet as its own app */
      if (t.id === "btn-phone") return;
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
      try {
        var old = document.getElementById("wallet");
        if (old) old.classList.add("hidden");
        if (window.__game) window.__game.walletOpen = function () { openPhoneWallet(); };
      } catch (e) {}
      openPhoneWallet();
    }, true);
  }
  function hookPhoneClicks() {
    if (hookPhoneClicks._on) return;
    hookPhoneClicks._on = 1;
    document.addEventListener("click", function (ev) {
      var t = ev.target && ev.target.closest && ev.target.closest("#mz-phone [data-app]");
      if (!t) return;
      var app = t.getAttribute("data-app");
      if (app === "markets" || app === "dex" || app === "trade") {
        ev.preventDefault();
        ev.stopPropagation();
        openPhoneWallet();
        return;
      }
      if (app === "wallet") {
        ev.preventDefault();
        ev.stopPropagation();
        openPhoneWallet();
      }
    }, true);
  }
  function relabelDay4() {
    document.querySelectorAll("[data-pause-x='mz-d4-wallet'], #mz-d4-wallet").forEach(function (b) {
      if (b && /Phone wallet/i.test(b.textContent || "")) b.textContent = "Wallet";
    });
  }
  function watch() {
    if (watch._busy) return;
    watch._busy = 1;
    try {
      hookOpeners();
      scrubOutsideRoutes();
      relabelDay4();
      var p = phoneEl();
      var bd = phoneBody(p);
      if (p && p.classList.contains("on") && bd) {
        if (bd.querySelector && !bd.querySelector("#mz-pw") && isWalletContext(bd)) {
          paintedFor = "";
          paintWallet();
        }
      }
    } finally { watch._busy = 0; }
  }
  function isWalletContext(bd) {
    if (!bd) return false;
    if (bd.querySelector("#mz-pw")) return true;
    var html = bd.innerHTML || "";
    return /Wallet/i.test(html) && /Testnet/i.test(html);
  }

  function hook() {
    css();
    hookTrustButton();
    hookPhoneClicks();
    hookOpeners();
    hideMovedTabs();
    scrubOutsideRoutes();
    var tmo = 0;
    var mo = new MutationObserver(function (recs) {
      var i, t;
      for (i = 0; i < recs.length; i++) {
        t = recs[i].target;
        if (t && t.id === "mz-pw-css") return;
        if (t && t.closest && t.closest("#mz-pw")) return;
      }
      if (tmo) return;
      tmo = setTimeout(function () { tmo = 0; watch(); }, 80);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    setInterval(function () { hookOpeners(); scrubOutsideRoutes(); relabelDay4(); hideMovedTabs(); }, 1500);
  }

  [LEGAL, LEGAL_XRP, LEGAL_DEX, "Trust line set", "View in wallet", "Ursa DEX", "Create your own NFT", "TestXRP"].forEach(function (s) {
    if (hasDash(s)) throw new Error("dash in copy");
  });
  XAPPS.forEach(function (x) { if (hasDash(x.title) || hasDash(x.desc)) throw new Error("dash in xapp"); });

  window.MZ_PHONE_WALLET = {
    build: BUILD,
    open: openPhoneWallet,
    openDex: function () { openPhoneWallet({ keep: 1 }); openDexInternal(""); },
    openXapp: openXapp,
    goHome: goHome,
    session: sessionAddr,
    refresh: function () { return loadLive(true); },
    sampleNfts: function () { return sampleNfts(); }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
})();
