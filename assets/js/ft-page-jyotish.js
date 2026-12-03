/* Fate Tutor Indian astrology (Jyotish) page. The Rust engine sets out the chart in this browser; this
   file reads the form, borrows birth details saved by other Fate Tutor pages, and draws the two South
   Indian charts, the table, the Moon's star-group and the 120-year periods. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const SIGNS = ["mesha", "vrishabha", "mithuna", "kataka", "simha", "kanya", "tula", "vrischika", "dhanus", "makara", "kumbha", "meena"];
  const STARS = ["Ashvini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni",
    "Uttara Phalguni", "Hasta", "Chitra", "Svati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana",
    "Dhanishtha", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"];
  // South Indian square: [row, column] of each sign, Mesha at the top, second from the left, clockwise.
  const CELL = [[0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [3, 3], [3, 2], [3, 1], [3, 0], [2, 0], [1, 0], [0, 0]];
  const DASA_YEARS = { sun: 6, moon: 10, mars: 7, rahu: 18, jupiter: 16, saturn: 19, mercury: 17, ketu: 7, venus: 20 };
  let engine, words = {}, language = "en";
  const t = (key, fallback, params) => {
    let text = words[key] || fallback || key;
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split("{" + name + "}").join(value); });
    return text;
  };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) { return "UTC"; } };
  const dm = (x) => { let d = Math.floor(x), m = Math.round((x - d) * 60); if (m === 60) { d += 1; m = 0; } return d + "°" + String(m).padStart(2, "0") + "′"; };
  const dms = (x) => { const s = Math.round(x * 3600); return Math.floor(s / 3600) + "°" + String(Math.floor(s / 60) % 60).padStart(2, "0") + "′" + String(s % 60).padStart(2, "0") + "″"; };
  const signName = (i) => t("pg.jyotish.sign." + SIGNS[i]);
  const bodyName = (k) => t("pg.jyotish.body." + k);
  const star = (i) => STARS[i];
  const ymd = (years, yearDays) => {
    let days = years * yearDays, y = Math.floor(days / yearDays);
    days -= y * yearDays;
    let m = Math.floor(days / (yearDays / 12));
    let d = Math.round(days - m * (yearDays / 12));
    if (d >= Math.round(yearDays / 12)) { m += 1; d = 0; }
    if (m >= 12) { y += 1; m = 0; }
    return t("pg.jyotish.unit.ymd", "", { y, m, d });
  };

  function savedBirth() {
    let raw = null;
    try { raw = sessionStorage.getItem("ft.birth"); } catch (e) { /* private mode */ }
    if (!raw) { try { if (localStorage.getItem("ft.birth.keep")) raw = localStorage.getItem("ft.birth"); } catch (e) { /* */ } }
    try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }

  function fillForm() {
    const b = savedBirth();
    $("jy-tz").value = zone();
    if (b && b.date) {
      $("jy-date").value = b.date;
      if (b.time && !b.notime) $("jy-time").value = b.time;
      const tz = b.zone || (b.place && b.place.tz);
      if (tz) $("jy-tz").value = tz;
      if (b.place && typeof b.place.lat === "number" && typeof b.place.lon === "number") { $("jy-lat").value = b.place.lat; $("jy-lon").value = b.place.lon; }
      $("jy-saved").hidden = false;
    }
  }

  // One South Indian chart: `at(body)` gives the sign each body sits in.
  function drawChart(box, c, at, lagnaSign, title) {
    box.textContent = "";
    const grid = el("div", "jy-grid");
    grid.setAttribute("role", "img"); grid.setAttribute("aria-label", title);
    for (let s = 0; s < 12; s += 1) {
      const cell = el("div", "jy-cell" + (s === lagnaSign ? " lagna" : ""));
      cell.style.gridRow = CELL[s][0] + 1; cell.style.gridColumn = CELL[s][1] + 1;
      cell.append(el("span", "jy-sname", signName(s).split(" ")[0]));
      const list = el("div", "jy-bodies");
      if (s === lagnaSign) list.append(el("span", "jy-asc", t("pg.jyotish.abbr.asc")));
      c.bodies.filter((b) => at(b) === s).forEach((b) => {
        const tag = el("span", "jy-b " + b.key, t("pg.jyotish.abbr." + b.key) + (b.retrograde && b.key !== "rahu" && b.key !== "ketu" ? "ᴿ" : ""));
        tag.title = bodyName(b.key);
        list.append(tag);
      });
      cell.append(list);
      grid.append(cell);
    }
    const mid = el("div", "jy-mid", title); mid.style.gridRow = "2 / 4"; mid.style.gridColumn = "2 / 4";
    grid.append(mid);
    box.append(grid);
  }

  function drawTable(c) {
    const rows = $("jy-rows"); rows.textContent = "";
    c.bodies.forEach((b) => {
      const tr = el("tr");
      const dig = [b.dignity ? t("pg.jyotish.dignity." + b.dignity) : "", b.vargottama ? t("pg.jyotish.vargottama") : ""].filter(Boolean).join("; ");
      const motion = b.key === "sun" || b.key === "moon" ? "—" : b.key === "rahu" || b.key === "ketu" ? t("pg.jyotish.motion.node") : t("pg.jyotish.motion." + (b.retrograde ? "retrograde" : "direct"));
      tr.append(el("td", "jy-name", bodyName(b.key)), el("td", "", signName(b.sign) + " " + dm(b.degree)), el("td", "jy-num", b.house ? String(b.house) : "—"),
        el("td", "", star(b.nakshatra) + " · " + b.pada), el("td", "", signName(b.navamsa)), el("td", "", motion), el("td", "", dig));
      rows.append(tr);
    });
    if (c.lagna) {
      const l = c.lagna, tr = el("tr", "jy-lagna-row");
      tr.append(el("td", "jy-name", t("pg.jyotish.abbr.asc")), el("td", "", signName(l.sign) + " " + dm(l.degree)), el("td", "jy-num", "1"),
        el("td", "", star(l.nakshatra) + " · " + l.pada), el("td", "", signName(l.navamsa)), el("td", "", "—"), el("td", "", ""));
      rows.append(tr);
    }
  }

  function drawMoon(c) {
    const moon = c.bodies.find((b) => b.key === "moon");
    const first = c.dasa.periods[0];
    $("jy-moon").textContent = t("pg.jyotish.moon.text", "", {
      star: star(moon.nakshatra), pada: moon.pada, lord: bodyName(first.lord), passed: (c.dasa.passed * 100).toFixed(1),
      years: first.years, left: ymd(c.dasa.balance_years, c.dasa.year_days),
    });
  }

  // The Brihat Jataka statement for the Moon's star-group, with its label, review mark and source.
  function drawReading(c) {
    const box = $("jy-reading"); box.textContent = "";
    (c.statements || []).forEach((s) => {
      const a = el("article", "statement");
      a.append(el("p", "text", t("rule." + s.rule)));
      const tags = el("div", "tags");
      tags.append(el("span", "tag tradition", t("label.tradition")), el("span", "tag theme", t("theme." + s.theme)), el("span", "tag review", t("label.review")));
      const src = el("p", "source", t("label.source") + ": " + t("source.kind." + s.source.kind) + " · " + s.source.work + " · " + s.source.passage + " ");
      src.append(el("q", "", s.source.quote));
      a.append(tags, src);
      box.append(a);
    });
  }

  function drawDasa(c) {
    const box = $("jy-dasa"); box.textContent = "";
    const today = new Date().toISOString().slice(0, 10);
    const birth = c.moment.local.slice(0, 10);
    c.dasa.periods.forEach((p, i) => {
      const det = el("details", "jy-period");
      const now = p.start <= today && today < p.end;
      if (now) { det.classList.add("now"); det.open = true; }
      const sum = el("summary");
      sum.append(el("b", "", bodyName(p.lord)), el("span", "jy-num", " " + p.years + " · "),
        el("span", "", (i === 0 ? birth : p.start) + " → " + p.end + (i === 0 ? " (" + t("pg.jyotish.dasa.before") + " " + p.start + ")" : "")));
      if (now) sum.append(el("span", "jy-now", t("pg.jyotish.dasa.now")));
      det.append(sum);
      const tbl = el("table", "mh-table jy-table jy-subs");
      const head = el("tr");
      [["pg.jyotish.col.lord"], ["pg.jyotish.col.from"], ["pg.jyotish.col.to"]].forEach(([k]) => head.append(el("th", "", t(k))));
      const thead = el("thead"); thead.append(head); tbl.append(thead);
      const tb = el("tbody");
      p.subs.forEach((q) => {
        const tr = el("tr", q.start <= today && today < q.end ? "now" : "");
        tr.append(el("td", "", bodyName(q.lord)), el("td", "jy-num", q.start), el("td", "jy-num", q.end));
        tb.append(tr);
      });
      tbl.append(tb);
      const cap = el("p", "soft small", t("pg.jyotish.dasa.subs", "", { lord: bodyName(p.lord) }));
      det.append(cap, tbl);
      box.append(det);
    });
  }

  function drawSteps(c) {
    const out = $("jy-steps"); out.textContent = "";
    const add = (text) => out.append(el("li", "", text));
    add(t("pg.jyotish.step.time", "", { local: c.moment.local, tz: c.moment.tz, utc: c.moment.utc }));
    add(t("pg.jyotish.step.ayan", "", { ayan: dms(c.ayanamsa) }));
    add(t("pg.jyotish.step.sky"));
    if (c.lagna) add(t("pg.jyotish.step.lagna", "", { lagna: signName(c.lagna.sign) + " " + dm(c.lagna.degree) }));
    add(t("pg.jyotish.step.nak"));
    add(t("pg.jyotish.step.dasa", "", { year: t("pg.jyotish.year." + c.dasa.year + ".short") }));
  }

  function cast(event) {
    if (event) event.preventDefault();
    const error = $("jy-error"); error.hidden = true;
    const date = $("jy-date").value, time = $("jy-time").value, tz = $("jy-tz").value.trim();
    const latRaw = $("jy-lat").value, lonRaw = $("jy-lon").value;
    const year = Number(date.slice(0, 4));
    const lat = latRaw === "" ? null : Number(latRaw), lon = lonRaw === "" ? null : Number(lonRaw);
    const bad = !date || !time || !tz || year < 1901 || year > 2099 || (lat === null) !== (lon === null)
      || (lat !== null && !(lat >= -90 && lat <= 90)) || (lon !== null && !(lon >= -180 && lon <= 180));
    if (bad) { error.textContent = t("pg.jyotish.error.input"); error.hidden = false; return; }
    const req = { cmd: "jyotish", date, time, tz, year: $("jy-year").value };
    if (lat !== null) { req.lat = lat; req.lon = lon; }
    let c;
    try { c = engine.call(req); } catch (e) { error.textContent = t("pg.jyotish.error.input"); error.hidden = false; console.error(e); return; }
    $("result").hidden = false;
    const moon = c.bodies.find((b) => b.key === "moon");
    $("result-title").textContent = c.lagna
      ? t("pg.jyotish.title.result", "", { star: star(moon.nakshatra), lagna: signName(c.lagna.sign) })
      : t("pg.jyotish.title.noplace", "", { star: star(moon.nakshatra), moon: signName(moon.sign) });
    $("jy-houses-note").hidden = !!c.lagna;
    const lg = c.lagna ? c.lagna.sign : -1, lg9 = c.lagna ? c.lagna.navamsa : -1;
    drawChart($("jy-d1"), c, (b) => b.sign, lg, "D1");
    drawChart($("jy-d9"), c, (b) => b.navamsa, lg9, "D9");
    drawTable(c); drawMoon(c); drawReading(c); drawDasa(c); drawSteps(c);
    if (event) $("result").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function init() {
    try {
      language = document.documentElement.dataset.lang || "en";
      const assetRoot = language === "en" ? "../assets/" : "../../assets/";
      [engine, words] = await Promise.all([FTEngine.load(assetRoot + "wasm/ft.wasm"), fetch(assetRoot + "i18n/" + language + ".json", { cache: "no-cache" }).then((r) => r.json())]);
      fillForm();
      $("jy-form").addEventListener("submit", cast);
      $("jy-year").addEventListener("change", () => { if ($("jy-date").value && $("jy-time").value) cast(); });
      $("lang").addEventListener("change", (event) => { const next = event.target.value; location.href = next === "en" ? "/jyotish/" : "/" + next + "/jyotish/"; });
      if ($("jy-date").value && $("jy-time").value) cast();
    } catch (error) {
      $("jy-error").textContent = t("pg.jyotish.error.load", "The calculator could not load. Refresh and try again."); $("jy-error").hidden = false; console.error(error);
    }
  }
  init();
})();
