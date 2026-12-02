/* Quest route for one automated playthrough.
   Order is Chapter 1 on Mars, the nine green tablets, the six belt tablets,
   Bearable Guy on Ceres, then the named outposts. Yanuwn and New Jerusalem
   are added only when the one-run lock is open. The pilot flies by stick and
   throttle. Reaching a marker is what completes the step. */
(function (root) {
  "use strict";
  var Phys = (typeof require === "function" && typeof module === "object") ? require("./physics.js") : root.MzAi.physics;
  var Brain = (typeof require === "function" && typeof module === "object") ? require("./brain.js") : root.MzAi.brain;
  var Know = (typeof require === "function" && typeof module === "object") ? require("./knowledge.js") : root.MzAi.knowledge;
  var Lock = (typeof require === "function" && typeof module === "object") ? require("./yanuwn-lock.js") : root.MzAi.yanuwn;
  var Loads = (typeof require === "function" && typeof module === "object") ? require("./loadouts.js") : root.MzAi.loadouts;
  var Util = (typeof require === "function" && typeof module === "object") ? require("./util.js") : root.MzAi.util;
  var Vec = (typeof require === "function" && typeof module === "object") ? require("./vec.js") : root.MzAi.vec;
  var Harness = (typeof require === "function" && typeof module === "object") ? require("./harness.js") : root.MzAi.harness;

  function goalsFor(lock) {
    var list = [];
    Know.story.forEach(function (g) { list.push({ id: g.id, site: g.site, x: g.x, z: g.z, kind: "story", text: g.text }); });
    Know.tablets.forEach(function (g) { list.push({ id: "tablet-" + g.n, site: g.site, x: g.x, z: g.z, kind: "tablet" }); });
    Know.belt.forEach(function (g) { list.push({ id: "belt-" + g.n, site: g.site, x: g.x, z: g.z, kind: "belt" }); });
    var b = Know.secrets.bearable;
    list.push({ id: "bearable", site: b.site, x: b.x, z: b.z, kind: "meet", who: "bearable" });
    Know.outposts.forEach(function (g) {
      if (g[0] === "mars" || g[0] === "ceres") return;
      list.push({ id: "city-" + g[0], site: g[0], x: 40, z: -40, kind: "city", text: g[1] });
    });
    if (lock.maySeek()) {
      var y = Know.secrets.yanuwn;
      list.push({ id: "yanuwn", site: y.site, x: y.x, z: y.z, kind: "meet", who: "yanuwn", lat: y.lat, lon: y.lon });
      list.push({ id: "new-jerusalem", site: "njerusalem", x: 0, z: -200, kind: "city", text: "New Jerusalem, only with the Green Light Key" });
    }
    return list;
  }

  function create(opts) {
    opts = opts || {};
    var scale = opts.scale == null ? 0.05 : opts.scale;
    var lock = opts.lock || Lock.createLock(null, opts.ignoreShipped ? { ignoreShipped: true } : null);
    var goals = goalsFor(lock);
    var look = Loads.deal(1, opts.seed || 1)[0];
    var craft = Phys.createCraft({
      id: "Astro Bear",
      pos: { x: 0, y: 40, z: 80 },
      yaw: 0,
      vel: { x: 0, y: 0, z: -20 },
      color: look.color
    });
    craft.loadout = look;
    var brain = Brain.createBrain(opts.difficulty || "hard", Util.mulberry32(opts.seed || 1));
    var harness = opts.harness === false ? null : Harness.createHarness({ mode: "story", seed: opts.seed || 1, difficulty: opts.difficulty || "hard" });
    var done = [];
    var index = 0;
    var t = 0;
    var metYanuwn = false;
    var metBearable = false;
    var trail = [];

    function point(goal) {
      return { x: goal.x * scale, y: 80, z: goal.z * scale };
    }

    return {
      goals: goals,
      craft: craft,
      lock: lock,
      step: function (dt) {
        if (index >= goals.length) return;
        var goal = goals[index];
        var wp = point(goal);
        var sensed = { now: t, mode: "race", self: craft, waypoint: wp, neighbor: null };
        var input = brain.decide(sensed);
        if (opts.touch && root.MzAi && root.MzAi.platform && root.MzAi.platform.active && root.MzAi.platform.active()) {
          root.MzAi.platform.drive(input);
          input = root.MzAi.platform.read();
        } else if (opts.touch && root.MzAi && root.MzAi.touch && root.MzAi.touch.drive) {
          root.MzAi.touch.drive(input);
          input = root.MzAi.touch.read();
        }
        Phys.integrateShip(craft, input, dt, { floorY: 9 });
        t += dt;
        if (goal.who === "yanuwn") {
          trail.push({ x: craft.pos.x, y: craft.pos.y, z: craft.pos.z });
          if (trail.length > 600) trail.shift();
        }
        if (Vec.dist(craft.pos, wp) < 48) {
          done.push(goal);
          if (goal.who === "bearable") metBearable = true;
          if (goal.who === "yanuwn") {
            if (!lock.maySeek()) {
              var err = new Error("Yanuwn is closed to automated runs");
              err.code = "MZ_AI_YANUWN_LOCKED";
              throw err;
            }
            metYanuwn = true;
          }
          index++;
        }
        if (harness) harness.check({ mode: "story", seed: opts.seed || 1, difficulty: opts.difficulty || "hard", crafts: [craft] }, dt);
      },
      run: function (seconds) {
        var guard = 0;
        while (index < goals.length && t < (seconds || 240) && guard < 400000) {
          this.step(1 / 60);
          guard++;
        }
        return this.result();
      },
      result: function () {
        return {
          ok: harness ? harness.ok() : true,
          done: done.map(function (g) { return g.id; }),
          left: goals.length - index,
          metBearable: metBearable,
          metYanuwn: metYanuwn,
          yanuwnLocked: lock.isLocked(),
          loadout: craft.loadout.short,
          t: t,
          trail: trail.slice(),
          incidents: harness ? harness.incidents() : []
        };
      },
      finishRecording: function (name) {
        if (!metYanuwn) return lock.snapshot();
        return lock.noteRecording({ recording: name || "yanuwn-once", at: new Date().toISOString() });
      }
    };
  }

  var api = { create: create, goalsFor: goalsFor };
  root.MzAi = root.MzAi || {};
  root.MzAi.playthrough = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
