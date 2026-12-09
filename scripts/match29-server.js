/* Serves the local 29-player room and drives the 25 headless clients.
   Rendered observers join over HTTP. The match clock starts on {op:"go"}
   so the observers are already in the room. The live Supabase project is not opened. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const multi = require("../mz-ai/multi.js");
const match29 = require("../mz-ai/match29.js");

const port = Number(process.env.MP_RELAY_PORT || 0);
const duration = Number(process.env.MATCH29_MS || 180000);
const reportPath = process.env.MATCH29_REPORT || path.join(__dirname, "..", "qa", "match29-reports", "match29-headless.json");
const room = multi.createRoom({ latencyMs: 80 });

let started = false;
function startMatch() {
  if (started) return;
  started = true;
  Promise.resolve(match29.runSession({
    durationMs: duration,
    paceMs: match29.TICK_MS,
    externalViews: true,
    room: room
  })).then(function (report) {
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    process.stdout.write("REPORT " + reportPath + "\n");
    server.close(function () { process.exit(report.ok ? 0 : 1); });
  }).catch(function (err) {
    process.stderr.write(String(err && err.stack || err) + "\n");
    process.exit(1);
  });
}

const server = http.createServer(function (req, res) {
  const headers = {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "content-type": "application/json"
  };
  if (req.method === "OPTIONS") {
    res.writeHead(204, headers);
    res.end();
    return;
  }
  if (req.method !== "POST") {
    res.writeHead(404, headers);
    res.end("{}");
    return;
  }
  const chunks = [];
  req.on("data", function (c) { chunks.push(c); });
  req.on("end", function () {
    let msg = {};
    try { msg = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); } catch (e) { msg = {}; }
    if (msg.op === "go") {
      startMatch();
      res.writeHead(200, headers);
      res.end("{\"ok\":true}");
      return;
    }
    const out = room.handle(msg);
    res.writeHead(200, headers);
    res.end(JSON.stringify(out));
  });
});

server.listen(port, "127.0.0.1", function () {
  process.stdout.write("PORT " + server.address().port + "\n");
});
