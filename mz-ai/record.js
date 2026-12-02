/* Canvas recording with captureStream + MediaRecorder.
   A short match is one valid file. On a long match the recorder restarts about every 20s
   so an incident can keep a playable clip of the last stretch, not a broken fragment.
   Safari may offer video/mp4. Chrome offers webm. We take the first type the browser supports.
*/
(function (root) {
  "use strict";
  function pickMime() {
    if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) return "";
    var list = ["video/webm;codecs=vp8", "video/webm;codecs=vp9", "video/webm", "video/mp4"];
    for (var i = 0; i < list.length; i++) if (MediaRecorder.isTypeSupported(list[i])) return list[i];
    return "";
  }

  function profile() {
    var nav = typeof navigator !== "undefined" ? navigator : {};
    var low = (nav.hardwareConcurrency && nav.hardwareConcurrency <= 4) || (nav.deviceMemory && nav.deviceMemory <= 4);
    return {
      low: !!low,
      fps: low ? 15 : 30,
      bits: low ? 700000 : 1400000,
      w: low ? 854 : 960,
      h: low ? 480 : 540,
      maxBots: 12,
      brainHz: low ? 8 : 12
    };
  }

  function start(canvas, opts) {
    opts = opts || {};
    if (!canvas || typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
      return Promise.reject(new Error("MediaRecorder is not available in this browser"));
    }
    var mime = pickMime();
    var fps = opts.fps || profile().fps;
    var stream = canvas.captureStream(fps);
    var recOpts = { videoBitsPerSecond: opts.bits || profile().bits };
    if (mime) recOpts.mimeType = mime;
    var rec = new MediaRecorder(stream, recOpts);
    var chunks = [];
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.start(1000);
    function blob() { return new Blob(chunks, { type: rec.mimeType || mime || "video/webm" }); }
    function stopTracks() { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
    return Promise.resolve({
      mime: mime || rec.mimeType || "",
      stop: function () {
        if (rec.state === "inactive") {
          stopTracks();
          return Promise.resolve(blob());
        }
        return new Promise(function (resolve) {
          rec.onstop = function () { stopTracks(); resolve(blob()); };
          try { rec.requestData(); } catch (e) {}
          rec.stop();
        });
      }
    });
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var s = String(reader.result || "");
        var i = s.indexOf(",");
        resolve(i >= 0 ? s.slice(i + 1) : s);
      };
      reader.onerror = function () { reject(reader.error || new Error("read")); };
      reader.readAsDataURL(blob);
    });
  }

  var api = { pickMime: pickMime, profile: profile, start: start, blobToBase64: blobToBase64 };
  root.MzAi = root.MzAi || {};
  root.MzAi.record = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
