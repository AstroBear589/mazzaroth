/* mz-2fa: authenticator-app 2FA in the Security phone app.
   Uses Supabase Auth MFA TOTP. Testnet only. Test money is TestXRP.
   No em or en dashes. Never prints keys or secrets. */
(function () {
  "use strict";
  var BUILD = "mz-2fa";
  var SB_URL = "https://hemhkmdasfskbmhgruhr.supabase.co";
  var SB_KEY = "sb_publishable_WqUutTVCVyCKAfvYGQW_Kw_lHbgVGK-";
  var AUTH = SB_URL + "/auth/v1";
  var STORE = "mz.2fa.session";
  var ISSUER = "The Mazzaroth";
  var QA = /(?:\?|&)mpns=qa\b/.test(String(location.search || ""));
  var pendingEnroll = null;
  var pendingSecret = null;
  var busy = false;
  var lastPaint = 0;
  var knownAalPrompt = "";
  var sessionCache = null;
  var userCache = null;
  var modalWait = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s || "").replace(/[&<>"]/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c];
    });
  }
  function dashFree(s) { return !/[\u2013\u2014]/.test(String(s || "")); }
  function toast(msg, ms) {
    try {
      if (window.MZ_SEC && typeof window.MZ_SEC === "object") { /* keep quiet */ }
    } catch (e1) {}
    var el = $("mz-2fa-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "mz-2fa-toast";
      el.setAttribute("role", "status");
      el.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:24180;background:#1E1E28;color:#fff;border:1px solid #2962FF;border-radius:999px;padding:10px 16px;font:700 13px system-ui;max-width:90vw;";
      document.body.appendChild(el);
    }
    el.textContent = String(msg || "");
    el.hidden = false;
    setTimeout(function () { if (el.textContent === String(msg || "")) el.hidden = true; }, ms || 2400);
  }
  function headers(jwt) {
    var h = {
      apikey: SB_KEY,
      "Content-Type": "application/json",
      "X-Client-Info": "mz-2fa/" + BUILD
    };
    if (jwt) h.Authorization = "Bearer " + jwt;
    else h.Authorization = "Bearer " + SB_KEY;
    return h;
  }
  function parseJson(text) {
    try { return JSON.parse(text || "null"); } catch (e) { return { message: String(text || "bad response").slice(0, 200) }; }
  }
  function errMsg(j, fallback) {
    if (!j) return fallback || "Something went wrong.";
    return j.msg || j.message || j.error_description || j.error || fallback || "Something went wrong.";
  }
  async function req(method, path, body, jwt) {
    var opt = { method: method, headers: headers(jwt), credentials: "omit" };
    if (body !== undefined && method !== "GET" && method !== "DELETE") opt.body = JSON.stringify(body);
    var res = await fetch(AUTH + path, opt);
    var text = await res.text();
    var j = text ? parseJson(text) : null;
    if (!res.ok) {
      return { data: null, error: { message: errMsg(j, "Request failed (" + res.status + ")"), status: res.status, raw: j } };
    }
    return { data: j, error: null };
  }
  function b64urlJson(tok) {
    try {
      var p = String(tok || "").split(".")[1];
      if (!p) return null;
      p = p.replace(/-/g, "+").replace(/_/g, "/");
      while (p.length % 4) p += "=";
      return JSON.parse(atob(p));
    } catch (e) { return null; }
  }
  function loadSession() {
    if (sessionCache) return sessionCache;
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !s.access_token) return null;
      sessionCache = s;
      return s;
    } catch (e) { return null; }
  }
  function saveSession(s) {
    sessionCache = s || null;
    userCache = s && s.user ? s.user : null;
    try {
      if (!s) localStorage.removeItem(STORE);
      else localStorage.setItem(STORE, JSON.stringify(s));
    } catch (e) {}
  }
  function normalizeSession(a) {
    if (!a || !a.access_token) return null;
    var exp = a.expires_at;
    if (!exp && a.expires_in) exp = Math.round(Date.now() / 1000) + Number(a.expires_in);
    return {
      access_token: a.access_token,
      refresh_token: a.refresh_token || (loadSession() && loadSession().refresh_token) || "",
      token_type: a.token_type || "bearer",
      expires_in: a.expires_in,
      expires_at: exp,
      user: a.user || userCache || null
    };
  }
  async function refreshIfNeeded() {
    var s = loadSession();
    if (!s) return null;
    var payload = b64urlJson(s.access_token);
    var exp = (payload && payload.exp) || s.expires_at || 0;
    if (exp && (exp - 30) * 1000 > Date.now()) return s;
    if (!s.refresh_token) return s;
    var r = await req("POST", "/token?grant_type=refresh_token", { refresh_token: s.refresh_token });
    if (r.error || !r.data || !r.data.access_token) {
      if (r.error && r.error.status === 401) saveSession(null);
      return loadSession();
    }
    var next = normalizeSession(r.data);
    saveSession(next);
    return next;
  }
  async function getSession() {
    var s = await refreshIfNeeded();
    return { data: { session: s }, error: null };
  }
  async function getUser() {
    var s = await refreshIfNeeded();
    if (!s) return { data: { user: null }, error: { message: "Not signed in." } };
    if (userCache && userCache.id) return { data: { user: userCache }, error: null };
    var r = await req("GET", "/user", undefined, s.access_token);
    if (r.error) return { data: { user: null }, error: r.error };
    userCache = r.data;
    if (sessionCache) { sessionCache.user = userCache; saveSession(sessionCache); }
    return { data: { user: userCache }, error: null };
  }
  function isAnonymousUser(user) {
    if (!user) return true;
    if (user.is_anonymous === true) return true;
    var email = String(user.email || "").trim();
    if (!email) return true;
    return false;
  }
  function isEmailAccount(user) {
    return !!(user && !isAnonymousUser(user) && String(user.email || "").trim());
  }

  var mfa = {
    enroll: async function (opts) {
      opts = opts || {};
      var s = await refreshIfNeeded();
      if (!s) return { data: null, error: { message: "Sign in with an email account to turn on 2FA." } };
      var body = {
        friendly_name: opts.friendlyName || opts.friendly_name || "Authenticator",
        factor_type: opts.factorType || opts.factor_type || "totp"
      };
      if (body.factor_type === "totp") body.issuer = opts.issuer || ISSUER;
      var r = await req("POST", "/factors", body, s.access_token);
      if (r.error) return r;
      var a = r.data || {};
      if (a.totp && a.totp.qr_code && String(a.totp.qr_code).indexOf("data:") !== 0) {
        a.totp.qr_code = "data:image/svg+xml;utf-8," + a.totp.qr_code;
      }
      return { data: a, error: null };
    },
    challenge: async function (opts) {
      opts = opts || {};
      var s = await refreshIfNeeded();
      if (!s) return { data: null, error: { message: "Not signed in." } };
      return req("POST", "/factors/" + encodeURIComponent(opts.factorId) + "/challenge", {}, s.access_token);
    },
    verify: async function (opts) {
      opts = opts || {};
      var s = await refreshIfNeeded();
      if (!s) return { data: null, error: { message: "Not signed in." } };
      var r = await req("POST", "/factors/" + encodeURIComponent(opts.factorId) + "/verify", {
        challenge_id: opts.challengeId,
        code: String(opts.code || "").trim()
      }, s.access_token);
      if (r.error) return r;
      if (r.data && r.data.access_token) {
        saveSession(normalizeSession(r.data));
        userCache = r.data.user || null;
      }
      return r;
    },
    challengeAndVerify: async function (opts) {
      var ch = await mfa.challenge({ factorId: opts.factorId });
      if (ch.error) return ch;
      return mfa.verify({ factorId: opts.factorId, challengeId: ch.data.id, code: opts.code });
    },
    listFactors: async function () {
      var u = await getUser();
      if (u.error) return { data: null, error: u.error };
      var out = { all: [], phone: [], totp: [], webauthn: [] };
      var list = (u.data.user && u.data.user.factors) || [];
      for (var i = 0; i < list.length; i++) {
        var f = list[i];
        out.all.push(f);
        if (f.status === "verified" && f.factor_type && out[f.factor_type]) out[f.factor_type].push(f);
      }
      return { data: out, error: null };
    },
    unenroll: async function (opts) {
      opts = opts || {};
      var s = await refreshIfNeeded();
      if (!s) return { data: null, error: { message: "Not signed in." } };
      var r = await req("DELETE", "/factors/" + encodeURIComponent(opts.factorId), undefined, s.access_token);
      userCache = null;
      return r;
    },
    getAuthenticatorAssuranceLevel: async function () {
      var s = await refreshIfNeeded();
      if (!s) return { data: { currentLevel: null, nextLevel: null, currentAuthenticationMethods: [] }, error: null };
      var payload = b64urlJson(s.access_token) || {};
      var current = payload.aal || "aal1";
      var next = current;
      var factors = (s.user && s.user.factors) || (userCache && userCache.factors) || null;
      if (!factors) {
        var u = await getUser();
        factors = (u.data.user && u.data.user.factors) || [];
      }
      var verified = (factors || []).filter(function (f) { return f.status === "verified"; });
      if (verified.length > 0) next = "aal2";
      return { data: { currentLevel: current, nextLevel: next, currentAuthenticationMethods: payload.amr || [] }, error: null };
    }
  };

  var auth = {
    mfa: mfa,
    getSession: getSession,
    getUser: getUser,
    signInWithPassword: async function (creds) {
      var r = await req("POST", "/token?grant_type=password", {
        email: String((creds && creds.email) || "").trim(),
        password: (creds && creds.password) || ""
      });
      if (r.error) return { data: { user: null, session: null }, error: r.error };
      var s = normalizeSession(r.data);
      saveSession(s);
      return { data: { user: s && s.user, session: s }, error: null };
    },
    signUp: async function (creds) {
      var r = await req("POST", "/signup", {
        email: String((creds && creds.email) || "").trim(),
        password: (creds && creds.password) || ""
      });
      if (r.error) return { data: { user: null, session: null }, error: r.error };
      var d = r.data || {};
      var s = d.access_token ? normalizeSession(d) : null;
      if (s) saveSession(s);
      return { data: { user: d.user || (s && s.user), session: s }, error: null };
    },
    signOut: async function () {
      var s = loadSession();
      if (s && s.access_token) {
        try { await req("POST", "/logout", {}, s.access_token); } catch (e) {}
      }
      saveSession(null);
      userCache = null;
      return { error: null };
    }
  };

  function client() {
    if (window.__MZ_2FA_TEST_CLIENT) return window.__MZ_2FA_TEST_CLIENT;
    return { auth: auth };
  }

  var HELP = "Two-factor authentication adds a 6-digit code from an authenticator app after you sign in with an email account. It works with Google Authenticator, Authy, or 1Password. On a phone, tap Open in authenticator app, or copy the setup key and add it by hand: open your authenticator, tap +, choose Enter a setup key, then paste. On a computer, scan the QR code or copy the setup key. Then enter the current 6-digit code to turn it on. Add a backup authenticator or keep a copy of the setup key somewhere safe offline. You will need a current code to turn 2FA off, and before a wallet send, a business action, or a settings change.";

  function infoBlock(summary) {
    return '<div class="mz-2fa-info">' +
      '<div class="mz-2fa-info-line"><p class="mz-2fa-info-summary">' + esc(summary) + '</p>' +
      '<button type="button" class="mz-2fa-i" data-2fa="toggle-info" aria-label="Details" title="Details" aria-expanded="false" aria-controls="mz-2fa-help">i</button></div>' +
      '<div class="mz-2fa-details" id="mz-2fa-help" hidden>' + esc(HELP) + "</div></div>";
  }

  function stateView() {
    return {
      session: loadSession(),
      user: userCache || (loadSession() && loadSession().user) || null
    };
  }

  async function currentStatus() {
    var c = client();
    var user = null;
    try {
      var u = await c.auth.getUser();
      if (!u.error) user = u.data && u.data.user;
    } catch (e) { user = null; }
    var guest = !isEmailAccount(user);
    var factors = { all: [], totp: [] };
    var aal = { currentLevel: null, nextLevel: null };
    if (!guest) {
      var lf = await c.auth.mfa.listFactors();
      if (!lf.error && lf.data) factors = lf.data;
      var al = await c.auth.mfa.getAuthenticatorAssuranceLevel();
      if (!al.error) aal = al.data;
    }
    return { guest: guest, user: user, factors: factors, aal: aal, on: !!(factors.totp && factors.totp.length) };
  }

  function bindCard(card) {
    if (!card || card.getAttribute("data-bound") === "1") return;
    card.setAttribute("data-bound", "1");
    card.addEventListener("click", function (e) {
      var t = e.target.closest("[data-2fa]");
      if (!t) return;
      e.preventDefault();
      e.stopPropagation();
      handleAction(t.getAttribute("data-2fa"), t, card);
    });
    card.addEventListener("submit", function (e) {
      e.preventDefault();
      e.stopPropagation();
      var form = e.target;
      if (form && form.getAttribute("data-2fa-form") === "signin") handleAction("signin", form, card);
      if (form && form.getAttribute("data-2fa-form") === "signup") handleAction("signup", form, card);
      if (form && form.getAttribute("data-2fa-form") === "enroll") handleAction("verify-enroll", form, card);
      if (form && form.getAttribute("data-2fa-form") === "remove") handleAction("confirm-remove", form, card);
      if (form && form.getAttribute("data-2fa-form") === "challenge") handleAction("confirm-challenge", form, card);
    });
  }

  function setMsg(card, kind, text) {
    var box = card && card.querySelector("[data-2fa-msg]");
    if (!box) return;
    box.className = "mz-2fa-" + (kind === "err" ? "err" : kind === "ok" ? "ok" : "mut");
    box.setAttribute("data-2fa-msg", "1");
    box.textContent = text || "";
  }

  async function renderCard(into) {
    var st = await currentStatus();
    var html = "";
    html += '<div class="mz-2fa-row"><span class="mz-2fa-label">Two-factor authentication</span>';
    html += '<span class="mz-2fa-status" data-mz-2fa-status="' + (st.on ? "on" : "off") + '" data-on="' + (st.on ? "1" : "0") + '">' + (st.on ? "On" : "Off") + "</span></div>";
    html += infoBlock("Add a 6-digit authenticator code on top of your email sign-in.");
    html += '<div data-2fa-msg class="mz-2fa-mut"></div>';
    if (st.guest) {
      html += '<p class="mz-2fa-notice" data-mz-2fa-guest="1">Sign in with an email account to turn on 2FA</p>';
      html += '<form data-2fa-form="signin" class="mz-2fa-signin">' +
        '<div class="mz-2fa-field"><input id="mz-2fa-email" name="email" type="email" autocomplete="username" placeholder="Email" required></div>' +
        '<div class="mz-2fa-field"><input id="mz-2fa-pass" name="password" type="password" autocomplete="current-password" placeholder="Password" required></div>' +
        '<div class="mz-2fa-actions">' +
        '<button type="submit" class="mz-2fa-btn" data-2fa="signin">Sign in</button>' +
        '<button type="button" class="mz-2fa-btn alt" data-2fa="signup">Create account</button>' +
        "</div></form>";
    } else {
      html += '<p class="mz-2fa-mut">Signed in as ' + esc(st.user.email) + '. <button type="button" class="mz-2fa-btn alt" data-2fa="signout">Sign out</button></p>';
      if (st.on) {
        html += '<div class="mz-2fa-actions">' +
          '<button type="button" class="mz-2fa-btn" data-2fa="backup">Add a backup authenticator</button>' +
          '<button type="button" class="mz-2fa-btn danger" data-2fa="remove">Remove 2FA</button>' +
          "</div>";
        html += '<p class="mz-2fa-mut">On this account: ' + esc(String(st.factors.totp.length)) + " authenticator" + (st.factors.totp.length === 1 ? "" : "s") + ".</p>";
      } else {
        html += '<div class="mz-2fa-actions"><button type="button" class="mz-2fa-btn" data-2fa="add">Add 2FA</button></div>';
      }
    }
    html += '<div data-2fa-panel></div>';
    into.innerHTML = html;
    bindCard(into);
    into.setAttribute("data-mz-2fa-guest", st.guest ? "1" : "0");
    into.setAttribute("data-mz-2fa-on", st.on ? "1" : "0");
    return st;
  }

  function ensureCard() {
    var body = $("mz-sec-b");
    if (!body) return null;
    var existing = $("mz-2fa-card");
    if (existing && body.contains(existing)) return existing;
    var old = null;
    var heads = body.querySelectorAll(".card h4, h4");
    for (var i = 0; i < heads.length; i++) {
      var t = (heads[i].textContent || "").replace(/\s+/g, " ").trim();
      if (/^two-factor/i.test(t)) { old = heads[i].closest(".card") || heads[i].parentElement; break; }
    }
    var card = document.createElement("div");
    card.id = "mz-2fa-card";
    card.className = "mz-2fa-card card";
    card.setAttribute("data-mz-2fa", "1");
    if (old) old.replaceWith(card);
    else body.insertBefore(card, body.firstChild);
    bindCard(card);
    return card;
  }

  async function paint() {
    var card = ensureCard();
    if (!card) return;
    try { await renderCard(card); } catch (e) {
      card.innerHTML = '<h4>Two-factor authentication</h4><p class="mz-2fa-err">Could not load 2FA right now.</p>';
    }
  }

  function isMobileEnroll() {
    try { return window.matchMedia("(pointer: coarse), (max-width: 700px)").matches; }
    catch (e) { return (window.innerWidth || 0) <= 700; }
  }
  function totpUri(data) {
    var u = data && data.totp && data.totp.uri;
    if (u && /^otpauth:\/\//i.test(String(u))) return String(u);
    var secret = data && data.totp && data.totp.secret;
    if (!secret) return "";
    var email = "";
    try {
      var s = loadSession();
      email = (s && s.user && s.user.email) || "";
    } catch (e) {}
    var label = email ? (ISSUER + ":" + email) : ISSUER;
    return "otpauth://totp/" + encodeURIComponent(label) + "?secret=" + encodeURIComponent(secret) + "&issuer=" + encodeURIComponent(ISSUER);
  }
  function maskKey(secret) {
    var s = String(secret || "");
    if (!s) return "";
    var out = "";
    for (var i = 0; i < s.length; i++) out += "•";
    return out;
  }
  function showEnrollPanel(card, data, isBackup) {
    var panel = card.querySelector("[data-2fa-panel]");
    if (!panel) return;
    var qr = data && data.totp && data.totp.qr_code ? data.totp.qr_code : "";
    var secret = data && data.totp && data.totp.secret ? data.totp.secret : "";
    pendingEnroll = data;
    if (QA) pendingSecret = secret;
    else pendingSecret = null;
    var uri = totpUri(data);
    var mobile = isMobileEnroll();
    var html = '<form data-2fa-form="enroll">';
    if (mobile) {
      html += '<p class="mz-2fa-mut">On a phone, open your authenticator app to add this account. It works with Google Authenticator, Authy, or 1Password.</p>';
      if (uri) {
        html += '<div class="mz-2fa-actions"><a class="mz-2fa-btn" data-2fa="open-app" href="' + esc(uri) + '">Open in authenticator app</a></div>';
      }
      html += '<div class="mz-2fa-actions"><button type="button" class="mz-2fa-btn alt" data-2fa="copy-key">Copy setup key</button>';
      html += '<button type="button" class="mz-2fa-btn alt" data-2fa="reveal-key">Show setup key</button></div>';
      html += '<div class="mz-2fa-keybox" data-2fa="reveal-key" data-2fa-key data-masked="1" title="Tap to show or hide the setup key">' + esc(maskKey(secret)) + "</div>";
      html += '<p class="mz-2fa-tip">Or add it by hand: open your authenticator, tap +, choose Enter a setup key, then paste.</p>';
      html += '<p class="mz-2fa-tip">Save the setup key somewhere safe offline.</p>';
      if (qr) html += '<button type="button" class="mz-2fa-btn alt" data-2fa="show-qr">Show QR</button>';
      html += '<div class="mz-2fa-qrwrap" data-2fa-qr hidden>';
      if (qr) html += '<img class="mz-2fa-qr" alt="Authenticator QR code" width="180" height="180" src="' + esc(qr) + '">';
      html += "</div>";
    } else {
      html += '<p class="mz-2fa-mut">Scan this QR with your authenticator app. It works with Google Authenticator, Authy, or 1Password.</p>';
      if (qr) html += '<img class="mz-2fa-qr mz-2fa-qr-desktop" alt="Authenticator QR code" width="180" height="180" src="' + esc(qr) + '">';
      html += '<p class="mz-2fa-tip">Save the setup key somewhere safe offline.</p>';
      html += '<div class="mz-2fa-actions"><button type="button" class="mz-2fa-btn alt" data-2fa="copy-key">Copy setup key</button>';
      html += '<button type="button" class="mz-2fa-btn alt" data-2fa="reveal-key">Show setup key</button></div>';
      html += '<div class="mz-2fa-keybox" data-2fa="reveal-key" data-2fa-key data-masked="1" title="Tap to show or hide the setup key">' + esc(maskKey(secret)) + "</div>";
    }
    if (isBackup) {
      html += '<div class="mz-2fa-field"><input name="fname" id="mz-2fa-fname" type="text" maxlength="40" placeholder="Friendly name (optional)" value="Backup authenticator"></div>';
    }
    html += '<div class="mz-2fa-field"><input class="mz-2fa-code" name="code" id="mz-2fa-enroll-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="000000" required></div>';
    html += '<div class="mz-2fa-actions"><button type="submit" class="mz-2fa-btn" data-2fa="verify-enroll">Verify and turn on</button>';
    html += '<button type="button" class="mz-2fa-btn alt" data-2fa="cancel-enroll">Cancel</button></div></form>';
    panel.innerHTML = html;
  }

  function showRemovePanel(card) {
    var panel = card.querySelector("[data-2fa-panel]");
    if (!panel) return;
    panel.innerHTML = '<form data-2fa-form="remove">' +
      '<p class="mz-2fa-notice">Enter a current 6-digit code to remove 2FA.</p>' +
      '<div class="mz-2fa-field"><input class="mz-2fa-code" name="code" id="mz-2fa-remove-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="000000" required></div>' +
      '<div class="mz-2fa-actions"><button type="submit" class="mz-2fa-btn danger" data-2fa="confirm-remove">Remove 2FA</button>' +
      '<button type="button" class="mz-2fa-btn alt" data-2fa="cancel-panel">Cancel</button></div></form>';
  }

  async function cancelEnroll(card) {
    var data = pendingEnroll;
    pendingEnroll = null;
    pendingSecret = null;
    if (data && data.id) {
      try { await client().auth.mfa.unenroll({ factorId: data.id }); } catch (e) {}
    }
    if (card) {
      var panel = card.querySelector("[data-2fa-panel]");
      if (panel) panel.innerHTML = "";
      setMsg(card, "mut", "Enrollment cancelled.");
    }
    await paint();
  }

  async function handleAction(name, el, card) {
    if (name === "toggle-info") {
      var det = $("mz-2fa-help") || (card && card.querySelector(".mz-2fa-details"));
      if (!det) return;
      var open = det.hasAttribute("hidden");
      if (open) det.removeAttribute("hidden"); else det.setAttribute("hidden", "");
      el.setAttribute("aria-expanded", open ? "true" : "false");
      return;
    }
    if (name === "open-app") {
      var uri = totpUri(pendingEnroll);
      if (!uri) { setMsg(card, "err", "The authenticator link is not available. Copy the setup key and add it by hand."); return; }
      try { window.location.assign(uri); } catch (e1) {}
      setMsg(card, "mut", "If the app did not open, copy the setup key and add it by hand.");
      return;
    }
    if (name === "copy-key") {
      var secretC = pendingEnroll && pendingEnroll.totp && pendingEnroll.totp.secret;
      if (!secretC) { setMsg(card, "err", "The setup key is not available. Cancel and try Add 2FA again."); return; }
      var copied = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(secretC).then(function () {
            setMsg(card, "ok", "Setup key copied. In your authenticator, tap +, choose Enter a setup key, then paste.");
          }).catch(function () {});
          copied = true;
        }
      } catch (e2) {}
      if (!copied) {
        try {
          var ta = document.createElement("textarea");
          ta.value = secretC;
          ta.setAttribute("readonly", "");
          ta.style.cssText = "position:fixed;left:-9999px;top:0";
          document.body.appendChild(ta);
          ta.select();
          copied = document.execCommand("copy");
          document.body.removeChild(ta);
        } catch (e3) { copied = false; }
        if (copied) setMsg(card, "ok", "Setup key copied. In your authenticator, tap +, choose Enter a setup key, then paste.");
        else setMsg(card, "err", "Could not copy. Tap Show setup key and copy it yourself.");
      }
      return;
    }
    if (name === "show-qr") {
      var wrap = card.querySelector("[data-2fa-qr]");
      if (!wrap) return;
      if (wrap.hasAttribute("hidden")) {
        wrap.removeAttribute("hidden");
        el.textContent = "Hide QR";
      } else {
        wrap.setAttribute("hidden", "");
        el.textContent = "Show QR";
      }
      return;
    }
    if (name === "reveal-key") {
      var box = card.querySelector("[data-2fa-key]");
      if (!box) return;
      var secret = pendingEnroll && pendingEnroll.totp && pendingEnroll.totp.secret;
      if (!secret) { setMsg(card, "err", "The setup key is not available. Cancel and try Add 2FA again."); return; }
      var masked = box.getAttribute("data-masked") !== "0";
      var btn = card.querySelector('button[data-2fa="reveal-key"]');
      if (masked) {
        box.textContent = secret;
        box.setAttribute("data-masked", "0");
        if (btn) btn.textContent = "Hide setup key";
      } else {
        box.textContent = maskKey(secret);
        box.setAttribute("data-masked", "1");
        if (btn) btn.textContent = "Show setup key";
      }
      return;
    }
    if (name === "cancel-enroll") { await cancelEnroll(card); return; }
    if (name === "cancel-panel") {
      var p = card.querySelector("[data-2fa-panel]");
      if (p) p.innerHTML = "";
      return;
    }
    if (name === "signout") {
      await client().auth.signOut();
      await paint();
      return;
    }
    if (busy) return;
    busy = true;
    try {
      if (name === "signin" || name === "signup") {
        var form = card.querySelector("[data-2fa-form='signin']") || el.closest("form");
        var email = ((form && form.email) || $("mz-2fa-email") || {}).value || "";
        var password = ((form && form.password) || $("mz-2fa-pass") || {}).value || "";
        email = String(email).trim();
        if (!email || !password) { setMsg(card, "err", "Enter an email and a password."); return; }
        var r;
        if (name === "signup") r = await client().auth.signUp({ email: email, password: password });
        else r = await client().auth.signInWithPassword({ email: email, password: password });
        if (r.error) { setMsg(card, "err", r.error.message || "Sign in did not work."); return; }
        if (name === "signup" && !(r.data && r.data.session)) {
          setMsg(card, "mut", "Check your email to confirm the account, then sign in here.");
          return;
        }
        await paint();
        await maybePromptMfa("Signed in.");
        return;
      }
      if (name === "add" || name === "backup") {
        var friendly = name === "backup" ? "Backup authenticator" : "Authenticator";
        var en = await client().auth.mfa.enroll({ factorType: "totp", friendlyName: friendly, issuer: ISSUER });
        if (en.error) {
          setMsg(card, "err", mapEnrollError(en.error));
          return;
        }
        showEnrollPanel(card, en.data, name === "backup");
        return;
      }
      if (name === "verify-enroll") {
        var formE = card.querySelector("[data-2fa-form='enroll']");
        var code = (((formE && formE.code) || $("mz-2fa-enroll-code") || {}).value || "").replace(/\s+/g, "");
        if (!/^\d{6}$/.test(code)) { setMsg(card, "err", "Enter the 6-digit code from your authenticator app."); return; }
        if (!pendingEnroll || !pendingEnroll.id) { setMsg(card, "err", "Enrollment expired. Tap Add 2FA again."); return; }
        var ver = await client().auth.mfa.challengeAndVerify({ factorId: pendingEnroll.id, code: code });
        if (ver.error) { setMsg(card, "err", ver.error.message || "That code was not accepted. Try the current code."); return; }
        pendingEnroll = null;
        pendingSecret = null;
        await paint();
        var after = $("mz-2fa-card") || card;
        setMsg(after, "ok", "Two-factor authentication is on.");
        toast("2FA is on.", 2200);
        return;
      }
      if (name === "remove") { showRemovePanel(card); return; }
      if (name === "confirm-remove") {
        var formR = card.querySelector("[data-2fa-form='remove']");
        var codeR = (((formR && formR.code) || $("mz-2fa-remove-code") || {}).value || "").replace(/\s+/g, "");
        if (!/^\d{6}$/.test(codeR)) { setMsg(card, "err", "Enter a current 6-digit code to remove 2FA."); return; }
        var ok = await stepUpWithCode(codeR);
        if (!ok.ok) { setMsg(card, "err", ok.error || "That code was not accepted."); return; }
        var lf = await client().auth.mfa.listFactors();
        var list = (lf.data && lf.data.totp) || [];
        for (var i = 0; i < list.length; i++) {
          var un = await client().auth.mfa.unenroll({ factorId: list[i].id });
          if (un.error) { setMsg(card, "err", un.error.message || "Could not remove 2FA. Try again."); return; }
        }
        userCache = null;
        await paint();
        var afterR = $("mz-2fa-card") || card;
        setMsg(afterR, "ok", "Two-factor authentication is off.");
        return;
      }
      if (name === "confirm-challenge") {
        var formC = el.closest("form") || $("mz-2fa-chal-form");
        var codeC = (((formC && formC.code) || $("mz-2fa-chal-code") || {}).value || "").replace(/\s+/g, "");
        if (!/^\d{6}$/.test(codeC)) { setChallengeMsg("Enter the 6-digit code from your authenticator app."); return; }
        var up = await stepUpWithCode(codeC);
        if (!up.ok) { setChallengeMsg(up.error || "That code was not accepted."); return; }
        finishModal(true);
        return;
      }
    } finally { busy = false; }
  }

  function mapEnrollError(err) {
    var m = String((err && err.message) || "");
    var raw = err && err.raw ? JSON.stringify(err.raw) : "";
    var blob = (m + " " + raw).toLowerCase();
    if (/enroll[_\s-]?disabled|mfa[_\s-]?disabled|totp[_\s-]?disabled|not enabled|verification disabled/.test(blob)) {
      return "Authenticator 2FA is not enabled on the project yet. It has to be turned on in the Supabase dashboard under Authentication, Multi-Factor, App Authenticator (TOTP): set Enrollment and Verify to Enabled.";
    }
    return m || "Could not start 2FA enrollment.";
  }

  async function stepUpWithCode(code) {
    var lf = await client().auth.mfa.listFactors();
    if (lf.error) return { ok: false, error: lf.error.message };
    var totp = (lf.data && lf.data.totp) || [];
    if (!totp.length) return { ok: false, error: "No authenticator is on this account." };
    var last = "That code was not accepted.";
    for (var i = 0; i < totp.length; i++) {
      var ver = await client().auth.mfa.challengeAndVerify({ factorId: totp[i].id, code: code });
      if (!ver.error) return { ok: true };
      last = ver.error.message || last;
    }
    return { ok: false, error: last };
  }

  function setChallengeMsg(text) {
    var box = document.querySelector("#mz-2fa-modal [data-2fa-msg]");
    if (box) { box.className = "mz-2fa-err"; box.textContent = text || ""; }
  }

  function closeModal() {
    var el = $("mz-2fa-modal");
    if (el) el.hidden = true;
  }
  function finishModal(ok) {
    closeModal();
    var w = modalWait;
    modalWait = null;
    if (w) w(ok);
  }
  function ensureModal() {
    var el = $("mz-2fa-modal");
    if (el) return el;
    el = document.createElement("div");
    el.id = "mz-2fa-modal";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "Two-factor authentication");
    el.hidden = true;
    el.innerHTML = '<div class="mz-2fa-sheet"><h4>Two-factor authentication</h4>' +
      '<p class="mz-2fa-mut">Enter the 6-digit code from your authenticator app.</p>' +
      '<div data-2fa-msg class="mz-2fa-mut"></div>' +
      '<form id="mz-2fa-chal-form" data-2fa-form="challenge">' +
      '<div class="mz-2fa-field"><input class="mz-2fa-code" name="code" id="mz-2fa-chal-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="000000" required></div>' +
      '<div class="mz-2fa-actions"><button type="submit" class="mz-2fa-btn" data-2fa="confirm-challenge">Verify</button>' +
      '<button type="button" class="mz-2fa-btn alt" data-2fa="postpone">Not now</button></div></form></div>';
    document.body.appendChild(el);
    el.addEventListener("click", function (e) {
      var t = e.target.closest("[data-2fa]");
      if (!t) return;
      var n = t.getAttribute("data-2fa");
      if (n === "postpone") { finishModal(false); }
      if (n === "confirm-challenge") { e.preventDefault(); handleAction("confirm-challenge", t, el); }
    });
    el.addEventListener("submit", function (e) {
      e.preventDefault();
      handleAction("confirm-challenge", e.target, el);
    });
    return el;
  }
  function hostModalIfPhone(el) {
    try {
      var phone = $("mz-pm");
      if (phone && phone.classList.contains("on") && window.MZ_PHONEMENU) {
        var body = phone.querySelector(".pm-body") || phone;
        if (el.parentNode !== body) body.appendChild(el);
      } else if (el.parentNode !== document.body) document.body.appendChild(el);
    } catch (e) {}
  }
  function showChallenge(reason) {
    return new Promise(function (resolve) {
      var el = ensureModal();
      hostModalIfPhone(el);
      var msg = el.querySelector("[data-2fa-msg]");
      if (msg) { msg.className = "mz-2fa-mut"; msg.textContent = reason ? ("Required for " + reason + ".") : ""; }
      var inp = $("mz-2fa-chal-code");
      if (inp) inp.value = "";
      el.hidden = false;
      modalWait = resolve;
      setTimeout(function () { try { if (inp) inp.focus(); } catch (e) {} }, 50);
    });
  }

  async function requireAal2(reason) {
    var st = await currentStatus();
    if (st.guest || !st.on) return { ok: true, skipped: true };
    if (st.aal && st.aal.currentLevel === "aal2") return { ok: true, already: true };
    var yes = await showChallenge(reason || "this protected action");
    if (!yes) return { ok: false, postponed: true };
    return { ok: true };
  }

  async function maybePromptMfa(why) {
    var st = await currentStatus();
    if (st.guest || !st.on) return;
    if (st.aal && st.aal.currentLevel === "aal2") return;
    var key = (st.user && st.user.id) || "x";
    if (knownAalPrompt === key) return;
    knownAalPrompt = key;
    await showChallenge("your signed-in session");
  }

  function gatedReason(el) {
    if (!el || !el.closest) return null;
    if (el.closest("[data-pw='do-send']") || (el.matches && el.matches("[data-pw='do-send']"))) return "wallet send";
    var label = String((el.textContent || el.getAttribute("aria-label") || "")).replace(/\s+/g, " ").trim().toLowerCase();
    if (el.closest("#mz-org, #mz-tax-ui, #mz-tax-dlg, #mz-econ, #mz-econ-live, #mz-rw-markets")) {
      if (el.matches && el.matches("button, [type=submit], .btn, .pw-btn")) {
        if (/open a business|open business|register|create shop|create business|save business|submit|file taxes|file tax|buy plot|claim plot|pay tax/.test(label)) return "business";
      }
    }
    if (el.closest("#credits, #mz-ctl-save, #settings") || (document.body && document.body.classList.contains("tt-settings") && el.closest("#mz-title, .tt-pane, #credits"))) {
      if (el.matches && el.matches("button, [type=submit]")) {
        if (/^save$|save settings|apply|update settings|save changes|save code|export save|import save/.test(label)) return "settings changes";
      }
    }
    return null;
  }

  function installGates() {
    if (document.documentElement.getAttribute("data-mz-2fa-gates") === "1") return;
    document.documentElement.setAttribute("data-mz-2fa-gates", "1");
    document.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("button, [type=submit], [data-pw], .btn, .pw-btn, .pw-act") : null;
      if (!t) return;
      var reason = gatedReason(t);
      if (!reason) return;
      if (t.getAttribute("data-mz-2fa-ok") === "1") { t.removeAttribute("data-mz-2fa-ok"); return; }
      var st = stateView();
      if (!st.session) return;
      e.preventDefault();
      e.stopPropagation();
      requireAal2(reason).then(function (r) {
        if (r && r.ok) {
          t.setAttribute("data-mz-2fa-ok", "1");
          try { t.click(); } catch (err) {}
        } else {
          toast("Enter your authenticator code to continue.", 2400);
        }
      });
    }, true);
  }

  function hookSecOpen() {
    try {
      var g = window.__game || (window.__game = {});
      if (g.secOpen && !g.secOpen._mz2fa) {
        var orig = g.secOpen;
        var wrap = function () {
          var r = orig.apply(this, arguments);
          setTimeout(function () { paint(); }, 40);
          setTimeout(function () { paint(); }, 200);
          return r;
        };
        wrap._mz2fa = true;
        try { Object.assign(wrap, orig); } catch (e) {}
        g.secOpen = wrap;
        if (window.MZ_SEC && window.MZ_SEC.open === orig) window.MZ_SEC.open = wrap;
      }
    } catch (e) {}
  }

  function watchSec() {
    var root = $("mz-sec");
    if (!root) return;
    if (root.getAttribute("data-mz-2fa-obs") === "1") {
      if (!root.hidden) paint();
      return;
    }
    root.setAttribute("data-mz-2fa-obs", "1");
    var obs = new MutationObserver(function () {
      if (root.hidden) return;
      if ($("mz-2fa-card") && $("mz-sec-b") && $("mz-sec-b").contains($("mz-2fa-card"))) return;
      paint();
    });
    obs.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    if (!root.hidden) paint();
  }

  function css() {
    if ($("mz-2fa-css")) return;
    if (document.querySelector('link[href*="mz-2fa.css"]')) return;
    var s = document.createElement("style");
    s.id = "mz-2fa-css";
    s.textContent = "#mz-2fa-card{background:#1E1E28;color:#fff;border:1px solid rgba(41,98,255,.35);border-radius:14px;padding:12px 14px;margin:0 0 10px}#mz-2fa-modal[hidden]{display:none!important}";
    document.head.appendChild(s);
  }

  var API = {
    version: BUILD,
    client: client,
    requireAal2: requireAal2,
    status: currentStatus,
    paint: paint,
    openSecurity: function () {
      hookSecOpen();
      try {
        if (window.__game && typeof window.__game.secOpen === "function") window.__game.secOpen("account");
        else if (window.MZ_SEC && typeof window.MZ_SEC.open === "function") window.MZ_SEC.open("account");
      } catch (e) {}
      setTimeout(paint, 50);
    }
  };
  if (QA) {
    API._qa = {
      getPendingSecret: function () { return pendingSecret; },
      clearPendingSecret: function () { pendingSecret = null; },
      session: function () { return loadSession(); }
    };
  }
  window.MZ_2FA = API;

  function boot() {
    css();
    hookSecOpen();
    installGates();
    watchSec();
    setInterval(function () { hookSecOpen(); watchSec(); }, 3000);
    if (!window.__MZ_2FA_TEST_CLIENT) {
      refreshIfNeeded().then(function () { maybePromptMfa(); }).catch(function () {});
    } else {
      maybePromptMfa().catch(function () {});
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
