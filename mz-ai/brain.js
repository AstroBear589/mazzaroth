/* One brain per pilot. It looks at a snapshot of the world and presses the same
   buttons and stick a human would. It never writes position or velocity.

   reaction: seconds of delay before a new picture of the world is acted on.
   aimError: how far the aim point is nudged, in a size that grows with the number.
   decision: chance of taking the better action (boost when aligned, fire when on target).
   lookahead: passed through to the mode, which builds the waypoint. The brain only aims at it.
*/
(function (root) {
  "use strict";
  var Phys = (typeof require === "function" && typeof module === "object") ? require("./physics.js") : root.MzAi.physics;
  var Diff = (typeof require === "function" && typeof module === "object") ? require("./difficulty.js") : root.MzAi.difficulty;
  var Util = (typeof require === "function" && typeof module === "object") ? require("./util.js") : root.MzAi.util;
  var Vec = (typeof require === "function" && typeof module === "object") ? require("./vec.js") : root.MzAi.vec;

  function snapshot(ctx) {
    function p(a) { return a ? { x: a.x, y: a.y, z: a.z } : null; }
    return {
      now: ctx.now || 0,
      mode: ctx.mode,
      self: {
        pos: p(ctx.self.pos), vel: p(ctx.self.vel),
        yaw: ctx.self.yaw, pitch: ctx.self.pitch,
        hp: ctx.self.hp, alive: ctx.self.alive !== false,
        index: ctx.self.index || 0
      },
      waypoint: p(ctx.waypoint),
      enemyPos: p(ctx.enemyPos),
      enemyVel: p(ctx.enemyVel),
      enemyDist: ctx.enemyDist || 0,
      neighbor: p(ctx.neighbor),
      shotSpeed: ctx.shotSpeed || 0,
      aliveCount: ctx.aliveCount || 0
    };
  }

  /* The ship yaws at about 1.5 rad/s per full stick and pitches at about 1.2.
   A delayed snapshot still shows the old heading, so a raw proportional stick
   keeps turning after the nose has already arrived, then the brake catches it
   and the pilot oscillates. Predict the nose forward by the reaction delay
   using the stick already held, then ease the new command in. */
  function steerToward(self, target, memory, reaction) {
    var dir = Vec.sub(target, self.pos);
    var want = Phys.yawPitchOf(dir);
    var heldYaw = memory ? memory.yaw : 0;
    var heldPitch = memory ? memory.pitch : 0;
    var delay = reaction > 0 ? reaction : 0;
    var yawNow = self.yaw - heldYaw * 1.5 * delay;
    var pitchNow = Util.clamp(self.pitch - heldPitch * 1.2 * delay, -Phys.PITCH_MAX, Phys.PITCH_MAX);
    var yawErr = Util.wrapAngle(want.yaw - yawNow);
    var pitchErr = want.pitch - pitchNow;
    var rawYaw = Util.clamp(-yawErr / 0.9, -1, 1);
    var rawPitch = Util.clamp(-pitchErr / 0.4, -1, 1);
    if (!memory) {
      return { stickYaw: rawYaw, stickPitch: rawPitch, yawErr: yawErr, pitchErr: pitchErr };
    }
    var tau = 0.07;
    var dt = memory.dt > 0 && memory.dt < 0.2 ? memory.dt : 1 / 60;
    var blend = 1 - Math.exp(-dt / tau);
    memory.yaw += (rawYaw - memory.yaw) * blend;
    memory.pitch += (rawPitch - memory.pitch) * blend;
    return { stickYaw: memory.yaw, stickPitch: memory.pitch, yawErr: yawErr, pitchErr: pitchErr };
  }

  function liveEnemy(ctx, liveCtx, pilot) {
    if (!liveCtx || !liveCtx.enemyPos || pilot.decision >= 0.5) return ctx;
    return {
      now: ctx.now,
      mode: ctx.mode,
      self: ctx.self,
      waypoint: liveCtx.waypoint || ctx.waypoint,
      enemyPos: liveCtx.enemyPos,
      enemyVel: liveCtx.enemyVel,
      enemyDist: liveCtx.enemyDist,
      neighbor: ctx.neighbor,
      shotSpeed: ctx.shotSpeed,
      aliveCount: liveCtx.aliveCount || ctx.aliveCount
    };
  }

  /* A pair that holds one distance for a while is flying the turn circle.
     Cut inside, reverse, or extend so the range has to change. */
  function breakStandoff(aim, ctx, memory, gap) {
    if (!memory || ctx.mode !== "dogfight" || !ctx.enemyPos) return aim;
    var now = ctx.now || 0;
    if (!memory.rangeMark) memory.rangeMark = { d: gap, t: now };
    if (Math.abs(gap - memory.rangeMark.d) > 35) {
      memory.rangeMark = { d: gap, t: now };
      memory.orbit = 0;
      memory.breakEnergy = "";
      return aim;
    }
    var held = now - memory.rangeMark.t;
    memory.orbit = held;
    if (held < 1.6 || gap < 110 || gap > 260) {
      memory.breakEnergy = "";
      return aim;
    }
    var selfp = ctx.self.pos;
    var enemy = ctx.enemyPos;
    var slot = (ctx.self.index || 0) + Math.floor(held / 1.3);
    var kind = slot % 3;
    var acrossX = -(enemy.z - selfp.z);
    var acrossZ = enemy.x - selfp.x;
    var alen = Math.hypot(acrossX, acrossZ) || 1;
    if (kind === 0) {
      memory.breakEnergy = "brake";
      return {
        x: selfp.x + (enemy.x - selfp.x) * 0.35,
        y: enemy.y,
        z: selfp.z + (enemy.z - selfp.z) * 0.35
      };
    }
    if (kind === 1) {
      memory.breakEnergy = "reverse";
      return {
        x: selfp.x - (enemy.x - selfp.x),
        y: selfp.y + 20,
        z: selfp.z - (enemy.z - selfp.z)
      };
    }
    memory.breakEnergy = "extend";
    return {
      x: enemy.x + acrossX / alen * 90,
      y: enemy.y,
      z: enemy.z + acrossZ / alen * 90
    };
  }

  function applyUnstick(input, memory, ctx, body) {
    if (!memory || !body || !body.pos) return input;
    var now = ctx.now || 0;
    if (!memory.trail) memory.trail = [];
    memory.trail.push({ t: now, x: body.pos.x, y: body.pos.y, z: body.pos.z });
    while (memory.trail.length && now - memory.trail[0].t > 8) memory.trail.shift();
    var stuck = memory.unstickUntil && now < memory.unstickUntil;
    if (!stuck && memory.trail.length > 4 && now - memory.trail[0].t >= 7.5) {
      var a = memory.trail[0];
      var travel = Math.hypot(body.pos.x - a.x, body.pos.y - a.y, body.pos.z - a.z);
      if (travel < 20) {
        memory.unstickUntil = now + 1.4;
        memory.unstickSign = (ctx.self.index || 0) % 2 ? 1 : -1;
        stuck = true;
      }
    }
    if (!stuck) return input;
    input.forward = 1;
    input.brake = 0;
    input.boost = 1;
    input.stickYaw = memory.unstickSign || 1;
    return input;
  }

  function think(ctx, pilot, rng, memory, liveSelf, liveCtx) {
    var input = Phys.blankInput();
    if (!ctx.self || ctx.self.alive === false) return input;
    if (ctx.mode === "dogfight" && pilot.decision < 0.5) ctx = liveEnemy(ctx, liveCtx, pilot);
    var aim = ctx.waypoint;
    if ((ctx.mode === "dogfight" || ctx.mode === "melee") && ctx.enemyPos) {
      var gap = ctx.enemyDist > 0 ? ctx.enemyDist : Vec.dist(ctx.self.pos, ctx.enemyPos);
      var shot = ctx.shotSpeed > 0 ? ctx.shotSpeed : 980;
      var ev = ctx.enemyVel || { x: 0, y: 0, z: 0 };
      var sv = (liveSelf && liveSelf.vel) || ctx.self.vel || { x: 0, y: 0, z: 0 };
      var tof = gap / shot;
      if (gap < 800) {
        for (var iter = 0; iter < 3; iter++) {
          var px = ctx.enemyPos.x + (ev.x - sv.x * 0.35) * tof;
          var py = ctx.enemyPos.y + (ev.y - sv.y * 0.35) * tof;
          var pz = ctx.enemyPos.z + (ev.z - sv.z * 0.35) * tof;
          tof = Math.sqrt((px - ctx.self.pos.x) * (px - ctx.self.pos.x) + (py - ctx.self.pos.y) * (py - ctx.self.pos.y) + (pz - ctx.self.pos.z) * (pz - ctx.self.pos.z)) / shot;
        }
      } else tof = 0;
      var skill = 0.75 + 0.25 * Math.min(1.2, pilot.lookahead || 0);
      tof *= skill;
      aim = {
        x: ctx.enemyPos.x + (ev.x - sv.x * 0.35) * tof,
        y: ctx.enemyPos.y + (ev.y - sv.y * 0.35) * tof,
        z: ctx.enemyPos.z + (ev.z - sv.z * 0.35) * tof
      };
      var gapNow = ctx.enemyDist > 0 ? ctx.enemyDist : Vec.dist(ctx.self.pos, ctx.enemyPos);
      aim = breakStandoff(aim, ctx, memory, gapNow);
      if (ctx.self.hp < 18 && rng() < pilot.decision * 0.35) {
        aim = {
          x: ctx.self.pos.x * 2 - aim.x,
          y: ctx.self.pos.y + 30,
          z: ctx.self.pos.z * 2 - aim.z
        };
      }
    }
    if (!aim) {
      input.forward = 1;
      return input;
    }
    var err = pilot.aimError;
    if (rng() > pilot.decision) err += 0.22;
    var noisy = {
      x: aim.x + Util.gauss(rng) * err * 36,
      y: aim.y + Util.gauss(rng) * err * 18,
      z: aim.z + Util.gauss(rng) * err * 36
    };
    /* Where to go comes from the delayed picture. Tiers whose delay is long enough
       to wind up the proportional stick, but short enough that the picture is
       still the same turn, steer with the nose they have now. A very slow
       reaction keeps steering from the picture it was given. */
    var useLive = pilot.reaction < 0.3 && liveSelf;
    var steer = steerToward(useLive ? liveSelf : ctx.self, noisy, useLive ? memory : null, 0);
    input.stickYaw = steer.stickYaw;
    input.stickPitch = steer.stickPitch;
    if (memory) memory.lastYawAbs = Math.abs(steer.yawErr);
    if (ctx.mode === "dogfight") {
      input.stickYaw = Util.clamp(-steer.yawErr / 0.15, -1, 1);
      input.stickPitch = Util.clamp(-steer.pitchErr / 0.2, -1, 1);
    }
    /* Turn radius is speed / yaw-rate. At cruise the ship cannot pivot inside a ring,
       so a wide heading error means brake, the same X key a player uses to slow down. */
    var absYaw = Math.abs(steer.yawErr);
    var brakeAt = 0.5 + (1 - pilot.decision) * 0.55;
    var body = useLive ? liveSelf : ctx.self;
    var speed = Vec.len(body.vel || { x: 0, y: 0, z: 0 });
    var brakeAbove = ctx.mode === "dogfight" ? 90 : 48;
    if (absYaw > brakeAt && speed > brakeAbove) {
      input.forward = 0;
      input.brake = 1;
      input.boost = 0;
    } else {
      input.forward = 1;
      input.boost = absYaw < 0.32 && Math.abs(steer.pitchErr) < 0.28 && rng() < (0.25 + pilot.decision * 0.75) ? 1 : 0;
    }
    if ((ctx.mode === "dogfight" || ctx.mode === "melee") && ctx.enemyPos) {
      var shooter = ctx.mode === "dogfight" && liveSelf ? liveSelf : body;
      var aimPoint = noisy;
      if (ctx.mode === "dogfight" && liveCtx && liveCtx.enemyPos) {
        var epos = liveCtx.enemyPos;
        var evel = liveCtx.enemyVel || { x: 0, y: 0, z: 0 };
        var svel = shooter.vel || { x: 0, y: 0, z: 0 };
        var gapLive = Vec.dist(shooter.pos, epos);
        var flight = gapLive / 980;
        if (gapLive < 800) {
          for (var lead = 0; lead < 3; lead++) {
            var lx = epos.x + (evel.x - svel.x * 0.35) * flight;
            var ly = epos.y + (evel.y - svel.y * 0.35) * flight;
            var lz = epos.z + (evel.z - svel.z * 0.35) * flight;
            flight = Math.sqrt((lx - shooter.pos.x) * (lx - shooter.pos.x) + (ly - shooter.pos.y) * (ly - shooter.pos.y) + (lz - shooter.pos.z) * (lz - shooter.pos.z)) / 980;
          }
        }
        aimPoint = {
          x: epos.x + (evel.x - svel.x * 0.35) * flight,
          y: epos.y + (evel.y - svel.y * 0.35) * flight,
          z: epos.z + (evel.z - svel.z * 0.35) * flight
        };
      }
      var to = Vec.normalize(Vec.sub(aimPoint, shooter.pos));
      var nose = Phys.forward(shooter.yaw, shooter.pitch);
      var ang = Math.acos(Util.clamp(Vec.dot(nose, to), -1, 1));
      var gate = Math.min(0.5, Math.atan(16 / Math.max(24, gap)) + 0.05 + pilot.aimError * 0.1);
      if (ctx.mode === "dogfight") input.boost = 0;
      var aligned = ang < gate;
      var acquireNeed = pilot.id === "easy" ? 0.18 : pilot.id === "normal" ? 0.14 : pilot.id === "hard" ? 0.1 : 0.08;
      if (memory) {
        if (aligned) memory.acquire = (memory.acquire || 0) + (memory.dt || 0.016);
        else memory.acquire = 0;
      }
      var acquired = !memory || memory.acquire >= acquireNeed;
      var shooting = aligned && acquired && rng() < (0.35 + pilot.decision * 0.65);
      input.fire = shooting ? 1 : 0;
      if (ctx.mode === "melee") {
        input.attack = shooting ? 1 : 0;
        var style = ctx.self.loadout && ctx.self.loadout.style;
        input.kick = style && style.role === "combo" && shooting ? 1 : 0;
        input.grab = style && style.role === "close" && ctx.enemyDist < 3 ? 1 : 0;
        input.block = ctx.enemyDist > 0 && ctx.enemyDist < 3.2 && rng() < pilot.decision ? 1 : 0;
        input.roll = ctx.enemyDist > 0 && ctx.enemyDist < 2.4 && rng() < pilot.decision * 0.35 ? 1 : 0;
        if (input.block) input.attack = 0;
      }
      if (ctx.enemyDist > 0 && ctx.enemyDist < 36 && pilot.decision > 0.85) input.boost = 0;
      if (memory && memory.breakEnergy === "brake") {
        input.forward = 0;
        input.brake = 1;
        input.boost = 0;
      } else if (memory && memory.breakEnergy === "extend") {
        input.forward = 1;
        input.brake = 0;
        input.boost = 1;
      }
    }
    if (ctx.neighbor) {
      var away = Vec.sub(body.pos, ctx.neighbor);
      var nearGap = Vec.len(away);
      if (nearGap < 22 && nearGap > 0.5) {
        var bias = steerToward(ctx.self, Vec.add(ctx.self.pos, away), null, 0);
        input.stickYaw = Util.clamp(input.stickYaw * 0.85 + bias.stickYaw * 0.15, -1, 1);
      }
    }
    return applyUnstick(input, memory, ctx, body);
  }

  function createBrain(diff, rng) {
    var pilot = typeof diff === "string" || !diff ? Diff.get(diff) : Object.assign(Diff.get(diff.id), diff);
    var samples = [];
    var memory = { yaw: 0, pitch: 0, dt: 1 / 60, last: 0 };
    return {
      pilot: pilot,
      decide: function (ctx) {
        var snap = snapshot(ctx);
        var dt = snap.now - memory.last;
        memory.dt = dt > 0 && dt < 0.2 ? dt : 1 / 60;
        memory.last = snap.now;
        samples.push({ t: snap.now, ctx: snap });
        var horizon = Math.max(2, pilot.reaction * 6);
        while (samples.length > 1 && snap.now - samples[0].t > horizon) samples.shift();
        var want = snap.now - pilot.reaction;
        var pick = null;
        for (var i = 0; i < samples.length; i++) if (samples[i].t <= want + 1e-6) pick = samples[i];
        if (!pick) return Phys.blankInput();
        return think(pick.ctx, pilot, rng, memory, snap.self, snap);
      }
    };
  }

  /* Digital keys for the live game. ArrowUp is pitch (Ql), not a replacement for W.
     Holding W plus an arrow matches Cp: W wins the throttle ternary, the arrow still pitches. */
  function inputToCodes(input) {
    var codes = [];
    if (!input) return codes;
    if (input.forward) codes.push("KeyW");
    if (input.back) codes.push("KeyS");
    if (input.left || input.stickYaw < -0.22) codes.push("KeyA");
    if (input.right || input.stickYaw > 0.22) codes.push("KeyD");
    if (input.pitchUp || input.stickPitch < -0.22) codes.push("ArrowUp");
    if (input.pitchDown || input.stickPitch > 0.22) codes.push("ArrowDown");
    if (input.boost) codes.push("ShiftLeft");
    if (input.brake) codes.push("KeyX");
    if (input.fire || input.attack) codes.push("KeyF");
    if (input.kick) codes.push("KeyR");
    if (input.grab) codes.push("KeyT");
    if (input.block) codes.push("KeyG");
    if (input.power) codes.push("KeyQ");
    if (input.act) codes.push("KeyE");
    return codes;
  }

  var api = { createBrain: createBrain, think: think, steerToward: steerToward, inputToCodes: inputToCodes };
  root.MzAi = root.MzAi || {};
  root.MzAi.brain = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
