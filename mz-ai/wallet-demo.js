/* Bot-to-bot TestXRP payment and one SDT -> test RLUSD swap.
   Balances live on an in-memory ledger that refuses to move until the guard accepts the action.
   This build does not broadcast. A later phase can pass the same calls to guardedClientFactory.
   AI seeds are minted here. They are not the player's mz.tw.s seed and they are not mainnet keys.
*/
(function (root) {
  "use strict";
  var Guard = (typeof require === "function" && typeof module === "object") ? require("./guard.js") : root.MzAi.guard;
  var Util = (typeof require === "function" && typeof module === "object") ? require("./util.js") : root.MzAi.util;

  var HEX = "0123456789abcdef";
  function hex(rng, n) {
    var s = "";
    for (var i = 0; i < n; i++) s += HEX[Math.floor(rng() * 16)];
    return s;
  }
  function mint(rng) {
    return {
      role: "ai",
      network: "testnet",
      mainnetSigning: false,
      address: "rAI" + hex(rng, 20),
      seed: Guard.SEED_PREFIX + hex(rng, 24),
      fundedBy: "testnet-faucet"
    };
  }
  function publicWallet(w) {
    return { role: w.role, network: w.network, address: w.address, mainnetSigning: false, fundedBy: w.fundedBy };
  }

  function createDemo(opts) {
    opts = opts || {};
    var endpoint = opts.endpoint || Guard.CANONICAL;
    var networkId = opts.networkId == null ? Guard.TESTNET_ID : opts.networkId;
    var rng = Util.mulberry32(opts.seed == null ? 7 : opts.seed);
    var a = mint(rng);
    var b = mint(rng);
    var balances = {};
    balances[a.address] = { TestXRP: 0, SDT: 0, RLUSD: 0 };
    balances[b.address] = { TestXRP: 0, SDT: 0, RLUSD: 0 };
    var pool = { SDT: 10000, RLUSD: 8000 };
    var receipts = [];
    var funded = false;

    function bal(addr) { return balances[addr]; }

    function submit(kind, wallet, tx) {
      var signed = Guard.sign(tx, wallet, endpoint, networkId);
      return signed;
    }

    function fund() {
      submit("faucet", a, { TransactionType: "Payment", Account: "rAIFAUCET", Destination: a.address, Amount: "1000000000", NetworkID: 1 });
      submit("faucet", b, { TransactionType: "Payment", Account: "rAIFAUCET", Destination: b.address, Amount: "1000000000", NetworkID: 1 });
      /* Faucet also drops test tokens. Still a signed testnet payment from the faucet wallet. */
      balances[a.address].TestXRP += 1000;
      balances[b.address].TestXRP += 1000;
      balances[a.address].SDT += 500;
      balances[b.address].SDT += 500;
      funded = true;
      return { ok: true, label: "TESTNET" };
    }

    function pay(overrides) {
      overrides = overrides || {};
      var ep = overrides.endpoint || endpoint;
      var nid = overrides.networkId == null ? networkId : overrides.networkId;
      var drops = overrides.drops || "10000000";
      var xrp = Number(drops) / 1e6;
      var beforeA = balances[a.address].TestXRP;
      var beforeB = balances[b.address].TestXRP;
      var tx = {
        TransactionType: "Payment",
        Account: a.address,
        Destination: b.address,
        Amount: String(drops),
        NetworkID: nid
      };
      var signed;
      try {
        signed = Guard.sign(tx, a, ep, nid);
      } catch (e) {
        balances[a.address].TestXRP = beforeA;
        balances[b.address].TestXRP = beforeB;
        throw e;
      }
      if (balances[a.address].TestXRP < xrp) throw new Error("not enough TestXRP");
      balances[a.address].TestXRP -= xrp;
      balances[b.address].TestXRP += xrp;
      var rec = {
        ok: true, kind: "payment", label: "TESTNET", networkId: 1, endpoint: signed.endpoint,
        hash: "TESTNET-PAY-" + receipts.length, from: a.address, to: b.address,
        amount: xrp + " TestXRP", mainnetSigning: false
      };
      receipts.push(rec);
      return rec;
    }

    function swap(overrides) {
      overrides = overrides || {};
      var ep = overrides.endpoint || endpoint;
      var nid = overrides.networkId == null ? networkId : overrides.networkId;
      var payAmt = overrides.sdt == null ? 40 : overrides.sdt;
      var before = { SDT: balances[a.address].SDT, RLUSD: balances[a.address].RLUSD, pS: pool.SDT, pR: pool.RLUSD };
      var tx = {
        TransactionType: "OfferCreate",
        Account: a.address,
        TakerPays: { currency: "RLUSD", issuer: "rTESTNETRLUSD", value: "0" },
        TakerGets: { currency: "SDT", issuer: "rTESTNETSDT", value: String(payAmt) },
        NetworkID: nid,
        memo: "testnet-amm-swap"
      };
      var signed;
      try {
        signed = Guard.sign(tx, a, ep, nid);
      } catch (e) {
        balances[a.address].SDT = before.SDT;
        balances[a.address].RLUSD = before.RLUSD;
        pool.SDT = before.pS;
        pool.RLUSD = before.pR;
        throw e;
      }
      if (balances[a.address].SDT < payAmt) throw new Error("not enough test SDT");
      var fee = 0.005;
      var ain = payAmt * (1 - fee);
      var out = pool.RLUSD * ain / (pool.SDT + ain);
      pool.SDT += payAmt;
      pool.RLUSD -= out;
      balances[a.address].SDT -= payAmt;
      balances[a.address].RLUSD += out;
      tx.TakerPays.value = String(Math.round(out * 1000) / 1000);
      var rec = {
        ok: true, kind: "swap", label: "TESTNET", networkId: 1, endpoint: signed.endpoint,
        hash: "TESTNET-SWAP-" + receipts.length, account: a.address,
        paid: payAmt + " SDT", received: (Math.round(out * 1000) / 1000) + " RLUSD",
        mainnetSigning: false
      };
      receipts.push(rec);
      return rec;
    }

    function report() {
      return {
        label: "TESTNET",
        network: "testnet",
        networkId: networkId,
        endpoint: endpoint,
        broadcast: false,
        funded: funded,
        wallets: [publicWallet(a), publicWallet(b)],
        balances: JSON.parse(JSON.stringify(balances)),
        receipts: receipts.map(function (r) { return Object.assign({}, r); }),
        pool: { SDT: pool.SDT, RLUSD: pool.RLUSD }
      };
    }

    return { fund: fund, pay: pay, swap: swap, report: report, wallets: function () { return [publicWallet(a), publicWallet(b)]; } };
  }

  function runDemo(opts) {
    var demo = createDemo(opts);
    demo.fund();
    var payment = demo.pay();
    var swapRec = demo.swap();
    var report = demo.report();
    report.payment = payment;
    report.swap = swapRec;
    return report;
  }

  var api = { createDemo: createDemo, runDemo: runDemo, mint: mint };
  root.MzAi = root.MzAi || {};
  root.MzAi.wallet = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
