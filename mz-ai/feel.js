/* Feel measurements. This file is not loaded by the normal game.
   It only runs from ?mzai=feel or from npm run test:feel.
   It reads the ship and foot steps that already exist. It does not write new tuning.
   Camera numbers below are the ease rates already in the ship loop (chase 5, fov 2.5).
   They are copied here so the suite can time them. They are not new values. */
(function (root) {
  "use strict";
  var Phys = (typeof require === "function" && typeof module === "object") ? require("./physics.js") : root.MzAi.physics;
  var Melee = (typeof require === "function" && typeof module === "object") ? require("./modes/melee.js") : root.MzAi.melee;
  var Match = (typeof require === "function" && typeof module === "object") ? require("./match.js") : root.MzAi.match;
  var fs = (typeof require === "function" && typeof module === "object") ? require("fs") : null;
  var path = (typeof require === "function" && typeof module === "object") ? require("path") : null;

  var FPS = 60;
  var DT = 1 / FPS;
  var CHASE_EASE = 5;
  var FOV_EASE = 2.5;
  var REPEATS = 48;

  function loadTargets(extra) {
    if (extra) return extra;
    if (fs && path) {
      var file = path.join(__dirname, "..", "tests", "feel", "targets.json");
      return JSON.parse(fs.readFileSync(file, "utf8"));
    }
    if (root.__MZ_FEEL_TARGETS) return root.__MZ_FEEL_TARGETS;
    throw new Error("Feel targets are not loaded");
  }

  function wrap(d) {
    if (d > Math.PI) return d - Math.PI * 2;
    if (d < -Math.PI) return d + Math.PI * 2;
    return d;
  }

  function mean(xs) {
    var s = 0;
    for (var i = 0; i < xs.length; i++) s += xs[i];
    return xs.length ? s / xs.length : 0;
  }

  function yawRate(stick) {
    var rates = [];
    var series = null;
    for (var n = 0; n < REPEATS; n++) {
      var c = Phys.createCraft({ pos: { x: 0, y: 90, z: 0 }, yaw: 0, vel: { x: 0, y: 0, z: -30 } });
      var input = Phys.blankInput();
      input.forward = 1;
      input.stickYaw = stick;
      var prevYaw = c.yaw;
      var yawSeries = [];
      for (var i = 0; i < 180; i++) {
        Phys.integrateShip(c, input, DT, { floorY: 9 });
        yawSeries.push(Math.abs(wrap(c.yaw - prevYaw)) / DT * 180 / Math.PI);
        prevYaw = c.yaw;
      }
      rates.push(mean(yawSeries.slice(-30)));
      series = yawSeries;
    }
    var yaw = mean(rates);
    var frames = series.length;
    var half = yaw * 0.5;
    for (var k = 0; k < series.length; k++) if (series[k] >= half) { frames = k + 1; break; }
    return { yaw: yaw, responseFrames: frames, responseMs: frames * (1000 / FPS) };
  }

  function pitchRate() {
    var rates = [];
    for (var n = 0; n < REPEATS; n++) {
      var c = Phys.createCraft({ pos: { x: 0, y: 90, z: 0 }, yaw: 0, vel: { x: 0, y: 0, z: -30 } });
      var input = Phys.blankInput();
      input.forward = 1;
      input.stickPitch = -1;
      var prev = c.pitch;
      var series = [];
      for (var i = 0; i < 90; i++) {
        Phys.integrateShip(c, input, DT, { floorY: 9 });
        if (i > 24 && Math.abs(c.pitch) < 0.55) series.push(Math.abs(c.pitch - prev) / DT * 180 / Math.PI);
        prev = c.pitch;
      }
      if (series.length) rates.push(mean(series));
    }
    return rates.length ? mean(rates) : 0;
  }

  function deadzone() {
    function moved(stick) {
      var c = Phys.createCraft({ pos: { x: 0, y: 90, z: 0 }, yaw: 0, vel: { x: 0, y: 0, z: -20 } });
      var input = Phys.blankInput();
      input.stickYaw = stick;
      input.stickPitch = 0;
      var y0 = c.yaw;
      for (var i = 0; i < 20; i++) Phys.integrateShip(c, input, DT, { floorY: 9 });
      return Math.abs(wrap(c.yaw - y0));
    }
    var lo = 0;
    var hi = 0.2;
    for (var s = 0; s <= 20; s++) {
      var stick = s / 100;
      if (moved(stick) < 0.002) lo = stick;
      else { hi = stick; break; }
    }
    return { holdsStillUntil: lo, firstResponse: hi };
  }

  function dodgeFrames() {
    var counts = [];
    for (var n = 0; n < REPEATS; n++) {
      var c = Phys.createCraft({ pos: { x: 0, y: 0, z: 0 }, yaw: 0 });
      var on = Phys.blankInput();
      on.roll = 1;
      on.forward = 1;
      var off = Phys.blankInput();
      off.forward = 1;
      var frames = 0;
      Phys.integrateFoot(c, on, DT, { floorY: 0 });
      if (c.iframe > 0) frames++;
      for (var i = 0; i < 60; i++) {
        Phys.integrateFoot(c, off, DT, { floorY: 0 });
        if (c.iframe > 0) frames++;
        else break;
      }
      counts.push(frames);
    }
    return mean(counts);
  }

  function swingGapFrames() {
    var gaps = [];
    for (var n = 0; n < 20; n++) {
      var world = Melee.create({ n: 2, names: ["A", "B"] });
      world.crafts[0].pos = { x: 0, y: 0, z: 0 };
      world.crafts[0].yaw = 0;
      world.crafts[1].pos = { x: 0, y: 0, z: -1.2 };
      var attack = Phys.blankInput();
      attack.attack = 1;
      attack.forward = 1;
      var idle = Phys.blankInput();
      var swings = [];
      for (var i = 0; i < 90; i++) {
        var before = world.stats.swings;
        world.after(DT, [attack, idle]);
        if (world.stats.swings > before) swings.push(i);
      }
      if (swings.length >= 2) gaps.push(swings[1] - swings[0]);
    }
    return gaps.length ? mean(gaps) : null;
  }

  function lightStartupFrames() {
    var starts = [];
    for (var n = 0; n < REPEATS; n++) {
      var world = Melee.create({ n: 2, names: ["A", "B"] });
      world.crafts[0].pos = { x: 0, y: 0, z: 0 };
      world.crafts[0].yaw = 0;
      world.crafts[1].pos = { x: 0, y: 0, z: -1.2 };
      var attack = Phys.blankInput();
      attack.attack = 1;
      var idle = Phys.blankInput();
      var hp = world.crafts[1].hp;
      var frame = null;
      for (var i = 0; i < 30; i++) {
        world.after(DT, [attack, idle]);
        if (world.crafts[1].hp < hp) { frame = i + 1; break; }
      }
      if (frame != null) starts.push(frame);
    }
    return starts.length ? mean(starts) : null;
  }

  function easeFrames(rate) {
    var left = 1;
    var frames = 0;
    for (var i = 0; i < 300; i++) {
      left += (0 - left) * (1 - Math.exp(-DT * rate));
      frames++;
      if (left < 0.37) break;
    }
    return frames;
  }

  function halfStickRatio(fullYaw) {
    var half = yawRate(0.5);
    if (!(fullYaw > 0)) return null;
    return half.yaw / fullYaw;
  }

  function performancePass() {
    var samples = [];
    var peak = 0;
    var spikes = 0;
    var match = Match.createMatch({
      mode: "dogfight",
      players: 4,
      seed: 7,
      difficulty: "normal",
      maxTime: 3,
      harness: false
    });
    var heap0 = 0;
    var heap1 = 0;
    if (typeof process !== "undefined" && process.memoryUsage) heap0 = process.memoryUsage().heapUsed;
    for (var i = 0; i < 180; i++) {
      var t0 = typeof process !== "undefined" && process.hrtime ? process.hrtime.bigint() : 0n;
      match.step(DT, null);
      var ms = 0;
      if (t0) ms = Number(process.hrtime.bigint() - t0) / 1e6;
      samples.push(ms);
      if (ms > peak) peak = ms;
      if (ms > 32) spikes++;
    }
    if (typeof process !== "undefined" && process.memoryUsage) heap1 = process.memoryUsage().heapUsed;
    return {
      frames: samples.length,
      avgMs: mean(samples),
      peakMs: peak,
      spikesOver32Ms: spikes,
      heapBefore: heap0,
      heapAfter: heap1,
      heapBudgetBytes: 1073741824
    };
  }

  function judge(measured, spec) {
    if (!spec || spec.source === "placeholder" || spec.value == null) {
      return { status: "needs-target", measured: measured, target: spec ? spec.value : null };
    }
    if (measured == null) {
      return { status: "not-in-build", measured: null, target: spec.value };
    }
    var tol = spec.tolerance || {};
    var diff = measured - spec.value;
    var ok = tol.pct != null
      ? Math.abs(diff) <= Math.abs(spec.value) * tol.pct
      : Math.abs(diff) <= (tol.abs != null ? tol.abs : 0);
    return { status: ok ? "pass" : "fail", measured: measured, target: spec.value, diff: diff, tolerance: tol };
  }

  function row(id, measured, targets, note, absent) {
    var spec = targets.mechanics[id];
    if (absent) {
      return {
        id: id,
        status: "not-in-build",
        measured: null,
        target: spec ? spec.value : null,
        unit: spec ? spec.unit : "",
        diff: null,
        tolerance: spec ? spec.tolerance : null,
        source: spec ? spec.source : "placeholder",
        reference: spec ? spec.reference : "",
        citation: spec ? spec.citation : "",
        note: note || ""
      };
    }
    var judged = judge(measured, spec);
    return {
      id: id,
      status: judged.status,
      measured: judged.measured,
      target: spec ? spec.value : null,
      unit: spec ? spec.unit : "",
      diff: judged.diff == null ? null : +judged.diff.toFixed(3),
      tolerance: spec ? spec.tolerance : null,
      source: spec ? spec.source : "placeholder",
      reference: spec ? spec.reference : "",
      citation: spec ? spec.citation : "",
      note: note || ""
    };
  }

  function buildReport(targets) {
    var ship = yawRate(1);
    var pitch = pitchRate();
    var zone = deadzone();
    var perf = performancePass();
    var startup = lightStartupFrames();
    var gap = swingGapFrames();
    var dodge = dodgeFrames();
    var cam = easeFrames(CHASE_EASE);
    var fov = easeFrames(FOV_EASE);
    var ratio = halfStickRatio(ship.yaw);
    var rows = [
      row("melee.lightStartupFrames", startup, targets, "Frames from the attack button to the first hit, dummy already in reach."),
      row("melee.lightActiveFrames", null, targets, "This step has no separate active-frame window.", true),
      row("melee.lightRecoveryFrames", null, targets, "There is no recovery window separate from the swing cooldown. The swing gap is in observed.swingGapFrames.", true),
      row("melee.cancelWindowFrames", null, targets, "No cancel window is implemented.", true),
      row("melee.hitAdvantageFrames", null, targets, "Hit advantage is not tracked.", true),
      row("melee.blockAdvantageFrames", null, targets, "Block advantage is not tracked.", true),
      row("melee.comboWindowFrames", null, targets, "No sourced combo window, and no separate link window to measure.", true),
      row("melee.hitstopLightFrames", 0, targets, "Hits do not freeze the clock."),
      row("melee.hitstopHeavyFrames", 0, targets, "Hits do not freeze the clock."),
      row("melee.dodgeInvulnFrames", dodge, targets, "Roll invulnerability, counted at 60 fps."),
      row("melee.finisherFrames", null, targets, "No finisher move.", true),
      row("melee.staggerFrames", null, targets, "No stagger state.", true),
      row("boss.telegraphMs", null, targets, "No boss telegraph in this harness.", true),
      row("boss.punishWindowMs", null, targets, "No boss punish window in this harness.", true),
      row("melee.lockOnDistance", null, targets, "No lock-on camera.", true),
      row("melee.dashSpeed", null, targets, "No lock-on dash.", true),
      row("shoot.adsTimeMs", null, targets, "No aim-down-sights state.", true),
      row("shoot.aimAssistStrength", null, targets, "No aim assist.", true),
      row("shoot.aimAssistRadius", null, targets, "No aim assist.", true),
      row("shoot.recoilPattern", null, targets, "No recoil pattern.", true),
      row("ship.inputResponseMs", +ship.responseMs.toFixed(1), targets, "Frames until yaw rate reaches half of its settled value, times 1000/60."),
      row("ship.pitchDegPerSec", +pitch.toFixed(2), targets, "Pitch rate at full stick after the ease settles and before the soft stop near the pitch limit."),
      row("ship.yawDegPerSec", +ship.yaw.toFixed(2), targets, "Steady yaw rate at full stick. Sign is absolute."),
      row("ship.rollDegPerSec", null, targets, "Bank is visual. There is no separate roll-rate control to time.", true),
      row("flight.cameraLagMs", +(cam * (1000 / FPS)).toFixed(1), targets, "Time for the existing chase ease (rate 5) to close 63 percent of an offset."),
      row("flight.fovChangeMs", +(fov * (1000 / FPS)).toFixed(1), targets, "Time for the existing fov ease (rate 2.5) to close 63 percent."),
      row("race.stickDeadzone", +zone.holdsStillUntil.toFixed(2), targets, "Largest stick magnitude that does not yaw the shared ship step. A stick has to be greater than 0.05 before it replaces the keys."),
      row("race.stickResponseRatio", ratio == null ? null : +ratio.toFixed(3), targets, "Yaw rate at half stick divided by yaw rate at full stick."),
      row("pad.rumbleStrength", null, targets, "The harness does not call dual rumble. Adaptive triggers are not available in a browser.", true),
      row("pad.rumbleDurationMs", null, targets, "No rumble events were emitted.", true),
      row("pet.followDistance", null, targets, "Pet follow is not in this harness.", true),
      row("explore.promptDistance", null, targets, "Exploration prompts are not in this harness.", true)
    ];
    var summary = { pass: 0, fail: 0, needsTarget: 0, notInBuild: 0 };
    rows.forEach(function (r) {
      if (r.status === "pass") summary.pass++;
      else if (r.status === "fail") summary.fail++;
      else if (r.status === "not-in-build") summary.notInBuild++;
      else summary.needsTarget++;
    });
    var heapOk = perf.heapAfter <= targets.heapBudgetBytes;
    return {
      version: "1.0.0",
      targetsVersion: targets.version,
      generatedAt: new Date().toISOString(),
      clientBuild: "032d39",
      label: "TESTNET",
      tuningChanged: false,
      observed: {
        swingGapFrames: gap == null ? null : +gap.toFixed(2),
        note: "Extra readings that are not the same quantity as a published target. They are here so a person can see them. They are not scored."
      },
      summary: summary,
      performance: {
        profile: "iphone11-low-budget",
        device: "harness process, not an iPhone 11",
        frames: perf.frames,
        avgMs: +perf.avgMs.toFixed(3),
        peakMs: +perf.peakMs.toFixed(3),
        spikesOver32Ms: perf.spikesOver32Ms,
        heapBefore: perf.heapBefore,
        heapAfter: perf.heapAfter,
        heapBudgetBytes: targets.heapBudgetBytes,
        heapStatus: heapOk ? "pass" : "fail",
        note: targets.heapBudgetNote
      },
      rows: rows
    };
  }

  function run(targets) {
    var cap = Phys.CAP;
    var report = buildReport(loadTargets(targets));
    if (Phys.CAP !== cap) throw new Error("Feel run changed a physics constant");
    return report;
  }

  function draw(ctx, w, h, row, frame) {
    ctx.fillStyle = "#07051a";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#F5B800";
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("TESTNET", w / 2, 28);
    ctx.fillStyle = "#fff";
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText(row.id, w / 2, 70);
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText("measured " + row.measured + " " + row.unit, w / 2, 110);
    ctx.fillText("target " + row.target + "  " + row.status, w / 2, 136);
    var x = 80 + (frame % 80);
    ctx.fillStyle = row.status === "fail" ? "#ff7a8a" : "#8dffb0";
    ctx.fillRect(x, 180, 28, 18);
  }

  var api = { run: run, loadTargets: loadTargets, draw: draw, FPS: FPS };
  root.MzAi = root.MzAi || {};
  root.MzAi.feel = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
