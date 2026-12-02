/* Plain vec3 math. The AI match never touches a physics body except through these vectors. */
(function (root) {
  "use strict";
  function v(x, y, z) { return { x: x || 0, y: y || 0, z: z || 0 }; }
  function copy(a) { return { x: a.x, y: a.y, z: a.z }; }
  function add(a, b) { return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }; }
  function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }
  function scale(a, s) { return { x: a.x * s, y: a.y * s, z: a.z * s }; }
  function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
  function cross(a, b) {
    return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
  }
  function len(a) { return Math.hypot(a.x, a.y, a.z); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }
  function finite(a) { return !!a && isFinite(a.x) && isFinite(a.y) && isFinite(a.z); }
  function normalize(a) {
    var l = len(a);
    if (!(l > 1e-8)) return { x: 0, y: 0, z: -1 };
    return { x: a.x / l, y: a.y / l, z: a.z / l };
  }
  function lerp(a, b, t) { return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }; }
  var api = {
    v: v, copy: copy, add: add, sub: sub, scale: scale, dot: dot, cross: cross,
    len: len, dist: dist, finite: finite, normalize: normalize, lerp: lerp
  };
  root.MzAi = root.MzAi || {};
  root.MzAi.vec = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
