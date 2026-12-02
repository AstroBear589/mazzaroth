const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const SUITES = ["soak", "feel", "playthrough", "multiplayer", "crowd"];
const HEAP = 1024 * 1024 * 1024;

test("phone profile runs every AI suite on touch controls", async ({ page }, testInfo) => {
  const name = testInfo.project.name;
  const iphone = name.indexOf("iphone") !== -1;
  await page.addInitScript(function () {
    try {
      Object.defineProperty(Navigator.prototype, "deviceMemory", { configurable: true, get: function () { return 2; } });
    } catch (e) {}
    try {
      Object.defineProperty(Navigator.prototype, "hardwareConcurrency", { configurable: true, get: function () { return 4; } });
    } catch (e) {}
  });

  const reports = [];
  for (let i = 0; i < SUITES.length; i++) {
    const suite = SUITES[i];
    await page.goto("/ai-match.html?mzai=phone&touch=1&quality=low&suite=" + suite + "&profile=" + encodeURIComponent(name));
    await page.waitForFunction(function () { return window.__mzAiPhone && window.__mzAiPhone.done; }, null, { timeout: 30000 });
    reports.push(await page.evaluate(function () { return window.__mzAiPhone; }));
  }

  const outDir = path.join(process.cwd(), "qa");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "phone-" + name + ".json"), JSON.stringify({
    emulation: true,
    note: "Playwright device emulation, not a physical phone. A real iPhone spot check is still recommended.",
    profile: name,
    reports: reports
  }, null, 2));

  expect(reports.map(function (r) { return r.suite; }).sort()).toEqual(["100-player", "feel", "multiplayer", "playthrough", "soak"]);
  reports.forEach(function (r) {
    expect(r.emulation).toBe(true);
    expect(r.emulationNote).toContain("real iPhone");
    expect(r.input).toBe("touch");
    expect(r.keyboard).toBe(false);
    expect(r.quality).toBe("low");
    expect(r.liveSocket).toBe("not-opened");
    expect(r.touchEvents).toBeGreaterThan(0);
    expect(r.fps).toBeGreaterThan(10);
    expect(r.incidents.filter(function (inc) { return inc.severity === "fail"; })).toEqual([]);
    expect(r.engine).toBe(iphone ? "webkit" : "chromium");
    if (iphone) {
      expect(r.dpr).toBe(3);
      if (r.heap != null) expect(r.heap).toBeLessThan(HEAP);
    } else {
      expect(r.memoryStatus).toBe("pass");
      expect(r.heap).toBeLessThan(HEAP);
    }
  });
  if (name.indexOf("landscape") !== -1) expect(reports[0].orientation).toBe("landscape");
  if (name.indexOf("portrait") !== -1) expect(reports[0].orientation).toBe("portrait");
});
