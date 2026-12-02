# What the AI learned

The Nov 28, 2026 cheat guide (edition 1.0, 296 pages, written for build 032d32) was read as a plain-text extract plus its data folder. The PDF is not in this repo. `mz-ai/knowledge.js` is the structured file the pilots read. It keeps coordinates, item ids, control codes and quest order. It does not keep the guide's prose.

## What drives which behavior

| Guide section | AI behavior |
| --- | --- |
| Chapter 1, controls and fighting styles | Key codes and the four styles. Striker and Cosmic kick on the third melee hit. Wrestler grabs in close. Boxer jabs. A shared swing is a clash: the heavier punch style wins. |
| Chapter 1, difficulty | World multipliers. Pilot tiers stay reaction, aim, decision and lookahead. They do not multiply their own damage. |
| Chapter 2, outposts | After Chapter 1 and the secret hunts, the playthrough visits the named ports that exist here. |
| Chapter 10, looks | Seeded suit, fur, body, ship, deck, weapon frame and trident tint. |
| Chapter 16, Payday on Mars | The seven story steps, in order. |
| Chapter 17, secrets | Six belt tablets, then Bearable Guy on Ceres at 0, 80. Nine green tablets, then Yanuwn only while the one-run lock is open. |
| Chapter 14, tournaments | Not a bracket. The AI bracket is separate and has no screen in the normal game. |

## Conflicts: the code wins

The guide is build 032d32. This client is 032d39. Newer plans the owner named are not in either one.

- The guide's Sun port line is an error string, not a place. The AI skips it.
- The guide says Yanuwn stands beyond the Ice Wall. This client places him at latitude 1.185, longitude -83.4, and the green trail runs that meridian. The AI flies to that point.
- The Bearable intro says three belt worlds. The table and the code both have six tablets. The AI visits six, then Ceres at 0, 80.
- Armory names in the guide (Gaia Vine Whip, Ares War Rifle, and the rest of those lists) are not item ids in this client. Loadouts use the arsenal frames and the look menu only.
- Low Mars and the Ursa X hangar start are not in this tree and not in the guide. The AI does not invent them. Chapter 1 still starts on Mars, which is in the code.
- Chapters 2 through 10 are locked. The AI does not play them.
- Sign-power names in the guide are not separate buttons here. The AI does not cast them.
- A nearby room can open a tourney lobby, and the DAO screen can list results. There is no bracket in the game. `?mzai=tournament` runs an AI-only one.

A 12-pilot dogfight on this machine (low-end profile, brains at 8 Hz) averaged 60 frames per second over 211 frames. The capture setting for video on that profile stays 15 fps so a recording stays light.

## Yanuwn

One automated recording may find him. `mz-ai/yanuwn-lock.js` then closes the hunt for every later AI match, harness and soak. Human play never reads the lock.
