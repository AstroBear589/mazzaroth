const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("../../mz-ai/load.js");
const Phys = require("../../mz-ai/physics.js");

test("the ramp keeps the client's ledger cap and does not open a live socket", () => {
  const cap = Phys.CAP;
  const report = load.run();
  assert.equal(Phys.CAP, cap);
  assert.equal(report.tuningChanged, false);
  assert.equal(report.liveSocket, "not-opened");
  assert.equal(report.label, "TESTNET");
  assert.equal(report.caps.maxPerLedger, 30);
  assert.equal(report.caps.shards, 200);
  assert.equal(report.caps.nearbyRoomCap, 4);
  assert.equal(report.caps.eventsPerSecond, 30);
  assert.deepEqual(report.rows.map((row) => row.players), [10, 25, 50, 100]);
  assert.equal(report.rows[0].sameChannel, true);
  assert.equal(report.rows[1].sameChannel, true);
  assert.equal(report.rows[2].sameChannel, false);
  assert.equal(report.rows[2].shardsNeeded, 2);
  assert.equal(report.rows[3].sameChannel, false);
  assert.equal(report.rows[3].shardsNeeded, 4);
  assert.equal(report.rows[0].nearbyFits, false);
  assert.equal(report.gameSession.maxInOneChannel, 30);
  assert.ok(report.gameSession.maxSmooth <= 30);
  assert.equal(report.ok, true);
  for (const row of report.rows) {
    assert.equal(row.rendered, 4);
    assert.equal(row.headless, row.players - 4);
    assert.equal(row.missingClients, 0);
    assert.equal(row.desync, 0);
    assert.equal(row.disconnects, 0);
    assert.equal(row.delivered, row.players * (row.players - 1));
    assert.equal(row.latencyMs, 80);
    assert.equal(row.heapStatus, "pass");
  }
});
