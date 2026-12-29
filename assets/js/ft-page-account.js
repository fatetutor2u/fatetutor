/* Fate Tutor "My account" page (stage 7b). Talks only to Fate Tutor's own Gate engine.
   Until the accounts open (stage 7f, after the lawyer's check) only the preview on the owner's
   computer talks to the engines; on the live site the page just says accounts are not open yet.
   Nothing is sent unless the visitor presses a button here. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  // The live site talks to Fate Tutor's own engines at api.fatetutor.com (opened 5 Dec 2026);
  // the preview on the owner's computer (port 8521) talks to the test engines on port 8540.
  // Anywhere else (a copy of the page) there are no engines, and the page says accounts are not open.
  const API = location.hostname === "www.fatetutor.com" ? "https://api.fatetutor.com"
    : location.port === "8521" ? location.protocol + "//" + location.hostname + ":8540" : null;
  const LD_KEY = "ft.lifedna";
  // "Sign in with Google" web client (public by design; set up 5 Dec 2026 in Google Cloud project fate-tutor).
  const GOOGLE_CLIENT = "837680051618-avmsgrsq28b8h50cm7d3c7fibdh4uv90.apps.googleusercontent.com";
  const GOOGLE_LOCALE = { en: "en", "zh-hans": "zh-CN", "zh-hant": "zh-TW", id: "id", ms: "ms" };
  let words = {}, language = "en", policy = "";
  // True when the last answer was the Gate's visitor limit (too many requests in one minute).
  let busy = false;

  const t = (key, params) => {
    let text = words[key] || key;
    Object.entries(params || {}).forEach(([k, v]) => { text = text.split("{" + k + "}").join(v); });
    return text;
  };
  const show = (id, on) => { $(id).hidden = !on; };
  const say = (key, params) => { $("ac-status").textContent = key ? t(key, params) : ""; };
  // Whatever went wrong, a visitor who was turned away by the visitor limit is told to wait a minute.
  const fail = (key) => { if (key && busy) key = "pg.account.err.busy"; const e = $("ac-error"); e.textContent = key ? t(key) : ""; e.hidden = !key; };
  const day = (secs) => new Date(secs * 1000).toLocaleDateString(language === "en" ? "en-GB" : language);

  async function api(method, path, body) {
    const headers = { "x-ft": "1" };
    if (body !== undefined) headers["content-type"] = "application/json";
    busy = false;
    let r;
    try {
      r = await fetch(API + path, { method, credentials: "include", headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (e) {
      return { status: 0, data: null, error: "network" };
    }
    let j = {};
    try { j = await r.json(); } catch (e) { j = {}; }
    busy = r.status === 429 && /^too many requests/.test(j.error || "");
    return { status: r.status, data: j.ok === false ? null : (j.data !== undefined ? j.data : j), error: j.error };
  }

  function signedOut() {
    ["ac-consent", "ac-in"].forEach((id) => show(id, false));
    show("ac-signin", true); show("ac-code-box", false);
    $("ac-code").value = "";
  }

  async function signedIn() {
    show("ac-signin", false);
    const c = await api("GET", "/consent");
    if (c.status === 401) return signedOut();
    if (!c.data) return fail("pg.account.err.network");
    policy = c.data.current;
    if (!c.data.agreed) { show("ac-in", false); show("ac-consent", true); return; }
    show("ac-consent", false); show("ac-in", true);
    const mine = (c.data.history || []).filter((h) => h.policy === policy).pop();
    $("ac-agreed").textContent = mine ? t("pg.account.consent.done", { date: day(mine.given) }) : "";
    await drawSaved();
  }

  async function drawSaved() {
    const p = await api("GET", "/profile");
    if (!p.data) return fail(p.status === 401 ? "pg.account.err.login" : "pg.account.err.network");
    $("ac-ld").textContent = p.data.updated ? t("pg.account.saved.when", { date: day(p.data.updated) }) : t("pg.account.saved.none");
    $("ac-birth").textContent = t(p.data.birth_saved ? "pg.account.birth.yes" : "pg.account.birth.no");
    $("ac-forget-birth").hidden = !p.data.birth_saved;
  }

  async function sendCode() {
    fail(""); say("");
    const r = await api("POST", "/auth/email/start", { email: $("ac-email").value, lang: language });
    if (r.status === 200) {
      show("ac-code-box", true);
      $("ac-sent").textContent = r.data.test_code ? t("pg.account.code_test", { code: r.data.test_code }) : t("pg.account.code_sent");
      $("ac-code").focus();
    } else {
      fail({ 400: "pg.account.err.email", 429: "pg.account.err.many", 502: "pg.account.err.mail" }[r.status] || "pg.account.err.network");
    }
  }

  async function verify(event) {
    event.preventDefault(); fail("");
    const r = await api("POST", "/auth/email/verify", { email: $("ac-email").value, code: $("ac-code").value.trim() });
    if (r.status === 200) { $("ac-email").value = ""; return signedIn(); }
    fail(["wrong", "expired", "locked", "none"].includes(r.error) ? "pg.account.err." + r.error : (r.status === 400 ? "pg.account.err.wrong" : "pg.account.err.network"));
  }

  async function googleSignIn(response) {
    fail("");
    const r = await api("POST", "/auth/google", { credential: response && response.credential });
    if (r.status === 200) return signedIn();
    fail("pg.account.err.google");
  }

  // Google's button is loaded only here, only when accounts are reachable, and never pops up by itself.
  function showGoogle() {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client?hl=" + (GOOGLE_LOCALE[language] || "en");
    s.async = true;
    s.onload = () => {
      try {
        google.accounts.id.initialize({ client_id: GOOGLE_CLIENT, callback: googleSignIn, auto_select: false, cancel_on_tap_outside: true });
        google.accounts.id.renderButton($("ac-google-btn"), { theme: "outline", size: "large", text: "signin_with", locale: GOOGLE_LOCALE[language] || "en" });
        show("ac-google", true);
      } catch (e) { show("ac-google", false); }
    };
    document.head.append(s);
  }

  async function agree() {
    const r = await api("POST", "/consent", { policy });
    if (r.status === 200) return signedIn();
    fail("pg.account.err.network");
  }

  // The Life DNA page keeps {kind, version, birth:{date,time,tz,lat,lon,sex}, facts, marks}.
  function keptLifeDna() {
    try { const s = JSON.parse(localStorage.getItem(LD_KEY) || "null"); return s && s.kind === "fate-tutor-life-dna" ? s : null; } catch (e) { return null; }
  }

  async function save() {
    fail(""); say("");
    const s = keptLifeDna();
    if (!s) return say("pg.account.save.nothing");
    const b = s.birth || {};
    const birth = b.date ? { date: b.date, time: b.time || "", notime: !b.time, zone: b.tz, sex: b.sex || "",
      place: typeof b.lat === "number" ? { lat: b.lat, lon: b.lon, tz: b.tz } : null } : null;
    const keep = $("ac-keep-birth").checked && !!birth;
    const r = await api("PUT", "/profile", { life_dna: { facts: s.facts || {}, marks: s.marks || {} }, keep_birth: keep, birth: keep ? birth : null });
    if (r.status !== 200) return fail(r.status === 401 ? "pg.account.err.login" : "pg.account.err.network");
    say("pg.account.save.done");
    drawSaved();
  }

  async function bring() {
    fail("");
    const p = await api("GET", "/profile");
    if (!p.data) return fail("pg.account.err.network");
    const b = p.data.birth;
    const snap = { kind: "fate-tutor-life-dna", version: 1, facts: p.data.life_dna.facts || {}, marks: p.data.life_dna.marks || {},
      birth: b ? { date: b.date, time: b.time || undefined, tz: b.zone || (b.place && b.place.tz), sex: b.sex || undefined,
        lat: b.place ? b.place.lat : undefined, lon: b.place ? b.place.lon : undefined } : null };
    try { localStorage.setItem(LD_KEY, JSON.stringify(snap)); } catch (e) { return fail("pg.account.err.network"); }
    say(b ? "pg.account.bring.done" : "pg.account.bring.no_birth");
  }

  async function forgetBirth() {
    const r = await api("DELETE", "/profile/birth");
    if (r.status !== 200) return fail("pg.account.err.network");
    say("pg.account.birth.removed"); drawSaved();
  }

  async function download() {
    const r = await api("GET", "/account/download");
    if (r.status !== 200 || !r.data) return fail("pg.account.err.network");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(r.data, null, 2)], { type: "application/json" }));
    a.download = "fate-tutor-my-data.json";
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function logout() {
    await api("POST", "/auth/logout", {});
    signedOut(); say("pg.account.signed_out");
  }

  async function removeAll() {
    const r = await api("POST", "/account/delete", { confirm: "delete everything" });
    if (r.status !== 200) return fail("pg.account.err.network");
    $("ac-del-ok").checked = false; $("ac-delete").disabled = true;
    signedOut(); say("pg.account.delete.done");
  }

  async function init() {
    language = document.documentElement.dataset.lang || "en";
    const root = language === "en" ? "../assets/" : "../../assets/";
    try { words = await fetch(root + "i18n/" + language + ".json", { cache: "no-cache" }).then((r) => r.json()); } catch (e) { words = {}; }
    $("lang").addEventListener("change", (e) => { const n = e.target.value; location.href = n === "en" ? "/account/" : "/" + n + "/account/"; });
    if (!API) { show("ac-soon", true); return; }
    $("ac-send").addEventListener("click", sendCode);
    showGoogle();
    $("ac-signin").addEventListener("submit", verify);
    $("ac-agree").addEventListener("change", () => { $("ac-agree-go").disabled = !$("ac-agree").checked; });
    $("ac-agree-go").addEventListener("click", agree);
    $("ac-save").addEventListener("click", save);
    $("ac-bring").addEventListener("click", bring);
    $("ac-forget-birth").addEventListener("click", forgetBirth);
    $("ac-download").addEventListener("click", download);
    $("ac-logout").addEventListener("click", logout);
    $("ac-del-ok").addEventListener("change", () => { $("ac-delete").disabled = !$("ac-del-ok").checked; });
    $("ac-delete").addEventListener("click", removeAll);
    const me = await api("GET", "/auth/me");
    if (me.status === 200) return signedIn();
    if (me.status === 0) fail("pg.account.err.network");
    signedOut();
  }
  init();
})();
