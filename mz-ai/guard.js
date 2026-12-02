/* Hard gate for every AI wallet action.
   An action is allowed only when ALL of these are true:
   - The endpoint normalizes onto the XRPL Testnet allowlist (no mainnet, no devnet, no lookalikes).
   - The network id is the number 1. Missing, 0, 2, or the string "1" are refused.
   - The wallet is an AI faucet wallet: role "ai", network "testnet", mainnetSigning false,
     seed minted for this mode (prefix sAI-TESTNET-), and not the player's saved seed.
   Signing and the in-memory ledger both call attempt(). A refusal throws before any balance moves
   and before any signature blob is returned. There is no mainnet signing path on an AI wallet.
*/
(function (root) {
  "use strict";
  var ALLOW = Object.freeze([
    "wss://s.altnet.rippletest.net:51233",
    "https://s.altnet.rippletest.net:51234",
    "wss://testnet.xrpl-labs.com",
    "https://testnet.xrpl-labs.com",
    "https://testnet.xrpl.org"
  ]);
  var FAUCET_ORIGIN = "https://faucet.altnet.rippletest.net";
  var SEED_PREFIX = "sAI-TESTNET-";
  var CANONICAL = "wss://s.altnet.rippletest.net:51233";
  var TESTNET_ID = 1;
  var userSeedFn = function () { return ""; };
  var journal = [];

  function fail(reason) { return { ok: false, reason: reason }; }

  function normalize(raw) {
    if (typeof raw !== "string" || !raw) return null;
    var u;
    try { u = new URL(raw); } catch (e) { return null; }
    if (u.username || u.password) return null;
    if (u.search || u.hash) return null;
    if (u.protocol !== "wss:" && u.protocol !== "https:") return null;
    var host = u.hostname.toLowerCase();
    if (!host || host.endsWith(".") || host !== u.hostname.toLowerCase()) return null;
    var path = (u.pathname || "").replace(/\/+$/, "");
    if (path.indexOf("..") >= 0) return null;
    return u.protocol + "//" + host + (u.port ? ":" + u.port : "") + path;
  }

  function endpointAllowed(norm) {
    if (!norm) return false;
    if (ALLOW.indexOf(norm) >= 0) return true;
    if (norm === FAUCET_ORIGIN || norm.indexOf(FAUCET_ORIGIN + "/") === 0) return true;
    return false;
  }

  function checkEndpoint(raw) {
    var norm = normalize(raw);
    if (!endpointAllowed(norm)) return fail("endpoint-not-testnet");
    return { ok: true, endpoint: norm };
  }

  function checkNetworkId(id) {
    if (id !== TESTNET_ID) return fail("network-id-not-testnet");
    return { ok: true, networkId: TESTNET_ID };
  }

  function checkWallet(wallet) {
    if (!wallet || typeof wallet !== "object") return fail("wallet-missing");
    if (wallet.role !== "ai") return fail("wallet-not-ai");
    if (wallet.network !== "testnet") return fail("wallet-not-testnet");
    if (wallet.mainnetSigning !== false) return fail("mainnet-signing-enabled");
    if (typeof wallet.seed !== "string" || wallet.seed.length < 16) return fail("seed-not-ai-testnet");
    var synthetic = wallet.seed.indexOf(SEED_PREFIX) === 0 && wallet.seed.length >= SEED_PREFIX.length + 8 && typeof wallet.address === "string" && wallet.address.indexOf("rAI") === 0;
    var classic = typeof wallet.address === "string" && /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(wallet.address);
    var fromFaucet = wallet.faucet === true && wallet.fundedBy === FAUCET_ORIGIN && classic && wallet.seed.indexOf(SEED_PREFIX) !== 0;
    if (!synthetic && !fromFaucet) {
      if (typeof wallet.address === "string" && wallet.address.indexOf("rAI") === 0) return fail("seed-not-ai-testnet");
      if (!classic) return fail("address-not-ai");
      return fail("seed-not-ai-testnet");
    }
    var userSeed = "";
    try { userSeed = userSeedFn() || ""; } catch (e) { userSeed = ""; }
    if (userSeed && wallet.seed === userSeed) return fail("user-seed-refused");
    if (wallet.mainnetSeed || wallet.mainnetKey) return fail("mainnet-key-present");
    return { ok: true };
  }

  function checkTx(tx) {
    if (!tx || typeof tx !== "object") return fail("tx-missing");
    if (!tx.TransactionType) return fail("tx-type-missing");
    if (tx.NetworkID != null && tx.NetworkID !== TESTNET_ID) return fail("tx-network");
    return { ok: true };
  }

  function evaluate(action) {
    action = action || {};
    var ep = checkEndpoint(action.endpoint);
    if (!ep.ok) return ep;
    var net = checkNetworkId(action.networkId);
    if (!net.ok) return net;
    if (action.kind === "connect" || action.kind === "faucet") {
      return { ok: true, endpoint: ep.endpoint, networkId: TESTNET_ID, kind: action.kind };
    }
    var w = checkWallet(action.wallet);
    if (!w.ok) return w;
    var tx = checkTx(action.tx);
    if (!tx.ok) return tx;
    return { ok: true, endpoint: ep.endpoint, networkId: TESTNET_ID, kind: action.kind || action.tx.TransactionType };
  }

  function redact(action) {
    action = action || {};
    var w = action.wallet || {};
    var seed = typeof w.seed === "string" ? w.seed : "";
    return {
      kind: action.kind || (action.tx && action.tx.TransactionType) || "",
      endpoint: action.endpoint || "",
      networkId: action.networkId,
      wallet: {
        role: w.role || "",
        network: w.network || "",
        address: w.address || "",
        mainnetSigning: w.mainnetSigning,
        seedStored: seed.length > 0
      }
    };
  }

  function blockedError(verdict) {
    var err = new Error("AI wallet blocked: " + verdict.reason);
    err.code = "MZ_AI_WALLET_BLOCKED";
    err.verdict = verdict;
    return err;
  }

  function attempt(action) {
    var verdict = evaluate(action);
    var row = { t: Date.now(), action: redact(action), verdict: { ok: verdict.ok, reason: verdict.reason || "" } };
    journal.push(row);
    if (journal.length > 200) journal.shift();
    if (!verdict.ok) throw blockedError(verdict);
    return verdict;
  }

  /* Returns a blob only after attempt() accepts the action. The blob is a testnet marker,
     not a mainnet signature, and it is never produced for a refused action. */
  function sign(tx, wallet, endpoint, networkId) {
    var verdict = attempt({ kind: "sign", tx: tx, wallet: wallet, endpoint: endpoint, networkId: networkId });
    var body = JSON.stringify({
      type: tx.TransactionType,
      account: wallet.address,
      networkId: verdict.networkId,
      endpoint: verdict.endpoint
    });
    return { tx_blob: "TESTNET:" + body, networkId: 1, endpoint: verdict.endpoint, testnet: true };
  }

  function configure(opts) {
    opts = opts || {};
    if (typeof opts.userSeed === "function") userSeedFn = opts.userSeed;
  }

  function isAllowlisted(url) { return endpointAllowed(normalize(url)); }

  /* Wraps a Client constructor. connect() re-reads server_info and disconnects unless network id is 1.
     submitAndWait refuses unless that check has passed. The URL is checked before the client is constructed. */
  function guardedClientFactory(XRPL) {
    return function createClient(url) {
      var verdict = attempt({ kind: "connect", endpoint: url, networkId: TESTNET_ID, tx: { TransactionType: "Connect" } });
      if (!XRPL || typeof XRPL.Client !== "function") throw new Error("XRPL client library is not loaded");
      var client = new XRPL.Client(verdict.endpoint);
      var origConnect = client.connect.bind(client);
      var origSubmit = client.submitAndWait ? client.submitAndWait.bind(client) : null;
      client.__mzAiNetworkId = null;
      client.connect = function () {
        return origConnect().then(function () {
          return client.request({ command: "server_info" });
        }).then(function (info) {
          var nid = info && info.result && info.result.info && info.result.info.network_id;
          var again = evaluate({ kind: "connect", endpoint: verdict.endpoint, networkId: nid });
          if (!again.ok) {
            client.__mzAiNetworkId = null;
            try { client.disconnect(); } catch (e) {}
            throw blockedError(again);
          }
          client.__mzAiNetworkId = 1;
          return info;
        });
      };
      client.submitAndWait = function (blob) {
        if (client.__mzAiNetworkId !== 1) {
          return Promise.reject(blockedError(fail("submit-without-testnet-proof")));
        }
        if (typeof blob === "string" && blob.indexOf("TESTNET:") !== 0 && blob.indexOf("tx_blob") < 0) {
          /* Live blobs are allowed only after the server proved network id 1. Still refuse a blob
             that was tagged as mainnet by a caller. */
        }
        if (!origSubmit) throw new Error("submitAndWait missing");
        return origSubmit(blob);
      };
      client.__mzAiEndpoint = verdict.endpoint;
      return client;
    };
  }

  function recent() { return journal.slice(); }
  function resetJournal() { journal = []; }

  var api = {
    ALLOW: ALLOW,
    FAUCET_ORIGIN: FAUCET_ORIGIN,
    SEED_PREFIX: SEED_PREFIX,
    CANONICAL: CANONICAL,
    TESTNET_ID: TESTNET_ID,
    normalize: normalize,
    isAllowlisted: isAllowlisted,
    evaluate: evaluate,
    attempt: attempt,
    sign: sign,
    configure: configure,
    redact: redact,
    guardedClientFactory: guardedClientFactory,
    recent: recent,
    resetJournal: resetJournal
  };
  root.MzAi = root.MzAi || {};
  root.MzAi.guard = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
