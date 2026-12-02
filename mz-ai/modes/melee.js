/* On-foot fight. Attack, kick, block and roll are the same buttons a person uses.
   A hit lands only when the swing reaches the other body. Style weights are the
   game's wrestler, boxer, striker and cosmic numbers. Guardians use 220 hit points,
   the amount the guardian spawn sets, and the same foot speed as everyone else. */
(function (root) {
  "use strict";
  var Phys = (typeof require === "function" && typeof module === "object") ? require("../physics.js") : root.MzAi.physics;
  var Teams = (typeof require === "function" && typeof module === "object") ? require("../teams.js") : root.MzAi.teams;
  var Vec = (typeof require === "function" && typeof module === "object") ? require("../vec.js") : root.MzAi.vec;

  var RANGE = 2.8;
  var LIGHT_STARTUP_FRAMES = 7;
  var COLORS = ["#7fd8ff", "#F5B800", "#ff7a8a", "#8dffb0", "#d2a6ff", "#ffb07a", "#9ad0ff", "#ffe08a"];

  function styleMul(craft, kind) {
    var s = (craft.loadout && craft.loadout.style) || { punch: 1, kick: 1, grap: 1, ki: 1 };
    if (kind === "grab") return s.grap || 1;
    if (kind === "kick") return s.kick || 1;
    if (kind === "ki") return s.ki || 1;
    return s.punch || 1;
  }

  function facing(craft, target) {
    var nose = { x: -Math.sin(craft.yaw || 0), y: 0, z: -Math.cos(craft.yaw || 0) };
    var to = Vec.normalize(Vec.sub(target.pos, craft.pos));
    var dot = nose.x * to.x + nose.z * to.z;
    return dot > 0.35;
  }

  function create(opts) {
    opts = opts || {};
    var n = opts.n || 2;
    var names = opts.names || [];
    var crafts = [];
    var radius = Math.max(18, 8 + n * 3.2);
    for (var i = 0; i < n; i++) {
      var ang = (i / n) * Math.PI * 2;
      var pos = { x: Math.cos(ang) * radius, y: 0, z: Math.sin(ang) * radius };
      var face = Math.atan2(-pos.x, -pos.z);
      var guardian = !!opts.guardian && !(opts.human && i === 0);
      crafts.push(Phys.createCraft({
        id: names[i] || ("Fighter " + (i + 1)),
        index: i,
        human: !!opts.human && i === (opts.humanSlot || 0),
        color: COLORS[i % COLORS.length],
        pos: pos,
        yaw: face,
        vel: { x: 0, y: 0, z: 0 },
        hp: guardian ? 220 : 100
      }));
      crafts[i].guardian = guardian;
      crafts[i].combo = 0;
    }
    var stats = { swings: 0, hits: 0, damage: 0, blocks: 0, clashes: 0, friendlySkipped: 0, kills: {}, teams: {} };
    return {
      id: "melee",
      mover: "foot",
      rings: [],
      shots: [],
      crafts: crafts,
      stats: stats,
      floorY: 0,
      friendlyFire: false,
      format: "ffa",
      sense: function (craft) {
        var home = Teams.regroupPoint(craft, crafts);
        if (home) return { mode: "melee", waypoint: home, enemyPos: null, enemyDist: 0, neighbor: null };
        var enemy = Teams.pickTarget(craft, crafts);
        return {
          mode: "melee",
          waypoint: null,
          enemyPos: enemy ? enemy.pos : null,
          enemyVel: enemy ? enemy.vel : null,
          enemyDist: enemy ? Vec.dist(craft.pos, enemy.pos) : 0,
          neighbor: null
        };
      },
      after: function (dt, inputs) {
        inputs = inputs || [];
        var friendly = this.friendlyFire;
        function land(c, kind) {
          for (var k = 0; k < crafts.length; k++) {
            var target = crafts[k];
            if (!Teams.canHit(c, target, friendly)) {
              if (target !== c && target.alive && Teams.same(c, target)) stats.friendlySkipped++;
              continue;
            }
            if (Vec.dist(c.pos, target.pos) > RANGE || !facing(c, target)) continue;
            if (target.iframe > 0) continue;
            var their = inputs[k];
            if (their && (their.attack || their.fire) && facing(target, c) && Vec.dist(c.pos, target.pos) < RANGE) {
              stats.clashes++;
              if ((c.loadout && c.loadout.style && c.loadout.style.punch) < (target.loadout && target.loadout.style && target.loadout.style.punch || 1)) continue;
            }
            if (their && their.block && facing(target, c)) {
              stats.blocks++;
              target.hp -= 2;
            } else {
              var dmg = Math.round(12 * styleMul(c, kind));
              target.hp -= dmg;
              stats.hits++;
              stats.damage += dmg;
            }
            if (target.hp <= 0) {
              target.hp = 0;
              target.alive = false;
              stats.kills[c.id] = (stats.kills[c.id] || 0) + 1;
              if (c.team) stats.teams[c.team] = (stats.teams[c.team] || 0) + 1;
            }
          }
        }
        for (var i = 0; i < crafts.length; i++) {
          var c = crafts[i];
          if (c.swingCd > 0) c.swingCd -= dt;
          if (c.windupLeft > 0) {
            c.windupLeft -= dt * 60;
            if (c.windupLeft > 0) continue;
            land(c, c.swingKind || "punch");
            c.windupLeft = 0;
            c.swingKind = "";
            continue;
          }
          var inp = inputs[i];
          if (!c.alive || !inp) continue;
          var kicking = inp.kick && c.combo >= 2;
          var attacking = inp.attack || inp.fire || inp.kick || inp.grab;
          if (!attacking || c.swingCd > 0) continue;
          c.swingCd = 0.34;
          c.combo = (c.combo + 1) % 3;
          c.windupLeft = LIGHT_STARTUP_FRAMES - 1;
          c.swingKind = inp.grab ? "grab" : (kicking || inp.kick ? "kick" : "punch");
          stats.swings++;
        }
      },
      over: function () {
        if (this.format === "teams2" || this.format === "teams3") return Teams.aliveTeams(crafts) <= 1;
        var alive = 0;
        for (var i = 0; i < crafts.length; i++) if (crafts[i].alive) alive++;
        return alive <= 1;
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

  var api = { create: create, styleMul: styleMul, LIGHT_STARTUP_FRAMES: LIGHT_STARTUP_FRAMES };
  root.MzAi = root.MzAi || {};
  root.MzAi.melee = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
