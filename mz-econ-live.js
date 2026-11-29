/* 032d38n: Day 3 living planet markets (preview only).
   Testnet only. Never set mainnet prices by formula.
   No em or en dashes in player-facing copy.
   Living planet markets shell is reserved immediately (no layout jump).
   Long extra detail sits behind an i button. Legal copy stays visible. */
(function () {
  "use strict";

  /* MAINNET FLAG (not active now): when network is mainnet, real-world
     markets only trigger published in-game events and MUST NEVER set
     planet prices by formula. Testnet may blend a real-market baseline
     with player trades. */
  var NETWORK_ID_TESTNET = 1;
  var TICK_MS = 8000;
  var RLUSD_ISSUER = "rQhWct2fv4Vc4KRjRgMrxa8xPN9Zx9iLKV";
  var RLUSD_HEX = "524C555344000000000000000000000000000000";
  var GUIDE_HREF = "docs/How-Mazzaroth-Markets-Work.pdf";
  var BEAT_KEY = "mz.s1.coinBeat";
  var WORLDS = ["earth","moon","mercury","venus","mars","jupiter","saturn","uranus","neptune","pluto","sun","atlantis","chiron"];
  var CODES = {earth:"TER",moon:"LUN",mercury:"MRC",venus:"VEN",mars:"MRS",jupiter:"JUP",saturn:"SAT",uranus:"URN",neptune:"NEP",pluto:"PLU",sun:"SUN",atlantis:"ATL",chiron:"CHI",ceres:"CER"};
  var NAMES = {earth:"Earth",moon:"Moon",mercury:"Mercury",venus:"Venus",mars:"Mars",jupiter:"Jupiter",saturn:"Saturn",uranus:"Uranus",neptune:"Neptune",pluto:"Pluto",sun:"Sun",atlantis:"Atlantis",chiron:"Chiron",ceres:"Ceres"};
  var PEG = {earth:1,moon:0.42,mercury:0.28,venus:0.55,mars:0.48,jupiter:1.15,saturn:0.72,uranus:0.33,neptune:0.31,pluto:0.18,sun:2.4,atlantis:0.9,chiron:0.09,ceres:0.05};

  /* Resource weights come ONLY from published composition figures
     (NASA NSSDCA Planetary Fact Sheets, NASA/JPL, USGS, peer-reviewed
     spectroscopy). Game commodities are gold, oil, silver, platinum,
     aluminum, copper, iron, gas. Published numbers are mapped in the
     panel notes. If a resource has no official fraction, it is "no data"
     and is left out of the weight. Nothing is invented. */
  var COMMODITIES = ["gold","oil","silver","platinum","aluminum","copper","iron","gas"];
  var RESOURCE_LABEL = {gold:"Gold",oil:"Oil",silver:"Silver",platinum:"Platinum",aluminum:"Aluminum",copper:"Copper",iron:"Iron",gas:"Gas"};
  var CURATOR = "Curator Dr. David R. Williams, NSSDCA, NASA GSFC.";
  function dossier(srcShort, srcFull, mapNote, measured, traces, extraNoData) {
    var used = {}, noData = [], i;
    (measured || []).forEach(function (p) { if (p && p.id) used[p.id] = true; });
    COMMODITIES.forEach(function (id) {
      if (!used[id]) noData.push(id);
    });
    (extraNoData || []).forEach(function (id) {
      if (noData.indexOf(id) < 0 && !used[id]) noData.push(id);
    });
    return {
      sourceShort: srcShort,
      source: srcFull,
      mapNote: mapNote || "",
      measured: measured || [],
      traces: traces || [],
      noData: noData
    };
  }
  var RESOURCE_DOSSIERS = {
    sun: dossier(
      "NASA NSSDCA Sun Fact Sheet",
      "NASA NSSDCA Sun Fact Sheet, photosphere composition. " + CURATOR + " https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html",
      "Hydrogen and helium are mapped to the game commodity Gas. Iron is published at 43 ppm, so it is shown as a trace and is not used in the weight. Gold, oil, silver, platinum, aluminum and copper are not in this NASA major-element table.",
      [{ id: "gas", name: "Gas (H + He)", raw: "H 90.965%, He 8.889% of photosphere major elements", weight: 1 }],
      [{ name: "Iron", raw: "43 ppm in the photosphere", note: "Published, but too small to weight the coin." }]
    ),
    jupiter: dossier(
      "NASA NSSDCA Jupiter Fact Sheet",
      "NASA NSSDCA Jupiter Fact Sheet, atmospheric composition by volume. " + CURATOR + " https://nssdc.gsfc.nasa.gov/planetary/factsheet/jupiterfact.html",
      "Hydrogen and helium are mapped to the game commodity Gas. Methane is a trace hydrocarbon, not oil, so oil is not used in the weight. The fact sheet does not publish mass fractions for metals.",
      [{ id: "gas", name: "Gas (H2 + He)", raw: "H2 89.8% (2.0%), He 10.2% (2.0%) by volume", weight: 1 }],
      [{ name: "Methane (CH4)", raw: "3000 ppm by volume", note: "Not mapped to oil." }]
    ),
    saturn: dossier(
      "NASA NSSDCA Saturn Fact Sheet",
      "NASA NSSDCA Saturn Fact Sheet, atmospheric composition by volume. " + CURATOR + " https://nssdc.gsfc.nasa.gov/planetary/factsheet/saturnfact.html",
      "Hydrogen and helium are mapped to the game commodity Gas. Methane is a trace hydrocarbon, not oil. No official metal mass fractions are published on this fact sheet.",
      [{ id: "gas", name: "Gas (H2 + He)", raw: "H2 96.3% (2.4%), He 3.25% (2.4%) by volume", weight: 1 }],
      [{ name: "Methane (CH4)", raw: "4500 ppm (2000) by volume", note: "Not mapped to oil." }]
    ),
    uranus: dossier(
      "NASA NSSDCA Uranus Fact Sheet",
      "NASA NSSDCA Uranus Fact Sheet, atmospheric composition by volume. " + CURATOR + " https://nssdc.gsfc.nasa.gov/planetary/factsheet/uranusfact.html",
      "Hydrogen and helium are mapped to Gas. Methane is listed separately and is not mapped to oil. Ices (water, ammonia, methane ice) are not game commodities, so they are left out of the weight.",
      [{ id: "gas", name: "Gas (H2 + He)", raw: "H2 82.5% (3.3%), He 15.2% (3.3%) by volume", weight: 1 }],
      [{ name: "Methane (CH4)", raw: "2.3% by volume", note: "Not mapped to oil." }]
    ),
    neptune: dossier(
      "NASA NSSDCA Neptune Fact Sheet",
      "NASA NSSDCA Neptune Fact Sheet, atmospheric composition by volume. " + CURATOR + " https://nssdc.gsfc.nasa.gov/planetary/factsheet/neptunefact.html",
      "Hydrogen and helium are mapped to Gas. Methane is not mapped to oil. Ices are not game commodities.",
      [{ id: "gas", name: "Gas (H2 + He)", raw: "H2 80.0% (3.2%), He 19.0% (3.2%) by volume", weight: 1 }],
      [{ name: "Methane (CH4)", raw: "1.5% (0.5%) by volume", note: "Not mapped to oil." }]
    ),
    earth: dossier(
      "NASA NSSDCA Earth Fact Sheet",
      "NASA NSSDCA Earth Fact Sheet, terrestrial atmosphere and bulk parameters. " + CURATOR + " https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html",
      "Dry-air volume is N2 78.08% and O2 20.95%. Those are not mapped to the game commodity Gas (reserved for published H/He or natural-gas fractions). The fact sheet does not publish mass fractions for gold, oil, silver, platinum, aluminum, copper or iron, so none of those are used in the weight. Oil and mineral reserves are not a planetary mass fraction.",
      [],
      []
    ),
    moon: dossier(
      "NASA NSSDCA Moon Fact Sheet",
      "NASA NSSDCA Moon Fact Sheet, lunar atmosphere estimates. " + CURATOR + " https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html",
      "The fact sheet gives upper-limit night-side exosphere counts (He, Ne, H2 and traces of Al and others). That is not a bulk-mass composition, so no game commodity is weighted. Apollo or Lunar Prospector crustal fractions are not printed as official mass-fraction weights on this fact sheet.",
      [],
      [{ name: "Exosphere helium, neon and hydrogen", raw: "Estimated night-side upper limits only", note: "Not a bulk mass fraction." }]
    ),
    mercury: dossier(
      "NASA NSSDCA Mercury Fact Sheet",
      "NASA NSSDCA Mercury Fact Sheet, bulk density and exosphere. " + CURATOR + " https://nssdc.gsfc.nasa.gov/planetary/factsheet/mercuryfact.html",
      "Mean density is 5429 kg/m3. The exosphere lists traces of iron and aluminum as column abundances, which are not bulk mass fractions. The fact sheet does not publish a core iron mass fraction, so iron and the other game commodities are marked no data and are not used in the weight.",
      [],
      [{ name: "Exosphere iron and aluminum", raw: "Fe <300 and Al 15, in 10^6 atoms per cm2 column abundance", note: "Not a bulk mass fraction." }]
    ),
    venus: dossier(
      "NASA NSSDCA Venus Fact Sheet",
      "NASA NSSDCA Venus Fact Sheet, near-surface atmosphere by volume. " + CURATOR + " https://nssdc.gsfc.nasa.gov/planetary/factsheet/venusfact.html",
      "Near-surface air is CO2 96.5% and N2 3.5% by volume. Those are not mapped to the game commodity Gas. No official mass fractions for copper, gold, aluminum or other game metals are published on this fact sheet, so none are used in the weight.",
      [],
      []
    ),
    mars: dossier(
      "NASA NSSDCA Mars Fact Sheet",
      "NASA NSSDCA Mars Fact Sheet, atmosphere by volume and bulk parameters. " + CURATOR + " https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html",
      "The atmosphere is CO2 95.1%, N2 2.59% and Ar 1.94% by volume, which is not mapped to Gas. NASA mission pages describe a surface rich in iron oxide (the red color), but this fact sheet does not publish mass fractions for iron, aluminum or other game commodities, so those are marked no data and are not used in the weight.",
      [],
      []
    ),
    pluto: dossier(
      "NASA NSSDCA Pluto Fact Sheet",
      "NASA NSSDCA Pluto Fact Sheet, atmosphere by volume. " + CURATOR + " https://nssdc.gsfc.nasa.gov/planetary/factsheet/plutofact.html",
      "The thin atmosphere is listed as 99% N2, 0.5% CH4 and 0.05% CO. That is not a bulk-mass breakdown, and methane is not mapped to oil. No official metal mass fractions are published, so no resource weights are used.",
      [],
      [{ name: "Atmospheric nitrogen and methane", raw: "N2 99%, CH4 0.5%, CO 0.05% by volume of the thin atmosphere", note: "Not a bulk mass fraction. Methane is not oil." }]
    ),
    chiron: dossier(
      "NASA JPL Small-Body Database (2060 Chiron)",
      "NASA JPL Small-Body Database lookup for 2060 Chiron, plus published spectroscopy of this centaur. https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=2060",
      "2060 Chiron is a centaur. Spectroscopy points to a comet-like mix of ices and possibly silicates and organics, but no authoritative bulk mass fractions are published for gold, oil, silver, platinum, aluminum, copper, iron or gas. All of those are marked no data and are left out of the weight. The Chiron market still uses its live asset basket and player trades.",
      [],
      []
    ),
    atlantis: dossier(
      "No NASA data (game world)",
      "Atlantis is a fictional game world. There is no NASA, JPL or USGS composition data for it.",
      "No resource weights are used. The Atlantis coin follows the Magnetic (XRPL token) basket and player trades only.",
      [],
      []
    )
  };
  RESOURCE_DOSSIERS.ceres = RESOURCE_DOSSIERS.chiron;

  /* Live level comes from GB-140 listings when we have a clean proxy.
     Gold: XAUt/PAXG. Oil: Chevron and Petrobras tokenized stocks. */
  var RESOURCE_PROXIES = {
    gold: ["XAUt", "PAXG"],
    oil: ["CVX", "PBR"]
  };

  function weightsOf(d) {
    var w = {}, i, p;
    if (!d || !d.measured) return w;
    for (i = 0; i < d.measured.length; i++) {
      p = d.measured[i];
      if (p && p.id && Number(p.weight) > 0) w[p.id] = Number(p.weight);
    }
    return w;
  }
  var RESOURCE_PROFILES = {};
  Object.keys(RESOURCE_DOSSIERS).forEach(function (k) {
    RESOURCE_PROFILES[k] = weightsOf(RESOURCE_DOSSIERS[k]);
  });

  var state = {
    prices: {},
    impulse: {},
    tick: 0,
    src: "sim",
    lastAt: 0,
    supabase: "unknown",
    focus: "earth",
    resLevel: {}
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c];
    });
  }
  function hasDash(s) {
    return /[\u2013\u2014\u2015]/.test(String(s || ""));
  }
  function cfg() {
    try { return window.MZ_MARKETS_CONFIG || {}; } catch (e) { return {}; }
  }
  function isMainnet() {
    try { return cfg().network === "mainnet"; } catch (e) { return false; }
  }
  function onlineOn() {
    try { return !!(window.__mzOnline && __mzOnline.on && __mzOnline.on()); } catch (e) { return false; }
  }
  function tickId(t) {
    return Math.floor((t || Date.now()) / TICK_MS);
  }
  function hash01(s) {
    var h = 2166136261, i;
    s = String(s);
    for (i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0) / 4294967296;
  }
  function canonWorld(world) {
    world = String(world || "earth").toLowerCase();
    if (world === "ceres") return "chiron";
    return world;
  }
  function profileMeta(world) {
    world = canonWorld(world);
    return RESOURCE_DOSSIERS[world] || RESOURCE_DOSSIERS.earth;
  }
  function profileOf(world) {
    return weightsOf(profileMeta(world));
  }
  function indexAssets() {
    try {
      if (window.__mzReal && typeof __mzReal.assets === "function") return __mzReal.assets() || [];
    } catch (e) {}
    try {
      if (window.__mzReal && __mzReal.state && __mzReal.state.assets) return __mzReal.state.assets;
    } catch (e) {}
    return [];
  }
  function proxyMove(resource, t) {
    var i, a, list, hits, lvl, c24, n, px, px0;
    list = RESOURCE_PROXIES[resource] || [];
    hits = [];
    try {
      indexAssets().forEach(function (row) {
        if (!row) return;
        if (list.indexOf(row.sym) >= 0 || list.indexOf(row.id) >= 0) hits.push(row);
      });
    } catch (e) {}
    if (hits.length) {
      lvl = 0; c24 = 0; n = 0;
      for (i = 0; i < hits.length; i++) {
        a = hits[i];
        px = Number(a.px);
        px0 = Number(a.px0 || a.px);
        if (px > 0 && px0 > 0) { lvl += px / px0; n += 1; }
        if (isFinite(Number(a.c24))) c24 += Number(a.c24);
      }
      if (n) {
        return { level: lvl / n, c24: c24 / hits.length, src: "index" };
      }
    }
    /* Deterministic 24/7 walk so every client sees the same resource price
       when a GB-140 proxy is not listed. */
    var id = tickId(t);
    var wave = (hash01(resource + ":" + id) - 0.5) * 0.018;
    var slow = (hash01(resource + ":d:" + Math.floor(id / 90)) - 0.5) * 0.04;
    return { level: Math.max(0.2, 1 + wave + slow), c24: (wave + slow) * 100, src: "sim" };
  }
  function resourceBasket(world, t) {
    var prof = profileOf(world), key, w, mv, level = 0, parts = [];
    for (key in prof) {
      if (!Object.prototype.hasOwnProperty.call(prof, key)) continue;
      w = Number(prof[key]) || 0;
      mv = proxyMove(key, t);
      level += w * mv.level;
      parts.push({ id: key, name: RESOURCE_LABEL[key] || key, weight: w, level: mv.level, c24: mv.c24, src: mv.src });
    }
    parts.sort(function (a, b) { return b.weight - a.weight; });
    state.resLevel[world] = { level: level, parts: parts };
    return state.resLevel[world];
  }
  function realBaseline(world) {
    /* MAINNET: never set price from this formula. Testnet only. */
    if (isMainnet()) return PEG[world] || 1;
    var peg = PEG[canonWorld(world)] || PEG[world] || 1;
    var basket = resourceBasket(world, Date.now());
    var has = basket && basket.parts && basket.parts.length;
    var level = has && basket.level > 0 ? basket.level : 1;
    return Math.max(0.002, peg * level);
  }
  function payoutMult(world, resource) {
    var w = Number((profileOf(world) || {})[String(resource || "").toLowerCase()] || 0);
    return +(0.55 + 1.9 * w).toFixed(3);
  }
  function resourcePayout(world, resource, baseAmt) {
    return +((Number(baseAmt) || 0) * payoutMult(world, resource)).toFixed(4);
  }
  function resourceCopy(world) {
    world = canonWorld(world || state.focus || "earth");
    var meta = profileMeta(world);
    var basket = state.resLevel[world] || resourceBasket(world, Date.now());
    var parts = (basket.parts || []).filter(function (p) { return p.weight > 0; });
    var title = "Main resources (" + esc(NAMES[world] || world) + ")";
    var short, full;
    if (parts.length) {
      short = title + ": " + parts.map(function (p) {
        return esc(p.name) + " " + Math.round(p.weight * 100) + "%";
      }).join("; ") + ".";
      full = title + ": " + parts.map(function (p) {
        var mv = (p.c24 >= 0 ? "+" : "") + Number(p.c24).toFixed(2) + "%";
        var raw = "";
        (meta.measured || []).forEach(function (m) { if (m.id === p.id) raw = m.raw || ""; });
        return esc(p.name) + " " + Math.round(p.weight * 100) + "% (" + mv + (raw ? ", " + esc(raw) : "") + ")";
      }).join("; ") + ".";
      full += " On testnet the coin baseline is a weighted blend of those published shares, then player trades sit on top. Mining and resource trade payouts are higher only for resources with a published weight.";
    } else {
      short = title + ": no official mass-fraction is published for the game commodities.";
      full = title + ": no official mass-fraction is published for the game commodities, so no resource weights are used. The coin follows its live asset basket and player trades.";
    }
    if (meta.traces && meta.traces.length) {
      full += " Traces (not used in the weight): " + meta.traces.map(function (t) {
        return esc(t.name) + " " + esc(t.raw || "") + (t.note ? " (" + esc(t.note) + ")" : "");
      }).join("; ") + ".";
    }
    if (meta.noData && meta.noData.length) {
      full += " No data (left out of the weight): " + meta.noData.map(function (id) {
        return esc(RESOURCE_LABEL[id] || id);
      }).join(", ") + ".";
    }
    if (meta.mapNote) full += " " + esc(meta.mapNote);
    full += " Source: " + esc(meta.sourceShort || "NASA") + ".";
    return { short: short, full: full };
  }
  function mainResourcesHtml(world) {
    var copy = resourceCopy(world);
    return "<div class=\"mz-res\">" + copy.full + "</div>";
  }
  function checkProfiles() {
    Object.keys(RESOURCE_DOSSIERS).forEach(function (w) {
      var s = 0, prof = weightsOf(RESOURCE_DOSSIERS[w]);
      Object.keys(prof).forEach(function (k) { s += Number(prof[k]) || 0; });
      if (Object.keys(prof).length && Math.abs(s - 1) > 0.001) {
        throw new Error("resource weights for " + w + " must sum to 1 among published shares");
      }
    });
  }
  checkProfiles();
  function simPrice(world, t) {
    var id = tickId(t);
    var base = realBaseline(world);
    var wave = (hash01(world + ":" + id) - 0.5) * 0.024;
    var slow = (hash01(world + ":h:" + Math.floor(id / 45)) - 0.5) * 0.03;
    var imp = state.impulse[world] || 0;
    return Math.max(0.002, +(base * (1 + wave + slow) * (1 + imp)).toFixed(6));
  }
  function serverPrice(world) {
    try {
      var st = window.__mzOnline && __mzOnline.state;
      var pools = st && st.pools && (st.pools.pools || st.pools);
      var p = pools && pools[world];
      if (p && p.x > 0 && p.y > 0) return +(p.x / p.y).toFixed(6);
    } catch (e) {}
    try {
      if (window.__econ && typeof __econ.pool === "function") {
        var q = __econ.pool(world);
        if (q && q.x > 0 && q.y > 0) return +(q.x / q.y).toFixed(6);
      }
    } catch (e) {}
    return null;
  }
  function refreshPrices() {
    var t = Date.now();
    var useServer = onlineOn();
    var i, w, px, sp;
    state.tick = tickId(t);
    state.lastAt = t;
    if (isMainnet()) {
      /* Real markets must not set prices by formula on mainnet. Keep last
         published play prices (or pegs) and only emit an event hook. */
      state.src = "mainnet-events-only";
      for (i = 0; i < WORLDS.length; i++) {
        w = WORLDS[i];
        if (state.prices[w] == null) state.prices[w] = PEG[w] || 1;
      }
      try {
        if (typeof window.dispatchEvent === "function") {
          window.dispatchEvent(new CustomEvent("mz-econ-real-event", {
            detail: { network: "mainnet", at: t, note: "published event only, no formula price" }
          }));
        }
      } catch (e) {}
      return state.prices;
    }
    if (useServer) {
      state.src = "server";
      state.supabase = "up";
      for (i = 0; i < WORLDS.length; i++) {
        w = WORLDS[i];
        sp = serverPrice(w);
        state.prices[w] = sp != null ? sp : simPrice(w, t);
      }
    } else {
      state.src = "sim";
      state.supabase = onlineOn() ? "down" : "offline-or-solo";
      for (i = 0; i < WORLDS.length; i++) {
        w = WORLDS[i];
        state.prices[w] = simPrice(w, t);
      }
    }
    paintTicker();
    return state.prices;
  }
  function nudge(world, side, amt) {
    world = String(world || "earth").toLowerCase();
    if (!CODES[world]) return state.prices[world];
    var w = Math.max(0.001, Math.min(3, Number(amt) || 0) / 40);
    var dir = side === "sell" ? -1 : 1;
    state.impulse[world] = (state.impulse[world] || 0) + dir * w;
    state.impulse[world] = Math.max(-0.35, Math.min(0.35, state.impulse[world]));
    state.prices[world] = simPrice(world, Date.now());
    paintTicker();
    return state.prices[world];
  }
  function labelXRP(c) {
    c = String(c || "").toUpperCase();
    if (c === "XRP" || c === "XRPT") return "TestXRP";
    if (c === "RLUSD" || c === "TEST RLUSD") return "test RLUSD";
    if (c === "SDT") return "Stardust (SDT)";
    return c;
  }
  function isSdt(c) {
    c = String(c || "").toUpperCase();
    return c === "SDT" || c === "STARDUST";
  }
  function isRlusd(c) {
    c = String(c || "").toUpperCase().replace(/\s+/g, "");
    return c === "RLUSD" || c === "TESTRLUSD";
  }
  function isXrp(c) {
    c = String(c || "").toUpperCase();
    return c === "XRP" || c === "XRPT";
  }
  function blockSdt(from, to) {
    if (isSdt(from) || isSdt(to)) {
      return "Stardust (SDT) is free game points. It is never tradeable, and it can not be redeemed or cashed out. It is used in the game only.";
    }
    return "";
  }

  function wrapDex() {
    var d = window.__mzDex;
    if (!d || d._mzEconLive) return;
    var rawSwap = d.swap, rawSpend = d.spend, rawName = d.coinName;
    d.coinName = function (c) {
      if (isRlusd(c)) return "test RLUSD";
      if (isSdt(c)) return "Stardust (SDT)";
      if (isXrp(c)) return "TestXRP";
      return rawName ? rawName(c) : labelXRP(c);
    };
    d.swap = function (opts) {
      opts = opts || {};
      var msg = blockSdt(opts.from, opts.to);
      if (msg) return { ok: false, error: msg };
      var from = String(opts.from || "XRP");
      var to = String(opts.to || "TER");
      if (isRlusd(from) || isRlusd(to)) {
        var amt = Math.max(0, Number(opts.amount) || 0);
        if (!(amt > 0)) return { ok: false, error: "Enter an amount above zero." };
        var xrpUsd = 1;
        try {
          if (window.__mzReal && __mzReal.xrpUsd) xrpUsd = Number(__mzReal.xrpUsd) || 1;
        } catch (e) {}
        var xrptPerRlusd = xrpUsd > 0 ? 1 / xrpUsd : 1;
        if (isRlusd(from) && isXrp(to)) {
          if (d.getBalance && d.getBalance("RLUSD") + 1e-9 < amt) return { ok: false, error: "Not enough test RLUSD in your play wallet." };
          if (d.spend) d.spend("RLUSD", amt, "rlusd-swap");
          if (d.credit) d.credit("XRP", amt * xrptPerRlusd);
          return { ok: true, from: "test RLUSD", to: "TestXRP", got: +(amt * xrptPerRlusd).toFixed(4) };
        }
        if (isXrp(from) && isRlusd(to)) {
          var need = amt;
          var pay = need * xrptPerRlusd;
          if (d.getBalance && d.getBalance("XRP") + 1e-9 < pay) return { ok: false, error: "Not enough TestXRP in your play wallet." };
          if (d.spend) d.spend("XRP", pay, "rlusd-swap");
          if (d.credit) d.credit("RLUSD", need);
          return { ok: true, from: "TestXRP", to: "test RLUSD", got: need };
        }
      }
      var out = rawSwap ? rawSwap(opts) : { ok: false, error: "Swap is not ready." };
      if (out && out.ok) {
        var dest = String(opts.to || "").toLowerCase();
        var world = null;
        Object.keys(CODES).forEach(function (k) { if (CODES[k] === String(opts.to || "").toUpperCase() || k === dest) world = k; });
        if (world) nudge(world, isXrp(opts.from) ? "buy" : "sell", opts.amount);
      }
      return out;
    };
    if (rawSpend) {
      d.spend = function (coin, amt, src) {
        var msg = blockSdt(coin, null);
        if (msg && String(src || "").indexOf("econ-") >= 0) return { ok: false, err: msg };
        return rawSpend(coin, amt, src);
      };
    }
    try { if (d.credit) d.credit("RLUSD", d.getBalance && d.getBalance("RLUSD") > 0 ? 0 : 25); } catch (e) {}
    d._mzEconLive = true;
  }

  function wrapEcon() {
    var e = window.__econ;
    if (!e || e._mzEconLive) return;
    var rawPrice = e.price, rawSwap = e.swap, rawSave = e.save;
    e.price = function (world) {
      world = String(world || "earth").toLowerCase();
      if (isMainnet() && rawPrice) return rawPrice(world);
      if (onlineOn()) {
        var sp = serverPrice(world);
        if (sp != null) return sp;
      }
      if (state.prices[world] == null) refreshPrices();
      return state.prices[world] != null ? state.prices[world] : (rawPrice ? rawPrice(world) : 0);
    };
    if (rawSwap) {
      e.swap = function (world, side, amt) {
        var msg = blockSdt(world, side);
        if (msg) return { ok: false, error: msg };
        if (onlineOn() && window.__mzOnline && typeof __mzOnline.rpc === "function") {
          return rawSwap(world, side, amt);
        }
        var out = rawSwap(world, side, amt);
        if (out && out.ok) {
          nudge(world, side, amt);
          out.price = e.price(world);
        }
        return out;
      };
    }
    if (rawSave) {
      e.save = function () {
        if (onlineOn()) return;
        return rawSave();
      };
    }
    e.resourcePayout = resourcePayout;
    e.payoutMult = payoutMult;
    e.resources = function (world) { return profileOf(world); };
    e._mzEconLive = true;
  }

  function skipLocalForOnline() {
    if (!onlineOn()) return;
    try {
      /* Online play ignores localStorage for shared market prices. */
      var raw = window.localStorage && localStorage.getItem("mz.econ.d3");
      if (raw && window.__econ && __econ.state) {
        /* Do not re-hydrate shared pools from this device. */
      }
    } catch (e) {}
  }

  function css() {
    if (document.getElementById("mz-econ-live-css")) return;
    var s = document.createElement("style");
    s.id = "mz-econ-live-css";
    s.textContent = [
      "#mz-econ-live-ticker{position:relative;margin:8px 0;padding:8px 10px;border:1px solid rgba(240,199,94,.35);border-radius:8px;background:rgba(8,14,28,.85);color:#eef2fa;font:13px/1.35 system-ui,sans-serif;box-sizing:border-box}",
      "#mz-econ-live-ticker .mz-elt-legal,#mz-econ-live-ticker .mz-info-legal{margin:6px 0 0;color:#eef2fa;font-size:13px;line-height:1.4}",
      "#mz-econ-live-ticker .row{min-height:40px}",
      "#mz-econ-live-ticker .mz-res-w{min-height:40px}",
      "#mz-rlusd-trust{min-height:40px}",
      "html.mz-xapp #mz-econ-live-ticker,html.mz-xapp #mz-econ-live-ticker .mz-info-legal,html.mz-xapp #mz-econ-live-ticker .mz-info-summary,html.mz-xapp #mz-econ-live-ticker .mut,html.mz-xapp #mz-econ-live-ticker .mz-res{font-size:16px;line-height:1.4}",
      "#mz-econ-live-ticker b{color:#f0c75e}",
      "#mz-econ-live-ticker .mut{color:#9aa8c4;font-size:12px}",
      "#mz-econ-live-ticker .row{display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:6px}",
      "#mz-econ-live-ticker .mz-res{margin-top:8px;color:#eef2fa;font-size:12.5px;line-height:1.4}",
      "#mz-econ-live-ticker .mz-res-w{appearance:none;border:1px solid rgba(154,168,196,.25);background:#152038;color:#eef2fa;border-radius:6px;padding:4px 8px;font:12px system-ui,sans-serif;cursor:pointer}",
      "#mz-econ-live-ticker .mz-res-w.on{border-color:#f0c75e;color:#f0c75e}",
      "#mz-s1-beat{position:fixed;inset:0;z-index:99999;background:rgba(4,7,17,.86);display:flex;align-items:center;justify-content:center;padding:16px}",
      "#mz-s1-beat .bx{max-width:560px;width:100%;background:#0b1224;border:1px solid rgba(240,199,94,.45);border-radius:12px;padding:18px 18px 16px;color:#eef2fa;font:15px/1.45 system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.45)}",
      "#mz-s1-beat h2{color:#f0c75e;font-size:18px;margin:0 0 10px;letter-spacing:.4px}",
      "#mz-s1-beat p{margin:0 0 10px}",
      "#mz-s1-beat .who{color:#2ee89a;font-weight:700;margin-bottom:8px}",
      "#mz-s1-beat .mut{color:#9aa8c4;font-size:13px}",
      "#mz-s1-beat button{appearance:none;border:0;border-radius:8px;padding:10px 14px;margin:6px 8px 0 0;font:600 14px system-ui,sans-serif;cursor:pointer;background:#f0c75e;color:#141414}",
      "#mz-s1-beat button.alt{background:#1c2744;color:#eef2fa;border:1px solid rgba(240,199,94,.35)}",
      "#mz-s1-beat .q{margin:10px 0 6px;font-weight:700}",
      "#mz-s1-beat .opt{display:block;width:100%;text-align:left;background:#152038;color:#eef2fa;border:1px solid rgba(154,168,196,.25);margin:0 0 8px}",
      "#mz-s1-beat .opt:hover{border-color:#f0c75e}",
      "#mz-s1-beat .msg{min-height:1.3em;color:#ffb4a8}",
      "#mz-s1-beat .ok{color:#2ee89a}",
      "#mz-econ-guide-dl, #mz-rlusd-trust{appearance:none;border:0;border-radius:8px;padding:8px 12px;font:600 13px system-ui,sans-serif;cursor:pointer;background:#1c2744;color:#f0c75e;border:1px solid rgba(240,199,94,.4);margin:6px 8px 6px 0}",
      "#mz-econ-guide-wrap{margin:10px 0;padding:8px 0;border-top:1px solid rgba(240,199,94,.2)}",
      "#mz-econ .mz-res-src, #mz-real .mz-res-src, #mz-econ-live-ticker .mz-res-src{display:block;margin-top:6px;color:#f0c75e;font-weight:700}",
      "#mz-d3-lock{position:fixed;inset:0;z-index:100000;background:rgba(4,7,17,.72);display:flex;align-items:center;justify-content:center;padding:16px}",
      "#mz-d3-lock .bx{max-width:480px;width:100%;background:#0b1224;border:1px solid rgba(240,199,94,.45);border-radius:12px;padding:18px;color:#eef2fa;font:15px/1.45 system-ui,sans-serif}",
      "#mz-d3-lock h2{color:#f0c75e;font-size:18px;margin:0 0 10px}",
      "#mz-d3-lock button{appearance:none;border:0;border-radius:8px;padding:10px 14px;margin-top:10px;font:600 14px system-ui,sans-serif;cursor:pointer;background:#f0c75e;color:#141414}",
      "#mz-real .btn[disabled], #mz-real .btn.alt[disabled], #mz-econ .btn[disabled]{pointer-events:auto;cursor:pointer}",
      "#mz-real .pills button, #mz-real .tabs button, #mz-econ .side button{touch-action:manipulation;-webkit-tap-highlight-color:rgba(240,199,94,.35)}"
    ].join("");
    document.head.appendChild(s);
  }

  var LEGAL_SHORT = "This is testnet only, not real money. TestXRP is testnet XRP, test RLUSD is $1 for play with no real value, and Stardust (SDT) is game points that can not be redeemed or cashed out.";
  var LEGAL_FULL = "TestXRP is real testnet XRP (no issuer). test RLUSD is Ripple's official testnet stable coin ($1 for play). Stardust (SDT) is game points only: never tradeable, and it can not be redeemed or cashed out.";

  function tickerAnchor() {
    return document.getElementById("mz-econ-b") || document.getElementById("mz-real-b") || null;
  }
  function tickerHost() {
    /* Kept for older callers. The shell is a sibling of the body, not inside it,
       because the body innerHTML is rewritten when a tab paints. */
    return tickerAnchor();
  }
  function srcLine() {
    if (state.src === "server") return "Online: server prices, 24/7, no circuit breakers.";
    if (state.src === "mainnet-events-only") return "Mainnet: real markets only publish in-game events. They do not set prices by formula.";
    if (state.src === "sim" || state.src) return "Solo or offline: shared sim prices, 24/7, no circuit breakers.";
    return "Loading prices";
  }
  function srcDetails() {
    if (state.src === "server") {
      return "Online: server prices, 24/7, no circuit breakers. Shared market prices come from the live server clock. " + LEGAL_FULL;
    }
    if (state.src === "mainnet-events-only") {
      return "Mainnet: real markets only publish in-game events. They do not set prices by formula. " + LEGAL_FULL;
    }
    return "Solo or offline: shared sim prices from the clock plus a resource-weighted real baseline, blended with player trades. Every client in the same time window sees the same number. " + LEGAL_FULL;
  }
  function chipHtml() {
    var ready = !!(state.src && Object.keys(state.prices || {}).length);
    return WORLDS.map(function (w) {
      var px = state.prices[w];
      var on = w === state.focus ? " on" : "";
      var val = (ready && px != null) ? (Number(px).toFixed(4) + " TestXRP") : "Loading prices";
      return "<button type=\"button\" class=\"mz-res-w" + on + "\" data-w=\"" + w + "\"><b>" + esc(CODES[w]) + "</b> " + val + "</button>";
    }).join("");
  }
  function bindTicker(el) {
    if (!el) return;
    var btn = el.querySelector("#mz-rlusd-trust");
    if (btn && !btn.getAttribute("data-bound")) {
      btn.setAttribute("data-bound", "1");
      btn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        openRlusdTrust();
      });
    }
    var infoBtn = el.querySelector("#mz-elt-info");
    var details = el.querySelector("#mz-elt-details");
    if (infoBtn && details) {
      if (window.MZ_INFO && typeof MZ_INFO.bind === "function") MZ_INFO.bind(infoBtn, details);
      else if (!infoBtn.getAttribute("data-mz-info-bound")) {
        infoBtn.setAttribute("data-mz-info-bound", "1");
        infoBtn.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var open = details.hasAttribute("hidden");
          if (open) details.removeAttribute("hidden");
          else details.setAttribute("hidden", "");
          infoBtn.setAttribute("aria-expanded", open ? "true" : "false");
        });
      }
    }
    el.querySelectorAll("[data-w]").forEach(function (b) {
      if (b.getAttribute("data-bound")) return;
      b.setAttribute("data-bound", "1");
      b.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        state.focus = b.getAttribute("data-w") || "earth";
        state.focusManual = true;
        paintTicker();
      });
    });
  }
  function tickerSkeleton() {
    var details = srcDetails() + " " + resourceCopy(state.focus || "earth").full;
    var infoHtml;
    if (window.MZ_INFO && typeof MZ_INFO.html === "function") {
      infoHtml = MZ_INFO.html({
        legal: LEGAL_SHORT,
        details: details,
        id: "mz-elt-details"
      }).replace('class="mz-info-btn"', 'class="mz-info-btn" id="mz-elt-info"');
    } else {
      infoHtml = "<div class=\"mz-info mz-info-legal-block\" data-mz-info-done=\"1\"><div class=\"mz-info-line\"><p class=\"mz-info-legal\">" + LEGAL_SHORT + "</p>" +
        "<button type=\"button\" class=\"mz-info-btn\" id=\"mz-elt-info\" aria-label=\"Details\" title=\"Details\" aria-expanded=\"false\" aria-controls=\"mz-elt-details\">i</button></div>" +
        "<div class=\"mz-info-details\" id=\"mz-elt-details\" hidden></div></div>";
    }
    return "<div class=\"mz-elt-head\"><div class=\"mz-elt-head-text\"><b>Living planet markets</b> <span class=\"mut\" id=\"mz-elt-src\">" + esc(srcLine()) + "</span></div></div>" +
      infoHtml +
      "<div class=\"row\" id=\"mz-elt-chips\">" + chipHtml() + "</div>" +
      "<div class=\"mz-res\" id=\"mz-elt-res\"></div>" +
      "<div><button type=\"button\" id=\"mz-rlusd-trust\">Open test RLUSD trust line (testnet only)</button></div>";
  }
  function ensureTickerShell() {
    var body = tickerAnchor();
    if (!body || !body.parentNode) return null;
    var el = document.getElementById("mz-econ-live-ticker");
    if (!el) {
      el = document.createElement("div");
      el.id = "mz-econ-live-ticker";
      el.setAttribute("aria-busy", state.src ? "false" : "true");
      el.innerHTML = tickerSkeleton();
      body.parentNode.insertBefore(el, body);
      var det = el.querySelector("#mz-elt-details");
      if (det && !det.innerHTML) det.textContent = srcDetails() + " " + resourceCopy(state.focus || "earth").full;
      bindTicker(el);
      updateResourceRow(el);
    } else if (el.parentNode !== body.parentNode || el.nextElementSibling !== body) {
      body.parentNode.insertBefore(el, body);
    }
    return el;
  }
  function updateResourceRow(el) {
    el = el || document.getElementById("mz-econ-live-ticker");
    if (!el) return;
    var row = el.querySelector("#mz-elt-res");
    var copy = resourceCopy(state.focus || "earth");
    if (!row) return;
    if (!row.getAttribute("data-ready")) {
      row.setAttribute("data-ready", "1");
      if (window.MZ_INFO && typeof MZ_INFO.html === "function") {
        row.innerHTML = MZ_INFO.html({ summary: copy.short, details: copy.full, id: "mz-elt-res-d" });
        var b = row.querySelector(".mz-info-btn");
        var d = row.querySelector(".mz-info-details");
        if (b && d && MZ_INFO.bind) MZ_INFO.bind(b, d);
      } else {
        row.innerHTML = "<div class=\"mz-info\" data-mz-info-done=\"1\"><div class=\"mz-info-line\"><p class=\"mz-info-summary\">" + copy.short + "</p>" +
          "<button type=\"button\" class=\"mz-info-btn\" id=\"mz-elt-res-btn\" aria-label=\"Details\" title=\"Details\" aria-expanded=\"false\" aria-controls=\"mz-elt-res-d\">i</button></div>" +
          "<div class=\"mz-info-details\" id=\"mz-elt-res-d\" hidden>" + copy.full + "</div></div>";
        var btn = row.querySelector(".mz-info-btn");
        var det = row.querySelector(".mz-info-details");
        if (btn && det) {
          btn.addEventListener("click", function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            var open = det.hasAttribute("hidden");
            if (open) det.removeAttribute("hidden");
            else det.setAttribute("hidden", "");
            btn.setAttribute("aria-expanded", open ? "true" : "false");
          });
        }
      }
      return;
    }
    var sum = row.querySelector(".mz-info-summary");
    var det = row.querySelector(".mz-info-details");
    function unesc(html) {
      var tmp = document.createElement("div");
      tmp.innerHTML = html;
      return tmp.textContent || "";
    }
    if (sum) sum.textContent = unesc(copy.short);
    if (det) det.textContent = unesc(copy.full);
  }
  var painting = false;
  function paintTicker() {
    if (painting) return;
    painting = true;
    try {
    var el = ensureTickerShell();
    if (!el) return;
    try {
      if (!state.focusManual && window.__game && window.__game.world) {
        state.focus = canonWorld(__game.world);
      }
    } catch (e) {}
    if (WORLDS.indexOf(canonWorld(state.focus)) < 0) state.focus = "earth";
    var srcEl = el.querySelector("#mz-elt-src");
    if (srcEl) srcEl.textContent = srcLine();
    el.setAttribute("aria-busy", state.src ? "false" : "true");
    var chips = el.querySelector("#mz-elt-chips");
    var html = chipHtml();
    if (chips && chips.getAttribute("data-html") !== html) {
      chips.setAttribute("data-html", html);
      chips.innerHTML = html;
      chips.querySelectorAll("[data-w]").forEach(function (b) { b.removeAttribute("data-bound"); });
    }
    var det = el.querySelector("#mz-elt-details");
    if (det && !det.getAttribute("data-open-lock")) {
      var full = srcDetails() + " " + resourceCopy(state.focus).full;
      if (det.getAttribute("data-html") !== full) {
        det.setAttribute("data-html", full);
        det.textContent = full;
      }
    }
    updateResourceRow(el);
    bindTicker(el);
    } finally {
      painting = false;
    }
  }
  function schedulePaint() {
    var el = ensureTickerShell();
    if (!el) return el;
    if (window.__mzTickerPaint) cancelAnimationFrame(window.__mzTickerPaint);
    window.__mzTickerPaint = requestAnimationFrame(function () { paintTicker(); });
    return el;
  }
  function watchTicker() {
    if (tickerAnchor()) schedulePaint();
  }


  function trustTx() {
    return {
      TransactionType: "TrustSet",
      LimitAmount: { currency: RLUSD_HEX, issuer: RLUSD_ISSUER, value: "1000000000" }
    };
  }
  function openRlusdTrust() {
    var tx = trustTx();
    var box = document.createElement("div");
    box.id = "mz-s1-beat";
    box.innerHTML = "<div class=\"bx\"><h2>TEST RLUSD TRUST LINE</h2>" +
      "<p>test RLUSD is Ripple's official testnet stable coin. It is $1 for play and has no real value.</p>" +
      "<p>Issuer: <b style=\"word-break:break-all\">" + esc(RLUSD_ISSUER) + "</b></p>" +
      "<p class=\"mut\">On-ledger currency code: " + esc(RLUSD_HEX) + ". This TrustSet is testnet only (network id 1). It will not run on mainnet.</p>" +
      "<p class=\"mut\" id=\"mz-rlusd-st\">Checking the testnet, then building your TrustSet.</p>" +
      "<button type=\"button\" class=\"alt\" data-x=\"1\">Close</button></div>";
    document.body.appendChild(box);
    box.addEventListener("click", function (ev) {
      if (ev.target.getAttribute && ev.target.getAttribute("data-x")) box.remove();
    });
    trySubmitTrust(tx, box.querySelector("#mz-rlusd-st"));
  }
  function trySubmitTrust(tx, statusEl) {
    function say(s) { if (statusEl) statusEl.textContent = s; }
    var urls = ["https://testnet.xrpl-labs.com/", "https://s.altnet.rippletest.net:51234/"];
    function check(i) {
      if (i >= urls.length) {
        say("Could not reach a testnet node from here. Your TrustSet is ready to sign in a testnet wallet. Network id must be 1. Practice copy saved on this screen.");
        try { window.__mzEconLive.lastTrustSet = tx; } catch (e) {}
        return;
      }
      fetch(urls[i], {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ method: "server_info", params: [{}] })
      }).then(function (r) { return r.json(); }).then(function (j) {
        var id = j && j.result && j.result.info && j.result.info.network_id;
        if (id !== NETWORK_ID_TESTNET) {
          say("Refused: that node is not XRPL Testnet (network id 1). No TrustSet was sent.");
          return;
        }
        say("Testnet confirmed (network id 1). Sign this TrustSet in your testnet wallet to hold test RLUSD. This game will not sign on mainnet.");
        try { window.__mzEconLive.lastTrustSet = tx; } catch (e) {}
        try {
          if (window.__mzDex && typeof window.__mzDex.open === "function") {
            /* DEX stays play-money; live signing still happens in the player's wallet. */
          }
        } catch (e) {}
      }).catch(function () { check(i + 1); });
    }
    check(0);
  }

  function passedBeat() {
    try { return localStorage.getItem(BEAT_KEY) === "1"; } catch (e) { return false; }
  }
  function markBeat() {
    try { localStorage.setItem(BEAT_KEY, "1"); } catch (e) {}
  }

  var QUESTIONS = [
    {
      q: "What is TestXRP?",
      a: [
        "A token we issued, with our own issuer address.",
        "Real testnet XRP, the ledger's native coin, with no issuer address. TestXRP is just our label. You get it free from the official faucet.",
        "Mainnet XRP with real cash value."
      ],
      ok: 1
    },
    {
      q: "Where does test RLUSD come from?",
      a: [
        "We issued it from a game account.",
        "It has no issuer, like XRP.",
        "Ripple's official testnet issuer, rQhWct2fv4Vc4KRjRgMrxa8xPN9Zx9iLKV. It is $1 for play and has no real value."
      ],
      ok: 2
    },
    {
      q: "Can Stardust (SDT) be redeemed or cashed out?",
      a: [
        "Yes, you can cash it out for TestXRP or dollars.",
        "No. It is free game points issued by the game. It is never tradeable, it can not be redeemed or cashed out, and it is used in the game only.",
        "Yes, but only after you verify a wallet."
      ],
      ok: 1
    }
  ];

  function showBeat(done) {
    css();
    var old = document.getElementById("mz-s1-beat");
    if (old) old.remove();
    var step = 0, qi = 0;
    var root = document.createElement("div");
    root.id = "mz-s1-beat";
    document.body.appendChild(root);
    function talk() {
      root.innerHTML = "<div class=\"bx\"><div class=\"who\">Astro Bear</div><h2>WHERE EACH COIN COMES FROM</h2>" +
        "<p>Before we fly, let's get the coins straight. This is testnet only. Nothing here is real money.</p>" +
        "<p><b>TestXRP</b> is real testnet XRP, the XRP Ledger's native coin. It has no issuer address. You get it free from the official faucet. We just call it TestXRP so it is not mistaken for mainnet XRP.</p>" +
        "<p><b>test RLUSD</b> is Ripple's official testnet stable coin. Its issuer is <span style=\"word-break:break-all\">" + esc(RLUSD_ISSUER) + "</span>. It is $1 for play and has no real value.</p>" +
        "<p><b>Stardust (SDT)</b> is free game points issued by the game. It is never tradeable, and it can not be redeemed or cashed out. It is used in the game only.</p>" +
        "<p><b>Planet coins</b> are issued by the game and trade against TestXRP on the in-game exchange.</p>" +
        "<button type=\"button\" data-k=\"quiz\">Quick check (3 questions)</button></div>";
    }
    function quiz() {
      var item = QUESTIONS[qi];
      var opts = item.a.map(function (t, i) {
        return "<button type=\"button\" class=\"opt\" data-a=\"" + i + "\">" + esc(t) + "</button>";
      }).join("");
      root.innerHTML = "<div class=\"bx\"><div class=\"who\">Astro Bear</div><h2>QUICK CHECK " + (qi + 1) + " OF 3</h2>" +
        "<p class=\"q\">" + esc(item.q) + "</p>" + opts +
        "<p class=\"msg mut\" id=\"mz-s1-msg\">Retry is allowed. No penalty.</p></div>";
    }
    function finish() {
      markBeat();
      root.innerHTML = "<div class=\"bx\"><div class=\"who\">Astro Bear</div><h2>NICE WORK</h2>" +
        "<p>You have the coins straight. TestXRP is the faucet coin, test RLUSD is Ripple's $1 test coin, Stardust stays in the game, and planet coins trade against TestXRP.</p>" +
        "<button type=\"button\" data-k=\"go\">Continue Story Mode</button></div>";
    }
    root.addEventListener("click", function (ev) {
      var k = ev.target.getAttribute && ev.target.getAttribute("data-k");
      var a = ev.target.getAttribute && ev.target.getAttribute("data-a");
      if (k === "quiz") { qi = 0; quiz(); return; }
      if (k === "go") { root.remove(); if (typeof done === "function") done(); return; }
      if (a != null) {
        var item = QUESTIONS[qi];
        var msg = root.querySelector("#mz-s1-msg");
        if (Number(a) === item.ok) {
          if (msg) { msg.className = "msg ok"; msg.textContent = "That's right."; }
          setTimeout(function () {
            qi += 1;
            if (qi >= QUESTIONS.length) finish();
            else quiz();
          }, 450);
        } else if (msg) {
          msg.className = "msg";
          msg.textContent = "Not quite. Read the line again and try once more. No penalty.";
        }
      }
    });
    talk();
    QUESTIONS.forEach(function (item) {
      if (hasDash(item.q) || item.a.some(hasDash)) throw new Error("dash in quiz copy");
    });
  }

  function hookStoryStart() {
    document.addEventListener("click", function (ev) {
      var p = ev.target.closest && ev.target.closest("#mz-storypick [data-c]");
      if (!p) return;
      var c = p.getAttribute("data-c");
      if (c !== "train" && c !== "skip") return;
      if (passedBeat()) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      showBeat(function () {
        p.click();
      });
    }, true);
  }

  function addGuideButton(panel) {
    if (!panel || document.getElementById("mz-econ-guide-wrap")) return;
    var wrap = document.createElement("div");
    wrap.id = "mz-econ-guide-wrap";
    wrap.innerHTML = "<h2>Player guide</h2>" +
      "<p class=\"qnote\">A free guide to the coins and the in-game exchange: where TestXRP, test RLUSD, Stardust (SDT) and planet coins come from. Stardust can not be redeemed or cashed out. It is used in the game only.</p>" +
      "<a id=\"mz-econ-guide-dl\" href=\"" + GUIDE_HREF + "\" download=\"How-Mazzaroth-Markets-Work.pdf\" target=\"_blank\" rel=\"noopener\">Download How Mazzaroth Markets Work (PDF)</a>";
    var anchor = panel.querySelector("#mzs-h") || panel.querySelector("#mzs-now") || panel.querySelector("h2");
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(wrap, anchor);
    else panel.appendChild(wrap);
  }
  function hookMenu() {
    var mo = new MutationObserver(function () {
      var h = document.getElementById("mzs-h");
      if (h) addGuideButton(h.closest("div") && h.closest("div").parentNode || h.parentNode);
      if (tickerAnchor()) {
        schedulePaint();
      }
      var teller = document.getElementById("mzp");
      if (teller && teller.textContent && /TRUST LINE TELLER/i.test(teller.textContent) && !document.getElementById("mz-rlusd-trust-bank")) {
        var btn = document.createElement("button");
        btn.id = "mz-rlusd-trust-bank";
        btn.type = "button";
        btn.className = "btn";
        btn.textContent = "Open test RLUSD trust line (testnet only)";
        btn.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); openRlusdTrust(); });
        teller.appendChild(btn);
      }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }


  /* Day 3 click audit.
     A start-screen fighting-style hook in game.js listens for ANY [data-f]
     click in capture phase. The Real World Crypto / Magnetic / Stocks
     (and planet) filters also use data-f, so those clicks were swallowed
     whenever the title or new-game flow was still flagged. We rewrite
     those filters to data-rwf and handle them ourselves. Locked legal
     actions still respond with a plain-language notice. */
  var LOCK_COPY = {
    trade: "Locked: live trading of real-world tokens needs mainnet and legal review before it can open. Charts are view only on testnet.",
    list: "Locked: new token listings need legal review before they can open for trading. You can join the testnet review list, but nothing was submitted and no listing was created.",
    cash: "Locked: cash tournaments and real payouts need a licensed operator and legal review before they can open. Free brackets are open now.",
    casino: "Locked: real-money play and the casino need a licensed operator, mainnet, and a founder flag before they can open. Play money is available now.",
    taxpro: "Locked: linking a tax professional opens at mainnet after legal review. You can fill entity notes on testnet, but they are not filed."
  };
  function showLockNotice(kind, ev) {
    if (ev && ev.preventDefault) {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    }
    var msg = LOCK_COPY[kind] || LOCK_COPY.trade;
    var old = document.getElementById("mz-d3-lock");
    if (old) old.remove();
    var box = document.createElement("div");
    box.id = "mz-d3-lock";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Locked feature");
    box.innerHTML = "<div class=\"bx\"><h2>LOCKED</h2><p>" + esc(msg) + "</p><button type=\"button\" data-x=\"1\">OK</button></div>";
    document.body.appendChild(box);
    function close() { if (box.parentNode) box.remove(); }
    box.addEventListener("click", function (e) {
      if (e.target === box || (e.target.getAttribute && e.target.getAttribute("data-x"))) close();
    });
    box.addEventListener("keydown", function (e) {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") { e.preventDefault(); close(); }
    });
    var ok = box.querySelector("button");
    if (ok && ok.focus) ok.focus();
  }
  function retargetRealFilters(root) {
    root = root || document;
    try {
      root.querySelectorAll("#mz-real [data-f], #mz-econ [data-f]").forEach(function (el) {
        var v = el.getAttribute("data-f");
        if (!v) return;
        el.setAttribute("data-rwf", v);
        el.removeAttribute("data-f");
        if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
        if (el.tagName === "BUTTON" || el.getAttribute("role") === "button") {
          el.setAttribute("role", el.getAttribute("role") || "tab");
        }
      });
    } catch (e) {}
    try {
      /* Disabled buttons swallow clicks on some browsers. Keep them
         visually locked but clickable so we can show the reason. */
      document.querySelectorAll("#mz-real [data-trade][disabled], #mz-real .btn[disabled][data-trade], #mz-econ [data-listq][disabled]").forEach(function (el) {
        el.removeAttribute("disabled");
        el.setAttribute("aria-disabled", "true");
        if (!el.getAttribute("data-d3-lock")) {
          el.setAttribute("data-d3-lock", el.getAttribute("data-listq") ? "list" : "trade");
        }
      });
    } catch (e) {}
  }
  function openRealFilter(f) {
    try {
      if (window.__mzReal && typeof __mzReal.open === "function") {
        __mzReal.open("real", f);
        setTimeout(function () { retargetRealFilters(); }, 0);
        return true;
      }
    } catch (e) {}
    return false;
  }
  function classifyLock(el) {
    if (!el) return null;
    if (el.closest && el.closest("[data-trade], [data-listq]")) {
      return el.closest("[data-listq]") ? "list" : "trade";
    }
    var t = ((el.getAttribute && (el.getAttribute("aria-label") || el.getAttribute("data-pause-x") || el.getAttribute("data-a") || el.textContent)) || "").toLowerCase();
    if (/join the review|list your token|listing manifest/.test(t) || (el.getAttribute && el.getAttribute("data-listq"))) return "list";
    if (/cash bracket|cash tournament|real payout|cash prize|prize payout/.test(t)) return "cash";
    if (/casino|real money|real-money|cash out/.test(t) && !/stardust|sdt/.test(t)) return "casino";
    if (/tax professional|link professional|link my tax/.test(t) || (el.getAttribute && el.getAttribute("data-tax") === "pro")) return "taxpro";
    if (el.matches && el.matches("[data-trade], .btn[disabled][data-trade], .btn.alt[disabled][data-trade]")) return "trade";
    return null;
  }
  var day3ClicksBound = false;
  function bindDay3Clicks() {
    if (day3ClicksBound) return;
    day3ClicksBound = true;
    function onActivate(ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var rwf = t.closest("#mz-real [data-rwf], #mz-econ [data-rwf]");
      if (rwf) {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
        openRealFilter(rwf.getAttribute("data-rwf"));
        return;
      }
      var tab = t.closest("#mz-real [data-tab]");
      if (tab && window.__mzReal && typeof __mzReal.open === "function") {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
        __mzReal.open(tab.getAttribute("data-tab"));
        setTimeout(function () { retargetRealFilters(); }, 0);
        return;
      }
      var lockEl = t.closest("#mz-real [data-trade], #mz-real [data-listq], #mz-econ [data-listq], [data-d3-lock], button[disabled][data-trade]");
      var kind = classifyLock(lockEl || t.closest("button, [role=button], a, .btn"));
      if (lockEl || (kind && t.closest("#mz-real, #mz-econ, #pause, #mz-sec, [data-d3-lock]"))) {
        if (!kind) return;
        /* Trade and list clicks inside mz-real: always show the reason.
           Cash/casino/tax: only when the control is clearly that action. */
        if (lockEl || kind === "cash" || kind === "casino" || kind === "taxpro") {
          showLockNotice(kind, ev);
        }
      }
    }
    document.addEventListener("click", onActivate, true);
    document.addEventListener("pointerup", function (ev) {
      /* Touch and gamepad often land here first. Only handle rwf if a
         click might be stolen; retarget already removed data-f. */
    }, true);
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      var t = ev.target;
      if (!t || !t.closest) return;
      if (t.closest("#mz-real [data-rwf], #mz-real [data-tab], #mz-real [data-trade], #mz-real [data-listq], #mz-econ [data-t], #mz-econ [data-mzrw], #mz-econ-live-ticker [data-w], #mz-s1-beat button, #mz-econ-guide-dl, #mz-rlusd-trust")) {
        if (ev.key === " " && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
        ev.preventDefault();
        t.click();
      }
    });
  }

  function ensureChironMarket() {
    function pushCoin(list, coin) {
      if (!list || !Array.isArray(list)) return;
      if (list.some(function (c) { return c && c.code === coin.code; })) return;
      list.push(coin);
    }
    var chi = { code: "CHI", name: "Chiron Coin", kind: "planet", planet: "chiron", peg: 0.09, col: "#7ec8e8", branch: "Chiron Exchange" };
    var cer = { code: "CER", name: "Ceres Coin", kind: "planet", planet: "ceres", peg: 0.05, col: "#c8b48a", branch: "Ceres Exchange" };
    try {
      var bags = [];
      if (window.MZDEX_ECO && Array.isArray(window.MZDEX_ECO.COINS)) bags.push(window.MZDEX_ECO.COINS);
      if (window.__mzDex) {
        if (Array.isArray(__mzDex.COINS)) bags.push(__mzDex.COINS);
        if (__mzDex.eco && Array.isArray(__mzDex.eco.COINS)) bags.push(__mzDex.eco.COINS);
        if (typeof __mzDex.coinBy === "function" && !__mzDex.coinBy._chi && Array.isArray(__mzDex.COINS)) {
          /* coinBy already reads COINS after we push. */
        }
      }
      bags.forEach(function (g) { pushCoin(g, chi); pushCoin(g, cer); });
    } catch (e) {}
    try {
      if (window.__econ && typeof __econ.pool === "function") {
        __econ.pool("chiron");
        try { if (typeof __econ.slot12 === "function" && __econ.slot12() === "ceres") __econ.pool("ceres"); } catch (e2) {}
      }
    } catch (e) {}
    try {
      if (window.__mzReal && typeof __mzReal.refreshEconTable === "function") __mzReal.refreshEconTable();
    } catch (e) {}
  }

  function fillMissingChart() {
    var el = document.getElementById("rw-chart");
    if (!el) return;
    var txt = (el.textContent || "");
    if (!/Chart unavailable/i.test(txt)) return;
    try {
      var assets = [];
      if (window.__mzReal && typeof __mzReal.assets === "function") assets = __mzReal.assets() || [];
      else if (window.__mzReal && __mzReal.data && __mzReal.data.assets) assets = __mzReal.data.assets;
      var sel = null;
      if (window.__mzReal && __mzReal.data && __mzReal.data.sel) sel = __mzReal.data.sel;
      var id = null;
      try {
        var h = document.getElementById("mz-real-h");
        var title = h ? h.textContent : "";
        var hit = assets.filter(function (a) { return a && title && title.indexOf(a.sym) === 0; })[0];
        if (hit && hit.s7 && hit.s7.length > 1) {
          var pts = hit.s7, w = 600, hgt = 180;
          var lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts), span = (hi - lo) || hi || 1;
          var poly = pts.map(function (n, i) {
            return (i * (w - 2) / (pts.length - 1) + 1).toFixed(1) + "," + (hgt - 3 - (n - lo) / span * (hgt - 6)).toFixed(1);
          }).join(" ");
          el.innerHTML = '<svg width="100%" viewBox="0 0 ' + w + " " + hgt + '" preserveAspectRatio="none" style="height:' + hgt + 'px" role="img" aria-label="Price chart"><polyline fill="none" stroke="#5fe39a" stroke-width="2" points="' + poly + '"/></svg><p class="mut">7D snapshot from the planet basket. Live chart source was empty, so this is the saved series for ' + esc(hit.sym) + ".</p>";
        }
      } catch (e2) {}
    } catch (e) {}
  }

  var day3MoBound = false;
  function hookDay3Ui() {
    bindDay3Clicks();
    retargetRealFilters();
    ensureChironMarket();
    fillMissingChart();
    if (day3MoBound) return;
    day3MoBound = true;
    var mo = new MutationObserver(function () {
      retargetRealFilters();
      fillMissingChart();
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    setInterval(function () {
      retargetRealFilters();
      ensureChironMarket();
    }, 4000);
  }

  function boot() {
    css();
    wrapDex();
    wrapEcon();
    skipLocalForOnline();
    refreshPrices();
    hookStoryStart();
    hookMenu();
    hookDay3Ui();
    ensureChironMarket();
    watchTicker();
    setInterval(watchTicker, 250);
    setInterval(function () {
      wrapDex();
      wrapEcon();
      refreshPrices();
    }, TICK_MS);
  }

  window.MZ_ECON_LIVE = {
    build: "032d38n",
    network: "testnet",
    networkId: NETWORK_ID_TESTNET,
    resources: RESOURCE_PROFILES,
    dossiers: RESOURCE_DOSSIERS,
    worlds: WORLDS.slice(),
    resourceLabels: RESOURCE_LABEL,
    rlusd: {
      name: "test RLUSD",
      issuer: RLUSD_ISSUER,
      currency: RLUSD_HEX,
      peg: 1,
      note: "Official Ripple testnet stable coin. $1 for play. No real value. Testnet only."
    },
    xrpt: {
      name: "TestXRP",
      native: true,
      issuer: null,
      note: "Display label for real testnet XRP, the ledger's native coin. No issuer address. Free from the official faucet."
    },
    sdt: {
      name: "Stardust (SDT)",
      tradeable: false,
      redeemable: false,
      cashOut: false,
      note: "Free game points issued by the game. Never tradeable. Can not be redeemed or cashed out. Used in the game only."
    }
  };
  window.__mzEconLive = {
    prices: function () { return Object.assign({}, state.prices); },
    src: function () { return state.src; },
    tick: function () { return state.tick; },
    refresh: refreshPrices,
    trade: function (world, side, amt) { return nudge(world, side, amt); },
    showBeat: showBeat,
    trustTx: trustTx,
    guide: GUIDE_HREF,
    profile: profileOf,
    basket: function (world) { return resourceBasket(world || state.focus, Date.now()); },
    payoutMult: payoutMult,
    resourcePayout: resourcePayout,
    dossier: profileMeta,
    showLock: showLockNotice,
    lockCopy: LOCK_COPY,
    retarget: retargetRealFilters,
    worlds: WORLDS.slice()
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
