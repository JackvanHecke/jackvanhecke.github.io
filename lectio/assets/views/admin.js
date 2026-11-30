// Beheer — enkel voor admins (server controleert via is_admin() in elke functie en policy)
import { $, aiChip, confirmDialog, dialog, errMsg, euro, fmtDate, html, icon, mount, priceLabel, setTitle, toast } from "../lib.js";
import { fn, sb, state } from "../api.js";
import { go } from "../app.js";

const TABS = [["overzicht", "chart", "Overzicht"], ["controle", "shield", "Moderatie"], ["meldingen", "flag", "Meldingen"],
  ["terugbetalingen", "euro", "Terugbetalingen"], ["uitbetalingen", "inbox", "Uitbetalingen"], ["kortingen", "tag", "Kortingscodes"],
  ["gebruikers", "users", "Gebruikers"], ["vakken", "book", "Vakken"], ["instellingen", "settings", "Instellingen"], ["handleiding", "info", "Handleiding"]];

export async function render({ app, query }) {
  setTitle("Beheer");
  if (!state.account?.is_admin) { mount(app, html`<div class="wrap page"><div class="empty"><div class="art">${icon("lock")}</div><h3>Geen toegang</h3></div></div>`); return; }
  const tab = TABS.some(([k]) => k === query.get("tab")) ? query.get("tab") : "overzicht";
  const { data: ov } = await sb.rpc("admin_overview");
  const o = ov || {};
  const badge = { controle: o.documents?.controle, meldingen: o.open_reports, terugbetalingen: o.open_refunds, uitbetalingen: o.open_payouts };
  mount(app, html`<div class="wrap page"><div class="dash">
    <nav class="side-nav" aria-label="Beheer">${TABS.map(([k, ic, l]) => html`<a href="#/admin?tab=${k}" ${tab === k ? "aria-current=page" : ""}>${icon(ic)}${l}${badge[k] ? html`<span class="badge badge-danger">${badge[k]}</span>` : ""}</a>`)}</nav>
    <section id="pane" aria-live="polite"></section></div></div>`);
  const pane = $("#pane");
  const reload = () => render({ app, query });
  await PANES[tab](pane, o, reload);
}

