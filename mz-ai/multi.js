/* Multiplayer coverage for the modes this client already has.
   Online, 2P split-screen, and nearby co-op live in game.js (the d2 object).
   This file does not add a mode, and it does not open the live Supabase socket.
   Two AI clients exchange the pose packet the game already sends, through a
   local room, so a test cannot write to that project. */
(function (root) {
  "use strict";
  var Phys = (typeof require === "function" && typeof module === "object") ? require("./physics.js") : root.MzAi.physics;
  var Harness = (typeof require === "function" && typeof module === "object") ? require("./harness.js") : root.MzAi.harness;
  var Wallet = (typeof require === "function" && typeof module === "object") ? require("./wallet-demo.js") : root.MzAi.wallet;

  var PROFILE = {
    id: "iphone11-low",
    quality: "low",
    cores: 4,
    memoryGB: 4,
    heapBudgetBytes: 1073741824,
    note: "Low quality budget for a phone in the iPhone 11 class. The harness process is not an iPhone 11."
  };

  /* Names taken from the d2 object in this client. present means the function
     is in the game. not-in-mode means this multiplayer mode does not have it,
     so the harness does not invent it. */
  var MODES = [
    {
      id: "online",
      present: true,
      evidence: "game.js d2.setMode('online'), NET channels, chat, squad, voice, petNet, respawn list",
      functions: {
        combat: "present",
        weapons: "not-in-mode",
        ships: "present",
        racing: "not-in-mode",
        pets: "present",
        hud: "present",
        phone: "present-on-client",
        wallet: "present-testnet-chip",
        dex: "not-in-mode",
        chat: "present",
        party: "present",
        joinLeave: "present",
        respawn: "present",
        sync: "present"
      },
      notes: {
        weapons: "The online pose packet has no weapon id. Weapons stay on the local avatar.",
        racing: "Ring races are local. The online packet has no race state.",
        phone: "The phone menu is on the whole client. It is not a room function, and this suite does not open it.",
        wallet: "The room draws a TestXRP chip. The live connect button is not pressed. The in-memory Testnet demo runs instead.",
        dex: "The practice DEX is a separate screen. It is not part of the room, and this suite does not drive it."
      }
    },
    {
      id: "split",
      present: true,
      evidence: "game.js d2.setMode('split') and d2.SPLIT, a second camera, a second body, and a second HUD",
      functions: {
        combat: "present",
        weapons: "not-in-mode",
        ships: "present",
        racing: "not-in-mode",
        pets: "present",
        hud: "present",
        phone: "present-on-client",
        wallet: "present-testnet-chip",
        dex: "not-in-mode",
        chat: "not-in-mode",
        party: "not-in-mode",
        joinLeave: "present",
        respawn: "present",
        sync: "not-in-mode"
      },
      notes: {
        weapons: "Split-screen uses the same local avatar gear. There is no second weapon packet.",
        racing: "There is no 2P ring race in this client.",
        chat: "Split-screen is local. Chat is the online comms rail.",
        party: "Squads are the online party. Split-screen has two local players.",
        sync: "Both players share one machine. There is no network snapshot.",
        wallet: "The 2P lobby can show a TestXRP chip. The live connect button is not pressed.",
        dex: "The practice DEX is not part of split-screen."
      }
    },
    {
      id: "coop",
      present: true,
      evidence: "Nearby rooms default to kind 'coop' (nearBegin, nearJoin, nearActive). Battle is the versus kind of the same room.",
      functions: {
        combat: "present",
        weapons: "not-in-mode",
        ships: "present",
        racing: "not-in-mode",
        pets: "present",
        hud: "present",
        phone: "present-on-client",
        wallet: "present-testnet-chip",
        dex: "not-in-mode",
        chat: "present",
        party: "present",
        joinLeave: "present",
        respawn: "present",
        sync: "present"
      },
      notes: {
        weapons: "Co-op uses the online pose packet, which has no weapon id.",
        racing: "Co-op rooms do not carry a race.",
        dex: "The practice DEX is not part of a co-op room."
      }
    }
  ];

  function dist(a, b) {
    var dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  function createRoom(opts) {
    opts = opts || {};
    var latency = opts.latencyMs == null ? 80 : opts.latencyMs;
    var now = 0;
    var members = {};
    var queue = [];
    var chat = [];

    function flush() {
      var rest = [];
      for (var i = 0; i < queue.length; i++) {
        var item = queue[i];
        if (item.at <= now) {
          var m = members[item.to];
          if (m && m.connected) m.inbox.push(item.msg);
        } else rest.push(item);
      }
      queue = rest;
    }

    function send(to, msg) {
      queue.push({ at: now + latency, to: to, msg: msg });
    }

    function others(from, msg) {
      Object.keys(members).forEach(function (id) {
        if (id !== from && members[id].connected) send(id, msg);
      });
    }

    function handle(msg) {
      msg = msg || {};
      var id = msg.id;
      if (msg.op === "step") {
        now += msg.ms || 0;
        flush();
        return { now: now, inbox: id && members[id] ? members[id].inbox.splice(0) : [] };
      }
      if (msg.op === "join") {
        var existing = members[id];
        members[id] = existing || { id: id, name: msg.name || id, connected: true, squad: "", inbox: [], pose: null, poseAt: 0 };
        members[id].connected = true;
        members[id].name = msg.name || members[id].name;
        others(id, { t: "join", id: id, name: members[id].name, sentAt: now });
        flush();
        return { now: now, you: publicMember(members[id]) };
      }
      if (msg.op === "leave" || msg.op === "disconnect") {
        if (members[id]) {
          members[id].connected = false;
          if (msg.op === "leave") members[id].squad = "";
          others(id, { t: msg.op, id: id, sentAt: now });
        }
        flush();
        return { now: now };
      }
      if (msg.op === "reconnect") {
        if (!members[id]) return { now: now, error: "unknown" };
        members[id].connected = true;
        others(id, { t: "join", id: id, name: members[id].name, sentAt: now });
        flush();
        return { now: now };
      }
      if (msg.op === "pose") {
        if (!members[id] || !members[id].connected) return { now: now, error: "offline" };
        var pose = msg.pose;
        others(id, { t: "st", pose: pose, sentAt: now });
        flush();
        return { now: now };
      }
      if (msg.op === "chat") {
        if (!members[id] || !members[id].connected) return { now: now, error: "offline" };
        var line = { id: id, text: String(msg.text || "").slice(0, 140), sentAt: now };
        chat.push(line);
        others(id, { t: "chat", line: line });
        flush();
        return { now: now };
      }
      if (msg.op === "squad") {
        if (!members[id] || !members[id].connected) return { now: now, error: "offline" };
        members[id].squad = msg.code || "";
        others(id, { t: "squad", id: id, code: members[id].squad, sentAt: now });
        flush();
        return { now: now, squad: squadOf(msg.code) };
      }
      if (msg.op === "pull") {
        flush();
        var box = members[id] ? members[id].inbox.splice(0) : [];
        return { now: now, inbox: box, members: roster() };
      }
      return { now: now, error: "unknown-op" };
    }

    function publicMember(m) {
      return { id: m.id, name: m.name, connected: m.connected, squad: m.squad };
    }

    function roster() {
      return Object.keys(members).map(function (id) { return publicMember(members[id]); });
    }

    function squadOf(code) {
      if (!code) return [];
      return roster().filter(function (m) { return m.connected && m.squad === code; });
    }

    return { handle: handle, roster: roster, latencyMs: latency };
  }

  function applyPose(prev, pose, dt) {
    if (!prev) return null;
    var moved = dist(prev.p, pose.p);
    var speed = pose.m === "ship" ? Phys.CAP : 16;
    var budget = speed * Math.max(dt, 0.05) * 1.85 + 8;
    if (moved > budget) return { moved: moved, budget: budget };
    return null;
  }

  function poseOf(kind, p, extra) {
    extra = extra || {};
    return {
      i: extra.i || "a",
      n: extra.n || "AI",
      m: kind,
      p: p,
      f: extra.f || 0,
      a: extra.a || "idle",
      h: extra.h == null ? 100 : extra.h,
      k: extra.k || 0,
      pt: extra.pt || "",
      pl: extra.pl || 0
    };
  }

  function play(transport, opts) {
    opts = opts || {};
    var id = opts.id || "a";
    var peer = opts.peer || "b";
    var mode = opts.mode || "online";
    var harness = opts.harness || Harness.createHarness({
      mode: mode,
      seed: opts.seed || 1,
      difficulty: "normal",
      deviceProfile: PROFILE
    });
    var seen = { pose: null, poseAt: 0 };
    var latency = null;
    var got = { join: false, chat: false, squad: false, leave: false, reconnect: false, ko: false, revive: false };

    function repro(steps) {
      return ["Open the multiplayer harness.", "Mode " + mode + ".", "Client " + id + "."].concat(steps);
    }

    function take(box, now) {
      var inbox = box.inbox || [];
      for (var i = 0; i < inbox.length; i++) {
        var msg = inbox[i];
        if (msg.t === "join" && msg.id === peer) got.join = true;
        if (msg.t === "leave" && msg.id === peer) got.leave = true;
        if (msg.t === "chat") got.chat = true;
        if (msg.t === "squad" && msg.code) got.squad = true;
        if (msg.t === "st" && msg.pose) {
          if (latency == null && msg.sentAt != null) latency = now - msg.sentAt;
          var dt = seen.poseAt ? (now - seen.poseAt) / 1000 : 0.05;
          var bad = applyPose(seen.pose, msg.pose, dt);
          if (bad && !opts.expectDesync) {
            harness.note("desync", "fail", peer + " jumped " + bad.moved.toFixed(1) + " between snapshots", {
              craftId: peer,
              deviceProfile: PROFILE,
              repro: repro(["Watch the peer pose.", "A step farther than the ship cap allows is a desync."]),
              gameState: { pose: msg.pose, budget: bad.budget }
            });
          }
          if (bad && opts.expectDesync) got.desync = true;
          if (msg.pose.k) got.ko = true;
          if (got.ko && !msg.pose.k) got.revive = true;
          seen.pose = msg.pose;
          seen.poseAt = now;
          harness.pushFrame({ t: now / 1000, mode: mode, pose: msg.pose });
        }
      }
    }

    function send(msg) {
      var out = transport.send(msg);
      return Promise.resolve(out).then(function (box) {
        if (box && box.inbox) take(box, box.now || 0);
        return box;
      });
    }

    return send({ op: "join", id: id, name: opts.name || id }).then(function () {
      return send({ op: "step", id: id, ms: 100 });
    }).then(function () {
      return send({ op: "pull", id: id });
    }).then(function () {
      return {
        harness: harness,
        got: got,
        latencyMs: latency,
        profile: PROFILE
      };
    });
  }

  function scriptedRoom(opts) {
    opts = opts || {};
    var room = createRoom({ latencyMs: opts.latencyMs == null ? 80 : opts.latencyMs });
    var harness = Harness.createHarness({
      mode: opts.mode || "coop",
      seed: opts.seed || 3,
      difficulty: "normal",
      deviceProfile: PROFILE
    });
    var log = [];
    function step(ms) { room.handle({ op: "step", ms: ms }); }
    function pull(id) { return room.handle({ op: "pull", id: id }); }
    room.handle({ op: "join", id: "a", name: "A" });
    room.handle({ op: "join", id: "b", name: "B" });
    step(80);
    var joined = pull("a");
    log.push("join");
    var pose = poseOf("ship", [0, 90, 0], { i: "a", n: "A", a: "idle", m: "ship" });
    room.handle({ op: "pose", id: "a", pose: pose });
    step(40);
    var early = pull("b");
    step(40);
    var late = pull("b");
    var snaps = (late.inbox || []).filter(function (m) { return m.t === "st"; });
    var sentAt = snaps.length ? snaps[0].sentAt : null;
    var clock = room.handle({ op: "step", id: "b", ms: 0 });
    var latencyMs = sentAt == null ? null : clock.now - sentAt;
    if (!(latencyMs > 0)) {
      harness.note("sync", "fail", "peer pose was not delivered", {
        deviceProfile: PROFILE,
        repro: ["Join two clients to one local room.", "Send one ship pose.", "Step the room by the latency.", "The other client should hold that pose."]
      });
    }
    room.handle({ op: "chat", id: "a", text: "on your wing" });
    room.handle({ op: "squad", id: "a", code: "WING" });
    room.handle({ op: "squad", id: "b", code: "WING" });
    step(80);
    var party = pull("b");
    var chat = (party.inbox || []).some(function (m) { return m.t === "chat"; });
    var squad = (party.members || []).filter(function (m) { return m.squad === "WING" && m.connected; });
    if (!chat) harness.note("chat", "fail", "chat line did not arrive", { deviceProfile: PROFILE, repro: ["Send a chat line.", "Step past the latency."] });
    if (squad.length !== 2) harness.note("party", "fail", "squad did not hold both clients", { deviceProfile: PROFILE, repro: ["Both clients set the same squad code."] });
    room.handle({ op: "pose", id: "a", pose: poseOf("foot", [0, 0, 0], { i: "a", k: 1, a: "ko", h: 0 }) });
    step(80);
    var koBox = pull("b");
    var sawKo = (koBox.inbox || []).some(function (m) { return m.t === "st" && m.pose && m.pose.k === 1; });
    room.handle({ op: "pose", id: "a", pose: poseOf("foot", [4, 0, 0], { i: "a", k: 0, a: "idle", h: 100 }) });
    step(80);
    var upBox = pull("b");
    var sawRevive = (upBox.inbox || []).some(function (m) { return m.t === "st" && m.pose && m.pose.k === 0 && m.pose.h === 100; });
    if (!sawKo || !sawRevive) {
      harness.note("respawn", "fail", "ko flag then a revived pose did not both arrive", {
        deviceProfile: PROFILE,
        repro: ["Send a pose with k 1.", "Send a pose with k 0 and full health.", "The other client should see both."]
      });
    }
    room.handle({ op: "disconnect", id: "a" });
    step(80);
    var gone = pull("b");
    var left = (gone.inbox || []).some(function (m) { return m.t === "disconnect" && m.id === "a"; });
    if (!left) harness.note("disconnect", "fail", "disconnect was not announced", { deviceProfile: PROFILE, repro: ["Disconnect client A.", "Step past the latency."] });
    room.handle({ op: "reconnect", id: "a" });
    step(80);
    var back = pull("b");
    var rejoined = (back.inbox || []).some(function (m) { return m.t === "join" && m.id === "a"; });
    if (!rejoined) harness.note("reconnect", "fail", "reconnect was not announced", { deviceProfile: PROFILE, repro: ["Reconnect client A.", "Step past the latency."] });
    room.handle({ op: "pose", id: "a", pose: poseOf("ship", [0, 90, 0], { i: "a" }) });
    step(80);
    pull("b");
    room.handle({ op: "pose", id: "a", pose: poseOf("ship", [800, 90, 0], { i: "a" }) });
    step(80);
    var jumped = pull("b");
    var badPose = (jumped.inbox || []).map(function (m) { return m.pose; }).filter(Boolean)[0];
    var fault = null;
    if (opts.fault === "desync" && badPose) {
      fault = applyPose({ p: [0, 90, 0], m: "ship" }, badPose, 0.08);
      if (fault) {
        harness.pushFrame({ t: 1, mode: opts.mode || "online", pose: badPose });
        harness.note("desync", "fail", "peer jumped " + fault.moved.toFixed(1) + " between snapshots", {
          craftId: "a",
          deviceProfile: PROFILE,
          repro: ["Two clients share a room.", "Move one ship by 800 in one snapshot.", "The other client flags a desync."],
          gameState: { budget: fault.budget }
        });
      }
    }
    room.handle({ op: "leave", id: "b" });
    var wallet = Wallet.runDemo();
    harness.auditReceipt(wallet.payment);
    harness.auditReceipt(wallet.swap);
    var earlyEmpty = !(early.inbox || []).some(function (m) { return m.t === "st"; });
    return {
      ok: harness.ok(),
      incidents: harness.incidents(),
      latencyMs: latencyMs,
      heldForLatency: earlyEmpty && snaps.length === 1,
      chat: chat,
      squad: squad.length,
      disconnect: left,
      reconnect: rejoined,
      respawn: !!(sawKo && sawRevive),
      joined: (joined.inbox || []).some(function (m) { return m.t === "join"; }),
      wallet: { label: wallet.label, networkId: wallet.networkId, broadcast: wallet.broadcast },
      fault: fault,
      log: log,
      profile: PROFILE
    };
  }

  function splitPass() {
    var a = Phys.createCraft({ id: "p1", pos: { x: 0, y: 0, z: 0 }, yaw: 0 });
    var b = Phys.createCraft({ id: "p2", pos: { x: 4, y: 0, z: 0 }, yaw: 0 });
    var left = Phys.blankInput();
    var right = Phys.blankInput();
    left.forward = 1;
    right.forward = 1;
    right.stickYaw = 1;
    var dt = 1 / 60;
    for (var i = 0; i < 30; i++) {
      Phys.integrateFoot(a, left, dt, { floorY: 0 });
      Phys.integrateFoot(b, right, dt, { floorY: 0 });
    }
    return {
      p1: [a.pos.x, a.pos.y, a.pos.z],
      p2: [b.pos.x, b.pos.y, b.pos.z],
      separated: Math.abs(a.pos.x - b.pos.x) + Math.abs(a.pos.z - b.pos.z) > 1
    };
  }

  function run() {
    var online = scriptedRoom({ mode: "online", fault: "desync" });
    var coop = scriptedRoom({ mode: "coop" });
    var split = splitPass();
    var incidents = online.incidents.concat(coop.incidents);
    var real = incidents.filter(function (row) {
      return row.kind !== "desync";
    });
    return {
      version: "1.0.0",
      label: "TESTNET",
      tuningChanged: false,
      liveSocket: "not-opened",
      liveSocketNote: "The game's online mode dials its Supabase realtime project. This harness does not open that socket. Two clients use a local room and the pose packet the game already sends.",
      profile: PROFILE,
      modes: MODES,
      missingModes: [],
      online: {
        latencyMs: online.latencyMs,
        heldForLatency: online.heldForLatency,
        chat: online.chat,
        squad: online.squad,
        disconnect: online.disconnect,
        reconnect: online.reconnect,
        respawn: online.respawn,
        joined: online.joined,
        wallet: online.wallet
      },
      coop: {
        joined: coop.joined,
        chat: coop.chat,
        squad: coop.squad,
        disconnect: coop.disconnect,
        reconnect: coop.reconnect
      },
      split: split,
      pipelineSample: online.incidents.filter(function (row) { return row.kind === "desync"; }),
      incidents: real,
      ok: real.length === 0 && coop.ok
    };
  }

  var api = {
    PROFILE: PROFILE,
    MODES: MODES,
    createRoom: createRoom,
    play: play,
    run: run,
    poseOf: poseOf
  };
  root.MzAi = root.MzAi || {};
  root.MzAi.multi = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
