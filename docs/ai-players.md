# AI players

AI pilots fly with the same inputs a person uses: throttle, yaw, pitch, boost, brake, and fire. They do not get a private way to set their position. A match steps every craft, human or CPU, through one ship integrator. That integrator is the control response from the game's ship loop (`Cp` in `game.js`): cruise 260, boost capped at `5890/5.3`, stick signs that match W A S D, arrows, Shift, X, and F.

Nothing here runs unless you ask for it.

- The full game only shows an AI panel when the URL contains `?mzai`.
- `ai-match.html` is the dev match view. It does not replace the title screen.

Wallet actions from an AI account are refused unless the endpoint is on the XRPL Testnet allowlist and the server network id is the number 1. See [Wallet guard](#wallet-guard).

## Run a match

From the repo root:

```
python3 -m http.server 8080
```

Then open one of these:

| URL | What happens |
| --- | --- |
| `http://127.0.0.1:8080/ai-match.html?mzai=race&vs=cpu&diff=normal&bots=3` | You fly one ship. Three AI ships race the rings. |
| `http://127.0.0.1:8080/ai-match.html?mzai=race&vs=ai&diff=hard&bots=4&record=1` | Four AI ships. The browser records the canvas. |
| `http://127.0.0.1:8080/ai-match.html?mzai=dogfight&vs=ai&diff=legendary&bots=4&record=1` | AI dogfight. Shots are projectiles. |
| `http://127.0.0.1:8080/ai-match.html?mzai=wallet` | Bot-to-bot TestXRP payment and one SDT to test RLUSD swap on an in-memory Testnet ledger. |
| `http://127.0.0.1:8080/?mzai=1` | Dev panel on the normal title screen. |
| `http://127.0.0.1:8080/?mzai=pilot&diff=normal` | After you launch the game, an AI flies Ursa One by sending W A S D, arrows, Shift, and F. Esc releases it. |

Query names:

- `mzai` — `race`, `dogfight`, `melee`, `wallet`, `soak`, `story`, `tournament`, `feel`, `phone`, `platform`, `multi`, `pilot`, or `1` for the panel.
- `vs` — `ai` (everyone is CPU) or `cpu` (slot 0 is you).
- `diff` — `easy`, `normal`, `hard`, `legendary`.
- `bots` — AI ships. Capped at 4 on a machine with few cores or `deviceMemory <= 4`, otherwise 8.
- `seed` — integer. Same seed, same course and the same AI rolls.
- `record=1` — `canvas.captureStream` plus `MediaRecorder`. A download link appears when the match ends.
- `mix=1` — each AI gets the next tier, so one race shows all four skills.

On the match page: W and S throttle, A and D or the left and right arrows yaw, up and down arrows or I and K pitch, Shift boosts, X brakes, F or Space fires.

The canvas always draws a **TESTNET** badge. That badge is inside the recorded picture.

Low-end profile (about 4 cores, or `navigator.deviceMemory` of 4 or less): 854×480, 15 fps capture, at most 4 AI ships. The match does not start a second WebGL scene.

## How the AI is put together

| File | Role |
| --- | --- |
| `mz-ai/physics.js` | `integrateShip(craft, input, dt)`. The only thing that moves a craft. |
| `mz-ai/brain.js` | Reads a world snapshot and returns an input frame. |
| `mz-ai/difficulty.js` | The four tiers. |
| `mz-ai/modes/race.js` | Ten rings, 420 apart, score inside a radius of 36, in order. Same shape as the in-game Ursa ring race. |
| `mz-ai/modes/dogfight.js` | Fire spawns a projectile. Damage happens when the projectile arrives. |
| `mz-ai/match.js` | Builds pilots, steps them, attaches the bug harness. |
| `mz-ai/view.js` | Spectator camera. |
| `mz-ai/record.js` | MediaRecorder. Picks webm or mp4, whichever the browser offers (Safari often wants mp4). |
| `mz-ai/bridge.js` | Optional. Presses the real game's keys. Reads pose from `__mzShip.pos()` and the ring list from `__mzShip.race()`. |
| `mz-ai/guard.js` | Testnet wallet gate. |
| `mz-ai/wallet-demo.js` | In-memory faucet wallets, payment, and swap. |
| `mz-ai/harness.js` | Invariants, errors, FPS, memory, wallet receipts. |

`__mzShip.pos`, `velVec`, `yaw`, `pitch`, and `race` are read-only. They do not change flight.

### Difficulty

Each tier is four numbers. Nobody gets a faster cap.

| Tier | Reaction | Aim error | Decision | Lookahead |
| --- | --- | --- | --- | --- |
| easy | 0.48 s | 0.34 | 0.42 | 0.42 |
| normal | 0.18 s | 0.09 | 0.84 | 1.05 |
| hard | 0.10 s | 0.055 | 0.90 | 1.25 |
| legendary | 0.045 s | 0.02 | 0.98 | 1.20 |

- **Reaction** is how long the pilot keeps acting on an old picture of the world.
- **Aim error** nudges the aim point. It is not a damage bonus.
- **Decision** is the chance of boosting when lined up, and of firing when the nose is on the target.
- **Lookahead** is how far along the next ring the aim point sits. It stays inside the ring, so a pilot still has to fly through it. In a dogfight it is how far ahead of the target the pilot aims.

Edit `mz-ai/difficulty.js` and re-run `npm test`. Legendary is a parameter set, not a trained model.

### Add AI to another mode

1. Add `mz-ai/modes/your-mode.js` that exports `create(opts)`.
2. Return crafts from `MzAi.physics.createCraft`. Do not invent a second mover.
3. `sense(craft, pilot)` returns `{ mode, waypoint, enemyPos, enemyVel, neighbor }`. The brain only aims and presses fire. Put mode rules here (gates, laps, terrain).
4. `after(dt, inputs)` applies mode rules. Weapons should be objects that move. Do not subtract hit points because a bot "decided" to hit.
5. `over()` and `leader()` tell the match when to stop and who the camera follows.
6. Register the mode in `mz-ai/match.js` next to race and dogfight.
7. Add a fast `createMatch({ mode: "your-mode" }).run(...)` test that expects `result.ok`.

The live game has one Ursa One. `?mzai=pilot` drives that one ship through the real ring race once the world is loaded. Extra craft in a race or a dogfight are the match view, using the same integrator, because the shipped world does not spawn a second player ship.

## Wallet guard

Every AI sign, payment, swap, faucet credit, and client connect goes through `MzAi.guard.attempt`. A refusal throws `MZ_AI_WALLET_BLOCKED` and does not return a blob and does not move a balance.

Allowed only when all of these hold:

- The URL normalizes to one of:
  - `wss://s.altnet.rippletest.net:51233`
  - `https://s.altnet.rippletest.net:51234`
  - `wss://testnet.xrpl-labs.com`
  - `https://testnet.xrpl-labs.com`
  - `https://testnet.xrpl.org`
  - `https://faucet.altnet.rippletest.net` and paths under it, such as `/accounts`
- Scheme is `wss:` or `https:`. Userinfo, query strings, hashes, and lookalike hosts are refused.
- `networkId` is the number `1`. `0` (mainnet), `2` (devnet), missing, and the string `"1"` are refused.
- The wallet has `role: "ai"`, `network: "testnet"`, `mainnetSigning: false`, an address starting with `rAI`, and a seed starting with `sAI-TESTNET-`.
- The seed is not the player's `localStorage` key `mz.tw.s`.
- If the transaction carries `NetworkID`, it is `1`.

`guardedClientFactory(XRPL)` builds a client only for an allowlisted URL. After `connect()` it reads `server_info`. If `network_id` is not 1 it disconnects and throws. `submitAndWait` throws if that proof is missing.

The phase 1 demo does not broadcast. `runDemo()` funds two AI faucet wallets on an in-memory ledger, sends 10 TestXRP from one bot to the other, and swaps 40 test SDT for test RLUSD through a constant-product pool. Receipts are labeled `TESTNET`. Seeds are not copied into the report. A later phase can point the same `sign()` calls at `guardedClientFactory` and a real testnet faucet. Do not point them anywhere else. There is no mainnet signing flag to turn on.

## Bug harness and soak

`MzAi.harness.createHarness` watches a match.

Failures (these fail the soak):

- `js-error`, `unhandled-rejection`
- `nan-position`, `nan-velocity`
- `out-of-bounds` (outside the 330000 world sphere)
- `stuck` (alive craft moves less than 20 units in 8 seconds)
- `fell-through-terrain` (below the arena floor)
- `impossible-speed` (faster than the ship cap times 1.05)
- `desync` (one step moves farther than speed allows)
- `wallet-guard-violation` (a receipt that is not Testnet, or that enabled mainnet signing)
- `fps-drop` (average frame slower than 100 ms across 90 frames)
- `memory-growth` (JS heap up more than 80 MB during the recording)

Each incident is one JSON object:

```json
{
  "id": "bug-race-9-nan-position-Vega",
  "kind": "nan-position",
  "severity": "fail",
  "mode": "race",
  "seed": 9,
  "difficulty": "normal",
  "timestamp": "2026-12-02T00:00:00.000Z",
  "message": "Vega position is not finite",
  "stack": "Error: ...",
  "craftId": "Vega",
  "gameState": { "mode": "race", "t": 1.3, "crafts": [] },
  "replay": [{ "t": 0.1, "crafts": [], "inputs": [] }],
  "recording": null
}
```

`replay` is about the last 20 seconds of sim time at 10 Hz: pose, velocity, and the input frame. `recording` is the MediaRecorder clip for that session. A match under 20 seconds is one file. The file is a real webm or mp4 (EBML header `1A 45 DF A3`, or an `ftyp` box), not a renamed JSON.

### Run it

```
npm install
npx playwright install chromium
npm test
npm run test:soak
```

`npm test` is the Node harness: physics, brain, wallet guard, matches, and injected faults. It does not need a browser.

`npm run test:soak` serves the repo and opens `ai-match.html?mzai=soak` in Chromium. It fast-forwards AI-vs-AI races and dogfights, runs the wallet demo, tries a mainnet endpoint and expects a block, then records a short race. The process exits non-zero if any failure-severity incident or page error shows up.

Reports land in `qa/ai-reports/` (gitignored):

- `soak-result.json` — winners, wallet summary, incidents
- `race-clip.webm` — the spectator recording
- `race-spectator.png` — a frame of that view
- `nan-position.json` and `fault-clip.webm` — from the fault test
- `dev-flag.png` — the title screen with `?mzai=1`

A QA job can run `npm run test:soak` on a schedule. To force a known bug, add `&fault=nan` (or `speed`, `teleport`, `floor`). That run is expected to fail the soak and still write a report.

## Tests you can run without a browser

```
npm run check
npm test
```

`check` is `node --check` on the AI scripts. The game has no compile step.

## Phase 2

On-foot fights, a quest playthrough, seeded looks, team matches of up to 12, and an AI-only bracket are in the same modules. The cheat-guide notes and the places the guide disagrees with this build are in `docs/ai-knowledge/README.md`. Yanuwn can be found by an automated run once. After that recording is stored, later AI runs skip him. Human play is unchanged.

Field sizes:

- Free-for-all: 2 to 12 pilots.
- Two teams of 6, or three teams of 4.
- Friendly fire stays off unless the match asks for it.
- At 12 pilots the brains decide less often and the spectator drops distant names.

`?mzai=melee`, `?mzai=story`, `?mzai=tournament`, and `format=teams2` or `format=teams3`.

## Gameplay feel

This suite measures the current build and compares it to the reference games. It does not change cruise speed, damage, cooldowns, stick response, or anything else G. Beezy tunes. The Low Mars build stays his.

`feel.js` is loaded only by `ai-match.html`. The title screen does not load it. With no `?mzai` flag, `boot.js` returns before it draws a panel, so the measurements are not on the hot path of a normal visit.

### How G. Beezy edits targets

Open `tests/feel/targets.json`. The file has a version. Bump `version` when a number changes.

Each mechanic has:

- `value` — the reference number, or `null` when you do not have one yet.
- `source` — `published` when a public source states the number, `estimated` when you timed it from a reference video, or `placeholder` when it is still unknown.
- `citation` — where the number came from. A placeholder should say why it is blank.
- `tolerance` — `abs` is a fixed slack (frames or milliseconds). `pct` is a fraction of the target (0.1 means 10 percent).

Leave `value` as `null` until you have a source. Do not type a guess and mark it `published`. The first version keeps Mortal Kombat 11 Scorpion standing 1 as the only published block: startup 7, active 2, recovery 17, cancel advantage 11, hit advantage +4, block advantage -2, at 60 frames per second. Dragon Ball Z Kakarot, Naruto Ultimate Ninja Storm, God of War, Call of Duty, Project Wingman, Fly Dangerous, Streak Hoverboard, Palworld, and Zelda are listed, and their numbers are placeholders. A secondary Call of Duty ADS figure and the Project Wingman wiki rates were not copied, because the patch notes do not give milliseconds and the wiki marks the unit as uncertain.

Rumble targets are dual-rumble only. A browser cannot drive DualSense adaptive triggers, and this harness does not fire rumble.

### How B. Heezy runs it and reads the report

```
npm run test:feel
```

That writes `qa/feel-reports/feel-report.json` and then checks that the file is a real comparison. The command exits 0 when the report is written and the checks pass, including when a published target does not match. A mismatch is the finding. It is not a broken test, and it is not a license to retune from this branch.

Short clips for side-by-side review:

```
npx playwright install chromium
npm run test:feel:clips
```

Or open `ai-match.html?mzai=feel&record=1`. Clips land next to the report as webm files, one per mechanic in the clip list (startup, dodge, yaw, stick response, camera lag, ADS, rumble).

Each row is one of:

- `pass` or `fail` — a published target, a measurement of that same quantity, and the tolerance.
- `needs-target` — the build was measured, or there was nothing to measure, and the reference number is still a placeholder. This is not a failure.
- `not-in-build` — this build has no such move (no cancel window, no aim-down-sights, no recoil, no rumble). The reference cell may still be a published number or a placeholder.

`performance` is a separate check. It steps a 4-ship dogfight for 180 frames and records average frame time, the slowest frame, frames slower than 32 ms, and the process heap. The heap budget is 1 GB because Low quality on a phone in the iPhone 11 class was asked to stay under that. The number is that request. It is not from a reference game, and the run is the harness process, not an iPhone 11.

`observed.swingGapFrames` is the gap between two swings while attack is held. It is printed so it can be read. It is not scored against Mortal Kombat recovery, because those are different quantities.

## Platform matrix

Every AI suite runs on five input platforms: soak, feel, playthrough, multiplayer, and the 100-player rendered view. The command is `npm run test:phone` (the same run as `npm run test:platform`). Each report has a `summary` of pass or fail per suite, and each suite row has pass or fail for glyphs, deadzone, sensitivity, rumble, camera, and quality.

The five platforms:

| Platform | Browser | Input | Quality |
| --- | --- | --- | --- |
| iPhone 11 Pro Max | WebKit emulation, portrait and landscape, devicePixelRatio 3 | On-screen touch stick and fire. No keys. | Low. Heap budget 1 GB when the browser exposes a heap. |
| PC | Desktop Chromium | Keyboard and mouse. | High. Ultra is not a graphics style in this build. |
| Xbox | Desktop Chromium | Virtual gamepad, `mapping: "standard"`, id with vendor `045e`. | High. |
| PlayStation | Desktop Chromium | Virtual gamepad, `mapping: "standard"`, id with vendor `054c` and DualSense. | High. |
| Xaman xApp | iOS WebKit, a Xaman user agent, `xAppToken` and `xAppStyle` launch params, iPhone 11 Pro Max viewport | On-screen touch inside the xApp safe area. | Low and High, both measured. Ultra stays excluded. The game's quality default is not changed. |

Pixel 5 Android emulation still runs, as a secondary profile. It is not one of the five.

A virtual gamepad replaces `navigator.getGamepads`. Xbox buttons are A B X Y, LB RB LT RT, View, and Menu. PlayStation buttons are Cross, Circle, Square, Triangle, L1 R1 L2 R2, Create, and Options. Those names and the indices 0 through 15 are the remap steps in `mz-pad-ps.js`. Prompts and the training line use the same glyph table as `game.js` (`Mm`): Xbox letters, or PlayStation Cross, Circle, Square, Triangle, L2, Create, and Options. The phone HUD keeps the on-screen letters A X B Y LT RT, which is what the touch buttons in the client show.

The stick deadzone checked on the pads is the game's radial curve, `XH = 0.16` in `Vq`. A stick inside that radius reads as zero. Mouse and look sensitivity is the 0.3 to 3 slider, default 1, with the Gaming PC preset on the desktop and the Touch preset on the phone. The pads do not have a second sensitivity slider. Past the deadzone, stick magnitude is rescaled toward full deflection. Rumble is `vibrationActuator.playEffect("dual-rumble")` with both `weakMagnitude` and `strongMagnitude`. Keyboard and touch rows mark rumble not-applicable. Adaptive triggers are not part of this check. Camera feel is the chase ease (rate 5): 200 ms to close 63 percent of an offset, plus a look response for the mouse or the right stick.

Failures use the same incident shape as the soak harness. Each project writes `qa/platform-<profile>.json`.

The safe insets in that emulation are the test container's own insets, 47 px on top and 34 px on the bottom. They are not a number published by Xaman. Controls have to sit inside that box.

The Xaman column is a mocked xApp WebView. It installs `xumm.xapp` and `ReactNativeWebView` with the commands the game already posts: `ready`, `close`, `openSignRequest`, plus payload resolved, payload rejected, and the theme from `xAppStyle`. The AI playthrough runs on the touch controls. The wallet rows are sign-in, payment, a trust line, an Ursa Exchange offer, an NFT mint, a separate land NFT, a separate house NFT, and an escrow. Each sign request is built like the game's ledger helpers and has to pass the Testnet guard. A mainnet endpoint is refused before `openSignRequest`. The Ursa Exchange screen itself is a practice swap and does not submit. The launch token is only checked for presence. It is not stored in the report.

On the iPhone 11 profile the Xaman column runs every suite twice, once at Low (854×480) and once at High (1280×720). Those sizes come from the harness query for that run. Nothing writes the game's graphics default. Ultra is not loaded on either run. Each quality reports fps, frames slower than 32 ms, the slowest frame, peak heap when the browser exposes one, and whether the page crashed or reloaded. The 1 GB line is the budget for both. WebKit emulation often does not expose a JS heap. When it does not, the verdict leaves High as not established and does not call it a fit. A real iPhone 11 in Xaman is still required for that call.

Real Xaman signing cannot be automated. It needs the user's phone and an approval in the Xaman app. This mock does not submit a payload and does not move funds. A real-device check in Xaman is still needed.

This is emulation, and the gamepads and the xApp SDK are virtual. They are not a physical iPhone, a physical Xbox controller, a physical PlayStation controller, or the Xaman app on a phone. A spot check on the real hardware is still recommended. The report text says that, and so does this section.

The multiplayer row is the local AI dogfight. It does not open the live Supabase socket. The 100-player row draws 100 markers and moves them from that platform's input. It does not raise the game's shard cap. WebKit does not expose `performance.memory`, so an iPhone row says `memoryStatus: "not-exposed"` unless a heap was actually readable. A measured iPhone heap over 1 GB fails.

## Multiplayer

This client already has three multiplayer modes. The harness plays those. It does not add a fourth.

- **Online.** `d2.setMode("online")`. Poses, chat, squads, voice, pets, and respawn go through the game's realtime client.
- **Split-screen.** `d2.setMode("split")`. A second body, a second camera, and a second HUD share one machine. Player 2 uses a second controller or a second keyboard.
- **Co-op.** A nearby room whose kind is `coop` (`nearBegin`, `nearJoin`). Battle is the versus kind of that same room, not another mode.

The game's online mode dials its Supabase project. The local room does not open that socket and does not write a presence there. `npm run test:multi` runs two AI clients in one process on a local room. They exchange the pose packet the game already sends: position, facing, ship or foot, health, the ko flag, and the pet id and level when a pet is out. `npm run test:multi:clients` opens two browser contexts against that same local room. The browser probe then opens `index.html` with Supabase, CoinGecko, and XRPL calls stubbed, so those hosts are not contacted. It calls `d2.splitStart` and `d2.p2Input` and checks that player 1's keys, steer, and position do not take player 2's input.

That probe does not play a full online match through `game.js`. Covering the real multiplayer end to end would boot two clients past the title, stub the Supabase channel with a local stand-in, and drive join, pose, chat, squad, and disconnect through `d2.setMode("online")` and the game's own sender, then step a live split-screen match after `splitStart`. This suite does not do that.

A failure uses the same bug report as a single-player soak. Each incident has the mode, a device profile (the iPhone 11 Low budget), repro steps, a replay, and, from the browser run, a clip. G. Beezy fixes the game. B. Heezy reads `qa/multi-reports/multi-report.json` and triages the incidents.

```
npm run test:multi
npm run test:multi:clients
```

`test:multi` exits non-zero when a real incident is filed. `play()` watches a normal pose step, and a desync or a NaN pose from that watch fails the run. One scripted desync is stored under `pipelineSample` so the report shape is visible. That sample is not a live bug. A client that never pulls cannot grow its inbox past 256 messages.

These are in the client and are not driven from this suite, because they are not room functions and the Web3 screens stay untouched:

- The phone menu.
- The practice DEX.
- The live wallet connect button. The room can show a TestXRP chip. The harness runs the in-memory Testnet payment and swap instead, and it does not broadcast.

Ring races and weapon ids are not in the online pose packet. The report marks them `not-in-mode` instead of inventing them. Split-screen has no chat, squad, or network sync, because both players are on one machine.

### Load ramp

`npm run test:load` ramps one local room through 10, 25, 50, and 100 clients. Four of them are rendered observers. The rest are headless and only exchange the pose packet. `npm run test:load:view` opens four browser views of a 25-player session, which is still inside one ledger.

The client's own gates, read from `game.js` and not changed here:

- One ledger shard holds 30 players (`pe`). A full shard is left and the next of 200 shards (`Ke`) is opened. Different shards do not share poses.
- A nearby co-op room holds 4.
- The realtime client is created with `eventsPerSecond` 30. A moving client sends a pose about every 45 ms, which is under that send cap.

The local room can carry the fan-out. That does not mean one game session can. Fifty players are two shards. One hundred are four. A nearby room is full before the first rung. One shared session of 100 would need the 30-player gate raised and a fan-out this client does not have. This suite does not build that.

B. Heezy reads `qa/load-reports/load-report.json`. A dropped pose or a desync is an incident in the same bug report. Crossing the ledger cap is a finding in `gameSession`, not a retune.

## Roadmap

Not in this phase, because each one needs its own sense of the world and the world still has a single avatar:

- Swimming, deep diving, and swim races (foot and water state, one body).
- Hoverboard races (the board step is separate from the ship step, and it is still one rider).
- A second, network-backed split-screen. The 2P match in this client is local.
- Battle royale.
- Melee 1v1 against guardians (the fight state is one bear).
- Live testnet broadcast of the bot payment and swap, using `guardedClientFactory` and faucet-funded AI seeds. The guard is already the gate. This demo ledger does not submit.
- Land NFT plotting and home building. Those are edit tools, not a pilot loop.

The owner still chooses whether a live faucet broadcast is worth doing, and which of those modes should be the next integrator port.
