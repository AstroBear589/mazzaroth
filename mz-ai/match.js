/* Runs a race or a dogfight. Every craft, including a human, is moved by integrateShip
   and the input frame from that pilot. The harness, if attached, sees the result of that step. */
(function (root) {
  "use strict";
  var Phys = (typeof require === "function" && typeof module === "object") ? require("./physics.js") : root.MzAi.physics;
  var Brain = (typeof require === "function" && typeof module === "object") ? require("./brain.js") : root.MzAi.brain;
  var Diff = (typeof require === "function" && typeof module === "object") ? require("./difficulty.js") : root.MzAi.difficulty;
  var Util = (typeof require === "function" && typeof module === "object") ? require("./util.js") : root.MzAi.util;
  var Harness = (typeof require === "function" && typeof module === "object") ? require("./harness.js") : root.MzAi.harness;
  var Race = (typeof require === "function" && typeof module === "object") ? require("./modes/race.js") : root.MzAi.race;
  var Dog = (typeof require === "function" && typeof module === "object") ? require("./modes/dogfight.js") : root.MzAi.dogfight;
  var Melee = (typeof require === "function" && typeof module === "object") ? require("./modes/melee.js") : root.MzAi.melee;
  var Teams = (typeof require === "function" && typeof module === "object") ? require("./teams.js") : root.MzAi.teams;
  var Loads = (typeof require === "function" && typeof module === "object") ? require("./loadouts.js") : root.MzAi.loadouts;

  var AI_NAMES = ["Ursa Two", "Vega", "Rigel", "Altair", "Deneb", "Sirius", "Canopus", "Arcturus", "Pollux", "Castor", "Spica", "Antares"];

  function namesFor(n, human, given) {
    if (given && given.length >= n) return given.slice(0, n);
    var out = [];
    var ai = 0;
    for (var i = 0; i < n; i++) {
      if (human && i === 0) out.push("You");
      else out.push(AI_NAMES[ai++] || ("Pilot " + (i + 1)));
    }
    return out;
  }

  function rosterCount(opts) {
    var format = opts.format || "ffa";
    if (format === "teams2" || format === "teams3") return 12;
    var n = opts.players || opts.bots || 4;
    n = Math.max(opts.human ? 2 : 2, Math.min(12, n | 0));
    if (opts.human && !opts.players) {
      n = Math.max(2, Math.min(12, (opts.bots || 3) + 1));
    }
    return n;
  }

  function pilotFor(i, opts) {
    if (opts.mix) return Diff.get(Diff.ORDER[i % Diff.ORDER.length]);
    if (Array.isArray(opts.difficulty)) return Diff.get(opts.difficulty[i] || "normal");
    return Diff.get(opts.difficulty || "normal");
  }

  function createMatch(opts) {
    opts = opts || {};
    var modeId = opts.mode === "dogfight" || opts.mode === "melee" ? opts.mode : "race";
    var human = !!opts.human;
    var format = opts.format || "ffa";
    var n = rosterCount(opts);
    var seed = opts.seed == null ? 1 : opts.seed | 0;
    var rng = Util.mulberry32(seed);
    var names = namesFor(n, human, opts.names);
    var factory = modeId === "melee" ? Melee : (modeId === "dogfight" ? Dog : Race);
    var mode = factory.create({
      seed: seed,
      n: n,
      names: names,
      human: human,
      humanSlot: 0,
      rings: opts.rings || (n > 8 ? 6 : 10),
      guardian: !!opts.guardian,
      difficulty: typeof opts.difficulty === "string" ? opts.difficulty : ""
    });
    var seats = Teams.assign(n, format);
    var looks = Loads.deal(n, seed);
    mode.format = format;
    mode.friendlyFire = !!opts.friendlyFire;
    for (var s = 0; s < n; s++) {
      mode.crafts[s].team = seats[s].id;
      mode.crafts[s].teamName = seats[s].name;
      mode.crafts[s].teamColor = seats[s].color;
      mode.crafts[s].loadout = looks[s];
      mode.crafts[s].color = looks[s].color;
    }
    void rng;
    var brains = [];
    var diffs = [];
    for (var i = 0; i < n; i++) {
      var diff = pilotFor(human ? i - 1 : i, opts);
      if (human && i === 0) diff = Diff.get("normal");
      diffs.push(diff);
      brains.push((human && i === 0) ? null : Brain.createBrain(diff, Util.mulberry32(seed + 1000 + i * 17)));
      mode.crafts[i].tier = diff.id;
      mode.crafts[i].aimError = diff.aimError;
    }
    var diffLabel = opts.mix ? "mixed" : (opts.difficulty || "normal");
    var harness = opts.harness === false ? null : Harness.createHarness({
      mode: modeId, seed: seed, difficulty: diffLabel
    });
    var match = {
      mode: modeId,
      seed: seed,
      difficulty: diffLabel,
      human: human,
      t: 0,
      tick: 0,
      world: mode,
      harness: harness,
      finished: false,
      faulted: false,
      _sample: 0,
      step: function (dt, humanInput) {
        if (this.finished) return this;
        if (!(dt > 0)) return this;
        dt = Math.min(dt, 0.05);
        this.t += dt;
        this.tick++;
        mode.t = this.t;
        var inputs = [];
        var crowd = mode.crafts.length >= 12 ? 0.12 : (mode.crafts.length >= 8 ? 0.08 : 0);
        var move = mode.mover === "foot" ? Phys.integrateFoot : Phys.integrateShip;
        for (var i = 0; i < mode.crafts.length; i++) {
          var c = mode.crafts[i];
          var input;
          if (c.human) input = humanInput || Phys.blankInput();
          else if (!c.alive) input = Phys.blankInput();
          else if (crowd && brains[i]._held && this.t < brains[i]._next) input = brains[i]._held;
          else {
            var sensed = mode.sense(c, diffs[i]);
            sensed.now = this.t;
            sensed.self = c;
            input = brains[i].decide(sensed);
            if (crowd) { brains[i]._held = input; brains[i]._next = this.t + crowd; }
          }
          inputs.push(input);
          if (c.alive && !c.done) move(c, input, dt, { floorY: mode.floorY });
        }
        mode.after(dt, inputs);
        if (opts.fault && !this.faulted && this.t > 1.2) {
          this.faulted = true;
          var victim = mode.crafts[mode.crafts.length - 1];
          if (opts.fault === "nan") victim.pos.x = NaN;
          else if (opts.fault === "speed") victim.vel = { x: 0, y: 0, z: -50000 };
          else if (opts.fault === "teleport") victim.pos = { x: victim.pos.x + 800, y: victim.pos.y, z: victim.pos.z };
          else if (opts.fault === "floor") victim.pos.y = -30;
        }
        var snap = this.snapshot();
        if (harness) {
          harness.check({
            mode: modeId,
            seed: seed,
            difficulty: diffLabel,
            crafts: mode.crafts,
            snapshot: snap
          }, dt);
          this._sample += dt;
          if (this._sample >= 0.1) {
            this._sample = 0;
            snap.inputs = inputs.map(function (inp) {
              return { f: inp.forward, y: +(+inp.stickYaw || 0).toFixed(2), p: +(+inp.stickPitch || 0).toFixed(2), b: inp.boost, fire: inp.fire };
            });
            harness.pushFrame(snap);
          }
        }
        var completed = mode.over();
        if (completed || this.t > (opts.maxTime || 120)) this.finished = true;
        this.completed = completed;
        return this;
      },
      snapshot: function () {
        return {
          mode: modeId,
          seed: seed,
          difficulty: diffLabel,
          t: +this.t.toFixed(2),
          tick: this.tick,
          finished: this.finished,
          crafts: mode.crafts.map(function (c) {
            return {
              id: c.id,
              pos: [+c.pos.x.toFixed(1), +c.pos.y.toFixed(1), +c.pos.z.toFixed(1)],
              vel: [+c.vel.x.toFixed(1), +c.vel.y.toFixed(1), +c.vel.z.toFixed(1)],
              yaw: +c.yaw.toFixed(3),
              pitch: +c.pitch.toFixed(3),
              hp: c.hp,
              alive: c.alive,
              ring: c.ring,
              done: c.done,
              place: c.place,
              team: c.team || "",
              look: c.loadout ? c.loadout.short : ""
            };
          })
        };
      },
      viewState: function () {
        var lead = mode.leader();
        return {
          mode: modeId,
          difficulty: diffLabel,
          seed: seed,
          t: this.t,
          banner: "TESTNET",
          rings: mode.rings,
          shots: mode.shots,
          crafts: mode.crafts,
          leader: lead,
          finished: this.finished,
          completed: !!this.completed,
          timedOut: !!(this.finished && !this.completed),
          format: format,
          lod: n >= 10,
          loadouts: looks
        };
      },
      spectator: function () {
        var lead = mode.leader() || mode.crafts[0];
        var nose = Phys.forward(lead.yaw, lead.pitch);
        return {
          eye: {
            x: lead.pos.x - nose.x * 170 + nose.z * 30,
            y: lead.pos.y + 62,
            z: lead.pos.z - nose.z * 170 - nose.x * 30
          },
          look: {
            x: lead.pos.x + nose.x * 90,
            y: lead.pos.y + 6,
            z: lead.pos.z + nose.z * 90
          },
          fov: Math.PI / 3
        };
      },
      run: function (seconds, dt) {
        dt = dt || 1 / 60;
        var guard = 0;
        while (!this.finished && this.t < seconds && guard < 200000) {
          this.step(dt, null);
          guard++;
        }
        return this.result();
      },
      result: function () {
        var lead = mode.leader();
        return {
          ok: harness ? harness.ok() : true,
          mode: modeId,
          seed: seed,
          difficulty: diffLabel,
          t: this.t,
          winner: lead ? lead.id : "",
          finished: this.finished,
          completed: !!this.completed,
          timedOut: !!(this.finished && !this.completed),
          roundClock: !!mode.roundClock,
          format: format,
          players: n,
          stats: mode.stats || null,
          loadouts: looks.map(function (L) { return L.short; }),
          places: mode.crafts.map(function (c) { return { id: c.id, ring: c.ring, done: c.done, place: c.place, hp: Math.round(c.hp), alive: c.alive }; }),
          incidents: harness ? harness.incidents() : []
        };
      }
    };
    return match;
  }

  var api = { createMatch: createMatch, AI_NAMES: AI_NAMES };
  root.MzAi = root.MzAi || {};
  root.MzAi.match = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
