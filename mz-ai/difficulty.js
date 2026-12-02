/* Difficulty is a handful of numbers. Higher tiers react sooner, aim tighter, and look further along the course.
   They do not get a faster ship. Every tier is stepped by the same integrator. */
(function (root) {
  "use strict";
  var TIERS = {
    easy: { id: "easy", reaction: 0.48, aimError: 0.34, decision: 0.42, lookahead: 0.42 },
    normal: { id: "normal", reaction: 0.18, aimError: 0.09, decision: 0.84, lookahead: 1.05 },
    hard: { id: "hard", reaction: 0.1, aimError: 0.055, decision: 0.9, lookahead: 1.25 },
    legendary: { id: "legendary", reaction: 0.045, aimError: 0.02, decision: 0.98, lookahead: 1.2 }
  };
  var ORDER = ["easy", "normal", "hard", "legendary"];
  function get(id) {
    var key = String(id || "normal").toLowerCase();
    return TIERS[key] ? Object.assign({}, TIERS[key]) : Object.assign({}, TIERS.normal);
  }
  function list() { return ORDER.slice(); }
  var api = { TIERS: TIERS, ORDER: ORDER, get: get, list: list };
  root.MzAi = root.MzAi || {};
  root.MzAi.difficulty = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
