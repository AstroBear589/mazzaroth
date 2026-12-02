const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const feel = require("../../mz-ai/feel.js");
const Phys = require("../../mz-ai/physics.js");

const targets = JSON.parse(fs.readFileSync(path.join(__dirname, "targets.json"), "utf8"));

test("every feel target is published, estimated, or a placeholder", () => {
  assert.equal(targets.version, "1.0.0");
  assert.equal(targets.fps, 60);
  const ids = Object.keys(targets.mechanics);
  assert.ok(ids.length >= 30);
  for (const id of ids) {
    const row = targets.mechanics[id];
    assert.ok(["published", "estimated", "placeholder"].includes(row.source), id);
    if (row.source === "placeholder" || row.source === "estimated") {
      assert.equal(row.value, null, id);
    }
    if (row.source === "published") {
      assert.equal(typeof row.value, "number", id);
      assert.ok(row.citation && row.citation.length > 20, id);
    }
  }
  assert.equal(targets.mechanics["melee.lightStartupFrames"].value, 7);
  assert.equal(targets.mechanics["melee.cancelWindowFrames"].value, 11);
  assert.equal(targets.mechanics["melee.hitAdvantageFrames"].value, 4);
  assert.equal(targets.mechanics["melee.blockAdvantageFrames"].value, -2);
});

test("the feel report scores only real comparisons and does not retune", () => {
  const cap = Phys.CAP;
  const report = feel.run(targets);
  assert.equal(Phys.CAP, cap);
  assert.equal(report.tuningChanged, false);
  assert.equal(report.label, "TESTNET");
  const byId = {};
  for (const row of report.rows) byId[row.id] = row;
  const startup = byId["melee.lightStartupFrames"];
  assert.ok(startup.measured > 0);
  assert.ok(startup.status === "pass" || startup.status === "fail");
  assert.equal(startup.target, 7);
  assert.equal(startup.source, "published");
  assert.equal(byId["melee.cancelWindowFrames"].status, "not-in-build");
  assert.equal(byId["shoot.adsTimeMs"].status, "not-in-build");
  assert.equal(byId["melee.dodgeInvulnFrames"].status, "needs-target");
  assert.ok(byId["melee.dodgeInvulnFrames"].measured > 0);
  assert.equal(byId["ship.yawDegPerSec"].status, "needs-target");
  assert.ok(byId["ship.yawDegPerSec"].measured > 0);
  assert.ok(report.observed.swingGapFrames > 0);
  assert.ok(["pass", "fail"].includes(report.performance.heapStatus));
  assert.equal(report.performance.heapBudgetBytes, 1073741824);
  const scored = report.rows.filter((row) => row.status === "pass" || row.status === "fail");
  for (const row of scored) assert.equal(row.source, "published");
});
