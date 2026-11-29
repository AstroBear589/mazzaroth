/* 032d38y: Real World Markets search/sort, Magnetic-style coin detail,
   and a Magnetic DEX / Trade entry on the pause menu and phone.
   Missing metrics show as "n/a". Testnet only. No em or en dashes. */
(function () {
  "use strict";

  var BUILD = "032d38y";
  var TREND_URL = "https://api.coingecko.com/api/v3/search/trending";
  var CG_CHART = "https://api.coingecko.com/api/v3/coins/";
  var TREND_MS = 10 * 60 * 1000;
  var MAG_TOKEN = "https://xmagnetic.org/tokens/";

  var PLANETS = {
    earth: "Earth", moon: "Moon", mercury: "Mercury", venus: "Venus",
    mars: "Mars", jupiter: "Jupiter", saturn: "Saturn", uranus: "Uranus",
    neptune: "Neptune", pluto: "Pluto", sun: "Sun", atlantis: "Atlantis",
    chiron: "Chiron", ceres: "Ceres"
  };
  var CODES = {earth:"TER",moon:"LUN",mercury:"MRC",venus:"VEN",mars:"MRS",jupiter:"JUP",saturn:"SAT",uranus:"URN",neptune:"NEP",pluto:"PLU",sun:"SUN",atlantis:"ATL",chiron:"CHI",ceres:"CER"};
  var RANGES = [["1D", 1], ["1W", 7], ["1M", 30], ["1Y", 365]];

  var VIEWS = [
    ["all", "All"],
    ["trending", "Trending"],
    ["gainers", "Gainers"],
    ["losers", "Losers"]
  ];
  var SORTS = [
    ["mcap", "Market Cap"],
    ["px", "Price"],
    ["c24", "24h %"],
    ["c7", "7d %"],
    ["vol", "24h Volume"],
    ["holders", "Holders"],
    ["liq", "Liquidity"],
    ["traders", "24h Traders"]
  ];

  var st = {
    view: "all",
    sort: "mcap",
    dir: "desc",
    trendIds: {},
    trendSyms: {},
    trendAt: 0,
    trendErr: "",
    trendLoading: false,
    phoneOn: false,
    phonePage: "list",
    sel: null,
    range: "1W",
    charts: {},
    listTab: "real"
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }
  function hasDash(s) { return /[\u2013\u2014\u2015]/.test(String(s || "")); }
  function isNum(v) { return v != null && v !== "" && isFinite(+v); }
  function num(a, key) {
    var v = a ? a[key] : null;
    return isNum(v) ? +v : null;
  }
  function na() { return '<span class="mut">n/a</span>'; }

  function compactUsd(n) {
    if (!isNum(n) || +n < 0) return "n/a";
    n = +n;
    if (n === 0) return "$0";
    var a = Math.abs(n), u, d;
    if (a >= 1e12) { u = "T"; d = n / 1e12; }
    else if (a >= 1e9) { u = "B"; d = n / 1e9; }
    else if (a >= 1e6) { u = "M"; d = n / 1e6; }
    else if (a >= 1e3) { u = "K"; d = n / 1e3; }
    else return "$" + (n >= 1 ? n.toFixed(n >= 100 ? 0 : 2) : n.toFixed(n >= 0.01 ? 4 : 6));
    return "$" + d.toFixed(d >= 100 ? 0 : d >= 10 ? 1 : 2) + u;
  }
  function compactN(n) {
    if (!isNum(n) || +n < 0) return "n/a";
    n = +n;
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + "K";
    return String(Math.round(n));
  }
  function fmtPx(n, quote) {
    if (!isNum(n) || +n <= 0) return "n/a";
    n = +n;
    var d = n >= 1000 ? 0 : n >= 1 ? 2 : n >= 0.01 ? 4 : n >= 1e-4 ? 6 : 8;
    var s = n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
    if (quote === "XRPT") return s + " TestXRP";
    return "$" + s;
  }
  function fmtPct(n) {
    if (!isNum(n)) return "n/a";
    var v = +n;
    return (v > 0 ? "+" : "") + v.toFixed(2) + "%";
  }
  function pctClass(n) {
    if (!isNum(n)) return "mut";
    return +n >= 0 ? "up" : "dn";
  }

  var snapAssets = null;
  var snapLoading = false;
  function loadSnapshot() {
    if (snapLoading || (snapAssets && snapAssets.length)) return;
    snapLoading = true;
    fetch("data/mz-real-index.json").then(function (r) {
      if (!r.ok) throw new Error("snapshot " + r.status);
      return r.json();
    }).then(function (d) {
      snapAssets = (d && Array.isArray(d.assets)) ? d.assets : (Array.isArray(d) ? d : []);
      snapLoading = false;
      lastSig = "";
      if (st.phoneOn) paintPhone();
      else if (document.getElementById("rw-list")) paintList();
    }).catch(function () {
      snapLoading = false;
    });
  }
  function assets() {
    try {
      if (window.__mzReal && typeof __mzReal.assets === "function") {
        var live = __mzReal.assets() || [];
        if (live.length) return live;
      }
      if (window.__mzReal && __mzReal.data && __mzReal.data.assets) {
        var data = __mzReal.data.assets.slice();
        if (data.length) return data;
      }
    } catch (e) {}
    if (snapAssets && snapAssets.length) return snapAssets.slice();
    loadSnapshot();
    return [];
  }
  function assetById(id) {
    if (!id) return null;
    var list = assets(), i, a, sid = String(id).toLowerCase();
    for (i = 0; i < list.length; i++) {
      a = list[i];
      if (!a) continue;
      if (a.id === id || String(a.id).toLowerCase() === sid) return a;
      if (a.sym && String(a.sym).toLowerCase() === sid) return a;
      if (a.cg && String(a.cg).toLowerCase() === sid) return a;
    }
    if (String(id).indexOf("planet-") === 0) return planetAsset(String(id).slice(7));
    return planetAsset(id);
  }
  function planetAsset(world) {
    world = String(world || "").toLowerCase();
    if (!PLANETS[world]) return null;
    var px = null, c24 = null, hist = null, liq = null, trades = null, hold = null;
    try {
      if (window.__econ && typeof __econ.price === "function") px = +__econ.price(world);
    } catch (e) {}
    try {
      var pool = window.__econ && typeof __econ.pool === "function" ? __econ.pool(world) : null;
      if (pool) {
        if (isNum(pool.open) && isNum(px) && pool.open > 0) c24 = (px / pool.open - 1) * 100;
        else if (isNum(pool.x) && isNum(px) && pool.open > 0) c24 = (px / pool.open - 1) * 100;
        if (Array.isArray(pool.hist) && pool.hist.length > 1) hist = pool.hist.map(Number).filter(isFinite);
        if (isNum(pool.x)) liq = +pool.x * 2;
        if (isNum(pool.buys) || isNum(pool.sells)) trades = (+pool.buys || 0) + (+pool.sells || 0);
      }
    } catch (e2) {}
    try {
      if (window.__mzDex && typeof __mzDex.getBalance === "function") hold = +__mzDex.getBalance(CODES[world]);
    } catch (e3) {}
    return {
      id: "planet-" + world,
      cat: "planet",
      kind: "planet",
      sym: CODES[world] || world.toUpperCase(),
      name: PLANETS[world] + " Coin",
      planet: world,
      px: isNum(px) ? px : null,
      c24: isNum(c24) ? c24 : null,
      c7: null,
      c30: null,
      mcap: null,
      vol: null,
      liq: isNum(liq) ? liq : null,
      traders: null,
      trades: isNum(trades) ? trades : null,
      holders: null,
      trustlines: null,
      supply: null,
      issuer: null,
      quote: "XRPT",
      s7: hist,
      src: "In-game testnet pool. Planet coins are issued by the game and trade against TestXRP.",
      youHold: isNum(hold) ? hold : null
    };
  }

  function curFilter() {
    var on = document.querySelector("#mz-real .pills [data-rwf].on, #mz-real .pills [data-f].on, #mz-mkt-app .pills [data-rwf].on, #mz-mkt-app .pills button.on");
    if (on) return on.getAttribute("data-rwf") || on.getAttribute("data-f") || "all";
    return "all";
  }
  function curQuery() {
    var q = document.getElementById("rw-q") || document.getElementById("mz-mkt-q");
    return q ? String(q.value || "").trim().toLowerCase() : "";
  }
  function inFilter(a, f) {
    if (!a) return false;
    if (!f || f === "all") return true;
    if (f === "crypto" || f === "magnetic" || f === "stock" || f === "listed" || f === "planet") return a.cat === f;
    return a.planet === f;
  }
  function inSearch(a, q) {
    if (!q) return true;
    var planet = PLANETS[a.planet] || a.planet || "";
    return String(a.sym || "").toLowerCase().indexOf(q) >= 0 ||
      String(a.name || "").toLowerCase().indexOf(q) >= 0 ||
      String(planet).toLowerCase().indexOf(q) >= 0 ||
      String(a.id || "").toLowerCase().indexOf(q) >= 0;
  }
  function isTrending(a) {
    if (!a) return false;
    if (a.cg && st.trendIds[String(a.cg).toLowerCase()]) return true;
    var sym = String(a.sym || "").toLowerCase();
    return !!(sym && st.trendSyms[sym]);
  }
  function filtered() {
    var f = curFilter();
    var q = curQuery();
    var list = assets().filter(function (a) { return inFilter(a, f) && inSearch(a, q); });
    if (st.listTab === "planet") {
      list = Object.keys(PLANETS).map(planetAsset).filter(function (a) { return a && inSearch(a, q); });
    }
    if (st.view === "trending") list = list.filter(isTrending);
    else if (st.view === "gainers") list = list.filter(function (a) { return isNum(a.c24) && +a.c24 > 0; });
    else if (st.view === "losers") list = list.filter(function (a) { return isNum(a.c24) && +a.c24 < 0; });
    var key = st.sort;
    var dir = st.dir === "asc" ? 1 : -1;
    list.sort(function (a, b) {
      var av, bv;
      if (key === "liq") { av = num(a, "liq"); bv = num(b, "liq"); }
      else if (key === "traders") { av = num(a, "traders"); bv = num(b, "traders"); }
      else { av = num(a, key); bv = num(b, key); }
      if (av == null && bv == null) return String(a.sym || "").localeCompare(String(b.sym || ""));
      if (av == null) return 1;
      if (bv == null) return -1;
      if (av === bv) return String(a.sym || "").localeCompare(String(b.sym || ""));
      return av > bv ? dir : -dir;
    });
    return list;
  }

  function spark(pts, w, h) {
    w = w || 92; h = h || 28;
    if (!pts || pts.length < 2) return '<span class="mut">n/a</span>';
    var lo = Infinity, hi = -Infinity, i;
    for (i = 0; i < pts.length; i++) {
      if (pts[i] < lo) lo = pts[i];
      if (pts[i] > hi) hi = pts[i];
    }
    var span = (hi - lo) || hi || 1;
    var poly = pts.map(function (n, ix) {
      return (ix * (w - 2) / (pts.length - 1) + 1).toFixed(1) + "," + (h - 3 - (n - lo) / span * (h - 6)).toFixed(1);
    }).join(" ");
    var up = pts[pts.length - 1] >= pts[0];
    var col = up ? "#20e3a2" : "#ff5b7a";
    return '<svg width="100%" height="' + h + '" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="' + col + '" stroke-width="1.8" points="' + poly + '"/></svg>';
  }

  function cell(key, a) {
    if (key === "liq") return isNum(a.liq) ? esc(a.quote === "XRPT" ? compactN(a.liq) + " TestXRP" : compactUsd(a.liq)) : na();
    if (key === "traders") return isNum(a.traders) ? esc(compactN(a.traders)) : na();
    if (key === "holders") return isNum(a.holders) ? esc(compactN(a.holders)) : na();
    if (key === "mcap") return esc(compactUsd(a.mcap));
    if (key === "vol") return esc(compactUsd(a.vol));
    if (key === "px") return esc(fmtPx(a.px, a.quote));
    if (key === "c24") return '<span class="' + pctClass(a.c24) + '">' + esc(fmtPct(a.c24)) + "</span>";
    if (key === "c7") return '<span class="' + pctClass(a.c7) + '">' + esc(fmtPct(a.c7)) + "</span>";
    return na();
  }

  function css() {
    if (document.getElementById("mz-rw-css")) return;
    var s = document.createElement("style");
    s.id = "mz-rw-css";
    s.textContent = [
      "#mz-rw-bar{margin:0 0 10px;padding:8px 0 0}",
      "#mz-rw-bar .mz-rw-legal,#mz-mkt-app .mz-rw-legal{margin:0 0 8px;color:#e8d9a8;font:600 13px/1.45 system-ui,sans-serif}",
      "#mz-rw-bar .mz-rw-chips,#mz-rw-bar .mz-rw-sorts,#mz-mkt-app .mz-rw-chips,#mz-mkt-app .mz-rw-sorts{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 8px}",
      "#mz-rw-bar button,#mz-rw-bar select,#mz-rw-bar label,#mz-mkt-app button,#mz-mkt-app select{min-height:40px;font:700 14px system-ui,sans-serif;border-radius:999px;border:1px solid #2a303c;background:#0e1118;color:#cfd8e6;padding:7px 13px;cursor:pointer;touch-action:manipulation}",
      "#mz-rw-bar button.on,#mz-mkt-app button.on{background:#20e3a2;color:#04140e;border-color:#20e3a2}",
      "#mz-rw-bar select,#mz-mkt-app select{border-radius:10px;max-width:100%}",
      "#mz-rw-bar .mz-rw-note,#mz-mkt-app .mz-rw-note{margin:0 0 8px;color:#9aa6b5;font:13px/1.45 system-ui,sans-serif}",
      "#mz-rw-wrap,#mz-mkt-app .mz-rw-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 0 8px}",
      "#mz-rw-table,#mz-mkt-app table.mz-rw-table{width:100%;min-width:860px;border-collapse:collapse;font:13px/1.35 system-ui,sans-serif;font-variant-numeric:tabular-nums}",
      "#mz-rw-table th,#mz-rw-table td,#mz-mkt-app table.mz-rw-table th,#mz-mkt-app table.mz-rw-table td{padding:8px 6px;text-align:right;border-bottom:1px solid #1a1f29;vertical-align:middle;white-space:nowrap}",
      "#mz-rw-table th:nth-child(2),#mz-rw-table td:nth-child(2),#mz-mkt-app table.mz-rw-table th:nth-child(2),#mz-mkt-app table.mz-rw-table td:nth-child(2){text-align:left;white-space:normal}",
      "#mz-rw-table th,#mz-mkt-app table.mz-rw-table th{color:#7d8c86;letter-spacing:.04em;font-size:11px;text-transform:uppercase;cursor:pointer}",
      "#mz-rw-table th.on,#mz-mkt-app table.mz-rw-table th.on{color:#f0c75e}",
      "#mz-rw-table tr[data-asset],#mz-mkt-app tr[data-asset]{cursor:pointer}",
      "#mz-rw-table tr[data-asset]:focus,#mz-rw-table tr[data-asset]:hover,#mz-mkt-app tr[data-asset]:focus,#mz-mkt-app tr[data-asset]:hover{background:#10161c;outline:none}",
      "#mz-rw-table .nm b,#mz-mkt-app .nm b{display:block;color:#eef2f8}",
      "#mz-rw-table .nm small,#mz-mkt-app .nm small{color:#9aa6b5}",
      "#mz-rw-table .up,#mz-mkt-app .up,#mz-mkt-detail .up{color:#20e3a2}",
      "#mz-rw-table .dn,#mz-mkt-app .dn,#mz-mkt-detail .dn{color:#ff5b7a}",
      "#mz-mkt-app{color:#eef2f8;padding:8px 10px 16px;min-height:100%;box-sizing:border-box;background:#07090f}",
      "#mz-mkt-app h2,#mz-mkt-detail h2{margin:0 0 6px;font:800 16px system-ui;color:#f0c75e}",
      "#mz-mkt-app .srch{width:100%;box-sizing:border-box;min-height:40px;margin:0 0 8px;background:#0b0e14;color:#fff;border:1px solid #2f3747;border-radius:8px;padding:8px 10px;font:14px system-ui}",
      "#mz-mkt-detail{padding:8px 2px 16px}",
      "#mz-mkt-detail .hd{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin:0 0 10px}",
      "#mz-mkt-detail .px{font:800 22px/1.1 system-ui}",
      "#mz-mkt-detail .stats{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}",
      "#mz-mkt-detail .stat{background:#10151c;border:1px solid #1d2a26;border-radius:12px;padding:10px}",
      "#mz-mkt-detail .stat b{display:block;color:#7d8c86;font:700 11px/1.2 system-ui;letter-spacing:.04em;text-transform:uppercase}",
      "#mz-mkt-detail .stat span{display:block;margin-top:4px;font:700 14px system-ui}",
      "#mz-mkt-detail .rng{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}",
      "#mz-mkt-detail #mz-mkt-chart{min-height:160px;background:#0c1118;border:1px solid #1d2a26;border-radius:12px;padding:8px;margin:0 0 10px}",
      "#mz-mkt-detail .acts{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}",
      "#mz-mkt-detail .acts button{flex:1;min-width:120px;min-height:40px}",
      "#mz-mkt-back,#mz-mkt-app [data-mkt-back]{min-height:40px;min-width:40px}",
      "html.mz-xapp #mz-rw-bar button,html.mz-xapp #mz-rw-bar select,html.mz-xapp #mz-real #rw-q,html.mz-xapp #mz-mkt-app button,html.mz-xapp #mz-mkt-app select,html.mz-xapp #mz-mkt-app .srch{min-height:40px;font-size:16px}",
      "html.mz-xapp #mz-rw-table,html.mz-xapp #mz-rw-bar .mz-rw-legal,html.mz-xapp #mz-mkt-app,html.mz-xapp #mz-mkt-detail{font-size:16px}",
      "html.mz-xapp #mz-real{inset:0;border-radius:0}",
      "#pause-main [data-pause-x=\"mz-magdex\"],#pause-more [data-pause-x=\"mz-magdex\"]{font-weight:800}",
      "#mz-phone .icon[data-mz-magdex] .g{background:#12352c;color:#20e3a2}"
    ].join("");
    document.head.appendChild(s);
  }

  function ensureSearch() {
    var list = document.getElementById("rw-list");
    if (!list) return null;
    var q = document.getElementById("rw-q");
    if (!q) {
      q = document.createElement("input");
      q.id = "rw-q";
      q.className = "srch";
      q.type = "search";
      q.setAttribute("aria-label", "Search by name or ticker");
      q.placeholder = "Search by name or ticker";
      list.parentNode.insertBefore(q, list);
    } else if (!q.getAttribute("aria-label")) q.setAttribute("aria-label", "Search by name or ticker");
    return q;
  }

  function viewNote(n) {
    if (st.view === "trending") {
      if (st.trendLoading && !st.trendAt) return "Loading CoinGecko trending...";
      if (st.trendErr) return "Trending is offline right now (" + st.trendErr + "). No trending list to sort by.";
      if (!n) return "Trending uses CoinGecko's public trending list. None of the coins in this tab are on that list right now.";
      return n + " on CoinGecko trending in this tab. Magnetic does not publish its own trending list here, so this uses CoinGecko.";
    }
    if (st.view === "gainers") return n ? n + " gainers, sorted by 24h % unless you pick another column." : "No gainers (24h % above 0) in this tab.";
    if (st.view === "losers") return n ? n + " losers, sorted by 24h % unless you pick another column." : "No losers (24h % below 0) in this tab.";
    return n + " shown. Tap a coin for its chart and details. Liquidity and 24h Traders are DEX columns with n/a unless the list has a real value. Holders is present on the Magnetic 50 only.";
  }

  function toolbarHtml(idPref) {
    var p = idPref || "mz-rw";
    var chips = VIEWS.map(function (v) {
      return '<button type="button" data-rwview="' + v[0] + '" class="' + (st.view === v[0] ? "on" : "") + '" aria-pressed="' + (st.view === v[0] ? "true" : "false") + '">' + esc(v[1]) + "</button>";
    }).join("");
    var opts = SORTS.map(function (s) {
      return '<option value="' + s[0] + '"' + (st.sort === s[0] ? " selected" : "") + ">" + esc(s[1]) + "</option>";
    }).join("");
    var dirLabel = st.dir === "asc" ? "Low to high" : "High to low";
    return '<div id="' + p + '-bar" class="mz-rw-bar-inner">' +
      '<p class="mz-rw-legal">Real-world prices are view only on testnet. Live trading of real-world tokens is locked until mainnet and legal review. Planet coin swaps stay on testnet.</p>' +
      '<div class="mz-rw-chips" role="tablist" aria-label="Magnetic views">' + chips + "</div>" +
      '<div class="mz-rw-sorts"><label for="' + p + '-sort">Sort by</label>' +
      '<select id="' + p + '-sort" data-rw-sort="1" aria-label="Sort by">' + opts + "</select>" +
      '<button type="button" data-rwdir="1" aria-label="Sort direction">' + esc(dirLabel) + "</button></div>" +
      '<p class="mz-rw-note" id="' + p + '-note"></p></div>';
  }

  function headerRow() {
    var cols = [
      ["#", null], ["Name", null], ["Price", "px"], ["Market Cap", "mcap"],
      ["24h %", "c24"], ["7d %", "c7"], ["Liquidity", "liq"],
      ["24h Traders", "traders"], ["24h Volume", "vol"], ["Holders", "holders"], ["Last 7 days", null]
    ];
    return "<thead><tr>" + cols.map(function (c) {
      var on = c[1] && st.sort === c[1];
      var arrow = on ? (st.dir === "asc" ? " ^" : " v") : "";
      if (!c[1]) return "<th scope=\"col\">" + esc(c[0]) + "</th>";
      return '<th scope="col" tabindex="0" role="columnheader" data-rwsort="' + c[1] + '" class="' + (on ? "on" : "") + '" aria-sort="' + (on ? (st.dir === "asc" ? "ascending" : "descending") : "none") + '">' + esc(c[0] + arrow) + "</th>";
    }).join("") + "</tr></thead>";
  }

  var painting = false;
  var lastSig = "";

  function catLabel(a) {
    if (a.cat === "magnetic") return "Magnetic";
    if (a.cat === "stock") return "Stock";
    if (a.cat === "listed") return "Listed";
    if (a.cat === "planet") return "Planet coin";
    return "Crypto";
  }

  function rowHtml(a, i) {
    var planet = PLANETS[a.planet] || a.planet || "";
    return '<tr class="row" data-asset="' + esc(a.id) + '" role="button" tabindex="0">' +
      "<td>" + (i + 1) + "</td>" +
      '<td class="nm"><b>' + esc(a.sym) + "</b><small>" + esc(a.name) + " · " + esc(catLabel(a)) + (planet ? " · " + esc(planet) : "") + "</small></td>" +
      "<td>" + cell("px", a) + "</td>" +
      "<td>" + cell("mcap", a) + "</td>" +
      "<td>" + cell("c24", a) + "</td>" +
      "<td>" + cell("c7", a) + "</td>" +
      "<td>" + cell("liq", a) + "</td>" +
      "<td>" + cell("traders", a) + "</td>" +
      "<td>" + cell("vol", a) + "</td>" +
      "<td>" + cell("holders", a) + "</td>" +
      "<td>" + spark(a.s7) + "</td></tr>";
  }

  function tableHtml(list) {
    if (!list.length) return '<p class="mut" id="mz-rw-empty">' + esc(viewNote(0)) + "</p>";
    return '<table class="mz-rw-table" id="mz-rw-table" aria-label="Markets list">' + headerRow() + "<tbody>" +
      list.slice(0, 400).map(rowHtml).join("") + "</tbody></table>";
  }

  function paintList() {
    var host = document.getElementById("rw-list");
    if (!host) {
      if (st.phoneOn && st.phonePage === "list") paintPhone();
      return;
    }
    if (st.phoneOn && st.phonePage === "detail") return;
    css();
    ensureSearch();
    var barParent = host.parentNode;
    var bar = document.getElementById("mz-rw-bar");
    if (!bar && barParent) {
      var wrapBar = document.createElement("div");
      wrapBar.innerHTML = toolbarHtml("mz-rw");
      wrapBar.firstChild.id = "mz-rw-bar";
      barParent.insertBefore(wrapBar.firstChild, host);
    } else if (bar) {
      var sortEl = bar.querySelector("[data-rw-sort], #mz-rw-sort");
      if (sortEl && sortEl.value !== st.sort) sortEl.value = st.sort;
      bar.querySelectorAll("[data-rwview]").forEach(function (b) {
        var on = b.getAttribute("data-rwview") === st.view;
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      var dirBtn = bar.querySelector("[data-rwdir]");
      if (dirBtn) dirBtn.textContent = st.dir === "asc" ? "Low to high" : "High to low";
    }
    var list = filtered();
    var sig = [st.view, st.sort, st.dir, curFilter(), curQuery(), list.length, list[0] && list[0].id, st.trendAt].join("|");
    var wrap = document.getElementById("mz-rw-wrap");
    if (wrap && lastSig === sig && wrap.getAttribute("data-mzrw-sig") === sig) {
      var note0 = document.getElementById("mz-rw-note");
      if (note0) note0.textContent = viewNote(list.length);
      return;
    }
    lastSig = sig;
    painting = true;
    try {
      if (!wrap) {
        wrap = document.createElement("div");
        wrap.id = "mz-rw-wrap";
        host.innerHTML = "";
        host.appendChild(wrap);
      }
      wrap.innerHTML = tableHtml(list);
      wrap.setAttribute("data-mzrw-sig", sig);
      var note = document.getElementById("mz-rw-note");
      if (note) note.textContent = viewNote(list.length);
      var count = document.getElementById("rw-n");
      if (count) count.textContent = list.length + " shown." + (st.view !== "all" ? " Filtered: " + st.view + "." : "") + " Tap a coin for its chart.";
    } finally {
      painting = false;
    }
  }

  function setSort(key, fromHeader) {
    if (!key) return;
    if (fromHeader && st.sort === key) st.dir = st.dir === "desc" ? "asc" : "desc";
    else st.sort = key;
    lastSig = "";
    paintList();
    if (st.phoneOn && st.phonePage === "list") paintPhone();
  }
  function setView(v) {
    st.view = v || "all";
    if (v === "gainers") { st.sort = "c24"; st.dir = "desc"; }
    if (v === "losers") { st.sort = "c24"; st.dir = "asc"; }
    if (v === "trending") { st.sort = "vol"; st.dir = "desc"; loadTrending(); }
    lastSig = "";
    paintList();
    if (st.phoneOn && st.phonePage === "list") paintPhone();
  }

  function loadTrending() {
    if (st.trendLoading) return;
    if (st.trendAt && Date.now() - st.trendAt < TREND_MS) return;
    st.trendLoading = true;
    fetch(TREND_URL).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (j) {
      var ids = {}, syms = {};
      (j && j.coins || []).forEach(function (row) {
        var it = row && row.item;
        if (!it) return;
        if (it.id) ids[String(it.id).toLowerCase()] = true;
        if (it.symbol) syms[String(it.symbol).toLowerCase()] = true;
      });
      st.trendIds = ids;
      st.trendSyms = syms;
      st.trendAt = Date.now();
      st.trendErr = "";
      st.trendLoading = false;
      lastSig = "";
      if (st.view === "trending") { paintList(); if (st.phoneOn && st.phonePage === "list") paintPhone(); }
    }).catch(function (e) {
      st.trendLoading = false;
      st.trendErr = (e && e.message) ? String(e.message).slice(0, 80) : "error";
      lastSig = "";
      if (st.view === "trending") { paintList(); if (st.phoneOn && st.phonePage === "list") paintPhone(); }
    });
  }

  function rangeDays(r) {
    var i;
    for (i = 0; i < RANGES.length; i++) if (RANGES[i][0] === r) return RANGES[i][1];
    return 7;
  }

  function loadChart(a, range, cb) {
    var key = a.id + ":" + range;
    if (st.charts[key]) { cb(st.charts[key]); return; }
    var days = rangeDays(range);
    function fallback(note) {
      var pts = a.s7 || [];
      var out = { pts: pts, src: pts.length > 1 ? "snapshot" : "", note: note || (pts.length > 1 && range !== "1W" ? range + " is not available, showing the saved 7 day series." : "") };
      if (pts.length > 1) st.charts[key] = out;
      cb(out);
    }
    if (a.cg) {
      fetch(CG_CHART + encodeURIComponent(a.cg) + "/market_chart?vs_currency=usd&days=" + days).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }).then(function (j) {
        var pts = (j.prices || []).map(function (p) { return p[1]; }).filter(isFinite);
        if (pts.length < 2) throw new Error("empty");
        var step = Math.max(1, Math.floor(pts.length / 120));
        var slim = pts.filter(function (_, i) { return i % step === 0 || i === pts.length - 1; });
        var out = { pts: slim, src: "live from CoinGecko", note: "" };
        st.charts[key] = out;
        cb(out);
      }).catch(function () { fallback(); });
    } else {
      fallback(a.cat === "planet" ? (a.s7 && a.s7.length > 1 ? "In-game pool history." : "No chart data for this planet coin yet.") : "");
    }
  }

  function statBox(label, html) {
    return '<div class="stat"><b>' + esc(label) + "</b><span>" + html + "</span></div>";
  }

  function sourceLinks(a) {
    var bits = [];
    if (a.cat === "magnetic" && a.issuer && a.sym) {
      bits.push('<a href="' + esc(MAG_TOKEN + encodeURIComponent(a.sym) + "+" + a.issuer) + '" target="_blank" rel="noopener">Open this token on Magnetic</a>');
    }
    if (a.cg) {
      bits.push('<a href="https://www.coingecko.com/en/coins/' + esc(encodeURIComponent(a.cg)) + '" target="_blank" rel="noopener">CoinGecko page</a>');
    }
    return bits.length ? "<p>" + bits.join(" · ") + "</p>" : "";
  }

  function detailHtml(a) {
    var planet = PLANETS[a.planet] || a.planet || "";
    var rng = RANGES.map(function (r) {
      return '<button type="button" data-mkt-rng="' + r[0] + '" class="' + (st.range === r[0] ? "on" : "") + '">' + r[0] + "</button>";
    }).join("");
    var liq = isNum(a.liq) ? esc((a.quote === "XRPT" ? compactN(a.liq) + " TestXRP" : compactUsd(a.liq))) : na();
    var about = a.src ? esc(a.src) : "n/a";
    var tradeBtns;
    if (a.cat === "planet") {
      tradeBtns = '<button type="button" class="btn gold" data-mkt-swap="' + esc(a.planet) + '">Swap</button>' +
        '<button type="button" class="btn" data-mkt-trade="buy" data-mkt-planet="' + esc(a.planet) + '">Trade</button>';
    } else {
      tradeBtns = '<button type="button" class="btn gold" data-mkt-trade="swap" data-asset="' + esc(a.id) + '">Swap</button>' +
        '<button type="button" class="btn" data-mkt-trade="buy" data-asset="' + esc(a.id) + '">Trade</button>';
    }
    return '<div id="mz-mkt-detail">' +
      '<button type="button" class="x" id="mz-mkt-back" data-mkt-back="1">Back</button>' +
      '<div class="hd"><div><h2>' + esc(a.sym) + "</h2><p class=\"mut\">" + esc(a.name) + " · " + esc(catLabel(a)) + (planet ? " · " + esc(planet) : "") +
      (a.rank ? " · #" + esc(String(a.rank)) : "") + "</p></div>" +
      '<div style="text-align:right"><div class="px">' + esc(fmtPx(a.px, a.quote)) + '</div><div class="' + pctClass(a.c24) + '">' + esc(fmtPct(a.c24)) + " 24h</div>" +
      (isNum(a.pxXrp) ? '<div class="mut">' + esc((+a.pxXrp).toPrecision(4) + " XRP (reference)") + "</div>" : "") +
      "</div></div>" +
      '<div class="rng" role="tablist" aria-label="Chart range">' + rng + "</div>" +
      '<div id="mz-mkt-chart"><p class="mut">Loading chart...</p></div>' +
      '<div class="stats">' +
      statBox("Market Cap", esc(compactUsd(a.mcap))) +
      statBox("24h Volume", esc(compactUsd(a.vol))) +
      statBox("Liquidity", liq) +
      statBox("24h Traders", isNum(a.traders) ? esc(compactN(a.traders)) : na()) +
      statBox("Holders", isNum(a.holders) ? esc(compactN(a.holders)) : na()) +
      statBox("Trust lines", isNum(a.trustlines) ? esc(compactN(a.trustlines)) : na()) +
      statBox("Supply", isNum(a.supply) ? esc(compactN(a.supply)) : na()) +
      statBox("Issuer", a.issuer ? esc(a.issuer) : (a.cat === "planet" ? "Issued by the game" : na())) +
      "</div>" +
      (isNum(a.c7) || isNum(a.c30) ? '<p class="mut">7d ' + '<span class="' + pctClass(a.c7) + '">' + esc(fmtPct(a.c7)) + "</span> · 30d " + '<span class="' + pctClass(a.c30) + '">' + esc(fmtPct(a.c30)) + "</span></p>" : "") +
      (a.wrappers && a.wrappers.length ? '<p class="mut">Tokenized by: ' + esc(a.wrappers.join(", ")) + "</p>" : "") +
      '<div class="acts">' + tradeBtns + "</div>" +
      '<p class="mz-rw-legal">Testnet only. Real-world token trades are locked until mainnet and legal review. This is not financial advice.</p>' +
      "<p><b>About</b></p><p class=\"mut\">" + about + "</p>" +
      sourceLinks(a) +
      "</div>";
  }

  function fillChart(a) {
    var el = document.getElementById("mz-mkt-chart");
    if (!el) return;
    loadChart(a, st.range, function (ch) {
      if (!document.getElementById("mz-mkt-chart")) return;
      if (st.sel && a.id !== st.sel) return;
      if (!ch || !ch.pts || ch.pts.length < 2) {
        el.innerHTML = '<p class="mut">n/a. No chart data for this range.</p>';
        return;
      }
      var lo = Math.min.apply(null, ch.pts), hi = Math.max.apply(null, ch.pts);
      el.innerHTML = spark(ch.pts, 600, 180) +
        '<p class="mut">' + esc(st.range) + " · " + esc(ch.src || "snapshot") +
        (ch.note ? " · " + esc(ch.note) : "") +
        " · Low " + esc(fmtPx(lo, a.quote)) + ", high " + esc(fmtPx(hi, a.quote)) + ".</p>";
    });
  }

  function phoneBody() {
    var phone = document.getElementById("mz-phone");
    return phone && phone.querySelector(".screen .body, .body");
  }

  function paintPhone() {
    var body = phoneBody();
    if (!body || !st.phoneOn) return;
    css();
    painting = true;
    try {
      if (st.phonePage === "detail") {
        var a = assetById(st.sel);
        if (!a) { st.phonePage = "list"; }
        else {
          body.innerHTML = '<div id="mz-mkt-app" data-mz-mkt="1">' + detailHtml(a) + "</div>";
          fillChart(a);
          painting = false;
          return;
        }
      }
      var tabs = '<div class="mz-rw-chips" role="tablist" aria-label="Market lists">' +
        '<button type="button" data-mkt-tab="real" class="' + (st.listTab !== "planet" ? "on" : "") + '">Real World</button>' +
        '<button type="button" data-mkt-tab="planet" class="' + (st.listTab === "planet" ? "on" : "") + '">Planet coins</button></div>';
      var html = '<div id="mz-mkt-app" data-mz-mkt="1">' +
        '<button type="button" data-mkt-back="home">Back</button>' +
        "<h2>Markets</h2>" + tabs +
        '<input id="mz-mkt-q" class="srch" type="search" placeholder="Search by name or ticker" aria-label="Search by name or ticker" value="' + esc(curQuery()) + '">' +
        toolbarHtml("mz-mkt") +
        '<div class="mz-rw-wrap">' + tableHtml(filtered()) + "</div></div>";
      body.innerHTML = html;
      var note = document.getElementById("mz-mkt-note");
      var list = filtered();
      if (note) note.textContent = viewNote(list.length);
    } finally {
      painting = false;
    }
  }

  function openPhoneMarkets(sel) {
    st.phoneOn = true;
    st.phonePage = sel ? "detail" : "list";
    if (sel) st.sel = sel;
    try {
      var ph = window.__phone || (window.__game && window.__game.phone);
      if (ph && typeof ph.open === "function") ph.open("markets");
      else if (window.__game && typeof window.__game.phoneOpen === "function") window.__game.phoneOpen("markets");
      if (ph && typeof ph.unlock === "function") ph.unlock();
    } catch (e) {}
    var tries = 0;
    function go() {
      var body = phoneBody();
      var phone = document.getElementById("mz-phone");
      if (body && phone && phone.classList.contains("on")) {
        try {
          var lock = phone.querySelector(".lock");
          if (lock && phone.classList.contains("lock-on") && window.__phone && typeof window.__phone.unlock === "function") window.__phone.unlock();
        } catch (e2) {}
        paintPhone();
        return;
      }
      tries += 1;
      if (tries < 20) setTimeout(go, 50);
    }
    go();
  }

  function backFromDetail() {
    st.phonePage = "list";
    st.sel = null;
    if (st.phoneOn && document.getElementById("mz-phone") && document.getElementById("mz-phone").classList.contains("on")) {
      paintPhone();
      return;
    }
    var realB = document.getElementById("mz-real-b");
    if (realB && document.getElementById("mz-real") && !document.getElementById("mz-real").hidden) {
      try {
        if (window.__mzReal && typeof __mzReal.open === "function") __mzReal.open("real");
      } catch (e) {}
      lastSig = "";
      setTimeout(paintList, 40);
    }
  }

  function showDetail(id, ev) {
    var a = assetById(id);
    if (!a) return false;
    if (ev && ev.preventDefault) {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    }
    st.sel = a.id;
    st.phonePage = "detail";
    var inPhone = ev && ev.target && ev.target.closest && ev.target.closest("#mz-phone, #mz-mkt-app");
    if (inPhone || st.phoneOn) {
      st.phoneOn = true;
      paintPhone();
      if (!(document.getElementById("mz-phone") && document.getElementById("mz-phone").classList.contains("on"))) openPhoneMarkets(a.id);
      return true;
    }
    /* Also open the phone Markets app, and show the same detail in the current markets panel if it is open. */
    var host = document.getElementById("mz-real-b");
    if (host && document.getElementById("mz-real") && !document.getElementById("mz-real").hidden) {
      css();
      host.innerHTML = '<div id="mz-mkt-app" data-mz-mkt="1">' + detailHtml(a) + "</div>";
      fillChart(a);
    }
    openPhoneMarkets(a.id);
    return true;
  }

  function lockTrade(kind) {
    try {
      if (window.__mzEconLive && typeof window.__mzEconLive.showLock === "function") {
        window.__mzEconLive.showLock(kind || "trade");
        return;
      }
    } catch (e) {}
    var msg = "Locked: live trading of real-world tokens needs mainnet and legal review before it can open. Charts are view only on testnet.";
    var old = document.getElementById("mz-d3-lock");
    if (old) old.remove();
    var box = document.createElement("div");
    box.id = "mz-d3-lock";
    box.setAttribute("role", "dialog");
    box.innerHTML = "<div class=\"bx\" style=\"max-width:420px;margin:15vh auto;background:#111;padding:16px;border-radius:12px\"><h2>LOCKED</h2><p>" + esc(msg) + "</p><button type=\"button\" data-x=\"1\">OK</button></div>";
    document.body.appendChild(box);
    box.addEventListener("click", function (e) {
      if (e.target === box || (e.target.getAttribute && e.target.getAttribute("data-x"))) box.remove();
    });
  }

  function openPlanetSwap(world) {
    try {
      if (st.phoneOn) {
        /* Keep the phone open; also open the in-game swap behind it is confusing. Stay in phone and show a testnet swap note by opening markets swap if present. */
      }
      var btn = document.querySelector('[data-pause-x="mz-econ"]');
      if (btn) btn.click();
      setTimeout(function () {
        var tab = document.querySelector('#mz-econ .side [data-t="swap"]');
        if (tab) tab.click();
        var sel = document.getElementById("e-w");
        if (sel && world) sel.value = world;
        try { if (sel) sel.dispatchEvent(new Event("change", { bubbles: true })); } catch (e) {}
      }, 80);
    } catch (err) {}
  }

  function onActivate(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest("[data-mkt-back]")) {
      ev.preventDefault();
      ev.stopPropagation();
      var which = t.closest("[data-mkt-back]").getAttribute("data-mkt-back");
      if (which === "home") {
        st.phoneOn = false;
        st.phonePage = "list";
        try {
          var ph = window.__phone || (window.__game && window.__game.phone);
          if (ph && typeof ph.goHome === "function") ph.goHome();
          else {
            var home = document.querySelector("#mz-phone [data-k=\"gohome\"], #mz-phone .homebar");
            if (home) home.click();
          }
        } catch (e) {}
      } else backFromDetail();
      return;
    }
    var rng = t.closest("[data-mkt-rng]");
    if (rng) {
      ev.preventDefault();
      ev.stopPropagation();
      st.range = rng.getAttribute("data-mkt-rng") || "1W";
      if (st.sel) {
        if (st.phoneOn) paintPhone();
        else {
          var a = assetById(st.sel);
          var host = document.getElementById("mz-mkt-detail");
          if (a && host) {
            host.parentNode.innerHTML = detailHtml(a);
            fillChart(a);
          }
        }
      }
      return;
    }
    var tab = t.closest("[data-mkt-tab]");
    if (tab) {
      ev.preventDefault();
      ev.stopPropagation();
      st.listTab = tab.getAttribute("data-mkt-tab") || "real";
      st.phonePage = "list";
      lastSig = "";
      paintPhone();
      return;
    }
    var swap = t.closest("[data-mkt-swap]");
    if (swap) {
      ev.preventDefault();
      ev.stopPropagation();
      openPlanetSwap(swap.getAttribute("data-mkt-swap"));
      return;
    }
    var trade = t.closest("[data-mkt-trade]");
    if (trade) {
      ev.preventDefault();
      ev.stopPropagation();
      if (trade.getAttribute("data-mkt-planet")) openPlanetSwap(trade.getAttribute("data-mkt-planet"));
      else lockTrade("trade");
      return;
    }
    var view = t.closest("[data-rwview]");
    if (view) {
      ev.preventDefault();
      ev.stopPropagation();
      setView(view.getAttribute("data-rwview"));
      return;
    }
    if (t.matches && t.matches("[data-rw-sort], #mz-rw-sort, #mz-mkt-sort") && ev.type === "change") {
      st.sort = t.value || "mcap";
      lastSig = "";
      paintList();
      if (st.phoneOn && st.phonePage === "list") paintPhone();
      return;
    }
    if (t.closest("[data-rwdir]")) {
      ev.preventDefault();
      ev.stopPropagation();
      st.dir = st.dir === "desc" ? "asc" : "desc";
      lastSig = "";
      paintList();
      if (st.phoneOn && st.phonePage === "list") paintPhone();
      return;
    }
    var col = t.closest("[data-rwsort]");
    if (col) {
      ev.preventDefault();
      ev.stopPropagation();
      setSort(col.getAttribute("data-rwsort"), true);
      return;
    }
    var assetEl = t.closest("[data-asset]");
    if (assetEl && !t.closest("[data-mkt-trade]")) {
      var id = assetEl.getAttribute("data-asset");
      if (id) { showDetail(id, ev); return; }
    }
    var planetRow = t.closest("#mz-econ tr.pick[data-w], #mz-econ [data-w].pick");
    if (planetRow && !t.closest("button, a, input, select")) {
      var w = planetRow.getAttribute("data-w");
      if (w && PLANETS[w]) { showDetail("planet-" + w, ev); return; }
    }
    if (t.closest("#mz-real [data-rwf], #mz-real [data-f], #mz-real [data-tab]")) {
      lastSig = "";
      setTimeout(paintList, 50);
    }
  }

  function openMarkets() {
    openPhoneMarkets(null);
  }

  function addPauseButtons() {
    var hosts = [];
    var main = document.getElementById("pause-main");
    var more = document.getElementById("pause-more") || document.querySelector("#pause .more");
    if (main) hosts.push(main);
    if (more) hosts.push(more);
    if (!hosts.length) return;
    hosts.forEach(function (host) {
      if (host.querySelector('[data-pause-x="mz-magdex"]')) return;
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("data-pause-x", "mz-magdex");
      b.setAttribute("aria-label", "Magnetic DEX, Trade");
      b.textContent = "Magnetic DEX";
      b.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        openMarkets();
      });
      var after = host.querySelector("[data-econ-btn], [data-pause-x=\"mz-econ\"]");
      if (after && after.nextSibling) host.insertBefore(b, after.nextSibling);
      else host.appendChild(b);
      if (host.id === "pause-more") host.hidden = false;
    });
  }

  function addPhoneIcon() {
    var icons = document.querySelector("#mz-phone .homescreen .icons");
    if (!icons) return;
    if (icons.querySelector("[data-mz-magdex]")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "icon";
    b.setAttribute("data-mz-magdex", "1");
    b.setAttribute("data-focus", "1");
    b.setAttribute("aria-label", "Magnetic DEX, Trade");
    b.innerHTML = '<span class="g">T</span><span>Trade</span>';
    b.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      openMarkets();
    });
    icons.appendChild(b);
  }

  var bound = false;
  function bind() {
    if (bound) return;
    bound = true;
    document.addEventListener("click", onActivate, true);
    document.addEventListener("change", onActivate, true);
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      var t = ev.target;
      if (!t || !t.closest) return;
      if (t.closest("#mz-rw-bar [data-rwview], [data-rwdir], [data-rwsort], [data-asset], [data-pause-x=\"mz-magdex\"], [data-mz-magdex], [data-mkt-back], [data-mkt-rng], [data-mkt-tab], [data-mkt-swap], [data-mkt-trade]")) {
        if (ev.key === " " && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
        ev.preventDefault();
        t.click();
      }
    }, true);
    document.addEventListener("input", function (ev) {
      if (ev.target && (ev.target.id === "rw-q" || ev.target.id === "mz-mkt-q")) {
        lastSig = "";
        setTimeout(function () {
          paintList();
          if (st.phoneOn && st.phonePage === "list") paintPhone();
        }, 30);
      }
    }, true);
  }

  function wrapOpen() {
    try {
      if (!window.__mzReal || typeof window.__mzReal.open !== "function" || window.__mzReal.open._rw) return;
      var orig = window.__mzReal.open;
      window.__mzReal.open = function () {
        var r = orig.apply(this, arguments);
        lastSig = "";
        setTimeout(paintList, 50);
        return r;
      };
      window.__mzReal.open._rw = true;
    } catch (e) {}
  }

  function hook() {
    loadSnapshot();
    css();
    bind();
    wrapOpen();
    addPauseButtons();
    addPhoneIcon();
    if (document.getElementById("rw-list")) paintList();
    loadTrending();
    var tmo = 0;
    var mo = new MutationObserver(function () {
      if (painting) return;
      if (tmo) return;
      tmo = setTimeout(function () {
        tmo = 0;
        wrapOpen();
        addPauseButtons();
        addPhoneIcon();
        if (st.phoneOn && phoneBody()) {
          var app = document.getElementById("mz-mkt-app");
          if (!app) paintPhone();
        }
        if (document.getElementById("rw-list") && !document.getElementById("mz-mkt-detail")) paintList();
      }, 60);
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  VIEWS.forEach(function (v) { if (hasDash(v[1])) throw new Error("dash in view"); });
  SORTS.forEach(function (s) { if (hasDash(s[1])) throw new Error("dash in sort"); });

  window.MZ_RW_MARKETS = {
    build: BUILD,
    paint: paintList,
    openDex: openMarkets,
    openDetail: function (id) { return showDetail(id); },
    back: backFromDetail,
    state: function () {
      return { view: st.view, sort: st.sort, dir: st.dir, trendAt: st.trendAt, trendErr: st.trendErr, page: st.phonePage, sel: st.sel, range: st.range, listTab: st.listTab };
    },
    setView: setView,
    setSort: function (k, d) { if (k) st.sort = k; if (d) st.dir = d; lastSig = ""; paintList(); if (st.phoneOn && st.phonePage === "list") paintPhone(); }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
})();
