/* Shared helpers for Mazzaroth AI players. No I/O. Safe in the browser and in Node. */
(function (root) {
  "use strict";
  function mulberry32(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function wrapAngle(a) {
    a = Math.atan2(Math.sin(a), Math.cos(a));
    return a;
  }
  function finite(n) { return typeof n === "number" && isFinite(n); }
  function gauss(rng) {
    var u = Math.max(1e-9, rng());
    var v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  var api = { mulberry32: mulberry32, clamp: clamp, wrapAngle: wrapAngle, finite: finite, gauss: gauss };
  root.MzAi = root.MzAi || {};
  root.MzAi.util = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
