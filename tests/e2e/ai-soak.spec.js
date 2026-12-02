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

async function waitForSoak(page) {
  try {
    await page.waitForFunction(() => window.__mzAiSoakResult, null, { timeout: 150000 });
  } catch (err) {
    const closed = page.isClosed() || /closed|Target page|browser has been closed/i.test(String(err && err.message || err));
    if (closed) {
      fs.mkdirSync(OUT, { recursive: true });
      fs.writeFileSync(path.join(OUT, "browser-closed.json"), JSON.stringify({
        ok: false,
        kind: "browser-closed",
        severity: "fail",
        message: String(err && err.message || err),
        note: "The browser closed before the soak published a result. This run did not close the browser on purpose."
      }, null, 2));
    }
    throw err;
  }
}

test("soak runs AI matches, blocks mainnet, and writes a playable clip", async ({ page }) => {
  fs.mkdirSync(OUT, { recursive: true });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.goto("/ai-match.html?mzai=soak&n=2&seed=42&record=1");
  await waitForSoak(page);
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
  expect(result.matches).toBeGreaterThanOrEqual(8);
  const races = (result.summary.matches || []).filter((row) => row.mode === "race");
  expect(races.length).toBeGreaterThanOrEqual(8);
  expect(races.every((row) => row.completed)).toBe(true);
  expect(result.summary.wallet.label).toBe("TESTNET");
  expect(result.summary.wallet.networkId).toBe(1);
  expect(result.clipBytes).toBeGreaterThan(1500);
  expect(result.summary.fps12.samples).toBeGreaterThan(20);
  expect(result.summary.fps12.fps).toBeGreaterThan(8);
  fs.writeFileSync(path.join(OUT, "fps12.json"), JSON.stringify(result.summary.fps12, null, 2));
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
  await waitForSoak(page);
  const result = await page.evaluate(() => window.__mzAiSoakResult);
  expect(result.ok).toBe(false);
  const inc = (result.summary.incidents || []).find((row) => row.kind === "nan-position");
  expect(inc).toBeTruthy();
  expect(inc.seed).toBe(9);
  expect(inc.replay.length).toBeGreaterThan(4);
  expect(inc.stack.length).toBeGreaterThan(10);
  expect(inc.recording).toBe("fault-clip");
  fs.writeFileSync(path.join(OUT, "nan-position.json"), JSON.stringify(inc, null, 2));
  expect(result.clipBytes).toBeGreaterThan(800);
  const buf = writeClip("fault-clip.webm", result.clip);
  expect(looksPlayable(buf)).toBe(true);
});

test("one story recording can find Yanuwn while the lock is open", async ({ page }) => {
  fs.mkdirSync(OUT, { recursive: true });
  await page.goto("/ai-match.html?mzai=story&record=1&seed=7");
  await page.waitForFunction(() => window.__mzAiStory, null, { timeout: 120000 });
  const story = await page.evaluate(() => window.__mzAiStory);
  expect(story.metBearable).toBe(true);
  if (story.yanuwnLocked) {
    expect(story.metYanuwn).toBe(false);
    return;
  }
  expect(story.metYanuwn).toBe(true);
  await page.waitForFunction(() => window.__mzAiYanuwnOnce && window.__mzAiYanuwnOnce.clip, null, { timeout: 30000 });
  const once = await page.evaluate(() => window.__mzAiYanuwnOnce);
  const buf = writeClip("yanuwn-once.webm", once.clip);
  expect(looksPlayable(buf)).toBe(true);
  fs.writeFileSync(path.join(OUT, "yanuwn-story.json"), JSON.stringify(story, null, 2));
});

test("a race url exposes the result and its incidents", async ({ page }) => {
  await page.goto("/ai-match.html?mzai=race&vs=ai&diff=hard&bots=2");
  await page.waitForFunction(() => window.__mzAiResult && window.__mzAiResult.mode === "race" && window.__mzAiResult.result, null, { timeout: 15000 });
  const live = await page.evaluate(() => window.__mzAiResult);
  expect(Array.isArray(live.incidents)).toBe(true);
  expect(live.result.mode).toBe("race");
  expect(typeof live.completed).toBe("boolean");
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
