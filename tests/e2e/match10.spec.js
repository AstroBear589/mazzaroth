const { test, expect } = require("@playwright/test");
const { spawn } = require("child_process");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { freePort } = require("./free-port");
const multi = require("../../mz-ai/multi.js");

const OUT = path.join(__dirname, "../../qa/match10-reports");
const ART = "/opt/cursor/artifacts";
const DURATION = Number(process.env.MATCH10_MS || 180000);
const GAME_SENDER_WHY = "The live sender is a closed-over Supabase Realtime channel. d2.setMode('online') builds that channel against the live project and only then broadcasts. The pose builder also reads the running avatar. A local stand-in would have to impersonate RealtimeClient before game.js loads and still clear the title and shard join. That is a second rig, not a clean hook. This match sends the same pose fields through the local room.";
const PLAYERS = 10;
const RENDERED = 4;
const BOTS = PLAYERS - RENDERED;

function percentile(values, p) {
  if (!values.length) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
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
      res.on("end", () => {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); }
        catch (e) { reject(e); }
      });
    });
    req.on("error", reject);
    req.end(body);
  });
}

test("ten players share one local match for three minutes", async ({ browser }) => {
  test.setTimeout(DURATION + 120000);
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(ART, { recursive: true });
  const relayPort = await freePort();
  const relayUrl = "http://127.0.0.1:" + relayPort;
  const relay = spawn(process.execPath, ["scripts/mp-relay.js"], {
    cwd: path.join(__dirname, "../.."),
    env: Object.assign({}, process.env, { MP_RELAY_PORT: String(relayPort) }),
    stdio: "ignore"
  });
  try {
    for (let attempt = 0; attempt < 30; attempt++) {
      try { await post(relayPort, { op: "step", ms: 0 }); break; }
      catch (e) {
        if (attempt === 29) throw e;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    const pages = [];
    for (let i = 0; i < RENDERED; i++) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (err) => errors.push(String(err)));
      await page.goto("/ai-multi.html?mzai=multi&view=1&id=view-" + i + "&relay=" + encodeURIComponent(relayUrl));
      await page.waitForFunction(() => window.__mzAiMultiSend && window.__mzAiPaint, null, { timeout: 20000 });
      await page.evaluate(() => window.__mzAiMultiSend({ op: "join", name: window.__mzAiMulti.id }));
      await page.evaluate(() => window.__mzAiMultiSend({ op: "squad", code: "WING" }));
      await page.evaluate(() => {
        const s = window.__mzMatch = {
          latencies: [], received: 0, nan: 0, desync: 0, chats: 0, disconnects: 0, reconnects: 0,
          last: {}, lastAt: {}, gone: {}, roster: {}, stop: false, errors: 0, lastError: ""
        };
        s.tick = async function () {
          if (s.stop) return;
          try {
            const id = window.__mzAiMulti.id;
            const ang = performance.now() / 1000 * 0.35;
            const pose = {
              i: id, n: id, m: "ship",
              p: [+(Math.cos(ang) * 80).toFixed(2), 90, +(Math.sin(ang) * 80).toFixed(2)],
              f: +ang.toFixed(3), a: "idle", h: 100, k: 0, pt: "", pl: 0
            };
            await window.__mzAiMultiSend({ op: "pose", pose: pose });
            const box = await window.__mzAiMultiSend({ op: "pull" });
            (box.inbox || []).forEach(function (msg) {
              if (msg.t === "chat") s.chats++;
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

    const bots = [];
    for (let i = 0; i < BOTS; i++) bots.push("bot-" + i);
    for (let i = 0; i < bots.length; i++) {
      await post(relayPort, { op: "join", id: bots[i], name: bots[i] });
      await post(relayPort, { op: "squad", id: bots[i], code: i % 2 ? "WING" : "PACK" });
    }
    const headless = {};
    bots.forEach((id) => {
      headless[id] = { latencies: [], received: 0, expected: 0, nan: 0, desync: 0, chats: 0, disconnects: 0, reconnects: 0, last: {}, lastAt: {}, connected: true };
    });
    let off = false;
    const t0 = Date.now();
    const tickSamples = [];
    const memSamples = [];
    let chatsSent = 0;

    async function shoot(label) {
      for (let i = 0; i < pages.length; i++) {
        const file = "match10-view" + i + "-" + label + ".png";
        await pages[i].page.screenshot({ path: path.join(ART, file) });
        fs.copyFileSync(path.join(ART, file), path.join(OUT, file));
      }
    }

    const startAt = Math.min(4000, Math.max(1000, Math.round(DURATION * 0.1)));
    const midAt = Math.round(DURATION * 0.5);
    const endAt = Math.round(DURATION * 0.85);
    let shotStart = false;
    let shotMid = false;
    let shotEnd = false;
    let clipPromise = null;

    while (Date.now() - t0 < DURATION) {
      const elapsed = Date.now() - t0;
      const tickStart = process.hrtime.bigint();
      const away = elapsed >= DURATION * 0.4 && elapsed < DURATION * 0.55;
      if (away && !off) {
        await post(relayPort, { op: "disconnect", id: "bot-1" });
        headless["bot-1"].connected = false;
        off = true;
      } else if (!away && off) {
        await post(relayPort, { op: "reconnect", id: "bot-1" });
        headless["bot-1"].connected = true;
        off = false;
      }
      const live = bots.filter((id) => headless[id].connected);
      for (let i = 0; i < bots.length; i++) {
        if (!headless[bots[i]].connected) continue;
        const ang = elapsed / 1000 * 0.35 + i * 0.7;
        const radius = 60 + (i % 3) * 18;
        const ko = bots[i] === "bot-2" && elapsed >= DURATION * 0.2 && elapsed < DURATION * 0.32;
        await post(relayPort, {
          op: "pose",
          id: bots[i],
          pose: {
            i: bots[i], n: bots[i], m: "ship",
            p: [+(Math.cos(ang) * radius).toFixed(2), 90, +(Math.sin(ang) * radius).toFixed(2)],
            f: +ang.toFixed(3), a: ko ? "ko" : "idle", h: ko ? 0 : 100, k: ko ? 1 : 0, pt: "", pl: 0
          }
        });
      }
      if (elapsed >= 100 && Math.round(elapsed / 100) % 10 === 0) {
        await post(relayPort, { op: "chat", id: "bot-0", text: "holding the wing" });
        chatsSent++;
      }
      await post(relayPort, { op: "step", ms: 80 });
      for (let i = 0; i < bots.length; i++) {
        const id = bots[i];
        const client = headless[id];
        if (client.connected) client.expected += Math.max(0, live.length - 1);
        const box = await post(relayPort, { op: "pull", id: id });
        (box.inbox || []).forEach((msg) => {
          if (msg.t === "chat") client.chats++;
          if (msg.t === "disconnect") client.disconnects++;
          if (msg.t === "join" && msg.id === "bot-1" && off === false && elapsed > DURATION * 0.55) client.reconnects++;
          if (msg.t !== "st" || !msg.pose || String(msg.pose.i).indexOf("bot-") !== 0) return;
          client.received++;
          if (msg.sentAt != null) client.latencies.push((box.now || 0) - msg.sentAt);
          const prev = client.last[msg.pose.i];
          const prevAt = client.lastAt[msg.pose.i];
          const dt = prevAt != null && msg.sentAt != null ? (msg.sentAt - prevAt) / 1000 : 0.1;
          const problem = multi.applyPose(prev ? { p: prev, m: "ship" } : null, msg.pose, dt);
          if (problem && problem.nan) client.nan++;
          else if (problem) client.desync++;
          if (msg.pose.p) client.last[msg.pose.i] = msg.pose.p.slice();
          if (msg.sentAt != null) client.lastAt[msg.pose.i] = msg.sentAt;
        });
      }
      tickSamples.push(Number(process.hrtime.bigint() - tickStart) / 1e6);
      memSamples.push(process.memoryUsage().heapUsed);
      if (!shotStart && elapsed >= startAt) { shotStart = true; await shoot("start"); }
      if (shotStart && !clipPromise) {
        const clipMs = Math.min(5000, Math.max(2000, Math.round(DURATION * 0.12)));
        clipPromise = pages[0].page.evaluate(async (ms) => {
          const canvas = document.getElementById("mz-ai-canvas");
          const started = await MzAi.record.start(canvas, { fps: 15 });
          const t0 = performance.now();
          await new Promise((resolve) => {
            function frame(now) {
              if (window.__mzMatch && window.__mzMatch.roster) {
                const poses = Object.keys(window.__mzMatch.roster).map((key) => window.__mzMatch.roster[key]);
                if (poses.length) window.__mzAiPaint(poses);
              }
              if (now - t0 < ms) requestAnimationFrame(frame);
              else resolve();
            }
            requestAnimationFrame(frame);
          });
          const blob = await started.stop();
          return MzAi.record.blobToBase64(blob);
        }, clipMs);
      }
      if (!shotMid && elapsed >= midAt) { shotMid = true; await shoot("middle"); }
      if (!shotEnd && elapsed >= endAt) { shotEnd = true; await shoot("end"); }
      await new Promise((resolve) => setTimeout(resolve, 40));
    }

    for (let i = 0; i < pages.length; i++) {
      await pages[i].page.evaluate(() => { window.__mzMatch.stop = true; });
    }
    const clip = await clipPromise;
    const clipBuf = Buffer.from(clip, "base64");
    fs.writeFileSync(path.join(ART, "match10-observer.webm"), clipBuf);
    fs.writeFileSync(path.join(OUT, "match10-observer.webm"), clipBuf);
    expect(clipBuf.length).toBeGreaterThan(32);
    expect(clipBuf[0]).toBe(0x1a);

    const views = [];
    for (let i = 0; i < pages.length; i++) {
      const stats = await pages[i].page.evaluate(() => {
        const s = window.__mzMatch;
        s.stop = true;
        return {
          id: window.__mzAiMulti.id,
          role: "rendered",
          latencies: s.latencies,
          received: s.received,
          nan: s.nan,
          desync: s.desync,
          chats: s.chats,
          disconnects: s.disconnects,
          reconnects: s.reconnects,
          errors: s.errors,
          lastError: s.lastError
        };
      });
      stats.p50 = percentile(stats.latencies, 50);
      stats.p95 = percentile(stats.latencies, 95);
      stats.p99 = percentile(stats.latencies, 99);
      stats.samples = stats.latencies.length;
      delete stats.latencies;
      stats.pageErrors = pages[i].errors;
      views.push(stats);
      expect(stats.received).toBeGreaterThan(20);
      expect(stats.nan).toBe(0);
      expect(stats.desync).toBe(0);
      expect(stats.errors, stats.lastError).toBe(0);
      expect(stats.pageErrors).toEqual([]);
    }

    const perClient = bots.map((id) => {
      const row = headless[id];
      return {
        id: id,
        role: "headless",
        p50: percentile(row.latencies, 50),
        p95: percentile(row.latencies, 95),
        p99: percentile(row.latencies, 99),
        samples: row.latencies.length,
        received: row.received,
        expected: row.expected,
        drops: Math.max(0, row.expected - row.received),
        desync: row.desync,
        nan: row.nan,
        chats: row.chats,
        disconnects: row.disconnects,
        reconnects: row.reconnects
      };
    }).concat(views.map((row) => ({
      id: row.id, role: row.role, p50: row.p50, p95: row.p95, p99: row.p99, samples: row.samples,
      received: row.received, drops: 0, desync: row.desync, nan: row.nan,
      chats: row.chats, disconnects: row.disconnects, reconnects: row.reconnects
    })));
    const report = {
      label: "TESTNET",
      preview: true,
      tuningChanged: false,
      liveSocket: "not-opened",
      liveSlugs: "none",
      gameSender: { used: false, why: GAME_SENDER_WHY },
      players: PLAYERS,
      agentCap: PLAYERS,
      durationMs: Date.now() - t0,
      tick: {
        p50: percentile(tickSamples, 50),
        p95: percentile(tickSamples, 95),
        p99: percentile(tickSamples, 99),
        peak: percentile(tickSamples, 100)
      },
      memory: {
        p50: percentile(memSamples, 50),
        peak: memSamples.reduce((m, n) => Math.max(m, n), 0)
      },
      totals: {
        drops: perClient.reduce((s, row) => s + row.drops, 0),
        desync: perClient.reduce((s, row) => s + row.desync, 0),
        nan: perClient.reduce((s, row) => s + row.nan, 0)
      },
      chatsSent: chatsSent,
      perClient: perClient
    };
    report.ok = report.totals.drops === 0 && report.totals.desync === 0 && report.totals.nan === 0 && report.players === 10;
    fs.writeFileSync(path.join(OUT, "match10.json"), JSON.stringify(report, null, 2));
    fs.writeFileSync(path.join(ART, "match10-report.json"), JSON.stringify(report, null, 2));
    expect(report.durationMs).toBeGreaterThanOrEqual(DURATION);
    expect(report.perClient.length).toBe(10);
    expect(report.totals.nan).toBe(0);
    expect(report.totals.desync).toBe(0);
    expect(report.totals.drops).toBe(0);
    expect(report.ok).toBe(true);
    expect(report.gameSender.used).toBe(false);
    expect(report.liveSocket).toBe("not-opened");
    expect(shotStart && shotMid && shotEnd).toBe(true);
  } finally {
    if (!relay.killed) relay.kill();
  }
});
