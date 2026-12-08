import { $, currentYear, debounce, DOC_TYPES, errMsg, euro, gauge, html, icon, LANGS, mount, raw, setTitle, toast, AI_LABEL, fmtDec } from "../lib.js";
import { fn, loadSettings, sb, state } from "../api.js";
import { docxInfo, pdfPreviews, sniff } from "../files.js";
import { bindEarnCalc, earnCalc } from "../components.js";

const MAX = 50 * 1024 * 1024;

export async function render({ app, query }) {
  setTitle("Verkopen");
  const s = await loadSettings();
  const pct = s.commission_pct ?? 20;
  if (!state.user) {
    mount(app, html`<div class="wrap page"><div class="hero-grid" style="align-items:center">
      <div><p class="eyebrow">Verkopen op Lectio</p><h1 style="margin-top:12px">Verdien met je <span class="hl">samenvattingen</span>.</h1>
        <p class="lead" style="margin-top:18px">Upload je PDF of Word, kies je prijs en hou ${100 - pct}% van elke verkoop. Uitbetaling op je rekening vanaf ${euro(s.payout_min_cents ?? 1000)}.</p>
        <div class="row" style="margin-top:26px"><a class="btn btn-primary btn-lg" href="#/login?next=%23%2Fverkopen">${icon("upload")}Inloggen en uploaden</a><a class="btn btn-lg" href="#/hoe-het-werkt">Hoe werkt het?</a></div></div>
      <div class="card"><h3>Wat mag je uploaden?</h3><ul class="signal-list human" style="margin-top:14px">
        <li><span>Samenvattingen, notities en uitgewerkte oefeningen die je <b>zelf</b> maakte</span></li>
        <li><span>Zelfgemaakte oefen- en examenvragen, flashcards, schema's</span></li>
        <li><span>Met AI geholpen? Mag, maar vink het aan: transparantie is onze regel</span></li></ul>
        <ul class="signal-list" style="margin-top:14px"><li><span>Geen slides of cursussen van docenten, gescande handboeken, echte niet-vrijgegeven examens of werk van anderen</span></li></ul></div>
    </div>
    <section class="section" style="padding-bottom:0"><div class="cta-band">
      <div><p class="eyebrow" style="color:var(--mark)">Rekenvoorbeeld</p><h2 style="margin-top:12px">Echt geld, geen premiumdagen.</h2>
        <p>Op Lectio krijg je ${100 - pct}% van elke verkoop op je rekening. Geen punten, geen gratis maand: euro's. Je kiest zelf de prijs, en je document blijft verkopen zolang het online staat.</p>
        <a class="btn btn-primary btn-lg" style="margin-top:22px" href="#/gezocht">${icon("search")}Bekijk wat studenten zoeken</a></div>
      ${earnCalc(pct)}</div></section></div>`);
    bindEarnCalc(app, pct);
    return;
  }

  const [{ data: schools }, { data: left }] = await Promise.all([
    sb.from("schools").select("id,name,short,kind").order("kind").order("name"),
    sb.rpc("uploads_left_today"),
  ]);
  const prof = state.account?.profile || {};
  const preSchool = Number(query.get("school")) || prof.school_id || null;
  const preCourse = (query.get("vak") || "").slice(0, 100), preCode = (query.get("code") || "").slice(0, 20);
  const years = Array.from({ length: 6 }, (_, i) => { const y = Number(currentYear().slice(0, 4)) - i; return `${y}-${y + 1}`; });

  mount(app, html`<div class="wrap page" style="max-width:980px">
    <p class="eyebrow">Nieuw document</p>
    <h1 style="font-size:clamp(32px,5vw,52px);margin:8px 0 6px">Verkoop je <span class="hl">samenvatting</span></h1>
    <p class="muted">Nog <b>${left ?? s.uploads_per_day ?? 5}</b> van ${s.uploads_per_day ?? 5} uploads vandaag. Elk document wordt eerst door de AI-check nagekeken voor het online komt.</p>
    <div class="stepper" style="margin-top:22px" aria-hidden="true"><span class="on" id="st1"></span><span id="st2"></span><span id="st3"></span></div>

    <section id="step-file">
      <label class="dropzone" id="drop" tabindex="0">
        <input type="file" id="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden>
        <span class="big-ic">${icon("upload")}</span>
        <b style="font:600 22px var(--display)">Sleep je bestand hierheen</b>
        <span class="muted">of tik om te kiezen · PDF of Word (.docx) · max. 50 MB</span>
      </label>
      <div id="file-info" style="margin-top:16px"></div>
      <div id="demand" style="margin-top:22px"></div>
    </section>

    <form id="form" class="card stack" style="margin-top:22px" hidden novalidate>
      <h2 class="card-title">Over je document</h2>
      <div class="field"><label for="title">Titel</label><input class="input" id="title" required minlength="5" maxlength="120" placeholder="Bv. Volledige samenvatting Micro-economie H1–H8"><span class="hint">Tip: vermeld hoofdstukken of het jaar, kopers zoeken daarop.</span></div>
      <div class="form-grid">
        <div class="field"><label for="school">School</label><select class="select" id="school" required><option value="">Kies je school…</option>
          ${["universiteit", "hogeschool", "secundair", "andere"].map((k) => html`<optgroup label="${k[0].toUpperCase() + k.slice(1)}">${(schools || []).filter((x) => x.kind === k).map((x) => html`<option value="${x.id}" ${preSchool === x.id ? "selected" : ""}>${x.name}</option>`)}</optgroup>`)}</select></div>
        <div class="field" style="position:relative"><label for="program">Opleiding</label><input class="input" id="program" autocomplete="off" maxlength="100" placeholder="Bv. Handelsingenieur" list="program-list"><datalist id="program-list"></datalist><span class="hint">Typ zelf; bestaande opleidingen worden voorgesteld.</span></div>
      </div>
      <div class="form-grid">
        <div class="field"><label for="course">Vak</label><input class="input" id="course" required autocomplete="off" maxlength="100" value="${preCourse}" placeholder="Bv. Micro-economie" list="course-list"><datalist id="course-list"></datalist><span class="hint" id="course-hint">Bestaat het vak al, dan koppelen we het automatisch (hoofdletters, spaties en streepjes tellen niet).</span><span class="want-hint" id="course-demand" hidden></span></div>
        <div class="field"><label for="code">Vakcode <span class="faint">(optioneel)</span></label><input class="input" id="code" maxlength="20" value="${preCode}" placeholder="Bv. D0H31A" autocapitalize="characters"><span class="hint">Staat in je studieprogramma; zo vinden medestudenten je document sneller.</span></div>
      </div>
      <div class="form-grid">
        <div class="field"><label for="type">Type</label><select class="select" id="type">${Object.entries(DOC_TYPES).map(([k, v]) => html`<option value="${k}">${k === "examenvragen" ? "Oefen-/examenvragen (zelfgemaakt)" : v}</option>`)}</select></div>
        <div class="field"><label for="year">Academiejaar</label><select class="select" id="year">${years.map((y) => html`<option>${y}</option>`)}</select></div>
        <div class="field"><label for="lang">Taal</label><select class="select" id="lang">${Object.entries(LANGS).map(([k, v]) => html`<option value="${k}">${v}</option>`)}</select></div>
      </div>
      <div class="field"><label for="desc">Beschrijving</label><textarea class="textarea" id="desc" maxlength="2000" placeholder="Wat staat erin? Welke hoofdstukken? Wat maakt het handig voor het examen?"></textarea></div>
      <div class="form-grid" style="align-items:start">
        <div class="field"><label for="price">Prijs</label>
          <div class="seg" style="margin-bottom:8px"><button type="button" id="paid" aria-pressed="true">Betaald</button><button type="button" id="free" aria-pressed="false">Gratis</button></div>
          <div class="price-input" id="price-wrap"><span>€</span><input class="input" id="price" inputmode="decimal" value="5,99" aria-describedby="price-hint"></div>
          <span class="hint" id="price-hint">Tussen ${euro(s.min_price_cents ?? 199)} en ${euro(s.max_price_cents ?? 4999)}. Populair: € 4,99 – € 8,99.</span></div>
        <div class="panel"><div class="label" style="margin-bottom:8px">Jij verdient per verkoop</div>
          <div class="earn-preview"><span>Prijs</span><b id="e-price">€ 5,99</b><span>Commissie Lectio (${pct}%)</span><b id="e-comm"></b>
          <span style="font-weight:700">Voor jou</span><b class="price" style="font-size:24px;color:var(--ok)" id="e-you"></b></div>
          <p class="tiny faint" style="margin-top:8px">Koopt iemand met een vriendencode (${s.referral_discount_pct ?? 15}% korting), dan gaat die korting van jouw deel af. Andere kortingen betaalt Lectio.</p></div>
      </div>
      <label class="check"><input type="checkbox" id="ai-declared"><span><b>Ik heb AI gebruikt</b> (bv. ChatGPT) om dit document (deels) te maken. <span class="faint">Mag, maar kopers zien dit.</span></span></label>
      <label class="check"><input type="checkbox" id="rights" required><span>Ik heb dit document zelf gemaakt. Het bevat geen slides of cursussen van docenten, gescande handboeken, echte niet-vrijgegeven examens of werk van anderen. Ik ga akkoord met de <a href="./voorwaarden/" target="_blank" rel="noopener">voorwaarden</a>.</span></label>
      <button class="btn btn-primary btn-lg" type="submit" id="submit">${icon("shield")}Uploaden en AI-check starten</button>
    </form>
    <section id="step-done" hidden></section>
  </div>`);

  let file = null, kind = null, previews = [], pages = null;
  const drop = $("#drop"), input = $("#file");
  const pick = async (f) => {
    if (!f) return;
    if (f.size > MAX) return toast("Bestand groter dan 50 MB.", "error");
    kind = await sniff(f);
    if (!kind) return toast("Enkel echte PDF- of Word-bestanden (.docx) zijn toegelaten.", "error");
    file = f; previews = []; pages = null;
    mount($("#file-info"), html`<div class="file-pill"><span class="ext ${kind}">${kind.toUpperCase()}</span><div style="flex:1;min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${f.name}</b><span class="faint small" id="f-meta">${fmtDec(f.size / 1048576)} MB · voorbeeld maken…</span></div><button type="button" class="btn btn-ghost btn-sm" id="f-change">Wijzig</button></div><div class="thumbs" id="thumbs" style="margin-top:12px"></div>`);
    $("#f-change").addEventListener("click", () => input.click());
    $("#form").hidden = false; $("#st2").classList.add("on"); drop.hidden = true;
    if (!$("#title").value) $("#title").value = f.name.replace(/\.(pdf|docx)$/i, "").replace(/[_-]+/g, " ").slice(0, 120);
    try {
      if (kind === "pdf") {
        const r = await pdfPreviews(f, 3); previews = r.previews; pages = r.pages;
        mount($("#thumbs"), html`${previews.map((p, i) => html`<img src="${p.url}" alt="Voorbeeld pagina ${i + 1}">`)}`);
      } else { const r = await docxInfo(f); pages = r.pages; }
      $("#f-meta").textContent = `${fmtDec(f.size / 1048576)} MB · ${pages} pagina's${kind === "pdf" ? " · eerste " + previews.length + " als gratis voorbeeld" : ""}`;
    } catch (e) { console.warn(e); $("#f-meta").textContent = "Voorbeeld kon niet gemaakt worden; je kan wel gewoon uploaden."; }
  };
  input.addEventListener("change", () => pick(input.files[0]));
  drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("is-over"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("is-over"); }));
  drop.addEventListener("drop", (e) => pick(e.dataTransfer.files[0]));

  // prijs + verdiensten
  let free = false;
  const cents = () => free ? 0 : Math.round(Number(($("#price").value || "0").replace(",", ".").replace(/[^0-9.]/g, "")) * 100);
  const upd = () => { const c = cents(), you = Math.round(c * (100 - pct) / 100); $("#e-price").textContent = euro(c); $("#e-comm").textContent = "– " + euro(c - you); $("#e-you").textContent = euro(you); };
  $("#price").addEventListener("input", upd); upd();
  $("#paid").addEventListener("click", () => { free = false; $("#paid").setAttribute("aria-pressed", "true"); $("#free").setAttribute("aria-pressed", "false"); $("#price-wrap").hidden = false; upd(); });
  $("#free").addEventListener("click", () => { free = true; $("#free").setAttribute("aria-pressed", "true"); $("#paid").setAttribute("aria-pressed", "false"); $("#price-wrap").hidden = true; upd(); });

  // suggesties vak/opleiding
  const suggest = (rpc, inputEl, listEl) => debounce(async () => {
    const school = Number($("#school").value) || null;
    const { data } = await sb.rpc(rpc, { p_school: school, p_query: inputEl.value, p_limit: 8 });
    mount(listEl, html`${(data || []).map((c) => html`<option value="${c.name}">${c.code ? c.code + " · " : ""}${c.doc_count} document${c.doc_count === 1 ? "" : "en"}</option>`)}`);
  }, 180);
  const sc = suggest("suggest_courses", $("#course"), $("#course-list")), sp = suggest("suggest_programs", $("#program"), $("#program-list"));
  $("#course").addEventListener("input", sc); $("#program").addEventListener("input", sp);
  $("#school").addEventListener("change", () => { sc(); sp(); });
  $("#code").addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase().replace(/\s/g, ""); });

  // Vraag van studenten (Gezocht-bord): toon wat er aan je school gezocht wordt en hoeveel studenten dit vak zoeken.
  let board = [];
  const key = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const demandHint = () => {
    const el = $("#course-demand"), k = key($("#course").value), sc = Number($("#school").value);
    const hit = k.length >= 2 && board.find((c) => c.school_id === sc && key(c.name) === k);
    el.hidden = !hit;
    if (hit) mount(el, html`${icon("users")}${hit.wanted === 1 ? "1 student zoekt dit vak" : `${hit.wanted} studenten zoeken dit vak`}${hit.doc_count ? "" : " — en er is nog niets online"}`);
  };
  const loadDemand = async () => {
    const sc = Number($("#school").value) || null;
    const { data } = await sb.rpc("wanted_courses", { p_school: sc, p_limit: 100 });
    board = data || [];
    const open = board.filter((c) => !c.doc_count).slice(0, 8);
    mount($("#demand"), open.length ? html`<div class="panel"><div class="label" style="margin-bottom:10px">${icon("search")} Hier zoeken studenten nu iets voor${sc ? " aan je school" : ""}</div>
      <div class="chips">${open.map((c) => html`<button type="button" class="chip" data-pick="${c.course_id}" translate="no">${c.name} · ${c.wanted}</button>`)}</div>
      <p class="tiny faint" style="margin-top:10px">Tik een vak aan om het in te vullen. Studenten die het zochten, zien het meteen in hun account. <a href="#/gezocht">Hele Gezocht-bord</a></p></div>` : "");
    $("#demand").querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => {
      const c = board.find((x) => x.course_id === Number(b.dataset.pick));
      $("#school").value = String(c.school_id); $("#course").value = c.name; $("#code").value = c.code || "";
      toast(`Vak ingevuld: ${c.name}. Kies nu je bestand.`); demandHint(); if (!file) input.click();
    }));
    demandHint();
  };
  $("#course").addEventListener("input", debounce(demandHint, 200));
  $("#school").addEventListener("change", loadDemand);
  loadDemand();

  $("#form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const req = [["#title", (v) => v.trim().length >= 5, "Titel: minstens 5 tekens"], ["#school", (v) => !!v, "Kies je school"],
      ["#course", (v) => v.trim().length >= 2, "Vul het vak in"]];
    for (const [sel, ok, msg] of req) { const el = $(sel); if (!ok(el.value)) { el.classList.add("is-invalid"); el.focus(); return toast(msg, "error"); } el.classList.remove("is-invalid"); }
    if (!file) return toast("Kies eerst een bestand.", "error");
    if (!$("#rights").checked) { $("#rights").focus(); return toast("Bevestig dat het document van jou is.", "error"); }
    const c = cents();
    if (c && (c < (s.min_price_cents ?? 199) || c > (s.max_price_cents ?? 4999))) return toast("Kies een prijs binnen de grenzen.", "error");
    const btn = $("#submit"); btn.classList.add("is-loading");
    const school = Number($("#school").value);
    try {
      const { data: course, error: ce } = await sb.rpc("upsert_course", { p_school: school, p_name: $("#course").value, p_code: $("#code").value || null });
      if (ce) throw ce;
      let programId = null;
      if ($("#program").value.trim().length >= 2) {
        const { data: prog, error: pe } = await sb.rpc("upsert_program", { p_school: school, p_name: $("#program").value });
        if (pe) throw pe; programId = prog.id;
      }
      const { data: doc, error: de } = await sb.from("documents").insert({
        title: $("#title").value.trim(), description: $("#desc").value.trim(), school_id: school, course: course.name,
        course_id: course.id, program_id: programId, academic_year: $("#year").value, doc_type: $("#type").value,
        language: $("#lang").value, price_cents: c, ai_declared: $("#ai-declared").checked, file_ext: kind,
      }).select("id").single();
      if (de) throw de;
      const uid = state.user.id;
      const up = await sb.storage.from("lectio-documents").upload(`${uid}/${doc.id}.${kind}`, file, {
        contentType: kind === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document", upsert: false });
      if (up.error) throw up.error;
      for (const [i, p] of previews.entries()) {
        await sb.storage.from("lectio-previews").upload(`${uid}/${doc.id}/p${i + 1}.${p.ext}`, p.blob, { contentType: p.blob.type, upsert: false });
      }
      $("#form").hidden = true; $("#step-file").hidden = true; $("#st3").classList.add("on");
      const done = $("#step-done"); done.hidden = false;
      mount(done, html`<div class="card" style="text-align:center;padding:40px"><div class="skeleton" style="width:132px;height:132px;border-radius:50%;margin:0 auto 18px"></div>
        <h2 style="font-size:28px">AI-check bezig…</h2><p class="muted" style="margin-top:8px">We lezen je document, bepalen de AI-score en maken een inhoudstafel. Dit duurt meestal minder dan een minuut.</p></div>`);
      const res = await fn("lectio-analyze", { document_id: doc.id });
      showResult(done, doc.id, res);
    } catch (err) { btn.classList.remove("is-loading"); toast(errMsg(err), "error"); }
  });
}

function showResult(box, id, r) {
  const ok = r.status === "gepubliceerd";
  mount(box, html`<div class="card stack" style="text-align:center;padding:clamp(24px,5vw,48px);justify-items:center;display:grid">
    ${r.ai_score != null ? gauge(r.ai_score, r.ai_level) : ""}
    <h2 style="font-size:30px">${ok ? "Je document staat online 🎉" : r.status === "controle" ? "Even in controle" : "Niet gepubliceerd"}</h2>
    <p class="muted" style="max-width:52ch">${ok ? raw(`AI-check: <b>${AI_LABEL[r.ai_level] || ""}</b> (${r.ai_score}/100). Kopers zien deze score op je documentpagina.`)
      : r.status === "controle" ? `Ons team bekijkt je document nog: ${r.reason || ""}. Je krijgt bericht zodra het online staat.` : r.reason || "Je document voldoet niet aan de regels."}</p>
    <div class="row" style="justify-content:center">${ok ? html`<a class="btn btn-primary" href="#/document/${id}">Bekijk je pagina</a>` : ""}<a class="btn" href="#/dashboard">Naar je dashboard</a><a class="btn btn-ghost" href="#/verkopen" data-again>Nog een uploaden</a></div>
  </div>`);
}
