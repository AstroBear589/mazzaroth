const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const xapp = require("../../mz-ai/xapp.js");

const root = path.join(__dirname, "..", "..");
const game = fs.readFileSync(path.join(root, "game.js"), "utf8");
const review = fs.readFileSync(path.join(root, "mz-xapp-review.js"), "utf8");

test("xApp wallet flows stay on testnet and never open mainnet", function () {
  const report = xapp.runFlows({ seed: 11 });
  const ids = report.flows.map(function (row) { return row.id; });
  assert.deepEqual(ids, ["sign-in", "sign-in-mainnet", "payment", "trustline", "dex-swap", "nft-mint", "land-nft", "house-nft", "escrow", "payload-rejected"]);
  report.flows.forEach(function (row) {
    assert.equal(row.status, "pass", row.id);
    if (row.id === "sign-in-mainnet") {
      assert.equal(row.opened, false);
      assert.equal(row.accountSet, false);
    }
  });
  assert.equal(report.mainnetOpened, false);
  assert.equal(report.seedStored, false);
  assert.equal(JSON.stringify(report).indexOf("sAI-TESTNET-"), -1);
  const rejected = report.flows.find(function (row) { return row.id === "payload-rejected"; });
  assert.equal(rejected.settled, "rejected");
  assert.equal(rejected.moved, false);
  const land = report.flows.find(function (row) { return row.id === "land-nft"; });
  const house = report.flows.find(function (row) { return row.id === "house-nft"; });
  assert.equal(land.type, "NFTokenMint");
  assert.equal(house.type, "NFTokenMint");
  assert.notEqual(land, house);
});

test("the game builds the same ledger types and refuses a non-testnet xApp sign", function () {
  assert.match(game, /TransactionType:"TrustSet"/);
  assert.match(game, /TransactionType:"EscrowCreate"/);
  assert.match(game, /TransactionType:"NFTokenMint"/);
  assert.match(game, /TransactionType:"OfferCreate"/);
  assert.match(game, /land NFT and the house NFT stay separate/);
  assert.match(game, /Galaxy mainnet minting is not in this build/);
  assert.match(game, /Vl\.ultra=\{/);
  assert.match(review, /reason: "testnet-only"/);
  assert.match(review, /openSignRequest/);
  assert.ok(xapp.NOTE.indexOf("phone") > 0);
  assert.ok(xapp.NOTE.indexOf("approval") > 0);
});
