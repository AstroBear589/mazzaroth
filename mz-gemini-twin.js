/* mz-os: Gemini hologram twin (preview). A glowing see-through copy of the player that stands beside you,
   copies every move and attack by sharing the player's skeleton, and fades out with the power.
   Shares geometry and bones, so nothing heavy is cloned and the game does not freeze. */
(function () {
  "use strict";
  var MAX_MESHES = 24;
  window.__mzHoloTwin = function (T, model, y) {
    if (!T || !model || !y) return null;
    var srcs = [];
    try {
      model.updateWorldMatrix(true, true);
      model.traverse(function (o) {
        if (srcs.length >= MAX_MESHES) return;
        if (!(o.isMesh || o.isSkinnedMesh) || !o.geometry || !o.visible) return;
        if (o.userData && o.userData._mzCL) return;
        if (o.isSkinnedMesh && !o.skeleton) return;
        srcs.push(o);
      });
    } catch (e) { return null; }
    if (!srcs.length) return null;
    var add = T.AdditiveBlending;
    var driver = new T.MeshBasicMaterial({ transparent: true, opacity: 0.55, visible: false });
    var mFill = new T.MeshBasicMaterial({ color: 0x5fe3ff, transparent: true, opacity: 0.30, depthWrite: false, blending: add });
    var mWire = new T.MeshBasicMaterial({ color: 0xc8fcff, transparent: true, opacity: 0.20, wireframe: true, depthWrite: false, blending: add });
    var mRim = new T.MeshBasicMaterial({ color: 0x2fc8ff, transparent: true, opacity: 0.55, side: T.BackSide, depthWrite: false, blending: add });
    var layers = [[mFill, 0.30, 1.0], [mWire, 0.20, 1.0], [mRim, 0.55, 1.055]];
    try { y.mats.push(driver); } catch (e1) {}
    var root = new T.Group();
    root.name = "mz-holo-twin";
    var pP = new T.Vector3(), rP = new T.Vector3(), qM = new T.Quaternion(), qR = new T.Quaternion();
    var Wm = new T.Matrix4(), Wr = new T.Matrix4(), tA = new T.Matrix4(), tB = new T.Matrix4(), tS = new T.Matrix4(), tC = new T.Matrix4();
    var lastFrame = -1;
    function frame(renderer) {
      var f = renderer && renderer.info && renderer.info.render ? renderer.info.render.frame : -2;
      if (f === lastFrame && f !== -2) return;
      lastFrame = f;
      model.getWorldPosition(pP);
      root.getWorldPosition(rP);
      model.getWorldQuaternion(qM);
      qR.copy(root.quaternion).multiply(qM.invert());
      tA.makeTranslation(-pP.x, -pP.y, -pP.z);
      tB.makeRotationFromQuaternion(qR);
      tC.makeTranslation(rP.x, rP.y, rP.z);
      Wm.multiplyMatrices(tC, tB).multiply(tA);
      /* Rim shell: scale slightly around the twin's chest so it reads as a glowing outline. */
      tS.makeScale(1.055, 1.03, 1.055);
      Wr.makeTranslation(rP.x, rP.y + 1.0, rP.z).multiply(tB).multiply(tS)
        .multiply(new T.Matrix4().makeTranslation(-pP.x, -pP.y - 1.0, -pP.z));
      var k = Math.max(0, Math.min(1.4, (driver.opacity || 0) / 0.55));
      var pulse = 0.85 + 0.15 * Math.sin(performance.now() / 160);
      for (var i = 0; i < layers.length; i++) layers[i][0].opacity = layers[i][1] * k * pulse;
    }
    srcs.forEach(function (src) {
      layers.forEach(function (L, li) {
        var m;
        if (src.isSkinnedMesh) {
          m = new T.SkinnedMesh(src.geometry, L[0]);
          m.bindMode = T.DetachedBindMode || "detached";
          m.bind(src.skeleton, src.bindMatrix);
        } else {
          m = new T.Mesh(src.geometry, L[0]);
        }
        m.name = "mz-holo-" + li;
        m.frustumCulled = false;
        m.castShadow = false;
        m.receiveShadow = false;
        m.renderOrder = 30 + li;
        m.matrixAutoUpdate = false;
        m.userData._mzCL = 1;
        m.onBeforeRender = function (renderer) {
          frame(renderer);
          var W = li === 2 ? Wr : Wm;
          if (src.isSkinnedMesh) this.matrixWorld.multiplyMatrices(W, src.bindMatrix);
          else this.matrixWorld.multiplyMatrices(W, src.matrixWorld);
        };
        root.add(m);
      });
    });
    root.userData._mzHolo = { meshes: srcs.length * layers.length };
    try { window.__mzHoloInfo = { meshes: srcs.length, layers: layers.length }; } catch (e2) {}
    return root;
  };
})();
