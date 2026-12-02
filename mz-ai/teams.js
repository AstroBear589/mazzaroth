/* Team formats for AI matches.
   Free-for-all is 2 to 12 pilots, each alone.
   Two teams of 6, or three teams of 4, are twelve pilots.
   Marker colors are the three ship looks already in the game, not new art.
   Friendly fire is off unless the match asks for it. */
(function (root) {
  "use strict";
  var Vec = (typeof require === "function" && typeof module === "object") ? require("./vec.js") : root.MzAi.vec;
  var TEAMS = [
    { id: "ares", name: "Crimson Ares", color: "#cc8066" },
    { id: "phobos", name: "Phobos Shadow", color: "#666680" },
    { id: "gold", name: "Ledger Gold", color: "#ccaa66" }
  ];

  function assign(count, format) {
    var out = [];
    var i;
    if (format === "teams2") {
      for (i = 0; i < 12; i++) out.push(TEAMS[i < 6 ? 0 : 1]);
    } else if (format === "teams3") {
      for (i = 0; i < 12; i++) out.push(TEAMS[Math.floor(i / 4)]);
    } else {
      for (i = 0; i < count; i++) out.push({ id: "solo-" + i, name: "Solo", color: "" });
    }
    return out;
  }

  function same(a, b) {
    return !!(a && b && a.team && a.team === b.team && a.team.indexOf("solo-") !== 0);
  }

  function canHit(attacker, target, friendlyFire) {
    if (!target || target === attacker || target.alive === false) return false;
    if (same(attacker, target) && !friendlyFire) return false;
    return true;
  }

  function matesOf(craft, crafts) {
    var out = [];
    for (var i = 0; i < crafts.length; i++) {
      var o = crafts[i];
      if (o !== craft && o.alive && same(craft, o)) out.push(o);
    }
    return out;
  }

  function foesOf(craft, crafts) {
    var out = [];
    for (var i = 0; i < crafts.length; i++) {
      var o = crafts[i];
      if (o !== craft && o.alive && !same(craft, o)) out.push(o);
    }
    return out;
  }

  function centroid(list) {
    var x = 0, y = 0, z = 0;
    for (var i = 0; i < list.length; i++) {
      x += list[i].pos.x; y += list[i].pos.y; z += list[i].pos.z;
    }
    var n = list.length || 1;
    return { x: x / n, y: y / n, z: z / n };
  }

  /* Prefer a hurt foe that a teammate is already near. Fall back to the nearest foe. */
  function pickTarget(craft, crafts) {
    var foes = foesOf(craft, crafts);
    if (!foes.length) return null;
    var mates = matesOf(craft, crafts);
    var best = null;
    var score = 1e12;
    for (var i = 0; i < foes.length; i++) {
      var f = foes[i];
      var d = Vec.dist(craft.pos, f.pos);
      var focus = 0;
      for (var m = 0; m < mates.length; m++) {
        if (Vec.dist(mates[m].pos, f.pos) < 240) focus += 90;
      }
      var s = d + f.hp * 0.35 - focus;
      if (s < score) { score = s; best = f; }
    }
    return best;
  }

  function regroupPoint(craft, crafts) {
    var mates = matesOf(craft, crafts);
    if (!mates.length) return null;
    var c = centroid(mates.concat([craft]));
    var d = Vec.dist(craft.pos, c);
    if (craft.hp < 45 && d > 36) return c;
    if (d > 280) return c;
    return null;
  }

  function aliveTeams(crafts) {
    var seen = {};
    var n = 0;
    for (var i = 0; i < crafts.length; i++) {
      var c = crafts[i];
      if (!c.alive || !c.team) continue;
      if (!seen[c.team]) { seen[c.team] = 1; n++; }
    }
    return n;
  }

  var api = {
    TEAMS: TEAMS, assign: assign, same: same, canHit: canHit,
    pickTarget: pickTarget, regroupPoint: regroupPoint, aliveTeams: aliveTeams, foesOf: foesOf
  };
  root.MzAi = root.MzAi || {};
  root.MzAi.teams = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
