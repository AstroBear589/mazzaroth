/* Ten-ring ship race, the same idea as the in-game Ursa ring course:
   rings are about 420 apart, you score one by flying within 36 of the center, in order.
   Lookahead only moves the aim point. It does not grant a ring. */
(function (root) {
  "use strict";
  var Phys = (typeof require === "function" && typeof module === "object") ? require("../physics.js") : root.MzAi.physics;
  var Util = (typeof require === "function" && typeof module === "object") ? require("../util.js") : root.MzAi.util;
  var Vec = (typeof require === "function" && typeof module === "object") ? require("../vec.js") : root.MzAi.vec;

  var COLORS = ["#7fd8ff", "#F5B800", "#ff7a8a", "#8dffb0", "#d2a6ff", "#ffb07a", "#9ad0ff", "#ffe08a"];

  function buildRings(seed, count) {
    var rng = Util.mulberry32((seed || 1) ^ 0x9e3779b9);
    var p = { x: 0, y: 90, z: -80 };
    var yaw = 0;
    var pitch = 0;
    var rings = [];
    for (var i = 0; i < count; i++) {
      yaw += (rng() - 0.5) * 0.42;
      pitch += (rng() - 0.5) * 0.08;
      pitch = Util.clamp(pitch, -0.12, 0.12);
      var cp = Math.cos(pitch), sp = Math.sin(pitch);
      var dir = { x: -cp * Math.sin(yaw), y: sp, z: -cp * Math.cos(yaw) };
      p = Vec.add(p, Vec.scale(dir, 420));
      p.y = Util.clamp(p.y, 72, 120);
      rings.push({ x: p.x, y: p.y, z: p.z, r: 36, i: i });
    }
    return rings;
  }

  /* Easy looks only part of the way to the next ring. Higher tiers, once they are close,
     blend toward the following ring so they can take a wider line without skipping. */
  function waypoint(craft, rings, lookahead) {
    if (!rings.length) return null;
    var i = Math.min(craft.ring, rings.length - 1);
    var a = rings[i];
    var b = rings[Math.min(rings.length - 1, i + 1)];
    var la = lookahead == null ? 1 : lookahead;
    if (la < 1) {
      var t = 0.55 + 0.45 * Math.max(0, la);
      return Vec.lerp(craft.pos, a, t);
    }
    /* A few units of lead, still inside the ring, so a faster pilot can see the next turn
       without aiming outside the ring they still have to fly through. */
    var dir = Vec.normalize(Vec.sub(b, a));
    var lead = Util.clamp((la - 0.8) * 16, 0, 20);
    if (Vec.dist(craft.pos, a) < 40) lead = 0;
    return Vec.add(a, Vec.scale(dir, lead));
  }

  function create(opts) {
    opts = opts || {};
    var count = opts.rings || 10;
    var rings = buildRings(opts.seed || 1, count);
    var n = opts.n || 4;
    var names = opts.names || [];
    var crafts = [];
    for (var i = 0; i < n; i++) {
      var lateral = (i - (n - 1) / 2) * 22;
      crafts.push(Phys.createCraft({
        id: names[i] || ("Racer " + (i + 1)),
        index: i,
        human: !!opts.human && i === (opts.humanSlot || 0),
        color: COLORS[i % COLORS.length],
        pos: { x: lateral, y: 90, z: 80 },
        yaw: 0,
        vel: { x: 0, y: 0, z: -30 }
      }));
    }
    var places = 0;
    return {
      id: "race",
      rings: rings,
      crafts: crafts,
      shots: [],
      floorY: 9,
      sense: function (craft, pilot) {
        var la = pilot && pilot.lookahead != null ? pilot.lookahead : 1;
        var neighbor = null;
        var best = 48;
        for (var k = 0; k < crafts.length; k++) {
          if (crafts[k] === craft) continue;
          var d = Vec.dist(craft.pos, crafts[k].pos);
          if (d < best) { best = d; neighbor = crafts[k].pos; }
        }
        return {
          mode: "race",
          waypoint: craft.done ? null : waypoint(craft, rings, la),
          neighbor: neighbor,
          progress: craft.ring,
          goal: rings.length
        };
      },
      after: function (dt) {
        for (var i = 0; i < crafts.length; i++) {
          var c = crafts[i];
          if (c.done) continue;
          var ring = rings[c.ring];
          if (!ring) continue;
          if (Vec.dist(c.pos, ring) < ring.r) {
            c.ring++;
            if (c.ring >= rings.length) {
              c.done = true;
              c.place = ++places;
              c.finishT = this.t || 0;
            }
          }
        }
      },
      over: function () {
        for (var i = 0; i < crafts.length; i++) if (!crafts[i].done) return false;
        return true;
      },
      leader: function () {
        var best = crafts[0];
        for (var i = 1; i < crafts.length; i++) {
          var c = crafts[i];
          if (c.ring > best.ring) best = c;
          else if (c.ring === best.ring && c.done && (!best.done || c.finishT < best.finishT)) best = c;
        }
        return best;
      }
    };
  }

  var api = { create: create, buildRings: buildRings, waypoint: waypoint };
  root.MzAi = root.MzAi || {};
  root.MzAi.race = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
