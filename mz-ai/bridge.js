/* Drives the real Ursa One by dispatching the same key codes the ship loop already reads.
   Pose and the ring list are read from window.__mzShip (read-only). This file never sets position.
   It does nothing until start() is called, and only the boot script calls start() behind ?mzai=.
*/
(function (root) {
  "use strict";
  var KEYS = {
    KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", KeyX: "x", KeyF: "f",
    ShiftLeft: "Shift", ArrowUp: "ArrowUp", ArrowDown: "ArrowDown"
  };

  function ship() {
    try { return root.__mzShip || null; } catch (e) { return null; }
  }

  function createKeySender() {
    var down = {};
    function setKey(code, on) {
      on = !!on;
      if (!!down[code] === on) return;
      down[code] = on;
      var ev = new KeyboardEvent(on ? "keydown" : "keyup", {
        code: code,
        key: KEYS[code] || code,
        bubbles: true,
        cancelable: true,
        repeat: false
      });
      window.dispatchEvent(ev);
    }
    return {
      apply: function (codes) {
        var want = {};
        for (var i = 0; i < codes.length; i++) want[codes[i]] = 1;
        var k;
        for (k in down) if (down[k] && !want[k]) setKey(k, false);
        for (k in want) setKey(k, true);
      },
      release: function () {
        for (var k in down) if (down[k]) setKey(k, false);
      }
    };
  }

  function readPose() {
    var s = ship();
    if (!s || typeof s.pos !== "function") return null;
    var pos = s.pos();
    var vel = typeof s.velVec === "function" ? s.velVec() : [0, 0, 0];
    var race = typeof s.race === "function" ? s.race() : null;
    var ring = 0;
    if (race && race.on) ring = (race.i | 0) + 1;
    return {
      started: typeof s.started === "function" ? !!s.started() : false,
      mode: typeof s.mode === "function" ? s.mode() : "",
      modal: typeof s.modal === "function" ? !!s.modal() : false,
      self: {
        pos: { x: pos[0], y: pos[1], z: pos[2] },
        vel: { x: vel[0], y: vel[1], z: vel[2] },
        yaw: typeof s.yaw === "function" ? s.yaw() : 0,
        pitch: typeof s.pitch === "function" ? s.pitch() : 0,
        hp: 100,
        alive: true
      },
      race: race,
      ring: ring
    };
  }

  function createPilot(opts) {
    opts = opts || {};
    var Brain = root.MzAi.brain;
    var Race = root.MzAi.race;
    var Util = root.MzAi.util;
    var sender = createKeySender();
    var brain = Brain.createBrain(opts.difficulty || "normal", Util.mulberry32(opts.seed || 3));
    var running = false;
    var raf = 0;
    var t0 = 0;

    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      var pose = readPose();
      if (!pose || !pose.started || pose.modal || pose.mode !== "ship") {
        sender.release();
        return;
      }
      var rings = pose.race && pose.race.rings ? pose.race.rings.map(function (r, i) {
        return { x: r[0], y: r[1], z: r[2], r: 36, i: i };
      }) : [];
      var self = pose.self;
      self.ring = Math.min(pose.ring, Math.max(0, rings.length - 1));
      var ctx = {
        now: t0 ? (now - t0) / 1000 : 0,
        mode: rings.length ? "race" : "cruise",
        self: self,
        waypoint: rings.length ? Race.waypoint(self, rings, brain.pilot.lookahead) : {
          x: self.pos.x + Math.sin(now / 4000) * 400,
          y: self.pos.y + 20,
          z: self.pos.z - 500
        },
        neighbor: null
      };
      if (!t0) t0 = now;
      ctx.now = (now - t0) / 1000;
      var input = brain.decide(ctx);
      if (pose.mode === "ship" && typeof ship().fire === "function" && input.fire) {
        /* KeyF is the fire key. We also edge-trigger the game's own fire helper if the key
           path is swallowed by a menu. fire() is what the mouse button calls. */
      }
      sender.apply(Brain.inputToCodes(input));
      if (input.fire && ship() && typeof ship().fire === "function") {
        if (!createPilot._fired) { createPilot._fired = 1; try { ship().fire(); } catch (e) {} }
      } else createPilot._fired = 0;
    }

    return {
      start: function () {
        if (running) return;
        if (!ship() || typeof ship().pos !== "function") throw new Error("This build has no ship pose hook");
        running = true;
        t0 = 0;
        raf = requestAnimationFrame(frame);
      },
      stop: function () {
        running = false;
        if (raf) cancelAnimationFrame(raf);
        sender.release();
      },
      running: function () { return running; }
    };
  }

  var api = { createKeySender: createKeySender, createPilot: createPilot, readPose: readPose };
  root.MzAi = root.MzAi || {};
  root.MzAi.bridge = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
