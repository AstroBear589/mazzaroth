/* Loads nothing and draws nothing unless the page was opened with ?mzai=.
   Normal play never enters this file past the first line. */
(function () {
  "use strict";
  var q = location.search || "";
  if (!/[?&]mzai(=|&|$)/.test(q)) return;
  var params = new URLSearchParams(q);
  var panel = document.createElement("aside");
  panel.id = "mz-ai-panel";
  panel.setAttribute("data-mz-ai", "1");
  panel.innerHTML = '<p class="mz-ai-tag">TESTNET</p><b>AI players</b>' +
    '<p>Dev only. The ship still flies on the normal controls. Wallet actions stay on XRPL Testnet.</p>' +
    '<a href="ai-match.html?mzai=race&vs=cpu&diff=normal&bots=3">You vs CPU race</a>' +
    '<a href="ai-match.html?mzai=race&vs=ai&diff=hard&bots=4&record=1">Record AI vs AI race</a>' +
    '<a href="ai-match.html?mzai=dogfight&vs=ai&diff=legendary&bots=4&record=1">AI dogfight</a>' +
    '<a href="ai-match.html?mzai=melee&vs=cpu&diff=hard&bots=1&guardian=1">Foot fight vs guardian</a>' +
    '<a href="ai-match.html?mzai=dogfight&format=teams2&diff=normal">2 teams of 6</a>' +
    '<a href="ai-match.html?mzai=tournament&players=8&kind=single">AI bracket</a>' +
    '<a href="ai-match.html?mzai=story">Story playthrough</a>' +
    '<a href="ai-match.html?mzai=wallet">Testnet wallet demo</a>' +
    '<a href="ai-multi.html?mzai=multi&id=a">Local multiplayer room</a>' +
    '<button type="button" id="mz-ai-pilot">Pilot Ursa One</button>' +
    '<p id="mz-ai-status"></p>';
  document.body.appendChild(panel);
  var style = document.createElement("style");
  style.textContent = "#mz-ai-panel{position:fixed;left:12px;bottom:12px;z-index:31000;width:min(280px,46vw);padding:10px 12px;border-radius:12px;background:rgba(8,6,18,.92);color:#fff;border:1px solid #F5B800;font:12px/1.35 system-ui,sans-serif}" +
    "#mz-ai-panel b{display:block;letter-spacing:.08em;text-transform:uppercase}" +
    "#mz-ai-panel a,#mz-ai-panel button{display:block;width:100%;margin-top:6px;text-align:center;color:#fff;background:#16120a;border:1px solid rgba(245,184,0,.7);border-radius:8px;padding:6px;text-decoration:none;cursor:pointer}" +
    "#mz-ai-panel .mz-ai-tag{margin:0 0 4px;color:#F5B800;font-weight:800;letter-spacing:.14em}";
  document.head.appendChild(style);

  var files = [
    "mz-ai/util.js", "mz-ai/vec.js", "mz-ai/difficulty.js", "mz-ai/physics.js",
    "mz-ai/brain.js", "mz-ai/modes/race.js", "mz-ai/bridge.js"
  ];
  function loadAll(done) {
    var i = 0;
    function next() {
      if (i >= files.length) { done(); return; }
      var s = document.createElement("script");
      s.src = files[i++];
      s.onload = next;
      s.onerror = function () { var st = document.getElementById("mz-ai-status"); if (st) st.textContent = "Could not load " + s.src; };
      document.body.appendChild(s);
    }
    next();
  }
  var pilot = null;
  function startPilot() {
    var st = document.getElementById("mz-ai-status");
    try {
      MzAi.guard && MzAi.guard.configure && MzAi.guard.configure({
        userSeed: function () { try { return localStorage.getItem("mz.tw.s") || ""; } catch (e) { return ""; } }
      });
    } catch (e) {}
    try {
      pilot = MzAi.bridge.createPilot({ difficulty: params.get("diff") || "normal", seed: parseInt(params.get("seed") || "3", 10) || 3 });
      pilot.start();
      if (st) st.textContent = "AI pilot is flying Ursa One with WASD. Esc releases the stick.";
    } catch (e) {
      if (st) st.textContent = e.message;
    }
  }
  document.getElementById("mz-ai-pilot").addEventListener("click", function () {
    if (pilot && pilot.running()) { pilot.stop(); document.getElementById("mz-ai-status").textContent = "Pilot off."; return; }
    loadAll(startPilot);
  });
  window.addEventListener("keydown", function (e) {
    if (e.code === "Escape" && pilot && pilot.running()) pilot.stop();
  });
  if (params.get("pilot") === "1" || params.get("mzai") === "pilot") {
    loadAll(function () {
      var tries = 0;
      (function wait() {
        if (window.__mzShip && typeof window.__mzShip.pos === "function") startPilot();
        else if (tries++ < 80) setTimeout(wait, 500);
        else document.getElementById("mz-ai-status").textContent = "Ship is not ready yet. Start a game, then press Pilot Ursa One.";
      })();
    });
  }
})();
