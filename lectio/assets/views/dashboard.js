// Verkopersdashboard: documenten, verkopen, saldo, uitbetalingen
import { $, aiChip, raw, confirmDialog, dialog, errMsg, euro, fmtDate, html, icon, mount, priceLabel, setTitle, toast } from "../lib.js";
import { fn, loadAccount, sb, state } from "../api.js";
import { empty } from "../components.js";
import { go } from "../app.js";

const STATUS = { verwerken: ["AI-check bezig", "badge-warn"], gepubliceerd: ["Online", "badge-ok"], controle: ["In controle", "badge-warn"],
  afgekeurd: ["Afgekeurd", "badge-danger"], verborgen: ["Verborgen", ""] };

export async function render({ app, query }) {
  setTitle("Verkopersdashboard");
  const tab = ["documenten", "verkopen", "uitbetalen"].includes(query.get("tab")) ? query.get("tab") : "documenten";
  const uid = state.user.id;
  const [{ data: docs }, { data: bal }, { data: sales }, { data: payouts }] = await Promise.all([
    sb.from("documents").select("id,title,course,price_cents,status,status_reason,hidden_by_admin,ai_score,ai_level,sales_count,view_count,rating_avg,rating_count,created_at").eq("seller_id", uid).order("created_at", { ascending: false }),
    sb.rpc("my_balance"), sb.rpc("seller_sales", { p_limit: 200 }),
    sb.from("payouts").select("*").eq("user_id", uid).order("created_at", { ascending: false }),
  ]);
  const b = bal || {};
  const views = (docs || []).reduce((n, d) => n + d.view_count, 0), sold = (docs || []).reduce((n, d) => n + d.sales_count, 0);

  mount(app, html`<div class="wrap page">
    <div class="row between" style="margin-bottom:22px"><div><p class="eyebrow" data-en="Selling">Verkopen</p><h1 style="font-size:clamp(32px,5vw,52px);margin-top:8px">Je <span class="hl">dashboard</span></h1></div>
      <a class="btn btn-primary" href="#/verkopen">${icon("upload")}Nieuw document</a></div>
    <div class="kpis">
      <div class="kpi accent"><span>Beschikbaar saldo</span><b>${euro(b.available_cents)}</b></div>
      <div class="kpi"><span>Komt vrij (na ${b.hold_days ?? 14} dagen)</span><b>${euro(b.pending_cents)}</b></div>
      <div class="kpi"><span>Totaal verdiend</span><b>${euro(b.earned_cents)}</b></div>
      <div class="kpi"><span>Verkopen · weergaven</span><b>${sold} · ${views}</b></div>
    </div>
    <div class="seg" role="tablist" style="margin:26px 0 18px">${[["documenten", "Documenten"], ["verkopen", "Verkopen", "Sales"], ["uitbetalen", "Uitbetalen"]].map(([k, v, en]) =>
      html`<button role="tab" aria-pressed="${tab === k}" data-tab="${k}" ${en ? raw(`data-en="${en}"`) : ""}>${v}</button>`)}</div>
    <div id="tab"></div></div>`);
  app.querySelectorAll("[data-tab]").forEach((t) => t.addEventListener("click", () => go(`#/dashboard?tab=${t.dataset.tab}`)));
  const box = $("#tab");

  if (tab === "documenten") {
    mount(box, docs?.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Document</th><th>Status</th><th>AI</th><th class="r">Prijs</th><th class="r hide-m">Verkocht</th><th></th></tr></thead><tbody>
      ${docs.map((d) => html`<tr><td><a href="#/document/${d.id}" style="text-decoration:none"><b>${d.title}</b></a><div class="tiny faint">${d.course} · ${fmtDate(d.created_at)}${d.status_reason ? " · " + d.status_reason : ""}</div></td>
        <td><span class="badge ${STATUS[d.status][1]}">${d.hidden_by_admin ? "Verborgen door Lectio" : STATUS[d.status][0]}</span></td><td>${aiChip(d, true)}</td>
        <td class="r num">${priceLabel(d.price_cents)}</td><td class="r num hide-m">${d.sales_count}</td>
        <td class="r"><div class="row" style="justify-content:flex-end;gap:4px;flex-wrap:nowrap">
          ${d.status === "gepubliceerd" || (d.status === "verborgen" && !d.hidden_by_admin) ? html`<button class="btn btn-ghost btn-sm" data-vis="${d.id}" data-on="${d.status === "verborgen"}">${d.status === "verborgen" ? "Tonen" : "Verbergen"}</button>` : ""}
          ${d.status !== "afgekeurd" ? html`<button class="btn btn-ghost btn-sm" data-price="${d.id}" data-cur="${d.price_cents}">Prijs</button>` : ""}
          <button class="icon-btn" data-del="${d.id}" aria-label="Verwijder">${icon("trash")}</button></div></td></tr>`)}
      </tbody></table></div>` : empty("upload", "Nog geen documenten", "Upload je eerste samenvatting en begin met verdienen.", html`<a class="btn btn-primary" href="#/verkopen">Uploaden</a>`));
    box.querySelectorAll("[data-vis]").forEach((x) => x.addEventListener("click", async () => {
      const r = await sb.rpc("set_document_visibility", { p_doc: x.dataset.vis, p_visible: x.dataset.on === "true" });
      if (r.error) return toast(errMsg(r.error), "error"); render({ app, query });
    }));
    box.querySelectorAll("[data-price]").forEach((x) => x.addEventListener("click", async () => {
      const v = await dialog({ title: "Prijs aanpassen", body: html`<div class="price-input"><span>€</span><input class="input" id="np" inputmode="decimal" value="${(Number(x.dataset.cur) / 100).toFixed(2).replace(".", ",")}"></div><p class="hint">0 = gratis.</p>`,
        actions: [{ label: "Annuleren", value: null, cls: "btn-ghost" }, { label: "Opslaan", cls: "btn-primary", value: (d) => Math.round(Number(d.querySelector("#np").value.replace(",", ".")) * 100) }] });
      if (v == null || Number.isNaN(v)) return;
      const r = await sb.from("documents").update({ price_cents: v }).eq("id", x.dataset.price);
      if (r.error) return toast(errMsg(r.error), "error"); toast("Prijs bijgewerkt"); render({ app, query });
    }));
    box.querySelectorAll("[data-del]").forEach((x) => x.addEventListener("click", async () => {
      if (!(await confirmDialog("Document verwijderen?", "Is het al verkocht, dan wordt het enkel verborgen zodat kopers het houden.", "Verwijderen", true))) return;
      try { const r = await fn("lectio-manage", { action: "delete_document", document_id: x.dataset.del }); toast(r.message || "Verwijderd"); render({ app, query }); }
      catch (e) { toast(errMsg(e), "error"); }
    }));
  }

  if (tab === "verkopen") {
    mount(box, sales?.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Datum</th><th>Document</th><th class="r">Prijs</th><th class="r hide-m">Commissie</th><th class="r">Voor jou</th></tr></thead><tbody>
      ${sales.map((s) => html`<tr><td class="small">${fmtDate(s.order_day)}</td><td>${s.title}${s.status === "terugbetaald" ? html` <span class="badge badge-danger">terugbetaald</span>` : ""}</td>
        <td class="r num">${euro(s.price_cents)}</td><td class="r num hide-m faint">– ${euro(s.commission_cents)}${s.discount_cents ? html`<br><span class="tiny">– ${euro(s.discount_cents)} vriendenkorting</span>` : ""}</td><td class="r num"><b>${euro(s.seller_cents)}</b></td></tr>`)}
      </tbody></table></div>` : empty("chart", "Nog geen verkopen", "Deel je documentlink met medestudenten of in je klasgroep om je eerste verkoop te krijgen."));
  }

  if (tab === "uitbetalen") {
    const acc = state.account || {};
    mount(box, html`<div class="grid cols-2">
      <form class="card stack" id="iban-form"><h3 class="card-title">Uitbetalingsgegevens</h3>
        <div class="field"><label for="pn">Naam rekeninghouder</label><input class="input" id="pn" value="${acc.payout_name || ""}" autocomplete="name" required></div>
        <div class="field"><label for="pi">IBAN</label><input class="input" id="pi" placeholder="${acc.payout_iban_masked || "BE68 5390 0754 7034"}" autocomplete="off" inputmode="text" ${acc.payout_iban_masked ? "" : "required"}><span class="hint">${acc.payout_iban_masked ? "Huidig: " + acc.payout_iban_masked + " — laat leeg om te behouden." : "Afgeschermd bewaard: enkel jij en de beheerder kunnen het zien. Enkel gebruikt voor uitbetalingen."}</span></div>
        <div class="field"><label for="pa">Adres</label><input class="input" id="pa" value="${acc.payout_address || ""}" autocomplete="street-address"><span class="hint">Nodig voor de wettelijke rapportering van platforminkomsten (DAC7).</span></div>
        <button class="btn btn-ink">Opslaan</button></form>
      <div class="card stack"><h3 class="card-title">Uitbetaling aanvragen</h3>
        <p class="muted">Beschikbaar: <b class="price" style="font-size:26px">${euro(b.available_cents)}</b></p>
        <p class="small faint">Minimum ${euro(b.payout_min_cents ?? 1000)}. We storten binnen 5 werkdagen op je rekening.</p>
        <button class="btn btn-primary" id="payout" ${(b.available_cents || 0) >= (b.payout_min_cents ?? 1000) ? "" : "disabled"}>${icon("euro")}Uitbetalen</button>
        ${payouts?.length ? html`<div class="divider"></div>${payouts.map((p) => html`<div class="row between small"><span>${fmtDate(p.created_at)} · ${p.iban_masked}</span><span><b>${euro(p.amount_cents)}</b> <span class="badge ${p.status === "betaald" ? "badge-ok" : p.status === "geweigerd" ? "badge-danger" : "badge-warn"}">${p.status}</span></span></div>`)}` : ""}
      </div></div>`);
    $("#iban-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const iban = $("#pi").value.trim();
      if (!iban && acc.payout_iban_masked) return toast("Vul je IBAN opnieuw in om je gegevens te wijzigen.", "error");
      const r = await sb.rpc("update_payout_details", { p_name: $("#pn").value, p_iban: iban, p_address: $("#pa").value });
      if (r.error) return toast(errMsg(r.error), "error");
      await loadAccount(); toast("Gegevens opgeslagen"); render({ app, query });
    });
    $("#payout").addEventListener("click", async () => {
      if (!(await confirmDialog("Uitbetaling aanvragen", `We storten ${euro(b.available_cents)} op je rekening.`))) return;
      const r = await sb.rpc("request_payout", { p_amount_cents: b.available_cents });
      if (r.error) return toast(errMsg(r.error), "error"); toast("Aanvraag ontvangen!"); render({ app, query });
    });
  }
}
