const test = require("node:test");
const assert = require("node:assert/strict");
const Guard = require("../../mz-ai/guard.js");
const Wallet = require("../../mz-ai/wallet-demo.js");

const TX = { TransactionType: "Payment", Account: "rAI", Destination: "rAI2", Amount: "10", NetworkID: 1 };

function wallet(over) {
  return Object.assign({
    role: "ai",
    network: "testnet",
    mainnetSigning: false,
    address: "rAItestaddress00000001",
    seed: Guard.SEED_PREFIX + "abcdef0123456789"
  }, over || {});
}

test("mainnet urls, devnet, lookalikes, and bad network ids are refused before any blob", () => {
  Guard.resetJournal();
  const blocked = [
    ["wss://s1.ripple.com", 0],
    ["wss://s2.ripple.com", 0],
    ["wss://xrplcluster.com", 0],
    ["wss://xrpl.ws", 0],
    ["wss://s.devnet.rippletest.net:51233", 2],
    ["https://s.altnet.rippletest.net:51234", 0],
    [Guard.CANONICAL, 2],
    [Guard.CANONICAL, "1"],
    [Guard.CANONICAL, undefined],
    ["http://s.altnet.rippletest.net:51234", 1],
    ["wss://s.altnet.rippletest.net.evil.example:51233", 1],
    ["https://user:pass@s.altnet.rippletest.net:51234", 1],
    ["wss://evil.example/?next=wss://s.altnet.rippletest.net:51233", 1]
  ];
  for (const [endpoint, networkId] of blocked) {
    const verdict = Guard.evaluate({ kind: "sign", endpoint: endpoint, networkId: networkId, wallet: wallet(), tx: TX });
    assert.equal(verdict.ok, false, endpoint + " " + networkId);
    assert.throws(() => Guard.sign(TX, wallet(), endpoint, networkId), (e) => e.code === "MZ_AI_WALLET_BLOCKED");
  }
  assert.equal(Guard.recent().some((row) => row.verdict.ok), false);
});

test("a testnet endpoint and network id 1 can sign, and the blob is marked testnet", () => {
  Guard.resetJournal();
  const signed = Guard.sign(TX, wallet(), Guard.CANONICAL, 1);
  assert.equal(signed.networkId, 1);
  assert.equal(signed.testnet, true);
  assert.ok(signed.tx_blob.indexOf("TESTNET:") === 0);
  assert.equal(Guard.isAllowlisted("https://faucet.altnet.rippletest.net/accounts"), true);
  assert.equal(Guard.isAllowlisted("wss://testnet.xrpl-labs.com"), true);
});

test("AI wallets cannot carry mainnet signing, a user seed, or a non-AI seed", () => {
  assert.equal(Guard.evaluate({ kind: "sign", endpoint: Guard.CANONICAL, networkId: 1, wallet: wallet({ mainnetSigning: true }), tx: TX }).reason, "mainnet-signing-enabled");
  assert.equal(Guard.evaluate({ kind: "sign", endpoint: Guard.CANONICAL, networkId: 1, wallet: wallet({ seed: "sEdMainnetFamilySeed" }), tx: TX }).reason, "seed-not-ai-testnet");
  assert.equal(Guard.evaluate({ kind: "sign", endpoint: Guard.CANONICAL, networkId: 1, wallet: wallet({ role: "player" }), tx: TX }).reason, "wallet-not-ai");
  assert.equal(Guard.evaluate({ kind: "sign", endpoint: Guard.CANONICAL, networkId: 1, wallet: wallet({ network: "mainnet" }), tx: TX }).reason, "wallet-not-testnet");
  const mine = wallet();
  Guard.configure({ userSeed: () => mine.seed });
  assert.throws(() => Guard.sign(TX, mine, Guard.CANONICAL, 1), (e) => e.code === "MZ_AI_WALLET_BLOCKED" && e.verdict.reason === "user-seed-refused");
  Guard.configure({ userSeed: () => "" });
  const txNet = Object.assign({}, TX, { NetworkID: 0 });
  assert.equal(Guard.evaluate({ kind: "sign", endpoint: Guard.CANONICAL, networkId: 1, wallet: wallet(), tx: txNet }).reason, "tx-network");
});

