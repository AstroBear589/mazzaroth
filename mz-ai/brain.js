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
        hp: ctx.self.hp, alive: ctx.self.alive !== false
      },
      waypoint: p(ctx.waypoint),
      enemyPos: p(ctx.enemyPos),
      enemyVel: p(ctx.enemyVel),
      enemyDist: ctx.enemyDist || 0,
      neighbor: p(ctx.neighbor)
    };
  }

  function steerToward(self, target) {
    var dir = Vec.sub(target, self.pos);
    var want = Phys.yawPitchOf(dir);
    var yawErr = Util.wrapAngle(want.yaw - self.yaw);
    var pitchErr = want.pitch - self.pitch;
    return {
      /* Positive stickYaw is stick-right, which is positive o in Cp, which yaws toward +X. */
      stickYaw: Util.clamp(-yawErr / 0.9, -1, 1),
      stickPitch: Util.clamp(-pitchErr / 0.4, -1, 1),
      yawErr: yawErr,
      pitchErr: pitchErr
    };
  }

  function think(ctx, pilot, rng) {
    var input = Phys.blankInput();
    if (!ctx.self || ctx.self.alive === false) return input;
    var aim = ctx.waypoint;
    if ((ctx.mode === "dogfight" || ctx.mode === "melee") && ctx.enemyPos) {
      var lead = 0.04 + pilot.lookahead * 0.12;
      aim = {
        x: ctx.enemyPos.x + (ctx.enemyVel ? ctx.enemyVel.x : 0) * lead,
        y: ctx.enemyPos.y + (ctx.enemyVel ? ctx.enemyVel.y : 0) * lead,
        z: ctx.enemyPos.z + (ctx.enemyVel ? ctx.enemyVel.z : 0) * lead
      };
      if (ctx.self.hp < 32 && rng() < pilot.decision) {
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
    var steer = steerToward(ctx.self, noisy);
    input.stickYaw = steer.stickYaw;
    input.stickPitch = steer.stickPitch;
    /* Turn radius is speed / yaw-rate. At cruise the ship cannot pivot inside a ring,
       so a wide heading error means brake, the same X key a player uses to slow down. */
    var absYaw = Math.abs(steer.yawErr);
    var brakeAt = 0.5 + (1 - pilot.decision) * 0.55;
    var speed = Vec.len(ctx.self.vel || { x: 0, y: 0, z: 0 });
    if (absYaw > brakeAt && speed > 48) {
      input.forward = 0;
      input.brake = 1;
      input.boost = 0;
    } else {
      input.forward = 1;
      input.boost = absYaw < 0.32 && Math.abs(steer.pitchErr) < 0.28 && rng() < (0.25 + pilot.decision * 0.75) ? 1 : 0;
    }
    if ((ctx.mode === "dogfight" || ctx.mode === "melee") && ctx.enemyPos) {
      var to = Vec.normalize(Vec.sub(noisy, ctx.self.pos));
      var nose = Phys.forward(ctx.self.yaw, ctx.self.pitch);
      var ang = Math.acos(Util.clamp(Vec.dot(nose, to), -1, 1));
      var gate = 0.22 + pilot.aimError * 0.5;
      var shooting = ang < gate && rng() < (0.35 + pilot.decision * 0.65);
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
    }
    if (ctx.neighbor) {
      var away = Vec.sub(ctx.self.pos, ctx.neighbor);
      var gap = Vec.len(away);
      if (gap < 22 && gap > 0.5) {
        var bias = steerToward(ctx.self, Vec.add(ctx.self.pos, away));
        input.stickYaw = Util.clamp(input.stickYaw * 0.85 + bias.stickYaw * 0.15, -1, 1);
      }
    }
    return input;
  }

  function createBrain(diff, rng) {
    var pilot = typeof diff === "string" || !diff ? Diff.get(diff) : Object.assign(Diff.get(diff.id), diff);
    var samples = [];
    return {
      pilot: pilot,
      decide: function (ctx) {
        var snap = snapshot(ctx);
        samples.push({ t: snap.now, ctx: snap });
        var horizon = Math.max(2, pilot.reaction * 6);
        while (samples.length > 1 && snap.now - samples[0].t > horizon) samples.shift();
        var want = snap.now - pilot.reaction;
        var pick = null;
        for (var i = 0; i < samples.length; i++) if (samples[i].t <= want + 1e-6) pick = samples[i];
        if (!pick) return Phys.blankInput();
        return think(pick.ctx, pilot, rng);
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
