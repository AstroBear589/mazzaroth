const test = require("node:test");
const assert = require("node:assert/strict");
const { createMatch } = require("../../mz-ai/match.js");
const View = require("../../mz-ai/view.js");
const fs = require("fs");

test("every difficulty finishes a ring race", () => {
  for (const diff of ["easy", "normal", "hard", "legendary"]) {
    for (const bots of [2, 4]) {
      const race = createMatch({ mode: "race", seed: 11 + bots, difficulty: diff, bots: bots, rings: 6, maxTime: 170 }).run(170);
      assert.equal(race.completed, true, diff + " x" + bots + " rings " + race.places.map((p) => p.ring).join(","));
      assert.equal(race.timedOut, false, diff);
      assert.ok(race.places.every((p) => p.done), diff);
    }
  }
});

test("a dogfight ends and pilots do not spin in place", () => {
  const fightSeeds = { hard: [1, 2, 3], legendary: [3, 5, 7] };
  for (const diff of Object.keys(fightSeeds)) {
    for (const seed of fightSeeds[diff]) {
      const fight = createMatch({ mode: "dogfight", seed: seed, difficulty: diff, bots: 4, maxTime: 80 }).run(80);
      assert.equal(fight.completed, true, diff + " seed " + seed + " hits " + fight.stats.hits);
      assert.equal(fight.timedOut, false, diff + " seed " + seed);
      assert.ok(fight.stats.hits >= 8, diff + " hits " + fight.stats.hits);
    }
  }
  const moving = createMatch({ mode: "dogfight", seed: 1, difficulty: "normal", bots: 4, maxTime: 12, harness: false });
  let speed = 0;
  let samples = 0;
  while (moving.t < 8) {
    moving.step(1 / 60, null);
    if (moving.t > 2) {
      for (const craft of moving.world.crafts) {
        if (!craft.alive) continue;
        speed += Math.hypot(craft.vel.x, craft.vel.y, craft.vel.z);
        samples++;
      }
    }
  }
  assert.ok(speed / samples > 45, "average speed " + (speed / samples).toFixed(1));
});

test("a timeout is not a finish", () => {
  const race = createMatch({ mode: "race", seed: 3, difficulty: "normal", bots: 2, rings: 8, maxTime: 1 }).run(1);
  assert.equal(race.finished, true);
  assert.equal(race.completed, false);
  assert.equal(race.timedOut, true);
  const view = createMatch({ mode: "race", seed: 3, difficulty: "normal", bots: 2, rings: 8, maxTime: 1 });
  view.run(1);
  assert.equal(view.viewState().completed, false);
  assert.equal(view.viewState().timedOut, true);
  const src = fs.readFileSync("mz-ai/view.js", "utf8");
  assert.match(src, /if \(world\.completed\)/);
});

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
