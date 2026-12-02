const test = require("node:test");
const assert = require("node:assert/strict");
const Brain = require("../../mz-ai/brain.js");
const Diff = require("../../mz-ai/difficulty.js");
const Phys = require("../../mz-ai/physics.js");
const { mulberry32 } = require("../../mz-ai/util.js");

function ctx(now) {
  return {
    now: now,
    mode: "race",
    self: { pos: { x: 0, y: 90, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, hp: 100, alive: true },
    waypoint: { x: 80, y: 90, z: -30 },
    neighbor: null
  };
}

test("tiers only change judgment, not the shape of an input frame", () => {
  assert.ok(Diff.get("legendary").aimError < Diff.get("easy").aimError);
  assert.ok(Diff.get("legendary").reaction < Diff.get("hard").reaction);
  const brain = Brain.createBrain("legendary", mulberry32(2));
  const early = brain.decide(ctx(0));
  assert.equal(early.forward, 0);
  const later = brain.decide(ctx(1));
  assert.ok(later.stickYaw > 0.2, "a ring to the right needs stick right, got " + later.stickYaw);
  assert.ok(later.forward === 1 || later.brake === 1);
  assert.equal(typeof later.fire, "number");
  assert.equal(later.pos, undefined);
});

test("key codes are the ship loop's keys, not a teleport", () => {
  const codes = Brain.inputToCodes({ forward: 1, stickYaw: 0.8, stickPitch: -0.8, boost: 1, fire: 1 });
  for (const code of ["KeyW", "KeyD", "ArrowUp", "ShiftLeft", "KeyF"]) {
    assert.ok(codes.indexOf(code) >= 0, code);
  }
  assert.equal(codes.indexOf("pos"), -1);
  const blank = Phys.blankInput();
  assert.deepEqual(Brain.inputToCodes(blank), []);
});
