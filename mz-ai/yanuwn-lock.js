/* One automated recording of Yanuwn. After that recording is stored, every later
   AI match, playthrough, harness and soak refuses to seek, meet or record him.
   Human play never reads this lock. The game's own green-light hunt is unchanged.
   SHIPPED.locked is the permanent copy. A test can pass ignoreShipped to watch
   the one-then-blocked rule on a blank store. */
(function (root) {
  "use strict";
  var SHIPPED = {
    locked: true,
    recording: "yanuwn-once",
    at: "2026-12-02T08:06:14.000Z",
    note: "Closed after the single automated recording. Human play does not read this."
  };

  function createLock(initial, opts) {
    opts = opts || {};
    var honor = opts.ignoreShipped ? false : true;
    var state = {
      locked: !!(initial && initial.locked),
      recording: (initial && initial.recording) || null,
      at: (initial && initial.at) || null
    };
    function closed() { return state.locked || (honor && SHIPPED.locked); }
    return {
      maySeek: function () { return !closed(); },
      isLocked: closed,
      noteRecording: function (info) {
        if (closed()) {
          var err = new Error("Yanuwn is closed to automated runs");
          err.code = "MZ_AI_YANUWN_LOCKED";
          throw err;
        }
        state.locked = true;
        state.recording = (info && info.recording) || "yanuwn-once";
        state.at = (info && info.at) || new Date().toISOString();
        try {
          if (typeof localStorage !== "undefined") localStorage.setItem("mz.ai.yanuwn.lock", state.recording);
        } catch (e) {}
        return { locked: true, recording: state.recording, at: state.at };
      },
      snapshot: function () {
        return { locked: closed(), recording: state.recording || (honor ? SHIPPED.recording : null), at: state.at || (honor ? SHIPPED.at : null) };
      }
    };
  }

  var api = { SHIPPED: SHIPPED, createLock: createLock };
  root.MzAi = root.MzAi || {};
  root.MzAi.yanuwn = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
