const test = require("node:test");
const assert = require("node:assert/strict");
const { createMatch } = require("../../mz-ai/match.js");
const Know = require("../../mz-ai/knowledge.js");
const Loads = require("../../mz-ai/loadouts.js");
const Teams = require("../../mz-ai/teams.js");
const Lock = require("../../mz-ai/yanuwn-lock.js");
const Play = require("../../mz-ai/playthrough.js");
const Tour = require("../../mz-ai/tournament.js");

test("loadouts use only client items and stay unique inside a match of 12", () => {
  const looks = Loads.deal(12, 42);
  assert.equal(looks.length, 12);
  const keys = {};
  const outfits = {};
  looks.forEach(function (L) {
    assert.ok(Know.looks.outfits.some(function (o) { return o.id === L.outfit.id; }));
    assert.ok(Know.looks.weapons.some(function (o) { return o.id === L.weapon.id; }));
    assert.ok(Know.looks.ships.some(function (o) { return o.id === L.ship.id; }));
    assert.equal(Know.guideOnlyGear.indexOf(L.weapon.name), -1);
    keys[Loads.keyOf(L)] = 1;
    outfits[L.outfit.id] = 1;
  });
  assert.equal(Object.keys(keys).length, 12);
  assert.equal(Object.keys(outfits).length, 12);
  assert.deepEqual(Loads.deal(4, 42).map(Loads.keyOf), Loads.deal(4, 42).map(Loads.keyOf));
});

test("free-for-all accepts 2 and 12, and team formats are fixed squads", () => {
  const two = createMatch({ mode: "dogfight", players: 2, seed: 1, maxTime: 2, harness: false });
  assert.equal(two.world.crafts.length, 2);
  const twelve = createMatch({ mode: "dogfight", format: "teams3", seed: 2, maxTime: 2, harness: false });
  assert.equal(twelve.world.crafts.length, 12);
  const counts = {};
  twelve.world.crafts.forEach(function (c) { counts[c.team] = (counts[c.team] || 0) + 1; });
  assert.deepEqual(counts, { ares: 4, phobos: 4, gold: 4 });
  const six = Teams.assign(12, "teams2");
  assert.equal(six.filter(function (t) { return t.id === "ares"; }).length, 6);
  assert.equal(Teams.canHit({ team: "ares", alive: true }, { team: "ares", alive: true }, false), false);
  assert.equal(Teams.canHit({ team: "ares", alive: true }, { team: "phobos", alive: true }, false), true);
  assert.equal(Teams.canHit({ team: "ares", alive: true }, { team: "ares", alive: true }, true), true);
});

test("a twelve-ship dogfight and a foot fight both stay inside the harness", () => {
  const crowd = createMatch({ mode: "dogfight", players: 12, seed: 11, difficulty: "hard", maxTime: 6 }).run(6);
  assert.equal(crowd.ok, true, JSON.stringify(crowd.incidents));
  assert.equal(crowd.players, 12);
  assert.equal(crowd.loadouts.length, 12);
  const feet = createMatch({ mode: "melee", players: 2, seed: 4, difficulty: "legendary", guardian: true, maxTime: 16, harness: false }).run(16);
  assert.ok(feet.stats.swings > 0, "swings " + feet.stats.swings);
  assert.equal(feet.places[1].hp <= 220, true);
});

test("the playthrough meets Bearable Guy and records Yanuwn only once", () => {
  const first = Play.create({ seed: 3, scale: 0.05, ignoreShipped: true, difficulty: "legendary", harness: false });
  const result = first.run(240);
  assert.equal(result.metBearable, true, result.done.join(","));
  assert.equal(result.metYanuwn, true, result.done.join(","));
  assert.ok(result.done.indexOf("tablet-9") >= 0);
  const note = first.finishRecording("yanuwn-once");
  assert.equal(note.locked, true);
  assert.throws(function () { first.finishRecording("again"); }, function (e) { return e.code === "MZ_AI_YANUWN_LOCKED"; });
  const second = Play.create({ seed: 3, scale: 0.05, lock: first.lock, harness: false });
  const again = second.run(30);
  assert.equal(again.metYanuwn, false);
  assert.equal(again.done.indexOf("yanuwn"), -1);
});

test("an AI bracket names a champion without a player-facing screen", () => {
  const table = Tour.create({ players: 4, seed: 9, kind: "single", mode: "melee", maxTime: 8, difficulty: "hard" });
  assert.equal(table.games.length, 3);
  assert.ok(table.champion);
  assert.ok(table.players.indexOf(table.champion) >= 0);
});

test("the shipped Yanuwn lock blocks every later automated seek", () => {
  assert.equal(Lock.SHIPPED.locked, true);
  assert.equal(Lock.SHIPPED.recording, "yanuwn-once");
  assert.equal(Lock.createLock().maySeek(), false);
  assert.throws(function () { Lock.createLock().noteRecording({ recording: "second" }); }, function (e) {
    return e.code === "MZ_AI_YANUWN_LOCKED";
  });
});

test("knowledge keeps guide-only weapons out of the equip list", () => {
  assert.equal(Know.tablets.length, 9);
  assert.equal(Know.belt.length, 6);
  assert.equal(Know.secrets.bearable.site, "ceres");
  assert.equal(Know.secrets.yanuwn.lat, 1.185);
  assert.equal(Know.guideOnlyGear.indexOf("Ares War Rifle") >= 0, true);
  assert.equal(Know.looks.weapons.some(function (w) { return w.name === "Ares War Rifle"; }), false);
});
