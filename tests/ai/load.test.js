const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("../../mz-ai/load.js");
const Phys = require("../../mz-ai/physics.js");

function assertRow(row) {
  assert.equal(row.rendered, 4);
  assert.equal(row.headless, row.players - 4);
  assert.equal(row.missingClients, 0);
  assert.equal(row.drops, 0);
  assert.equal(row.desync, 0);
  assert.equal(row.nan, 0);
  assert.equal(row.disconnects, row.players - 1);
  assert.equal(row.delivered, row.players * (row.players - 1));
  assert.equal(row.latencyMs, 80);
  assert.equal(row.latency.p50, 80);
  assert.equal(row.latency.p95, 80);
  assert.equal(row.latency.p99, 80);
  assert.equal(row.perClient.length, row.players);
  assert.equal(row.perClient[0].drops, 0);
  assert.equal(row.perClient[0].desync, 0);
  assert.equal(row.perClient[0].nan, 0);
  assert.equal(typeof row.memoryBytes, "number");
  assert.equal(row.memoryBytes, row.heapBytes);
  assert.equal(row.heapStatus, "pass");
}

test("the default ramp stops at 10 and does not open a live socket", () => {
  const cap = Phys.CAP;
  const report = load.run();
  assert.equal(Phys.CAP, cap);
  assert.equal(report.tuningChanged, false);
  assert.equal(report.liveSocket, "not-opened");
  assert.equal(report.label, "TESTNET");
  assert.equal(report.agentCap, 10);
  assert.equal(report.extended, false);
  assert.equal(report.caps.maxPerLedger, 30);
  assert.equal(report.caps.shards, 200);
  assert.equal(report.caps.nearbyRoomCap, 4);
  assert.equal(report.caps.eventsPerSecond, 30);
  assert.deepEqual(report.rows.map((row) => row.players), [10]);
  assert.equal(report.rows[0].sameChannel, true);
  assert.equal(report.rows[0].nearbyFits, false);
  assert.equal(report.gameSession.maxInOneChannel, 30);
  assert.ok(report.gameSession.maxSmooth <= 10);
  assert.equal(report.ok, true);
  assertRow(report.rows[0]);
});

test("the extended ramp still names the 25, 50, and 100 rungs", () => {
  const report = load.run({ extended: true });
  assert.equal(report.extended, true);
  assert.deepEqual(report.rows.map((row) => row.players), [10, 25, 50, 100]);
  assert.equal(report.rows[0].sameChannel, true);
  assert.equal(report.rows[1].sameChannel, true);
  assert.equal(report.rows[2].sameChannel, false);
  assert.equal(report.rows[2].shardsNeeded, 2);
  assert.equal(report.rows[3].sameChannel, false);
  assert.equal(report.rows[3].shardsNeeded, 4);
  assert.equal(report.ok, true);
  for (const row of report.rows) assertRow(row);
});
