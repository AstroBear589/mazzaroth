const test = require("node:test");
const assert = require("node:assert/strict");
const multi = require("../../mz-ai/multi.js");
const Phys = require("../../mz-ai/physics.js");

test("online, split-screen, and co-op are already in this client", () => {
  const ids = multi.MODES.map((m) => m.id).sort();
  assert.deepEqual(ids, ["coop", "online", "split"]);
  for (const mode of multi.MODES) {
    assert.equal(mode.present, true, mode.id);
    assert.ok(mode.evidence.length > 20, mode.id);
  }
  assert.deepEqual(multi.run().missingModes, []);
});

test("two local clients sync, lag, drop, and come back without a live socket", () => {
  const cap = Phys.CAP;
  const report = multi.run();
  assert.equal(Phys.CAP, cap);
  assert.equal(report.tuningChanged, false);
  assert.equal(report.liveSocket, "not-opened");
  assert.equal(report.label, "TESTNET");
  assert.equal(report.ok, true);
  assert.equal(report.online.latencyMs, 80);
  assert.equal(report.online.heldForLatency, true);
  assert.equal(report.online.chat, true);
  assert.equal(report.online.squad, 2);
  assert.equal(report.online.disconnect, true);
  assert.equal(report.online.reconnect, true);
  assert.equal(report.online.respawn, true);
  assert.equal(report.online.wallet.label, "TESTNET");
  assert.equal(report.online.wallet.networkId, 1);
  assert.equal(report.online.wallet.broadcast, false);
  assert.equal(report.coop.joined, true);
  assert.equal(report.split.separated, true);
  assert.equal(report.incidents.length, 0);
  const sample = report.pipelineSample[0];
  assert.equal(sample.kind, "desync");
  assert.equal(sample.mode, "online");
  assert.equal(sample.deviceProfile.id, "iphone11-low");
  assert.ok(sample.repro.length >= 2);
  assert.ok(sample.replay.length >= 1);
});
