import { $, dialog, errMsg, fmtDate, html, icon, mount, setTitle, toast } from "../lib.js";
import { CARD_COLS, sb, state } from "../api.js";
import { docCard, empty } from "../components.js";
import { reviewDialog } from "./document.js";

export async function render({ app, name }) {
  const fav = name === "favorites";
  setTitle(fav ? "Favorieten" : "Bibliotheek");
  const tabs = html`<div class="seg" role="tablist" style="margin-bottom:22px">
    <a role="tab" class="btn btn-sm ${fav ? "btn-ghost" : "btn-ink"}" href="#/bibliotheek" aria-selected="${!fav}">${icon("book")}Gekocht</a>
    <a role="tab" class="btn btn-sm ${fav ? "btn-ink" : "btn-ghost"}" href="#/favorieten" aria-selected="${fav}">${icon("heart")}Favorieten</a></div>`;

  if (fav) {
    const { data } = await sb.from("favorites").select(`created_at, documents(${CARD_COLS})`).eq("user_id", state.user.id).order("created_at", { ascending: false });
    const docs = (data || []).map((r) => r.documents).filter(Boolean);
    mount(app, html`<div class="wrap page"><h1 style="font-size:clamp(32px,5vw,52px);margin-bottom:18px">Mijn <span class="hl">favorieten</span></h1>${tabs}
      ${docs.length ? html`<div class="doc-grid">${docs.map(docCard)}</div>` : empty("heart", "Nog geen favorieten", "Tik op het hartje bij een document om het te bewaren voor later.", html`<a class="btn btn-primary" href="#/ontdek">Ontdekken</a>`)}</div>`);
    return;
  }

  const uid = state.user.id;
  const [{ data: purchases }, { data: myReviews }, { data: orders }, { data: refunds }] = await Promise.all([
    sb.from("purchases").select(`created_at, order_id, documents(${CARD_COLS},file_ext)`).eq("buyer_id", uid).order("created_at", { ascending: false }),
    sb.from("reviews").select("id,document_id,rating,body").eq("user_id", uid),
    sb.from("orders").select("id,status,total_cents,paid_at,created_at").eq("buyer_id", uid).order("created_at", { ascending: false }).limit(50),
    sb.from("refund_requests").select("order_id,status").eq("user_id", uid),
  ]);
  const rev = new Map((myReviews || []).map((r) => [r.document_id, r]));
  const refundBy = new Map((refunds || []).map((r) => [r.order_id, r.status]));
  const items = (purchases || []).filter((p) => p.documents);

  mount(app, html`<div class="wrap page"><h1 style="font-size:clamp(32px,5vw,52px);margin-bottom:18px">Mijn <span class="hl">bibliotheek</span></h1>${tabs}
    ${items.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Document</th><th class="hide-m">Gekocht</th><th>Review</th><th></th></tr></thead><tbody>
      ${items.map((p) => { const d = p.documents, r = rev.get(d.id); return html`<tr>
        <td><a href="#/document/${d.id}" style="text-decoration:none"><b>${d.title}</b></a><div class="faint tiny">${d.course}${d.school_name ? " · " + d.school_name : ""}</div></td>
        <td class="hide-m faint small">${fmtDate(p.created_at)}</td>
        <td>${r ? html`<button class="btn btn-ghost btn-sm" data-review="${d.id}">${"★".repeat(r.rating)}</button>` : html`<button class="btn btn-soft btn-sm" data-review="${d.id}">${icon("star")}<span class="hide-m">Review (optioneel)</span></button>`}</td>
        <td class="r"><a class="btn btn-primary btn-sm" href="#/lezen/${d.id}">${icon("book")}Lezen</a></td></tr>`; })}
      </tbody></table></div>`
      : empty("book", "Je bibliotheek is nog leeg", "Alles wat je koopt of gratis toevoegt, vind je hier terug — op al je toestellen.", html`<a class="btn btn-primary" href="#/ontdek">Ontdek samenvattingen</a>`)}

    ${(orders || []).length ? html`<h2 style="font-size:28px;margin:40px 0 14px">Bestellingen</h2>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Datum</th><th>Bestelling</th><th>Status</th><th class="r">Totaal</th><th></th></tr></thead><tbody>
      ${orders.map((o) => { const canRefund = o.status === "betaald" && o.total_cents > 0 && o.paid_at && Date.now() - new Date(o.paid_at).getTime() < 7 * 864e5 && !refundBy.has(o.id);
        return html`<tr><td class="small">${fmtDate(o.created_at)}</td><td class="tiny faint">#${o.id.slice(0, 8).toUpperCase()}</td>
        <td><span class="badge ${o.status === "betaald" ? "badge-ok" : o.status === "open" ? "badge-warn" : ""}">${o.status}</span>${refundBy.has(o.id) ? html` <span class="badge">terugbetaling: ${refundBy.get(o.id)}</span>` : ""}</td>
        <td class="r num">${(o.total_cents / 100).toLocaleString("nl-BE", { style: "currency", currency: "EUR" })}</td>
        <td class="r">${canRefund ? html`<button class="btn btn-ghost btn-sm" data-refund="${o.id}">Geld terug vragen</button>` : ""}</td></tr>`; })}
      </tbody></table></div>
      <p class="tiny faint" style="margin-top:10px">Klopt een document niet met de beschrijving? Vraag binnen 7 dagen een terugbetaling aan.</p>` : ""}
  </div>`);

  app.querySelectorAll("[data-review]").forEach((b) => b.addEventListener("click", async () => {
    await reviewDialog(b.dataset.review, rev.get(b.dataset.review));
    render({ app, name });
  }));
  app.querySelectorAll("[data-refund]").forEach((b) => b.addEventListener("click", async () => {
    const reason = await dialog({ title: "Terugbetaling aanvragen",
      body: html`<p class="muted small">Leg kort uit wat er niet klopt. We bekijken elke aanvraag persoonlijk (meestal binnen 2 werkdagen).</p>
        <textarea class="textarea" id="rf" minlength="10" maxlength="1000" placeholder="Bv. het document behandelt maar 2 van de 8 hoofdstukken uit de beschrijving."></textarea>`,
      actions: [{ label: "Annuleren", value: null, cls: "btn-ghost" }, { label: "Aanvragen", cls: "btn-primary", value: (d) => d.querySelector("#rf").value.trim() }] });
    if (!reason) return;
    if (reason.length < 10) return toast("Geef iets meer uitleg (min. 10 tekens).", "error");
    const r = await sb.from("refund_requests").insert({ order_id: b.dataset.refund, reason });
    if (r.error) return toast(errMsg(r.error), "error");
    toast("Aanvraag verstuurd.");
    render({ app, name });
  }));
  void $;
}
