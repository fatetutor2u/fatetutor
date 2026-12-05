/* Fate Tutor Life DNA page. The Rust engine builds the Destiny Record in this browser and sets its
   character, strengths, tensions, career and learning sentences beside what the visitor types,
   each side labelled. Nothing is sent anywhere: the profile stays on this page unless the visitor
   keeps it in this browser or downloads it as a file. Nothing is scored or matched. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const KEY = "ft.lifedna";
  const TEXTS = ["self", "strengths", "skills", "working_on", "work_field", "study", "goals"];
  let engine, words = {}, language = "en", last = null, marks = {};
  const t = (key, fallback, params) => {
    let text = words[key] || fallback || key;
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split("{" + name + "}").join(value); });
    return text;
  };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) { return "UTC"; } };
  const tradName = (k) => t("trad." + k + ".name");
  const status = (key) => { $("ld-status").textContent = key ? t(key) : ""; };

  function savedBirth() {
    let raw = null;
    try { raw = sessionStorage.getItem("ft.birth"); } catch (e) { /* private mode */ }
    if (!raw) { try { if (localStorage.getItem("ft.birth.keep")) raw = localStorage.getItem("ft.birth"); } catch (e) { /* */ } }
    try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }

  function fillBirth(b) {
    if (!b || !b.date) return false;
    $("ld-date").value = b.date;
    $("ld-time").value = b.time && !b.notime ? b.time : "";
    $("ld-notime").checked = !!b.notime;
    $("ld-time").disabled = !!b.notime;
    const tz = b.zone || b.tz || (b.place && b.place.tz);
    if (tz) $("ld-tz").value = tz;
    const p = b.place || (typeof b.lat === "number" ? { lat: b.lat, lon: b.lon } : null);
    $("ld-lat").value = p && typeof p.lat === "number" ? p.lat : "";
    $("ld-lon").value = p && typeof p.lon === "number" ? p.lon : "";
    $("ld-sex").value = b.sex === "male" || b.sex === "female" ? b.sex : "";
    $("ld-name").value = b.name || "";
    return true;
  }

  function fillFacts(f) {
    TEXTS.forEach((k) => { $("ld-" + k).value = (f && f[k]) || ""; });
    $("ld-work_years").value = f && typeof f.work_years === "number" ? f.work_years : "";
    document.querySelectorAll('input[name="ld-value"]').forEach((c) => { c.checked = !!(f && f.values && f.values.includes(c.value)); });
  }

  function request() {
    const date = $("ld-date").value, notime = $("ld-notime").checked, time = notime ? "" : $("ld-time").value, tz = $("ld-tz").value.trim();
    const latRaw = $("ld-lat").value, lonRaw = $("ld-lon").value, year = Number(date.slice(0, 4));
    const lat = latRaw === "" ? null : Number(latRaw), lon = lonRaw === "" ? null : Number(lonRaw);
    if (!date || !tz || year < 1901 || year > 2099 || (lat === null) !== (lon === null)) return null;
    const req = { cmd: "life_dna", date, tz, facts: {}, marks };
    if (time) req.time = time;
    if (lat !== null) { req.lat = lat; req.lon = lon; }
    if ($("ld-sex").value) req.sex = $("ld-sex").value;
    if ($("ld-name").value.trim()) req.name = $("ld-name").value.trim();
    TEXTS.forEach((k) => { const v = $("ld-" + k).value.trim(); if (v) req.facts[k] = v; });
    const years = $("ld-work_years").value;
    if (years !== "") req.facts.work_years = Number(years);
    const values = Array.from(document.querySelectorAll('input[name="ld-value"]:checked'), (c) => c.value);
    if (values.length) req.facts.values = values;
    return req;
  }

  function statementCard(row) {
    const s = row.statement;
    const a = el("article", "statement");
    const text = el("p", "text");
    if (s.tradition === "numerology" && s.params && s.params.position) text.append(el("b", "", t("numerology.position." + s.params.position, "", { number: s.params.number }) + ". "));
    text.append(document.createTextNode(t("rule." + s.rule, "", s.params || {})));
    const tags = el("div", "tags");
    tags.append(el("span", "tag tradition", tradName(s.tradition)), el("span", "tag review", t("label.review")));
    const src = el("p", "source", t("label.source") + ": " + t("source.kind." + s.source.kind) + " · " + s.source.work + " · " + s.source.passage);
    if (s.source.quote) { src.append(" "); src.append(el("q", "", s.source.quote)); }
    const mark = el("fieldset", "ld-mark");
    mark.append(el("legend", "", t("pg.lifedna.mark.legend")));
    ["me", "unsure", "not_me"].forEach((m) => {
      const lab = el("label"), input = el("input");
      input.type = "radio"; input.name = "mark-" + row.id; input.value = m; input.checked = row.mark === m;
      input.addEventListener("change", () => { marks[row.id] = m; status(""); });
      lab.append(input, document.createTextNode(t("pg.lifedna.mark." + m)));
      mark.append(lab);
    });
    a.append(text, tags, src, mark);
    return a;
  }

  function toldBox(items, theme) {
    const box = el("div", "ld-told");
    box.append(el("span", "tag told", t("pg.lifedna.label.told")));
    if (!items.length) { box.append(el("p", "soft small", t("pg.lifedna.none.told"))); return box; }
    items.forEach((x) => {
      const p = el("p", "ld-fact");
      if (theme !== "goals") p.append(el("span", "ld-field", t("pg.lifedna.f." + x.field)));
      const v = x.field === "values" ? x.value.map((k) => t("pg.lifedna.value." + k)).join(language.startsWith("zh") ? "、" : ", ") : String(x.value);
      p.append(document.createTextNode(v));
      box.append(p);
    });
    return box;
  }

  function draw(r) {
    const box = $("ld-rows"); box.textContent = "";
    r.rows.forEach((row) => {
      const sec = el("section", "ld-row");
      sec.append(el("h3", "", t("theme." + row.theme)));
      const left = el("div", "statements");
      if (!row.tradition.length) left.append(el("p", "soft small", t(row.theme === "tensions" ? "pg.lifedna.none.tensions" : "pg.lifedna.none.tradition")));
      row.tradition.forEach((x) => left.append(statementCard(x)));
      sec.append(left, toldBox(row.you_told_us, row.theme));
      box.append(sec);
    });
    const g = $("ld-goals-box"); g.textContent = "";
    if (r.goals) {
      const sec = el("section", "ld-row");
      sec.append(el("h3", "", t("pg.lifedna.goals.title")), el("div"), toldBox([{ field: "goals", value: r.goals.value }], "goals"));
      g.append(sec);
    }
    $("ld-dropped").hidden = !r.marks_dropped;
    $("ld-dropped").textContent = r.marks_dropped ? t("pg.lifedna.marks.dropped", "", { n: r.marks_dropped }) : "";
  }

  function build(event) {
    if (event) event.preventDefault();
    const error = $("ld-error"); error.hidden = true;
    const req = request();
    if (!req) { error.textContent = t("pg.lifedna.error.input"); error.hidden = false; return; }
    let r;
    try { r = engine.call(req); } catch (e) { error.textContent = t("pg.lifedna.error.input"); error.hidden = false; console.error(e); return; }
    last = r; marks = Object.assign({}, r.marks);
    $("result").hidden = false; status("");
    draw(r);
    if (event) $("result").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // What is kept: the request (birth, facts and ticks), re-checked by the engine when opened again.
  function snapshot() {
    const req = request();
    if (!req) return null;
    req.marks = marks;
    const check = engine.call(req);
    return { kind: "fate-tutor-life-dna", version: 1, birth: check.input, facts: check.facts, marks: check.marks };
  }

  function restore(saved) {
    if (!saved || saved.kind !== "fate-tutor-life-dna") return false;
    // Brought back from an account without birth details: fill the answers and ticks, and wait for the birth.
    if (!saved.birth) { fillFacts(saved.facts || {}); marks = Object.assign({}, saved.marks || {}); return false; }
    const b = saved.birth;
    fillBirth({ date: b.date, time: b.time || "", notime: !b.time, zone: b.tz, sex: b.sex || "", lat: b.lat, lon: b.lon });
    fillFacts(saved.facts || {});
    marks = Object.assign({}, saved.marks || {});
    build();
    return !$("result").hidden;
  }

  function keep() {
    let snap;
    try { snap = snapshot(); } catch (e) { snap = null; }
    if (!snap) { build(); return; }
    try { localStorage.setItem(KEY, JSON.stringify(snap)); status("pg.lifedna.save.kept"); } catch (e) { status("pg.lifedna.save.failed"); }
  }

  function download() {
    let snap;
    try { snap = snapshot(); } catch (e) { snap = null; }
    if (!snap) return;
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "fate-tutor-life-dna-" + snap.birth.date + ".json";
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function load(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    file.text().then((text) => {
      let saved = null;
      try { saved = JSON.parse(text); } catch (e) { saved = null; }
      status(restore(saved) ? "pg.lifedna.save.loaded" : "pg.lifedna.save.load_bad");
      event.target.value = "";
    });
  }

  function remove() {
    try { localStorage.removeItem(KEY); } catch (e) { /* */ }
    status("pg.lifedna.save.deleted");
  }

  async function init() {
    try {
      language = document.documentElement.dataset.lang || "en";
      const assetRoot = language === "en" ? "../assets/" : "../../assets/";
      [engine, words] = await Promise.all([FTEngine.load(assetRoot + "wasm/ft.wasm"), fetch(assetRoot + "i18n/" + language + ".json", { cache: "no-cache" }).then((r) => r.json())]);
      $("ld-tz").value = zone();
      $("ld-form").addEventListener("submit", build);
      $("ld-notime").addEventListener("change", () => { $("ld-time").disabled = $("ld-notime").checked; });
      document.querySelectorAll('input[name="ld-value"]').forEach((c) => c.addEventListener("change", () => {
        if (document.querySelectorAll('input[name="ld-value"]:checked').length > 5) { c.checked = false; $("ld-error").textContent = t("pg.lifedna.error.values"); $("ld-error").hidden = false; }
      }));
      $("ld-keep").addEventListener("click", keep);
      $("ld-download").addEventListener("click", download);
      $("ld-load").addEventListener("change", load);
      $("ld-delete").addEventListener("click", remove);
      $("lang").addEventListener("change", (event) => { const next = event.target.value; location.href = next === "en" ? "/life-dna/" : "/" + next + "/life-dna/"; });
      let kept = null;
      try { kept = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { kept = null; }
      if (kept && restore(kept)) return;
      if (fillBirth(savedBirth())) { $("ld-saved").hidden = false; }
    } catch (error) {
      $("ld-error").textContent = t("pg.record.error.load", "The calculator could not load. Refresh and try again."); $("ld-error").hidden = false; console.error(error);
    }
  }
  init();
})();
