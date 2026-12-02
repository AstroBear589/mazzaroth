const net = require("net");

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

module.exports = { freePort: freePort };
