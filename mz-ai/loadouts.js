/* Seeded looks for one match. Every id comes from mz-ai/knowledge.js, which only lists
   items present in this client. The same seed deals the same looks. A match avoids
   repeating a full combination. Ship hulls are only four, so a field of twelve must
   repeat a hull. Suits and weapon frames are what keep two pilots from matching. */
(function (root) {
  "use strict";
  var Know = (typeof require === "function" && typeof module === "object") ? require("./knowledge.js") : root.MzAi.knowledge;
  var Util = (typeof require === "function" && typeof module === "object") ? require("./util.js") : root.MzAi.util;

  function shuffle(list, rng) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function keyOf(look) {
    return [look.outfit.id, look.fur.id, look.ship.id, look.weapon.id, look.weaponSkin.id, look.style.id].join("|");
  }

  function deal(count, seed) {
    var rng = Util.mulberry32((seed || 1) ^ 0x51f1e);
    var L = Know.looks;
    var outfits = shuffle(L.outfits, rng);
    var furs = shuffle(L.furs, rng);
    var ships = shuffle(L.ships, rng);
    var weapons = shuffle(L.weapons, rng);
    var skins = shuffle(L.weaponSkins, rng);
    var styles = shuffle(L.styles, rng);
    var bodies = shuffle(L.bodies, rng);
    var decks = shuffle(L.decks, rng);
    var used = {};
    var out = [];
    for (var i = 0; i < count; i++) {
      var look = {
        outfit: outfits[i % outfits.length],
        fur: furs[i % furs.length],
        body: bodies[i % bodies.length],
        ship: ships[i % ships.length],
        deck: decks[i % decks.length],
        weapon: weapons[i % weapons.length],
        weaponSkin: skins[(i * 2) % skins.length],
        style: styles[i % styles.length]
      };
      var guard = 0;
      while (used[keyOf(look)] && guard < 8) {
        look.fur = furs[(i + guard + 1) % furs.length];
        look.weaponSkin = skins[(i + guard + 3) % skins.length];
        look.deck = decks[(i + guard + 1) % decks.length];
        guard++;
      }
      used[keyOf(look)] = 1;
      look.color = look.outfit.hex || look.fur.hex;
      look.short = look.outfit.name + " / " + look.ship.name + " / " + look.weapon.name;
      out.push(look);
    }
    return out;
  }

  var api = { deal: deal, keyOf: keyOf };
  root.MzAi = root.MzAi || {};
  root.MzAi.loadouts = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
