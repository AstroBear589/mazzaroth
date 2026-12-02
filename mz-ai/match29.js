/* One shared 29-player match inside the existing 30-player shard.
   25 clients are headless. 4 are rendered observers.
   The room is the local relay stand-in. It does not open Supabase.
   The shard cap is not changed. */
(function (root) {
  "use strict";
  var Multi = (typeof require === "function" && typeof module === "object") ? require("./multi.js") : root.MzAi.multi;

  var PLAYERS = 29;
  var RENDERED = 4;
  var HEADLESS = PLAYERS - RENDERED;
  var SHARD_CAP = 30;
  var TICK_MS = 100;
  var GAME_SENDER_WHY = "The live sender is a closed-over Supabase Realtime channel. d2.setMode('online') builds that channel against the live project and only then broadcasts. The pose builder also reads the running avatar. A local stand-in would have to impersonate RealtimeClient before game.js loads and still clear the title and shard join. That is a second rig, not a clean hook. This match sends the same pose fields that sender builds, through the local room.";

  function percentile(values, p) {
    if (!values.length) return null;
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
    return sorted[idx];
  }

  function nowMs() {
    if (typeof process !== "undefined" && process.hrtime) return Number(process.hrtime.bigint()) / 1e6;
    return Date.now();
  }

  function heapBytes() {
    if (typeof process !== "undefined" && process.memoryUsage) return process.memoryUsage().heapUsed;
    return 0;
  }

  function idFor(index, rendered) {
    if (index < rendered) return "view-" + index;
    return "bot-" + (index - rendered);
  }

  function poseFor(id, index, t, ko) {
    var ang = (t / 1000) * 0.35 + index * 0.45;
    var radius = 70 + (index % 6) * 18;
    var x = Math.cos(ang) * radius;
    var z = Math.sin(ang) * radius;
    return {
      i: id,
      st: "mars",
      n: id,
      s: index % 2 ? "leo" : "aries",
      t: index % 2 ? "WING" : "PACK",
      m: "ship",
      p: [+x.toFixed(2), 90, +z.toFixed(2)],
      f: +ang.toFixed(3),
      a: ko ? "ko" : "idle",
      h: ko ? 0 : 100,
      k: ko ? 1 : 0,
      sf: 0,
      pr: 0,
      c: 0,
      b: 0,
      pz: 0,
      pt: "",
      pl: 0
    };
  }

  function blankClient(id, role) {
    return {
      id: id,
      role: role,
      connected: true,
      latencies: [],
      received: 0,
      expected: 0,
      drops: 0,
      desync: 0,
      nan: 0,
      chats: 0,
      squads: 0,
      disconnects: 0,
      reconnects: 0,
      kos: 0,
      revives: 0,
      last: {},
      lastAt: {}
    };
  }

  function noteInbox(client, box) {
    var inbox = box.inbox || [];
    for (var i = 0; i < inbox.length; i++) {
      var msg = inbox[i];
      if (msg.t === "chat") client.chats++;
      if (msg.t === "squad") client.squads++;
      if (msg.t === "disconnect") client.disconnects++;
      if (msg.t === "join" && client.armJoins) client.reconnects++;
      if (msg.t !== "st" || !msg.pose) continue;
      client.received++;
      if (msg.sentAt != null) client.latencies.push(box.now - msg.sentAt);
      var prev = client.last[msg.pose.i];
      var prevAt = client.lastAt[msg.pose.i];
      var dt = prevAt != null && msg.sentAt != null ? (msg.sentAt - prevAt) / 1000 : 0.1;
      var problem = Multi.applyPose(prev ? { p: prev, m: "ship" } : null, msg.pose, dt);
      if (problem && problem.nan) client.nan++;
      else if (problem) client.desync++;
      if (msg.pose.k) client.kos++;
      if (prev && client.lastKo && client.lastKo[msg.pose.i] && !msg.pose.k) client.revives++;
      if (!client.lastKo) client.lastKo = {};
      client.lastKo[msg.pose.i] = !!msg.pose.k;
      if (msg.pose.p) client.last[msg.pose.i] = msg.pose.p.slice();
      if (msg.sentAt != null) client.lastAt[msg.pose.i] = msg.sentAt;
    }
  }

  function summarize(client) {
    client.drops = Math.max(0, client.expected - client.received);
    return {
      id: client.id,
      role: client.role,
      p50: percentile(client.latencies, 50),
      p95: percentile(client.latencies, 95),
      p99: percentile(client.latencies, 99),
      samples: client.latencies.length,
      received: client.received,
      expected: client.expected,
      drops: client.drops,
      desync: client.desync,
      nan: client.nan,
      chats: client.chats,
      squads: client.squads,
      disconnects: client.disconnects,
      reconnects: client.reconnects,
      kos: client.kos,
      revives: client.revives
    };
  }

  function runSession(opts) {
    opts = opts || {};
    var duration = opts.durationMs == null ? 180000 : opts.durationMs;
    var pace = opts.paceMs == null ? 0 : opts.paceMs;
    var externalViews = !!opts.externalViews;
    var room = opts.room || Multi.createRoom({ latencyMs: 80 });
    var rendered = externalViews ? 0 : RENDERED;
    var clients = [];
    var i;
    for (i = 0; i < PLAYERS; i++) {
      if (externalViews && i < RENDERED) continue;
      var id = idFor(i, RENDERED);
      var role = i < RENDERED ? "rendered" : "headless";
      clients.push(blankClient(id, role));
      room.handle({ op: "join", id: id, name: id });
      room.handle({ op: "squad", id: id, code: i % 2 ? "WING" : "PACK" });
    }
    room.handle({ op: "step", ms: 80 });
    for (i = 0; i < clients.length; i++) {
      noteInbox(clients[i], room.handle({ op: "pull", id: clients[i].id }));
      clients[i].armJoins = true;
    }

    var elapsed = 0;
    var tickSamples = [];
    var heapSamples = [];
    var breaks = [];
    var off = { "bot-3": false, "bot-8": false };

    function oneTick() {
      var t0 = nowMs();
      try {
        for (i = 0; i < clients.length; i++) {
          var c = clients[i];
          var disc = (c.id === "bot-3" && elapsed >= duration * 0.35 && elapsed < duration * 0.5) ||
            (c.id === "bot-8" && elapsed >= duration * 0.45 && elapsed < duration * 0.62);
          if (disc && c.connected) {
            room.handle({ op: "disconnect", id: c.id });
            c.connected = false;
            off[c.id] = true;
          } else if (!disc && !c.connected && off[c.id]) {
            room.handle({ op: "reconnect", id: c.id });
            c.connected = true;
          }
        }
        var live = 0;
        for (i = 0; i < clients.length; i++) if (clients[i].connected) live++;
        for (i = 0; i < clients.length; i++) {
          var sender = clients[i];
          if (!sender.connected) continue;
          var ko = sender.id === "bot-5" && elapsed >= duration * 0.22 && elapsed < duration * 0.3;
          var index = sender.role === "rendered" ? Number(sender.id.slice(5)) : RENDERED + Number(sender.id.slice(4));
          room.handle({ op: "pose", id: sender.id, pose: poseFor(sender.id, index, elapsed, ko) });
          if (sender.id === "bot-1" && elapsed >= TICK_MS && Math.round(elapsed / TICK_MS) % 10 === 0) {
            room.handle({ op: "chat", id: sender.id, text: "holding the wing" });
          }
        }
        room.handle({ op: "step", ms: TICK_MS });
        for (i = 0; i < clients.length; i++) {
          var client = clients[i];
          if (client.connected) client.expected += Math.max(0, live - 1);
          noteInbox(client, room.handle({ op: "pull", id: client.id }));
        }
      } catch (err) {
        breaks.push(String(err && err.stack || err));
      }
      tickSamples.push(nowMs() - t0);
      heapSamples.push(heapBytes());
      elapsed += TICK_MS;
      return elapsed >= duration;
    }

    function report() {
      var rows = clients.map(summarize);
      var drops = 0, desync = 0, nan = 0, chats = 0, squads = 0, kos = 0, revives = 0, disconnects = 0, reconnects = 0;
      rows.forEach(function (row) {
        drops += row.drops;
        desync += row.desync;
        nan += row.nan;
        chats += row.chats;
        squads += row.squads;
        kos += row.kos;
        revives += row.revives;
        disconnects += row.disconnects;
        reconnects += row.reconnects;
      });
      var peakHeap = 0;
      heapSamples.forEach(function (n) { if (n > peakHeap) peakHeap = n; });
      return {
        version: "1.0.0",
        label: "TESTNET",
        preview: true,
        tuningChanged: false,
        gateChanged: false,
        liveSocket: "not-opened",
        liveSlugs: "none",
        players: PLAYERS,
        headless: HEADLESS,
        rendered: RENDERED,
        shardCap: SHARD_CAP,
        sameChannel: PLAYERS <= SHARD_CAP,
        durationMs: elapsed,
        tickMs: TICK_MS,
        tick: {
          p50: percentile(tickSamples, 50),
          p95: percentile(tickSamples, 95),
          p99: percentile(tickSamples, 99),
          peak: percentile(tickSamples, 100)
        },
        memory: {
          p50: percentile(heapSamples, 50),
          peak: peakHeap,
          budget: Multi.PROFILE.heapBudgetBytes,
          status: peakHeap > 0 && peakHeap < Multi.PROFILE.heapBudgetBytes ? "pass" : (peakHeap === 0 ? "not-exposed" : "fail")
        },
        totals: { drops: drops, desync: desync, nan: nan },
        scripted: { chat: "bot-1", squads: ["WING", "PACK"], ko: "bot-5", disconnect: ["bot-3", "bot-8"] },
        events: { chats: chats, squads: squads, kos: kos, revives: revives, disconnects: disconnects, reconnects: reconnects },
        breaks: breaks,
        perClient: rows,
        gameSender: { used: false, why: GAME_SENDER_WHY },
        ok: breaks.length === 0 && drops === 0 && desync === 0 && nan === 0 && PLAYERS <= SHARD_CAP
      };
    }

    if (pace <= 0) {
      while (!oneTick()) {}
      return report();
    }
    return new Promise(function (resolve) {
      var timer = setInterval(function () {
        var done = false;
        try { done = oneTick(); } catch (err) { breaks.push(String(err && err.stack || err)); done = true; }
        if (done) { clearInterval(timer); resolve(report()); }
      }, pace);
    });
  }

  var api = {
    PLAYERS: PLAYERS,
    HEADLESS: HEADLESS,
    RENDERED: RENDERED,
    SHARD_CAP: SHARD_CAP,
    TICK_MS: TICK_MS,
    GAME_SENDER_WHY: GAME_SENDER_WHY,
    runSession: runSession,
    poseFor: poseFor
  };
  root.MzAi = root.MzAi || {};
  root.MzAi.match29 = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
