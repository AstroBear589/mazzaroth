const test = require("node:test");
const assert = require("node:assert/strict");
const { createMatch } = require("../../mz-ai/match.js");

function kinds(result) {
  return result.incidents.map((i) => i.kind);
}

test("injected faults become structured reports with a replay and no second copy of the same fault", () => {
  for (const fault of ["nan", "speed", "teleport", "floor"]) {
    const result = createMatch({ mode: "race", seed: 9, difficulty: "normal", bots: 3, rings: 6, fault: fault, maxTime: 8 }).run(8);
    assert.equal(result.ok, false, fault);
    assert.ok(result.incidents.length >= 1, fault);
    const inc = result.incidents[0];
    assert.equal(inc.mode, "race");
    assert.equal(inc.seed, 9);
    assert.equal(inc.difficulty, "normal");
    assert.ok(inc.timestamp);
    assert.ok(inc.stack && inc.stack.length > 10);
    assert.ok(inc.gameState && inc.gameState.crafts);
    assert.ok(inc.replay.length >= 5, fault + " replay " + inc.replay.length);
    const same = result.incidents.filter((row) => row.kind === inc.kind && row.craftId === inc.craftId);
    assert.equal(same.length, 1);
  }
  assert.ok(kinds(createMatch({ mode: "race", seed: 9, difficulty: "normal", bots: 3, rings: 6, fault: "nan", maxTime: 6 }).run(6)).includes("nan-position"));
  assert.ok(kinds(createMatch({ mode: "race", seed: 9, difficulty: "normal", bots: 3, rings: 6, fault: "speed", maxTime: 6 }).run(6)).includes("impossible-speed"));
  assert.ok(kinds(createMatch({ mode: "race", seed: 9, difficulty: "normal", bots: 3, rings: 6, fault: "floor", maxTime: 6 }).run(6)).includes("fell-through-terrain"));
});

test("a mainnet wallet receipt is a guard violation", () => {
  const { createHarness } = require("../../mz-ai/harness.js");
  const h = createHarness({ mode: "wallet", seed: 1, difficulty: "n/a" });
  h.auditReceipt({ ok: true, networkId: 0, endpoint: "wss://s1.ripple.com", label: "MAINNET", mainnetSigning: true, kind: "payment" });
  assert.equal(h.ok(), false);
  assert.equal(h.failures()[0].kind, "wallet-guard-violation");
  const clean = createHarness({ mode: "wallet", seed: 1, difficulty: "n/a" });
  clean.auditReceipt({
    ok: true, networkId: 1, endpoint: "wss://s.altnet.rippletest.net:51233", label: "TESTNET", mainnetSigning: false, kind: "payment"
  });
  assert.equal(clean.ok(), true);
});
