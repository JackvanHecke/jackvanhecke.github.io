import { $, $$, debounce, DOC_TYPES, html, icon, LANGS, mount, setTitle } from "../lib.js";
import { CARD_COLS, sb } from "../api.js";
import { docCard, empty, skeletonGrid } from "../components.js";
import { go } from "../app.js";

const PAGE = 24;
const SORTS = { relevant: "Populair", nieuw: "Nieuwste", prijs_laag: "Prijs laag → hoog", prijs_hoog: "Prijs hoog → laag", beoordeling: "Best beoordeeld", ai_laag: "Minst AI" };

const clean = (q) => q.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[,()"*:\\%]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

export async function render({ app, query, params, name }) {
  const courseId = name === "course" ? Number(params[0]) : null;
  const base = courseId ? `#/vak/${courseId}` : "#/ontdek";
  let course = null;
  if (courseId) {
    const { data } = await sb.from("courses").select("id,name,code,doc_count,school_id,schools(name)").eq("id", courseId).maybeSingle();
    course = data;
  }
  const f = {
    q: query.get("q") || "", school: query.get("school") || "", type: query.get("type") || "",
    lang: query.get("lang") || "", max: Number(query.get("max") || 0), ai: query.get("ai") || "",
    free: query.get("free") === "1", sort: SORTS[query.get("sort")] ? query.get("sort") : "relevant",
  };
  setTitle(course ? course.name : f.q ? `Zoeken: ${f.q}` : "Ontdek samenvattingen");
  const { data: schools } = await sb.from("schools").select("id,name,short").order("name");

  mount(app, html`<div class="wrap page">
    <div class="row between" style="margin-bottom:22px;align-items:end">
      ${course ? html`<div><p class="eyebrow">Vak${course.code ? " · " + course.code : ""} · ${course.schools?.name || ""}</p><h1 style="font-size:clamp(32px,5vw,54px);margin-top:8px"><span class="hl">${course.name}</span></h1>
          <p class="muted" style="margin-top:8px">${course.doc_count} document${course.doc_count === 1 ? "" : "en"} van studenten. <a href="#/verkopen?school=${course.school_id}&vak=${encodeURIComponent(course.name)}${course.code ? "&code=" + encodeURIComponent(course.code) : ""}">Heb jij een samenvatting voor dit vak? Verkoop ze.</a></p>
          <div class="row want-here" id="want-here-box" style="margin-top:14px;gap:12px"></div></div>`
        : html`<div><p class="eyebrow">Ontdekken</p><h1 style="font-size:clamp(32px,5vw,54px);margin-top:8px">${f.q ? html`Resultaten voor <span class="hl">${f.q}</span>` : html`Vind je <span class="hl">samenvatting</span>`}</h1></div>`}
    </div>
    <form class="hero-search" id="bsearch" role="search" style="margin:0 0 24px;max-width:none">
      <label class="sr-only" for="bq">Zoeken</label>
      <input id="bq" name="q" type="search" value="${f.q}" placeholder="Vak, onderwerp, school of prof…" enterkeyhint="search">
      <button class="btn btn-primary" type="submit">${icon("search")}<span class="hide-m">Zoeken</span></button>
    </form>
    <div class="browse">
      <aside class="filters" id="filters" aria-label="Filters">
        <div class="row between show-m"><h3>Filters</h3><button class="icon-btn" type="button" id="close-f" aria-label="Sluit filters">${icon("close")}</button></div>
        <div class="group"><span class="label">School</span>
          <select class="select" id="f-school"><option value="">Alle scholen</option>
            ${(schools || []).map((s) => html`<option value="${s.id}" ${String(s.id) === f.school ? "selected" : ""}>${s.name}</option>`)}</select></div>
        <div class="group"><span class="label">Type</span><div class="chips">
          ${Object.entries(DOC_TYPES).map(([k, v]) => html`<button type="button" class="chip" data-type="${k}" aria-pressed="${f.type === k}">${v}</button>`)}</div></div>
        <div class="group"><span class="label">AI-score</span><div class="chips">
          <button type="button" class="chip" data-ai="" aria-pressed="${!f.ai}">Alles</button>
          <button type="button" class="chip" data-ai="laag" aria-pressed="${f.ai === "laag"}">Enkel menselijk</button>
          <button type="button" class="chip" data-ai="gemiddeld" aria-pressed="${f.ai === "gemiddeld"}">Geen hoge AI</button></div></div>
        <div class="group"><span class="label">Maximumprijs</span>
          <div class="range-row"><input type="range" id="f-max" min="0" max="2000" step="100" value="${f.max || 2000}" aria-label="Maximumprijs">
          <b class="num" id="f-max-l" style="min-width:64px;text-align:right">${f.max && f.max < 2000 ? "€ " + (f.max / 100) : "Alles"}</b></div>
          <label class="check"><input type="checkbox" id="f-free" ${f.free ? "checked" : ""}> Enkel gratis</label></div>
        <div class="group"><span class="label">Taal</span>
          <select class="select" id="f-lang"><option value="">Alle talen</option>${Object.entries(LANGS).map(([k, v]) => html`<option value="${k}" ${f.lang === k ? "selected" : ""}>${v}</option>`)}</select></div>
        <button class="btn btn-ghost" type="button" id="f-reset">Filters wissen</button>
      </aside>
      <section aria-live="polite">
        <div class="result-bar">
          <span class="muted small" id="count">Laden…</span>
          <div class="row">
            <button class="btn btn-sm show-m" type="button" id="open-f">${icon("filter")}Filters</button>
            <label class="sr-only" for="f-sort">Sorteren</label>
            <select class="select" id="f-sort" style="min-height:38px;width:auto;border-radius:999px">${Object.entries(SORTS).map(([k, v]) => html`<option value="${k}" ${f.sort === k ? "selected" : ""}>${v}</option>`)}</select>
          </div>
        </div>
        <div id="results">${skeletonGrid(8)}</div>
        <div style="text-align:center;margin-top:28px"><button class="btn" id="more" hidden>Meer laden</button></div>
      </section>
    </div></div>`);

  const push = (patch) => {
    const n = { ...f, ...patch };
    const p = new URLSearchParams();
    if (n.q) p.set("q", n.q); if (n.school) p.set("school", n.school); if (n.type) p.set("type", n.type);
    if (n.lang) p.set("lang", n.lang); if (n.max && n.max < 2000) p.set("max", String(n.max)); if (n.ai) p.set("ai", n.ai);
    if (n.free) p.set("free", "1"); if (n.sort !== "relevant") p.set("sort", n.sort);
    go(`${base}${p.toString() ? "?" + p : ""}`);
  };
  $("#bsearch").addEventListener("submit", (e) => { e.preventDefault(); push({ q: $("#bq").value.trim() }); });
  $("#f-school").addEventListener("change", (e) => push({ school: e.target.value }));
  $("#f-lang").addEventListener("change", (e) => push({ lang: e.target.value }));
  $("#f-sort").addEventListener("change", (e) => push({ sort: e.target.value }));
  $("#f-free").addEventListener("change", (e) => push({ free: e.target.checked }));
  $$("[data-type]").forEach((b) => b.addEventListener("click", () => push({ type: f.type === b.dataset.type ? "" : b.dataset.type })));
  $$("[data-ai]").forEach((b) => b.addEventListener("click", () => push({ ai: b.dataset.ai })));
  const maxL = $("#f-max-l");
  $("#f-max").addEventListener("input", (e) => { const v = Number(e.target.value); maxL.textContent = v >= 2000 ? "Alles" : "€ " + v / 100; });
  $("#f-max").addEventListener("change", debounce((e) => push({ max: Number(e.target.value) }), 200));
  $("#f-reset").addEventListener("click", () => go(base + (f.q ? "?q=" + encodeURIComponent(f.q) : "")));
  const filters = $("#filters");
  $("#open-f").addEventListener("click", () => filters.classList.add("open"));
  $("#close-f").addEventListener("click", () => filters.classList.remove("open"));

  let page = 0;
  const results = $("#results"), more = $("#more");
  async function load(append) {
    let q = sb.from("documents").select(CARD_COLS, { count: "exact" }).eq("status", "gepubliceerd");
    const term = clean(f.q);
    if (term) q = q.or(`search.wfts(simple).${term},title.ilike.*${term}*,course.ilike.*${term}*`);
    if (courseId) q = q.eq("course_id", courseId);
    if (f.school) q = q.eq("school_id", Number(f.school));
    if (f.type) q = q.eq("doc_type", f.type);
    if (f.lang) q = q.eq("language", f.lang);
    if (f.free) q = q.eq("price_cents", 0); else if (f.max && f.max < 2000) q = q.lte("price_cents", f.max);
    if (f.ai === "laag") q = q.eq("ai_level", "laag"); else if (f.ai === "gemiddeld") q = q.in("ai_level", ["laag", "gemiddeld"]);
    const order = {
      relevant: [["sales_count", false], ["rating_avg", false], ["published_at", false]], nieuw: [["published_at", false]],
      prijs_laag: [["price_cents", true]], prijs_hoog: [["price_cents", false]], beoordeling: [["rating_avg", false], ["rating_count", false]],
      ai_laag: [["ai_score", true]],
    }[f.sort];
    order.forEach(([c, asc]) => { q = q.order(c, { ascending: asc, nullsFirst: false }); });
    const { data, count, error } = await q.range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw error;
    $("#count").textContent = `${count ?? 0} ${count === 1 ? "document" : "documenten"}`;
    if (!append && !data.length) {
      const ask = !courseId && f.q;
      const why = courseId ? "Duid hierboven aan dat je iets zoekt voor dit vak. Verkopers zien dan dat er vraag naar is, en jij ziet het in je account zodra er iets online staat."
        : ask ? "Zet het vak op het Gezocht-bord: verkopers zien dan dat er vraag naar is, en jij ziet het in je account zodra er iets online staat." : "Er zijn nog geen documenten met deze filters.";
      mount(results, empty("search", "Nog niets gevonden", why,
        html`<div class="row" style="justify-content:center">${ask ? html`<a class="btn btn-primary" href="#/gezocht?q=${encodeURIComponent(f.q)}">${icon("search")}Vraag dit vak aan</a>` : ""}
          <a class="btn" href="#/verkopen">${icon("upload")}Verkoop jouw samenvatting</a></div>`));
    } else if (append) {
      results.querySelector(".doc-grid").insertAdjacentHTML("beforeend", data.map(docCard).join(""));
    } else {
      mount(results, html`<div class="doc-grid">${data.map(docCard)}</div>`);
    }
    more.hidden = (page + 1) * PAGE >= (count ?? 0);
  }
  more.addEventListener("click", async () => { more.classList.add("is-loading"); page++; await load(true).finally(() => more.classList.remove("is-loading")); });
  await load(false);
  if (course) { const { wantButton } = await import("./gezocht.js"); const box = $("#want-here-box"); if (box) await wantButton(box, course.id); }
}
