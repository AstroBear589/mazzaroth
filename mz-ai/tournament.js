/* AI-only bracket. The game's tourney tab stores DAO results, and a nearby room
   can open a lobby. Neither one runs a bracket. This runner does, from ?mzai,
   and it does not add a screen to the normal game.
   Single elimination is the default. Round robin is there when you ask for it. */
(function (root) {
  "use strict";
  var Match = (typeof require === "function" && typeof module === "object") ? require("./match.js") : root.MzAi.match;

  var NAMES = ["Ursa Two", "Vega", "Rigel", "Altair", "Deneb", "Sirius", "Canopus", "Arcturus", "Pollux", "Castor", "Spica", "Antares"];

  function play(a, b, opts, round, index) {
    var seed = (opts.seed || 1) + round * 100 + index * 17;
    var mode = opts.mode || "dogfight";
    var match = Match.createMatch({
      mode: mode,
      seed: seed,
      difficulty: opts.difficulty || "hard",
      players: 2,
      names: [a, b],
      rings: 4,
      maxTime: opts.maxTime || 10,
      harness: false
    });
    var result = match.run(opts.maxTime || 10);
    var winner = result.winner || a;
    if (winner !== a && winner !== b) winner = result.places && result.places[0] && result.places[0].alive ? result.places[0].id : a;
    return { round: round, a: a, b: b, winner: winner, mode: mode, seed: seed, t: +result.t.toFixed(2) };
  }

  function single(names, opts) {
    var rounds = [];
    var field = names.slice();
    var round = 1;
    while (field.length > 1) {
      var next = [];
      for (var i = 0; i < field.length; i += 2) {
        if (i + 1 >= field.length) { next.push(field[i]); continue; }
        var game = play(field[i], field[i + 1], opts, round, i);
        rounds.push(game);
        next.push(game.winner);
      }
      field = next;
      round++;
    }
    return { kind: "single", champion: field[0] || "", games: rounds };
  }

  function robin(names, opts) {
    var games = [];
    var score = {};
    names.forEach(function (n) { score[n] = 0; });
    for (var i = 0; i < names.length; i++) {
      for (var j = i + 1; j < names.length; j++) {
        var game = play(names[i], names[j], opts, 1, games.length);
        games.push(game);
        score[game.winner] = (score[game.winner] || 0) + 1;
      }
    }
    var champion = names[0];
    names.forEach(function (n) { if (score[n] > score[champion]) champion = n; });
    return { kind: "robin", champion: champion, score: score, games: games };
  }

  function create(opts) {
    opts = opts || {};
    var n = Math.max(2, Math.min(12, opts.players || 4));
    var names = (opts.names || NAMES).slice(0, n);
    var table = opts.kind === "robin" ? robin(names, opts) : single(names, opts);
    table.seed = opts.seed || 1;
    table.mode = opts.mode || "dogfight";
    table.players = names;
    return table;
  }

  var api = { create: create, NAMES: NAMES };
  root.MzAi = root.MzAi || {};
  root.MzAi.tournament = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
