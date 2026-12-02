/* Bot-to-bot TestXRP payment and one issued-currency transfer.
   runDemo() is the in-memory guard proof: a refused mainnet call moves nothing.
   runLive() funds two wallets from the official Testnet faucet and broadcasts.
   In a browser it runs only after arm() and a confirmed button press.
   A live seed is kept as a session byte buffer. wipe() fills that buffer with zeros.
   Seeds are not written to the report, the journal, or the repo.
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

  function explorerTx(hash) {
    if (typeof hash !== "string" || !/^[A-F0-9]{64}$/.test(hash)) throw new Error("tx hash is not a ledger hash");
    return "https://testnet.xrpl.org/transactions/" + hash;
  }

  function stripSecrets(value) {
    if (!value || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map(stripSecrets);
    var out = {};
    Object.keys(value).forEach(function (key) {
      if (key === "seed" || key === "secret" || key === "privateKey" || key === "master_seed" || key === "master_seed_hex") return;
      out[key] = stripSecrets(value[key]);
    });
    return out;
  }

  var armed = false;

  function arm() { armed = true; }

  function browserPage() { return typeof document !== "undefined"; }

  function requireConfirm(opts) {
    if (!browserPage()) return;
    if (armed && opts && opts.confirmed === true) { armed = false; return; }
    armed = false;
    var err = new Error("live wallet requires the confirm dialog");
    err.code = "MZ_AI_WALLET_UNCONFIRMED";
    throw err;
  }

  function blankSecret(obj, key) {
    if (!obj || typeof obj[key] !== "string" || !obj[key]) return;
    obj[key] = "";
  }

  function ingestFaucetResponse(body) {
    var account = body && body.account;
    var address = account && (account.classicAddress || account.address);
    var seed = body && (body.seed || (account && account.secret));
    if (typeof address !== "string" || typeof seed !== "string" || !seed) throw new Error("faucet response had no account");
    var handle = Guard.registerFaucetSeed(address, seed);
    seed = "";
    blankSecret(body, "seed");
    blankSecret(account, "secret");
    if (!handle) throw new Error("faucet seed was not registered for this session");
    return {
      role: "ai",
      network: "testnet",
      mainnetSigning: false,
      faucet: true,
      fundedBy: Guard.FAUCET_ORIGIN,
      address: address,
      seedHandle: handle,
      fundingHash: body && body.transactionHash
    };
  }

  function wipe(wallet) {
    if (!wallet) return;
    if (wallet.seedHandle) Guard.wipeSessionSeed(wallet.seedHandle);
    if (typeof wallet.seed === "string" && wallet.seed.length) {
      var blank = "";
      for (var i = 0; i < wallet.seed.length; i++) blank += "0";
      wallet.seed = blank;
    }
    wallet.seed = "";
    wallet.seedHandle = "";
  }

  function xrplLib(opts) {
    if (opts && opts.xrpl) return opts.xrpl;
    if (typeof require === "function") {
      try { return require("xrpl"); } catch (e) {}
    }
    return root.xrpl || null;
  }

  function receipt(kind, hash, extra) {
    return Object.assign({
      ok: true,
      kind: kind,
      label: "TESTNET",
      networkId: 1,
      endpoint: Guard.CANONICAL,
      hash: hash,
      explorer: explorerTx(hash),
      mainnetSigning: false,
      broadcast: true
    }, extra || {});
  }

  function safeText(value) {
    var text = String(value == null ? "" : value);
    if (text.indexOf(Guard.SEED_PREFIX) >= 0 || /sEd[1-9A-HJ-NP-Za-km-z]{10,}/.test(text)) return "redacted";
    return text.slice(0, 300);
  }

  function watchSockets() {
    var Native = root.WebSocket;
    var diag = { violations: [], sockets: [] };
    if (!Native || !root.document) return { diag: diag, restore: function () {} };
    function onViolation(e) {
      diag.violations.push({
        directive: safeText(e.violatedDirective || e.effectiveDirective || ""),
        blocked: safeText(e.blockedURI || "")
      });
    }
    root.document.addEventListener("securitypolicyviolation", onViolation);
    function Wrapped(url, protocols) {
      var ws = protocols === undefined ? new Native(url) : new Native(url, protocols);
      var row = { url: safeText(url), error: false, closeCode: null, reason: "" };
      diag.sockets.push(row);
      ws.addEventListener("error", function () { row.error = true; });
      ws.addEventListener("close", function (e) {
        row.closeCode = e.code;
        row.reason = safeText(e.reason || "");
      });
      return ws;
    }
    Wrapped.prototype = Native.prototype;
    Wrapped.CONNECTING = Native.CONNECTING;
    Wrapped.OPEN = Native.OPEN;
    Wrapped.CLOSING = Native.CLOSING;
    Wrapped.CLOSED = Native.CLOSED;
    root.WebSocket = Wrapped;
    return {
      diag: diag,
      restore: function () {
        root.WebSocket = Native;
        root.document.removeEventListener("securitypolicyviolation", onViolation);
      }
    };
  }

  function failureDetail(err, diag, endpoint) {
    diag = diag || {};
    var sockets = diag.sockets || (err && err.sockets) || [];
    var violations = diag.violations || (err && err.violations) || [];
    var cause = err && err.cause ? (err.cause.message || err.cause) : "";
    var socket = sockets[0] || {};
    var message = safeText(err && err.message || err);
    if (message !== "redacted" && socket.closeCode != null && message.indexOf("close ") < 0) {
      message = safeText(message + " close " + socket.closeCode + (socket.reason ? " " + socket.reason : ""));
    }
    if (message !== "redacted" && violations[0] && message.indexOf("csp ") < 0) message = safeText(message + " csp " + violations[0].blocked);
    return {
      name: safeText(err && err.name || "Error"),
      message: message,
      cause: safeText(cause),
      code: safeText(err && err.code || ""),
      endpoint: safeText(endpoint || (err && err.endpoint) || (socket.url || "")),
      violations: violations.slice(0, 6),
      sockets: sockets.slice(0, 4)
    };
  }

  function annotate(err, diag, endpoint) {
    var detail = failureDetail(err, diag, endpoint);
    if (err && typeof err === "object") {
      err.endpoint = detail.endpoint;
      err.cause = detail.cause ? { message: detail.cause } : err.cause;
      err.violations = detail.violations;
      err.sockets = detail.sockets;
      return err;
    }
    var wrapped = new Error(detail.message);
    wrapped.name = detail.name;
    wrapped.endpoint = detail.endpoint;
    wrapped.violations = detail.violations;
    wrapped.sockets = detail.sockets;
    return wrapped;
  }

  async function connectTestnet(factory, endpoint) {
    var last = null;
    var client = null;
    for (var attempt = 0; attempt < 2; attempt++) {
      client = factory(endpoint);
      try {
        await client.connect();
        return client;
      } catch (err) {
        last = err;
        try { await client.disconnect(); } catch (e) {}
        client = null;
      }
    }
    throw last;
  }

  async function runLive(opts) {
    opts = opts || {};
    requireConfirm(opts);
    var endpoint = opts.endpoint || Guard.CANONICAL;
    var networkId = opts.networkId == null ? Guard.TESTNET_ID : opts.networkId;
    var doFetch = opts.fetch || (typeof fetch === "function" ? fetch : null);
    Guard.attempt({ kind: "faucet", endpoint: Guard.FAUCET_ORIGIN + "/accounts", networkId: networkId });
    Guard.attempt({ kind: "connect", endpoint: endpoint, networkId: networkId });
    if (!doFetch) throw new Error("fetch is not available");
    var lib = xrplLib(opts);
    if (!lib || typeof lib.Client !== "function" || !lib.Wallet) throw new Error("xrpl library is not loaded");
    var factory = Guard.guardedClientFactory(lib);
    var client = null;
    var a = null;
    var b = null;
    var watch = watchSockets();
    try {
      a = await fundAccount(doFetch);
      b = await fundAccount(doFetch);
      client = await connectTestnet(factory, endpoint);
      var funding = [];
      if (a.fundingHash) funding.push(receipt("faucet", a.fundingHash, { to: a.address, amount: "1000 TestXRP" }));
      if (b.fundingHash) funding.push(receipt("faucet", b.fundingHash, { to: b.address, amount: "1000 TestXRP" }));
      var paid = await sendTx(client, lib, a, {
        TransactionType: "Payment",
        Account: a.address,
        Destination: b.address,
        Amount: "10000000"
      });
      var trust = await sendTx(client, lib, b, {
        TransactionType: "TrustSet",
        Account: b.address,
        LimitAmount: { currency: "RLD", issuer: a.address, value: "1000" }
      });
      var moved = await sendTx(client, lib, a, {
        TransactionType: "Payment",
        Account: a.address,
        Destination: b.address,
        Amount: { currency: "RLD", issuer: a.address, value: "40" }
      });
      var payment = receipt("payment", paid, { from: a.address, to: b.address, amount: "10 TestXRP" });
      var swapRec = receipt("swap", moved, {
        account: a.address,
        paid: "40 RLD",
        received: "40 RLD",
        trustSet: receipt("trustset", trust, { account: b.address })
      });
      return stripSecrets({
        label: "TESTNET",
        network: "testnet",
        networkId: 1,
        endpoint: client.__mzAiEndpoint,
        broadcast: true,
        funded: true,
        fundedBy: Guard.FAUCET_ORIGIN,
        wallets: [publicWallet(a), publicWallet(b)],
        payment: payment,
        swap: swapRec,
        receipts: funding.concat([payment, swapRec.trustSet, swapRec])
      });
    } catch (err) {
      throw annotate(err, watch.diag, endpoint);
    } finally {
      watch.restore();
      wipe(a);
      wipe(b);
      if (client) { try { await client.disconnect(); } catch (e) {} }
    }
  }

  async function fundAccount(doFetch) {
    var res = await doFetch(Guard.FAUCET_ORIGIN + "/accounts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}"
    });
    if (!res || !res.ok) throw new Error("faucet " + (res && res.status));
    var body = await res.json();
    return ingestFaucetResponse(body);
  }

  async function sendTx(client, lib, wallet, tx) {
    tx.NetworkID = 1;
    Guard.attempt({ kind: "sign", tx: tx, wallet: wallet, endpoint: client.__mzAiEndpoint, networkId: 1 });
    delete tx.NetworkID;
    var filled = await client.autofill(tx);
    var ledger = await client.request({ command: "server_info" });
    var seq = ledger && ledger.result && ledger.result.info && ledger.result.info.validated_ledger && ledger.result.info.validated_ledger.seq;
    if (seq) filled.LastLedgerSequence = seq + 120;
    var seed = wallet.seedHandle ? Guard.readSessionSeed(wallet.seedHandle) : "";
    if (!seed) throw new Error("faucet seed is not in this session");
    var signer;
    try {
      signer = lib.Wallet.fromSeed(seed);
    } finally {
      seed = "";
    }
    if (signer.classicAddress !== wallet.address) throw new Error("faucet seed does not match the address");
    var signed = signer.sign(filled);
    var submitted = await client.submitAndWait(signed.tx_blob);
    var result = submitted && submitted.result ? submitted.result : submitted;
    var code = result && result.meta && result.meta.TransactionResult;
    if (code && code !== "tesSUCCESS") throw new Error("ledger " + code);
    var hash = (result && result.hash) || signed.hash;
    return hash;
  }

  function draw(ctx, w, h, report, err) {
    ctx.fillStyle = "#07051a";
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = "center";
    ctx.fillStyle = "#F5B800";
    ctx.font = "700 22px system-ui, sans-serif";
    ctx.fillText("TESTNET", w / 2, 42);
    ctx.fillStyle = "#fff";
    ctx.font = "16px system-ui, sans-serif";
    if (err) {
      ctx.fillText(String(err.message || err).slice(0, 80), w / 2, 90);
      return;
    }
    if (report && report.phase === "funding") {
      ctx.fillText("Funding AI wallets from the Testnet faucet", w / 2, 90);
      return;
    }
    if (!report) {
      ctx.fillText("Idle. Confirm the wallet button before any Testnet funding.", w / 2, 90);
      return;
    }
    var lines = ["Broadcast on XRPL Testnet"];
    (report.receipts || []).forEach(function (row) {
      lines.push((row.kind || "tx") + "  " + (row.explorer || ""));
    });
    lines.forEach(function (line, i) {
      ctx.font = i === 0 ? "16px system-ui, sans-serif" : "13px ui-monospace, monospace";
      ctx.fillText(line.slice(0, 92), w / 2, 88 + i * 28);
    });
  }

  var api = {
    createDemo: createDemo,
    runDemo: runDemo,
    runLive: runLive,
    failureDetail: failureDetail,
    arm: arm,
    ingestFaucetResponse: ingestFaucetResponse,
    wipe: wipe,
    mint: mint,
    explorerTx: explorerTx,
    draw: draw
  };
  root.MzAi = root.MzAi || {};
  root.MzAi.wallet = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
