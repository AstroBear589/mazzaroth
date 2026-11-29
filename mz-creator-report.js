/* 032d38s: wire Creator Marketplace Report to public.mz_creator_report.
   Tries the server first. If that call fails, keeps the local-state report as fallback.
   Does not change game.js. */
(function () {
  if (window.MZ_CREATOR_REPORT) return;
  var BUILD = "032d38s";
  var WHY = "player report";
  var state = { build: BUILD, last: null };
  window.MZ_CREATOR_REPORT = state;

  function itemIdFrom(el) {
    if (!el) return "";
    return String(el.getAttribute("data-i") || el.getAttribute("data-item") || "").trim();
  }

  var savedReport = null;
  function origReport() {
    if (savedReport) return savedReport;
    try {
      if (window.__creator && typeof window.__creator.report === "function" && !window.__creator.report._mzServer) {
        savedReport = window.__creator.report;
        return savedReport;
      }
    } catch (e) {}
    return null;
  }

  function localFallback(iid, why) {
    var fn = origReport();
    if (!fn) return { ok: false, error: "Local report is not ready." };
    try { return fn(iid, why || WHY); } catch (e) {
      return { ok: false, error: String(e && e.message || e).slice(0, 80) };
    }
  }

  function ensureJoined() {
    try {
      if (window.__mzOnline && typeof window.__mzOnline.join === "function") {
        return Promise.resolve(window.__mzOnline.join());
      }
    } catch (e) {}
    return Promise.resolve(null);
  }

  function rpcCall(iid, why) {
    var body = { p_item: String(iid || ""), p_why: String(why || WHY).slice(0, 40) };
    if (!(window.__mzOnline && typeof window.__mzOnline.rpc === "function")) {
      return Promise.reject(new Error("offline"));
    }
    return ensureJoined().then(function () {
      return window.__mzOnline.rpc("mz_creator_report", body);
    });
  }

  function messageFor(r) {
    if (r && r.ok) {
      if (r.dup) return "You already reported this. Thanks.";
      return "Reported. A moderator will look at it.";
    }
    return (r && r.error) || "Could not send the report.";
  }

  function tell(r) {
    var msg = messageFor(r);
    try {
      if (window.__creator && typeof window.__creator._say === "function") {
        window.__creator._say(r, msg);
        return;
      }
    } catch (e) {}
    try {
      var box = document.querySelector("#mz-creator .msg, #mz-creator .mzc-msg, .mzc-wrap .msg");
      if (box) box.textContent = msg;
    } catch (e2) {}
  }

  function report(iid, why) {
    why = why || WHY;
    iid = String(iid || "");
    if (!iid) return Promise.resolve({ ok: false, error: "Missing item." });
    return rpcCall(iid, why).then(function (j) {
      if (j && j.ok) {
        var local = { ok: true };
        try { local = localFallback(iid, why) || local; } catch (e) {}
        var out = {
          ok: true,
          server: true,
          reports: j.reports,
          dup: !!(local && local.dup),
          item: iid
        };
        state.last = out;
        return out;
      }
      throw new Error((j && (j.error || j.message)) || "declined");
    }).catch(function (err) {
      var r = localFallback(iid, why) || { ok: false, error: "Could not send the report." };
      if (r && r.ok) r.fallback = true;
      r.server = false;
      r.item = iid;
      r.rpcError = String(err && err.message || err).slice(0, 80);
      state.last = r;
      return r;
    });
  }

  document.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var b = t.closest('[data-a="mzc-report"]');
    if (!b) return;
    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();
    var iid = itemIdFrom(b);
    if (!iid) return;
    if (b.getAttribute("data-mz-cr-busy") === "1") return;
    b.setAttribute("data-mz-cr-busy", "1");
    report(iid, WHY).then(function (r) {
      b.removeAttribute("data-mz-cr-busy");
      tell(r);
    }).catch(function () {
      b.removeAttribute("data-mz-cr-busy");
    });
  }, true);

  function hookApi() {
    try {
      if (!window.__creator || typeof window.__creator.report !== "function") return false;
      if (window.__creator.report._mzServer) return true;
      origReport();
      if (!savedReport) return false;
      var wrapped = function (iid, why) { return report(iid, why); };
      wrapped._mzServer = true;
      window.__creator.report = wrapped;
      try {
        if (window.__game && window.__game.creator) window.__game.creator.report = wrapped;
      } catch (e) {}
      return true;
    } catch (e2) {
      return false;
    }
  }

  hookApi();
  var n = 0;
  var t = setInterval(function () {
    n += 1;
    if (hookApi() || n > 80) clearInterval(t);
  }, 250);

  state.report = report;
})();