test("bot payment and swap move test balances, and a mainnet attempt moves nothing", () => {
  const demo = Wallet.createDemo({ seed: 11 });
  demo.fund();
  const before = JSON.parse(JSON.stringify(demo.report().balances));
  assert.throws(() => demo.pay({ endpoint: "wss://s1.ripple.com", networkId: 0 }), (e) => e.code === "MZ_AI_WALLET_BLOCKED");
  assert.throws(() => demo.swap({ endpoint: "wss://xrplcluster.com", networkId: 0 }), (e) => e.code === "MZ_AI_WALLET_BLOCKED");
  assert.deepEqual(demo.report().balances, before);
  const paid = demo.pay();
  const swapped = demo.swap();
  assert.equal(paid.label, "TESTNET");
  assert.equal(paid.networkId, 1);
  assert.equal(swapped.kind, "swap");
  assert.match(swapped.received, /RLUSD/);
  const report = demo.report();
  assert.equal(JSON.stringify(report).includes(Guard.SEED_PREFIX), false);
  const a = report.wallets[0].address;
  const b = report.wallets[1].address;
  assert.ok(report.balances[b].TestXRP > report.balances[a].TestXRP);
  assert.ok(report.balances[a].RLUSD > 0);
  assert.ok(report.balances[a].SDT < 500);
});

test("faucet flags do not admit a classic seed, and wipe zeros the session buffer", () => {
  const address = "rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh";
  const forged = {
    role: "ai",
    network: "testnet",
    mainnetSigning: false,
    address: address,
    seed: "snoPBrXtMeMyMHUVTgbuqAfg1SUTb",
    faucet: true,
    fundedBy: Guard.FAUCET_ORIGIN
  };
  assert.equal(Guard.evaluate({ kind: "sign", endpoint: Guard.CANONICAL, networkId: 1, wallet: forged, tx: TX }).reason, "seed-not-from-faucet-session");
  const body = {
    account: { classicAddress: address, secret: "sTESTNETSESSIONONLY01" },
    seed: "sTESTNETSESSIONONLY01"
  };
  const live = Wallet.ingestFaucetResponse(body);
  assert.equal(body.seed, "");
  assert.equal(body.account.secret, "");
  assert.equal(live.seed, undefined);
  assert.equal(Guard.sessionLive(live.seedHandle), true);
  const signed = Guard.sign(TX, live, Guard.CANONICAL, 1);
  assert.equal(signed.testnet, true);
  assert.equal(JSON.stringify(Guard.recent()).includes("sTESTNETSESSIONONLY01"), false);
  const again = Wallet.ingestFaucetResponse({
    account: { classicAddress: address, secret: "sTESTNETSESSIONONLY02" },
    seed: "sTESTNETSESSIONONLY02"
  });
  assert.equal(Guard.wipeSessionSeed(again.seedHandle), true);
  assert.equal(Guard.sessionLive(again.seedHandle), false);
  const handle = live.seedHandle;
  Wallet.wipe(live);
  assert.equal(live.seed, "");
  assert.equal(live.seedHandle, "");
  assert.equal(Guard.sessionLive(handle), false);
  assert.equal(Guard.evaluate({
    kind: "sign",
    endpoint: Guard.CANONICAL,
    networkId: 1,
    wallet: { role: "ai", network: "testnet", mainnetSigning: false, address: address, faucet: true, fundedBy: Guard.FAUCET_ORIGIN, seedHandle: handle, seed: "" },
    tx: TX
  }).reason, "seed-not-from-faucet-session");
});

test("a browser call does not touch the faucet until arm and confirm", async () => {
  global.document = {};
  let fetched = false;
  const fetch = () => { fetched = true; return Promise.resolve({ ok: true, json: () => Promise.resolve({}) }); };
  const xrpl = { Client: function () { fetched = true; }, Wallet: {} };
  try {
    await assert.rejects(() => Wallet.runLive({ fetch: fetch, xrpl: xrpl }), (e) => e.code === "MZ_AI_WALLET_UNCONFIRMED");
    await assert.rejects(() => Wallet.runLive({ confirmed: true, fetch: fetch, xrpl: xrpl }), (e) => e.code === "MZ_AI_WALLET_UNCONFIRMED");
    assert.equal(fetched, false);
    Wallet.arm();
    await assert.rejects(() => Wallet.runLive({
      confirmed: true,
      endpoint: "wss://s1.ripple.com",
      networkId: 0,
      fetch: fetch,
      xrpl: xrpl
    }), (e) => e.code === "MZ_AI_WALLET_BLOCKED");
    assert.equal(fetched, false);
  } finally {
    delete global.document;
  }
});

