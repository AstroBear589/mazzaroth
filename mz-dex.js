/* mz-dex.js: Ursa DEX practice DEX for the phone wallet.
   350 tokens from a dated public snapshot, real project logos (self hosted),
   charts with price and time axes, token detail, practice trade, swap, book and trades.
   Testnet practice only. Play tokens only, no value. No em or en dashes in UI text. */
(function () {
  "use strict";
  var BUILD = "032d39i";
  var BASE = "dex/";
  var ROW = 62;
  var TFS = ["1H", "24H", "7D", "1M", "1Y", "ALL"];
  var LEGAL = "Play tokens only, no value";
  var FINE = "Ursa DEX is a practice DEX inside the game. Prices are a dated read only snapshot of public market data (public XRPL DEX pairs, XRPL Meta and CoinMarketCap listings) used for learning. Trades here fill against practice pools on this device with practice TestXRP. Nothing is sent to any ledger, nothing can be withdrawn, and nothing here is financial advice or an offer to buy or sell anything. Token names and logos belong to their projects and are shown only so the practice layout matches real XRPL DEXs. Real trading and real money stay locked.";
  var D = null, loading = null, byId = {}, err = "";
  var st = {
    tab: "trending", sort: "rank", dir: 1, q: "", page: "list", sel: null, tf: "24H", homeTf: "24H",
    ctype: "line", dtab: "trade", side: "buy", slip: 1, amt: "", swapFrom: "TestXRP", swapAmt: "", fine: false, scroll: 0, dscroll: 0
  };
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var favs = lsGet("mzdex.favs", {});
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(r) { var u = r() || 1e-9, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function num(v) { return v == null || !isFinite(Number(v)) ? null : Number(v); }
  function usd(t) { return (num(t.p) || 0) * D.xrpUsd; }

  /* ---------- formatting ---------- */
  function fmtSmall(v, pre) {
    pre = pre || "";
    if (v == null || !isFinite(v)) return "n/a";
    var a = Math.abs(v);
    if (a >= 1e5) return pre + Math.round(v).toLocaleString("en-US");
    if (a >= 1000) return pre + v.toLocaleString("en-US", { maximumFractionDigits: 2 });
    if (a >= 1) return pre + v.toFixed(a >= 100 ? 2 : 4);
    if (a >= 0.001) return pre + v.toPrecision(4);
    if (a === 0) return pre + "0";
    var s = a.toExponential(3).split("e");
    var zeros = -parseInt(s[1], 10) - 1;
    var digits = s[0].replace(".", "").slice(0, 4);
    return pre + "0.0<sub>" + zeros + "</sub>" + digits;
  }
  function fmtAxis(v) { return esc(fmtPlain(v, "$")).replace(/\{(\d+)\}/, '<tspan dy="3" font-size="8">$1</tspan><tspan dy="-3">'); }
  function fmtPlain(v, pre) { return String(fmtSmall(v, pre)).replace(/<sub>(\d+)<\/sub>/, "{$1}"); }
  function fmtBig(v, pre) {
    pre = pre == null ? "$" : pre;
    if (v == null || !isFinite(v)) return "n/a";
    var a = Math.abs(v);
    if (a >= 1e12) return pre + (v / 1e12).toFixed(2) + "T";
    if (a >= 1e9) return pre + (v / 1e9).toFixed(2) + "B";
    if (a >= 1e6) return pre + (v / 1e6).toFixed(2) + "M";
    if (a >= 1e3) return pre + (v / 1e3).toFixed(1) + "K";
    return pre + v.toFixed(a < 10 ? 2 : 0);
  }
  function fmtPct(v) { if (v == null || !isFinite(v)) return "n/a"; return (v >= 0 ? "+" : "") + Number(v).toFixed(2) + "%"; }
  function cls(v) { return v == null ? "" : v >= 0 ? "up" : "dn"; }
  function shortAddr(a) { a = String(a || ""); return a.length > 12 ? a.slice(0, 6) + "..." + a.slice(-4) : a; }
  function etTime(ms, kind) {
    var o = { timeZone: "America/New_York" };
    if (kind === "hm") { o.hour = "numeric"; o.minute = "2-digit"; }
    else if (kind === "hms") { o.hour = "numeric"; o.minute = "2-digit"; o.second = "2-digit"; }
    else if (kind === "wd") { o.weekday = "short"; }
    else if (kind === "md") { o.month = "short"; o.day = "numeric"; }
    else if (kind === "m") { o.month = "short"; }
    else if (kind === "y") { o.year = "numeric"; }
    else if (kind === "full") { o.month = "short"; o.day = "numeric"; o.hour = "numeric"; o.minute = "2-digit"; }
    try { return new Date(ms).toLocaleString("en-US", o); } catch (e) { return new Date(ms).toISOString().slice(0, 16); }
  }

  /* ---------- data ---------- */
  function load() {
    if (D || loading) return loading;
    loading = fetch(BASE + "tokens.min.json?v=" + BUILD).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); }).then(function (j) {
      D = j; D.t.forEach(function (t) { byId[t.id] = t; t.lc = (t.s + " " + t.n + " " + (t.iss || "")).toLowerCase(); seedExtras(t); });
      D.at_ms = Date.parse(D.at) || Date.now();
      repaint();
    }).catch(function (e) { err = String(e && e.message || e); loading = null; repaint(); });
    return loading;
  }
  function seedExtras(t) {
    var r = rng(hash(t.id + ":x"));
    var mc = num(t.mc) || 1e5;
    t.liq = Math.max(1500, mc * (0.006 + r() * 0.03));
    t.apr = 4 + r() * 60;
    if (t.h == null || t.l == null) {
      var c = Math.abs(num(t.c24) || 2) / 100;
      t.h = t.p * (1 + c * (0.6 + r() * 0.6)); t.l = t.p * (1 - c * (0.6 + r() * 0.6));
      if (t.h < t.p) t.h = t.p; if (t.l > t.p) t.l = t.p;
    }
  }
  function iconUrl(t) { return BASE + "icons/" + t.id + ".webp?v=" + BUILD; }

  /* ---------- series ---------- */
  var SER = {};
  function tfCfg(tf) {
    return ({ "1H": { n: 60, span: 3600e3, k: "c1" }, "24H": { n: 96, span: 864e5, k: "c24" }, "7D": { n: 84, span: 6048e5, k: "c7" },
      "1M": { n: 120, span: 2592e6, k: "c30" }, "1Y": { n: 156, span: 31536e6, k: "c180" }, "ALL": { n: 180, span: 94608e6, k: "all" } })[tf];
  }
  function series(t, tf) {
    var key = t.id + ":" + tf;
    if (SER[key]) return SER[key];
    var cfg = tfCfg(tf), r = rng(hash(key)), n = cfg.n, end = num(t.p) || 1, pct;
    if (cfg.k === "c180") pct = num(t.c180) != null ? num(t.c180) * 1.4 : (r() - 0.45) * 120;
    else if (cfg.k === "all") pct = (r() < 0.6 ? 1 : -1) * (40 + r() * 400);
    else pct = num(t[cfg.k]);
    if (pct == null) pct = (r() - 0.5) * (tf === "1H" ? 1.5 : 8);
    pct = Math.max(-95, Math.min(5000, pct));
    var start = end / (1 + pct / 100);
    var vol = Math.max(0.004, Math.min(0.09, Math.abs(Math.log(1 + (num(t.c24) || 3) / 100)) / Math.sqrt(96) * 2.2 + 0.003));
    var scale = { "1H": 0.35, "24H": 1, "7D": 1.6, "1M": 2.4, "1Y": 3.4, "ALL": 4 }[tf];
    var w = [0], i;
    for (i = 1; i < n; i++) w.push(w[i - 1] + gauss(r) * vol * scale / Math.sqrt(n / 96));
    var ls = Math.log(start), le = Math.log(end), pts = [];
    for (i = 0; i < n; i++) { var f = i / (n - 1); pts.push(Math.exp(ls + (le - ls) * f + (w[i] - w[n - 1] * f))); }
    if (tf === "7D" && t.q && t.q.length > 8) {
      var q = t.q.filter(function (x) { return x != null; });
      var qs = end / q[q.length - 1];
      pts = [];
      for (i = 0; i < n; i++) {
        var pos = i / (n - 1) * (q.length - 1), a = Math.floor(pos), b = Math.min(q.length - 1, a + 1), fr = pos - a;
        pts.push((q[a] * (1 - fr) + q[b] * fr) * qs * (1 + gauss(r) * vol * 0.25));
      }
      pts[n - 1] = end;
    }
    if (tf === "24H" && t.h && t.l && t.h > t.l) {
      var mx = Math.max.apply(null, pts), mn = Math.min.apply(null, pts);
      var lo = Math.min(t.l, start, end), hi = Math.max(t.h, start, end);
      if (mx > mn) pts = pts.map(function (v, j) {
        var base = start + (end - start) * j / (n - 1);
        if (v >= base) return base + (v - base) * ((hi - base) / Math.max(1e-30, mx - base));
        return base - (base - v) * ((base - lo) / Math.max(1e-30, base - mn));
      });
      pts = pts.map(function (v) { return Math.max(lo, Math.min(hi, v)); });
    }
    pts[n - 1] = end;
    var now = Date.now(), times = pts.map(function (_, j) { return now - cfg.span + cfg.span * j / (n - 1); });
    SER[key] = { pts: pts, times: times, tf: tf };
    return SER[key];
  }
  function xrpToken() {
    if (!D) return null;
    var x = D.xrp;
    return { id: "xrp-home", s: "XRP", n: "XRP", p: x.p / D.xrpUsd, c24: x.c24, c7: x.c7, c30: x.c30, q: (x.q || []).map(function (v) { return v / D.xrpUsd; }), h: null, l: null, c1: null };
  }

  /* ---------- chart ---------- */
  function niceTicks(mn, mx, k) {
    var span = mx - mn || Math.abs(mx) * 0.01 || 1, step = Math.pow(10, Math.floor(Math.log10(span / k))), err2 = span / k / step;
    if (err2 >= 7.5) step *= 10; else if (err2 >= 3.5) step *= 5; else if (err2 >= 1.5) step *= 2;
    var out = [], v = Math.ceil(mn / step) * step;
    for (; v <= mx + step * 1e-6; v += step) out.push(v);
    return out;
  }
  function timeKind(tf) { return { "1H": "hm", "24H": "hm", "7D": "wd", "1M": "md", "1Y": "m", "ALL": "y" }[tf]; }
  function chartSvg(t, tf, ctype, opts) {
    opts = opts || {};
    var s = series(t, tf), mult = opts.usd ? D.xrpUsd : D.xrpUsd;
    var pts = s.pts.map(function (v) { return v * mult; });
    var W = Math.max(300, Math.min(1100, st.cw || 360)), H = opts.h || 210, PR = 58, PB = 22, PT = 10, cw = W - PR - 6, ch = H - PB - PT;
    var candles = null, mn, mx;
    if (ctype === "candle") {
      candles = []; var m = 4;
      for (var i = 0; i < pts.length; i += m) {
        var g = pts.slice(i, i + m + 1); if (g.length < 2) break;
        candles.push({ o: g[0], c: g[g.length - 1], h: Math.max.apply(null, g), l: Math.min.apply(null, g), t: s.times[Math.min(i + m, pts.length - 1)] });
      }
      mn = Math.min.apply(null, candles.map(function (c) { return c.l; })); mx = Math.max.apply(null, candles.map(function (c) { return c.h; }));
    } else { mn = Math.min.apply(null, pts); mx = Math.max.apply(null, pts); }
    var pad = (mx - mn) * 0.08 || mx * 0.01; mn -= pad; mx += pad;
    function X(i, n) { return 6 + cw * i / (n - 1); }
    function Y(v) { return PT + ch - (v - mn) / (mx - mn) * ch; }
    var up = pts[pts.length - 1] >= pts[0], col = up ? "#1fd17a" : "#ff4d6a", gid = "mzdg" + (opts.id || "c");
    var h = '<svg class="mzd-chart" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" style="height:' + H + 'px" data-dx-chart="1">';
    h += '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".38"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>';
    niceTicks(mn, mx, 4).forEach(function (v) {
      var y = Y(v); if (y < PT - 1 || y > PT + ch + 1) return;
      h += '<line x1="6" x2="' + (6 + cw) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="g"/>';
      h += '<text x="' + (W - 4) + '" y="' + (y + 3.5).toFixed(1) + '" class="ax" text-anchor="end">' + fmtAxis(v) + "</tspan></text>";
    });
    var n = pts.length, tk = timeKind(tf), lab = 5;
    for (var j = 0; j < lab; j++) {
      var ii = Math.round((n - 1) * (j + 0.5) / lab), x = X(ii, n);
      h += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + PT + '" y2="' + (PT + ch) + '" class="g v"/>';
      h += '<text x="' + x.toFixed(1) + '" y="' + (H - 6) + '" class="ax" text-anchor="middle">' + esc(etTime(s.times[ii], tk)) + "</text>";
    }
    if (candles) {
      var cwid = Math.max(1.5, cw / candles.length * 0.62);
      candles.forEach(function (c, k) {
        var x2 = 6 + cw * (k + 0.5) / candles.length, cc = c.c >= c.o ? "#1fd17a" : "#ff4d6a";
        h += '<line x1="' + x2.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y1="' + Y(c.h).toFixed(1) + '" y2="' + Y(c.l).toFixed(1) + '" stroke="' + cc + '" stroke-width="1"/>';
        var y1 = Y(Math.max(c.o, c.c)), y2 = Y(Math.min(c.o, c.c));
        h += '<rect x="' + (x2 - cwid / 2).toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + cwid.toFixed(1) + '" height="' + Math.max(1, y2 - y1).toFixed(1) + '" fill="' + cc + '"/>';
      });
    } else {
      var d = pts.map(function (v, k) { return (k ? "L" : "M") + X(k, n).toFixed(1) + " " + Y(v).toFixed(1); }).join("");
      h += '<path d="' + d + "L" + X(n - 1, n).toFixed(1) + " " + (PT + ch) + "L6 " + (PT + ch) + 'Z" fill="url(#' + gid + ')"/>';
      h += '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="1.8" stroke-linejoin="round"/>';
      var ly = Y(pts[n - 1]);
      h += '<line x1="6" x2="' + (6 + cw) + '" y1="' + ly.toFixed(1) + '" y2="' + ly.toFixed(1) + '" stroke="' + col + '" stroke-dasharray="3 3" stroke-opacity=".6"/>';
      h += '<rect x="' + (6 + cw + 1) + '" y="' + (ly - 8).toFixed(1) + '" width="' + (PR - 2) + '" height="16" rx="3" fill="' + col + '"/><text x="' + (W - 4) + '" y="' + (ly + 4).toFixed(1) + '" class="ax last" text-anchor="end">' + fmtAxis(pts[n - 1]) + "</tspan></text>";
    }
    h += '<g class="xh" style="display:none"><line class="xv" y1="' + PT + '" y2="' + (PT + ch) + '"/><line class="xhz" x1="6" x2="' + (6 + cw) + '"/><circle r="3.5" fill="#fff" stroke="' + col + '" stroke-width="2"/></g>';
    h += '<rect class="hit" x="6" y="' + PT + '" width="' + cw + '" height="' + ch + '" fill="transparent"/></svg>';
    return '<div class="mzd-chartwrap" data-tid="' + esc(t.id) + '" data-tf="' + tf + '" data-ct="' + ctype + '" data-geo="' + [W, H, PR, PB, PT, cw, ch, mn, mx].join(",") + '">' + h + '<div class="mzd-tip" style="display:none"></div></div>';
  }
  function bindChart(wrap) {
    if (!wrap || wrap._b) return; wrap._b = 1;
    var svg = wrap.querySelector("svg"), tip = wrap.querySelector(".mzd-tip"), xh = svg.querySelector(".xh");
    function move(ev) {
      var t = wrap.getAttribute("data-tid") === "xrp-home" ? xrpToken() : byId[wrap.getAttribute("data-tid")];
      if (!t) return;
      var g = wrap.getAttribute("data-geo").split(",").map(Number), W = g[0], H = g[1], PT = g[4], cw = g[5], ch = g[6], mn = g[7], mx = g[8];
      var s = series(t, wrap.getAttribute("data-tf")), rc = svg.getBoundingClientRect();
      var cx = (ev.touches ? ev.touches[0].clientX : ev.clientX);
      var x = (cx - rc.left) / rc.width * W, n = s.pts.length;
      var i = Math.max(0, Math.min(n - 1, Math.round((x - 6) / cw * (n - 1))));
      var px = 6 + cw * i / (n - 1), v = s.pts[i] * D.xrpUsd, y = PT + ch - (v - mn) / (mx - mn) * ch;
      xh.style.display = "";
      xh.querySelector(".xv").setAttribute("x1", px); xh.querySelector(".xv").setAttribute("x2", px);
      xh.querySelector(".xhz").setAttribute("y1", y); xh.querySelector(".xhz").setAttribute("y2", y);
      var c = xh.querySelector("circle"); c.setAttribute("cx", px); c.setAttribute("cy", y);
      var chg = (s.pts[i] / s.pts[0] - 1) * 100;
      tip.style.display = "flex";
      tip.innerHTML = "<b>" + fmtSmall(v, "$") + '</b><span class="' + cls(chg) + '">' + fmtPct(chg) + "</span><small>" + esc(etTime(s.times[i], "full")) + " ET</small>";
      var left = px / W * rc.width; tip.style.left = Math.max(4, Math.min(rc.width - 154, left - 77)) + "px";
    }
    function out() { xh.style.display = "none"; tip.style.display = "none"; }
    svg.addEventListener("pointermove", move); svg.addEventListener("pointerdown", move);
    svg.addEventListener("touchmove", function (e) { move(e); }, { passive: true });
    svg.addEventListener("pointerleave", out);
  }

  /* ---------- list ---------- */
  function spark(t) {
    var q = (t.q || []).filter(function (x) { return x != null; });
    if (q.length < 2) { var s = series(t, "7D"); q = s.pts.filter(function (_, i) { return i % 3 === 0; }); }
    var mn = Math.min.apply(null, q), mx = Math.max.apply(null, q), W = 56, H = 24;
    var d = q.map(function (v, i) { return (i ? "L" : "M") + (i / (q.length - 1) * W).toFixed(1) + " " + (mx > mn ? H - 2 - (v - mn) / (mx - mn) * (H - 4) : H / 2).toFixed(1); }).join("");
    var up = q[q.length - 1] >= q[0];
    return '<svg class="mzd-spark" viewBox="0 0 56 24"><path d="' + d + '" fill="none" stroke="' + (up ? "#1fd17a" : "#ff4d6a") + '" stroke-width="1.4"/></svg>';
  }
  function filtered() {
    if (!D) return [];
    var q = st.q.trim().toLowerCase(), list = D.t.slice();
    if (q) list = list.filter(function (t) { return t.lc.indexOf(q) >= 0; });
    if (st.tab === "fav") list = list.filter(function (t) { return favs[t.id]; });
    if (st.tab === "gainers") list = list.filter(function (t) { return num(t.c24) != null && t.c24 > 0; });
    if (st.tab === "losers") list = list.filter(function (t) { return num(t.c24) != null && t.c24 < 0; });
    if (st.tab === "new") list = list.filter(function (t) { return !t.k && (t.ho || 0) < 2500 && (num(t.v) || 0) > 0; });
    var key = st.sort, dir = st.dir;
    function val(t) {
      if (key === "rank") return t.r;
      if (key === "price") return usd(t);
      if (key === "c24") return num(t.c24) == null ? -1e9 : t.c24;
      if (key === "vol") return num(t.v) || 0;
      if (key === "mc") return num(t.mc) || 0;
      if (key === "ho") return t.ho || 0;
      if (key === "name") return t.s.toLowerCase();
      return t.r;
    }
    if (!st.sortTouched) {
      if (st.tab === "trending") { key = "trend"; }
      if (st.tab === "gainers") { key = "c24"; dir = -1; }
      if (st.tab === "losers") { key = "c24"; dir = 1; }
      if (st.tab === "new") { key = "ho"; dir = 1; }
    }
    if (key === "trend") list.sort(function (a, b) { return (num(b.v) || 0) * (1 + Math.abs(num(b.c24) || 0) / 10) - (num(a.v) || 0) * (1 + Math.abs(num(a.c24) || 0) / 10); });
    else list.sort(function (a, b) { var x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * dir; });
    return list;
  }
  var LIST = [];
  function rowHtml(t, i) {
    var u = usd(t);
    return '<div class="mzd-row" role="button" tabindex="0" data-dx="open" data-k="' + esc(t.id) + '" style="top:' + (i * ROW) + 'px">' +
      '<span class="rk">' + t.r + "</span>" +
      '<img class="ic" loading="lazy" decoding="async" alt="" src="' + iconUrl(t) + '">' +
      '<span class="nm"><b>' + esc(t.s) + (t.k ? "" : '<i class="xl">XRPL</i>') + "</b><small>" + esc(t.n) + "</small><small class=\"mv\">Vol " + fmtBig((num(t.v) || 0) * D.xrpUsd) + " · MC " + fmtBig((num(t.mc) || 0) * D.xrpUsd) + "</small></span>" +
      spark(t) +
      '<span class="px"><b>' + fmtSmall(u, "$") + '</b><small class="' + cls(t.c24) + '">' + fmtPct(t.c24) + "</small></span>" +
      '<button type="button" class="st' + (favs[t.id] ? " on" : "") + '" data-dx="fav" data-k="' + esc(t.id) + '" aria-label="Favorite">★</button></div>';
  }
  function renderRows(root) {
    var sc = root.querySelector(".mzd-scroll"), box = root.querySelector(".mzd-rows");
    if (!sc || !box) return;
    var top = sc.scrollTop - box.offsetTop, h = sc.clientHeight || 600;
    var a = Math.max(0, Math.floor(top / ROW) - 8), b = Math.min(LIST.length, Math.ceil((top + h) / ROW) + 8);
    if (box._a === a && box._b === b && box._n === LIST.length && !box._dirty) return;
    box._a = a; box._b = b; box._n = LIST.length; box._dirty = 0;
    var h2 = "";
    for (var i = a; i < b; i++) h2 += rowHtml(LIST[i], i);
    box.innerHTML = h2;
  }

  /* ---------- pages ---------- */
  function topBar(title, inner) {
    return '<div class="mzd-top"><img class="mzd-logo" alt="" src="' + BASE + 'art/mz-emblem.webp?v=' + BUILD + '"><b>' + esc(title) + "</b>" +
      (inner ? "" : "") + '<button type="button" class="mzd-ib" data-act="dexmenu" aria-label="Menu">☰</button>' +
      '<button type="button" class="mzd-ib" data-act="dexclose" aria-label="Close">✕</button></div>';
  }
  function legal() {
    return '<div class="mzd-legal"><span>' + LEGAL + '</span><button type="button" class="mzd-i" data-dx="fine" aria-label="More info">i</button></div>' +
      (st.fine ? '<div class="mzd-fine">' + esc(FINE) + " Snapshot taken " + esc(etTime(D ? D.at_ms : Date.now(), "full")) + ' ET.</div>' : "");
  }
  function homeHtml() {
    var x = xrpToken(), s = series(x, st.homeTf), chg = (s.pts[s.pts.length - 1] / s.pts[0] - 1) * 100;
    var xrplN = D.t.filter(function (t) { return !t.k; }).length, liq = 0, vol = 0, best = 0;
    D.t.forEach(function (t) { if (t.k) return; liq += t.liq; vol += num(t.v) || 0; if (t.apr > best) best = t.apr; });
    var h = '<div class="mzd-hero"><div class="mzd-hero-t"><small>Explore the XRPL ecosystem</small><b>Ursa DEX</b><span>Practice DEX · ' + D.t.length + " tokens</span></div></div>";
    h += legal();
    h += '<div class="mzd-card mzd-hc"><div class="mzd-ch"><span><small>XRP / USD</small><b>' + fmtSmall(x.p * D.xrpUsd, "$") + '</b><em class="' + cls(chg) + '">' + fmtPct(chg) + " " + esc(st.homeTf) + "</em></span></div>" +
      '<div class="mzd-tfs">' + TFS.map(function (f) { return '<button type="button" class="' + (st.homeTf === f ? "on" : "") + '" data-dx="htf" data-k="' + f + '">' + f + "</button>"; }).join("") + "</div>" +
      chartSvg(x, st.homeTf, "line", { id: "home", h: 180 }) + "</div>";
    h += '<div class="mzd-panels"><div class="mzd-card mzd-pan amm"><small>AMM Pools</small><b>' + xrplN + "</b><div>Total Liquidity <b>" + fmtBig(liq, "") + " TestXRP</b></div><div>24h Volume <b>" + fmtBig(vol, "") + " TestXRP</b></div></div>" +
      '<div class="mzd-card mzd-pan farm"><small>Farming Pools</small><b>24</b><div>Top APR <b class="up">' + best.toFixed(1) + "%</b></div><div>Rewards in play tokens</div></div></div>";
    h += '<div class="mzd-search"><input id="mzd-q" type="search" autocomplete="off" placeholder="Search ' + D.t.length + ' tokens, name or issuer" value="' + esc(st.q) + '"></div>';
    h += '<div class="mzd-tabs">' + [["trending", "Trending"], ["gainers", "Gainers"], ["losers", "Losers"], ["new", "New"], ["fav", "★ Favorites"], ["all", "All"]].map(function (t) {
      return '<button type="button" class="' + (st.tab === t[0] ? "on" : "") + '" data-dx="tab" data-k="' + t[0] + '">' + t[1] + "</button>"; }).join("") + "</div>";
    h += '<div class="mzd-sorts">' + [["rank", "#"], ["name", "Token"], ["price", "Price"], ["c24", "24h %"], ["vol", "24h Vol"], ["mc", "MCap"], ["ho", "Holders"]].map(function (s2) {
      var on = st.sortTouched && st.sort === s2[0];
      return '<button type="button" class="' + (on ? "on" : "") + '" data-dx="sort" data-k="' + s2[0] + '">' + s2[1] + (on ? (st.dir > 0 ? " ▲" : " ▼") : "") + "</button>"; }).join("") + "</div>";
    LIST = filtered();
    h += '<div class="mzd-count">' + LIST.length + " of " + D.t.length + " tokens</div>";
    h += '<div class="mzd-rows" style="height:' + Math.max(60, LIST.length * ROW) + 'px"></div>';
    if (!LIST.length) h += '<p class="mzd-mut">' + (st.tab === "fav" ? "Tap the star on any token to add it here." : "No tokens match.") + "</p>";
    h += '<div class="mzd-src">Prices: dated snapshot of public XRPL DEX pairs, XRPL Meta and CoinMarketCap data, ' + esc(etTime(D.at_ms, "full")) + " ET. Logos belong to their projects.</div>";
    return h;
  }
  function stat(k, v) { return '<div><small>' + k + "</small><b>" + v + "</b></div>"; }
  function detailHtml() {
    var t = byId[st.sel]; if (!t) { st.page = "list"; return homeHtml(); }
    var u = usd(t), s24 = series(t, "24H");
    var h = '<div class="mzd-dh"><button type="button" class="mzd-back" data-dx="back" aria-label="Back to list">‹ Tokens</button>' +
      '<button type="button" class="mzd-star' + (favs[t.id] ? " on" : "") + '" data-dx="fav" data-k="' + esc(t.id) + '" aria-label="Favorite">★</button></div>';
    h += '<div class="mzd-tok"><img class="ic" alt="" src="' + iconUrl(t) + '"><span><b>' + esc(t.s) + '</b><small>' + esc(t.n) + (t.iss ? " · " + esc(shortAddr(t.iss)) : "") + "</small></span><em>#" + t.r + "</em></div>";
    h += '<div class="mzd-price"><b id="mzd-px">' + fmtSmall(u, "$") + '</b><span class="pill ' + cls(t.c24) + '">' + fmtPct(t.c24) + " 24h</span><small>≈ " + fmtSmall(num(t.p), "") + " TestXRP per " + esc(t.s) + ' <span id="mzd-live"></span></small></div>';
    h += legal();
    h += '<div class="mzd-card"><div class="mzd-ctl"><div class="mzd-seg"><button type="button" class="' + (st.ctype === "line" ? "on" : "") + '" data-dx="ct" data-k="line">Line</button><button type="button" class="' + (st.ctype === "candle" ? "on" : "") + '" data-dx="ct" data-k="candle">Candles</button></div>' +
      '<div class="mzd-tfs">' + TFS.map(function (f) { return '<button type="button" class="' + (st.tf === f ? "on" : "") + '" data-dx="tf" data-k="' + f + '">' + f + "</button>"; }).join("") + "</div></div>" +
      chartSvg(t, st.tf, st.ctype, { id: "d" }) + '<p class="mzd-hint">Drag on the chart to read any point. Times in ET.</p></div>';
    var hi = Math.max.apply(null, s24.pts), lo = Math.min.apply(null, s24.pts);
    h += '<div class="mzd-stats">' + stat("24h High", fmtSmall(hi * D.xrpUsd, "$")) + stat("24h Low", fmtSmall(lo * D.xrpUsd, "$")) +
      stat("24h Volume", fmtBig((num(t.v) || 0) * D.xrpUsd)) + stat("Market Cap", fmtBig((num(t.mc) || 0) * D.xrpUsd)) +
      stat("Liquidity", fmtBig(t.liq, "") + " TestXRP") + stat("Holders", t.ho != null ? Number(t.ho).toLocaleString("en-US") : "n/a") +
      stat("Issuer", t.iss ? '<span class="mono">' + esc(shortAddr(t.iss)) + "</span>" : (t.k ? "Cross chain" : "n/a")) +
      stat("Supply", t.sup != null ? fmtBig(t.sup, "") : "n/a") + stat("Trust lines", t.tl != null ? Number(t.tl).toLocaleString("en-US") : "n/a") +
      stat("24h Trades", t.tr != null ? Number(t.tr).toLocaleString("en-US") : "n/a") + "</div>";
    h += '<div class="mzd-chg">' + [["1h", t.c1], ["24h", t.c24], ["7d", t.c7], ["30d", t.c30], ["90d", t.c90], ["180d", t.c180]].map(function (c) {
      return "<div><small>" + c[0] + '</small><b class="' + cls(c[1]) + '">' + fmtPct(c[1]) + "</b></div>"; }).join("") + "</div>";
    h += '<div class="mzd-tabs dt">' + [["trade", "Trade"], ["swap", "Swap"], ["book", "Order Book"], ["trades", "Trades"]].map(function (x) {
      return '<button type="button" class="' + (st.dtab === x[0] ? "on" : "") + '" data-dx="dtab" data-k="' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>";
    h += '<div class="mzd-card mzd-pane">' + (st.dtab === "swap" ? swapHtml(t) : st.dtab === "book" ? bookHtml(t) : st.dtab === "trades" ? tradesHtml(t) : tradeHtml(t)) + "</div>";
    return h;
  }
  function bal() { return lsGet("mzdex.bal", { TestXRP: 10000 }); }
  function quote(t, side, amt, slip) {
    var x = t.liq, y = t.liq / t.p, fee = 0.003, out, impact, a = num(amt) || 0;
    if (side === "buy") { var inn = a * (1 - fee); out = y - x * y / (x + inn); impact = a ? ((a / out) / t.p - 1) * 100 : 0; }
    else { var inn2 = a * (1 - fee); out = x - x * y / (y + inn2); impact = a ? (1 - (out / a) / t.p) * 100 : 0; }
    return { out: out || 0, impact: Math.max(0, impact || 0), min: (out || 0) * (1 - slip / 100), fee: a * fee };
  }
  function tradeHtml(t) {
    var b = bal(), q = quote(t, st.side, st.amt, st.slip), payU = st.side === "buy" ? "TestXRP" : t.s, getU = st.side === "buy" ? t.s : "TestXRP";
    return '<div class="mzd-seg wide"><button type="button" class="buy' + (st.side === "buy" ? " on" : "") + '" data-dx="side" data-k="buy">Buy</button><button type="button" class="sell' + (st.side === "sell" ? " on" : "") + '" data-dx="side" data-k="sell">Sell</button></div>' +
      '<label class="mzd-fld"><span>You pay (' + esc(payU) + ')</span><input id="mzd-amt" inputmode="decimal" placeholder="0.00" value="' + esc(st.amt) + '"></label>' +
      '<div class="mzd-balr"><span>Practice balance ' + fmtPlain(num(b[payU]) || 0, "") + " " + esc(payU) + '</span><span class="mzd-pcts">' + [25, 50, 100].map(function (p) { return '<button type="button" data-dx="pct" data-k="' + p + '">' + (p === 100 ? "MAX" : p + "%") + "</button>"; }).join("") + "</span></div>" +
      '<div class="mzd-slip"><span>Slippage</span>' + [0.5, 1, 2, 5].map(function (s) { return '<button type="button" class="' + (st.slip === s ? "on" : "") + '" data-dx="slip" data-k="' + s + '">' + s + "%</button>"; }).join("") + "</div>" +
      '<div class="mzd-est" id="mzd-est">' + estHtml(t, q, getU) + "</div>" +
      '<button type="button" class="mzd-go ' + st.side + '" data-dx="exec">' + (st.side === "buy" ? "Buy " : "Sell ") + esc(t.s) + ' (practice)</button><p class="mzd-msg" id="mzd-msg"></p>';
  }
  function estHtml(t, q, getU) {
    return '<div><span>Estimated output</span><b>' + fmtSmall(q.out, "") + " " + esc(getU) + "</b></div>" +
      '<div><span>Minimum received</span><b>' + fmtSmall(q.min, "") + " " + esc(getU) + "</b></div>" +
      '<div><span>Price impact</span><b class="' + (q.impact > 3 ? "dn" : "") + '">' + q.impact.toFixed(2) + "%</b></div>" +
      '<div><span>Pool fee 0.3%</span><b>' + fmtSmall(q.fee, "") + "</b></div>" +
      '<div><span>Rate</span><b>1 ' + esc(t.s) + " = " + fmtSmall(num(t.p), "") + " TestXRP</b></div>";
  }
  function swapHtml(t) {
    var from = st.swapFrom === "TestXRP" ? "TestXRP" : t.s, to = from === "TestXRP" ? t.s : "TestXRP";
    var q = quote(t, from === "TestXRP" ? "buy" : "sell", st.swapAmt, st.slip), b = bal();
    function box(lbl, unit, val, ro) {
      var img = unit === "TestXRP" ? '<span class="mzd-xrpic">✕</span>' : '<img alt="" src="' + iconUrl(t) + '">';
      return '<div class="mzd-swb"><small>' + lbl + '</small><div>' + (ro ? '<b id="mzd-swout">' + val + "</b>" : '<input id="mzd-swamt" inputmode="decimal" placeholder="0.00" value="' + esc(val) + '">') + '<span class="tk">' + img + esc(unit) + "</span></div><small>Balance " + fmtPlain(num(b[unit]) || 0, "") + "</small></div>";
    }
    return box("From", from, st.swapAmt, false) + '<button type="button" class="mzd-flip" data-dx="flip" aria-label="Flip">⇅</button>' + box("To (estimated)", to, fmtSmall(q.out, ""), true) +
      '<div class="mzd-slip"><span>Slippage</span>' + [0.5, 1, 2, 5].map(function (s) { return '<button type="button" class="' + (st.slip === s ? "on" : "") + '" data-dx="slip" data-k="' + s + '">' + s + "%</button>"; }).join("") + "</div>" +
      '<div class="mzd-est" id="mzd-swest">' + estHtml(t, q, to) + '<div><span>Route</span><b>' + esc(from) + " → practice AMM → " + esc(to) + "</b></div></div>" +
      '<button type="button" class="mzd-go buy" data-dx="swap">Swap (practice)</button><p class="mzd-msg" id="mzd-msg"></p>';
  }
  function bookHtml(t) {
    var r = rng(hash(t.id + ":book:" + Math.floor(Date.now() / 60000))), mid = num(t.p), asks = [], bids = [], i, cum = 0, tick = 0.0025 + r() * 0.004;
    for (i = 1; i <= 10; i++) { var a = mid * (1 + tick * i * (1 + r() * 0.3)), q = (t.liq / mid) * (0.002 + r() * 0.01); asks.push({ p: a, q: q }); }
    for (i = 1; i <= 10; i++) { var b2 = mid * (1 - tick * i * (1 + r() * 0.3)), q2 = (t.liq / mid) * (0.002 + r() * 0.01); bids.push({ p: b2, q: q2 }); }
    var mx = Math.max.apply(null, asks.concat(bids).map(function (x) { return x.q; }));
    function row(x, c) { return '<div class="mzd-br ' + c + '"><i style="width:' + (x.q / mx * 100).toFixed(1) + '%"></i><span>' + fmtSmall(x.p, "") + "</span><span>" + fmtBig(x.q, "") + "</span><span>" + fmtBig(x.q * x.p, "") + "</span></div>"; }
    var h = '<div class="mzd-br hd"><span>Price (TestXRP)</span><span>Amount (' + esc(t.s) + ')</span><span>Total</span></div>';
    asks.slice().reverse().forEach(function (x) { h += row(x, "ask"); });
    h += '<div class="mzd-spread"><b class="' + cls(t.c24) + '">' + fmtSmall(mid, "") + "</b> Spread " + ((asks[0].p - bids[0].p) / mid * 100).toFixed(2) + "%</div>";
    bids.forEach(function (x) { h += row(x, "bid"); });
    return h + '<p class="mzd-mut">Practice book seeded around the snapshot price. It is not a mainnet book.</p>';
  }
  function tradesHtml(t) {
    var r = rng(hash(t.id + ":tr:" + Math.floor(Date.now() / 60000))), now = Date.now(), rows = [], mid = num(t.p);
    var mine = lsGet("mzdex.fills", []).filter(function (f) { return f.id === t.id; }).slice(-5).reverse();
    mine.forEach(function (f) { rows.push({ side: f.side, p: f.p, q: f.q, t: f.t, you: 1 }); });
    var tt = now;
    for (var i = 0; i < 20; i++) { tt -= (5 + r() * 240) * 1000; rows.push({ side: r() > 0.5 ? "buy" : "sell", p: mid * (1 + (r() - 0.5) * 0.01), q: (t.liq / mid) * (0.0003 + r() * 0.004), t: tt }); }
    var h = '<div class="mzd-br hd"><span>Price (TestXRP)</span><span>Amount</span><span>Time ET</span></div>';
    rows.forEach(function (x) { h += '<div class="mzd-br ' + (x.side === "buy" ? "bid" : "ask") + '"><span>' + fmtSmall(x.p, "") + "</span><span>" + fmtBig(x.q, "") + (x.you ? " <em>You</em>" : "") + "</span><span>" + esc(etTime(x.t, "hms")) + "</span></div>"; });
    return h + '<p class="mzd-mut">Recent practice trades. Yours are tagged You.</p>';
  }
  function execTrade(t, side, amt) {
    var a = num(amt); var msg = document.getElementById("mzd-msg");
    if (!a || a <= 0) { if (msg) msg.textContent = "Enter an amount."; return; }
    var b = bal(), payU = side === "buy" ? "TestXRP" : t.s, getU = side === "buy" ? t.s : "TestXRP";
    if ((num(b[payU]) || 0) < a) { if (msg) msg.textContent = "Not enough practice " + payU + "."; return; }
    var q = quote(t, side, a, st.slip);
    b[payU] = (num(b[payU]) || 0) - a; b[getU] = (num(b[getU]) || 0) + q.out; lsSet("mzdex.bal", b);
    var fills = lsGet("mzdex.fills", []); fills.push({ id: t.id, side: side, p: side === "buy" ? a / q.out : q.out / a, q: side === "buy" ? q.out : a, t: Date.now() }); lsSet("mzdex.fills", fills.slice(-200));
    st.amt = ""; st.swapAmt = "";
    paintInto(); var m2 = document.getElementById("mzd-msg");
    if (m2) m2.textContent = "Practice fill: got " + fmtPlain(q.out, "") + " " + getU + ". Nothing was sent to the ledger.";
  }

  /* ---------- mount ---------- */
  var CSS_DONE = false;
  function css() {
    if (CSS_DONE || document.getElementById("mzd-css")) { CSS_DONE = true; return; }
    var l = document.createElement("link"); l.id = "mzd-css"; l.rel = "stylesheet"; l.href = "mz-dex.css?v=" + BUILD; document.head.appendChild(l); CSS_DONE = true;
  }
  function html(opts) {
    css(); load();
    opts = opts || {};
    if (opts.page === "token" || opts.page === "trade" || opts.page === "chart" || opts.page === "book" || opts.page === "hist") {
      if (opts.token && opts.token !== st.selFromWallet) { st.selFromWallet = opts.token; var m = findByAny(opts.token); if (m) { st.sel = m.id; st.page = "token"; } }
      if (opts.page === "trade") st.dtab = "trade"; if (opts.page === "book") st.dtab = "book"; if (opts.page === "hist") st.dtab = "trades";
    }
    setTimeout(mount, 0);
    return '<div id="mzd-root" class="mzd"></div>';
  }
  function findByAny(k) {
    if (!D) return null; if (byId[k]) return byId[k];
    k = String(k || "").toUpperCase().replace(/^PLANET-/, "").replace(/^CMC-\d+$/, "");
    for (var i = 0; i < D.t.length; i++) if (D.t[i].s.toUpperCase() === k) return D.t[i];
    return null;
  }
  function root() { return document.getElementById("mzd-root"); }
  function paintInto() {
    var r = root(); if (!r) return;
    var body;
    st.cw = Math.max(280, (r.clientWidth || 380) - 42);
    if (!D) body = '<div class="mzd-scroll"><p class="mzd-mut">' + (err ? "Token list did not load (" + esc(err) + "). Tap to retry." : "Loading 350 tokens...") + "</p>" + (err ? '<button type="button" class="mzd-go buy" data-dx="retry">Retry</button>' : "") + "</div>";
    else body = '<div class="mzd-scroll" data-page="' + st.page + '">' + (st.page === "token" ? detailHtml() : homeHtml()) + "</div>";
    r.innerHTML = topBar("Ursa DEX") + body + walletPill();
    var sc = r.querySelector(".mzd-scroll");
    if (sc) {
      sc.scrollTop = st.page === "token" ? st.dscroll : st.scroll;
      sc.addEventListener("scroll", function () { if (st.page === "token") st.dscroll = sc.scrollTop; else { st.scroll = sc.scrollTop; renderRowsRaf(); } }, { passive: true });
    }
    r.querySelectorAll(".mzd-chartwrap").forEach(bindChart);
    if (D && st.page !== "token") renderRows(r);
  }
  var raf = 0;
  function renderRowsRaf() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; var r = root(); if (r) renderRows(r); }); }
  function walletPill() {
    var a = "";
    try { var s = window.MZ_PHONE_WALLET && window.MZ_PHONE_WALLET.session && window.MZ_PHONE_WALLET.session(); a = s && s.addr; } catch (e) {}
    return '<button type="button" class="mzd-pill" data-act="dexport">' + (a ? esc(shortAddr(a)) : "Not linked") + " ⚙</button>";
  }
  function mount() {
    var r = root(); if (!r) return;
    if (!r._b) {
      r._b = 1;
      r.addEventListener("click", onClick);
      r.addEventListener("input", onInput);
      r.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.getAttribute && e.target.getAttribute("data-dx") === "open") { e.preventDefault(); onClick(e); } });
    }
    paintInto();
  }
  function repaint() { if (root()) paintInto(); }
  function liveRefresh(t) {
    if (!t || t.k || !t.iss || !t.cur || t._live) return;
    t._live = 1;
    var ctrl = window.AbortController ? new AbortController() : null, to = setTimeout(function () { try { ctrl && ctrl.abort(); } catch (e) {} }, 6000);
    fetch("https://s1.xrplmeta.org/token/" + encodeURIComponent(t.cur) + ":" + encodeURIComponent(t.iss), ctrl ? { signal: ctrl.signal } : {}).then(function (r) { return r.json(); }).then(function (j) {
      clearTimeout(to);
      var p = j && j.metrics && Number(j.metrics.price);
      var el = document.getElementById("mzd-live");
      if (p && isFinite(p) && el && st.sel === t.id) el.textContent = "· Live XRPL ref " + fmtPlain(p * D.xrpUsd, "$");
    }).catch(function () { clearTimeout(to); });
  }
  function onClick(e) {
    var el = e.target.closest ? e.target.closest("[data-dx]") : null;
    if (!el) return;
    var a = el.getAttribute("data-dx"), k = el.getAttribute("data-k");
    e.stopPropagation();
    if (a === "fav") { if (favs[k]) delete favs[k]; else favs[k] = 1; lsSet("mzdex.favs", favs); var bx = root() && root().querySelector(".mzd-rows"); if (bx) bx._dirty = 1; paintInto(); return; }
    if (a === "open") { st.sel = k; st.page = "token"; st.dscroll = 0; st.dtab = "trade"; st.amt = ""; paintInto(); liveRefresh(byId[k]); return; }
    if (a === "back") { st.page = "list"; paintInto(); return; }
    if (a === "tab") { st.tab = k; st.sortTouched = false; st.scroll = Math.min(st.scroll, 560); paintInto(); return; }
    if (a === "sort") { if (st.sortTouched && st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = (k === "rank" || k === "name") ? 1 : -1; } st.sortTouched = true; paintInto(); return; }
    if (a === "htf") { st.homeTf = k; paintInto(); return; }
    if (a === "tf") { st.tf = k; paintInto(); return; }
    if (a === "ct") { st.ctype = k; paintInto(); return; }
    if (a === "dtab") { st.dtab = k; paintInto(); return; }
    if (a === "side") { st.side = k; paintInto(); return; }
    if (a === "slip") { st.slip = Number(k); paintInto(); return; }
    if (a === "fine") { st.fine = !st.fine; paintInto(); return; }
    if (a === "flip") { st.swapFrom = st.swapFrom === "TestXRP" ? "TOKEN" : "TestXRP"; st.swapAmt = ""; paintInto(); return; }
    if (a === "retry") { err = ""; load(); paintInto(); return; }
    var t = byId[st.sel];
    if (a === "pct" && t) { var payU = st.side === "buy" ? "TestXRP" : t.s; st.amt = String(+((num(bal()[payU]) || 0) * Number(k) / 100).toPrecision(8)); paintInto(); return; }
    if (a === "exec" && t) { execTrade(t, st.side, st.amt); return; }
    if (a === "swap" && t) { execTrade(t, st.swapFrom === "TestXRP" ? "buy" : "sell", st.swapAmt); return; }
  }
  var qT = 0;
  function onInput(e) {
    var id = e.target && e.target.id, t = byId[st.sel];
    if (id === "mzd-q") {
      st.q = e.target.value; clearTimeout(qT);
      qT = setTimeout(function () {
        var r = root(); if (!r) return;
        LIST = filtered();
        var box = r.querySelector(".mzd-rows"), cnt = r.querySelector(".mzd-count");
        if (box) { box.style.height = Math.max(60, LIST.length * ROW) + "px"; box._dirty = 1; }
        if (cnt) cnt.textContent = LIST.length + " of " + D.t.length + " tokens";
        renderRows(r);
      }, 120);
      e.stopPropagation(); return;
    }
    if (id === "mzd-amt" && t) { st.amt = e.target.value; var el = document.getElementById("mzd-est"); if (el) el.innerHTML = estHtml(t, quote(t, st.side, st.amt, st.slip), st.side === "buy" ? t.s : "TestXRP"); e.stopPropagation(); return; }
    if (id === "mzd-swamt" && t) {
      st.swapAmt = e.target.value; var from = st.swapFrom === "TestXRP" ? "TestXRP" : t.s, to = from === "TestXRP" ? t.s : "TestXRP";
      var q = quote(t, from === "TestXRP" ? "buy" : "sell", st.swapAmt, st.slip);
      var o = document.getElementById("mzd-swout"); if (o) o.innerHTML = fmtSmall(q.out, "");
      var es = document.getElementById("mzd-swest"); if (es) es.innerHTML = estHtml(t, q, to) + '<div><span>Route</span><b>' + esc(from) + " → practice AMM → " + esc(to) + "</b></div>";
      e.stopPropagation();
    }
  }
  window.MZ_DEX = {
    build: BUILD, html: html, load: load, mount: mount,
    count: function () { return D ? D.t.length : 0; },
    tokens: function () { return D ? D.t.slice() : []; },
    find: findByAny,
    open: function (id) { var t = findByAny(id); if (t) { st.sel = t.id; st.page = "token"; repaint(); } return !!t; },
    state: st
  };
  load();
})();
