const { defineConfig } = require("@playwright/test");
const fs = require("fs");
const net = require("net");
const path = require("path");

const portFile = path.join(__dirname, ".ai-e2e-port");

function freePort() {
  return new Promise(function (resolve, reject) {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", function () {
      const port = server.address().port;
      server.close(function (err) { if (err) reject(err); else resolve(port); });
    });
  });
}

function portForThisRun() {
  try {
    const stat = fs.statSync(portFile);
    const age = Date.now() - stat.mtimeMs;
    const saved = parseInt(fs.readFileSync(portFile, "utf8"), 10);
    if (age < 120000 && saved > 0) return Promise.resolve(saved);
  } catch (e) {}
  return freePort().then(function (port) {
    fs.writeFileSync(portFile, String(port));
    return port;
  });
}

module.exports = portForThisRun().then(function (port) {
  const base = "http://127.0.0.1:" + port;
  process.env.MZ_AI_BASE = base;
  return defineConfig({
    testDir: "tests/e2e",
    timeout: 180000,
    expect: { timeout: 15000 },
    fullyParallel: false,
    workers: 1,
    globalSetup: require.resolve("./tests/e2e/global-setup.js"),
    use: {
      baseURL: base,
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1
    },
    webServer: {
      command: "node -e \"require('fs').accessSync('ai-match.html')\" && python3 -m http.server " + port + " --bind 127.0.0.1",
      url: base + "/ai-match.html",
      reuseExistingServer: false,
      timeout: 8000
    }
  });
});
