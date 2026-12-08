// Gezocht-bord: studenten vragen een vak aan, verkopers zien waar vraag naar is.
// Openbaar is enkel het aantal studenten per vak (rpc wanted_courses), nooit wie.
import { $, $$, debounce, errMsg, html, icon, mount, setTitle, toast } from "../lib.js";
import { sb, state } from "../api.js";
import { empty } from "../components.js";
import { go } from "../app.js";

export async function render({ app, query }) {
  setTitle("Gezocht");
  const school = Number(query.get("school")) || null;
  const [{ data: schools }, { data: board, error }, mine] = await Promise.all([
    sb.from("schools").select("id,name,kind").order("kind").order("name"),
    sb.rpc("wanted_courses", { p_school: school, p_limit: 60 }),
    state.user ? sb.from("wants").select("course_id").then((r) => new Set((r.data || []).map((w) => w.course_id))) : new Set(),
  ]);
  if (error) throw error;
  const mySchool = state.account?.profile?.school_id || null;
  const pre = query.get("q") || "";

  mount(app, html`<div class="wrap page">
    <div class="want-head">
      <div><p class="eyebrow">Gezocht-bord</p>
        <h1 style="font-size:clamp(32px,5vw,54px);margin-top:8px">Wat zoeken <span class="hl">studenten</span>?</h1>
        <p class="lead" style="margin-top:12px;max-width:52ch">Zoek je een samenvatting die er nog niet is? Vraag het vak aan. Verkopers zien meteen waar vraag naar is, en jij ziet in je account zodra er iets online staat.</p></div>
      <form class="card stack want-form" id="want-form" novalidate>
        <h2 class="card-title" style="margin:0">Vraag een vak aan</h2>
        <div class="field"><label for="w-school">School</label><select class="select" id="w-school" required><option value="">Kies je school…</option>
          ${["universiteit", "hogeschool", "secundair", "andere"].map((k) => html`<optgroup label="${k[0].toUpperCase() + k.slice(1)}">${(schools || []).filter((x) => x.kind === k).map((x) => html`<option value="${x.id}" ${(school || mySchool) === x.id ? "selected" : ""}>${x.name}</option>`)}</optgroup>`)}</select></div>
        <div class="field"><label for="w-course">Vak</label><input class="input" id="w-course" required autocomplete="off" maxlength="100" value="${pre}" placeholder="Bv. Micro-economie" list="w-course-list"><datalist id="w-course-list"></datalist></div>
        <div class="field"><label for="w-code">Vakcode <span class="faint">(optioneel)</span></label><input class="input" id="w-code" maxlength="20" placeholder="Bv. D0H31A" autocapitalize="characters"></div>
        <button class="btn btn-primary">${icon("search")}Ik zoek dit</button>
        <p class="tiny faint">Anderen zien enkel hoeveel studenten een vak zoeken, nooit wie.</p>
      </form>
    </div>

    <div class="row between" style="margin:34px 0 14px;align-items:end">
      <h2 style="font-size:30px">${board?.length ? "Meest gezocht" : "Nog niets gezocht"}</h2>
      <label class="sr-only" for="w-filter">School</label>
      <select class="select" id="w-filter" style="width:auto;min-height:40px;border-radius:999px"><option value="">Alle scholen</option>
        ${(schools || []).map((x) => html`<option value="${x.id}" ${school === x.id ? "selected" : ""}>${x.name}</option>`)}</select>
    </div>
    ${board?.length ? html`<ul class="want-list">${board.map((c) => {
      const has = mine.has(c.course_id);
      return html`<li class="want-row">
        <div class="want-count"><b class="num">${c.wanted}</b><span>${c.wanted === 1 ? "student" : "studenten"}</span></div>
        <div class="want-main"><a class="want-name" href="#/vak/${c.course_id}" translate="no">${c.name}</a>
          <div class="faint small" translate="no">${c.school}${c.code ? " · " + c.code : ""}</div>
          ${c.doc_count ? html`<a class="badge badge-ok" href="#/vak/${c.course_id}" style="margin-top:6px">${icon("check")}${c.doc_count} ${c.doc_count === 1 ? "document" : "documenten"} online</a>`
            : html`<span class="badge badge-brand" style="margin-top:6px">Nog niets online</span>`}</div>
        <div class="want-actions">
          <button class="btn btn-sm ${has ? "btn-soft" : ""}" data-want="${c.course_id}" aria-pressed="${has}">${has ? icon("check") : icon("plus")}${has ? "Jij zoekt dit" : "Ik zoek dit ook"}</button>
          <a class="btn btn-sm btn-ink" href="#/verkopen?school=${c.school_id}&vak=${encodeURIComponent(c.name)}${c.code ? "&code=" + encodeURIComponent(c.code) : ""}">${icon("upload")}Ik heb dit</a>
          ${state.account?.is_admin ? html`<button class="btn btn-sm btn-ghost" data-drop="${c.course_id}" aria-label="Van het bord halen">${icon("trash")}</button>` : ""}
        </div></li>`;
    })}</ul>`
      : empty("search", "Het bord is nog leeg", "Vraag als eerste een vak aan. Hoe meer studenten een vak zoeken, hoe sneller iemand een samenvatting uploadt.")}
  </div>`);

  const needLogin = () => { if (state.user) return false; go(`#/login?next=${encodeURIComponent("#/gezocht")}`); return true; };

  const list = $("#w-course-list");
  const suggest = debounce(async () => {
    const { data } = await sb.rpc("suggest_courses", { p_school: Number($("#w-school").value) || null, p_query: $("#w-course").value, p_limit: 8 });
    mount(list, html`${(data || []).map((c) => html`<option value="${c.name}">${c.code ? c.code + " · " : ""}${c.doc_count} document${c.doc_count === 1 ? "" : "en"}</option>`)}`);
  }, 180);
  $("#w-course").addEventListener("input", suggest);
  $("#w-code").addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase().replace(/\s/g, ""); });
  $("#w-filter").addEventListener("change", (e) => go(`#/gezocht${e.target.value ? "?school=" + e.target.value : ""}`));

  $("#want-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (needLogin()) return;
    const sc = Number($("#w-school").value), name = $("#w-course").value.trim();
    if (!sc) { $("#w-school").focus(); return toast("Kies je school", "error"); }
    if (name.length < 2) { $("#w-course").focus(); return toast("Vul het vak in", "error"); }
    const btn = e.submitter; btn?.classList.add("is-loading");
    const { data, error: err } = await sb.rpc("want_course", { p_school: sc, p_name: name, p_code: $("#w-code").value || null });
    btn?.classList.remove("is-loading");
    if (err) return toast(errMsg(err), "error");
    if (data.doc_count > 0) { toast("Goed nieuws: er staat al iets online voor dit vak."); go(`#/vak/${data.course_id}`); return; }
    toast(data.wanted > 1 ? `Genoteerd. Je bent niet alleen: ${data.wanted} studenten zoeken dit vak.` : "Genoteerd. Je ziet het in je account zodra er iets online staat.");
    go(`#/gezocht?school=${sc}`);
  });

  $$("[data-want]").forEach((b) => b.addEventListener("click", async () => {
    if (needLogin()) return;
    const id = Number(b.dataset.want), on = b.getAttribute("aria-pressed") === "true";
    const r = on ? await sb.from("wants").delete().eq("course_id", id).eq("user_id", state.user.id)
                 : await sb.rpc("want_course_id", { p_course: id });
    if (r.error) return toast(errMsg(r.error), "error");
    const count = b.closest(".want-row").querySelector(".want-count b");
    const n = on ? Math.max(0, Number(count.textContent) - 1) : r.data;
    count.textContent = String(n);
    b.closest(".want-row").querySelector(".want-count span").textContent = n === 1 ? "student" : "studenten";
    b.setAttribute("aria-pressed", String(!on)); b.classList.toggle("btn-soft", !on);
    mount(b, html`${icon(on ? "plus" : "check")}${on ? "Ik zoek dit ook" : "Jij zoekt dit"}`);
    toast(on ? "Je zoekt dit vak niet meer" : "Genoteerd. Je ziet het in je account zodra er iets online staat.");
  }));

  $$("[data-drop]").forEach((b) => b.addEventListener("click", async () => {
    const r = await sb.from("wants").delete().eq("course_id", Number(b.dataset.drop));
    if (r.error) return toast(errMsg(r.error), "error");
    b.closest(".want-row").remove(); toast("Van het bord gehaald");
  }));
}

