/* Match page controller. Loaded only by ai-match.html, which is the dev entry.
   Query flags pick the mode. With no soak flag the page waits for the panel. */
(function () {
  "use strict";
  var q = new URLSearchParams(location.search);
  function flag(name, dflt) {
    var v = q.get(name);
    return v == null || v === "" ? dflt : v;
  }
  var prof = MzAi.record.profile();
  try {
    MzAi.guard.configure({
      userSeed: function () { try { return localStorage.getItem("mz.tw.s") || ""; } catch (e) { return ""; } }
    });
  } catch (e) {}

  var pageErrors = [];
  window.addEventListener("error", function (e) { pageErrors.push(String(e.message || e.error || "error")); });
  window.addEventListener("unhandledrejection", function (e) { pageErrors.push(String(e.reason && e.reason.message || e.reason || "rejection")); });

  var canvas = document.getElementById("mz-ai-canvas");
  var panel = document.getElementById("mz-ai-panel");
  var ctx = canvas.getContext("2d");
  canvas.width = prof.w;
  canvas.height = prof.h;

  var held = {};
  window.addEventListener("keydown", function (e) {
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    held[e.code] = true;
    if (e.code === "Space" || e.code.indexOf("Arrow") === 0) e.preventDefault();
  });
  window.addEventListener("keyup", function (e) { held[e.code] = false; });
  window.addEventListener("blur", function () { held = {}; });

  function humanInput() {
    return {
      forward: held.KeyW ? 1 : 0,
      back: held.KeyS ? 1 : 0,
      left: held.KeyA || held.ArrowLeft ? 1 : 0,
      right: held.KeyD || held.ArrowRight ? 1 : 0,
      pitchUp: held.ArrowUp || held.KeyI ? 1 : 0,
      pitchDown: held.ArrowDown || held.KeyK ? 1 : 0,
      boost: held.ShiftLeft || held.ShiftRight ? 1 : 0,
      brake: held.KeyX ? 1 : 0,
      fire: held.KeyF || held.Space ? 1 : 0,
      stickYaw: 0,
      stickPitch: 0
    };
  }

  function el(html) { panel.innerHTML = html; }

  function readForm() {
    function val(id) { var n = document.getElementById(id); return n ? n.value : ""; }
    return {
      mode: val("ai-mode") || "race",
      vs: val("ai-vs") || "ai",
      difficulty: val("ai-diff") || "normal",
      bots: Math.max(2, Math.min(prof.maxBots, parseInt(val("ai-bots"), 10) || 4)),
      seed: parseInt(val("ai-seed"), 10) || (Math.floor(Math.random() * 1e9) >>> 0),
      record: document.getElementById("ai-rec") ? document.getElementById("ai-rec").checked : false
    };
  }

  function formHtml(preset) {
    preset = preset || {};
    var diffs = MzAi.difficulty.list().map(function (d) {
      return '<option' + (d === (preset.difficulty || "normal") ? " selected" : "") + '>' + d + '</option>';
    }).join("");
    return '<h1>AI match</h1>' +
      '<p class="tag">TESTNET</p>' +
      '<label>Mode <select id="ai-mode"><option value="race"' + (preset.mode !== "dogfight" ? " selected" : "") + '>Ring race</option><option value="dogfight"' + (preset.mode === "dogfight" ? " selected" : "") + '>Space dogfight</option></select></label>' +
      '<label>Who <select id="ai-vs"><option value="ai"' + (preset.vs !== "cpu" ? " selected" : "") + '>AI vs AI</option><option value="cpu"' + (preset.vs === "cpu" ? " selected" : "") + '>You vs CPU</option></select></label>' +
      '<label>Difficulty <select id="ai-diff">' + diffs + '</select></label>' +
      '<label>AI pilots <input id="ai-bots" type="number" min="2" max="' + prof.maxBots + '" value="' + (preset.bots || 4) + '"></label>' +
      '<label>Seed <input id="ai-seed" type="number" value="' + (preset.seed || 1) + '"></label>' +
      '<label class="check"><input id="ai-rec" type="checkbox"' + (preset.record ? " checked" : "") + '> Record</label>' +
      '<button type="button" id="ai-go">Start</button>' +
      '<button type="button" id="ai-wallet">Wallet demo</button>' +
      '<p class="hint">WASD fly, arrows or I/K pitch, Shift boost, F or Space fire. Same inputs for every pilot. ' +
      (prof.low ? "Low-end profile: fewer ships, 15 fps capture." : "Capture is 30 fps.") + '</p>' +
      '<pre id="ai-log"></pre>';
  }

  var live = null;

  function stopLive() {
    if (!live) return;
    if (live.raf) cancelAnimationFrame(live.raf);
    live = null;
  }

  function log(text) {
    var n = document.getElementById("ai-log");
    if (n) n.textContent = text;
  }

  function startMatch(opts) {
    stopLive();
    var human = opts.vs === "cpu";
    var match = MzAi.match.createMatch({
      mode: opts.mode,
      seed: opts.seed,
      difficulty: opts.difficulty,
      bots: Math.min(prof.maxBots, opts.bots),
      human: human,
      mix: !!opts.mix,
      fault: opts.fault || null,
      maxTime: opts.maxTime || 120
    });
    var cam = null;
    var recP = null;
    if (opts.record) {
      recP = MzAi.record.start(canvas, prof).catch(function (e) { log("Recording unavailable: " + e.message); return null; });
    }
    var last = performance.now();
    var tWall = 0;
    live = { match: match, raf: 0 };
    function frame(now) {
      if (!live || live.match !== match) return;
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      tWall += dt;
      if (match.harness) {
        match.harness.noteFrame(dt * 1000);
        if (performance.memory) match.harness.noteMemory(performance.memory.usedJSHeapSize);
      }
      match.step(dt, human ? humanInput() : null);
      cam = MzAi.view.smoothCam(cam, match.spectator());
      var view = match.viewState();
      MzAi.view.draw(ctx, view, cam, canvas.width, canvas.height);
      var lead = match.world.leader();
      log(opts.mode + " " + opts.difficulty + " seed " + opts.seed + "\n" +
        (lead ? lead.id + (opts.mode === "race" ? " ring " + lead.ring : " hp " + Math.round(lead.hp)) : "") +
        "\n" + match.t.toFixed(1) + "s" + (match.finished ? "  finished" : ""));
      var cap = opts.seconds || 0;
      if (!match.finished && !(cap && tWall >= cap)) live.raf = requestAnimationFrame(frame);
      else if (opts.onDone) opts.onDone(match, recP);
    }
    MzAi.view.draw(ctx, match.viewState(), match.spectator(), canvas.width, canvas.height);
    live.raf = requestAnimationFrame(frame);
    return match;
  }

  function showWallet(report, err) {
    var text = err ? ("Blocked: " + err.message) : JSON.stringify(report, null, 2);
    log(text);
  }

  function runWallet() {
    try {
      var report = MzAi.wallet.runDemo({ seed: parseInt(flag("seed", "7"), 10) || 7 });
      showWallet(report, null);
      return report;
    } catch (e) {
      showWallet(null, e);
      throw e;
    }
  }

  function bind() {
    var go = document.getElementById("ai-go");
    var wal = document.getElementById("ai-wallet");
    if (go) go.onclick = function () {
      var f = readForm();
      startMatch({
        mode: f.mode, vs: f.vs, difficulty: f.difficulty, bots: f.bots, seed: f.seed, record: f.record,
        onDone: function (match, recP) {
          var res = match.result();
          log(JSON.stringify({ winner: res.winner, ok: res.ok, t: +res.t.toFixed(2), places: res.places, incidents: res.incidents.length }, null, 2));
          if (recP) recP.then(function (rec) {
            if (!rec) return;
            rec.stop().then(function (blob) {
              var a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = "mazzaroth-" + f.mode + "-" + f.seed + ".webm";
              a.textContent = "Download clip";
              a.className = "clip";
              panel.appendChild(a);
            });
          });
        }
      });
    };
    if (wal) wal.onclick = function () {
      try { runWallet(); } catch (e) {}
    };
  }

  function fastOne(mode, seed, fault) {
    var m = MzAi.match.createMatch({
      mode: mode, seed: seed, difficulty: "normal", bots: 4, fault: fault || null, maxTime: 90, rings: 8
    });
    return m.run(90);
  }

  async function runSoak() {
    var n = Math.max(1, Math.min(8, parseInt(flag("n", "3"), 10) || 3));
    var base = parseInt(flag("seed", "42"), 10) || 42;
    var fault = flag("fault", "");
    var incidents = [];
    var summaries = [];
    for (var i = 0; i < n; i++) {
      ["race", "dogfight"].forEach(function (mode) {
        var res = fastOne(mode, (base + i * 997 + (mode === "dogfight" ? 13 : 0)) | 0, i === 0 && mode === "race" ? fault : "");
        summaries.push({ mode: mode, seed: res.seed, ok: res.ok, winner: res.winner, t: +res.t.toFixed(2) });
        res.incidents.forEach(function (inc) { incidents.push(inc); });
      });
    }
    var walletReport = null;
    var walletBlocked = false;
    try { walletReport = MzAi.wallet.runDemo({ seed: base }); } catch (e) { incidents.push({ kind: "wallet-demo-threw", severity: "fail", message: e.message, stack: e.stack }); }
    if (walletReport) {
      var auditor = MzAi.harness.createHarness({ mode: "wallet", seed: base, difficulty: "n/a" });
      auditor.auditReceipt(walletReport.payment);
      auditor.auditReceipt(walletReport.swap);
      auditor.failures().forEach(function (inc) { incidents.push(inc); });
      if (JSON.stringify(walletReport).indexOf(MzAi.guard.SEED_PREFIX) >= 0) {
        incidents.push({ kind: "seed-leaked", severity: "fail", message: "wallet report included an AI seed" });
      }
    }
    try { MzAi.wallet.runDemo({ seed: base, endpoint: "wss://s1.ripple.com", networkId: 0 }); }
    catch (e) { walletBlocked = e.code === "MZ_AI_WALLET_BLOCKED"; }
    if (!walletBlocked) incidents.push({ kind: "wallet-guard-violation", severity: "fail", message: "mainnet demo was not blocked" });

    var clip = "";
    var clipBytes = 0;
    var clipMime = "";
    if (flag("record", fault ? "1" : "1") !== "0") {
      var done = new Promise(function (resolve) {
        startMatch({
          mode: "race",
          vs: "ai",
          difficulty: "normal",
          bots: Math.min(4, prof.maxBots),
          seed: base,
          record: true,
          seconds: fault ? 4 : 10,
          fault: fault || null,
          maxTime: 30,
          onDone: function (match, recP) {
            var res = match.result();
            res.incidents.forEach(function (inc) { incidents.push(inc); });
            summaries.push({ mode: "race-realtime", seed: base, ok: res.ok, winner: res.winner });
            if (!recP) { resolve(); return; }
            recP.then(function (rec) {
              if (!rec) { resolve(); return; }
              clipMime = rec.mime;
              return rec.stop();
            }).then(function (blob) {
              if (!blob) { resolve(); return; }
              clipBytes = blob.size;
              return MzAi.record.blobToBase64(blob);
            }).then(function (b64) { clip = b64 || ""; resolve(); }).catch(function (e) {
              incidents.push({ kind: "record-failed", severity: "fail", message: String(e.message || e) });
              resolve();
            });
          }
        });
      });
      await done;
    }
    pageErrors.forEach(function (msg) {
      incidents.push({ kind: "js-error", severity: "fail", message: msg, mode: "page", seed: base, difficulty: "normal", timestamp: new Date().toISOString(), replay: [] });
    });
    var fails = incidents.filter(function (x) { return !x.severity || x.severity === "fail"; });
    window.__mzAiSoakResult = {
      ok: fails.length === 0,
      matches: summaries.length,
      clip: clip,
      clipBytes: clipBytes,
      clipMime: clipMime,
      pageErrors: pageErrors.slice(),
      summary: {
        wallet: walletReport ? { label: walletReport.label, endpoint: walletReport.endpoint, networkId: walletReport.networkId, payment: walletReport.payment, swap: walletReport.swap } : null,
        matches: summaries,
        incidents: incidents
      }
    };
    log("soak " + (window.__mzAiSoakResult.ok ? "ok" : "FAILED") + "\n" + summaries.map(function (s) { return s.mode + " " + s.winner; }).join("\n"));
  }

  var mzai = flag("mzai", "1");
  el(formHtml({
    mode: mzai === "dogfight" ? "dogfight" : "race",
    vs: flag("vs", "ai"),
    difficulty: flag("diff", "normal"),
    bots: Math.min(prof.maxBots, parseInt(flag("bots", "4"), 10) || 4),
    seed: parseInt(flag("seed", "1"), 10) || 1,
    record: flag("record", "") === "1"
  }));
  bind();

  if (mzai === "soak") {
    runSoak().catch(function (e) {
      pageErrors.push(String(e && e.message || e));
      window.__mzAiSoakResult = { ok: false, matches: 0, clip: "", clipBytes: 0, pageErrors: pageErrors.slice(), summary: { incidents: [{ kind: "soak-crashed", severity: "fail", message: String(e && e.stack || e) }] } };
    });
  } else if (mzai === "wallet") {
    try { runWallet(); } catch (e) {}
  } else if (mzai === "race" || mzai === "dogfight") {
    var auto = readForm();
    auto.mode = mzai;
    auto.record = flag("record", "") === "1";
    auto.mix = flag("mix", "") === "1";
    startMatch(auto);
  }
})();
