const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const platform = require("../../mz-ai/platform.js");

const root = path.join(__dirname, "..", "..");
const game = fs.readFileSync(path.join(root, "game.js"), "utf8");
const pad = fs.readFileSync(path.join(root, "mz-pad-ps.js"), "utf8");

function table(body) {
  var out = {};
  body.split(",").forEach(function (part) {
    var m = part.match(/^([A-Z]+):"([^"]*)"$/);
    if (m) out[m[1]] = JSON.parse("\"" + m[2] + "\"");
  });
  return out;
}

test("the required platforms are iPhone, PC, Xbox, PlayStation, and Xaman", function () {
  assert.deepEqual(platform.REQUIRED, ["iphone", "pc", "xbox", "playstation", "xaman"]);
  assert.equal(platform.REQUIRED.indexOf("android"), -1);
});

test("glyphs match the game prompt table", function () {
  var m = game.match(/var Mm=\{xbox:\{([^}]+)\},ps:\{([^}]+)\}\}/);
  assert.ok(m, "Mm table missing");
  var xbox = table(m[1]);
  var ps = table(m[2]);
  Object.keys(xbox).forEach(function (key) {
    assert.equal(platform.GLYPHS.xbox[key], xbox[key], "xbox " + key);
  });
  Object.keys(ps).forEach(function (key) {
    assert.equal(platform.GLYPHS.ps[key], ps[key], "ps " + key);
  });
  assert.equal(platform.fill("{A} {X} {MENU}", "ps"), platform.GLYPHS.ps.A + " " + platform.GLYPHS.ps.X + " Options");
  assert.equal(platform.fill("{A} {MENU}", "xbox"), "A Menu");
});

test("stick deadzone is the game's radial 0.16 curve", function () {
  assert.match(game, /XH=\.16/);
  assert.equal(platform.DEADZONE, 0.16);
  assert.deepEqual(platform.applyStick(0.1, 0), [0, 0]);
  var out = platform.applyStick(0.5, 0);
  assert.ok(out[0] > 0.3 && out[0] < 0.5);
  assert.equal(out[1], 0);
});

test("button indices and labels match the PlayStation remap steps", function () {
  assert.equal(platform.BUTTONS.A, 0);
  assert.equal(platform.BUTTONS.B, 1);
  assert.equal(platform.BUTTONS.X, 2);
  assert.equal(platform.BUTTONS.Y, 3);
  assert.equal(platform.BUTTONS.LT, 6);
  assert.equal(platform.BUTTONS.RT, 7);
  assert.equal(platform.BUTTONS.VIEW, 8);
  assert.equal(platform.BUTTONS.MENU, 9);
  var steps = [];
  var re = /\[(\d+), "([^"]+)", "([^"]+)", "([^"]+)"\]/g;
  var m;
  while ((m = re.exec(pad))) steps.push(m);
  assert.equal(steps.length, 16);
  steps.forEach(function (row) {
    var index = Number(row[1]);
    assert.equal(platform.LABELS.ps[index], row[3], "ps " + index);
    assert.equal(platform.LABELS.xbox[index], row[4], "xbox " + index);
  });
});

test("controller ids follow MZ_PAD_FAMILY", function () {
  assert.match(pad, /045e\|microsoft/);
  assert.match(pad, /054c\|sony\|playstation\|dualshock\|dualsense/);
  assert.equal(platform.familyFromId(platform.PADS.xbox.id), "xbox");
  assert.equal(platform.familyFromId(platform.PADS.playstation.id), "ps");
  assert.equal(platform.familyFromId("Wireless Controller"), "ps");
  assert.equal(platform.familyFromId("Xbox 360 Controller (XInput STANDARD GAMEPAD)"), "xbox");
});

test("the game calls dual rumble and has no Ultra graphics style", function () {
  assert.match(game, /playEffect\("dual-rumble"/);
  assert.match(game, /weakMagnitude/);
  assert.match(game, /strongMagnitude/);
  assert.match(game, /<button data-g="low">Low<\/button><button data-g="med">Medium<\/button><button data-g="high">High<\/button>/);
  assert.equal(game.indexOf('data-g="ultra"'), -1);
  var vl = game.match(/Vl=\{low:\{[^}]+\},med:\{[^}]+\},high:\{[^}]+\}\}/);
  assert.ok(vl);
  assert.equal(vl[0].indexOf("ultra"), -1);
});

test("camera lag is the chase ease at rate 5", function () {
  assert.equal(platform.cameraLagMs(), 200);
  assert.equal(platform.lookScale(10, 2), 20);
  assert.equal(platform.lookScale(10, 0.1), 3);
});
