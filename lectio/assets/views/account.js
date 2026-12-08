// Account: profiel, vriendencode, tegoed, privacy (export, verwijderen), uitloggen
import { $, confirmDialog, dialog, errMsg, euro, fmtDate, html, icon, initials, mount, setTitle, toast } from "../lib.js";
import { fn, loadAccount, loadSettings, sb, signOut, siteBase, state } from "../api.js";
import { go, renderShell } from "../app.js";

export async function render({ app }) {
  setTitle("Mijn account");
  await loadAccount();
  const a = state.account, p = a.profile, s = await loadSettings();
  const [{ data: schools }, { data: credits }, { data: wants }] = await Promise.all([
    sb.from("schools").select("id,name").order("name"),
    sb.from("credit_events").select("amount_cents,reason,created_at").eq("user_id", state.user.id).order("created_at", { ascending: false }).limit(10),
    sb.from("wants").select("course_id,created_at,courses(name,doc_count,schools(name))").order("created_at", { ascending: false }),
  ]);
  const found = (wants || []).filter((w) => w.courses?.doc_count > 0).length;
  const refLink = `${siteBase()}#/?ref=${a.referral_code}`;

  mount(app, html`<div class="wrap page"><div class="dash">
    <nav class="side-nav" aria-label="Account">
      <a href="#/account" aria-current="page">${icon("user")}Profiel</a>
      <a href="#/bibliotheek">${icon("book")}Bibliotheek</a>
      <a href="#/favorieten">${icon("heart")}Favorieten</a>
      <a href="#/dashboard">${icon("chart")}Verkopen</a>
      ${a.is_admin ? html`<a href="#/admin">${icon("settings")}Beheer</a>` : ""}
      <button id="logout">${icon("logout")}Uitloggen</button>
    </nav>
    <div class="stack" style="--gap:24px">
      <div class="row" style="gap:18px"><span class="avatar lg">${initials(p.display_name)}</span>
        <div><h1 style="font-size:clamp(28px,4vw,42px)">${p.display_name}</h1><p class="muted">@${p.username} · ${state.user.email}</p></div></div>

      <div class="ref-box" style="margin-top:22px">
        <div class="row" style="gap:10px">${icon("gift")}<b style="font:600 22px var(--display)">Geef je vrienden ${s.referral_discount_pct ?? 15}% korting</b></div>
        <p style="opacity:.85;margin-top:6px">Je vriend krijgt korting op de eerste aankoop met jouw link of code.</p>
        <div class="ref-code">${a.referral_code}</div>
        <div class="row"><button class="btn" id="copy-ref">${icon("copy")}Kopieer link</button><button class="btn btn-ghost" style="color:#fff" id="share-ref">${icon("share")}Delen</button></div>
      </div>

      <div class="card stack" style="margin-top:22px" id="my-wants">
        <div class="row between"><h3 class="card-title" style="margin:0">Gezochte vakken${found ? html` <span class="badge badge-ok">${found} nu online</span>` : ""}</h3>
          <a class="btn btn-sm" href="#/gezocht">${icon("plus")}Vak aanvragen</a></div>
        ${wants?.length ? html`<ul class="want-list compact">${wants.map((w) => html`<li class="want-row">
            <div class="want-main"><a class="want-name" href="#/vak/${w.course_id}" translate="no">${w.courses?.name}</a><div class="faint small" translate="no">${w.courses?.schools?.name || ""}</div></div>
            <div class="want-actions">${w.courses?.doc_count ? html`<a class="btn btn-sm btn-primary" href="#/vak/${w.course_id}">${icon("check")}${w.courses.doc_count} online, bekijk</a>` : html`<span class="badge">Nog niets online</span>`}
              <button class="btn btn-sm btn-ghost" data-unwant="${w.course_id}" aria-label="Niet meer zoeken">${icon("close")}</button></div></li>`)}</ul>`
          : html`<p class="muted small">Zoek je een samenvatting die er nog niet is? Vraag het vak aan op het <a href="#/gezocht">Gezocht-bord</a>. Hier zie je zodra er iets online staat.</p>`}
      </div>

      <div class="grid cols-2" style="margin-top:22px">
        <div class="card stack"><h3 class="card-title">Tegoed</h3><b class="price" style="font-size:38px">${euro(a.credit_cents)}</b>
          <p class="small muted">Wordt automatisch gebruikt bij je volgende aankoop.</p>
          ${credits?.length ? html`<div class="divider"></div>${credits.map((c) => html`<div class="row between small"><span>${{ referral: "Vriend aangebracht", bestelling: "Gebruikt bij bestelling", terugstorting: "Teruggestort", correctie: "Correctie door Lectio" }[c.reason]} · ${fmtDate(c.created_at)}</span><b class="num">${c.amount_cents > 0 ? "+" : ""}${euro(c.amount_cents)}</b></div>`)}` : ""}</div>
        <form class="card stack" id="prof"><h3 class="card-title">Profiel</h3>
          <div class="field"><label for="dn">Weergavenaam</label><input class="input" id="dn" value="${p.display_name}" maxlength="40" required></div>
          <div class="field"><label for="un">Gebruikersnaam</label><input class="input" id="un" value="${p.username}" pattern="[a-z0-9_]{3,24}" maxlength="24" required><span class="hint">Kleine letters, cijfers en _.</span></div>
          <div class="field"><label for="sc">School</label><select class="select" id="sc"><option value="">—</option>${(schools || []).map((x) => html`<option value="${x.id}" ${p.school_id === x.id ? "selected" : ""}>${x.name}</option>`)}</select></div>
          <div class="field"><label for="bio">Over jou</label><textarea class="textarea" id="bio" maxlength="280">${p.bio}</textarea></div>
          <p class="tiny faint">Je profiel is enkel zichtbaar voor anderen als je documenten verkoopt of een review schrijft.</p>
          <button class="btn btn-ink">Opslaan</button></form>
      </div>

      <div class="card stack" style="margin-top:22px"><h3 class="card-title">Privacy & gegevens</h3>
        <label class="check"><input type="checkbox" id="mk" ${a.marketing_ok ? "checked" : ""}><span>Stuur me af en toe nieuws en acties van Lectio (max. 2× per maand).</span></label>
        <div class="row"><button class="btn" id="export">${icon("download")}Download mijn gegevens</button>
          <button class="btn btn-danger" id="delete">${icon("trash")}Verwijder mijn Lectio-account</button></div>
        <p class="tiny faint">Je JAVAC-login blijft bestaan voor je andere JAVAC-apps. Bestellingen worden geanonimiseerd bewaard (boekhoudplicht). Lees het <a href="./privacy/">privacybeleid</a>.</p>
      </div>
    </div></div></div>`);

  $("#logout").addEventListener("click", async () => { await signOut(); renderShell(); go("#/"); });
  $("#copy-ref").addEventListener("click", async () => { await navigator.clipboard.writeText(refLink).catch(() => {}); toast("Link gekopieerd"); });
  $("#share-ref").addEventListener("click", () => navigator.share ? navigator.share({ title: "Lectio", text: `Krijg ${s.referral_discount_pct ?? 15}% korting op je eerste samenvatting met mijn code ${a.referral_code}`, url: refLink }).catch(() => {}) : navigator.clipboard.writeText(refLink).then(() => toast("Link gekopieerd")));
  app.querySelectorAll("[data-unwant]").forEach((b) => b.addEventListener("click", async () => {
    const r = await sb.from("wants").delete().eq("course_id", Number(b.dataset.unwant)).eq("user_id", state.user.id);
    if (r.error) return toast(errMsg(r.error), "error");
    b.closest(".want-row").remove(); toast("Je zoekt dit vak niet meer");
  }));
  $("#mk").addEventListener("change", async (e) => { await sb.rpc("set_marketing", { p_ok: e.target.checked }); toast("Voorkeur opgeslagen"); });
  $("#prof").addEventListener("submit", async (e) => {
    e.preventDefault();
    const r = await sb.from("profiles").update({ display_name: $("#dn").value.trim(), username: $("#un").value.trim().toLowerCase(),
      school_id: Number($("#sc").value) || null, bio: $("#bio").value.trim() }).eq("id", state.user.id);
    if (r.error) return toast(errMsg(r.error), "error");
    await loadAccount(); renderShell(); toast("Profiel opgeslagen");
  });
  $("#export").addEventListener("click", async () => {
    const { data, error } = await sb.rpc("export_my_data");
    if (error) return toast(errMsg(error), "error");
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a2 = document.createElement("a"); a2.href = url; a2.download = "lectio-mijn-gegevens.json"; a2.click(); URL.revokeObjectURL(url);
  });
  $("#delete").addEventListener("click", async () => {
    const v = await dialog({ title: "Account verwijderen", body: html`<p class="muted">Je profiel, favorieten, reviews en niet-verkochte documenten worden definitief verwijderd. Typ <b>VERWIJDER</b> om te bevestigen.</p><input class="input" id="cf" autocomplete="off">`,
      actions: [{ label: "Annuleren", value: null, cls: "btn-ghost" }, { label: "Definitief verwijderen", cls: "btn-danger", value: (d) => d.querySelector("#cf").value }] });
    if (v !== "VERWIJDER") return;
    try { await fn("lectio-delete-account", { confirm: "VERWIJDER" }); await signOut(); renderShell(); toast("Je Lectio-account is verwijderd."); go("#/"); }
    catch (err) { toast(errMsg(err), "error"); }
  });
  void confirmDialog;
}