/** Kleine knop voor een vakpagina: "Ik zoek dit ook" met het aantal. */
export async function wantButton(box, courseId) {
  const [{ data: n }, mine] = await Promise.all([
    sb.rpc("course_demand", { p_course: courseId }),
    state.user ? sb.from("wants").select("course_id").eq("course_id", courseId).maybeSingle().then((r) => !!r.data) : false,
  ]);
  let count = n || 0, on = mine;
  const paint = () => mount(box, html`<button class="btn btn-sm ${on ? "btn-soft" : ""}" id="want-here" aria-pressed="${on}">${icon(on ? "check" : "plus")}${on ? "Jij zoekt dit vak" : "Ik zoek iets voor dit vak"}</button>
    ${count ? html`<span class="faint small">${count === 1 ? "1 student zoekt dit vak" : `${count} studenten zoeken dit vak`}</span>` : ""}`);
  paint();
  box.addEventListener("click", async (e) => {
    if (!e.target.closest("#want-here")) return;
    if (!state.user) { go(`#/login?next=${encodeURIComponent("#/vak/" + courseId)}`); return; }
    const r = on ? await sb.from("wants").delete().eq("course_id", courseId).eq("user_id", state.user.id)
                 : await sb.rpc("want_course_id", { p_course: courseId });
    if (r.error) return toast(errMsg(r.error), "error");
    count = on ? Math.max(0, count - 1) : r.data; on = !on; paint();
    toast(on ? "Genoteerd. Je ziet het in je account zodra er iets online staat." : "Je zoekt dit vak niet meer");
  });
}
