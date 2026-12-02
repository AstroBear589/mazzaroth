/* On-screen stick and fire button.
   Phone profiles drive these with pointer events. They do not send keys. */
(function (root) {
  "use strict";
  var state = { yaw: 0, pitch: 0, fire: false, events: 0, mounted: false, follow: 0 };
  var pad = null;
  var stick = null;
  var fireBtn = null;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function mount(parent) {
    if (state.mounted) return pad;
    parent = parent || document.body;
    document.body.classList.add("mz-phone");
    pad = document.createElement("div");
    pad.id = "mz-touch";
    pad.innerHTML = "<div id=\"mz-stick\" role=\"slider\" aria-label=\"steer\"></div><button id=\"mz-fire\" type=\"button\">FIRE</button>";
    var css = document.createElement("style");
    css.textContent = [
      "body.mz-phone{display:block;height:100%}",
      "body.mz-phone #mz-ai-panel{position:absolute;left:8px;top:8px;right:88px;z-index:6;padding:0;background:transparent;border:0;pointer-events:none;max-height:64px;overflow:hidden}",
      "body.mz-phone .stage{height:100%}body.mz-phone canvas{width:100%;height:100%}",
      "#mz-touch{position:fixed;left:0;right:0;bottom:0;z-index:7;height:150px;pointer-events:none}",
      "#mz-stick{position:absolute;left:16px;bottom:16px;width:112px;height:112px;border-radius:56px;border:2px solid rgba(245,184,0,.9);background:rgba(8,10,20,.45);pointer-events:auto;touch-action:none}",
      "#mz-fire{position:absolute;right:16px;bottom:28px;width:72px;height:72px;border-radius:36px;border:2px solid #F5B800;background:#161200;color:#fff;font:800 12px system-ui;pointer-events:auto;touch-action:manipulation}"
    ].join("");
    document.head.appendChild(css);
    parent.appendChild(pad);
    stick = pad.querySelector("#mz-stick");
    fireBtn = pad.querySelector("#mz-fire");
    stick.addEventListener("pointerdown", onStick);
    stick.addEventListener("pointermove", onStick);
    stick.addEventListener("pointerup", releaseStick);
    stick.addEventListener("pointercancel", releaseStick);
    fireBtn.addEventListener("pointerdown", function (ev) {
      ev.preventDefault();
      state.fire = true;
      state.events++;
    });
    fireBtn.addEventListener("pointerup", function () { state.fire = false; state.events++; });
    fireBtn.addEventListener("pointercancel", function () { state.fire = false; });
    state.mounted = true;
    return pad;
  }

  function onStick(ev) {
    if (ev.buttons === 0 && ev.type === "pointermove") return;
    var r = stick.getBoundingClientRect();
    var dx = ev.clientX - (r.left + r.width / 2);
    var dy = ev.clientY - (r.top + r.height / 2);
    var max = r.width * 0.42;
    state.yaw = clamp(dx / max, -1, 1);
    state.pitch = clamp(-dy / max, -1, 1);
    state.events++;
  }

  function releaseStick() {
    state.yaw = 0;
    state.pitch = 0;
    state.events++;
  }

  function pointFor(yaw, pitch) {
    var r = stick.getBoundingClientRect();
    var max = r.width * 0.42;
    return {
      x: r.left + r.width / 2 + clamp(yaw, -1, 1) * max,
      y: r.top + r.height / 2 - clamp(pitch, -1, 1) * max
    };
  }

  function pointer(type, x, y, id) {
    return new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      pointerType: "touch",
      clientX: x,
      clientY: y,
      buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1
    });
  }

  /* The AI calls this. It moves the on-screen stick. It does not send a key. */
  function drive(input) {
    if (!state.mounted) return read();
    input = input || {};
    var p = pointFor(input.stickYaw || 0, input.stickPitch || 0);
    stick.dispatchEvent(pointer("pointerdown", p.x, p.y, 1));
    stick.dispatchEvent(pointer("pointermove", p.x, p.y, 1));
    var fr = fireBtn.getBoundingClientRect();
    var fx = fr.left + fr.width / 2;
    var fy = fr.top + fr.height / 2;
    if (input.fire) fireBtn.dispatchEvent(pointer("pointerdown", fx, fy, 2));
    else fireBtn.dispatchEvent(pointer("pointerup", fx, fy, 2));
    var yaw = input.stickYaw || 0;
    var pitch = input.stickPitch || 0;
    state.follow = Math.abs(state.yaw - yaw) + Math.abs(state.pitch - pitch);
    if (!!input.fire !== state.fire) state.follow += 1;
    return read();
  }

  function read() {
    return {
      stickYaw: state.yaw,
      stickPitch: state.pitch,
      stickRoll: 0,
      throttle: 0,
      boost: false,
      brake: false,
      fire: state.fire,
      aim: 0
    };
  }

  function layout() {
    var issues = [];
    if (!stick || !fireBtn) return { issues: ["touch controls are not mounted"] };
    var vpW = window.innerWidth;
    var vpH = window.innerHeight;
    function box(el, name) {
      var r = el.getBoundingClientRect();
      if (r.width < 44 || r.height < 44) issues.push(name + " is under 44px");
      if (r.left < -1 || r.top < -1 || r.right > vpW + 1 || r.bottom > vpH + 1) issues.push(name + " sits outside the viewport");
      if (r.width === 0 || r.height === 0) issues.push(name + " has no size");
      return r;
    }
    var a = box(stick, "stick");
    var b = box(fireBtn, "fire");
    var overlap = a.right > b.left && b.right > a.left && a.bottom > b.top && b.bottom > a.top;
    if (overlap) issues.push("stick overlaps the fire button");
    var hud = document.getElementById("mz-ai-panel");
    if (hud) {
      var h = hud.getBoundingClientRect();
      if (h.bottom > a.top && h.right > a.left && h.left < a.right) issues.push("HUD covers the stick");
    }
    return {
      issues: issues,
      stick: { x: a.left, y: a.top, w: a.width, h: a.height },
      fire: { x: b.left, y: b.top, w: b.width, h: b.height },
      viewport: { w: vpW, h: vpH },
      dpr: window.devicePixelRatio || 1
    };
  }

  var api = {
    mount: mount,
    drive: drive,
    read: read,
    layout: layout,
    events: function () { return state.events; },
    follow: function () { return state.follow; }
  };
  root.MzAi = root.MzAi || {};
  root.MzAi.touch = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
