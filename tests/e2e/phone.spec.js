const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const SUITES = ["soak", "feel", "playthrough", "multiplayer", "crowd"];
const HEAP = 1024 * 1024 * 1024;

function platformOf(name) {
  if (name.indexOf("iphone") === 0) return "iphone";
  if (name.indexOf("android") === 0) return "android";
  if (name.indexOf("xbox") === 0) return "xbox";
  if (name.indexOf("playstation") === 0) return "playstation";
  if (name.indexOf("xaman") === 0) return "xaman";
  return "pc";
}

test("each AI suite reports pass or fail for this platform", async ({ page }, testInfo) => {
  const name = testInfo.project.name;
  const platform = platformOf(name);
  const phone = platform === "iphone" || platform === "android" || platform === "xaman";
  const quality = phone ? "low" : "high";
  const blocked = [];
  page.on("request", function (req) {
    const url = req.url();
    if (/xumm\.min\.js|\/ultra/i.test(url)) blocked.push(url);
  });
  await page.addInitScript(function (low) {
    var mem = low ? 2 : 8;
    var cores = low ? 4 : 8;
    try {
      Object.defineProperty(Navigator.prototype, "deviceMemory", { configurable: true, get: function () { return mem; } });
    } catch (e) {}
    try {
      Object.defineProperty(Navigator.prototype, "hardwareConcurrency", { configurable: true, get: function () { return cores; } });
    } catch (e) {}
  }, phone);

  const reports = [];
  for (let i = 0; i < SUITES.length; i++) {
    const suite = SUITES[i];
    var extra = platform === "xaman" ? "&xAppToken=preview&xAppStyle=dark&embed=xapp" : "";
    await page.goto("/ai-match.html?mzai=platform&touch=1&quality=" + quality + "&platform=" + platform + "&suite=" + suite + "&profile=" + encodeURIComponent(name) + extra);
    await page.waitForFunction(function () { return window.__mzAiPhone && window.__mzAiPhone.done; }, null, { timeout: 30000 });
    reports.push(await page.evaluate(function () { return window.__mzAiPhone; }));
  }

  const summary = {};
  reports.forEach(function (r) {
    summary[r.suite] = r.incidents.some(function (inc) { return inc.severity === "fail"; }) ? "fail" : "pass";
  });
  const outDir = path.join(process.cwd(), "qa");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "platform-" + name + ".json"), JSON.stringify({
    emulation: true,
    note: "Playwright emulation and virtual gamepads are not real hardware. A spot check on a real iPhone, a real Xbox pad, and a real PlayStation pad is still recommended.",
    platform: platform,
    secondary: platform === "android",
    required: ["iphone", "pc", "xbox", "playstation"],
    summary: summary,
    reports: reports
  }, null, 2));

  expect(reports.map(function (r) { return r.suite; }).sort()).toEqual(["100-player", "feel", "multiplayer", "playthrough", "soak"]);
  expect(summary).toEqual({ soak: "pass", feel: "pass", playthrough: "pass", multiplayer: "pass", "100-player": "pass" });
  reports.forEach(function (r) {
    expect(r.platform).toBe(platform);
    expect(r.secondary).toBe(platform === "android");
    expect(r.emulationNote).toContain("real iPhone");
    expect(r.emulationNote).toContain("PlayStation");
    expect(r.quality).toBe(quality);
    if (platform === "xaman") {
      expect(r.ultra).toBe("not-loaded");
      expect(r.xapp.ultraPack.loaded).toBe(false);
      expect(r.xapp.ultraPack.sdkCdn).toBe("not-loaded");
      expect(r.xapp.mainnetOpened).toBe(false);
      expect(r.xapp.realSigning).toContain("approval");
      expect(r.xapp.layout.status).toBe("pass");
      expect(r.xapp.sdk.ready).toBe(true);
      expect(r.xapp.sdk.theme).toBe("dark");
      expect(r.xapp.sdk.payloadRejected).toBe(true);
      expect(r.xapp.flows.filter(function (f) { return f.status !== "pass"; })).toEqual([]);
    } else {
      expect(r.ultra).toBe("not-in-build");
      expect(r.checks.quality.ultra.status).toBe("not-in-build");
    }
    expect(r.liveSocket).toBe("not-opened");
    expect(r.fps).toBeGreaterThan(10);
    expect(r.incidents.filter(function (inc) { return inc.severity === "fail"; })).toEqual([]);
    expect(r.checks.glyphs.status).toBe("pass");
    expect(r.checks.camera.status).toBe("pass");
    expect(r.checks.camera.lagMs).toBe(200);
    expect(r.checks.sensitivity.status).toBe("pass");
    if (platform === "xaman") {
      expect(r.engine).toBe("webkit");
      expect(r.input).toBe("touch");
      expect(r.keyboard).toBe(false);
      expect(r.dpr).toBe(3);
      if (r.heap != null) expect(r.heap).toBeLessThan(HEAP);
    }
    if (platform === "iphone") {
      expect(r.engine).toBe("webkit");
      expect(r.dpr).toBe(3);
      expect(r.input).toBe("touch");
      expect(r.keyboard).toBe(false);
      if (r.heap != null) expect(r.heap).toBeLessThan(HEAP);
    }
    if (platform === "android") {
      expect(r.input).toBe("touch");
      expect(r.engine).toBe("chromium");
      expect(r.memoryStatus).toBe("pass");
      expect(r.heap).toBeLessThan(HEAP);
    }
    if (platform === "pc") {
      expect(r.input).toBe("keyboard-mouse");
      expect(r.engine).toBe("chromium");
      expect(r.keyboard).toBe(true);
      expect(r.checks.glyphs.train).toContain("WASD");
      expect(r.checks.glyphs.train).toContain("Mouse");
    }
    if (platform === "xbox" || platform === "playstation") {
      expect(r.input).toBe("gamepad");
      expect(r.keyboard).toBe(false);
      expect(r.checks.pad.status).toBe("pass");
      expect(r.checks.pad.mapping).toBe("standard");
      expect(r.checks.deadzone.status).toBe("pass");
      expect(r.checks.deadzone.radius).toBe(0.16);
      expect(r.checks.rumble.status).toBe("pass");
      expect(r.checks.rumble.calls[0].type).toBe("dual-rumble");
    }
    if (platform === "xbox") {
      expect(r.checks.pad.family).toBe("xbox");
      expect(r.checks.glyphs.train).toContain("Menu");
      expect(r.checks.glyphs.train).toContain("View");
    }
    if (platform === "playstation") {
      expect(r.checks.pad.family).toBe("ps");
      expect(r.checks.glyphs.train).toContain("Options");
      expect(r.checks.glyphs.train).toContain("Create");
      expect(r.checks.glyphs.train).toContain("\u2715");
    }
  });
  if (name.indexOf("landscape") !== -1) expect(reports[0].orientation).toBe("landscape");
  if (name.indexOf("portrait") !== -1) expect(reports[0].orientation).toBe("portrait");
  expect(blocked).toEqual([]);
});
