const test = require("node:test");
const assert = require("node:assert/strict");
const Phys = require("../../mz-ai/physics.js");

test("forward yaw 0 points down -Z and a right stick yaws toward +X", () => {
  const nose = Phys.forward(0, 0);
  assert.ok(Math.abs(nose.x) < 1e-6);
  assert.ok(Math.abs(nose.y) < 1e-6);
  assert.ok(nose.z < -0.99);

  const craft = Phys.createCraft({ pos: { x: 0, y: 90, z: 0 }, yaw: 0, vel: { x: 0, y: 0, z: -80 } });
  const input = Phys.blankInput();
  input.forward = 1;
  input.stickYaw = 1;
  for (let i = 0; i < 90; i++) Phys.integrateShip(craft, input, 1 / 60, { floorY: 9 });
  const turned = Phys.forward(craft.yaw, craft.pitch);
  assert.ok(turned.x > 0.25, "stick right should yaw toward +X, got " + turned.x);
});

test("stick up raises the nose and the floor stops a dive", () => {
  const craft = Phys.createCraft({ pos: { x: 0, y: 90, z: 0 }, yaw: 0, vel: { x: 0, y: 0, z: -40 } });
  const up = Phys.blankInput();
  up.forward = 1;
  up.stickPitch = -1;
  for (let i = 0; i < 80; i++) Phys.integrateShip(craft, up, 1 / 60, { floorY: 9 });
  assert.ok(craft.pitch > 0.15, "pitch " + craft.pitch);

  const dive = Phys.createCraft({ pos: { x: 0, y: 12, z: 0 }, yaw: 0, pitch: -1.1, vel: { x: 0, y: -200, z: -20 } });
  const hold = Phys.blankInput();
  hold.forward = 1;
  hold.stickPitch = 1;
  for (let i = 0; i < 60; i++) Phys.integrateShip(dive, hold, 1 / 60, { floorY: 9 });
  assert.ok(dive.pos.y >= 9);
});

test("zero input does not chase a waypoint, and boost cannot exceed the ship cap", () => {
  const craft = Phys.createCraft({ pos: { x: 0, y: 90, z: 0 }, yaw: Math.PI, vel: { x: 0, y: 0, z: 40 } });
  for (let i = 0; i < 120; i++) Phys.integrateShip(craft, Phys.blankInput(), 1 / 60, { floorY: 9 });
  assert.ok(craft.pos.z > 10);
  assert.ok(Math.abs(craft.pos.x) < 5);

  const fast = Phys.createCraft({ pos: { x: 0, y: 90, z: 0 }, yaw: 0, vel: { x: 0, y: 0, z: -100 } });
  const input = Phys.blankInput();
  input.forward = 1;
  input.boost = 1;
  let peak = 0;
  for (let i = 0; i < 300; i++) {
    Phys.integrateShip(fast, input, 1 / 60, { floorY: 9 });
    const sp = Math.hypot(fast.vel.x, fast.vel.y, fast.vel.z);
    if (sp > peak) peak = sp;
  }
  assert.ok(peak <= Phys.CAP * 1.01, "peak " + peak + " cap " + Phys.CAP);
  assert.ok(peak > Phys.CRUISE, "boost should beat cruise");
});
