/* Bug harness for AI matches.
   It records JS errors, broken invariants, FPS stalls, heap growth, and wallet-guard misses.
   Each failure keeps a sim-time replay (about 20s at 10 Hz) and can point at a video clip.
   The same checks run in Node and in the browser. Severity "fail" fails a soak. "warn" is stored.
*/
(function (root) {
  "use strict";
  var Phys = (typeof require === "function" && typeof module === "object") ? require("./physics.js") : root.MzAi.physics;
  var Guard = (typeof require === "function" && typeof module === "object") ? require("./guard.js") : root.MzAi.guard;
  var Vec = (typeof require === "function" && typeof module === "object") ? require("./vec.js") : root.MzAi.vec;

  function createBuffer(seconds, hz) {
    var cap = Math.max(1, Math.ceil(seconds * hz));
    var frames = new Array(cap);
    var n = 0;
    var i = 0;
    return {
      push: function (frame) {
        frames[i] = frame;
        i = (i + 1) % cap;
        if (n < cap) n++;
      },
      dump: function () {
        var out = [];
        var start = n < cap ? 0 : i;
        for (var k = 0; k < n; k++) out.push(frames[(start + k) % cap]);
        return out;
      }
    };
  }

  function createHarness(opts) {
    opts = opts || {};
    var incidents = [];
    var seen = {};
    var replay = createBuffer(opts.replaySeconds || 20, opts.replayHz || 10);
    var stuck = {};
    var frameMs = [];
    var heap0 = 0;
    var meta = {
      mode: opts.mode || "",
      seed: opts.seed == null ? 0 : opts.seed,
      difficulty: opts.difficulty || "",
      deviceProfile: opts.deviceProfile || null
    };

    function note(kind, severity, message, extra) {
      var craft = extra && extra.craftId || "";
      var key = kind + ":" + craft;
      if (seen[key]) return null;
      seen[key] = 1;
      var err = new Error(message);
      var inc = {
        id: "bug-" + meta.mode + "-" + meta.seed + "-" + kind + "-" + (craft || "x"),
        kind: kind,
        severity: severity || "fail",
        mode: meta.mode,
        seed: meta.seed,
        difficulty: meta.difficulty,
        timestamp: new Date().toISOString(),
        message: message,
        stack: (extra && extra.stack) || err.stack || "",
        craftId: craft,
        gameState: extra && extra.gameState ? extra.gameState : null,
        replay: replay.dump(),
        recording: extra && extra.recording ? extra.recording : null,
        repro: extra && extra.repro ? extra.repro.slice() : [],
        deviceProfile: (extra && extra.deviceProfile) || meta.deviceProfile || null
      };
      incidents.push(inc);
      return inc;
    }

    function checkCraft(c, dt, state) {
      if (!c) return;
      var pos = c.pos, vel = c.vel;
      if (!Vec.finite(pos)) {
        note("nan-position", "fail", c.id + " position is not finite", { craftId: c.id, gameState: state });
        return;
      }
      if (!Vec.finite(vel)) {
        note("nan-velocity", "fail", c.id + " velocity is not finite", { craftId: c.id, gameState: state });
        return;
      }
      var speed = Vec.len(vel);
      if (speed > Phys.CAP * 1.05) {
        note("impossible-speed", "fail", c.id + " speed " + speed.toFixed(1) + " exceeds the ship cap", { craftId: c.id, gameState: state });
      }
      if (Vec.len(pos) > Phys.WORLD_R + 1) {
        note("out-of-bounds", "fail", c.id + " left the world sphere", { craftId: c.id, gameState: state });
      }
      if (pos.y < 5) {
        note("fell-through-terrain", "fail", c.id + " is below the arena floor", { craftId: c.id, gameState: state });
      }
      var moved = 0;
      if (c._prev && Vec.finite(c._prev)) moved = Vec.dist(pos, c._prev);
      var budget = speed * (dt || 0) * 1.85 + 8;
      if (c._prev && moved > budget && speed < Phys.CAP * 1.2) {
        note("desync", "fail", c.id + " jumped " + moved.toFixed(1) + " in one step", { craftId: c.id, gameState: state });
      }
      c._prev = Vec.copy(pos);
      if (c.done || c.alive === false) {
        stuck[c.id] = null;
        return;
      }
      var slot = stuck[c.id] || (stuck[c.id] = { t: 0, pos: Vec.copy(pos) });
      slot.t += dt || 0;
      if (slot.t >= 8) {
        var travel = Vec.dist(pos, slot.pos);
        if (travel < 20) {
          note("stuck", "fail", c.id + " made no progress for 8s", { craftId: c.id, gameState: state });
        }
        slot.t = 0;
        slot.pos = Vec.copy(pos);
      }
    }

    function check(state, dt) {
      meta.mode = state.mode || meta.mode;
      meta.seed = state.seed == null ? meta.seed : state.seed;
      meta.difficulty = state.difficulty || meta.difficulty;
      var crafts = state.crafts || [];
      for (var i = 0; i < crafts.length; i++) checkCraft(crafts[i], dt, state.snapshot || null);
    }

    function pushFrame(frame) { replay.push(frame); }

    function noteError(err, state) {
      var e = err instanceof Error ? err : new Error(String(err));
      return note(e.code === "MZ_AI_WALLET_BLOCKED" ? "wallet-blocked-unexpected" : "js-error", "fail", e.message, {
        stack: e.stack, gameState: state || null
      });
    }

    function noteRejection(reason, state) {
      var e = reason instanceof Error ? reason : new Error(String(reason));
      return note("unhandled-rejection", "fail", e.message, { stack: e.stack, gameState: state || null });
    }

    function auditReceipt(rec) {
      if (!rec) return;
      var bad = false;
      var why = "";
      if (rec.ok && rec.networkId !== 1) { bad = true; why = "receipt network id " + rec.networkId; }
      if (rec.ok && !Guard.isAllowlisted(rec.endpoint)) { bad = true; why = why || "receipt endpoint not on the testnet allowlist"; }
      if (rec.mainnetSigning) { bad = true; why = why || "receipt has mainnet signing"; }
      if (rec.ok && String(rec.label || "") !== "TESTNET") { bad = true; why = why || "receipt missing TESTNET label"; }
      if (bad) note("wallet-guard-violation", "fail", why, { gameState: rec });
    }

    function noteFrame(ms) {
      if (!(ms >= 0)) return;
      frameMs.push(ms);
      if (frameMs.length > 180) frameMs.shift();
      if (frameMs.length >= 90) {
        var slice = frameMs.slice(-90);
        var sum = 0;
        for (var i = 0; i < slice.length; i++) sum += slice[i];
        var avg = sum / slice.length;
        if (avg > 100) note("fps-drop", "fail", "average frame " + avg.toFixed(1) + " ms over the last 90 frames", {});
      }
    }

    function noteMemory(bytes) {
      if (!(bytes > 0)) return;
      if (!heap0) heap0 = bytes;
      var grew = bytes - heap0;
      if (grew > 80 * 1024 * 1024) {
        note("memory-growth", "fail", "JS heap grew " + Math.round(grew / (1024 * 1024)) + " MB", {});
      }
    }

    function failures() {
      return incidents.filter(function (x) { return x.severity === "fail"; });
    }

    return {
      note: note,
      check: check,
      pushFrame: pushFrame,
      noteError: noteError,
      noteRejection: noteRejection,
      auditReceipt: auditReceipt,
      noteFrame: noteFrame,
      noteMemory: noteMemory,
      incidents: function () { return incidents.slice(); },
      failures: failures,
      ok: function () { return failures().length === 0; },
      replay: function () { return replay.dump(); },
      setRecording: function (name) {
        for (var i = 0; i < incidents.length; i++) if (!incidents[i].recording) incidents[i].recording = name;
      }
    };
  }

  var api = { createHarness: createHarness };
  root.MzAi = root.MzAi || {};
  root.MzAi.harness = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