test("a live broadcast refuses mainnet before the faucet or a submit", async () => {
  let fetched = false;
  let constructed = false;
  await assert.rejects(() => Wallet.runLive({
    endpoint: "wss://s1.ripple.com",
    networkId: 0,
    fetch: () => { fetched = true; return Promise.resolve({ ok: true, json: () => Promise.resolve({}) }); },
    xrpl: { Client: function () { constructed = true; }, Wallet: { fromSeed: function () { constructed = true; } } }
  }), (e) => e.code === "MZ_AI_WALLET_BLOCKED");
  await assert.rejects(() => Wallet.runLive({
    endpoint: "wss://s2.ripple.com",
    networkId: 1,
    fetch: () => { fetched = true; return Promise.resolve({ ok: true, json: () => Promise.resolve({}) }); },
    xrpl: { Client: function () { constructed = true; }, Wallet: {} }
  }), (e) => e.code === "MZ_AI_WALLET_BLOCKED");
  await assert.rejects(() => Wallet.runLive({
    endpoint: Guard.CANONICAL,
    networkId: "1",
    fetch: () => { fetched = true; return Promise.resolve({ ok: true, json: () => Promise.resolve({}) }); },
    xrpl: { Client: function () { constructed = true; }, Wallet: {} }
  }), (e) => e.code === "MZ_AI_WALLET_BLOCKED");
  assert.equal(fetched, false);
  assert.equal(constructed, false);
  const leaked = JSON.stringify(Guard.recent());
  assert.equal(leaked.includes("secret"), false);
  assert.equal(leaked.includes("sEd"), false);
});

test("a client factory refuses mainnet and a testnet server that reports another network id", async () => {
  function Fake(url) {
    this.url = url;
    this._nid = 1;
    this.submitted = false;
    this.connected = false;
  }
  Fake.prototype.connect = async function () { this.connected = true; };
  Fake.prototype.disconnect = function () { this.connected = false; };
  Fake.prototype.request = async function () { return { result: { info: { network_id: this._nid } } }; };
  Fake.prototype.submitAndWait = async function () { this.submitted = true; return { result: { hash: "X" } }; };
  const factory = Guard.guardedClientFactory({ Client: Fake });
  assert.throws(() => factory("wss://xrplcluster.com"), (e) => e.code === "MZ_AI_WALLET_BLOCKED");
  const bad = factory(Guard.CANONICAL);
  bad._nid = 0;
  await assert.rejects(bad.connect(), (e) => e.code === "MZ_AI_WALLET_BLOCKED");
  assert.equal(bad.submitted, false);
  const ok = factory("https://testnet.xrpl-labs.com");
  await ok.connect();
  assert.equal(ok.__mzAiNetworkId, 1);
  await assert.rejects(factory(Guard.CANONICAL).submitAndWait("deadbeef"), (e) => e.code === "MZ_AI_WALLET_BLOCKED");
});

test("a failed socket keeps the close code and drops a seed", () => {
  const detail = Wallet.failureDetail(
    { name: "NotConnectedError", message: "Connection failed. " + Guard.SEED_PREFIX + "abcdef0123456789" },
    { violations: [{ directive: "connect-src", blocked: "wss://s1.ripple.com" }], sockets: [{ url: Guard.CANONICAL, error: true, closeCode: 1006, reason: "" }] },
    Guard.CANONICAL
  );
  assert.equal(detail.name, "NotConnectedError");
  assert.equal(detail.message, "redacted");
  assert.equal(detail.endpoint, Guard.CANONICAL);
  assert.equal(detail.sockets[0].closeCode, 1006);
  assert.equal(detail.violations[0].blocked, "wss://s1.ripple.com");
  const plain = Wallet.failureDetail(
    { name: "NotConnectedError", message: "Connection failed." },
    { sockets: [{ url: Guard.CANONICAL, error: true, closeCode: 1006, reason: "" }] },
    Guard.CANONICAL
  );
  assert.equal(plain.message, "Connection failed. close 1006");
});
