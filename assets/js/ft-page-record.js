/* Fate Tutor Destiny Record page. The Rust engine runs every birth-based tradition in this browser
   (the same commands their own pages send) and returns them side by side; this file draws the cards,
   the theme groups, the comparisons and the timeline. Nothing is blended or scored here. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const SVG = "http://www.w3.org/2000/svg";
  const STARS = ["Ashvini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni",
    "Uttara Phalguni", "Hasta", "Chitra", "Svati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana",
    "Dhanishtha", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"];
  const WSIGNS = ["aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces"];
  const JSIGNS = ["mesha", "vrishabha", "mithuna", "kataka", "simha", "kanya", "tula", "vrischika", "dhanus", "makara", "kumbha", "meena"];
  let engine, words = {}, language = "en", last = null;
  const t = (key, fallback, params) => {
    let text = words[key] || fallback || key;
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split("{" + name + "}").join(value); });
    return text;
  };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) { return "UTC"; } };
  const dms = (x) => { const s = Math.round(x * 3600); return Math.floor(s / 3600) + "°" + String(Math.floor(s / 60) % 60).padStart(2, "0") + "′"; };
  const wsign = (i) => t("pg.western.sign." + WSIGNS[i]);
  const jsign = (i) => t("pg.jyotish.sign." + JSIGNS[i]);
  const tradName = (k) => t("trad." + k + ".name");
  // "a, b and c"; Chinese joins every item with 、.
  const list = (items) => language.startsWith("zh") || items.length < 3 ? items.join(t("pg.record.and", ", "))
    : items.slice(0, -1).join(", ") + t("pg.record.and", ", ") + items[items.length - 1];
  const pageOf = { bazi: "bazi/", zodiac: "zodiac/", numerology: "numerology/", weton: "weton/", ziwei: "ziwei/", qizheng: "qizheng/", western: "western/", jyotish: "jyotish/" };
  const href = (p) => "../" + p;

  function savedBirth() {
    let raw = null;
    try { raw = sessionStorage.getItem("ft.birth"); } catch (e) { /* private mode */ }
    if (!raw) { try { if (localStorage.getItem("ft.birth.keep")) raw = localStorage.getItem("ft.birth"); } catch (e) { /* */ } }
    try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }

  function fillForm() {
    const b = savedBirth();
    $("rc-tz").value = zone();
    if (b && b.date) {
      $("rc-date").value = b.date;
      if (b.time && !b.notime) $("rc-time").value = b.time;
      if (b.notime) $("rc-notime").checked = true;
      const tz = b.zone || (b.place && b.place.tz);
      if (tz) $("rc-tz").value = tz;
      if (b.place && typeof b.place.lat === "number" && typeof b.place.lon === "number") { $("rc-lat").value = b.place.lat; $("rc-lon").value = b.place.lon; }
      if (b.sex === "male" || b.sex === "female") $("rc-sex").value = b.sex;
      $("rc-saved").hidden = false;
    }
  }

  // ------------------------------------------------------------------ cards
  function card(key, lines, ok) {
    const c = el("article", "rc-card");
    c.append(el("h3", "", tradName(key)));
    if (!ok) c.append(el("p", "soft", t("pg.record.needs_time")));
    lines.filter(Boolean).forEach((line) => c.append(el("p", "rc-fact", line)));
    const a = el("a", "rc-open", t("pg.record.open")); a.href = href(pageOf[key]); c.append(a);
    return c;
  }

  function drawCards(r) {
    const box = $("rc-cards"); box.textContent = "";
    const rd = r.traditions.reading, bz = rd.bazi;
    const pillars = [bz.year, bz.month, bz.day, bz.hour].filter(Boolean).map((p) => p.name_zh).join(" ");
    box.append(card("bazi", [t("pg.record.f.pillars", "", { p: pillars }), t("pg.record.f.daymaster", "", { dm: bz.day_master.stem_zh + " " + t("element." + bz.day_master.element) })], true));
    const zy = rd.zodiac.by_start_of_spring;
    box.append(card("zodiac", [t("pg.record.f.animal", "", { animal: t("animal." + zy.animal.toLowerCase()), sb: zy.stem_branch })], true));
    const nm = rd.numerology;
    box.append(card("numerology", [t("pg.record.f.lifepath", "", { n: nm.life_path }), nm.name ? t("pg.record.f.expression", "", { n: nm.name.expression }) : ""], true));
    box.append(card("weton", [t("pg.record.f.weton", "", { name: rd.weton.civil.name, n: rd.weton.civil.neptu })], true));
    const zw = r.traditions.ziwei;
    let zl = [];
    if (zw.ok) {
      const life = zw.data.palaces.find((p) => p.is_life);
      const stars = life.stars.filter((s) => s.major).map((s) => s.name_zh).join("、") || t("pg.record.f.ziwei.empty");
      zl = [t("pg.record.f.ziwei", "", { b: life.branch_zh, stars })];
    }
    box.append(card("ziwei", zl, zw.ok));
    const qz = r.traditions.qizheng;
    box.append(card("qizheng", qz.ok ? [t("pg.record.f.qizheng", "", { life: qz.data.life_zh, sun: qz.data.bodies.find((b) => b.key === "sun").palace_zh })] : [], qz.ok));
    const we = r.traditions.western;
    let wl = [];
    if (we.ok) {
      const s = (k) => wsign(Math.floor(we.data.bodies.find((b) => b.key === k).longitude / 30) % 12);
      wl = [t("pg.record.f.sunmoon", "", { sun: s("sun"), moon: s("moon") }), we.data.houses ? t("pg.record.f.asc", "", { asc: wsign(Math.floor(we.data.houses.asc / 30) % 12) }) : ""];
    }
    box.append(card("western", wl, we.ok));
    const jy = r.traditions.jyotish;
    let jl = [];
    if (jy.ok) {
      const moon = jy.data.bodies.find((b) => b.key === "moon"), sun = jy.data.bodies.find((b) => b.key === "sun");
      const today = new Date().toISOString().slice(0, 10);
      const now = jy.data.dasa.periods.find((p) => p.start <= today && today < p.end);
      jl = [t("pg.record.f.sunmoon", "", { sun: jsign(sun.sign), moon: jsign(moon.sign) }), t("pg.record.f.nak", "", { star: STARS[moon.nakshatra] }),
        jy.data.lagna ? t("pg.record.f.asc", "", { asc: jsign(jy.data.lagna.sign) }) : "", now ? t("pg.record.f.dasa", "", { lord: t("pg.jyotish.body." + now.lord) }) : ""];
    }
    box.append(card("jyotish", jl, jy.ok));
  }

  // ------------------------------------------------------------------ themes
  function statementCard(s) {
    const a = el("article", "statement");
    const text = el("p", "text");
    if (s.tradition === "numerology" && s.params && s.params.position) text.append(el("b", "", t("numerology.position." + s.params.position, "", { number: s.params.number }) + ". "));
    text.append(document.createTextNode(t("rule." + s.rule, "", s.params || {})));
    const tags = el("div", "tags");
    tags.append(el("span", "tag tradition", tradName(s.tradition)), el("span", "tag review", t("label.review")));
    const src = el("p", "source", t("label.source") + ": " + t("source.kind." + s.source.kind) + " · " + s.source.work + " · " + s.source.passage);
    if (s.source.quote) { src.append(" "); src.append(el("q", "", s.source.quote)); }
    a.append(text, tags, src);
    return a;
  }

  function drawThemes(r) {
    $("rc-themes-note").textContent = t("pg.record.themes.note", "", { list: list(r.speaking.map(tradName)) });
    const box = $("rc-themes"); box.textContent = "";
    const silent = [];
    r.themes.forEach((th) => {
      if (!th.count) { silent.push(t("theme." + th.theme)); return; }
      const sec = el("section", "rc-theme");
      const head = el("div", "rc-theme-head");
      head.append(el("h3", "", t("theme." + th.theme)), el("span", "rc-count", t("pg.record.themes.count", "", { n: th.count, of: th.of })));
      sec.append(head);
      const grid = el("div", "statements");
      th.statements.forEach((s) => grid.append(statementCard(s)));
      sec.append(grid);
      box.append(sec);
    });
    $("rc-silent").textContent = silent.length ? t("pg.record.themes.silent", "", { list: silent.join(language.startsWith("zh") ? "、" : ", ") }) : "";
  }

  // ------------------------------------------------------------------ differences
  function sideText(c, side) {
    const s = c[side];
    switch (c.key) {
      case "sun_sign": case "moon_sign": case "rising_sign":
        return [t("pg.record.side." + s.tradition), (s.tradition === "western" ? wsign(s.sign) : jsign(s.sign)) + " · " + dms(s.longitude % 30)];
      case "chinese_year": return [t("pg.record.side." + s.convention), t("animal." + s.animal.toLowerCase()) + " · " + s.stem_branch + " · " + s.year];
      case "calendar_year": return [t("pg.record.side." + s.convention), String(s.year)];
      case "life_path": return [t("pg.record.side." + s.method), String(s.number)];
      default: return [t("pg.record.side." + s.convention), s.name];
    }
  }

  function drawDiffs(r) {
    $("rc-diff-count").textContent = t("pg.record.diff.count", "", { n: r.differ, of: r.comparisons.length });
    const box = $("rc-diffs"); box.textContent = "";
    r.comparisons.forEach((c) => {
      const row = el("article", "rc-diff" + (c.same ? " same" : " differ"));
      const head = el("div", "rc-diff-head");
      head.append(el("h3", "", t("pg.record.cmp." + c.key)), el("span", "rc-badge", t(c.same ? "pg.record.same" : "pg.record.differ")));
      const sides = el("div", "rc-sides");
      ["a", "b"].forEach((k) => { const [label, value] = sideText(c, k); const d = el("div", "rc-side"); d.append(el("span", "soft small", label), el("b", "", value)); sides.append(d); });
      row.append(head, sides, el("p", "soft small", t("pg.record.why." + c.why, "", { gap: c.gap ? dms(c.gap) : "" })));
      box.append(row);
    });
  }

  // ------------------------------------------------------------------ timeline
  function drawTimeline(r) {
    const box = $("rc-timeline"); box.textContent = "";
    if (!r.timeline.length) { box.append(el("p", "soft", t("pg.record.time.none"))); return; }
    const birthYear = Number(r.input.date.slice(0, 4));
    const frac = (iso) => Number(iso.slice(0, 4)) + (Number(iso.slice(5, 7)) - 1) / 12 + (Number(iso.slice(8, 10)) - 1) / 365;
    const rows = r.timeline.map((row) => ({ row, spans: row.spans.map((s) => ({ s, from: s.from ? frac(s.from) : s.from_year, to: s.to ? frac(s.to) : s.to_year })) }));
    const y0 = birthYear, y1 = Math.min(birthYear + 100, Math.max(...rows.flatMap((x) => x.spans.map((s) => s.to))));
    const W = 980, left = 210, right = 16, rowH = 46, top = 26, H = top + rows.length * rowH + 10;
    const X = (y) => left + (y - y0) / (y1 - y0) * (W - left - right);
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", t("pg.record.time.title"));
    const add = (tag, attrs, text) => { const n = document.createElementNS(SVG, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); if (text !== undefined) n.textContent = text; svg.append(n); return n; };
    for (let y = Math.ceil(y0 / 10) * 10; y <= y1; y += 10) {
      add("line", { x1: X(y), y1: top - 6, x2: X(y), y2: H - 6, class: "rc-grid" });
      add("text", { x: X(y), y: top - 10, class: "rc-year" }, String(y));
    }
    rows.forEach(({ row, spans }, i) => {
      const yy = top + i * rowH;
      add("text", { x: 0, y: yy + rowH / 2, class: "rc-rowname" }, t("pg.record.row." + row.cycle));
      spans.forEach(({ s, from, to }, j) => {
        const a = Math.max(from, y0), b = Math.min(to, y1);
        if (b <= a) return;
        const rect = add("rect", { x: X(a), y: yy + 8, width: Math.max(1, X(b) - X(a) - 1), height: rowH - 16, rx: 4, class: "rc-span " + row.tradition + (j % 2 ? " alt" : "") });
        const label = row.tradition === "jyotish" ? t("pg.jyotish.body." + s.label) : s.label;
        const tip = document.createElementNS(SVG, "title");
        tip.textContent = label + " · " + (s.from ? s.from + " → " + s.to : (s.from_age ? s.from_age + "–" + s.to_age + " · " : "") + s.from_year + "–" + (s.to_year - 1));
        rect.append(tip);
        if (X(b) - X(a) > 34) add("text", { x: (X(a) + X(b)) / 2, y: yy + rowH / 2, class: "rc-spanlabel" }, label);
      });
    });
    const now = new Date(), ny = now.getFullYear() + now.getMonth() / 12;
    if (ny > y0 && ny < y1) add("line", { x1: X(ny), y1: top - 6, x2: X(ny), y2: H - 6, class: "rc-today" });
    box.append(svg);
  }

  function build(event) {
    if (event) event.preventDefault();
    const error = $("rc-error"); error.hidden = true;
    const date = $("rc-date").value, notime = $("rc-notime").checked, time = notime ? "" : $("rc-time").value, tz = $("rc-tz").value.trim();
    const latRaw = $("rc-lat").value, lonRaw = $("rc-lon").value, year = Number(date.slice(0, 4));
    const lat = latRaw === "" ? null : Number(latRaw), lon = lonRaw === "" ? null : Number(lonRaw);
    if (!date || !tz || year < 1901 || year > 2099 || (lat === null) !== (lon === null) || (lat !== null && !(lat >= -90 && lat <= 90)) || (lon !== null && !(lon >= -180 && lon <= 180))) {
      error.textContent = t("pg.record.error.input"); error.hidden = false; return;
    }
    const req = { cmd: "destiny_record", date, tz };
    if (time) req.time = time;
    if (lat !== null) { req.lat = lat; req.lon = lon; }
    if ($("rc-sex").value) req.sex = $("rc-sex").value;
    if ($("rc-name").value.trim()) req.name = $("rc-name").value.trim();
    let r;
    try { r = engine.call(req); } catch (e) { error.textContent = t("pg.record.error.input"); error.hidden = false; console.error(e); return; }
    last = r;
    $("result").hidden = false; $("rc-cleared").hidden = true;
    drawCards(r); drawThemes(r); drawDiffs(r); drawTimeline(r);
    if (event) $("result").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function download() {
    if (!last) return;
    const blob = new Blob([JSON.stringify(last, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "fate-tutor-record-" + last.input.date + ".json";
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function forget() {
    try { sessionStorage.removeItem("ft.birth"); localStorage.removeItem("ft.birth"); localStorage.removeItem("ft.birth.keep"); } catch (e) { /* */ }
    $("rc-cleared").hidden = false; $("rc-saved").hidden = true;
  }

  async function init() {
    try {
      language = document.documentElement.dataset.lang || "en";
      const assetRoot = language === "en" ? "../assets/" : "../../assets/";
      [engine, words] = await Promise.all([FTEngine.load(assetRoot + "wasm/ft.wasm"), fetch(assetRoot + "i18n/" + language + ".json", { cache: "no-cache" }).then((r) => r.json())]);
      fillForm();
      $("rc-form").addEventListener("submit", build);
      $("rc-notime").addEventListener("change", () => { $("rc-time").disabled = $("rc-notime").checked; });
      $("rc-time").disabled = $("rc-notime").checked;
      $("rc-download").addEventListener("click", download);
      $("rc-clear").addEventListener("click", forget);
      // Carry the birth used here into Life DNA (this browser tab only, the same shape other pages read).
      $("rc-to-lifedna").addEventListener("click", () => {
        if (!last) return;
        const i = last.input, b = { date: i.date, time: i.time || "", notime: !i.time, zone: i.tz, sex: i.sex || "", name: $("rc-name").value.trim(),
          place: i.lat === null || i.lat === undefined ? null : { lat: i.lat, lon: i.lon, tz: i.tz } };
        try { sessionStorage.setItem("ft.birth", JSON.stringify(b)); } catch (e) { /* private mode */ }
      });
      $("lang").addEventListener("change", (event) => { const next = event.target.value; location.href = next === "en" ? "/record/" : "/" + next + "/record/"; });
      if ($("rc-date").value && ($("rc-time").value || $("rc-notime").checked)) build();
    } catch (error) {
      $("rc-error").textContent = t("pg.record.error.load", "The calculator could not load. Refresh and try again."); $("rc-error").hidden = false; console.error(error);
    }
  }
  init();
})();
