/* mz-deck-bounds: keep the bear on floating hub floors (Ephemeris Observatory,
   planet sky decks / outposts). He must not walk or fall into open space.
   Big wraparound worlds are left alone. Hoverboard, Ursa One travel, jumps
   on the floor, and doors / exits that lead somewhere stay as they are. */
(function () {
  var EDGE = 2.5;
  var VOID_Y = -8;
  var safe = null;

  function api() { return window.__mzR || {}; }

  function hub() {
    var Rsrc = api();
    var L = Rsrc.SITE;
    var S = Rsrc.S;
    if (!L || !L.base || !S || S.mode !== "foot") return null;
    if (L.id === "eph" || L.dome) {
      var deck = (typeof Rsrc.DECK_R === "number" && Rsrc.DECK_R > 10) ? Rsrc.DECK_R : 92;
      var R = (typeof L.R === "number" && L.R > 10 && L.R < 300) ? Math.min(L.R, deck) : deck;
      if (L.id === "eph" && L.R !== R) {
        try { L.R = R; L.big = false; } catch (e) {}
      }
      return { L: L, R: R, lim: R - EDGE, kind: "eph" };
    }
    if (L.big) return null;
    if (typeof L.R === "number" && L.R >= 300 && !L.noWrap) return null;
    if (typeof L.R === "number" && L.R > 20 && L.R < 300) return { L: L, R: L.R, lim: L.R - EDGE, kind: "outpost" };
    if (L.noWrap && typeof L.R === "number" && L.R >= 300) return { L: L, R: L.R, lim: L.R - EDGE, kind: "walled" };
    return null;
  }

  function wrapGround(L, lim) {
    if (!L || L._mzDeckG) return;
    var prev = L.groundAt;
    L.groundAt = function (x, z) {
      if (Math.hypot(x, z) > lim + 0.45) return -250;
      return prev ? prev.call(L, x, z) : 0;
    };
    L._mzDeckG = 1;
    L._mzDeckLim = lim;
  }

  function onShipHull(Rsrc, S) {
    try {
      var ship = Rsrc.ship;
      if (!ship || !S.bpos || typeof Rsrc.hmAt !== "function") return false;
      if (S.bpos.distanceTo(ship.position) > 22) return false;
      var loc = ship.worldToLocal(S.bpos.clone());
      var c = Rsrc.hmAt(loc.x, loc.z);
      return !!(c && loc.y > c.bot - 0.4 && loc.y < c.top + 1.15);
    } catch (e) { return false; }
  }

  function apply() {
    var Rsrc = api();
    var S = Rsrc.S;
    var h = hub();
    if (!S || !S.bpos || !h) return;
    var L = h.L;
    if (!L._mzDeckG || L._mzDeckLim !== h.lim) { L._mzDeckG = 0; wrapGround(L, h.lim); }
    if (Rsrc.BOARD && Rsrc.BOARD.grind) return;
    if (Rsrc.RET && Rsrc.RET.active) return;
    var onShipNow = onShipHull(Rsrc, S);
    var lx = S.bpos.x - L.base.x;
    var ly = S.bpos.y - L.base.y;
    var lz = S.bpos.z - L.base.z;
    var r = Math.hypot(lx, lz);

    if (S.onGround && !onShipNow && r <= h.lim - 0.2 && ly > -1 && ly < 40) {
      safe = { x: S.bpos.x, y: S.bpos.y, z: S.bpos.z };
      try {
        var KO = Rsrc.KO;
        var THREE = window.THREE || Rsrc.THREE;
        if (KO && THREE && THREE.Vector3) {
          if (!KO.safeFoot) KO.safeFoot = new THREE.Vector3();
          KO.safeFoot.copy(S.bpos);
        }
      } catch (e) {}
    }

    if (onShipNow) {
      if (ly < VOID_Y && safe) {
        S.bpos.set(safe.x, safe.y, safe.z);
        S.bvel.set(0, 0, 0);
        try { if (Rsrc.bear) Rsrc.bear.position.copy(S.bpos); } catch (e) {}
      }
      return;
    }

    if (r > h.lim) {
      var f = h.lim / (r || 1);
      S.bpos.x = L.base.x + lx * f;
      S.bpos.z = L.base.z + lz * f;
      var ux = lx / (r || 1), uz = lz / (r || 1);
      var vr = S.bvel.x * ux + S.bvel.z * uz;
      if (vr > 0) { S.bvel.x -= vr * ux; S.bvel.z -= vr * uz; }
      try {
        if (Rsrc.bear) { Rsrc.bear.position.x = S.bpos.x; Rsrc.bear.position.z = S.bpos.z; }
      } catch (e) {}
      r = h.lim;
      ly = S.bpos.y - L.base.y;
    }

    if (ly < -1 && r <= h.lim + 0.02) {
      if (safe) {
        S.bpos.set(safe.x, safe.y, safe.z);
        S.bvel.set(0, 0, 0);
      } else {
        S.bpos.y = L.base.y;
        S.bvel.y = 0;
      }
      try { if (Rsrc.bear) Rsrc.bear.position.copy(S.bpos); } catch (e) {}
      ly = S.bpos.y - L.base.y;
    }

    var offVoid = ly < -1.5;
    if (offVoid) {
      var dest = safe;
      if (!dest && Rsrc.KO && Rsrc.KO.safeFoot) dest = Rsrc.KO.safeFoot;
      if (!dest && Rsrc.padWorld) dest = { x: Rsrc.padWorld.x, y: Rsrc.padWorld.y + 0.4, z: Rsrc.padWorld.z };
      if (dest) {
        S.bpos.set(dest.x, dest.y, dest.z);
        S.bvel.set(0, 0, 0);
        try { if (Rsrc.bear) Rsrc.bear.position.copy(S.bpos); } catch (e) {}
      }
    }
  }

  function install() {
    var Rsrc = api();
    if (!Rsrc.HOOKS || !Rsrc.S) return false;
    if (Rsrc.HOOKS._mzDeck) return true;
    Rsrc.HOOKS.push(function () { try { apply(); } catch (e) {} });
    Rsrc.HOOKS._mzDeck = true;
    if (typeof Rsrc.updateFoot === "function" && !Rsrc.updateFoot._mzDeck) {
      var orig = Rsrc.updateFoot;
      Rsrc.updateFoot = function (dt) {
        var out = orig.apply(this, arguments);
        try { apply(); } catch (e) {}
        return out;
      };
      Rsrc.updateFoot._mzDeck = true;
    }
    return true;
  }

  function boot() {
    if (install()) return;
    var n = 0;
    var t = setInterval(function () {
      n += 1;
      if (install() || n > 400) clearInterval(t);
    }, 50);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
