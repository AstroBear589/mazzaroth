/* 032d38p: rest of Day 4 (preview only).
   Magnetic-style markets, Xaman-style phone wallet, Ledger Legends phone,
   Observatory Comic Stand, Field Manual, and 1-tap wallet reconnect.
   Does not edit game.js, mz-systems.js, mz-xapp.js, mz-econ-live.js, or Atlantis Hoe.
   Testnet only. No em or en dashes in player-facing copy. */
(function () {
  "use strict";

  var BUILD = "032d38p";
  var TESTNET_RPC = "https://testnet.xrpl-labs.com/";
  var EXPLORER_TX = "https://testnet.xrpl.org/transactions/";
  var EXPLORER_ACCT = "https://testnet.xrpl.org/accounts/";
  var ARCADE = "https://arcade.astrobear589.com/";
  var GUIDE = "docs/How-Mazzaroth-Markets-Work.pdf";
  var SIGNS = ["aries","taurus","gemini","cancer","leo","virgo","libra","scorpio","sagittarius","capricorn","aquarius","pisces"];
  var SIGN_L = {aries:"Aries",taurus:"Taurus",gemini:"Gemini",cancer:"Cancer",leo:"Leo",virgo:"Virgo",libra:"Libra",scorpio:"Scorpio",sagittarius:"Sagittarius",capricorn:"Capricorn",aquarius:"Aquarius",pisces:"Pisces"};

  var ISSUES = [
    { id: "s1i1", title: "Ledger Legends Season 1, Issue 1", blurb: "The first ledger lesson. How a public record starts." },
    { id: "s1i2", title: "Ledger Legends Season 1, Issue 2", blurb: "Trust, tokens, and why a seed stays secret." },
    { id: "s1i3", title: "Ledger Legends Season 1, Issue 3", blurb: "Checks, receipts, and reading a payment on the ledger." },
    { id: "s1i4", title: "Ledger Legends Season 1, Issue 4", blurb: "Swap, DEX, and watching the path of a trade." },
    { id: "s1i5", title: "Ledger Legends Season 1, Issue 5", blurb: "The latest issue. New lessons in the series." }
  ];

  var TIPS = [
    "TestXRP is the label for real testnet XRP. It has no issuer. You get it from the official faucet.",
    "test RLUSD is Ripple's official testnet stable coin. It is $1 for play and has no real value.",
    "Stardust (SDT) is used in the game only. It can not be redeemed or cashed out.",
    "Never share a seed, secret number, or family key. The game will never ask for one.",
    "Check the destination address before you sign. A signed payment can not be undone.",
    "Markets here are testnet and stay open 24/7, with no circuit breakers.",
    "Inside the Xaman app, sign requests open in the wallet itself. Outside, QR and deep links stay the same.",
    "If a site asks you to type your seed to 'verify' a wallet, it is a scam. Leave."
  ];

  var SCAM = [
    { q: "A site asks you to type your family seed so it can 'verify' your wallet. What do you do?", a: ["Type it in so you can play.", "Leave. The game and a real wallet will never ask for a seed.", "Send it to a helper in chat first."], ok: 1 },
    { q: "You are about to sign a payment. What should you check first?", a: ["The destination address, the amount, and the network (testnet).", "Only the pretty logo at the top.", "Whether the fee looks lucky."], ok: 0 },
    { q: "Where should you get test TestXRP (testnet XRP)?", a: ["A stranger's direct message.", "The official XRPL testnet faucet, or a path the game already linked.", "A random pop-up that promises free mainnet XRP."], ok: 1 }
  ];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }
  function hasDash(s) { return /[\u2013\u2014\u2015]/.test(String(s || "")); }
  function ls(k, d) {
    try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; }
  }
  function ss(k, d) {
    try { var v = sessionStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; }
  }
  function looksAddr(s) { return /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(String(s || "")); }

  function session() {
    var addr = ls("mz.wallet", "") || ls("mz.tw.own", "") || ls("mz.tw.a", "");
    var via = ls("mz.wallet.via", "") || "";
    if (!looksAddr(addr)) addr = "";
    return { addr: addr, via: via, jwt: !!(ss("mz.xaman.jwt", "") || ls("mz.xaman.jwt", "")), intent: !!(ss("mz.xaman.intent", "") || ls("mz.xaman.intent", "")) };
  }
  function present() {
    var joey = null, cm = null, gem = false;
    try { joey = window.joey || window.Joey || window.JoeyWallet || (window.xrpl && (window.xrpl.joey || window.xrpl.Joey)) || null; } catch (e) {}
    try { cm = window.crossmark || (window.xrpl && window.xrpl.crossmark) || null; } catch (e) {}
    try { gem = !!(window.gemWallet || window.GemWallet || window.__GEM_WALLET__ || (window.gem && window.gem.request)); } catch (e) {}
    var xapp = false;
    try { xapp = !!(window.MZ_XAPP && window.MZ_XAPP.on); } catch (e) {}
    return { joey: joey, crossmark: cm, gem: gem, xapp: xapp };
  }

  function css() {
    if (document.getElementById("mz-day4-css")) return;
    var s = document.createElement("style");
    s.id = "mz-day4-css";
    s.textContent = [
      /* Magnetic-style market chrome in Mazzaroth colors: dense tables, teal ups, gold tabs. */
      "#mz-dex.mz-mag .box,#mz-econ.mz-mag{background:#07090f;border-color:#1c2a24}",
      "#mz-dex.mz-mag h2,#mz-econ.mz-mag .brand{color:#f0c75e;letter-spacing:.08em}",
      "#mz-dex.mz-mag .tabs button,#mz-econ.mz-mag .side button{background:#10161c;border:1px solid #1e2c28;color:#d7e6df;border-radius:999px}",
      "#mz-dex.mz-mag .tabs button.on,#mz-econ.mz-mag .side button.on{background:#20e3a2;color:#04140e;border-color:#20e3a2}",
      "#mz-dex.mz-mag .up,#mz-econ.mz-mag .up{color:#20e3a2}",
      "#mz-dex.mz-mag .dn,#mz-econ.mz-mag .dn{color:#ff5b7a}",
      "#mz-dex.mz-mag .fm-dex-cols > section,#mz-econ.mz-mag .card{background:#10151c;border:1px solid #1d2a26;border-radius:14px}",
      "#mz-dex.mz-mag table,#mz-econ.mz-mag table{font-variant-numeric:tabular-nums}",
      "#mz-dex.mz-mag th,#mz-econ.mz-mag th{color:#7d8c86;letter-spacing:.08em}",
      "#mz-d4-panel{position:fixed;inset:4% 4%;z-index:24040;background:#07090f;color:#eef2f0;border:1px solid #2a3a32;border-radius:16px;display:flex;flex-direction:column;font:16px/1.4 system-ui,sans-serif;box-shadow:0 16px 50px rgba(0,0,0,.65);overflow:hidden}",
      "#mz-d4-panel[hidden]{display:none}",
      "#mz-d4-panel .hd{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #1d2a26;background:#0c1014;flex-wrap:wrap}",
      "#mz-d4-panel .hd h2{margin:0;font:800 16px system-ui;color:#f0c75e;flex:1;letter-spacing:.04em}",
      "#mz-d4-panel .tabs{display:flex;gap:6px;overflow-x:auto;padding:8px 10px;border-bottom:1px solid #1d2a26;flex:0 0 auto}",
      "#mz-d4-panel .tabs button,#mz-d4-panel .btn,#mz-d4-panel .x{appearance:none;border:1px solid #2a3a32;background:#12181e;color:#eef2f0;border-radius:10px;padding:8px 12px;min-height:40px;min-width:40px;font:700 14px system-ui;cursor:pointer}",
      "#mz-d4-panel .tabs button.on{background:#20e3a2;color:#04140e;border-color:#20e3a2}",
      "#mz-d4-panel .btn.gold{background:#f0c75e;color:#141414;border-color:#f0c75e}",
      "#mz-d4-panel .bd{flex:1;overflow:auto;padding:12px 14px;-webkit-overflow-scrolling:touch}",
      "#mz-d4-panel .mut{color:#8b9a94;font-size:14px}",
      "#mz-d4-panel .card{background:#10151c;border:1px solid #1d2a26;border-radius:12px;padding:12px;margin:0 0 10px}",
      "#mz-d4-panel .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}",
      "#mz-d4-panel input,#mz-d4-panel select{background:#0b0e14;color:#fff;border:1px solid #2a3a32;border-radius:8px;padding:8px 10px;font:16px system-ui;max-width:100%;min-height:40px}",
      "#mz-d4-panel .phone{max-width:420px;margin:0 auto;border:10px solid #1a1f24;border-radius:28px;background:#0a0d12;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.4)}",
      "#mz-d4-panel .phone .notch{height:18px;background:#15191e}",
      "#mz-d4-panel .slide{position:relative;height:48px;border-radius:999px;background:#151c18;border:1px solid #2a3a32;overflow:hidden;touch-action:none;user-select:none}",
      "#mz-d4-panel .slide i{position:absolute;left:2px;top:2px;width:44px;height:44px;border-radius:50%;background:#20e3a2;color:#04140e;display:flex;align-items:center;justify-content:center;font-weight:800}",
      "#mz-d4-panel .slide span{display:block;text-align:center;line-height:48px;color:#8b9a94;pointer-events:none}",
      "#mz-d4-panel .wheel{display:block;width:min(280px,80vw);height:auto;margin:8px auto}",
      "#mz-d4-panel .ok{color:#20e3a2}",
      "#mz-d4-panel .bad{color:#ff5b7a}",
      "#mz-d4-lock{position:fixed;inset:0;z-index:100010;background:rgba(4,7,17,.72);display:flex;align-items:center;justify-content:center;padding:16px}",
      "#mz-d4-lock .bx{max-width:480px;width:100%;background:#0b1224;border:1px solid rgba(240,199,94,.45);border-radius:12px;padding:18px;color:#eef2fa;font:15px/1.45 system-ui}",
      "#mz-d4-lock h2{color:#f0c75e;margin:0 0 10px;font-size:18px}",
      "#mz-d4-lock button{appearance:none;border:0;border-radius:8px;padding:10px 14px;margin-top:10px;font:600 14px system-ui;cursor:pointer;background:#f0c75e;color:#141414}",
      "html.mz-xapp #mz-d4-panel{inset:0;border-radius:0}",
      "html.mz-xapp,html.mz-xapp body{overflow-x:hidden}",
      "html.mz-xapp #mz-d4-panel .tabs button,html.mz-xapp #mz-d4-panel .btn{font-size:16px}"
    ].join("");
    document.head.appendChild(s);
  }

  function lockNotice(msg) {
    var old = document.getElementById("mz-d4-lock");
    if (old) old.remove();
    var box = document.createElement("div");
    box.id = "mz-d4-lock";
    box.setAttribute("role", "dialog");
    box.innerHTML = "<div class=\"bx\"><h2>LOCKED</h2><p>" + esc(msg) + "</p><button type=\"button\" data-x=\"1\">OK</button></div>";
    document.body.appendChild(box);
    function close() { if (box.parentNode) box.remove(); }
    box.addEventListener("click", function (e) {
      if (e.target === box || (e.target.getAttribute && e.target.getAttribute("data-x"))) close();
    });
    var ok = box.querySelector("button");
    if (ok && ok.focus) ok.focus();
  }

  var panel = null, view = "wallet", tab = "home", pendingTx = null, tipI = 0, tipTimer = 0;

  function closePanel() {
    if (panel) panel.hidden = true;
  }

  function openPanel(which, whichTab) {
    css();
    view = which || "wallet";
    tab = whichTab || defaultTab(view);
    panel = document.getElementById("mz-d4-panel");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "mz-d4-panel";
      panel.setAttribute("role", "dialog");
      document.body.appendChild(panel);
      panel.addEventListener("click", onPanelClick);
      panel.addEventListener("keydown", function (e) {
        if (e.key === "Escape") { closePanel(); return; }
        if ((e.key === "Enter" || e.key === " ") && e.target && e.target.closest && e.target.closest("button")) {
          if (e.key === " ") e.preventDefault();
        }
      });
    }
    panel.hidden = false;
    paint();
  }

  function defaultTab(v) {
    return v === "wallet" ? "home" : (v === "manual" ? "start" : (v === "legends" ? "issues" : "stand"));
  }

  function titles() {
    return { wallet: "Phone wallet", manual: "Field Manual", legends: "Ledger Legends", stand: "Observatory Comic Stand" };
  }

  function tabList() {
    if (view === "wallet") return [["home","Home"],["lines","Trust lines"],["send","Send"],["request","Request"],["nfts","NFTs"],["events","Events"]];
    if (view === "manual") return [["start","Start"],["coins","Coins"],["markets","Markets"],["wallets","Wallets"],["safety","Safety"],["progress","Progress"],["receipts","Receipts"],["tips","30s tips"]];
    if (view === "legends") return [["issues","Issues"],["phone","Phone app"]];
    return [["stand","Stand"],["issues","Issues"]];
  }

  function paint() {
    if (!panel) return;
    var tabs = tabList().map(function (t) {
      return "<button type=\"button\" data-tab=\"" + t[0] + "\" class=\"" + (tab === t[0] ? "on" : "") + "\">" + esc(t[1]) + "</button>";
    }).join("");
    panel.innerHTML = "<div class=\"hd\"><h2>" + esc(titles()[view] || "Day 4") + "</h2><button type=\"button\" class=\"x\" data-k=\"close\">Close</button></div>" +
      "<div class=\"tabs\" role=\"tablist\">" + tabs + "</div><div class=\"bd\" id=\"mz-d4-bd\"></div>";
    var bd = document.getElementById("mz-d4-bd");
    if (view === "wallet") paintWallet(bd);
    else if (view === "manual") paintManual(bd);
    else paintLegends(bd);
  }

  function connectBar() {
    var s = session(), p = present(), bits = [];
    if (s.addr) bits.push("Linked: " + s.addr.slice(0, 8) + "..." + (s.via ? " via " + esc(s.via) : ""));
    else bits.push("No wallet linked yet.");
    var btns = "";
    if (s.addr || s.jwt || s.intent || p.xapp) {
      btns += "<button type=\"button\" class=\"btn gold\" data-k=\"tap-xaman\">" + (p.xapp ? "Use Xaman in this app" : "Reconnect Xaman in 1 tap") + "</button>";
    } else {
      btns += "<button type=\"button\" class=\"btn gold\" data-k=\"tap-xaman\">Connect Xaman in 1 tap</button>";
    }
    btns += "<button type=\"button\" class=\"btn\" data-k=\"tap-crossmark\">" + (p.crossmark ? (s.via === "crossmark" ? "Reconnect Crossmark" : "Connect Crossmark in 1 tap") : "Crossmark (not in this browser)") + "</button>";
    btns += "<button type=\"button\" class=\"btn\" data-k=\"tap-joey\">" + (p.joey ? "Connect Joey in 1 tap" : "Joey (open the Joey app or extension)") + "</button>";
    btns += "<button type=\"button\" class=\"btn\" data-k=\"tap-gem\">" + (p.gem ? "Connect GemWallet in 1 tap" : "GemWallet (not installed)") + "</button>";
    return "<div class=\"card\"><b>1-tap connect</b><p class=\"mut\">" + bits.join(" ") + " Testnet only. Existing QR and deep link sign-in still work the same way outside this panel.</p><div class=\"row\">" + btns + "</div></div>";
  }

  function paintWallet(bd) {
    var s = session();
    var head = "<div class=\"phone\"><div class=\"notch\"></div><div style=\"padding:12px\">";
    var foot = "</div></div>";
    if (tab === "home") {
      bd.innerHTML = head + "<p class=\"mut\">Xaman-style phone wallet. " + "Balances load from the XRPL testnet when an address is linked." + "</p>" +
        connectBar() + "<div class=\"card\" id=\"mz-d4-bal\"><b>Balances</b><p class=\"mut\">Loading...</p></div>" + foot;
      loadBalances();
      return;
    }
    if (tab === "lines") {
      bd.innerHTML = head + "<div class=\"card\" id=\"mz-d4-lines\"><b>Trust lines</b><p class=\"mut\">Loading...</p></div>" +
        "<p class=\"mut\">A trust line is how you hold a token from an issuer. Stardust and test RLUSD use trust lines. TestXRP does not, because it is native testnet XRP.</p>" + foot;
      loadLines();
      return;
    }
    if (tab === "send") {
      bd.innerHTML = head + "<div class=\"card\"><b>Send test TestXRP</b><p class=\"mut\">Testnet only. Check the address. A signed payment can not be undone.</p>" +
        "<p><input id=\"mz-d4-to\" placeholder=\"Destination r-address\" aria-label=\"Destination\"></p>" +
        "<p><input id=\"mz-d4-amt\" type=\"number\" min=\"0\" step=\"any\" placeholder=\"Amount in TestXRP\" aria-label=\"Amount\"></p>" +
        "<button type=\"button\" class=\"btn gold\" data-k=\"prep-send\">Prepare payment</button></div>" +
        "<div class=\"card\"><b>Slide to sign</b><p class=\"mut\" id=\"mz-d4-slide-msg\">Prepare a payment first. Nothing is sent until you slide and approve in your wallet.</p>" +
        "<div class=\"slide\" id=\"mz-d4-slide\"><i data-k=\"knob\">></i><span>Slide to sign</span></div></div>" + foot;
      bindSlide();
      return;
    }
    if (tab === "request") {
      var addr = s.addr || "Link a wallet to show your request address.";
      bd.innerHTML = head + "<div class=\"card\"><b>Request</b><p class=\"mut\">Share your testnet address so someone can send you test TestXRP. This is not a mainnet request.</p>" +
        "<p style=\"word-break:break-all\"><b id=\"mz-d4-req-addr\">" + esc(addr) + "</b></p>" +
        "<button type=\"button\" class=\"btn gold\" data-k=\"copy-addr\">Copy address</button></div>" + foot;
      return;
    }
    if (tab === "nfts") {
      bd.innerHTML = head + "<div class=\"card\" id=\"mz-d4-nfts\"><b>NFTs and land deeds</b><p class=\"mut\">Loading...</p></div>" +
        "<p class=\"mut\">Land plot deeds also appear under Markets, on the Plots tab. Testnet only.</p>" + foot;
      loadNfts();
      return;
    }
    bd.innerHTML = head + "<div class=\"card\" id=\"mz-d4-ev\"><b>Events</b><p class=\"mut\">Recent testnet receipts from this device.</p>" + receiptsHtml() + "</div>" + foot;
  }

  function rpc(body) {
    return fetch(TESTNET_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(body)
    }).then(function (r) { return r.json(); });
  }

  function loadBalances() {
    var el = document.getElementById("mz-d4-bal");
    var s = session();
    if (!el) return;
    if (!s.addr) { el.innerHTML = "<b>Balances</b><p class=\"mut\">Connect a wallet in 1 tap to load testnet balances.</p>"; return; }
    rpc({ method: "account_info", params: [{ account: s.addr, ledger_index: "validated", strict: true }] }).then(function (j) {
      var dro = j && j.result && j.result.account_data && j.result.account_data.Balance;
      var xrp = dro != null ? (Number(dro) / 1e6) : null;
      el.innerHTML = "<b>Balances</b><p>Address <span style=\"word-break:break-all\">" + esc(s.addr) + "</span></p>" +
        "<p><b>" + (xrp != null ? xrp.toFixed(6) : "unavailable") + " TestXRP</b> <span class=\"mut\">(testnet XRP)</span></p>" +
        "<p class=\"mut\">Open the full account on the testnet explorer from Receipts in the Field Manual.</p>";
    }).catch(function () {
      el.innerHTML = "<b>Balances</b><p class=\"mut\">Could not reach the testnet node right now. Your link is saved. Try again in a moment.</p>";
    });
  }

  function loadLines() {
    var el = document.getElementById("mz-d4-lines");
    var s = session();
    if (!el) return;
    if (!s.addr) { el.innerHTML = "<b>Trust lines</b><p class=\"mut\">Connect a wallet to load trust lines.</p>"; return; }
    rpc({ method: "account_lines", params: [{ account: s.addr, ledger_index: "validated" }] }).then(function (j) {
      var lines = (j && j.result && j.result.lines) || [];
      if (!lines.length) { el.innerHTML = "<b>Trust lines</b><p class=\"mut\">No trust lines on this testnet account yet. Open one from the Mars Bank teller for SDT, or the test RLUSD button in Markets.</p>"; return; }
      el.innerHTML = "<b>Trust lines</b><table><tr><th>Currency</th><th>Issuer</th><th>Balance</th></tr>" + lines.slice(0, 40).map(function (L) {
        return "<tr><td>" + esc(L.currency) + "</td><td style=\"word-break:break-all\">" + esc(L.account) + "</td><td>" + esc(L.balance) + "</td></tr>";
      }).join("") + "</table>";
    }).catch(function () {
      el.innerHTML = "<b>Trust lines</b><p class=\"mut\">Could not reach the testnet node right now.</p>";
    });
  }

  function loadNfts() {
    var el = document.getElementById("mz-d4-nfts");
    var s = session();
    if (!el) return;
    if (!s.addr) { el.innerHTML = "<b>NFTs and land deeds</b><p class=\"mut\">Connect a wallet to load testnet NFTs.</p>"; return; }
    rpc({ method: "account_nfts", params: [{ account: s.addr, ledger_index: "validated" }] }).then(function (j) {
      var nfts = (j && j.result && j.result.account_nfts) || [];
      if (!nfts.length) { el.innerHTML = "<b>NFTs and land deeds</b><p class=\"mut\">No testnet NFTs on this account yet. Land plot deeds will show here after you mint or receive one on testnet.</p>"; return; }
      el.innerHTML = "<b>NFTs and land deeds</b><ul>" + nfts.slice(0, 30).map(function (n) {
        return "<li style=\"word-break:break-all\">" + esc(n.NFTokenID || n.nft_id || "NFT") + "</li>";
      }).join("") + "</ul>";
    }).catch(function () {
      el.innerHTML = "<b>NFTs and land deeds</b><p class=\"mut\">Could not reach the testnet node right now.</p>";
    });
  }

  function receiptsHtml() {
    var hashes = [];
    try { hashes = JSON.parse(ls("mz.d4.receipts", "[]") || "[]"); } catch (e) { hashes = []; }
    if (!hashes.length) return "<p class=\"mut\">No receipts stored on this device yet. After a testnet sign, the hash will show here.</p>";
    return "<ul>" + hashes.slice(0, 20).map(function (h) {
      return "<li><a href=\"" + esc(EXPLORER_TX + h) + "\" target=\"_blank\" rel=\"noopener\">" + esc(h.slice(0, 12)) + "...</a></li>";
    }).join("") + "</ul>";
  }

  function saveReceipt(hash) {
    if (!hash) return;
    var hashes = [];
    try { hashes = JSON.parse(ls("mz.d4.receipts", "[]") || "[]"); } catch (e) { hashes = []; }
    if (hashes.indexOf(hash) < 0) hashes.unshift(hash);
    try { localStorage.setItem("mz.d4.receipts", JSON.stringify(hashes.slice(0, 30))); } catch (e) {}
  }

  function bindSlide() {
    var track = document.getElementById("mz-d4-slide");
    if (!track) return;
    var knob = track.querySelector("i");
    var startX = 0, startL = 0, down = false;
    function maxL() { return Math.max(0, track.clientWidth - knob.clientWidth - 4); }
    function setL(x) { knob.style.left = Math.max(2, Math.min(maxL(), x)) + "px"; }
    function end() {
      if (!down) return;
      down = false;
      if (parseFloat(knob.style.left) >= maxL() - 2) doSign();
      else setL(2);
    }
    knob.addEventListener("pointerdown", function (e) { down = true; startX = e.clientX; startL = parseFloat(knob.style.left) || 2; try { knob.setPointerCapture(e.pointerId); } catch (err) {} });
    track.addEventListener("pointermove", function (e) { if (down) setL(startL + (e.clientX - startX)); });
    track.addEventListener("pointerup", end);
    track.addEventListener("pointercancel", end);
  }

  function prepSend() {
    var to = (document.getElementById("mz-d4-to") || {}).value || "";
    var amt = Number((document.getElementById("mz-d4-amt") || {}).value || 0);
    var msg = document.getElementById("mz-d4-slide-msg");
    if (!looksAddr(to)) { if (msg) msg.textContent = "Enter a valid r-address. Nothing was prepared."; return; }
    if (!(amt > 0)) { if (msg) msg.textContent = "Enter an amount greater than 0. Nothing was prepared."; return; }
    pendingTx = {
      TransactionType: "Payment",
      Destination: to,
      Amount: String(Math.round(amt * 1e6)),
      label: amt + " TestXRP to " + to
    };
    if (msg) msg.textContent = "Ready: " + pendingTx.label + " on the XRPL testnet. Slide to sign, then approve in your wallet.";
  }

  function doSign() {
    var msg = document.getElementById("mz-d4-slide-msg");
    function say(t) { if (msg) msg.textContent = t; }
    if (!pendingTx) { say("Prepare a payment first. Nothing was sent."); return; }
    var p = present();
    var s = session();
    if (p.xapp && window.MZ_XAPP && typeof window.MZ_XAPP.sign === "function") {
      say("Inside Xaman, sign requests open in the wallet. If a payload is already open, approve it there. This preview will not auto-create a mainnet payment.");
      /* Testnet payment via in-app sign still needs a payload UUID from the live Xaman JWT path. */
      lockNotice("Locked: creating a brand new Xaman payload from this panel still uses your existing Xaman sign-in. Open Send from the wallet you already connected, or reconnect Xaman in 1 tap. Nothing was sent.");
      return;
    }
    if (p.crossmark && p.crossmark.methods && p.crossmark.methods.signAndSubmitAndWait) {
      say("Check the payment in Crossmark. Nothing is sent until you approve it.");
      Promise.resolve(p.crossmark.methods.signAndSubmitAndWait(pendingTx)).then(function (res) {
        var hash = res && (res.response && (res.response.txid || res.response.hash) || res.txid || res.hash);
        if (hash) saveReceipt(hash);
        say(hash ? ("Submitted on testnet. Receipt " + hash.slice(0, 12) + "...") : "Crossmark closed or did not return a hash. Nothing else was sent.");
      }).catch(function () { say("Crossmark did not send the payment. You can try Joey or Xaman."); });
      return;
    }
    if (p.joey && p.joey.signAndSubmit) {
      say("Check the payment in Joey. Nothing is sent until you approve it.");
      Promise.resolve(p.joey.signAndSubmit(pendingTx)).then(function (res) {
        var hash = res && (res.hash || res.txid);
        if (hash) saveReceipt(hash);
        say(hash ? ("Submitted on testnet. Receipt " + hash.slice(0, 12) + "...") : "Joey closed or did not return a hash.");
      }).catch(function () { say("Joey did not send the payment. You can try Crossmark or Xaman."); });
      return;
    }
    say("Connect Crossmark, Joey, or Xaman in 1 tap first. Nothing was sent.");
  }

  function paintManual(bd) {
    if (tab === "start") {
      bd.innerHTML = "<div class=\"card\"><b>Start here</b><p>This is the Field Manual for The Mazzaroth. It is a tabbed game guide. You are on XRPL Testnet. Nothing here is real money.</p>" +
        "<p>Your first minutes: pick a path, learn where each coin comes from in Story Mode, open Markets, and (if you want) connect a testnet wallet in 1 tap.</p>" +
        "<a class=\"btn gold\" id=\"mz-d4-guide\" href=\"" + GUIDE + "\" download=\"How-Mazzaroth-Markets-Work.pdf\" target=\"_blank\" rel=\"noopener\">Download How Mazzaroth Markets Work (PDF)</a></div>";
      return;
    }
    if (tab === "coins") {
      bd.innerHTML = "<div class=\"card\"><b>Where each coin comes from</b><ul>" +
        "<li><b>TestXRP</b> is real testnet XRP, the ledger's native coin. No issuer. Official faucet.</li>" +
        "<li><b>test RLUSD</b> is Ripple's official testnet stable coin, issuer rQhWct2fv4Vc4KRjRgMrxa8xPN9Zx9iLKV. $1 for play, no real value.</li>" +
        "<li><b>Stardust (SDT)</b> is issued by the game. Never tradeable. Can not be redeemed or cashed out. Used in the game only.</li>" +
        "<li><b>Planet coins</b> are issued by the game and trade against TestXRP.</li></ul></div>";
      return;
    }
    if (tab === "markets") {
      bd.innerHTML = "<div class=\"card\"><b>Markets</b><p>Planet coins trade against TestXRP in player pools, 24/7, with no circuit breakers. The DEX, pools and lending screens now use a Magnetic-style layout in Mazzaroth colors.</p>" +
        "<button type=\"button\" class=\"btn gold\" data-k=\"open-markets\">Open Markets</button> <button type=\"button\" class=\"btn\" data-k=\"open-dex\">Open the Exchange</button></div>";
      return;
    }
    if (tab === "wallets") {
      bd.innerHTML = connectBar() + "<div class=\"card\"><p class=\"mut\">Xaman, Joey, Crossmark and GemWallet holders can reconnect in 1 tap when the wallet is present. The game never asks for a seed or secret.</p></div>";
      return;
    }
    if (tab === "safety") {
      paintQuiz(bd);
      return;
    }
    if (tab === "progress") {
      bd.innerHTML = "<div class=\"card\"><b>360 progress wheel</b><p class=\"mut\">Your current sign is marked when the game has saved one. The wheel is a full circle of the 12 signs.</p>" + wheelSvg() + "</div>";
      return;
    }
    if (tab === "receipts") {
      var s = session();
      bd.innerHTML = "<div class=\"card\"><b>Explorer receipts</b><p class=\"mut\">Testnet explorer links only.</p>" + receiptsHtml() +
        (s.addr ? "<p><a href=\"" + esc(EXPLORER_ACCT + s.addr) + "\" target=\"_blank\" rel=\"noopener\">Open this account on testnet.xrpl.org</a></p>" : "") + "</div>";
      return;
    }
    paintTips(bd);
  }

  function currentSign() {
    var id = (ls("mz.sign", "") || "").toLowerCase();
    if (SIGNS.indexOf(id) >= 0) return id;
    return "";
  }

  function wheelSvg() {
    var cur = currentSign();
    var cx = 140, cy = 140, r = 110, i, a0, a1, x1, y1, x2, y2, large, fill, lab;
    var parts = [];
    for (i = 0; i < 12; i++) {
      a0 = (Math.PI * 2 * i) / 12 - Math.PI / 2;
      a1 = (Math.PI * 2 * (i + 1)) / 12 - Math.PI / 2;
      x1 = cx + r * Math.cos(a0); y1 = cy + r * Math.sin(a0);
      x2 = cx + r * Math.cos(a1); y2 = cy + r * Math.sin(a1);
      fill = SIGNS[i] === cur ? "#f0c75e" : "#1a2420";
      parts.push("<path d=\"M" + cx + "," + cy + " L" + x1.toFixed(1) + "," + y1.toFixed(1) + " A" + r + "," + r + " 0 0 1 " + x2.toFixed(1) + "," + y2.toFixed(1) + " Z\" fill=\"" + fill + "\" stroke=\"#2a3a32\" data-sign=\"" + SIGNS[i] + "\"></path>");
      lab = (a0 + a1) / 2;
      parts.push("<text x=\"" + (cx + (r - 28) * Math.cos(lab)).toFixed(1) + "\" y=\"" + (cy + (r - 28) * Math.sin(lab) + 4).toFixed(1) + "\" text-anchor=\"middle\" font-size=\"9\" fill=\"#d7e6df\">" + esc(SIGN_L[SIGNS[i]].slice(0, 3)) + "</text>");
    }
    return "<svg class=\"wheel\" viewBox=\"0 0 280 280\" role=\"img\" aria-label=\"Zodiac progress wheel\">" + parts.join("") + "</svg>" +
      "<p class=\"mut\">" + (cur ? ("Current sign: " + SIGN_L[cur] + ".") : "No sign saved on this device yet.") + "</p>";
  }

  var quizI = 0;
  function paintQuiz(bd) {
    if (quizI >= SCAM.length) {
      bd.innerHTML = "<div class=\"card\"><b>Scam-spotter</b><p class=\"ok\">Nice work. You finished the three checks.</p><button type=\"button\" class=\"btn\" data-k=\"quiz-again\">Try again</button></div>";
      return;
    }
    var item = SCAM[quizI];
    bd.innerHTML = "<div class=\"card\"><b>Scam-spotter</b><p class=\"q\">" + esc(item.q) + "</p>" +
      item.a.map(function (t, i) { return "<button type=\"button\" class=\"btn\" data-k=\"quiz-ans\" data-quiz=\"" + i + "\" style=\"display:block;width:100%;text-align:left;margin:0 0 8px\">" + esc(t) + "</button>"; }).join("") +
      "<p class=\"mut\" id=\"mz-d4-qmsg\">Retry is allowed. No penalty.</p></div>";
  }

  function paintTips(bd) {
    function show() {
      bd.innerHTML = "<div class=\"card\"><b>30 second refresher</b><p id=\"mz-d4-tip\">" + esc(TIPS[tipI % TIPS.length]) + "</p>" +
        "<p class=\"mut\">A new tip every 30 seconds, or tap Next.</p>" +
        "<button type=\"button\" class=\"btn gold\" data-k=\"tip-next\">Next tip</button></div>";
    }
    show();
    if (tipTimer) clearInterval(tipTimer);
    tipTimer = setInterval(function () { tipI += 1; if (document.getElementById("mz-d4-tip")) document.getElementById("mz-d4-tip").textContent = TIPS[tipI % TIPS.length]; }, 30000);
  }

  function paintLegends(bd) {
    var list = ISSUES.map(function (is) {
      return "<div class=\"card\"><b>" + esc(is.title) + "</b><p class=\"mut\">" + esc(is.blurb) + "</p>" +
        "<button type=\"button\" class=\"btn gold\" data-k=\"open-ll\" data-id=\"" + esc(is.id) + "\">Read on the Ledger Legends stand</button></div>";
    }).join("");
    if (view === "stand" && tab === "stand") {
      bd.innerHTML = "<div class=\"card\"><b>Observatory Comic Stand</b><p>You are at the Ephemeris Observatory stand. Ledger Legends issues live here, next to the star log. Full issues open on the public Ledger Legends arcade, in a new tab. The live game site is not changed.</p>" +
        "<button type=\"button\" class=\"btn gold\" data-k=\"open-arcade\">Open Ledger Legends arcade</button></div>" + list;
      return;
    }
    bd.innerHTML = "<div class=\"phone\"><div class=\"notch\"></div><div style=\"padding:12px\"><b>Ledger Legends Phone</b><p class=\"mut\">A compact reader for the series. Pick an issue, then open it on the arcade.</p>" + list + "</div></div>";
  }

  function onPanelClick(ev) {
    var t = ev.target && ev.target.closest && ev.target.closest("button, a, [data-k]");
    if (!t) return;
    var k = t.getAttribute("data-k");
    var tb = t.getAttribute("data-tab");
    if (tb) { tab = tb; paint(); return; }
    if (k === "close") { closePanel(); return; }
    if (k === "prep-send") { prepSend(); return; }
    if (k === "copy-addr") {
      var s = session();
      if (!s.addr) { lockNotice("Link a wallet first, then you can copy a request address."); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s.addr);
      var n = document.getElementById("mz-d4-req-addr");
      if (n) n.nextSibling;
      t.textContent = "Copied";
      return;
    }
    if (k === "open-markets") { closePanel(); try { var b = document.querySelector('[data-pause-x="mz-econ"]'); if (b) b.click(); } catch (e) {} return; }
    if (k === "open-dex") { closePanel(); try { if (window.__mzDex && typeof window.__mzDex.open === "function") window.__mzDex.open(); else { var d = document.getElementById("mz-dex"); if (d) d.classList.add("on"); } } catch (e) {} return; }
    if (k === "open-arcade" || k === "open-ll") { window.open(ARCADE, "_blank", "noopener"); return; }
    if (k === "quiz-again") { quizI = 0; tab = "safety"; paint(); return; }
    if (k === "quiz-ans") {
      var item = SCAM[quizI];
      var msg = document.getElementById("mz-d4-qmsg");
      if (!item) return;
      if (Number(t.getAttribute("data-quiz")) === item.ok) {
        if (msg) { msg.className = "ok"; msg.textContent = "That's right."; }
        quizI += 1;
        setTimeout(function () { if (view === "manual" && tab === "safety") paint(); }, 400);
      } else if (msg) { msg.className = "bad"; msg.textContent = "Not quite. Read it again and try once more. No penalty."; }
      return;
    }
    if (k === "tip-next") { tipI += 1; var p = document.getElementById("mz-d4-tip"); if (p) p.textContent = TIPS[tipI % TIPS.length]; return; }
    if (k === "tap-xaman") { tapXaman(); return; }
    if (k === "tap-crossmark") { tapCrossmark(); return; }
    if (k === "tap-joey") { tapJoey(); return; }
    if (k === "tap-gem") { tapGem(); return; }
  }

  function remember(addr, via) {
    if (!looksAddr(addr)) return;
    try { localStorage.setItem("mz.wallet", addr); localStorage.setItem("mz.wallet.via", via); } catch (e) {}
  }

  function tapXaman() {
    var p = present();
    if (p.xapp) {
      lockNotice("You are already inside Xaman. This account is the one open in the wallet. Sign requests will open in the app. The game never asks for a seed.");
      paint();
      return;
    }
    var btn = document.querySelector("[data-t31=\"xaman\"], button[data-a=\"xaman\"], #wl-xaman, button.t31-go[data-t31=\"xaman\"]");
    if (btn) { closePanel(); btn.click(); return; }
    /* Fall back: keep the existing title/wallet Xaman path by asking the player to use the known Sign in with Xaman control. */
    lockNotice("Xaman 1-tap uses the same QR or deep link flow you already have. Open the wallet screen and choose Sign in with Xaman. Nothing about that path was changed.");
  }

  function tapCrossmark() {
    var p = present();
    if (!p.crossmark) {
      lockNotice("Crossmark is not in this browser. Install the Crossmark extension, then come back and tap again. Your existing QR and address flows still work.");
      return;
    }
    var api = p.crossmark;
    var getAddr = api.getAddress || (api.methods && (api.methods.getAddress || api.methods.address));
    function ok(addr) {
      if (looksAddr(addr)) { remember(addr, "crossmark"); paint(); }
      else lockNotice("Crossmark is open. Approve the connection in the extension if it asked. If you already linked it in the Exchange wallet tab, that link still works.");
    }
    try {
      if (typeof api.connect === "function") {
        Promise.resolve(api.connect()).then(function (r) {
          var addr = (r && (r.address || r.account)) || "";
          ok(addr);
        }).catch(function () { lockNotice("Crossmark did not finish connecting. You can still use the Exchange wallet tab, the same way as before."); });
        return;
      }
      if (api.methods && typeof api.methods.connect === "function") {
        Promise.resolve(api.methods.connect()).then(function (r) { ok((r && (r.address || r.account)) || ""); }).catch(function () { ok(""); });
        return;
      }
    } catch (e) {}
    lockNotice("Crossmark is installed. Use the Exchange wallet tab to finish a testnet link if this 1-tap did not return an address. The old path was not removed.");
  }

  function tapJoey() {
    var p = present();
    if (!p.joey) {
      lockNotice("Joey is not visible in this browser. Open the Joey app or extension, then tap again. Your existing Joey sign path still works.");
      return;
    }
    var J = p.joey;
    try {
      if (typeof J.connect === "function") {
        Promise.resolve(J.connect()).then(function (r) {
          var addr = (r && (r.address || r.account)) || "";
          if (looksAddr(addr)) { remember(addr, "joey"); paint(); }
          else lockNotice("Joey is open. Approve the connection if it asked. The existing Joey sign path still works.");
        }).catch(function () { lockNotice("Joey did not finish connecting. The existing Joey path in the Exchange is unchanged."); });
        return;
      }
    } catch (e) {}
    lockNotice("Joey is present. Use the Exchange wallet tab if you still need to link an address. Nothing about the old Joey flow was changed.");
  }

  function tapGem() {
    var p = present();
    if (!p.gem) {
      lockNotice("GemWallet is not installed in this browser. Install the GemWallet extension, then tap again. You can keep using Xaman, Joey or Crossmark in the meantime.");
      return;
    }
    var G = window.gemWallet || window.GemWallet || window.gem;
    try {
      var fn = G && (G.getPublicAddress || G.getAddress || G.connect);
      if (typeof fn === "function") {
        Promise.resolve(fn.call(G)).then(function (r) {
          var addr = typeof r === "string" ? r : (r && (r.address || r.publicAddress || r.account || (r.result && r.result.address)));
          if (looksAddr(addr)) { remember(addr, "gemwallet"); paint(); }
          else lockNotice("GemWallet is installed. Approve the connection in the extension if it asked.");
        }).catch(function () { lockNotice("GemWallet did not finish connecting. You can still use Xaman, Joey or Crossmark."); });
        return;
      }
    } catch (e) {}
    lockNotice("GemWallet is installed, but this preview could not read a 1-tap address API. You can still use Xaman, Joey or Crossmark. Nothing else was changed.");
  }

  function skinMarkets() {
    var dex = document.getElementById("mz-dex");
    if (dex) dex.classList.add("mz-mag");
    var econ = document.getElementById("mz-econ");
    if (econ) {
      econ.classList.add("mz-mag");
      var side = econ.querySelector(".side");
      if (side && !side.querySelector("[data-d4-farm]")) {
        var b = document.createElement("button");
        b.type = "button";
        b.setAttribute("data-d4-farm", "1");
        b.textContent = "Farming";
        b.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          openFarmNote();
        });
        side.appendChild(b);
      }
    }
  }

  function openFarmNote() {
    /* Farming is the pool fee share already earned in Pools. No invented APY. */
    var html = "<div class=\"card\" id=\"mz-d4-farm-card\"><b>Farming</b><p>On testnet, farming is the fee share you earn by adding liquidity in Pools. There is no separate farm token and no invented APY.</p><p class=\"mut\">Open Pools, add TestXRP and the planet coin, and the pool fee goes to liquidity providers. Markets stay open 24/7.</p><button type=\"button\" class=\"btn gold\" id=\"mz-d4-goto-pools\">Open Pools</button></div>";
    var body = document.getElementById("mz-econ-b");
    if (body) {
      var old = document.getElementById("mz-d4-farm-card");
      if (old) old.remove();
      body.insertAdjacentHTML("afterbegin", html);
      var go = document.getElementById("mz-d4-goto-pools");
      if (go) go.addEventListener("click", function () {
        var t = document.querySelector("#mz-econ .side [data-t=\"pools\"]");
        if (t) t.click();
      });
    } else {
      openPanel("manual", "markets");
    }
  }

  function addMenuButtons() {
    var more = document.getElementById("pause-more") || document.querySelector("#pause .more") || document.getElementById("pause");
    if (!more) return;
    var items = [
      ["mz-d4-wallet", "Phone wallet", function () { openPanel("wallet", "home"); }],
      ["mz-d4-manual", "Field Manual", function () { openPanel("manual", "start"); }],
      ["mz-d4-ll", "Ledger Legends", function () { openPanel("legends", "phone"); }],
      ["mz-d4-stand", "Comic Stand", function () { openPanel("stand", "stand"); }]
    ];
    items.forEach(function (it) {
      if (more.querySelector('[data-pause-x="' + it[0] + '"]')) return;
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("data-pause-x", it[0]);
      b.textContent = it[1];
      b.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        it[2]();
      });
      more.appendChild(b);
    });
  }

  function hook() {
    css();
    skinMarkets();
    addMenuButtons();
    var tmo = 0;
    var mo = new MutationObserver(function () {
      if (tmo) return;
      tmo = setTimeout(function () { tmo = 0; skinMarkets(); addMenuButtons(); }, 80);
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  SCAM.forEach(function (item) { if (hasDash(item.q) || item.a.some(hasDash)) throw new Error("dash in quiz"); });
  TIPS.forEach(function (t) { if (hasDash(t)) throw new Error("dash in tip"); });

  window.MZ_DAY4 = { build: BUILD, open: openPanel, close: closePanel, session: session };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
})();
