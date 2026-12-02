/* Space dogfight. Every pilot, human or AI, can only shoot by holding fire.
   A shot is a projectile with its own velocity. Damage happens when that projectile
   reaches another craft. Nothing applies damage directly. */
(function (root) {
  "use strict";
  var Phys = (typeof require === "function" && typeof module === "object") ? require("../physics.js") : root.MzAi.physics;
  var Teams = (typeof require === "function" && typeof module === "object") ? require("../teams.js") : root.MzAi.teams;
  var Vec = (typeof require === "function" && typeof module === "object") ? require("../vec.js") : root.MzAi.vec;
  var Util = (typeof require === "function" && typeof module === "object") ? require("../util.js") : root.MzAi.util;

  var COLORS = ["#7fd8ff", "#F5B800", "#ff7a8a", "#8dffb0", "#d2a6ff", "#ffb07a", "#9ad0ff", "#ffe08a"];
  var SHOT = 980;
  var SPREAD = { easy: 0.32, normal: 0.145, hard: 0.11, legendary: 0.11 };

  function create(opts) {
    opts = opts || {};
    var n = opts.n || 4;
    var names = opts.names || [];
    var crafts = [];
    var radius = 160 + n * 16;
    for (var i = 0; i < n; i++) {
      var ang = (i / n) * Math.PI * 2;
      var pos = { x: Math.cos(ang) * radius, y: 90, z: Math.sin(ang) * radius };
      var face = Phys.yawPitchOf({ x: -pos.x, y: 0, z: -pos.z });
      crafts.push(Phys.createCraft({
        id: names[i] || ("Pilot " + (i + 1)),
        index: i,
        human: !!opts.human && i === (opts.humanSlot || 0),
        color: COLORS[i % COLORS.length],
        pos: pos,
        yaw: face.yaw,
        vel: { x: 0, y: 0, z: 0 },
        hp: 100
      }));
    }
    var shots = [];
    var shotRng = Util.mulberry32(((opts.seed || 1) ^ 0x5a17) >>> 0);
    var stats = { fired: 0, hits: 0, damage: 0, friendlySkipped: 0, kills: {}, teams: {} };
    var easyRound = opts.difficulty === "easy";
    var age = 0;
    return {
      id: "dogfight",
      rings: [],
      crafts: crafts,
      shots: shots,
      stats: stats,
      floorY: 9,
      friendlyFire: false,
      format: "ffa",
      sense: function (craft) {
        var home = Teams.regroupPoint(craft, crafts);
        if (home) return { mode: "dogfight", waypoint: home, enemyPos: null, enemyVel: null, enemyDist: 0, neighbor: null };
        var aliveCount = 0;
        for (var a = 0; a < crafts.length; a++) if (crafts[a].alive) aliveCount++;
        var enemy = Teams.pickTarget(craft, crafts);
        var best = enemy ? Vec.dist(craft.pos, enemy.pos) : 1e12;
        var neighbor = null;
        var nd = 48;
        for (var j = 0; j < crafts.length; j++) {
          if (crafts[j] === craft || !crafts[j].alive) continue;
          var dj = Vec.dist(craft.pos, crafts[j].pos);
          if (dj < nd) { nd = dj; neighbor = crafts[j].pos; }
        }
        return {
          mode: "dogfight",
          waypoint: null,
          enemyPos: enemy ? enemy.pos : null,
          enemyVel: enemy ? enemy.vel : null,
          enemyDist: enemy ? best : 0,
          neighbor: neighbor,
          shotSpeed: SHOT,
          aliveCount: aliveCount
        };
      },
      after: function (dt, inputs) {
        age += dt;
        inputs = inputs || [];
        for (var i = 0; i < crafts.length; i++) {
          var c = crafts[i];
          if (c.cool > 0) c.cool -= dt;
          var inp = inputs[i];
          if (!c.alive || !inp || !inp.fire || c.cool > 0) continue;
          var spread = SPREAD[c.tier] || SPREAD.normal;
          var nose = Phys.forward(c.yaw + Util.gauss(shotRng) * spread, c.pitch + Util.gauss(shotRng) * spread * 0.6);
          shots.push({
            pos: Vec.add(c.pos, Vec.scale(nose, 14)),
            vel: Vec.add(Vec.scale(nose, SHOT), Vec.scale(c.vel, 0.35)),
            from: c.index,
            team: c.team || "",
            life: 1.6
          });
          c.cool = 0.22;
          stats.fired++;
        }
        for (var s = shots.length - 1; s >= 0; s--) {
          var shot = shots[s];
          shot.life -= dt;
          shot.pos = Vec.add(shot.pos, Vec.scale(shot.vel, dt));
          var hit = false;
          if (shot.life > 0) {
            for (var k = 0; k < crafts.length; k++) {
              var target = crafts[k];
              var attacker = crafts[shot.from];
              if (!Teams.canHit(attacker, target, this.friendlyFire)) {
                if (target.alive && Teams.same(attacker, target)) stats.friendlySkipped++;
                continue;
              }
              if (Vec.dist(shot.pos, target.pos) < (this.lodRange || 16)) {
                target.hp -= 14;
                stats.hits++;
                stats.damage += 14;
                if (target.hp <= 0) {
                  target.hp = 0;
                  target.alive = false;
                  stats.kills[attacker.id] = (stats.kills[attacker.id] || 0) + 1;
                  if (attacker.team) stats.teams[attacker.team] = (stats.teams[attacker.team] || 0) + 1;
                }
                hit = true;
                break;
              }
            }
          }
          if (hit || shot.life <= 0) shots.splice(s, 1);
        }
      },
      over: function () {
        var ended = false;
        if (this.format === "teams2" || this.format === "teams3") ended = Teams.aliveTeams(crafts) <= 1;
        else {
          var alive = 0;
          for (var i = 0; i < crafts.length; i++) if (crafts[i].alive) alive++;
          ended = alive <= 1;
        }
        if (!ended && easyRound && age >= 300) {
          this.roundClock = true;
          return true;
        }
        return ended;
      },
      leader: function () {
        var best = null;
        for (var i = 0; i < crafts.length; i++) {
          var c = crafts[i];
          if (!c.alive) continue;
          if (!best || c.hp > best.hp) best = c;
        }
        return best || crafts[0];
      }
    };
  }

  var api = { create: create, SHOT: SHOT };
  root.MzAi = root.MzAi || {};
  root.MzAi.dogfight = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
