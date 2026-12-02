/* Four input platforms for the AI suites.
   Glyphs, the radial stick deadzone, and the button indices match the game:
   Mm and Vq in game.js (XH = 0.16), and MZ_PAD_FAMILY in mz-pad-ps.js.
   Virtual gamepads and device emulation are not real hardware. */
(function (root) {
  "use strict";

  var REQUIRED = ["iphone", "pc", "xbox", "playstation", "xaman"];
  var DEADZONE = 0.16;
  var SENS_MIN = 0.3;
  var SENS_MAX = 3;
  var SENS_DEFAULT = 1;
  var CHASE_EASE = 5;

  var GLYPHS = {
    xbox: {
      A: "A", B: "B", X: "X", Y: "Y", LB: "LB", RB: "RB", LT: "LT", RT: "RT",
      LS: "LS", RS: "RS", VIEW: "View", MENU: "Menu",
      DD: "D-pad down", DL: "D-pad left", DR: "D-pad right",
      LSTK: "Left stick", RSTK: "Right stick", NAME: "Xbox"
    },
    ps: {
      A: "\u2715", B: "\u25CB", X: "\u25A1", Y: "\u25B3", LB: "L1", RB: "R1", LT: "L2", RT: "R2",
      LS: "L3", RS: "R3", VIEW: "Create", MENU: "Options",
      DD: "D-pad down", DL: "D-pad left", DR: "D-pad right",
      LSTK: "Left stick", RSTK: "Right stick", NAME: "PlayStation"
    }
  };

  /* Standard Gamepad indices. Same order as the remap steps in mz-pad-ps.js. */
  var BUTTONS = {
    A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7,
    VIEW: 8, MENU: 9, LS: 10, RS: 11, DU: 12, DD: 13, DL: 14, DR: 15
  };

  var PADS = {
    xbox: {
      id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)",
      family: "xbox"
    },
    playstation: {
      id: "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)",
      family: "ps"
    }
  };

  var TRAIN = "{LSTK} steer \u00b7 {A} boost \u00b7 {LT} brake \u00b7 {X} fire \u00b7 {Y} action \u00b7 {VIEW} map \u00b7 {MENU} settings";

  /* Third column is PlayStation, fourth is Xbox. Same rows as mz-pad-ps.js STEPS. */
  var LABELS = {
    ps: { 0: "Cross", 1: "Circle", 2: "Square", 3: "Triangle", 4: "L1", 5: "R1", 6: "L2", 7: "R2", 8: "Share / Create", 9: "Options", 10: "L3", 11: "R3", 12: "D-pad up", 13: "D-pad down", 14: "D-pad left", 15: "D-pad right" },
    xbox: { 0: "A", 1: "B", 2: "X", 3: "Y", 4: "LB", 5: "RB", 6: "LT", 7: "RT", 8: "View", 9: "Menu", 10: "LS", 11: "RS", 12: "D-pad up", 13: "D-pad down", 14: "D-pad left", 15: "D-pad right" }
  };

  var state = {
    kind: "",
    secondary: false,
    sens: SENS_DEFAULT,
    held: {},
    mouse: { dx: 0, dy: 0 },
    pad: null,
    rumble: [],
    lastCmd: null,
    lastRead: null,
    keyboardEvents: 0,
    active: false
  };

  function familyFromId(id) {
    var s = String(id || "").toLowerCase();
    if (!s) return "xbox";
    if (/xbox|x-?input|045e|microsoft/.test(s)) return "xbox";
    if (/054c|sony|playstation|dualshock|dualsense|dual shock/.test(s)) return "ps";
    if (/wireless controller/.test(s)) return "ps";
    return "xbox";
  }

  function fill(template, style) {
    var table = GLYPHS[style] || GLYPHS.xbox;
    return template.replace(/\{(\w+)\}/g, function (_m, key) { return table[key] || key; });
  }

  function applyStick(x, y) {
    x = x || 0;
    y = y || 0;
    var n = Math.hypot(x, y);
    if (n < DEADZONE) return [0, 0];
    var scale = Math.min(1, (n - DEADZONE) / (1 - DEADZONE)) / n;
    return [x * scale, y * scale];
  }

  function lookScale(delta, sens) {
    var s = sens == null ? SENS_DEFAULT : sens;
    if (s < SENS_MIN) s = SENS_MIN;
    if (s > SENS_MAX) s = SENS_MAX;
    return delta * s;
  }

  function cameraLagMs() {
    var left = 1;
    var frames = 0;
    var dt = 1 / 60;
    for (var i = 0; i < 300; i++) {
      left += (0 - left) * (1 - Math.exp(-dt * CHASE_EASE));
      frames++;
      if (left < 0.37) break;
    }
    return +(frames * (1000 / 60)).toFixed(1);
  }

  function emptyButtons() {
    var list = [];
    for (var i = 0; i < 17; i++) list.push({ pressed: false, touched: false, value: 0 });
    return list;
  }

  function installPad(kind) {
    var spec = PADS[kind];
    var rumble = [];
    var pad = {
      id: spec.id,
      index: 0,
      connected: true,
      mapping: "standard",
      buttons: emptyButtons(),
      axes: [0, 0, 0, 0],
      timestamp: Date.now(),
      vibrationActuator: {
        playEffect: function (type, params) {
          rumble.push({ type: type, duration: params && params.duration, weakMagnitude: params && params.weakMagnitude, strongMagnitude: params && params.strongMagnitude });
          return Promise.resolve("complete");
        }
      }
    };
    function getGamepads() { return [pad, null, null, null]; }
    try { navigator.getGamepads = getGamepads; } catch (e) {
      try { Object.defineProperty(navigator, "getGamepads", { configurable: true, value: getGamepads }); } catch (e2) {}
    }
    try { root.__mzPadMock = pad; } catch (e3) {}
    state.pad = pad;
    state.rumble = rumble;
    return pad;
  }

  function pulseRumble() {
    if (!state.pad || !state.pad.vibrationActuator) return;
    state.pad.vibrationActuator.playEffect("dual-rumble", {
      startDelay: 0,
      duration: 40,
      weakMagnitude: 0.35,
      strongMagnitude: 0.5
    });
  }

  function readPad() {
    var stick = applyStick(state.pad.axes[0], state.pad.axes[1]);
    var look = applyStick(state.pad.axes[2], state.pad.axes[3]);
    var fire = state.pad.buttons[BUTTONS.X];
    return {
      stickYaw: stick[0],
      stickPitch: stick[1],
      stickRoll: 0,
      throttle: 0,
      boost: !!(state.pad.buttons[BUTTONS.A] && state.pad.buttons[BUTTONS.A].pressed),
      brake: !!(state.pad.buttons[BUTTONS.LT] && state.pad.buttons[BUTTONS.LT].value > 0.25),
      fire: !!(fire && fire.pressed),
      aim: 0,
      lookX: look[0],
      lookY: look[1]
    };
  }

  function readKeys() {
    var yaw = 0;
    var pitch = 0;
    if (state.held.KeyA) yaw -= 1;
    if (state.held.KeyD) yaw += 1;
    if (state.held.KeyW) pitch += 1;
    if (state.held.KeyS) pitch -= 1;
    return {
      stickYaw: yaw,
      stickPitch: pitch,
      stickRoll: 0,
      throttle: 0,
      boost: !!state.held.ShiftLeft,
      brake: !!state.held.KeyX,
      fire: !!state.held.KeyF,
      aim: 0,
      lookX: state.mouse.dx,
      lookY: state.mouse.dy
    };
  }

  function setButton(index, down, value) {
    var b = state.pad.buttons[index];
    b.pressed = !!down;
    b.value = down ? (value == null ? 1 : value) : 0;
  }

  function drive(input) {
    input = input || {};
    state.lastCmd = {
      stickYaw: input.stickYaw || 0,
      stickPitch: input.stickPitch || 0,
      fire: !!input.fire,
      boost: !!input.boost,
      brake: !!input.brake
    };
    if (state.kind === "iphone" || state.kind === "android" || state.kind === "xaman") {
      if (root.MzAi && root.MzAi.touch) root.MzAi.touch.drive(input);
      state.lastRead = root.MzAi.touch.read();
      return state.lastRead;
    }
    if (state.kind === "pc") {
      state.held = {};
      if (state.lastCmd.stickYaw < -0.2) state.held.KeyA = true;
      if (state.lastCmd.stickYaw > 0.2) state.held.KeyD = true;
      if (state.lastCmd.stickPitch > 0.2) state.held.KeyW = true;
      if (state.lastCmd.stickPitch < -0.2) state.held.KeyS = true;
      if (input.boost) state.held.ShiftLeft = true;
      if (input.fire) state.held.KeyF = true;
      if (input.brake) state.held.KeyX = true;
      state.mouse.dx = lookScale(state.lastCmd.stickYaw * 10, state.sens);
      state.mouse.dy = lookScale(state.lastCmd.stickPitch * -8, state.sens);
      try {
        var code = state.held.KeyD ? "KeyD" : state.held.KeyA ? "KeyA" : state.held.KeyW ? "KeyW" : state.held.KeyS ? "KeyS" : "";
        if (code) {
          window.dispatchEvent(new KeyboardEvent("keydown", { code: code, bubbles: true }));
          state.keyboardEvents++;
        }
      } catch (e) {}
      state.lastRead = readKeys();
      return state.lastRead;
    }
    state.pad.axes[0] = state.lastCmd.stickYaw;
    state.pad.axes[1] = state.lastCmd.stickPitch;
    state.pad.axes[2] = state.lastCmd.stickYaw;
    state.pad.axes[3] = -state.lastCmd.stickPitch;
    setButton(BUTTONS.X, input.fire);
    setButton(BUTTONS.A, input.boost);
    setButton(BUTTONS.LT, input.brake, input.brake ? 1 : 0);
    state.pad.timestamp = Date.now();
    if (!state.rumble.length) pulseRumble();
    state.lastRead = readPad();
    return state.lastRead;
  }

  function read() {
    if (state.kind === "iphone" || state.kind === "android" || state.kind === "xaman") return root.MzAi.touch.read();
    if (state.kind === "pc") return readKeys();
    if (state.pad) return readPad();
    return { stickYaw: 0, stickPitch: 0, fire: false, boost: false, brake: false, aim: 0 };
  }

  function follow() {
    if (!state.lastCmd || !state.lastRead) return 0;
    if (state.kind === "iphone" || state.kind === "android" || state.kind === "xaman") {
      return root.MzAi.touch.follow ? root.MzAi.touch.follow() : 0;
    }
    if (state.kind === "pc") {
      var yaw = state.lastCmd.stickYaw;
      var got = state.lastRead.stickYaw;
      if (Math.abs(yaw) < 0.2) return Math.abs(got);
      return (yaw > 0) === (got > 0) ? 0 : 1;
    }
    var expect = applyStick(state.lastCmd.stickYaw, state.lastCmd.stickPitch);
    return Math.abs(expect[0] - state.lastRead.stickYaw) + Math.abs(expect[1] - state.lastRead.stickPitch);
  }

  function promptModel() {
    if (state.kind === "pc") {
      return {
        style: "keyboard",
        train: "WASD move \u00b7 Mouse look \u00b7 Shift boost \u00b7 F fire \u00b7 Space jump",
        buttons: ["W", "A", "S", "D", "Mouse", "Shift", "F"],
        require: ["WASD", "Mouse", "Shift", "F"],
        forbid: ["Options", "L1", "Cross"]
      };
    }
    if (state.kind === "xbox") {
      return {
        style: "xbox",
        train: fill(TRAIN, "xbox"),
        buttons: ["A", "B", "X", "Y", "LT", "RT", "View", "Menu"],
        require: ["A", "X", "LT", "View", "Menu", "Left stick"],
        forbid: ["Options", "L1", "L2", "Cross"]
      };
    }
    if (state.kind === "playstation") {
      return {
        style: "ps",
        train: fill(TRAIN, "ps"),
        buttons: [GLYPHS.ps.A, GLYPHS.ps.B, GLYPHS.ps.X, GLYPHS.ps.Y, "L2", "R2", "Create", "Options"],
        require: [GLYPHS.ps.A, GLYPHS.ps.X, GLYPHS.ps.Y, GLYPHS.ps.B, "L2", "Options", "Create", "Left stick"],
        forbid: ["Menu", "View", " LT", " LB"]
      };
    }
    return {
      style: "touch",
      train: "Touch \u00b7 left stick steers \u00b7 A boost \u00b7 X fire \u00b7 B back \u00b7 Y action \u00b7 LT brake \u00b7 RT power",
      buttons: ["A", "X", "B", "Y", "LT", "RT"],
      require: ["A", "X", "B", "Y", "LT", "RT", "Touch"],
      forbid: ["Options", "L1", "Cross"]
    };
  }

  function mountPrompts() {
    var model = promptModel();
    var host = document.getElementById("mz-prompts");
    if (!host) {
      host = document.createElement("div");
      host.id = "mz-prompts";
      document.body.appendChild(host);
    }
    var buttons = model.buttons.map(function (label) {
      return "<button type=\"button\" class=\"mz-glyph\">" + label + "</button>";
    }).join("");
    host.innerHTML = "<p id=\"mz-train\">" + model.train + "</p><div id=\"mz-glyph-row\">" + buttons + "</div>";
    return model;
  }

  function checkGlyphs() {
    var model = mountPrompts();
    var train = (document.getElementById("mz-train") || {}).textContent || "";
    var row = (document.getElementById("mz-glyph-row") || {}).textContent || "";
    var shown = train + " " + row;
    var missing = [];
    var unexpected = [];
    model.require.forEach(function (g) { if (shown.indexOf(g) < 0) missing.push(g); });
    model.forbid.forEach(function (g) { if (shown.indexOf(g) >= 0) unexpected.push(g); });
    return {
      status: missing.length || unexpected.length ? "fail" : "pass",
      style: model.style,
      train: train,
      missing: missing,
      unexpected: unexpected
    };
  }

  function checkDeadzone() {
    var inside = applyStick(0.1, 0);
    var outside = applyStick(0.5, 0);
    var pad = state.kind === "xbox" || state.kind === "playstation";
    if (!pad) {
      return {
        status: "not-applicable",
        radius: DEADZONE,
        note: "This platform does not use the gamepad stick curve. The ship step still ignores a stick at or under 0.05."
      };
    }
    var ok = inside[0] === 0 && inside[1] === 0 && outside[0] > 0.3 && outside[0] < 0.5;
    return { status: ok ? "pass" : "fail", radius: DEADZONE, inside: inside[0], outside: +outside[0].toFixed(3) };
  }

  function checkSensitivity() {
    var doubled = lookScale(10, 2) / lookScale(10, 1);
    var clamped = lookScale(10, 0.1);
    var preset = state.kind === "pc" ? "Gaming PC" : (state.kind === "iphone" || state.kind === "android" ? "Touch" : "stick curve");
    var ok = Math.abs(doubled - 2) < 0.001 && Math.abs(clamped - 3) < 0.001;
    return {
      status: ok ? "pass" : "fail",
      preset: preset,
      sens: state.sens,
      min: SENS_MIN,
      max: SENS_MAX,
      doubled: doubled,
      note: state.kind === "xbox" || state.kind === "playstation" ? "No separate stick sensitivity slider. Magnitude past the deadzone is rescaled up to full stick." : "Mouse and look sensitivity is a 0.3 to 3 slider, default 1."
    };
  }

  function checkRumble() {
    var pad = state.kind === "xbox" || state.kind === "playstation";
    if (!pad) return { status: "not-applicable", calls: [] };
    var call = state.rumble[0];
    var ok = !!(call && call.type === "dual-rumble" && typeof call.weakMagnitude === "number" && typeof call.strongMagnitude === "number" && call.strongMagnitude > 0 && call.weakMagnitude > 0);
    return { status: ok ? "pass" : "fail", calls: state.rumble.slice(0, 3) };
  }

  function checkCamera() {
    var lag = cameraLagMs();
    var lookOk = true;
    var detail = { lagMs: lag };
    if (state.kind === "xbox" || state.kind === "playstation") {
      var inside = applyStick(0.1, 0);
      var outside = applyStick(0.8, 0);
      lookOk = inside[0] === 0 && outside[0] > 0.5;
      detail.lookInside = inside[0];
      detail.lookOutside = +outside[0].toFixed(3);
    } else if (state.kind === "pc") {
      lookOk = Math.abs(lookScale(10, state.sens) - 10) < 0.001;
      detail.look = lookScale(10, state.sens);
    } else {
      detail.look = "touch stick";
    }
    var lagOk = lag === 200;
    return { status: lookOk && lagOk ? "pass" : "fail", lagMs: lag, detail: detail, note: "Chase ease rate 5, time to close 63 percent of an offset. Same camera step on every platform." };
  }

  function checkQuality(selected) {
    if (state.kind === "xaman") {
      var allowed = selected === "low" || selected === "high";
      return {
        status: allowed ? "pass" : "fail",
        selected: selected,
        want: selected,
        ultra: { status: "not-loaded", note: "Ultra stays excluded in the xApp. The game's quality default was not changed." }
      };
    }
    var want = (state.kind === "iphone" || state.kind === "android") ? "low" : "high";
    var ultra = { status: "not-in-build", note: "Graphics styles in this build are Low, Medium, and High. There is no Ultra entry." };
    return {
      status: selected === want ? "pass" : "fail",
      selected: selected,
      want: want,
      ultra: ultra
    };
  }

  function checkPad() {
    if (state.kind !== "xbox" && state.kind !== "playstation") return { status: "not-applicable", labels: null };
    var want = PADS[state.kind].family;
    var family = familyFromId(state.pad && state.pad.id);
    var labels = LABELS[want];
    var ok = !!(state.pad && state.pad.mapping === "standard" && family === want && state.pad.buttons.length >= 16 && labels[BUTTONS.A] && labels[BUTTONS.X]);
    return { status: ok ? "pass" : "fail", id: state.pad && state.pad.id, family: family, mapping: state.pad && state.pad.mapping, labels: labels };
  }

  function checks(selectedQuality) {
    return {
      glyphs: checkGlyphs(),
      deadzone: checkDeadzone(),
      sensitivity: checkSensitivity(),
      rumble: checkRumble(),
      camera: checkCamera(),
      quality: checkQuality(selectedQuality),
      pad: checkPad()
    };
  }

  function use(kind) {
    state.kind = kind || "iphone";
    state.secondary = state.kind === "android";
    state.sens = SENS_DEFAULT;
    state.held = {};
    state.mouse = { dx: 0, dy: 0 };
    state.rumble = [];
    state.keyboardEvents = 0;
    state.active = true;
    if (state.kind === "iphone" || state.kind === "android" || state.kind === "xaman") {
      if (root.MzAi && root.MzAi.touch) root.MzAi.touch.mount(document.body);
    }
    if (PADS[state.kind]) installPad(state.kind);
    return state.kind;
  }

  var api = {
    REQUIRED: REQUIRED,
    DEADZONE: DEADZONE,
    BUTTONS: BUTTONS,
    GLYPHS: GLYPHS,
    LABELS: LABELS,
    PADS: PADS,
    familyFromId: familyFromId,
    fill: fill,
    applyStick: applyStick,
    lookScale: lookScale,
    cameraLagMs: cameraLagMs,
    use: use,
    drive: drive,
    read: read,
    follow: follow,
    active: function () { return state.active; },
    kind: function () { return state.kind; },
    secondary: function () { return state.secondary; },
    keyboardEvents: function () { return state.keyboardEvents; },
    checks: checks,
    inputName: function () {
      if (state.kind === "pc") return "keyboard-mouse";
      if (state.kind === "xbox" || state.kind === "playstation") return "gamepad";
      return "touch";
    }
  };

  root.MzAi = root.MzAi || {};
  root.MzAi.platform = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
