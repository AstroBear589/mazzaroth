const { test, expect } = require("@playwright/test");
const { spawn } = require("child_process");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { freePort } = require("./free-port");

const OUT = path.join(__dirname, "../../qa/load-reports");

function waitRelay(port) {
  return new Promise((resolve, reject) => {
    let tries = 0;
    function once() {
      const req = http.request({ hostname: "127.0.0.1", port: port, method: "POST", timeout: 400 }, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (++tries > 30) reject(new Error("relay did not start"));
        else setTimeout(once, 100);
      });
      req.end("{}");
    }
    once();
  });
}

function post(port, msg) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(msg);
    const req = http.request({
      hostname: "127.0.0.1",
      port: port,
      method: "POST",
      headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body) }
    }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")));
    });
    req.on("error", reject);
    req.end(body);
  });
}

test("four rendered clients watch a 25-player session under the ledger cap", async ({ browser }) => {
  fs.mkdirSync(OUT, { recursive: true });
  const relayPort = await freePort();
  const relayUrl = "http://127.0.0.1:" + relayPort;
  const relay = spawn(process.execPath, ["scripts/mp-relay.js"], {
    cwd: path.join(__dirname, "../.."),
    env: Object.assign({}, process.env, { MP_RELAY_PORT: String(relayPort) }),
    stdio: "ignore"
  });
  try {
    await waitRelay(relayPort);
    const pages = [];
    for (let i = 0; i < 4; i++) {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto("/ai-multi.html?mzai=multi&view=1&id=view-" + i + "&relay=" + encodeURIComponent(relayUrl));
      await page.waitForFunction(() => window.__mzAiPaint, null, { timeout: 20000 });
      await page.evaluate(() => window.__mzAiMultiSend({ op: "join", name: window.__mzAiMulti.id }));
      pages.push(page);
    }
    for (let i = 0; i < 21; i++) await post(relayPort, { op: "join", id: "bot-" + i, name: "bot-" + i });
    await post(relayPort, { op: "step", ms: 80 });
    for (let i = 0; i < 21; i++) {
      await post(relayPort, {
        op: "pose",
        id: "bot-" + i,
        pose: { i: "bot-" + i, n: "bot-" + i, m: "ship", p: [i * 16, 90, 1], f: 0, a: "idle", h: 100, k: 0, pt: "", pl: 0 }
      });
    }
    await post(relayPort, { op: "step", ms: 80 });
    const seen = await pages[0].evaluate(async () => {
      const box = await window.__mzAiMultiSend({ op: "pull" });
      const poses = (box.inbox || []).filter((m) => m.t === "st" && m.pose).map((m) => m.pose);
      window.__mzAiPoses = poses;
      const samples = [];
      let last = performance.now();
      for (let i = 0; i < 20; i++) {
        window.__mzAiPaint(poses);
        await new Promise((r) => requestAnimationFrame(r));
        const t = performance.now();
        samples.push(t - last);
        last = t;
      }
      return { peers: poses.length, samples: samples };
    });
    expect(seen.peers).toBe(21);
    const avg = seen.samples.reduce((s, n) => s + n, 0) / seen.samples.length;
    const clip = await pages[0].evaluate(async () => {
      const canvas = document.getElementById("mz-ai-canvas");
      const started = await MzAi.record.start(canvas, { fps: 15 });
      const poses = window.__mzAiPoses || [];
      const end = performance.now() + 400;
      while (performance.now() < end) {
        window.__mzAiPaint(poses);
        await new Promise((r) => requestAnimationFrame(r));
      }
      const blob = await started.stop();
      return MzAi.record.blobToBase64(blob);
    });
    const buf = Buffer.from(clip, "base64");
    fs.writeFileSync(path.join(OUT, "load-view.webm"), buf);
    expect(buf[0]).toBe(0x1a);
    fs.writeFileSync(path.join(OUT, "rendered.json"), JSON.stringify({
      players: 25,
      rendered: 4,
      peersOnFirstView: seen.peers,
      avgFrameMs: +avg.toFixed(2),
      profile: "iphone11-low",
      note: "Four browser views of a 25-player local session. The process is not an iPhone 11."
    }, null, 2));
    for (const page of pages) await page.context().close();
  } finally {
    relay.kill();
  }
});
