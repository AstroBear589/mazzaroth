const { defineConfig, devices } = require("@playwright/test");
const fs = require("fs");
const net = require("net");
const path = require("path");

const portFile = path.join(__dirname, ".ai-e2e-port");
const iphone = devices["iPhone 11 Pro Max"];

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
    expect: { timeout: 20000 },
    fullyParallel: false,
    workers: 1,
    use: { baseURL: base },
    projects: [
      {
        name: "desktop",
        testIgnore: /phone\.spec\.js/,
        use: { browserName: "chromium", viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }
      },
      {
        name: "pc-desktop",
        testMatch: /phone\.spec\.js/,
        use: { browserName: "chromium", viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: false }
      },
      {
        name: "xbox-pad",
        testMatch: /phone\.spec\.js/,
        use: { browserName: "chromium", viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: false }
      },
      {
        name: "playstation-pad",
        testMatch: /phone\.spec\.js/,
        use: { browserName: "chromium", viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: false }
      },
      {
        name: "iphone-11-pro-max-portrait",
        testMatch: /phone\.spec\.js/,
        use: Object.assign({}, iphone, { defaultBrowserType: "webkit", browserName: "webkit" })
      },
      {
        name: "iphone-11-pro-max-landscape",
        testMatch: /phone\.spec\.js/,
        use: Object.assign({}, iphone, {
          defaultBrowserType: "webkit",
          browserName: "webkit",
          viewport: { width: iphone.viewport.height, height: iphone.viewport.width }
        })
      },
      {
        name: "xaman-xapp",
        testMatch: /phone\.spec\.js/,
        use: Object.assign({}, iphone, {
          defaultBrowserType: "webkit",
          browserName: "webkit",
          userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Xaman xumm/xapp"
        })
      },
      {
        name: "android-mid-pixel5",
        testMatch: /phone\.spec\.js/,
        use: Object.assign({}, devices["Pixel 5"], { browserName: "chromium" })
      }
    ],
    webServer: {
      command: "python3 -m http.server " + port + " --bind 127.0.0.1",
      url: base + "/ai-match.html",
      reuseExistingServer: false,
      timeout: 8000
    }
  });
});
