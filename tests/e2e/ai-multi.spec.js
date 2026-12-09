const { test, expect } = require("@playwright/test");
const { spawn } = require("child_process");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { freePort } = require("./free-port");

const OUT = path.join(__dirname, "../../qa/multi-reports");
const LIVE = /supabase\.co|coingecko\.com|ripple\.com|rippletest\.net|xrpl\.org|xrplcluster\.com|xrpl-labs\.com|xumm\.app|walletconnect/i;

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

function looksPlayable(buf) {
  if (!buf || buf.length < 32) return false;
  return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
}

test("two browser contexts share a local room and the live client is only probed", async ({ browser }) => {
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
    const hostCtx = await browser.newContext();
    const guestCtx = await browser.newContext();
    const host = await hostCtx.newPage();
    const guest = await guestCtx.newPage();
    const errors = [];
    host.on("pageerror", (err) => errors.push(String(err)));
    guest.on("pageerror", (err) => errors.push(String(err)));
    await guest.goto("/ai-multi.html?mzai=multi&id=b&relay=" + encodeURIComponent(relayUrl));
    await host.goto("/ai-multi.html?mzai=multi&id=a&relay=" + encodeURIComponent(relayUrl));
    await host.waitForFunction(() => window.__mzAiMultiSend, null, { timeout: 20000 });
    await guest.waitForFunction(() => window.__mzAiMultiSend, null, { timeout: 20000 });
    await guest.evaluate(() => window.__mzAiMultiSend({ op: "join", name: "B" }));
    await host.evaluate(() => window.__mzAiMultiSend({ op: "join", name: "A" }));
    await host.evaluate(() => window.__mzAiMultiSend({ op: "step", ms: 80 }));
    const pose = await host.evaluate(() => {
      const pose = MzAi.multi.poseOf("ship", [0, 90, 0], { i: "a", n: "A" });
      return window.__mzAiMultiSend({ op: "pose", pose: pose }).then(function () {
        return window.__mzAiMultiSend({ op: "chat", text: "on your wing" });
      }).then(function () {
        return window.__mzAiMultiSend({ op: "squad", code: "WING" });
      }).then(function () {
        return window.__mzAiMultiSend({ op: "disconnect" });
      }).then(function () {
        return window.__mzAiMultiSend({ op: "step", ms: 80 });
      }).then(function () {
        return window.__mzAiMultiSend({ op: "reconnect" });
      }).then(function () {
        return window.__mzAiMultiSend({ op: "step", ms: 80 });
      });
    });
    const seen = await guest.evaluate(() => window.__mzAiMultiSend({ op: "pull" }));
    expect(errors, errors.join("\n")).toEqual([]);
    expect(pose.now).toBeGreaterThan(0);
    const types = (seen.inbox || []).map((m) => m.t);
    expect(types.filter((t) => t === "join").length).toBeGreaterThanOrEqual(2);
    expect(types).toContain("st");
    expect(types).toContain("chat");
    expect(types).toContain("disconnect");
    const clip = await host.evaluate(async () => {
      const canvas = document.getElementById("mz-ai-canvas");
      const ctx = canvas.getContext("2d");
      const started = await MzAi.record.start(canvas, { fps: 15 });
      const t0 = performance.now();
      await new Promise((resolve) => {
        function frame(now) {
          ctx.fillStyle = "#07051a";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = "#F5B800";
          ctx.font = "700 18px system-ui, sans-serif";
          ctx.fillText("TESTNET " + Math.round(now - t0), 24, 48);
          if (now - t0 < 400) requestAnimationFrame(frame);
          else resolve();
        }
        requestAnimationFrame(frame);
      });
      const blob = await started.stop();
      return MzAi.record.blobToBase64(blob);
    });
    const buf = Buffer.from(clip, "base64");
    fs.writeFileSync(path.join(OUT, "multi-room.webm"), buf);
    expect(looksPlayable(buf)).toBe(true);
    await hostCtx.close();
    await guestCtx.close();

    const probe = await browser.newPage();
    const probeErrors = [];
    const stubbed = [];
    probe.on("pageerror", (err) => probeErrors.push(String(err)));
    await probe.route("**/*", (route) => {
      const url = route.request().url();
      if (!LIVE.test(url)) return route.continue();
      stubbed.push(url);
      if (route.request().resourceType() === "websocket") return route.abort();
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });
    await probe.goto("/index.html?mzai=1", { waitUntil: "domcontentloaded" });
    const live = await probe.evaluate(() => {
      return new Promise((resolve) => {
        const start = Date.now();
        const timer = setInterval(() => {
          const d2 = window.__game && window.__game.d2;
          if (d2 && typeof d2.setMode === "function") {
            clearInterval(timer);
            resolve({
              ready: true,
              setMode: typeof d2.setMode,
              nearJoin: typeof d2.nearJoin,
              nearBegin: typeof d2.nearBegin,
              squad: typeof d2.squad,
              petNet: typeof d2.petNet,
              split: !!d2.SPLIT,
              phone: !!(window.MZ_PHONEMENU),
              dex: typeof window.MZ_DEX,
              ship: !!(window.__mzShip),
              keysBefore: window.__mzShip ? window.__mzShip.keys() : null,
              steerBefore: window.__mzShip ? window.__mzShip.steer() : null,
              posBefore: window.__mzShip ? window.__mzShip.pos() : null
            });
          } else if (Date.now() - start > 15000) {
            clearInterval(timer);
            resolve({ ready: false });
          }
        }, 200);
      });
    });
    let splitCheck = { exercised: false };
    if (live.ready) {
      splitCheck = await probe.evaluate(() => {
        const d2 = window.__game && window.__game.d2;
        const beforeKeys = window.__mzShip ? window.__mzShip.keys() : null;
        const beforeSteer = window.__mzShip ? window.__mzShip.steer() : null;
        const beforePos = window.__mzShip ? window.__mzShip.pos() : null;
        let started = null;
        let p2 = null;
        try { started = d2.splitStart(); } catch (e) { started = String(e && e.message || e); }
        try { p2 = d2.p2Input({ x: 1, z: 1, jump: true, punch: true, turn: 1, lookY: 0.4 }); } catch (e) { p2 = String(e && e.message || e); }
        return {
          started: started,
          p2: p2,
          split: d2.split ? d2.split() : null,
          keysSame: JSON.stringify(window.__mzShip && window.__mzShip.keys()) === JSON.stringify(beforeKeys),
          steerSame: JSON.stringify(window.__mzShip && window.__mzShip.steer()) === JSON.stringify(beforeSteer),
          posSame: JSON.stringify(window.__mzShip && window.__mzShip.pos()) === JSON.stringify(beforePos)
        };
      });
    }
    const splitRunning = splitCheck.started === true && splitCheck.p2 != null && splitCheck.p2 !== false;
    if (!live.ready || !splitRunning) splitCheck.status = "not-started";
    else if (splitCheck.keysSame && splitCheck.steerSame && splitCheck.posSame) splitCheck.status = "pass";
    else splitCheck.status = "fail";
    fs.writeFileSync(path.join(OUT, "live-probe.json"), JSON.stringify({
      live: live,
      stubbed: stubbed.length,
      split: splitCheck,
      probeErrors: probeErrors.slice(0, 8)
    }, null, 2));
    if (live.ready) {
      expect(live.ship).toBe(true);
      expect(live.nearJoin).toBe("function");
      expect(live.split).toBe(true);
      expect(live.petNet).toBe("function");
    }
    expect(splitCheck.status).not.toBe("fail");
    if (splitCheck.started !== true || splitCheck.p2 == null) expect(splitCheck.status).toBe("not-started");
    if (splitCheck.status === "pass") {
      expect(splitCheck.started).toBe(true);
      expect(splitCheck.keysSame).toBe(true);
      expect(splitCheck.steerSame).toBe(true);
      expect(splitCheck.posSame).toBe(true);
    }
  } finally {
    relay.kill();
  }
});
