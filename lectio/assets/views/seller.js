import { fmtDate, html, icon, initials, mount, setTitle, fmtDec } from "../lib.js";
import { CARD_COLS, sb } from "../api.js";
import { docCard, empty } from "../components.js";

export async function render({ app, params }) {
  const { data: p } = await sb.from("profiles").select("id,username,display_name,school,study,bio,created_at").eq("username", params[0]).maybeSingle();
  if (!p) { mount(app, html`<div class="wrap page">${empty("user", "Verkoper niet gevonden", "Dit profiel bestaat niet (meer).")}</div>`); return; }
  setTitle(p.display_name);
  const { data: docs } = await sb.from("documents").select(CARD_COLS).eq("seller_id", p.id).eq("status", "gepubliceerd").order("sales_count", { ascending: false });
  const sales = (docs || []).reduce((n, d) => n + d.sales_count, 0);
  const rated = (docs || []).filter((d) => d.rating_count);
  const avg = rated.length ? rated.reduce((n, d) => n + Number(d.rating_avg) * d.rating_count, 0) / rated.reduce((n, d) => n + d.rating_count, 0) : 0;
  mount(app, html`<div class="wrap page">
    <div class="card row" style="gap:20px;align-items:center">
      <span class="avatar lg">${initials(p.display_name)}</span>
      <div style="flex:1;min-width:220px"><h1 style="font-size:clamp(28px,4vw,42px)" translate="no">${p.display_name}</h1>
        <p class="muted">@${p.username}${p.school ? " · " + p.school : ""}${p.study ? " · " + p.study : ""} · lid sinds ${fmtDate(p.created_at, { month: "long", year: "numeric" })}</p>
        ${p.bio ? html`<p style="margin-top:8px" translate="no">${p.bio}</p>` : ""}</div>
      <div class="row" style="gap:28px">
        <div><b class="price" style="font-size:28px">${docs?.length || 0}</b><div class="tiny faint">documenten</div></div>
        <div><b class="price" style="font-size:28px">${sales}</b><div class="tiny faint">verkopen</div></div>
        <div><b class="price" style="font-size:28px">${avg ? fmtDec(avg) : "–"}</b><div class="tiny faint">${icon("star")} gemiddelde score</div></div>
      </div>
    </div>
    <h2 style="font-size:30px;margin:36px 0 18px">Documenten</h2>
    ${docs?.length ? html`<div class="doc-grid">${docs.map(docCard)}</div>` : html`<p class="muted">Nog geen gepubliceerde documenten.</p>`}
  </div>`);
}
