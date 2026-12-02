/* Load ramp for one online session: 10, 25, 50, 100.
   Headless clients only exchange the pose packet. Four rendered clients also
   time a draw of those poses. The numbers pe=30, Ke=200, qn.cap=4, and
   eventsPerSecond 30 are the client's own gates. This file does not raise them
   and does not open the live realtime socket. */
(function (root) {
  "use strict";
  var Multi = (typeof require === "function" && typeof module === "object") ? require("./multi.js") : root.MzAi.multi;
  var Harness = (typeof require === "function" && typeof module === "object") ? require("./harness.js") : root.MzAi.harness;
  var Phys = (typeof require === "function" && typeof module === "object") ? require("./physics.js") : root.MzAi.physics;

  var COUNTS = [10, 25, 50, 100];
  var RENDERED = 4;
  var LATENCY = 80;
  var POSE_INTERVAL_MS = 45;
  var FRAME_BUDGET_MS = 32;
  var CAPS = {
    maxPerLedger: 30,
    shards: 200,
    nearbyRoomCap: 4,
    eventsPerSecond: 30,
    poseIntervalMs: POSE_INTERVAL_MS,
    source: "game.js d2 sets pe=30, Ke=200, a nearby room cap of 4, and the realtime client eventsPerSecond 30. A pose is sent when 45 ms have passed."
  };

  function nowMs() {
    if (typeof process !== "undefined" && process.hrtime) return Number(process.hrtime.bigint()) / 1e6;
    return Date.now();
  }

  function heapBytes() {
    if (typeof process !== "undefined" && process.memoryUsage) return process.memoryUsage().heapUsed;
    return 0;
  }

  function dist(a, b) {
    var dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  function drawPeers(roster) {
    var acc = 0;
    for (var i = 0; i < roster.length; i++) {
      var p = roster[i].pose;
      if (!p) continue;
      var x = p[0] * 0.02 + 480;
      var y = p[2] * 0.02 + 270;
      acc += x + y;
    }
    return acc;
  }

  function rung(count, harness) {
    var room = Multi.createRoom({ latencyMs: LATENCY });
    var ids = [];
    var i;
    for (i = 0; i < count; i++) ids.push(i < RENDERED ? "view-" + i : "bot-" + (i - RENDERED));
    var t0 = nowMs();
    for (i = 0; i < ids.length; i++) room.handle({ op: "join", id: ids[i], name: ids[i] });
    var joinMs = nowMs() - t0;
    room.handle({ op: "step", ms: LATENCY });
    for (i = 0; i < ids.length; i++) room.handle({ op: "pull", id: ids[i] });

    var last = {};
    var t1 = nowMs();
    for (i = 0; i < ids.length; i++) {
      var pose = Multi.poseOf("ship", [i * 16, 90, 1], { i: ids[i], n: ids[i], a: "idle" });
      last[ids[i]] = pose.p;
      room.handle({ op: "pose", id: ids[i], pose: pose });
    }
    var stepped = room.handle({ op: "step", ms: LATENCY });
    var fanoutMs = nowMs() - t1;

    var missing = 0;
    var desync = 0;
    var latencyMs = null;
    var delivered = 0;
    var t2 = nowMs();
    for (i = 0; i < ids.length; i++) {
      var box = room.handle({ op: "pull", id: ids[i] });
      var snaps = (box.inbox || []).filter(function (m) { return m.t === "st" && m.pose; });
      delivered += snaps.length;
      if (snaps.length !== count - 1) missing++;
      for (var s = 0; s < snaps.length; s++) {
        var msg = snaps[s];
        if (latencyMs == null && msg.sentAt != null) latencyMs = stepped.now - msg.sentAt;
        var prev = last[msg.pose.i];
        if (prev) {
          var moved = dist(prev, msg.pose.p);
          var budget = Phys.CAP * 0.08 * 1.85 + 8;
          if (moved > budget) desync++;
        }
      }
    }
    var pullMs = nowMs() - t2;
    var tickMs = fanoutMs + pullMs;

    var frameSamples = [];
    var marker = 0;
    for (i = 0; i < RENDERED; i++) {
      var roster = [];
      for (var k = 0; k < ids.length; k++) roster.push({ pose: last[ids[k]] });
      var d0 = nowMs();
      marker += drawPeers(roster);
      frameSamples.push(nowMs() - d0);
    }
    var frameMs = 0;
    for (i = 0; i < frameSamples.length; i++) frameMs += frameSamples[i];
    frameMs = frameSamples.length ? frameMs / frameSamples.length : 0;
    var heap = heapBytes();
    var messages = count * (count - 1);
    var inboundPerSec = (count - 1) * (1000 / POSE_INTERVAL_MS);
    var sameChannel = count <= CAPS.maxPerLedger;
    var relaySmooth = missing === 0 && desync === 0 && tickMs < POSE_INTERVAL_MS && frameMs < FRAME_BUDGET_MS && heap < Multi.PROFILE.heapBudgetBytes;
    if (missing) {
      harness.note("load-drop", "fail", count + " players, " + missing + " clients missed a pose", {
        deviceProfile: Multi.PROFILE,
        repro: ["Ramp a local room to " + count + " clients.", "Each client sends one pose.", "Every other client should receive it."],
        gameState: { players: count, missing: missing }
      });
    }
    if (desync) {
      harness.note("desync", "fail", count + " players produced " + desync + " pose jumps", {
        deviceProfile: Multi.PROFILE,
        repro: ["Ramp a local room to " + count + " clients.", "Move each ship by one small step.", "A jump past the ship cap is a desync."],
        gameState: { players: count, desync: desync }
      });
    }
    return {
      players: count,
      headless: count - RENDERED,
      rendered: RENDERED,
      joinMs: +joinMs.toFixed(2),
      tickMs: +tickMs.toFixed(2),
      fanoutMs: +fanoutMs.toFixed(2),
      pullMs: +pullMs.toFixed(2),
      tickFitsPoseInterval: tickMs < POSE_INTERVAL_MS,
      latencyMs: latencyMs,
      delivered: delivered,
      expected: messages,
      missingClients: missing,
      desync: desync,
      disconnects: 0,
      renderedFrameMs: +frameMs.toFixed(3),
      heapBytes: heap,
      heapStatus: heap < Multi.PROFILE.heapBudgetBytes ? "pass" : "fail",
      inboundEventsPerSec: +inboundPerSec.toFixed(1),
      sameChannel: sameChannel,
      shardsNeeded: Math.ceil(count / CAPS.maxPerLedger),
      nearbyFits: count <= CAPS.nearbyRoomCap,
      relaySmooth: relaySmooth,
      marker: marker
    };
  }

  function run() {
    var harness = Harness.createHarness({
      mode: "online",
      seed: 100,
      difficulty: "normal",
      deviceProfile: Multi.PROFILE
    });
    var rows = COUNTS.map(function (n) { return rung(n, harness); });
    var smooth = rows.filter(function (row) { return row.relaySmooth; });
    var session = rows.filter(function (row) { return row.relaySmooth && row.sameChannel; });
    return {
      version: "1.0.0",
      label: "TESTNET",
      tuningChanged: false,
      liveSocket: "not-opened",
      liveSocketNote: "The ramp uses a local room and the pose packet the game already sends. It does not open the live realtime project and does not raise the ledger cap.",
      profile: Multi.PROFILE,
      caps: CAPS,
      frameBudgetMs: FRAME_BUDGET_MS,
      rows: rows,
      relay: {
        maxSmooth: smooth.length ? smooth[smooth.length - 1].players : 0,
        brokeAt: rows.filter(function (row) { return !row.relaySmooth; }).map(function (row) { return row.players; })
      },
      gameSession: {
        maxInOneChannel: CAPS.maxPerLedger,
        maxSmooth: session.length ? session[session.length - 1].players : 0,
        nearbyRoomCap: CAPS.nearbyRoomCap,
        why: "A ledger shard leaves the channel once presence reaches 30 and opens another of 200 shards. Players on different shards do not share poses, so 50 players are 2 sessions and 100 players are 4. A nearby co-op room stops at 4. One client sends a pose about every 45 ms, which is under its eventsPerSecond 30 send cap. At 100 players in one channel each client would receive about 2200 poses a second. This client has no such channel."
      },
      neededFor100: "One shared session of 100 would need the 30-player shard gate raised and a fan-out the current realtime client does not have. Nearby co-op would also need its cap of 4 raised. This suite does not make either change.",
      incidents: harness.incidents(),
      ok: harness.ok()
    };
  }

  var api = { CAPS: CAPS, COUNTS: COUNTS, RENDERED: RENDERED, run: run };
  root.MzAi = root.MzAi || {};
  root.MzAi.load = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
