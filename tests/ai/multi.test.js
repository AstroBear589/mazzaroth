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
  assert.equal(report.play.checked, true);
  assert.equal(report.play.desync, 0);
  assert.deepEqual(report.split.gameFunctions, ["d2.splitStart", "d2.p2Input"]);
  assert.equal(report.incidents.length, 0);
  const sample = report.pipelineSample[0];
  assert.equal(sample.kind, "desync");
  assert.equal(sample.mode, "online");
  assert.equal(sample.deviceProfile.id, "iphone11-low");
  assert.ok(sample.repro.length >= 2);
  assert.ok(sample.replay.length >= 1);
});

test("play() records a desync, and a stuck client cannot grow the inbox without a bound", () => {
  const room = multi.createRoom({ latencyMs: 0 });
  room.handle({ op: "join", id: "a", name: "A" });
  room.handle({ op: "join", id: "b", name: "B" });
  const transport = {
    send: function (msg) {
      if (msg.op === "step") {
        room.handle({ op: "pose", id: "b", pose: multi.poseOf("ship", [0, 90, 0], { i: "b" }) });
        room.handle({ op: "pose", id: "b", pose: multi.poseOf("ship", [800, 90, 0], { i: "b" }) });
      }
      return room.handle(msg);
    }
  };
  const watched = multi.play(transport, { id: "a", peer: "b", sync: true });
  const kinds = watched.harness.incidents().map((row) => row.kind);
  assert.ok(kinds.indexOf("desync") >= 0);
  assert.equal(multi.applyPose(null, { p: [NaN, 0, 0], m: "ship" }, 0.08).nan, true);
  assert.equal(multi.applyPose({ p: [0, 90, 0], m: "ship" }, { p: [null, 90, 0], m: "ship" }, 0.08).nan, true);
  assert.equal(multi.applyPose(null, { p: [1, undefined, 2], m: "ship" }, 0.08).nan, true);
  for (let i = 0; i < 1000; i++) {
    room.handle({ op: "pose", id: "a", pose: multi.poseOf("ship", [i, 90, 0], { i: "a" }) });
  }
  const box = room.handle({ op: "pull", id: "b" });
  assert.ok(box.inbox.length <= multi.INBOX_CAP);
  assert.ok(box.inbox.length > 0);
});
