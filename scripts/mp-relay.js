/* Local room for two browser contexts. It does not open the game's Supabase socket. */
const http = require("http");
const multi = require("../mz-ai/multi.js");

const port = Number(process.env.MP_RELAY_PORT || 9876);
const room = multi.createRoom({ latencyMs: 80 });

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
    const out = room.handle(msg);
    res.writeHead(200, headers);
    res.end(JSON.stringify(out));
  });
});

server.listen(port, "127.0.0.1");
