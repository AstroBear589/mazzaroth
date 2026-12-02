/* Ship control response, ported from the game's Cp() ship step.
   Humans change speed only by throttle, steer, and boost. This function is the same contract:
   an input frame in, a new pose out. It never accepts a destination.

   Control law (game.js Cp / Dre), with Jy boost factors at their default of 1:
   - W / ArrowUp -> throttle command n = 1. S / ArrowDown -> n = -0.6. X -> n = -1.
   - A / D add -0.8 / +0.8 to yaw stick. ArrowUp / ArrowDown add -0.9 / +0.9 to pitch stick.
   - A gamepad stick replaces the keys when it is away from center, matching Cp's gamepad branch.
   - ang rates ease toward (-pitchStick * 1.2, -yawStick * 1.5).
   - Pitch is clamped to ±1.22 with a 0.3 rad soft zone. Yaw integrates angY.
   - Cruise speed 260, boost speed 5890/5.3 (the game's dv / yj). Hard cap is that same dv.
   - Velocity direction eases toward the nose. Position is sub-stepped so a fast ship cannot skip a ring.
   - Near a floor, vertical speed cannot stay negative. That is the same clamp Cp uses at the planet surface.
*/
(function (root) {
  "use strict";
  var Vec = (typeof require === "function" && typeof module === "object") ? require("./vec.js") : root.MzAi.vec;
  var DV = 5890 / 5.3;
  var CRUISE = 260;
  var BOOST = DV;
  var CAP = DV;
  var WORLD_R = 330000;
  var PITCH_MAX = 1.22;
  var PITCH_SOFT = 0.3;

  function blankInput() {
    return {
      forward: 0, back: 0, left: 0, right: 0,
      pitchUp: 0, pitchDown: 0, boost: 0, brake: 0, fire: 0,
      attack: 0, kick: 0, block: 0, roll: 0, grab: 0, power: 0, act: 0,
      stickYaw: 0, stickPitch: 0
    };
  }

  function createCraft(opts) {
    opts = opts || {};
    var pos = opts.pos || { x: 0, y: 80, z: 0 };
    var vel = opts.vel || { x: 0, y: 0, z: 0 };
    return {
      id: opts.id || "ship",
      index: opts.index || 0,
      human: !!opts.human,
      color: opts.color || "#7fd8ff",
      pos: Vec.copy(pos),
      vel: Vec.copy(vel),
      yaw: opts.yaw || 0,
      pitch: opts.pitch || 0,
      angX: 0,
      angY: 0,
      bank: 0,
      steerX: 0,
      steerY: 0,
      throttle: 0.5,
      hp: opts.hp == null ? 100 : opts.hp,
      alive: opts.alive !== false,
      cool: 0,
      ring: 0,
      done: false,
      place: 0,
      finishT: 0,
      lastGood: { pos: Vec.copy(pos), vel: Vec.copy(vel) },
      nanRecoveries: 0
    };
  }

  /* Nose direction for Euler order YXZ, the order Cp writes into d.quat. Local forward is -Z. */
  function forward(yaw, pitch) {
    var cp = Math.cos(pitch), sp = Math.sin(pitch);
    var cy = Math.cos(yaw), sy = Math.sin(yaw);
    return { x: -cp * sy, y: sp, z: -cp * cy };
  }

  function yawPitchOf(dir) {
    var l = Vec.len(dir) || 1;
    var yaw = Math.atan2(-dir.x / l, -dir.z / l);
    var pitch = Math.asin(Math.max(-1, Math.min(1, dir.y / l)));
    return { yaw: yaw, pitch: pitch };
  }

  function bit(v) { return v ? 1 : 0; }

  function integrateShip(craft, input, dt, world) {
    input = input || blankInput();
    world = world || {};
    if (!(dt > 0) || !isFinite(dt)) dt = 0;
    dt = Math.min(dt, 0.05);
    if (!Vec.finite(craft.pos) || !Vec.finite(craft.vel) || !isFinite(craft.yaw) || !isFinite(craft.pitch)) {
      craft.nanRecoveries++;
      craft.pos = Vec.copy(craft.lastGood.pos);
      craft.vel = { x: 0, y: 0, z: 0 };
      if (!isFinite(craft.yaw)) craft.yaw = 0;
      if (!isFinite(craft.pitch)) craft.pitch = 0;
    }
    var boost = bit(input.boost);
    var n = 0;
    if (bit(input.forward)) n = 1;
    else if (bit(input.back)) n = -0.6;
    if (bit(input.brake)) n = -1;
    var o = craft.steerX;
    var i = craft.steerY;
    var stick = Math.hypot(+input.stickYaw || 0, +input.stickPitch || 0);
    if (stick > 0.05 && isFinite(stick)) {
      o = Math.max(-1, Math.min(1, +input.stickYaw || 0));
      i = Math.max(-1, Math.min(1, +input.stickPitch || 0));
    } else {
      if (bit(input.left)) o -= 0.8;
      if (bit(input.right)) o += 0.8;
      if (bit(input.pitchUp)) i -= 0.9;
      if (bit(input.pitchDown)) i += 0.9;
    }
    o = Math.max(-1, Math.min(1, o));
    i = Math.max(-1, Math.min(1, i));
    var coast = Math.abs(o) < 0.02 && Math.abs(i) < 0.02;
    var r = 1 - Math.exp(-dt * (coast ? 7 : 6));
    craft.angX += (-i * 1.2 - craft.angX) * r;
    craft.angY += (-o * 1.5 - craft.angY) * r;
    var e = craft.angX;
    if (e > 0 && craft.pitch > PITCH_MAX - PITCH_SOFT) e *= Math.max(0, (PITCH_MAX - craft.pitch) / PITCH_SOFT);
    if (e < 0 && craft.pitch < -PITCH_MAX + PITCH_SOFT) e *= Math.max(0, (craft.pitch + PITCH_MAX) / PITCH_SOFT);
    craft.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, craft.pitch + e * dt));
    craft.yaw += craft.angY * dt;
    if (craft.yaw > Math.PI) craft.yaw -= Math.PI * 2;
    else if (craft.yaw < -Math.PI) craft.yaw += Math.PI * 2;
    craft.bank += (-o * 0.55 - craft.bank) * (1 - Math.exp(-dt * 3));
    craft.steerX = o * Math.exp(-dt * 4);
    craft.steerY = i * Math.exp(-dt * 4);

    var nose = forward(craft.yaw, craft.pitch);
    var cap = (world.cap > 0 && isFinite(world.cap)) ? world.cap : CAP;
    var p;
    if (cap > DV + 0.5 && n >= 0) p = cap;
    else if (boost) p = BOOST;
    else if (n > 0) p = CRUISE * n;
    else if (n < 0) p = 0;
    else p = Math.min(Vec.len(craft.vel), CRUISE);

    craft.throttle += (Math.max(n, 0) + boost - craft.throttle) * (1 - Math.exp(-dt * 4));
    var h = Vec.len(craft.vel);
    var y = h;
    if (n < 0) y = Math.max(0, h - Math.max(220, h * 1.8) * dt);
    else if (p < h) {
      y += (p - h) * (1 - Math.exp(-dt * 1.6));
      if (p === 0 && y < 0.5) y = 0;
    } else {
      y += (p - h) * (1 - Math.exp(-dt * (boost ? 1.4 : 0.9)));
    }
    if (boost && Math.abs(p - y) < 0.4) y = p;
    if (!(y >= 0 && y < cap * 1.65)) y = CRUISE;
    if (y > cap) y = cap;

    var g = h > 0.01 ? Vec.normalize(craft.vel) : nose;
    var k = 1 - Math.exp(-dt * 1.8);
    g = Vec.normalize(Vec.lerp(g, nose, k));
    craft.vel = Vec.scale(g, y);

    var sub = Math.min(64, Math.max(1, Math.ceil(y * dt / 8)));
    var step = dt / sub;
    for (var s = 0; s < sub; s++) {
      craft.pos = Vec.add(craft.pos, Vec.scale(craft.vel, step));
      if (world.floorY != null && craft.pos.y < world.floorY) {
        craft.pos.y = world.floorY;
        if (craft.vel.y < 0) craft.vel.y = 0;
      }
    }
    if (!Vec.finite(craft.pos)) {
      craft.nanRecoveries++;
      craft.pos = Vec.copy(craft.lastGood.pos);
      craft.vel = Vec.scale(nose, Math.min(CRUISE, cap));
    }
    var radius = Vec.len(craft.pos);
    if (radius > WORLD_R) craft.pos = Vec.scale(Vec.normalize(craft.pos), WORLD_R);
    if (Vec.finite(craft.pos) && Vec.finite(craft.vel)) {
      craft.lastGood.pos = Vec.copy(craft.pos);
      craft.lastGood.vel = Vec.copy(craft.vel);
    }
    return y;
  }

  /* On-foot step. Walk 6 and sprint 10.5 match the bear locomotion speeds in the game.
     Attack, kick, block and roll are buttons. They do not set position. Roll is a short burst. */
  var WALK = 6;
  var SPRINT = 10.5;
  function integrateFoot(craft, input, dt, world) {
    input = input || blankInput();
    world = world || {};
    if (!(dt > 0) || !isFinite(dt)) dt = 0;
    dt = Math.min(dt, 0.05);
    if (!Vec.finite(craft.pos) || !Vec.finite(craft.vel)) {
      craft.nanRecoveries++;
      craft.pos = Vec.copy(craft.lastGood.pos);
      craft.vel = { x: 0, y: 0, z: 0 };
    }
    var yaw = craft.yaw || 0;
    var stick = Math.hypot(+input.stickYaw || 0, +input.stickPitch || 0);
    var turn = 0;
    if (stick > 0.05) turn = Math.max(-1, Math.min(1, +input.stickYaw || 0));
    else turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    yaw -= turn * 2.4 * dt;
    if (yaw > Math.PI) yaw -= Math.PI * 2;
    else if (yaw < -Math.PI) yaw += Math.PI * 2;
    craft.yaw = yaw;
    craft.pitch = 0;
    var forward = bit(input.forward) - (bit(input.back) ? 0.6 : 0);
    if (bit(input.brake)) forward = -0.4;
    var sprint = bit(input.boost) && forward > 0;
    var speed = forward > 0 ? (sprint ? SPRINT : WALK * forward) : (forward < 0 ? WALK * 0.7 : 0);
    var nose = { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) };
    if (bit(input.roll) && !(craft.rollCd > 0)) {
      craft.rollCd = 0.7;
      craft.iframe = 0.28;
      speed = 16;
    }
    if (craft.rollCd > 0) craft.rollCd -= dt;
    if (craft.iframe > 0) craft.iframe -= dt;
    craft.vel = Vec.scale(nose, Math.max(0, speed));
    craft.pos = Vec.add(craft.pos, Vec.scale(craft.vel, dt));
    var floorY = world.floorY == null ? 0 : world.floorY;
    if (craft.pos.y < floorY) {
      craft.pos.y = floorY;
      if (craft.vel.y < 0) craft.vel.y = 0;
    }
    if (!Vec.finite(craft.pos)) {
      craft.nanRecoveries++;
      craft.pos = Vec.copy(craft.lastGood.pos);
      craft.vel = { x: 0, y: 0, z: 0 };
    }
    if (Vec.finite(craft.pos)) {
      craft.lastGood.pos = Vec.copy(craft.pos);
      craft.lastGood.vel = Vec.copy(craft.vel);
    }
    return speed;
  }

  var api = {
    DV: DV, CRUISE: CRUISE, BOOST: BOOST, CAP: CAP, WORLD_R: WORLD_R,
    PITCH_MAX: PITCH_MAX, WALK: WALK, SPRINT: SPRINT, blankInput: blankInput, createCraft: createCraft,
    forward: forward, yawPitchOf: yawPitchOf, integrateShip: integrateShip, integrateFoot: integrateFoot
  };
  root.MzAi = root.MzAi || {};
  root.MzAi.physics = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
