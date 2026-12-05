const { test, expect } = require("@playwright/test");

const LIVE = /faucet\.altnet\.rippletest\.net|ripple\.com|rippletest\.net|xrpl\.org|xrpl-labs\.com|xrplcluster\.com|walletconnect|xumm\.app/;

test("the wallet page stays idle until the button is confirmed", async ({ page }) => {
  const hits = [];
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (LIVE.test(url)) {
      hits.push(url);
      return route.fulfill({ status: 500, contentType: "application/json", body: "{}" });
    }
    return route.continue();
  });
  let choice = "fail";
  page.on("dialog", (dialog) => {
    if (choice === "fail") throw new Error("dialog before a click");
    if (choice === "accept") return dialog.accept();
    return dialog.dismiss();
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.goto("/ai-match.html?mzai=wallet");
  await page.waitForTimeout(1500);
  expect(hits).toEqual([]);
  const idle = await page.evaluate(() => ({
    wallet: window.__mzAiWallet || null,
    log: document.getElementById("ai-log").textContent,
    csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]').content,
    xrpl: typeof window.xrpl
  }));
  expect(idle.wallet).toBe(null);
  expect(idle.log.toLowerCase()).toContain("confirm");
  expect(idle.csp).toContain("default-src 'none'");
  expect(idle.csp).toContain("script-src 'self'");
  expect(idle.csp).not.toContain("unsafe-inline");
  expect(idle.csp).not.toContain("unsafe-eval");
  expect(idle.xrpl).toBe("object");
  expect(errors).toEqual([]);

  choice = "dismiss";
  await page.click("#ai-wallet");
  await page.waitForTimeout(400);
  expect(hits).toEqual([]);
  expect(await page.evaluate(() => window.__mzAiWallet || null)).toBe(null);

  choice = "accept";
  await page.click("#ai-wallet");
  await expect.poll(async () => {
    return page.evaluate(function () {
      var row = window.__mzAiWallet;
      return !!(row && row.ok === false);
    });
  }).toBe(true);
  expect(hits.length).toBeGreaterThan(0);
  expect(hits.every((url) => url.startsWith("https://faucet.altnet.rippletest.net/"))).toBe(true);
  const failed = await page.evaluate(() => window.__mzAiWallet);
  expect(failed.broadcast).not.toBe(true);
  expect(JSON.stringify(failed).includes("seed")).toBe(false);
});
