const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "../../qa/ai-reports");

function writeClip(name, b64) {
  const buf = Buffer.from(b64, "base64");
  fs.writeFileSync(path.join(OUT, name), buf);
  return buf;
}

function looksPlayable(buf) {
  if (buf.length < 32) return false;
  const webm = buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  const mp4 = buf.slice(4, 8).toString() === "ftyp";
  return webm || mp4;
}

test("soak runs AI matches, blocks mainnet, and writes a playable clip", async ({ page }) => {
  fs.mkdirSync(OUT, { recursive: true });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.goto("/ai-match.html?mzai=soak&n=2&seed=42&record=1");
  await page.waitForFunction(() => window.__mzAiSoakResult, null, { timeout: 150000 });
  const result = await page.evaluate(() => window.__mzAiSoakResult);
  fs.writeFileSync(path.join(OUT, "soak-result.json"), JSON.stringify({
    ok: result.ok,
    matches: result.matches,
    clipBytes: result.clipBytes,
    clipMime: result.clipMime,
    pageErrors: result.pageErrors,
    summary: result.summary
  }, null, 2));
  expect(errors, errors.join("\n")).toEqual([]);
  expect(result.ok, JSON.stringify(result.summary && result.summary.incidents, null, 2)).toBe(true);
  expect(result.matches).toBeGreaterThanOrEqual(4);
  expect(result.summary.wallet.label).toBe("TESTNET");
  expect(result.summary.wallet.networkId).toBe(1);
  expect(result.clipBytes).toBeGreaterThan(1500);
  const buf = writeClip("race-clip.webm", result.clip);
  expect(looksPlayable(buf)).toBe(true);
  await page.screenshot({ path: path.join(OUT, "race-spectator.png") });
  const fails = (result.summary.incidents || []).filter((i) => !i.severity || i.severity === "fail");
  for (const inc of fails) {
    fs.writeFileSync(path.join(OUT, inc.kind + ".json"), JSON.stringify(inc, null, 2));
  }
});

test("a fault during a recorded match writes a bug report and a clip", async ({ page }) => {
  fs.mkdirSync(OUT, { recursive: true });
  await page.goto("/ai-match.html?mzai=soak&n=1&seed=9&fault=nan&record=1");
  await page.waitForFunction(() => window.__mzAiSoakResult, null, { timeout: 150000 });
  const result = await page.evaluate(() => window.__mzAiSoakResult);
  expect(result.ok).toBe(false);
  const inc = (result.summary.incidents || []).find((row) => row.kind === "nan-position");
  expect(inc).toBeTruthy();
  expect(inc.seed).toBe(9);
  expect(inc.replay.length).toBeGreaterThan(4);
  expect(inc.stack.length).toBeGreaterThan(10);
  fs.writeFileSync(path.join(OUT, "nan-position.json"), JSON.stringify(inc, null, 2));
  expect(result.clipBytes).toBeGreaterThan(800);
  const buf = writeClip("fault-clip.webm", result.clip);
  expect(looksPlayable(buf)).toBe(true);
});

test("the dev flag draws a testnet panel and does not throw from the boot script", async ({ page }) => {
  fs.mkdirSync(OUT, { recursive: true });
  const bootErrors = [];
  page.on("pageerror", (err) => {
    const msg = String(err);
    if (/mz-ai|boot\.js/.test(msg)) bootErrors.push(msg);
  });
  await page.goto("/index.html?mzai=1", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#mz-ai-panel")).toBeVisible();
  await expect(page.locator("#mz-ai-panel")).toContainText("TESTNET");
  expect(bootErrors).toEqual([]);
  await page.screenshot({ path: path.join(OUT, "dev-flag.png") });
});
