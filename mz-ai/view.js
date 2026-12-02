/* Spectator camera. Projects the match into a 2D canvas. Cheap enough for integrated graphics:
   one canvas, no extra scene graph, a few dozen line segments per frame. */
(function (root) {
  "use strict";
  var Vec = (typeof require === "function" && typeof module === "object") ? require("./vec.js") : root.MzAi.vec;

  function basis(eye, look) {
    var f = Vec.normalize(Vec.sub(look, eye));
    var up = { x: 0, y: 1, z: 0 };
    var r = Vec.cross(f, up);
    if (Vec.len(r) < 1e-6) r = { x: 1, y: 0, z: 0 };
    else r = Vec.normalize(r);
    var u = Vec.cross(r, f);
    return { f: f, r: r, u: u };
  }

  function project(cam, point, w, h) {
    var b = cam._basis || basis(cam.eye, cam.look);
    var d = Vec.sub(point, cam.eye);
    var z = Vec.dot(d, b.f);
    if (z < 1) return null;
    var x = Vec.dot(d, b.r);
    var y = Vec.dot(d, b.u);
    var fov = cam.fov || Math.PI / 3;
    var s = (h * 0.5) / Math.tan(fov * 0.5) / z;
    return { x: w * 0.5 + x * s, y: h * 0.5 - y * s, z: z };
  }

  function smoothCam(prev, desired) {
    if (!prev) return { eye: Vec.copy(desired.eye), look: Vec.copy(desired.look), fov: desired.fov || Math.PI / 3 };
    return {
      eye: Vec.lerp(prev.eye, desired.eye, 0.08),
      look: Vec.lerp(prev.look, desired.look, 0.12),
      fov: desired.fov || Math.PI / 3
    };
  }

  function ringPoints(ring) {
    var pts = [];
    for (var i = 0; i < 18; i++) {
      var a = (i / 18) * Math.PI * 2;
      pts.push({ x: ring.x + Math.cos(a) * ring.r, y: ring.y + Math.sin(a) * ring.r * 0.72, z: ring.z });
    }
    return pts;
  }

  function draw(ctx, world, cam, w, h) {
    cam._basis = basis(cam.eye, cam.look);
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#07051a");
    g.addColorStop(0.55, "#120a28");
    g.addColorStop(1, "#1a1030");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(127,216,255,0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = -4; gx <= 4; gx++) {
      var a = project(cam, { x: gx * 120, y: 9, z: -800 }, w, h);
      var b = project(cam, { x: gx * 120, y: 9, z: 400 }, w, h);
      if (a && b) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    }
    ctx.stroke();

    var rings = world.lod ? (world.rings || []).slice(0, 4) : (world.rings || []);
    for (var r = 0; r < rings.length; r++) {
      var pts = ringPoints(rings[r]);
      ctx.beginPath();
      var started = false;
      for (var p = 0; p < pts.length; p++) {
        var q = project(cam, pts[p], w, h);
        if (!q) { started = false; continue; }
        if (!started) { ctx.moveTo(q.x, q.y); started = true; }
        else ctx.lineTo(q.x, q.y);
      }
      ctx.closePath();
      ctx.strokeStyle = r === 0 ? "#F5B800" : "rgba(127,216,255,0.85)";
      ctx.lineWidth = r === 0 ? 3 : 2;
      ctx.stroke();
    }

    var shots = world.shots || [];
    ctx.fillStyle = "#fff4c2";
    for (var s = 0; s < shots.length; s++) {
      var sp = project(cam, shots[s].pos, w, h);
      if (!sp) continue;
      ctx.fillRect(sp.x - 1.5, sp.y - 1.5, 3, 3);
    }

    var crafts = (world.crafts || []).slice().sort(function (a, b) {
      return Vec.dist(b.pos, cam.eye) - Vec.dist(a.pos, cam.eye);
    });
    ctx.font = "12px system-ui, sans-serif";
    ctx.textAlign = "center";
    for (var c = 0; c < crafts.length; c++) {
      var craft = crafts[c];
      var cp = project(cam, craft.pos, w, h);
      if (!cp) continue;
      var size = Math.max(world.lod ? 4 : 6, Math.min(world.lod ? 14 : 22, 900 / cp.z));
      ctx.save();
      ctx.translate(cp.x, cp.y);
      ctx.fillStyle = craft.alive === false ? "#666" : (craft.color || "#7fd8ff");
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.lineTo(size * 0.7, size * 0.8);
      ctx.lineTo(0, size * 0.35);
      ctx.lineTo(-size * 0.7, size * 0.8);
      ctx.closePath();
      ctx.fill();
      if (craft.teamColor) {
        ctx.strokeStyle = craft.teamColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, size + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (craft.windupLeft > 0) {
        ctx.strokeStyle = "#fff";
        ctx.globalAlpha = 0.45 + 0.55 * (1 - Math.min(1, craft.windupLeft / 6));
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -size * 0.15, size * 0.95, -2.5, -0.65);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (craft.loadout && craft.loadout.weaponSkin) {
        ctx.fillStyle = craft.loadout.weaponSkin.hex;
        ctx.fillRect(size * 0.2, -2, 6, 3);
      }
      if (!(world.lod && c > 4)) {
        ctx.fillStyle = "#fff";
        ctx.fillText(craft.id + (craft.done ? " ok" : ""), 0, -size - 6);
      }
      ctx.restore();
    }
    var roster = world.loadouts || [];
    if (roster.length) {
      ctx.textAlign = "left";
      ctx.font = "10px system-ui, sans-serif";
      for (var li = 0; li < roster.length && li < 12; li++) {
        ctx.fillStyle = roster[li].color || "#fff";
        ctx.fillRect(w - 168, 44 + li * 14, 8, 8);
        ctx.fillStyle = "rgba(255,255,255,.88)";
        ctx.fillText(String(roster[li].short || "").slice(0, 28), w - 156, 52 + li * 14);
      }
    }

    ctx.fillStyle = "rgba(8,6,20,0.72)";
    ctx.fillRect(w * 0.5 - 70, 10, 140, 28);
    ctx.strokeStyle = "#F5B800";
    ctx.strokeRect(w * 0.5 - 70, 10, 140, 28);
    ctx.fillStyle = "#F5B800";
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("TESTNET", w * 0.5, 30);
    ctx.fillStyle = "rgba(255,255,255,0.86)";
    ctx.font = "12px system-ui, sans-serif";
    ctx.textAlign = "left";
    var label = (world.mode || "") + "  ·  " + (world.difficulty || "") + "  ·  seed " + world.seed;
    ctx.fillText(label, 12, h - 16);
    if (world.completed) {
      ctx.textAlign = "center";
      ctx.font = "700 28px system-ui, sans-serif";
      ctx.fillStyle = "#F5B800";
      ctx.fillText("FINISH", w * 0.5, h * 0.5);
    }
  }

  var api = { project: project, basis: basis, smoothCam: smoothCam, draw: draw };
  root.MzAi = root.MzAi || {};
  root.MzAi.view = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
