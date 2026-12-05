const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "../../qa/wallet-reports");

test("the wallet demo broadcasts on Testnet and the overlay shows explorer links", async ({ page }) => {
  test.skip(!process.env.MZ_LIVE_TESTNET, "live Testnet broadcast is opt-in via MZ_LIVE_TESTNET=1");
  test.setTimeout(180000);
  fs.mkdirSync(OUT, { recursive: true });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/ai-match.html?mzai=wallet");
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__mzAiWallet || null)).toBe(null);
  await page.click("#ai-wallet");
  let report = null;
  try {
    await expect.poll(async () => {
      return page.evaluate(function () {
        var row = window.__mzAiWallet;
        return !!(row && (row.clip || row.error));
      });
    }, { timeout: 150000 }).toBe(true);
    report = await page.evaluate(function () {
      var row = window.__mzAiWallet || {};
      var copy = Object.assign({}, row);
      delete copy.clip;
      return { report: copy, clip: row.clip || "" };
    });
    expect(errors, errors.join("\n")).toEqual([]);
    expect(report.report.error || "").toBe("");
    expect(report.report.broadcast).toBe(true);
    expect(report.report.networkId).toBe(1);
    expect(report.report.label).toBe("TESTNET");
    const text = JSON.stringify(report.report);
    expect(text.includes("seed")).toBe(false);
    expect(text.includes("secret")).toBe(false);
    expect(text.includes("sAI-TESTNET-")).toBe(false);
    for (const row of report.report.receipts) {
      expect(row.explorer).toMatch(/^https:\/\/testnet\.xrpl\.org\/transactions\/[A-F0-9]{64}$/);
      expect(row.mainnetSigning).toBe(false);
      expect(row.networkId).toBe(1);
    }
    const buf = Buffer.from(report.clip, "base64");
    expect(buf[0]).toBe(0x1a);
    fs.writeFileSync(path.join(OUT, "wallet-live.webm"), buf);
  } finally {
    if (!report) {
      report = await page.evaluate(function () {
        var row = window.__mzAiWallet || { ok: false, error: "no wallet result" };
        var copy = Object.assign({}, row);
        delete copy.clip;
        return { report: copy, clip: "" };
      }).catch(function () { return { report: { ok: false, error: "unread" }, clip: "" }; });
    }
    fs.writeFileSync(path.join(OUT, "wallet-live.json"), JSON.stringify(report.report, null, 2));
    await page.screenshot({ path: path.join(OUT, "wallet-overlay.png") }).catch(function () {});
  }
});
