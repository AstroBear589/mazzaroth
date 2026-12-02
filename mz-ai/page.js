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
  if (flag("quality", "") === "low") {
    prof.low = true;
    prof.fps = 15;
    prof.w = 854;
    prof.h = 480;
    prof.brainHz = 8;
  } else if (flag("quality", "") === "high") {
    prof.low = false;
    prof.fps = 30;
    prof.w = 1280;
    prof.h = 720;
    prof.brainHz = 12;
  }
  canvas.width = prof.w;
  canvas.height = prof.h;

  var held = {};
  var phoneMode = flag("mzai", "1") === "phone" || flag("mzai", "1") === "platform";
  if (!phoneMode) {
    window.addEventListener("keydown", function (e) {
      var tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      held[e.code] = true;
      if (e.code === "Space" || e.code.indexOf("Arrow") === 0) e.preventDefault();
    });
    window.addEventListener("keyup", function (e) { held[e.code] = false; });
    window.addEventListener("blur", function () { held = {}; });
  }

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
    var fpsFrames = [];
    var fpsLast = performance.now();
    var fpsMatch = MzAi.match.createMatch({ mode: "dogfight", players: 12, seed: base + 5, difficulty: "normal", maxTime: 4 });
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

  function runPhone() {
    var suite = flag("suite", "soak");
    if (suite === "crowd" || suite === "100") suite = "100-player";
    var platform = flag("platform", "iphone");
    if (MzAi.platform.REQUIRED.indexOf(platform) < 0 && platform !== "android") platform = "iphone";
    MzAi.platform.use(platform);
    var orientation = window.innerWidth >= window.innerHeight ? "landscape" : "portrait";
    var ua = navigator.userAgent || "";
    var engine = /Chrome|Chromium/.test(ua) ? "chromium" : "webkit";
    var touchPlatform = platform === "iphone" || platform === "android" || platform === "xaman";
    panel.innerHTML = "<div class=\"tag\">TESTNET</div><div>" + platform + " · " + (prof.low ? "Low" : "High") + " · " + suite + "</div>";
    var keyboard = false;
    window.addEventListener("keydown", function () { keyboard = true; });

    var match = null;
    var story = null;
    var crowd = [];
    var feelReport = null;
    var feelError = "";
    if (suite === "playthrough") {
      story = MzAi.playthrough.create({ seed: 2, difficulty: "hard", touch: true });
    } else if (suite === "100-player") {
      for (var i = 0; i < 100; i++) crowd.push({ x: (i % 10) * 36 - 180, z: Math.floor(i / 10) * 36 - 180 });
    } else if (suite === "multiplayer") {
      match = MzAi.match.createMatch({ mode: "dogfight", bots: 4, difficulty: "hard", seed: 2, touch: true, record: false, maxTime: 30 });
    } else if (suite !== "feel") {
      suite = "soak";
      match = MzAi.match.createMatch({ mode: "race", bots: 2, difficulty: "normal", seed: 1, rings: 6, touch: true, record: false, maxTime: 30 });
    }

    var frames = [];
    var peakHeap = null;
    var follow = 0;
    var followN = 0;
    var drawn = 0;
    var started = 0;
    var last = 0;
    var closed = false;

    function paintCrowd(input) {
      var panX = (input.stickYaw || 0) * 40;
      var panY = (input.stickPitch || 0) * 40;
      ctx.fillStyle = "#05030f";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#F5B800";
      for (var n = 0; n < crowd.length; n++) {
        var px = canvas.width / 2 + (crowd[n].x + panX) * 0.35;
        var py = canvas.height / 2 + (crowd[n].z + panY) * 0.35;
        ctx.fillRect(px, py, 3, 3);
      }
      drawn = crowd.length;
    }

    function trackFollow() {
      follow += MzAi.platform.follow();
      followN++;
    }

    function tick(now) {
      try { tickBody(now); } catch (err) {
        pageErrors.push(String(err && err.stack || err));
        finish();
      }
    }
    function tickBody(now) {
      if (!started) { started = now; last = now; }
      var dt = Math.min(0.05, (now - last) / 1000) || (1 / 60);
      last = now;
      frames.push(now);
      if (match) {
        match.step(dt);
        trackFollow();
        try { MzAi.view.draw(ctx, match.viewState(), { t: match.t }); } catch (e) {}
      } else if (story) {
        story.step(dt);
        trackFollow();
      } else if (crowd.length) {
        var drive = { stickYaw: Math.sin(now / 400) * 0.6, stickPitch: 0.25, fire: false };
        MzAi.platform.drive(drive);
        trackFollow();
        paintCrowd(MzAi.platform.read());
      } else if (suite === "feel") {
        var aim = { stickYaw: 0.45, stickPitch: -0.2, fire: (frames.length % 20) < 8 };
        MzAi.platform.drive(aim);
        trackFollow();
      }
      try {
        var mem = performance.memory && performance.memory.usedJSHeapSize;
        if (mem > 0 && (peakHeap == null || mem > peakHeap)) peakHeap = mem;
      } catch (e) {}
      if (now - started < 1600) requestAnimationFrame(tick);
      else finish();
    }

    function finish() {
      if (closed) return;
      closed = true;
      try { finishBody(); } catch (err) {
        window.__mzAiPhone = { done: true, platform: platform, incidents: [{ id: "phone-crash", kind: "js", severity: "fail", message: String(err && err.stack || err) }], pageErrors: pageErrors.concat([String(err && err.stack || err)]) };
      }
    }
    function finishBody() {
      var gaps = [];
      var stutters = 0;
      for (var g = 1; g < frames.length; g++) {
        var gap = frames[g] - frames[g - 1];
        if (g === 1) continue;
        gaps.push(gap);
        if (gap > 32) stutters++;
      }
      var avg = 0;
      var peakMs = 0;
      for (var a = 0; a < gaps.length; a++) {
        avg += gaps[a];
        if (gaps[a] > peakMs) peakMs = gaps[a];
      }
      avg = gaps.length ? avg / gaps.length : 0;
      try {
        var memNow = performance.memory && performance.memory.usedJSHeapSize;
        if (memNow > 0 && (peakHeap == null || memNow > peakHeap)) peakHeap = memNow;
      } catch (e) {}
      var heap = peakHeap;
      var budget = 1024 * 1024 * 1024;
      var layout = touchPlatform && MzAi.touch.layout ? MzAi.touch.layout() : { issues: [] };
      var selectedQuality = prof.low ? "low" : "high";
      var platformChecks = MzAi.platform.checks(selectedQuality);
      var incidents = [];
      function incident(kind, message) {
        incidents.push({
          id: "phone-" + incidents.length,
          kind: kind,
          severity: "fail",
          message: message,
          mode: suite,
          device: flag("profile", engine),
          orientation: orientation,
          engine: engine,
          emulation: true,
          seed: suite === "multiplayer" ? 2 : 1,
          replay: null
        });
      }
      if (touchPlatform) layout.issues.forEach(function (msg) { incident("touch-layout", msg); });
      if (touchPlatform && keyboard) incident("touch-control", "a keyboard event arrived; this profile drives the on-screen controls");
      if ((platform === "xbox" || platform === "playstation") && keyboard) incident("gamepad", "a keyboard event arrived; this profile drives the virtual gamepad");
      if (platform === "pc" && !keyboard) incident("keyboard", "the PC profile did not send a key");
      if (touchPlatform && MzAi.touch.events() < 1) incident("touch-control", "the on-screen controls received no input");
      if (followN && follow / followN > 0.35) incident("input", "the platform input did not follow the AI");
      if (flag("quality", "") === "low" && !prof.low) incident("quality", "Low quality was not selected");
      if (flag("quality", "") === "high" && prof.low) incident("quality", "High quality was not selected");
      Object.keys(platformChecks).forEach(function (name) {
        if (platformChecks[name].status === "fail") incident(name, name + " check failed");
      });
      if ((platform === "iphone" || platform === "android" || platform === "xaman") && heap != null && heap > budget) incident("memory", "peak heap " + heap + " is over the 1 GB budget");
      var xapp = null;
      if (platform === "xaman" && MzAi.xapp && MzAi.xapp.run) {
        xapp = MzAi.xapp.run(selectedQuality);
        if (xapp.ultraPack && xapp.ultraPack.loaded) incident("ultra", "the xApp loaded the heavy Ultra pack");
        if (xapp.layout && xapp.layout.status === "fail") incident("xapp-layout", "a control sits outside the xApp safe area");
        (xapp.flows || []).forEach(function (flow) {
          if (flow.status === "fail") incident("xapp-" + flow.id, flow.reason || flow.id);
        });
        if (xapp.mainnetOpened) incident("wallet", "a mainnet sign request was opened");
      }
      if (avg > 50) incident("stutter", "average frame " + avg.toFixed(1) + "ms");
      if (frames.length < 8) incident("stutter", "only " + frames.length + " frames were drawn");
      if (suite === "100-player" && drawn !== 100) incident("render", "rendered " + drawn + " of 100 players");
      if (suite === "feel" && !feelReport) incident("feel", feelError || "feel report was not produced");
      pageErrors.forEach(function (msg) { incident("js", msg); });
      var storyResult = story ? story.result() : null;
      if (storyResult && storyResult.incidents) {
        storyResult.incidents.forEach(function (inc) {
          if (inc.severity === "fail") incident(inc.kind || "story", inc.message || inc.kind || "playthrough incident");
        });
      }
      window.__mzAiPhone = {
        done: true,
        emulation: true,
        emulationNote: "Playwright emulation, virtual gamepads, and the mocked Xaman xApp are not real hardware. Real Xaman signing cannot be automated. It needs the user's phone and approval. A spot check on a real iPhone, a real Xbox pad, a real PlayStation pad, and a real Xaman app is still recommended.",
        platform: platform,
        secondary: platform === "android",
        profile: flag("profile", ""),
        suite: suite,
        orientation: orientation,
        viewport: { w: window.innerWidth, h: window.innerHeight },
        dpr: window.devicePixelRatio || 1,
        engine: engine,
        quality: selectedQuality,
        qualityDefaultUntouched: true,
        canvas: { w: canvas.width, h: canvas.height },
        ultra: platform === "xaman" ? "not-loaded" : "not-in-build",
        xapp: xapp,
        input: MzAi.platform.inputName(),
        keyboard: keyboard,
        checks: platformChecks,
        fps: avg ? Math.round(1000 / avg) : 0,
        avgMs: Math.round(avg * 10) / 10,
        spikes: stutters,
        peakMs: Math.round(peakMs * 10) / 10,
        stutters: stutters,
        frames: frames.length,
        heap: heap,
        peakHeap: heap,
        heapBudget: budget,
        memoryStatus: heap == null ? "not-exposed" : (heap > budget ? "fail" : "pass"),
        layout: layout,
        touchEvents: MzAi.touch.events(),
        follow: followN ? follow / followN : 0,
        feel: feelReport ? feelReport.summary : null,
        crowd: drawn,
        liveSocket: "not-opened",
        story: storyResult ? { done: storyResult.done.length, left: storyResult.left, ok: storyResult.ok } : null,
        incidents: incidents,
        pageErrors: pageErrors.slice()
      };
    }

    if (suite === "feel") {
      fetch("tests/feel/targets.json").then(function (r) {
        if (!r.ok) throw new Error("targets " + r.status);
        return r.json();
      }).then(function (targets) {
        feelReport = MzAi.feel.run(targets);
        requestAnimationFrame(tick);
      }).catch(function (e) {
        feelError = String(e && e.message || e);
        requestAnimationFrame(tick);
      });
    } else {
      requestAnimationFrame(tick);
    }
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

  if (mzai === "phone" || mzai === "platform") {
    runPhone();
  } else if (mzai === "feel") {
    runFeel();
  } else if (mzai === "soak") {
    runSoak().catch(function (e) {
      pageErrors.push(String(e && e.message || e));
      window.__mzAiSoakResult = { ok: false, matches: 0, clip: "", clipBytes: 0, pageErrors: pageErrors.slice(), summary: { incidents: [{ kind: "soak-crashed", severity: "fail", message: String(e && e.stack || e) }] } };
    });
  } else if (mzai === "wallet") {
    try { runWallet(); } catch (e) {}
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
