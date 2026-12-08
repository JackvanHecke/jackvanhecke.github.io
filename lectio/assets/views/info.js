import { euro, html, icon, mount, setTitle } from "../lib.js";
import { loadSettings } from "../api.js";

export async function render({ app, name }) {
  const s = await loadSettings();
  if (name === "aicheck") {
    setTitle("Hoe werkt de AI-check?");
    mount(app, html`<div class="wrap page" style="max-width:860px">
      <p class="eyebrow">Transparantie</p><h1 style="font-size:clamp(34px,5vw,56px);margin:10px 0 16px">Hoe werkt de <span class="hl">AI-check</span>?</h1>
      <p class="lead">Elk document wordt vóór publicatie automatisch gecontroleerd. AI-hulp is toegestaan, maar kopers verdienen het om te weten wat ze kopen.</p>
      <div class="feature-grid" style="margin-top:32px">
        <div class="feature"><div class="ic">${icon("search")}</div><h3>Schrijfstijl</h3><p>Zinsritme, typische AI-formuleringen ("het is belangrijk om…", "kortom"), opsommingspatronen en chatbot-opmaak.</p></div>
        <div class="feature"><div class="ic">${icon("chart")}</div><h3>Per segment</h3><p>Het document wordt in stukken gescoord, zodat je ziet of AI het hele document schreef of enkel een deel.</p></div>
        <div class="feature"><div class="ic">${icon("user")}</div><h3>Menselijke sporen</h3><p>Eigen afkortingen, verwijzingen naar lessen en slides en "chat-restanten" zoals "volgens je notities" wegen mee.</p></div>
      </div>
      <h2 style="font-size:30px;margin:40px 0 12px">Wat betekent de score?</h2>
      <div class="tbl-wrap"><table class="tbl"><tbody>
        <tr><td><span class="ai-chip ai-laag"><span class="dot">✓</span>0 – ${(s.ai_mixed_threshold ?? 60) - 1}</span></td><td>Weinig AI-kenmerken gevonden.</td></tr>
        <tr><td><span class="ai-chip ai-gemiddeld"><span class="dot">~</span>${s.ai_mixed_threshold ?? 60} – ${(s.ai_warn_threshold ?? 70) - 1}</span></td><td>Gemengd: mogelijk deels met AI geschreven of herwerkt.</td></tr>
        <tr><td><span class="ai-chip ai-hoog"><span class="dot">!</span>${s.ai_warn_threshold ?? 70} – 100</span></td><td>Waarschijnlijk (grotendeels) AI. Kopers zien een duidelijke waarschuwing.</td></tr>
      </tbody></table></div>
      <h2 style="font-size:30px;margin:40px 0 12px">Hoe betrouwbaar is het?</h2>
      <p class="muted">In onze test met 48 teksten herkende de check alle standaard-, proza- en bewerkte AI-teksten en beschuldigde hij geen enkele menselijke tekst bij de waarschuwingsdrempel. Hij is niet onfeilbaar: AI die bewust slordige studentennotities nabootst, kan erdoor glippen. Daarom vragen we verkopers ook om AI-gebruik zelf aan te vinken, en kan iedereen een document melden. Een score is een inschatting, nooit een bewijs.</p>
      <div class="notice brand" style="margin-top:20px">${icon("info")}<span>De AI-check draait volledig op Lectio's eigen servers in de EU. Je document wordt niet naar ChatGPT of een andere externe AI gestuurd.</span></div>
    </div>`);
    return;
  }
  setTitle("Hoe werkt Lectio?");
  const pct = s.commission_pct ?? 20;
  mount(app, html`<div class="wrap page" style="max-width:960px">
    <p class="eyebrow">Hoe het werkt</p><h1 style="font-size:clamp(34px,5vw,56px);margin:10px 0 16px">Eerlijk voor <span class="hl">kopers én verkopers</span></h1>
    <div class="grid cols-2" style="margin-top:28px">
      <div class="card stack"><h3 class="card-title">Kopen</h3><ul class="signal-list human">
        <li><span>Zoek op school, vak, vakcode of onderwerp</span></li><li><span>Bekijk gratis de eerste pagina's, de inhoudstafel en de AI-score</span></li>
        <li><span>Betaal per document, zonder abonnement. Servicekost: ${euro(s.service_fee_cents ?? 49)} per bestelling</span></li>
        <li><span>Lees meteen in je browser of download als PDF/Word</span></li><li><span>Klopt het niet? Vraag binnen 7 dagen je geld terug</span></li></ul></div>
      <div class="card stack"><h3 class="card-title">Verkopen</h3><ul class="signal-list human">
        <li><span>Upload PDF of Word (max. ${s.uploads_per_day ?? 5} per dag)</span></li><li><span>Kies je prijs (${euro(s.min_price_cents ?? 199)} – ${euro(s.max_price_cents ?? 4999)}) of maak het gratis</span></li>
        <li><span>Je houdt ${100 - pct}% van elke verkoop; enkel een vriendenkorting gaat van jouw deel af</span></li>
        <li><span>Verdiensten komen vrij na ${s.hold_days ?? 14} dagen; uitbetaling vanaf ${euro(s.payout_min_cents ?? 1000)}</span></li>
        <li><span>Jij blijft eigenaar van je werk; kopers krijgen enkel persoonlijk gebruiksrecht</span></li></ul></div>
    </div>
    <div class="row" style="margin-top:28px"><a class="btn btn-primary btn-lg" href="#/ontdek">Ontdek samenvattingen</a><a class="btn btn-lg" href="#/verkopen">Begin met verkopen</a></div>
  </div>`);
}
