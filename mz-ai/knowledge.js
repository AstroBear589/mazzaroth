/* What the AI is allowed to know.
   Facts below were checked against this client (build 032d39). The Nov 28 2026 cheat guide
   (edition 1.0, written for build 032d32) agrees on most routes. Where it does not, the code wins.
   Guide-only names are listed so a pilot will not equip or visit something this build does not have.
   The guide text itself is not stored here. */
(function (root) {
  "use strict";
  function hex(n) {
    var s = (n >>> 0).toString(16);
    while (s.length < 6) s = "0" + s;
    return "#" + s.slice(-6);
  }
  function cssRgb(arr, fallback) {
    if (!arr) return fallback;
    function ch(v) { return Math.max(0, Math.min(255, Math.round(Math.min(1, v) * 255))); }
    return "#" + [ch(arr[0]), ch(arr[1]), ch(arr[2])].map(function (n) {
      var h = n.toString(16);
      return h.length < 2 ? "0" + h : h;
    }).join("");
  }

  var looks = {
    outfits: [
      { id: "classic", name: "Classic suit", hex: "#c4a574" },
      { id: "aries", name: "Aries", hex: hex(9050640) },
      { id: "taurus", name: "Taurus", hex: hex(3103274) },
      { id: "gemini", name: "Gemini", hex: hex(13214490) },
      { id: "cancer", name: "Cancer", hex: hex(10134712) },
      { id: "leo", name: "Leo", hex: hex(13134352) },
      { id: "virgo", name: "Virgo", hex: hex(5925418) },
      { id: "libra", name: "Libra", hex: hex(13658778) },
      { id: "scorpio", name: "Scorpio", hex: hex(1706004) },
      { id: "sagittarius", name: "Sagittarius", hex: hex(4860554) },
      { id: "capricorn", name: "Capricorn", hex: hex(3816000) },
      { id: "aquarius", name: "Aquarius", hex: hex(1739418) },
      { id: "pisces", name: "Pisces", hex: hex(1731162) }
    ],
    furs: [
      { id: "brown", name: "Classic brown", hex: "#8a5a3a" },
      { id: "honey", name: "Honey", hex: cssRgb([1.6, 1.25, 0.8]) },
      { id: "cocoa", name: "Cocoa", hex: cssRgb([0.62, 0.55, 0.5]) },
      { id: "cinnamon", name: "Cinnamon", hex: cssRgb([1.35, 0.85, 0.6]) },
      { id: "ginger", name: "Ginger", hex: cssRgb([1.7, 1, 0.45]) },
      { id: "silver", name: "Silver", hex: cssRgb([1.9, 2.3, 3.4]) },
      { id: "midnight", name: "Midnight", hex: cssRgb([0.45, 0.45, 0.7]) },
      { id: "snow", name: "Snow", hex: cssRgb([3.2, 3.6, 4.6], "#f4f7ff") }
    ],
    bodies: [
      { id: "classic", name: "Classic" },
      { id: "lean", name: "Lean" },
      { id: "sturdy", name: "Sturdy" },
      { id: "tall", name: "Tall" },
      { id: "compact", name: "Compact" }
    ],
    ships: [
      { id: "ursa", name: "Ursa Classic", hex: "#9ecbff" },
      { id: "ares", name: "Crimson Ares", hex: cssRgb([1.6, 0.5, 0.4]) },
      { id: "phobos", name: "Phobos Shadow", hex: cssRgb([0.4, 0.4, 0.5]) },
      { id: "gold", name: "Ledger Gold", hex: cssRgb([1.6, 1.3, 0.5]) }
    ],
    decks: [
      { id: "default", name: "Night Deck" },
      { id: "gold", name: "Gold Deck" },
      { id: "nebula", name: "Nebula Deck" },
      { id: "aurora", name: "Aurora Deck" },
      { id: "crimson", name: "Crimson Deck" },
      { id: "zodiac", name: "Zodiac Deck" },
      { id: "ram", name: "Ram Rider" },
      { id: "stinger", name: "Stinger" },
      { id: "ripple", name: "Ripple Wave" }
    ],
    weapons: [
      { id: "pistol", name: "Ledger Pistol frame" },
      { id: "rifle", name: "Nova Rifle frame" },
      { id: "scatter", name: "Comet Scatter frame" },
      { id: "cannon", name: "Nebula Cannon frame" },
      { id: "saber", name: "Star Saber hilt" },
      { id: "whip", name: "Plasma Whip coil" },
      { id: "bow", name: "Star Bow limbs" }
    ],
    weaponSkins: [
      { id: "gold", name: "Gold trident", hex: cssRgb([1.55, 1.15, 0.36]) },
      { id: "ice", name: "Ice trident", hex: cssRgb([0.6, 1.4, 1.9]) },
      { id: "ember", name: "Ember trident", hex: cssRgb([2, 0.6, 0.25]) },
      { id: "jade", name: "Jade trident", hex: cssRgb([0.4, 1.7, 0.8]) },
      { id: "rose", name: "Rose trident", hex: cssRgb([1.8, 0.6, 1.2]) }
    ],
    styles: [
      { id: "wrestler", name: "Wrestler", punch: 0.9, kick: 0.95, grap: 1.6, ki: 1, role: "close" },
      { id: "boxer", name: "Boxer", punch: 1.35, kick: 0.8, grap: 0.9, ki: 1, role: "jab" },
      { id: "striker", name: "Striker", punch: 1.05, kick: 1.35, grap: 0.9, ki: 1, role: "combo" },
      { id: "cosmic", name: "Cosmic", punch: 1, kick: 1.1, grap: 1, ki: 1.35, role: "ki" }
    ]
  };

  /* Named in the Nov 28 guide's armory tables. They are not item ids in this client. */
  var guideOnlyGear = [
    "Gaia Vine Whip", "Terra Seed Rifle", "Selene Crescent Blade", "Cancer Tide Claw",
    "Ares War Rifle", "Aries Forge Hammer", "Hermes Quill Pistol", "Gemini Twin Blades",
    "Libra Rose Rapier", "Taurus Pearl Bow", "Zeus Thunder Cannon", "Sagittarius Storm Bow",
    "Chronos Ring Scatter", "Capricorn Time Scythe", "Volta Arc Rifle", "Aquarius Storm Lash",
    "Poseidon Tide Trident", "Pisces Bubble Cannon", "Noctis Shade Pistol", "Hades Stinger Lash",
    "Solar Flare Pistol", "Leo Crown Blade", "Atlantean Orichalcum Trident", "Atlantis Wave Cannon"
  ];

  var controls = {
    foot: { move: "WASD", sprint: "Shift", attack: "F or click (melee on foot)", kick: "R", grab: "T", shield: "G", board: "B", act: "E", power: "Q" },
    ship: { throttle: "W/S", yaw: "A/D", pitch: "arrows", boost: "Shift", brake: "X", fire: "F", shield: "G" },
    note: "Laptop layout swaps Space and F. The AI sends the gaming-PC codes the ship and foot loops already read."
  };

  var story = [
    { id: "vega", chapter: 1, site: "mars", x: 19, z: 110, text: "Meet Commander Vega in the Ares Hub" },
    { id: "kiosk", chapter: 1, site: "mars", x: 19, z: 130, text: "Read the Ares Hub ledger kiosk" },
    { id: "wallet", chapter: 1, site: "mars", x: 40, z: 80, text: "Get the wallet at the Phobos Lab kiosk" },
    { id: "pod", chapter: 1, site: "mars", x: 80, z: 40, text: "Load the 50 SDT payment pod at the Rover Depot" },
    { id: "valles", chapter: 1, site: "mars", x: 3600, z: 1700, text: "Deliver the payment in Valles Marineris" },
    { id: "tyrant", chapter: 1, site: "mars", x: 4700, z: -3700, text: "Defeat the Dust Tyrant in Gale Crater" },
    { id: "quiz", chapter: 1, site: "mars", x: 19, z: 110, text: "Pass Vega's payments quiz in the Ares Hub" }
  ];

  var tablets = [
    { n: 1, site: "moon", x: 0, z: -360 },
    { n: 2, site: "mercury", x: 360, z: 0 },
    { n: 3, site: "venus", x: -576, z: 0 },
    { n: 4, site: "mars", x: -4760, z: 3320 },
    { n: 5, site: "jupiter", x: 400, z: -500 },
    { n: 6, site: "saturn", x: -300, z: 200 },
    { n: 7, site: "uranus", x: 144, z: 144 },
    { n: 8, site: "neptune", x: 0, z: -432 },
    { n: 9, site: "pluto", x: -490, z: 0 }
  ];

  var belt = [
    { n: 1, site: "ceres", x: 0, z: -60 },
    { n: 2, site: "vesta", x: 77, z: 0 },
    { n: 3, site: "pallas", x: 0, z: 60 },
    { n: 4, site: "hygiea", x: -60, z: 0 },
    { n: 5, site: "juno", x: 0, z: -64 },
    { n: 6, site: "psyche", x: 55, z: 0 }
  ];

  var secrets = {
    bearable: { site: "ceres", x: 0, z: 80, who: "Bearable Guy", reward: "Bearable Badge, 300 SDT, Bearable Deck" },
    /* Code places Yanuwn at lat 1.185, lon -83.4 (xv), not a polar ice-wall coordinate. */
    yanuwn: { site: "earth", lat: 1.185, lon: -83.4, x: 118, z: -834, who: "Yanuwn", once: true },
    newJerusalem: { site: "njerusalem", needs: "green-light-key", note: "Docks only with the Green Light Key. Closed to AI after the one Yanuwn recording." }
  };

  var outposts = [
    ["moon", "Selene Harbor"], ["mercury", "Hermes Exchange"], ["venus", "Aurelia"],
    ["mars", "Ares City"], ["jupiter", "Zeus Gate"], ["saturn", "Chronos"],
    ["uranus", "Neo Volta"], ["neptune", "Thalassa"], ["pluto", "Noctis"],
    ["earth", "New Terra"], ["ceres", "Ceres Fields"], ["vesta", "Vesta Hearth"],
    ["pallas", "Athena Stoa"], ["juno", "Juno Cloister"], ["hygiea", "Hygiea Springs"],
    ["psyche", "Psyche Foundry"]
  ];

  var tactics = {
    ship: "Brake with X when the heading error is wide. Boost only when the nose is on the aim point. That keeps the turn radius inside a ring.",
    melee: "Boxer jabs. Striker and Cosmic save a kick for the third hit. Wrestler grabs in close. Block when a foe is in your face. Roll to leave a swing. Mash attack if both fighters swing together.",
    team: "Shoot the foe your teammates are already on. Fall back to the team center when you are hurt or too far out.",
    worlds: "The game's own difficulty multiplies enemy hit points and damage. Pilot tiers do not. A guardian still has the 220 hit points the spawn gives them."
  };

  var conflicts = [
    "Guide edition 1.0 targets build 032d32 (Day 3 pages say 032d34). This client is 032d39. The code wins.",
    "The guide's Sun port line is a TypeError string, not a place name. The AI does not travel there.",
    "The guide puts Yanuwn beyond the Ice Wall. This client places him at latitude 1.185, longitude -83.4, with the green trail on that meridian. The AI uses that point.",
    "The guide's Bearable intro says three belt worlds, then lists six tablets. This client has six. The AI visits all six, then Ceres at 0, 80.",
    "Guide armory names such as Gaia Vine Whip and Ares War Rifle are not in this client. Loadouts use the arsenal frames and the look-menu ships, suits, decks and tridents.",
    "This tree has no Low Mars city and no Ursa X hangar. The AI does not invent either. Story still follows Chapter 1 on Mars, which is in the code.",
    "Chapters 2 to 10 are locked titles. The AI does not play them.",
    "The guide's tourney tab records DAO results. It is not a match bracket. Nearby rooms only open a lobby. The AI bracket is separate and has no player-facing screen.",
    "Sign power names in the guide are not separate buttons in this client. The AI uses the shared power key only, and does not claim those effects."
  ];

  var behaviorMap = [
    { section: "Ch 1 controls and styles", drives: "input codes, melee combo choice, style damage weights" },
    { section: "Ch 2 outposts", drives: "playthrough travel order after the story steps" },
    { section: "Ch 10 looks", drives: "seeded loadouts, only ids present in game.js" },
    { section: "Ch 16 story", drives: "Chapter 1 waypoint list" },
    { section: "Ch 17 secrets", drives: "Bearable Guy goal, and Yanuwn only while the one-run lock is open" },
    { section: "Ch 14 tournaments", drives: "note only; the bracket runner is AI-only because the game has no bracket" }
  ];

  var api = {
    guide: { title: "Mazzaroth cheat guide", edition: "1.0", date: "2026-11-28", pages: 296, forBuild: "032d32" },
    clientBuild: "032d39",
    looks: looks,
    guideOnlyGear: guideOnlyGear,
    controls: controls,
    story: story,
    tablets: tablets,
    belt: belt,
    secrets: secrets,
    outposts: outposts,
    tactics: tactics,
    conflicts: conflicts,
    behaviorMap: behaviorMap
  };
  root.MzAi = root.MzAi || {};
  root.MzAi.knowledge = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
