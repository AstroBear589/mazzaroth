const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "../../qa/feel-reports");

test("feel page records a short clip for each listed mechanic", async ({ page }) => {
  fs.mkdirSync(OUT, { recursive: true });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.goto("/ai-match.html?mzai=feel&record=1");
  await page.waitForFunction(() => window.__mzAiFeel && window.__mzAiFeel.rows, null, { timeout: 60000 });
  await page.waitForFunction(() => window.__mzAiFeelClips && window.__mzAiFeelClips.length >= 7, null, { timeout: 60000 });
  const pack = await page.evaluate(() => ({
    summary: window.__mzAiFeel.summary,
    heap: window.__mzAiFeel.performance,
    clips: window.__mzAiFeelClips.map((c) => ({ id: c.id, bytes: c.bytes, error: c.error || "", clip: c.clip || "" }))
  }));
  expect(errors, errors.join("\n")).toEqual([]);
  expect(pack.summary.fail + pack.summary.pass).toBeGreaterThan(0);
  for (const clip of pack.clips) {
    expect(clip.error || "", clip.id).toBe("");
    const buf = Buffer.from(clip.clip, "base64");
    const webm = buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
    expect(webm, clip.id).toBe(true);
    const name = clip.id.replace(/\./g, "-") + ".webm";
    fs.writeFileSync(path.join(OUT, name), buf);
  }
});
