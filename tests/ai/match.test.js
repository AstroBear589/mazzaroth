const test = require("node:test");
const assert = require("node:assert/strict");
const { createMatch } = require("../../mz-ai/match.js");
const View = require("../../mz-ai/view.js");
const fs = require("fs");

test("AI versus AI finishes a ring race and a dogfight on the shared ship step", () => {
  const race = createMatch({ mode: "race", seed: 42, difficulty: "hard", bots: 4, rings: 6, maxTime: 90 });
  const raceResult = race.run(90);
  assert.equal(raceResult.ok, true, JSON.stringify(raceResult.incidents));
  assert.ok(raceResult.places.every((p) => p.done), JSON.stringify(raceResult.places));
  assert.ok(raceResult.t < 90);

  const fight = createMatch({ mode: "dogfight", seed: 42, difficulty: "hard", bots: 4, maxTime: 60 });
  const fightResult = fight.run(60);
  assert.equal(fightResult.ok, true, JSON.stringify(fightResult.incidents));
  assert.ok(fightResult.stats.fired >= 8, "shots " + fightResult.stats.fired);
  assert.ok(fightResult.stats.damage > 0, "damage " + fightResult.stats.damage);
});

test("legendary beats easy on the same course without a higher speed cap", () => {
  const easy = createMatch({ mode: "race", seed: 7, difficulty: "easy", bots: 2, rings: 4, maxTime: 90 }).run(90);
  const legend = createMatch({ mode: "race", seed: 7, difficulty: "legendary", bots: 2, rings: 4, maxTime: 90 }).run(90);
  assert.equal(easy.ok && legend.ok, true);
  assert.ok(legend.t < easy.t, "legendary " + legend.t + " easy " + easy.t);
});

test("a human slot receives only the input the caller passes", () => {
  const match = createMatch({ mode: "race", seed: 3, difficulty: "normal", bots: 2, human: true, rings: 4, harness: false });
  const human = match.world.crafts[0];
  assert.equal(human.human, true);
  const before = human.pos.z;
  match.step(1 / 60, null);
  match.step(1 / 60, null);
  assert.ok(human.pos.z <= before + 1);
});

test("spectator projection keeps a point in front of the camera on screen", () => {
  const cam = { eye: { x: 0, y: 0, z: 10 }, look: { x: 0, y: 0, z: 0 }, fov: Math.PI / 3 };
  const p = View.project(cam, { x: 0, y: 0, z: 0 }, 200, 100);
  assert.ok(Math.abs(p.x - 100) < 1);
  assert.ok(Math.abs(p.y - 50) < 1);
  assert.equal(View.project(cam, { x: 0, y: 0, z: 20 }, 200, 100), null);
});

test("the live ship hook is read-only and present", () => {
  const src = fs.readFileSync("game.js", "utf8");
  assert.match(src, /pos:\(\)=>d\.pos\?/);
  assert.match(src, /race:\(\)=>\{try\{if\(!Dr/);
  const boot = fs.readFileSync("mz-ai/boot.js", "utf8");
  assert.match(boot, /if \(!\/\[\?&\]mzai/);
});
