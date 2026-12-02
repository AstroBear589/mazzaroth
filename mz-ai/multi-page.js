/* Browser side of the local two-client room. Loaded only by ai-multi.html.
   The page exposes send(). The test decides the order, so two contexts do not race. */
(function () {
  "use strict";
  var q = new URLSearchParams(location.search);
  if (q.get("mzai") !== "multi") return;
  var relay = q.get("relay") || "";
  var id = q.get("id") || "a";
  var canvas = document.getElementById("mz-ai-canvas");
  var ctx = canvas.getContext("2d");

  function draw(text) {
    ctx.fillStyle = "#07051a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#F5B800";
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("TESTNET", canvas.width / 2, 36);
    ctx.fillStyle = "#fff";
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText(text, canvas.width / 2, 90);
  }

  function send(msg) {
    msg.id = msg.id || id;
    return fetch(relay, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(msg)
    }).then(function (r) { return r.json(); }).then(function (box) {
      draw(id + " " + (msg.op || ""));
      return box;
    });
  }

  draw(id + " ready");
  window.__mzAiMultiSend = send;
  window.__mzAiMulti = { id: id, label: "TESTNET", ready: true };

  if (q.get("view") !== "1") return;

  window.__mzAiPaint = function (poses) {
    ctx.fillStyle = "#07051a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#F5B800";
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("TESTNET", canvas.width / 2, 36);
    ctx.fillStyle = "#fff";
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText(id + "  " + poses.length + " peers", canvas.width / 2, 72);
    for (var i = 0; i < poses.length; i++) {
      var p = poses[i];
      var px = p.p ? canvas.width / 2 + p.p[0] * 1.4 : 48 + (i % 16) * 52;
      var py = p.p ? canvas.height / 2 + p.p[2] * 1.4 : 120 + Math.floor(i / 16) * 36;
      ctx.fillStyle = p.k ? "#ff5a6a" : (i % 2 ? "#8dffb0" : "#7fd8ff");
      ctx.fillRect(px, py, 10, 10);
      ctx.fillStyle = "#fff";
      ctx.font = "11px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(p.n || "", px + 12, py + 10);
    }
  };
})();