const PANES = {
  async overzicht(pane, o) {
    const daily = o.daily || [], max = Math.max(1, ...daily.map((d) => d.revenue_cents));
    mount(pane, html`<h1 style="font-size:40px;margin-bottom:20px">Overzicht</h1>
      <div class="kpis">
        <div class="kpi accent"><span>Omzet (30 dagen)</span><b>${euro(o.revenue_30d_cents)}</b></div>
        <div class="kpi"><span>Jouw inkomsten (commissie + servicekost)</span><b>${euro((o.commission_cents || 0) + (o.service_fees_cents || 0))}</b></div>
        <div class="kpi"><span>Betaalde bestellingen</span><b>${o.orders_paid || 0}</b></div>
        <div class="kpi"><span>Gebruikers (+7 dagen)</span><b>${o.users || 0} <small class="faint" style="font-size:16px">+${o.users_7d || 0}</small></b></div>
        <div class="kpi"><span>Te betalen aan verkopers</span><b>${euro(o.seller_liability_cents)}</b></div>
        <div class="kpi"><span>Kortingen gegeven</span><b>${euro(o.discounts_cents)}</b></div>
      </div>
      <div class="card" style="margin-top:22px"><div class="row between"><h3 class="card-title" style="margin:0">Omzet per dag</h3><span class="faint small">laatste 30 dagen</span></div>
        <div class="bars" aria-label="Omzet per dag">${daily.map((d) => html`<i title="${d.day}: ${euro(d.revenue_cents)} · ${d.orders} bestellingen" style="height:${Math.round((d.revenue_cents / max) * 100)}%"></i>`)}</div></div>
      <div class="grid cols-2" style="margin-top:22px">
        <div class="card"><h3 class="card-title">Documenten</h3>${Object.entries(o.documents || {}).map(([k, v]) => html`<div class="row between small"><span>${k}</span><b>${v}</b></div>`)}<div class="row between small"><span>AI-score hoog</span><b>${o.ai_high || 0}</b></div></div>
        <div class="card"><h3 class="card-title">Te doen</h3>
          <div class="row between small"><a href="#/admin?tab=controle">Documenten in controle</a><b>${o.documents?.controle || 0}</b></div>
          <div class="row between small"><a href="#/admin?tab=meldingen">Open meldingen</a><b>${o.open_reports || 0}</b></div>
          <div class="row between small"><a href="#/admin?tab=terugbetalingen">Terugbetalingsaanvragen</a><b>${o.open_refunds || 0}</b></div>
          <div class="row between small"><a href="#/admin?tab=uitbetalingen">Uitbetalingen</a><b>${o.open_payouts || 0}</b></div></div></div>`);
  },

  async controle(pane, _o, reload) {
    const { data } = await sb.from("documents").select("id,title,course,school_name,status,status_reason,ai_score,ai_level,ai_declared,price_cents,created_at,seller_id")
      .in("status", ["controle", "verwerken", "gepubliceerd"]).order("status").order("created_at", { ascending: false }).limit(80);
    mount(pane, html`<h1 style="font-size:40px;margin-bottom:8px">Moderatie</h1><p class="muted" style="margin-bottom:18px">Documenten in controle eerst. Publiceren, afkeuren of de AI-check opnieuw draaien.</p>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Document</th><th>Status</th><th>AI</th><th class="r">Prijs</th><th></th></tr></thead><tbody>
      ${(data || []).map((d) => html`<tr><td><a href="#/document/${d.id}"><b>${d.title}</b></a><div class="tiny faint">${d.course} · ${d.school_name || ""} · ${fmtDate(d.created_at)}${d.status_reason ? html` · <span style="color:var(--warn)">${d.status_reason}</span>` : ""}</div></td>
        <td><span class="badge ${d.status === "controle" ? "badge-warn" : d.status === "gepubliceerd" ? "badge-ok" : ""}">${d.status}</span></td><td>${aiChip(d, true)}</td><td class="r">${priceLabel(d.price_cents)}</td>
        <td class="r"><div class="row" style="gap:4px;justify-content:flex-end;flex-wrap:nowrap">
          ${d.status !== "gepubliceerd" ? html`<button class="btn btn-sm btn-soft" data-set="gepubliceerd" data-id="${d.id}">Publiceer</button>` : html`<button class="btn btn-sm btn-ghost" data-set="verborgen" data-id="${d.id}">Verberg</button>`}
          <button class="btn btn-sm btn-danger" data-set="afgekeurd" data-id="${d.id}">Afkeuren</button>
          <button class="btn btn-sm btn-ghost" data-ai="${d.id}" title="AI-check opnieuw">${icon("bolt")}</button></div></td></tr>`)}
      </tbody></table></div>`);
    pane.querySelectorAll("[data-set]").forEach((b) => b.addEventListener("click", async () => {
      let reason = "";
      if (b.dataset.set === "afgekeurd") { reason = await dialog({ title: "Reden van afkeuring", body: html`<textarea class="textarea" id="rr" placeholder="Bv. bevat slides van de docent"></textarea>`, actions: [{ label: "Annuleren", value: null, cls: "btn-ghost" }, { label: "Afkeuren", cls: "btn-danger", value: (d) => d.querySelector("#rr").value }] }); if (reason == null) return; }
      const r = await sb.rpc("admin_set_document_status", { p_doc: b.dataset.id, p_status: b.dataset.set, p_reason: reason });
      if (r.error) return toast(errMsg(r.error), "error"); toast("Bijgewerkt"); reload();
    }));
    pane.querySelectorAll("[data-ai]").forEach((b) => b.addEventListener("click", async () => {
      b.classList.add("is-loading");
      try { const r = await fn("lectio-analyze", { document_id: b.dataset.ai }); toast(`AI-score: ${r.ai_score}`); reload(); } catch (e) { toast(errMsg(e), "error"); b.classList.remove("is-loading"); }
    }));
  },

  async meldingen(pane, _o, reload) {
    const { data } = await sb.from("reports").select("id,reason,details,status,created_at,document_id,documents(title)").order("status").order("created_at", { ascending: false }).limit(100);
    mount(pane, html`<h1 style="font-size:40px;margin-bottom:18px">Meldingen</h1>${data?.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Document</th><th>Reden</th><th>Status</th><th></th></tr></thead><tbody>
      ${data.map((r) => html`<tr><td><a href="#/document/${r.document_id}">${r.documents?.title || "–"}</a><div class="tiny faint">${fmtDate(r.created_at)}</div></td><td><b>${r.reason}</b><div class="small muted">${r.details}</div></td><td><span class="badge ${r.status === "open" ? "badge-warn" : ""}">${r.status}</span></td>
        <td class="r">${r.status === "open" ? html`<div class="row" style="gap:4px;justify-content:flex-end"><button class="btn btn-sm btn-soft" data-r="${r.id}" data-s="behandeld">Behandeld</button><button class="btn btn-sm btn-ghost" data-r="${r.id}" data-s="afgewezen">Afwijzen</button></div>` : ""}</td></tr>`)}</tbody></table></div>` : html`<p class="muted">Geen meldingen. 🎉</p>`}`);
    pane.querySelectorAll("[data-r]").forEach((b) => b.addEventListener("click", async () => { const r = await sb.from("reports").update({ status: b.dataset.s }).eq("id", b.dataset.r); if (r.error) return toast(errMsg(r.error), "error"); reload(); }));
  },

  async terugbetalingen(pane, _o, reload) {
    const { data } = await sb.from("refund_requests").select("id,order_id,reason,status,created_at,orders(total_cents,status,paid_at)").order("status").order("created_at", { ascending: false }).limit(100);
    mount(pane, html`<h1 style="font-size:40px;margin-bottom:8px">Terugbetalingen</h1><p class="muted" style="margin-bottom:18px">Goedkeuren betaalt terug via Mollie, trekt de toegang in en boekt de verdiensten van de verkoper terug.</p>
      ${data?.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Bestelling</th><th>Reden</th><th class="r">Bedrag</th><th></th></tr></thead><tbody>
      ${data.map((r) => html`<tr><td class="tiny">#${r.order_id.slice(0, 8).toUpperCase()}<div class="faint">${fmtDate(r.created_at)}</div></td><td class="small">${r.reason}</td><td class="r num">${euro(r.orders?.total_cents)}</td>
        <td class="r">${r.status === "open" ? html`<div class="row" style="gap:4px;justify-content:flex-end"><button class="btn btn-sm btn-soft" data-ok="${r.order_id}">Terugbetalen</button><button class="btn btn-sm btn-ghost" data-no="${r.order_id}">Weigeren</button></div>` : html`<span class="badge">${r.status}</span>`}</td></tr>`)}</tbody></table></div>` : html`<p class="muted">Geen aanvragen.</p>`}`);
    pane.querySelectorAll("[data-ok]").forEach((b) => b.addEventListener("click", async () => {
      if (!(await confirmDialog("Terugbetalen?", "Het bedrag gaat terug naar de koper en de toegang wordt ingetrokken."))) return;
      try { await fn("lectio-manage", { action: "refund", order_id: b.dataset.ok }); toast("Terugbetaald"); reload(); } catch (e) { toast(errMsg(e), "error"); }
    }));
    pane.querySelectorAll("[data-no]").forEach((b) => b.addEventListener("click", async () => { try { await fn("lectio-manage", { action: "reject_refund", order_id: b.dataset.no }); reload(); } catch (e) { toast(errMsg(e), "error"); } }));
  },

  async uitbetalingen(pane, _o, reload) {
    const { data } = await sb.from("payouts").select("*").order("status").order("created_at", { ascending: false }).limit(100);
    mount(pane, html`<h1 style="font-size:40px;margin-bottom:8px">Uitbetalingen</h1><p class="muted" style="margin-bottom:18px">Toon het IBAN, schrijf het bedrag over via je bank en markeer daarna als betaald.</p>
      ${data?.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Datum</th><th>Rekening</th><th class="r">Bedrag</th><th>Status</th><th></th></tr></thead><tbody>
      ${data.map((p) => html`<tr><td class="small">${fmtDate(p.created_at)}</td><td class="small">${p.iban_masked}</td><td class="r num"><b>${euro(p.amount_cents)}</b></td><td><span class="badge ${p.status === "aangevraagd" ? "badge-warn" : p.status === "betaald" ? "badge-ok" : "badge-danger"}">${p.status}</span></td>
        <td class="r">${p.status === "aangevraagd" ? html`<div class="row" style="gap:4px;justify-content:flex-end;flex-wrap:nowrap"><button class="btn btn-sm btn-ghost" data-show="${p.id}">IBAN</button><button class="btn btn-sm btn-soft" data-paid="${p.id}">Betaald</button><button class="btn btn-sm btn-danger" data-deny="${p.id}">Weiger</button></div>` : ""}</td></tr>`)}</tbody></table></div>` : html`<p class="muted">Geen uitbetalingen.</p>`}`);
    pane.querySelectorAll("[data-show]").forEach((b) => b.addEventListener("click", async () => {
      const { data: d, error } = await sb.rpc("admin_payout_details", { p_payout: b.dataset.show });
      if (error) return toast(errMsg(error), "error");
      dialog({ title: "Overschrijving", body: html`<dl class="meta-list"><div><dt>Naam</dt><dd>${d.name}</dd></div><div><dt>IBAN</dt><dd style="user-select:all">${d.iban}</dd></div><div><dt>Bedrag</dt><dd>${euro(d.amount_cents)}</dd></div><div><dt>Mededeling</dt><dd>Lectio @${d.username}</dd></div></dl>` });
    }));
    const decide = (paid) => async (e) => {
      const note = paid ? "" : await dialog({ title: "Reden", body: html`<input class="input" id="n">`, actions: [{ label: "Annuleren", value: null, cls: "btn-ghost" }, { label: "Weigeren", cls: "btn-danger", value: (d) => d.querySelector("#n").value }] });
      if (!paid && note == null) return;
      const r = await sb.rpc("admin_decide_payout", { p_payout: e.currentTarget.dataset.paid || e.currentTarget.dataset.deny, p_paid: paid, p_note: note });
      if (r.error) return toast(errMsg(r.error), "error"); reload();
    };
    pane.querySelectorAll("[data-paid]").forEach((b) => b.addEventListener("click", decide(true)));
    pane.querySelectorAll("[data-deny]").forEach((b) => b.addEventListener("click", decide(false)));
  },

  async kortingen(pane, _o, reload) {
    const { data } = await sb.from("discount_codes").select("*").order("created_at", { ascending: false });
    mount(pane, html`<h1 style="font-size:40px;margin-bottom:18px">Kortingscodes</h1>
      <form class="card stack" id="new-code"><h3 class="card-title">Nieuwe code</h3>
        <div class="form-grid">
          <div class="field"><label for="c-code">Code</label><input class="input" id="c-code" required pattern="[A-Za-z0-9-]{3,24}" placeholder="EXAMEN25" autocapitalize="characters"></div>
          <div class="field"><label for="c-kind">Soort</label><select class="select" id="c-kind"><option value="percent">Percentage</option><option value="fixed">Vast bedrag (€)</option></select></div>
          <div class="field"><label for="c-val">Waarde</label><input class="input" id="c-val" inputmode="decimal" required placeholder="25"></div>
        </div>
        <div class="form-grid">
          <div class="field"><label for="c-max">Max. aantal keer (leeg = onbeperkt)</label><input class="input" id="c-max" inputmode="numeric"></div>
          <div class="field"><label for="c-min">Minimum bestelling (€)</label><input class="input" id="c-min" inputmode="decimal" placeholder="0"></div>
          <div class="field"><label for="c-until">Geldig tot</label><input class="input" id="c-until" type="date"></div>
        </div>
        <div class="field"><label for="c-note">Notitie (intern)</label><input class="input" id="c-note" maxlength="200" placeholder="Bv. actie examenperiode januari"></div>
        <p class="tiny faint">Let op: kortingen gaan van jouw marge af; verkopers krijgen altijd hun deel van de volle prijs.</p>
        <button class="btn btn-primary">${icon("plus")}Code aanmaken</button></form>
      <div class="tbl-wrap" style="margin-top:22px"><table class="tbl"><thead><tr><th>Code</th><th>Korting</th><th class="r">Gebruikt</th><th>Geldig tot</th><th></th></tr></thead><tbody>
      ${(data || []).map((c) => html`<tr><td><b style="letter-spacing:.06em">${c.code}</b><div class="tiny faint">${c.note || ""}</div></td><td>${c.kind === "percent" ? c.value + "%" : euro(c.value)}${c.min_order_cents ? html` <span class="faint tiny">vanaf ${euro(c.min_order_cents)}</span>` : ""}</td>
        <td class="r num">${c.uses}${c.max_uses ? " / " + c.max_uses : ""}</td><td class="small">${c.valid_until ? fmtDate(c.valid_until) : "–"}</td>
        <td class="r"><button class="btn btn-sm ${c.active ? "btn-ghost" : "btn-soft"}" data-toggle="${c.id}" data-on="${c.active}">${c.active ? "Pauzeer" : "Activeer"}</button></td></tr>`)}</tbody></table></div>`);
    $("#new-code").addEventListener("submit", async (e) => {
      e.preventDefault();
      const kind = $("#c-kind").value, raw = Number($("#c-val").value.replace(",", "."));
      const value = kind === "percent" ? Math.round(raw) : Math.round(raw * 100);
      if (!value || (kind === "percent" && value > 100)) return toast("Ongeldige waarde", "error");
      const r = await sb.from("discount_codes").insert({ code: $("#c-code").value.toUpperCase().trim(), kind, value,
        max_uses: Number($("#c-max").value) || null, min_order_cents: Math.round(Number(($("#c-min").value || "0").replace(",", ".")) * 100),
        valid_until: $("#c-until").value ? new Date($("#c-until").value + "T23:59:59").toISOString() : null, note: $("#c-note").value || null, created_by: state.user.id });
      if (r.error) return toast(/duplicate/.test(r.error.message) ? "Die code bestaat al" : errMsg(r.error), "error");
      toast("Code aangemaakt"); reload();
    });
    pane.querySelectorAll("[data-toggle]").forEach((b) => b.addEventListener("click", async () => { const r = await sb.from("discount_codes").update({ active: b.dataset.on !== "true" }).eq("id", b.dataset.toggle); if (r.error) return toast(errMsg(r.error), "error"); reload(); }));
  },

  async gebruikers(pane) {
    mount(pane, html`<h1 style="font-size:40px;margin-bottom:18px">Gebruikers</h1><input class="input" id="uq" type="search" placeholder="Zoek op naam, gebruikersnaam of e-mail"><div id="ul" style="margin-top:16px"></div>`);
    const load = async () => {
      const { data, error } = await sb.rpc("admin_users", { p_query: $("#uq").value.trim(), p_limit: 50 });
      if (error) return toast(errMsg(error), "error");
      mount($("#ul"), html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Gebruiker</th><th class="r">Docs</th><th class="r">Aankopen</th><th class="r">Tegoed</th><th></th></tr></thead><tbody>
        ${(data || []).map((u) => html`<tr><td><b>${u.display_name}</b> ${u.is_admin ? html`<span class="badge badge-brand">admin</span>` : ""}<div class="tiny faint">@${u.username} · ${u.email} · ${fmtDate(u.created_at)}</div></td><td class="r">${u.documents}</td><td class="r">${u.purchases}</td><td class="r num">${euro(u.credit_cents)}</td>
          <td class="r"><button class="btn btn-sm btn-soft" data-credit="${u.id}">${icon("gift")}Tegoed</button></td></tr>`)}</tbody></table></div>`);
      $("#ul").querySelectorAll("[data-credit]").forEach((b) => b.addEventListener("click", async () => {
        const v = await dialog({ title: "Tegoed geven (korting voor deze gebruiker)", body: html`<div class="price-input"><span>€</span><input class="input" id="cv" inputmode="decimal" placeholder="2,00"></div><p class="hint">Negatief om te corrigeren. Max € 100.</p>`,
          actions: [{ label: "Annuleren", value: null, cls: "btn-ghost" }, { label: "Geven", cls: "btn-primary", value: (d) => Math.round(Number(d.querySelector("#cv").value.replace(",", ".")) * 100) }] });
        if (!v) return;
        const r = await sb.rpc("admin_give_credit", { p_user: b.dataset.credit, p_amount_cents: v });
        if (r.error) return toast(errMsg(r.error), "error"); toast("Tegoed toegekend"); load();
      }));
    };
    $("#uq").addEventListener("input", (() => { let t; return () => { clearTimeout(t); t = setTimeout(load, 250); }; })());
    load();
  },

  async vakken(pane, _o, reload) {
    const { data } = await sb.from("courses").select("id,name,code,doc_count,school_id,schools(short)").order("doc_count", { ascending: false }).limit(300);
    mount(pane, html`<h1 style="font-size:40px;margin-bottom:8px">Vakken</h1><p class="muted" style="margin-bottom:18px">Door studenten aangemaakt. Spellingvarianten worden al automatisch samengevoegd; voeg hier de rest samen (bv. afkortingen).</p>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Vak</th><th>School</th><th class="r">Docs</th><th></th></tr></thead><tbody>
      ${(data || []).map((c) => html`<tr><td><b>${c.name}</b>${c.code ? html` <span class="badge">${c.code}</span>` : ""}<div class="tiny faint">#${c.id}</div></td><td class="small">${c.schools?.short || ""}</td><td class="r">${c.doc_count}</td>
        <td class="r"><div class="row" style="gap:4px;justify-content:flex-end"><button class="btn btn-sm btn-ghost" data-ren="${c.id}" data-name="${c.name}">Hernoem</button><button class="btn btn-sm btn-ghost" data-merge="${c.id}">Voeg samen…</button></div></td></tr>`)}</tbody></table></div>`);
    pane.querySelectorAll("[data-ren]").forEach((b) => b.addEventListener("click", async () => {
      const v = await dialog({ title: "Vak hernoemen", body: html`<input class="input" id="rn" value="${b.dataset.name}">`, actions: [{ label: "Annuleren", value: null, cls: "btn-ghost" }, { label: "Opslaan", cls: "btn-primary", value: (d) => d.querySelector("#rn").value }] });
      if (!v) return; const r = await sb.rpc("admin_rename_course", { p_id: Number(b.dataset.ren), p_name: v }); if (r.error) return toast(errMsg(r.error), "error"); reload();
    }));
    pane.querySelectorAll("[data-merge]").forEach((b) => b.addEventListener("click", async () => {
      const v = await dialog({ title: "Samenvoegen met vak #…", body: html`<p class="muted small">Alle documenten van #${b.dataset.merge} gaan naar het vak dat je hier ingeeft; #${b.dataset.merge} verdwijnt.</p><input class="input" id="mt" inputmode="numeric" placeholder="ID van het juiste vak">`,
        actions: [{ label: "Annuleren", value: null, cls: "btn-ghost" }, { label: "Samenvoegen", cls: "btn-danger", value: (d) => Number(d.querySelector("#mt").value) }] });
      if (!v) return; const r = await sb.rpc("admin_merge_courses", { p_from: Number(b.dataset.merge), p_into: v }); if (r.error) return toast(errMsg(r.error), "error"); toast("Samengevoegd"); reload();
    }));
  },

  async instellingen(pane, _o, reload) {
    const { data } = await sb.from("settings").select("key,value,updated_at").order("key");
    const LABELS = { commission_pct: ["Commissie verkoper (%)", 1], service_fee_cents: ["Servicekost koper (€)", 100], referral_discount_pct: ["Vriendenkorting (%)", 1],
      referral_reward_cents: ["Beloning per vriend (€)", 100], min_price_cents: ["Minimumprijs (€)", 100], max_price_cents: ["Maximumprijs (€)", 100],
      payout_min_cents: ["Minimum uitbetaling (€)", 100], hold_days: ["Wachttijd verdiensten (dagen)", 1], uploads_per_day: ["Uploads per gebruiker per dag", 1],
      ai_mixed_threshold: ["AI-score 'deels AI' vanaf", 1], ai_warn_threshold: ["AI-score waarschuwing vanaf", 1] };
    mount(pane, html`<h1 style="font-size:40px;margin-bottom:18px">Instellingen</h1><form class="card stack" id="set"><div class="form-grid">
      ${(data || []).filter((r) => LABELS[r.key]).map((r) => html`<div class="field"><label for="s-${r.key}">${LABELS[r.key][0]}</label><input class="input" id="s-${r.key}" data-key="${r.key}" data-div="${LABELS[r.key][1]}" inputmode="decimal" value="${String(Number(r.value) / LABELS[r.key][1]).replace(".", ",")}"><span class="hint">Laatst gewijzigd ${fmtDate(r.updated_at)}</span></div>`)}
      </div><button class="btn btn-primary">Opslaan</button></form>`);
    $("#set").addEventListener("submit", async (e) => {
      e.preventDefault();
      for (const inp of pane.querySelectorAll("[data-key]")) {
        const v = Math.round(Number(inp.value.replace(",", ".")) * Number(inp.dataset.div));
        const r = await sb.rpc("admin_set_setting", { p_key: inp.dataset.key, p_value: v });
        if (r.error) return toast(`${inp.dataset.key}: ${errMsg(r.error)}`, "error");
      }
      toast("Instellingen opgeslagen"); reload();
    });
  },

  async handleiding(pane) {
    mount(pane, html`<h1 style="font-size:40px;margin-bottom:18px">Handleiding: Lectio beheren</h1>
      <div class="faq" translate="no" lang="nl">
        <details open><summary>Dagelijks (5 minuten)</summary><p>1. Kijk bij <b>Moderatie</b> naar documenten "in controle" (bv. persoonsgegevens, copyright, gescand). Publiceer of keur af met reden.<br>2. Behandel <b>Meldingen</b> en <b>Terugbetalingen</b>. Bij twijfel: open het document en vergelijk met de beschrijving.<br>3. Bij <b>Uitbetalingen</b>: klik IBAN, schrijf over via je bank-app met mededeling "Lectio @gebruiker", markeer als betaald.</p></details>
        <details><summary>Korting geven</summary><p>Algemene actie: <b>Kortingscodes</b> → nieuwe code (bv. EXAMEN20, 20%, max 200×, geldig tot einde blok). Eén persoon belonen: <b>Gebruikers</b> → Tegoed. Vriendencodes werken automatisch: elke gebruiker heeft er één op zijn accountpagina.</p></details>
        <details><summary>Prijzen en commissie aanpassen</summary><p><b>Instellingen</b>: commissie, servicekost, vriendenkorting, uploadlimiet en AI-drempels. Wijzigingen gelden meteen voor nieuwe bestellingen; bestaande bestellingen veranderen niet.</p></details>
        <details><summary>Betalingen activeren (Mollie)</summary><p>Maak een Mollie-account (Bancontact, kaart, Apple Pay). Zet de API-sleutel als geheim <code>MOLLIE_API_KEY</code> in Supabase → Edge Functions → Secrets. Begin met de test-sleutel (<code>test_…</code>), daarna de live-sleutel. Zie BEHEER.md in de Lectio-repo voor alle stappen.</p></details>
        <details><summary>Google-login</summary><p>In Google Cloud Console een OAuth-client (web) maken met als redirect <code>https://lpcyhwsxqrcxvttjscrd.supabase.co/auth/v1/callback</code>. Client-ID en geheim invullen in Supabase → Authentication → Providers → Google. In Authentication → URL Configuration je site-URL toevoegen.</p></details>
        <details><summary>Eigen domein</summary><p>Lectio is een statische site: kopieer de map <code>lectio/</code> naar je nieuwe host of repo, wijs het domein ernaar, en voeg het domein toe aan (1) Supabase redirect-URL's, (2) het geheim <code>LECTIO_SITE_URL</code> en <code>LECTIO_EXTRA_ORIGINS</code>, (3) de CSP in index.html blijft geldig.</p></details>
        <details><summary>Wettelijk</summary><p>Hou je boekhouding bij (export uit Mollie). Als platform moet je jaarlijks verkopers met ≥ 30 verkopen of ≥ € 2.000 omzet rapporteren (DAC7) aan de FOD Financiën; adresgegevens vraagt het uitbetalingsformulier al op. Bespreek btw (vrijstellingsregeling kleine ondernemingen) met je boekhouder.</p></details>
      </div>`);
  },
};
void go;
