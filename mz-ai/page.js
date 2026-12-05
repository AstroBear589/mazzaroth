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
      format: val("ai-format") || "ffa",
      vs: val("ai-vs") || "ai",
      difficulty: val("ai-diff") || "normal",
      bots: Math.max(2, Math.min(12, parseInt(val("ai-bots"), 10) || 4)),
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
      '<label>Mode <select id="ai-mode"><option value="race">Ring race</option><option value="dogfight">Space dogfight</option><option value="melee">On-foot fight</option></select></label>' +
      '<label>Field <select id="ai-format"><option value="ffa">Free-for-all</option><option value="teams2">2 teams of 6</option><option value="teams3">3 teams of 4</option></select></label>' +
      '<label>Who <select id="ai-vs"><option value="ai"' + (preset.vs !== "cpu" ? " selected" : "") + '>AI vs AI</option><option value="cpu"' + (preset.vs === "cpu" ? " selected" : "") + '>You vs CPU</option></select></label>' +
      '<label>Difficulty <select id="ai-diff">' + diffs + '</select></label>' +
      '<label>Players <input id="ai-bots" type="number" min="2" max="12" value="' + (preset.bots || 4) + '"></label>' +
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
      format: opts.format || "ffa",
      seed: opts.seed,
      difficulty: opts.difficulty,
      bots: Math.min(12, opts.bots || 4),
      players: opts.players,
      human: human,
      guardian: !!opts.guardian,
      friendlyFire: !!opts.friendlyFire,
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
      publishResult(match, false);
      var lead = match.world.leader();
      log(opts.mode + " " + opts.difficulty + " seed " + opts.seed + "\n" +
        (lead ? lead.id + (opts.mode === "race" ? " ring " + lead.ring : " hp " + Math.round(lead.hp)) : "") +
        "\n" + match.t.toFixed(1) + "s" + (match.finished ? "  finished" : ""));
      var cap = opts.seconds || 0;
      if (!match.finished && !(cap && tWall >= cap)) live.raf = requestAnimationFrame(frame);
      else {
        publishResult(match, true);
        if (opts.onDone) opts.onDone(match, recP);
      }
    }
    MzAi.view.draw(ctx, match.viewState(), match.spectator(), canvas.width, canvas.height);
    live.raf = requestAnimationFrame(frame);
    return match;
  }

  function showWallet(report, err) {
    var text = err ? ("Blocked: " + err.message) : JSON.stringify(report, null, 2);
    log(text);
  }

  function paintWallet(report, err) {
    var canvas = document.getElementById("mz-ai-canvas");
    if (!canvas || !MzAi.wallet.draw) return;
    MzAi.wallet.draw(canvas.getContext("2d"), canvas.width, canvas.height, report, err);
  }

  function runWallet(opts) {
    paintWallet({ phase: "funding" }, null);
    var canvas = document.getElementById("mz-ai-canvas");
    var recP = MzAi.record.start(canvas, { fps: 15 }).catch(function () { return null; });
    return MzAi.wallet.runLive({ confirmed: !!(opts && opts.confirmed) }).then(function (report) {
      paintWallet(report, null);
      showWallet(report, null);
      window.__mzAiWallet = report;
      window.__mzAiResult = { mode: "wallet", done: true, completed: true, result: report, incidents: [] };
      return recP.then(function (rec) {
        if (!rec) return report;
        return new Promise(function (resolve) { setTimeout(resolve, 900); }).then(function () {
          return rec.stop();
        }).then(function (blob) {
          return MzAi.record.blobToBase64(blob);
        }).then(function (b64) {
          report.clip = b64;
          window.__mzAiWallet = report;
          return report;
        });
      });
    }).catch(function (e) {
      paintWallet(null, e);
      showWallet(null, e);
      var detail = MzAi.wallet.failureDetail(e);
      window.__mzAiWallet = {
        ok: false,
        error: detail.message,
        name: detail.name,
        code: detail.code,
        cause: detail.cause,
        endpoint: detail.endpoint,
        violations: detail.violations,
        sockets: detail.sockets
      };
      window.__mzAiResult = { mode: "wallet", done: true, completed: false, result: null, incidents: [incident("wallet-demo-threw", "fail", e.message, { mode: "wallet", stack: e.stack })] };
      throw e;
    });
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
      if (typeof window.confirm !== "function") return;
      if (!window.confirm("Fund two AI wallets from the XRPL Testnet faucet and broadcast a payment and an issued-currency transfer? Testnet only. Nothing is sent until you confirm.")) return;
      MzAi.wallet.arm();
      runWallet({ confirmed: true }).catch(function () {});
    };
  }

  function fastOne(mode, seed, fault, difficulty, bots) {
    var limit = mode === "race" ? 170 : 80;
    var m = MzAi.match.createMatch({
      mode: mode,
      seed: seed,
      difficulty: difficulty || "normal",
      bots: bots || 4,
      fault: fault || null,
      maxTime: limit,
      rings: 6
    });
    return m.run(limit);
  }

  function incident(kind, severity, message, extra) {
    extra = extra || {};
    var err = new Error(message);
    return {
      id: "bug-" + (extra.mode || "soak") + "-" + (extra.seed == null ? 0 : extra.seed) + "-" + kind,
      kind: kind,
      severity: severity || "fail",
      mode: extra.mode || "",
      seed: extra.seed == null ? 0 : extra.seed,
      difficulty: extra.difficulty || "",
      timestamp: new Date().toISOString(),
      message: message,
      stack: extra.stack || err.stack || "",
      craftId: extra.craftId || "",
      gameState: extra.gameState || null,
      replay: extra.replay || [],
      recording: extra.recording || null
    };
  }

  function publishResult(match, done) {
    var res = match.result();
    window.__mzAiResult = {
      mode: res.mode,
      done: !!done,
      completed: !!res.completed,
      timedOut: !!res.timedOut,
      result: res,
      incidents: res.incidents || []
    };
  }

  async function runSoak() {
    var n = Math.max(1, Math.min(8, parseInt(flag("n", "3"), 10) || 3));
    var base = parseInt(flag("seed", "42"), 10) || 42;
    var fault = flag("fault", "");
    var incidents = [];
    var summaries = [];
    function keep(res, mode, diff, bots, faultName) {
      summaries.push({
        mode: mode, seed: res.seed, difficulty: diff, bots: bots,
        ok: res.ok, completed: !!res.completed, timedOut: !!res.timedOut,
        winner: res.winner, t: +res.t.toFixed(2)
      });
      res.incidents.forEach(function (inc) { incidents.push(inc); });
      if (!faultName && !res.completed) {
        incidents.push(incident("no-finish", "fail", mode + " " + diff + " with " + bots + " pilots did not finish", {
          mode: mode, seed: res.seed, difficulty: diff
        }));
      }
    }
    if (fault) {
      keep(fastOne("race", base, fault, "normal", 4), "race", "normal", 4, fault);
    } else {
      ["easy", "normal", "hard", "legendary"].forEach(function (diff, di) {
        [2, 4].forEach(function (bots) {
          keep(fastOne("race", base + di * 19 + bots, "", diff, bots), "race", diff, bots, "");
        });
      });
      keep(fastOne("dogfight", 2, "", "hard", 4), "dogfight", "hard", 4, "");
      keep(fastOne("dogfight", 3, "", "legendary", 4), "dogfight", "legendary", 4, "");
    }
    var walletReport = null;
    var walletBlocked = false;
    try { walletReport = MzAi.wallet.runDemo({ seed: base }); } catch (e) { incidents.push(incident("wallet-demo-threw", "fail", e.message, { mode: "wallet", seed: base, stack: e.stack })); }
    if (walletReport) {
      var auditor = MzAi.harness.createHarness({ mode: "wallet", seed: base, difficulty: "n/a" });
      auditor.auditReceipt(walletReport.payment);
      auditor.auditReceipt(walletReport.swap);
      auditor.failures().forEach(function (inc) { incidents.push(inc); });
      if (JSON.stringify(walletReport).indexOf(MzAi.guard.SEED_PREFIX) >= 0) {
        incidents.push(incident("seed-leaked", "fail", "wallet report included an AI seed", { mode: "wallet", seed: base }));
      }
    }
    try { MzAi.wallet.runDemo({ seed: base, endpoint: "wss://s1.ripple.com", networkId: 0 }); }
    catch (e) { walletBlocked = e.code === "MZ_AI_WALLET_BLOCKED"; }
    if (!walletBlocked) incidents.push(incident("wallet-guard-violation", "fail", "mainnet demo was not blocked", { mode: "wallet", seed: base }));

    var clip = "";
    var clipBytes = 0;
    var clipMime = "";
    if (flag("record", "1") !== "0") {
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
            summaries.push({ mode: "race-realtime", seed: base, ok: res.ok, completed: !!res.completed, timedOut: !!res.timedOut, winner: res.winner });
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
              incidents.push(incident("record-failed", "fail", String(e.message || e), { mode: "race", seed: base, stack: e.stack }));
              resolve();
            });
          }
        });
      });
      await done;
    }
    pageErrors.forEach(function (msg) {
      incidents.push(incident("js-error", "fail", msg, { mode: "page", seed: base, difficulty: "normal" }));
    });
    if (clipBytes > 0) {
      var clipName = fault ? "fault-clip" : "soak-clip";
      incidents.forEach(function (inc) { if (!inc.recording) inc.recording = clipName; });
    }
    var fpsFrames = [];
    var fpsLast = performance.now();
    var fpsMatch = MzAi.match.createMatch({ mode: "dogfight", players: 10, seed: base + 5, difficulty: "normal", maxTime: 4 });
    await new Promise(function (resolve) {
      function tick(now) {
        var dt = Math.min(0.05, (now - fpsLast) / 1000 || 0.016);
        fpsLast = now;
        fpsFrames.push(dt * 1000);
        if (fpsMatch.harness) fpsMatch.harness.noteFrame(dt * 1000);
        fpsMatch.step(dt, null);
        MzAi.view.draw(ctx, fpsMatch.viewState(), fpsMatch.spectator(), canvas.width, canvas.height);
        if (fpsMatch.t < 3.5 && fpsFrames.length < 240) requestAnimationFrame(tick);
        else resolve();
      }
      requestAnimationFrame(tick);
    });
    var fpsSum = 0;
    for (var fi = 0; fi < fpsFrames.length; fi++) fpsSum += fpsFrames[fi];
    var fpsAvg = fpsSum / (fpsFrames.length || 1);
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
        incidents: incidents,
        fps12: { samples: fpsFrames.length, avgMs: +fpsAvg.toFixed(2), fps: +(1000 / fpsAvg).toFixed(1), lowProfile: !!prof.low, brainHz: prof.brainHz }
      }
    };
    log("soak " + (window.__mzAiSoakResult.ok ? "ok" : "FAILED") + "\n" + summaries.map(function (s) { return s.mode + " " + s.winner; }).join("\n"));
  }

  function runStory() {
    var pt = MzAi.playthrough.create({ seed: parseInt(flag("seed", "7"), 10) || 7, scale: 0.05, difficulty: "hard" });
    var res = pt.run(240);
    window.__mzAiStory = {
      done: res.done, metBearable: res.metBearable, metYanuwn: res.metYanuwn,
      yanuwnLocked: res.yanuwnLocked, loadout: res.loadout, left: res.left, ok: res.ok
    };
    window.__mzAiResult = { mode: "story", done: true, completed: !!res.ok, result: window.__mzAiStory, incidents: [] };
    log(JSON.stringify(window.__mzAiStory, null, 2));
    if (!res.metYanuwn || flag("record", "") !== "1") return;
    var trail = res.trail || [];
    if (trail.length < 2) return;
    MzAi.record.start(canvas, prof).then(function (rec) {
      var i = 0;
      var cam = null;
      function frame() {
        var p = trail[Math.min(trail.length - 1, i)];
        var craft = pt.craft;
        craft.pos = p;
        cam = MzAi.view.smoothCam(cam, { eye: { x: p.x - 40, y: p.y + 30, z: p.z + 50 }, look: p, fov: Math.PI / 3 });
        MzAi.view.draw(ctx, {
          mode: "story", difficulty: "hard", seed: 7, banner: "TESTNET",
          crafts: [craft], loadouts: [craft.loadout], shots: [], rings: [], finished: i > trail.length - 2
        }, cam, canvas.width, canvas.height);
        ctx.fillStyle = "#F5B800";
        ctx.font = "700 14px system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("ONE YANUWN RECORDING", 12, 28);
        i += Math.max(1, Math.floor(trail.length / 180));
        if (i < trail.length + 20) requestAnimationFrame(frame);
        else rec.stop().then(function (blob) {
          return MzAi.record.blobToBase64(blob);
        }).then(function (b64) {
          var note = pt.finishRecording("yanuwn-once");
          window.__mzAiYanuwnOnce = { found: true, bytes: blobSize(b64), clip: b64, lock: note };
        });
      }
      requestAnimationFrame(frame);
    }).catch(function (e) { log(String(e.message || e)); });
  }
  function blobSize(b64) { return Math.floor((b64.length * 3) / 4); }

  var FEEL_CLIPS = [
    "melee.lightStartupFrames",
    "melee.dodgeInvulnFrames",
    "ship.yawDegPerSec",
    "ship.inputResponseMs",
    "flight.cameraLagMs",
    "shoot.adsTimeMs",
    "pad.rumbleStrength"
  ];

  function recordFeelClips(report) {
    var canvas = document.getElementById("mz-ai-canvas");
    var ctx = canvas.getContext("2d");
    var clips = [];
    var i = 0;
    function next() {
      if (i >= FEEL_CLIPS.length) {
        window.__mzAiFeelClips = clips;
        return;
      }
      var id = FEEL_CLIPS[i++];
      var row = null;
      for (var r = 0; r < report.rows.length; r++) if (report.rows[r].id === id) row = report.rows[r];
      if (!row) return next();
      MzAi.record.start(canvas, { fps: 15 }).then(function (rec) {
        var frame = 0;
        function tick() {
          MzAi.feel.draw(ctx, canvas.width, canvas.height, row, frame);
          frame++;
          if (frame < 24) requestAnimationFrame(tick);
          else rec.stop().then(function (blob) {
            return MzAi.record.blobToBase64(blob);
          }).then(function (b64) {
            clips.push({ id: id, bytes: blobSize(b64), mime: rec.mime, clip: b64 });
            next();
          });
        }
        requestAnimationFrame(tick);
      }).catch(function (e) {
        clips.push({ id: id, error: String(e && e.message || e) });
        next();
      });
    }
    next();
  }

  function runFeel() {
    fetch("tests/feel/targets.json").then(function (r) {
      if (!r.ok) throw new Error("targets " + r.status);
      return r.json();
    }).then(function (targets) {
      var report = MzAi.feel.run(targets);
      window.__mzAiFeel = report;
      log(JSON.stringify({ summary: report.summary, heap: report.performance.heapStatus, peakMs: report.performance.peakMs }, null, 2));
      if (flag("record", "") === "1") recordFeelClips(report);
    }).catch(function (e) {
      pageErrors.push(String(e && e.message || e));
      window.__mzAiFeel = { ok: false, error: String(e && e.message || e) };
    });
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

  if (mzai === "feel") {
    runFeel();
  } else if (mzai === "soak") {
    runSoak().catch(function (e) {
      pageErrors.push(String(e && e.message || e));
      window.__mzAiSoakResult = { ok: false, matches: 0, clip: "", clipBytes: 0, pageErrors: pageErrors.slice(), summary: { incidents: [{ kind: "soak-crashed", severity: "fail", message: String(e && e.stack || e) }] } };
    });
  } else if (mzai === "wallet") {
    paintWallet(null, null);
    log("Idle. Press Wallet demo and confirm before any Testnet faucet, signing, or submit.");
  } else if (mzai === "story") {
    runStory();
  } else if (mzai === "tournament") {
    var table = MzAi.tournament.create({
      seed: parseInt(flag("seed", "3"), 10) || 3,
      players: Math.max(2, Math.min(12, parseInt(flag("players", "4"), 10) || 4)),
      kind: flag("kind", "single"),
      mode: flag("mode", "dogfight"),
      difficulty: flag("diff", "hard"),
      maxTime: 8
    });
    log(JSON.stringify(table, null, 2));
    window.__mzAiBracket = table;
    window.__mzAiResult = { mode: "tournament", done: true, completed: !!table.champion || !!table.winner, result: table, incidents: [] };
  } else if (mzai === "race" || mzai === "dogfight" || mzai === "melee") {
    var auto = readForm();
    auto.mode = mzai;
    auto.format = flag("format", "ffa");
    if (auto.format !== "ffa") auto.bots = 12;
    auto.guardian = flag("guardian", "") === "1";
    auto.record = flag("record", "") === "1";
    auto.mix = flag("mix", "") === "1";
    startMatch(auto);
  }
})();
