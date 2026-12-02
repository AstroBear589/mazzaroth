const { test, expect } = require("@playwright/test");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const { freePort } = require("./free-port");

const OUT = path.join(__dirname, "../../qa/match29-reports");
const ART = "/opt/cursor/artifacts";
const DURATION = Number(process.env.MATCH29_MS || 180000);

function percentile(values, p) {
  if (!values.length) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function track(child) {
  let buf = "";
  const waiters = [];
  child.stdout.on("data", (chunk) => {
    buf += chunk.toString();
    waiters.splice(0).forEach((fn) => fn());
  });
  function line(prefix) {
    const found = buf.split(/\n/).find((row) => row.indexOf(prefix) === 0);
    return found ? found.slice(prefix.length).trim() : "";
  }
  function waitFor(prefix) {
    return new Promise((resolve, reject) => {
      const check = () => {
        const value = line(prefix);
        if (value) { resolve(value); return true; }
        return false;
      };
      if (check()) return;
      const onExit = (code) => { if (!check()) reject(new Error("match29 server exited " + code + " before " + prefix)); };
      child.on("exit", onExit);
      waiters.push(function () { if (check()) child.off("exit", onExit); });
    });
  }
  return { waitFor: waitFor };
}

test("29 players share one local session for at least three minutes", async ({ browser }) => {
  test.setTimeout(DURATION + 120000);
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(ART, { recursive: true });
  const relayPort = await freePort();
  const reportPath = path.join(OUT, "match29-headless.json");
  const child = spawn(process.execPath, ["scripts/match29-server.js"], {
    cwd: path.join(__dirname, "../.."),
    env: Object.assign({}, process.env, {
      MP_RELAY_PORT: String(relayPort),
      MATCH29_MS: String(DURATION),
      MATCH29_REPORT: reportPath
    }),
    stdio: ["ignore", "pipe", "pipe"]
  });
  let serverErr = "";
  child.stderr.on("data", (chunk) => { serverErr += chunk.toString(); });
  const serverOut = track(child);
  const relayUrl = "http://127.0.0.1:" + relayPort;
  try {
    const readyPort = await serverOut.waitFor("PORT ");
    expect(readyPort).toBe(String(relayPort));
    const pages = [];
    for (let i = 0; i < 4; i++) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (err) => errors.push(String(err)));
      await page.goto("/ai-multi.html?mzai=multi&view=1&id=view-" + i + "&relay=" + encodeURIComponent(relayUrl));
      await page.waitForFunction(() => window.__mzAiMultiSend && window.__mzAiPaint, null, { timeout: 20000 });
      await page.evaluate(() => window.__mzAiMultiSend({ op: "join", name: window.__mzAiMulti.id }));
      await page.evaluate(() => window.__mzAiMultiSend({ op: "squad", code: "WING" }));
      await page.evaluate(() => {
        const s = window.__mz29 = {
          latencies: [], received: 0, nan: 0, desync: 0, chats: 0, squads: 0,
          disconnects: 0, reconnects: 0, kos: 0, revives: 0, last: {}, lastAt: {}, lastKo: {},
          roster: {}, gone: {}, stop: false, errors: 0
        };
        s.tick = async function () {
          if (s.stop) return;
          try {
            const id = window.__mzAiMulti.id;
            const t = performance.now();
            const ang = t / 1000 * 0.35;
            const pose = {
              i: id, st: "mars", n: id, s: "aries", t: "WING", m: "ship",
              p: [+(Math.cos(ang) * 90).toFixed(2), 90, +(Math.sin(ang) * 90).toFixed(2)],
              f: +ang.toFixed(3), a: "idle", h: 100, k: 0, sf: 0, pr: 0, c: 0, b: 0, pz: 0, pt: "", pl: 0
            };
            await window.__mzAiMultiSend({ op: "pose", pose: pose });
            const box = await window.__mzAiMultiSend({ op: "pull" });
            (box.inbox || []).forEach(function (msg) {
              if (msg.t === "chat") s.chats++;
              if (msg.t === "squad") s.squads++;
              if (msg.t === "disconnect") { s.disconnects++; s.gone[msg.id] = true; }
              if (msg.t === "join" && s.gone[msg.id]) { s.reconnects++; s.gone[msg.id] = false; }
              if (msg.t !== "st" || !msg.pose) return;
              s.received++;
              if (msg.sentAt != null) s.latencies.push((box.now || 0) - msg.sentAt);
              const prev = s.last[msg.pose.i];
              const prevAt = s.lastAt[msg.pose.i];
              const dt = prevAt != null && msg.sentAt != null ? (msg.sentAt - prevAt) / 1000 : 0.1;
              const problem = MzAi.multi.applyPose(prev ? { p: prev, m: "ship" } : null, msg.pose, dt);
              if (problem && problem.nan) s.nan++;
              else if (problem) s.desync++;
              if (msg.pose.k) s.kos++;
              if (s.lastKo[msg.pose.i] && !msg.pose.k) s.revives++;
              s.lastKo[msg.pose.i] = !!msg.pose.k;
              if (msg.pose.p) s.last[msg.pose.i] = msg.pose.p.slice();
              if (msg.sentAt != null) s.lastAt[msg.pose.i] = msg.sentAt;
              s.roster[msg.pose.i] = msg.pose;
            });
            const poses = Object.keys(s.roster).map(function (key) { return s.roster[key]; });
            if (poses.length) window.__mzAiPaint(poses);
          } catch (err) {
            if (!s.stop) {
              s.errors++;
              s.lastError = String(err && err.message || err);
            }
          }
          if (!s.stop) setTimeout(s.tick, 100);
        };
        s.tick();
      });
      pages.push({ page: page, errors: errors });
    }

    await pages[0].page.evaluate(() => window.__mzAiMultiSend({ op: "go" }));
    const t0 = Date.now();
    async function waitUntil(ms) {
      const left = t0 + ms - Date.now();
      if (left > 0) await pages[0].page.waitForTimeout(left);
    }

    async function shoot(label) {
      for (let i = 0; i < pages.length; i++) {
        const file = "match29-view" + i + "-" + label + ".png";
        await pages[i].page.screenshot({ path: path.join(ART, file) });
        fs.copyFileSync(path.join(ART, file), path.join(OUT, file));
      }
    }

    const startAt = Math.min(8000, Math.max(1000, Math.round(DURATION * 0.08)));
    const midAt = Math.round(DURATION * 0.5);
    const endAt = Math.round(DURATION * 0.82);
    const clipMs = Math.min(8000, Math.max(2000, Math.round(DURATION * 0.08)));
    await waitUntil(startAt);
    await shoot("start");
    const clipPromise = pages[0].page.evaluate(async (ms) => {
      const canvas = document.getElementById("mz-ai-canvas");
      const started = await MzAi.record.start(canvas, { fps: 15 });
      await new Promise((resolve) => setTimeout(resolve, ms));
      const blob = await started.stop();
      return MzAi.record.blobToBase64(blob);
    }, clipMs);
    await waitUntil(midAt);
    await shoot("middle");
    const clip = await clipPromise;
    const clipBuf = Buffer.from(clip, "base64");
    fs.writeFileSync(path.join(ART, "match29-observer.webm"), clipBuf);
    fs.writeFileSync(path.join(OUT, "match29-observer.webm"), clipBuf);
    expect(clipBuf.length).toBeGreaterThan(32);
    expect(clipBuf[0]).toBe(0x1a);
    await waitUntil(endAt);
    await shoot("end");
    for (let i = 0; i < pages.length; i++) {
      await pages[i].page.evaluate(() => { window.__mz29.stop = true; });
    }

    const reportLine = await serverOut.waitFor("REPORT ");
    expect(reportLine).toBe(reportPath);
    const headless = JSON.parse(fs.readFileSync(reportPath, "utf8"));
    const views = [];
    for (let i = 0; i < pages.length; i++) {
      const stats = await pages[i].page.evaluate(() => {
        const s = window.__mz29;
        s.stop = true;
        return {
          id: window.__mzAiMulti.id,
          role: "rendered",
          p50: null,
          latencies: s.latencies,
          received: s.received,
          nan: s.nan,
          desync: s.desync,
          chats: s.chats,
          squads: s.squads,
          disconnects: s.disconnects,
          reconnects: s.reconnects,
          kos: s.kos,
          revives: s.revives,
          errors: s.errors,
          lastError: s.lastError || ""
        };
      });
      stats.p50 = percentile(stats.latencies, 50);
      stats.p95 = percentile(stats.latencies, 95);
      stats.p99 = percentile(stats.latencies, 99);
      stats.samples = stats.latencies.length;
      delete stats.latencies;
      stats.pageErrors = pages[i].errors;
      views.push(stats);
      expect(stats.received).toBeGreaterThan(100);
      expect(stats.nan).toBe(0);
      expect(stats.desync).toBe(0);
      expect(stats.errors, stats.lastError).toBe(0);
      expect(stats.pageErrors).toEqual([]);
    }
    const report = Object.assign({}, headless, {
      renderedAttached: views.length,
      perClient: headless.perClient.concat(views.map(function (row) {
        return {
          id: row.id, role: row.role, p50: row.p50, p95: row.p95, p99: row.p99,
          samples: row.samples, received: row.received, drops: 0, desync: row.desync, nan: row.nan,
          chats: row.chats, squads: row.squads, disconnects: row.disconnects, reconnects: row.reconnects,
          kos: row.kos, revives: row.revives
        };
      })),
      observers: views
    });
    report.playersSeen = report.perClient.length;
    const fullPath = path.join(OUT, "match29.json");
    fs.writeFileSync(fullPath, JSON.stringify(report, null, 2));
    fs.writeFileSync(path.join(ART, "match29-report.json"), JSON.stringify(report, null, 2));
    expect(headless.durationMs).toBeGreaterThanOrEqual(DURATION);
    expect(headless.players).toBe(29);
    expect(headless.sameChannel).toBe(true);
    expect(headless.gateChanged).toBe(false);
    expect(headless.liveSocket).toBe("not-opened");
    expect(headless.totals.nan).toBe(0);
    expect(headless.totals.desync).toBe(0);
    expect(headless.totals.drops).toBe(0);
    expect(headless.ok).toBe(true);
    expect(headless.gameSender.used).toBe(false);
    expect(report.perClient.length).toBe(29);
  } finally {
    if (!child.killed) child.kill();
  }
});
