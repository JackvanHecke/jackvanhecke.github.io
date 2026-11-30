import { $, euro, gauge, html, icon, mount, setTitle } from "../lib.js";
import { CARD_COLS, loadSettings, sb } from "../api.js";
import { docCard, skeletonGrid } from "../components.js";
import { go } from "../app.js";

export async function render({ app }) {
  setTitle("");
  const s = await loadSettings();
  const pct = s.commission_pct ?? 20;
  const fee = s.service_fee_cents ?? 49;
  const seller = Math.round(800 * (100 - pct) / 100);

  mount(app, html`
  <section class="hero"><div class="blob one"></div><div class="blob two"></div>
    <div class="wrap hero-grid">
      <div>
        <p class="eyebrow">Voor studenten in België & Nederland</p>
        <h1 style="margin-top:14px">Studeer slimmer met <span class="hl">echte</span> samenvattingen.</h1>
        <p class="lead">Koop samenvattingen, notities en examenvragen van medestudenten — of verdien geld met die van jou.
          Op elk document zie je meteen hoeveel ervan met AI geschreven lijkt.</p>
        <form class="hero-search" role="search" id="hero-search">
          <label class="sr-only" for="hero-q">Zoek een vak of samenvatting</label>
          <input id="hero-q" name="q" type="search" placeholder="Bv. Micro-economie, KU Leuven, contractenrecht…" enterkeyhint="search">
          <button class="btn btn-primary" type="submit">${icon("search")}<span class="hide-m">Zoeken</span></button>
        </form>
        <div class="hero-trust">
          <span>${icon("shield")}AI-score op elk document</span>
          <span>${icon("check")}Je krijgt ${100 - pct}% van elke verkoop</span>
          <span>${icon("check")}Niet goed? Geld terug</span>
        </div>
      </div>
      <div class="hero-shot" aria-hidden="true">
        <div class="paper-big"><span class="badge badge-ink">Samenvatting</span><div class="t">Micro-economie<br>H1 – H9</div>
          <i></i><i class="m"></i><i class="mk"></i><i class="s"></i><div class="h">H2 · Elasticiteit</div><i class="m"></i><i></i><i class="mk"></i><i class="s"></i><i class="m"></i></div>
        <div class="review-chip"><div class="st">GRATIS VOORPROEFJE</div>Eerste 3 pagina's en de inhoudstafel, vóór je koopt.</div>
        <div class="meter-card">${gauge(12, "laag")}<div><b class="l">Weinig AI-kenmerken</b><span class="tiny faint">AI-score 12/100 · hoge zekerheid</span></div></div>
        <div class="price-tag"><small>KU Leuven · 42 p.</small>${euro(699)}</div>
      </div>
    </div>
  </section>

  <section class="ink-band"><div class="wrap"><div class="stats" id="stats">
    <div><b>${pct}%</b><span>commissie — je houdt ${100 - pct}%</span></div>
    <div><b>${euro(fee)}</b><span>servicekost per bestelling</span></div>
    <div><b>${s.referral_discount_pct ?? 15}%</b><span>vriendenkorting op je 1e aankoop</span></div>
    <div><b>100%</b><span>van de documenten AI-gecontroleerd</span></div>
  </div></div></section>

  <section class="section"><div class="wrap">
    <div class="section-head"><div><p class="eyebrow">Net toegevoegd</p><h2 style="margin-top:10px">Populair <em class="serif-i">deze week</em></h2></div>
      <a class="btn" href="#/ontdek">Alles bekijken ${icon("back", "flip")}</a></div>
    <div id="popular">${skeletonGrid(4)}</div>
  </div></section>

  <section class="section" style="padding-top:0"><div class="wrap">
    <div class="section-head"><div><p class="eyebrow">Waarom Lectio</p><h2 style="margin-top:10px">Alles wat je verwacht.<br><span class="hl">En wat je nergens anders vindt.</span></h2></div></div>
    <div class="bento">
      <div class="feature dark big"><div><div class="ic">${icon("shield")}</div><h3>AI-transparantiescore op elk document</h3>
        <p style="margin-top:10px">Voor het online komt, leest onze eigen AI-check elk document. Je ziet een score, uitleg en welk deel van de tekst AI-achtig is. AI-hulp mag; verstoppen niet.</p>
        <a class="btn" style="margin-top:20px;background:var(--mark);border-color:var(--mark);color:#14141B" href="#/ai-check">Hoe werkt het?</a></div>
        <div class="viz">${gauge(81, "hoog")}<div style="width:100%"><div class="tiny" style="opacity:.7">Score per deel van het document</div><div class="segbar">${[18, 22, 15, 72, 88, 91, 76, 20].map((v) => html`<i class="${v >= 70 ? "h" : v >= 60 ? "m" : ""}"></i>`)}</div></div></div></div>
      <div class="feature"><div class="ic">${icon("eye")}</div><h3>Gratis voorproefje</h3><p>Bekijk de eerste pagina's, de inhoudstafel en de onderwerpen. Geen kat in een zak.</p></div>
      <div class="feature"><div class="ic">${icon("euro")}</div><h3>Je houdt ${100 - pct}%</h3><p>Jij kiest de prijs. Uitbetaling op je rekening vanaf ${euro(s.payout_min_cents ?? 1000)}.</p></div>
      <div class="feature"><div class="ic">${icon("gift")}</div><h3>Vriendencodes</h3><p>Je vriend krijgt ${s.referral_discount_pct ?? 15}% korting, jij ${euro(s.referral_reward_cents ?? 100)} tegoed.</p></div>
      <div class="feature"><div class="ic">${icon("book")}</div><h3>Lezen op elk toestel</h3><p>PDF én Word, meteen op je iPhone, iPad of laptop.</p></div>
      <div class="feature"><div class="ic">${icon("lock")}</div><h3>Privé en zonder reclame</h3><p>Google-login, Bancontact via Mollie, geen tracking.</p></div>
    </div>
  </div></section>

  <section class="section" style="padding-top:0"><div class="wrap">
    <div class="section-head"><div><p class="eyebrow">Zo werkt het</p><h2 style="margin-top:10px">In drie stappen</h2></div></div>
    <div class="steps">
      <div class="step"><h3>Zoek je vak</h3><p>Filter op school, vak, type, prijs en AI-score. Lees de preview en reviews van echte kopers.</p></div>
      <div class="step"><h3>Koop veilig</h3><p>Betaal met Bancontact of kaart. Je document staat meteen in je bibliotheek, voor altijd.</p></div>
      <div class="step"><h3>Verkoop de jouwe</h3><p>Sleep je PDF of Word erin, kies een prijs en verdien bij elke verkoop. Wij doen de rest.</p></div>
    </div>
  </div></section>

  <section class="section" style="padding-top:0"><div class="wrap">
    <div class="section-head"><div><p class="eyebrow">Vergelijking</p><h2 style="margin-top:10px">Lectio naast andere platformen</h2></div></div>
    <div class="table-scroll"><table class="compare">
      <thead><tr><th></th><th>Lectio</th><th>Typische platformen</th></tr></thead>
      <tbody>
        <tr><td>AI-score per document</td><td class="y">✓ Ja, met uitleg per sectie</td><td class="n">Nee</td></tr>
        <tr><td>Wat de verkoper ontvangt</td><td>${100 - pct}% van de prijs</td><td class="n">Vaak minder, of enkel via abonnement</td></tr>
        <tr><td>Abonnement nodig</td><td class="y">✓ Nee, je betaalt per document</td><td class="n">Vaak wel</td></tr>
        <tr><td>Vriendenkorting & tegoed</td><td class="y">✓ Ja</td><td class="n">Zelden</td></tr>
        <tr><td>Advertenties & tracking</td><td class="y">✓ Geen</td><td class="n">Vaak</td></tr>
        <tr><td>Lezen op iPhone/iPad</td><td class="y">✓ PDF én Word</td><td>Meestal PDF</td></tr>
      </tbody></table></div>
  </div></section>

  <section class="section" style="padding-top:0"><div class="wrap">
    <div class="cta-band">
      <div><p class="eyebrow" style="color:var(--mark)">Verkopen op Lectio</p>
        <h2 style="margin-top:12px">Je samenvatting is geld waard.</h2>
        <p>Upload in een minuut. Jij kiest de prijs, wij regelen betaling, AI-check en uitbetaling.</p>
        <a class="btn btn-primary btn-lg" style="margin-top:22px" href="#/verkopen">${icon("upload")}Begin met verkopen</a></div>
      <div class="earn"><div class="small" style="opacity:.7">Voorbeeld: samenvatting van € 8,00</div>
        <b class="num">${euro(seller)}</b><div class="small" style="opacity:.7;margin-top:6px">voor jou per verkoop · 25 verkopen = ${euro(seller * 25)}</div></div>
    </div>
  </div></section>

  <section class="section" style="padding-top:0"><div class="wrap" style="max-width:900px">
    <p class="eyebrow">Veelgestelde vragen</p><h2 style="margin:10px 0 18px">Goed om te weten</h2>
    <div class="faq">
      <details><summary>Mag ik samenvattingen verkopen die ik met AI maakte?</summary><p>Ja. Lectio verbiedt AI niet, maar is er eerlijk over. Elk document krijgt automatisch een AI-score en bij een hoge score tonen we een duidelijke waarschuwing aan kopers. Vink bij het uploaden aan dat je AI gebruikte, dan zien kopers dat ook.</p></details>
      <details><summary>Hoe betrouwbaar is de AI-score?</summary><p>De score is een inschatting op basis van schrijfstijl: zinsritme, typische AI-formuleringen, chatbot-opmaak en persoonlijke notities. Ze is nuttig als signaal, maar nooit een bewijs. Daarom tonen we altijd de uitleg en de zekerheid erbij.</p></details>
      <details><summary>Wat kost het?</summary><p>Verkopers betalen ${pct}% commissie per verkoop. Kopers betalen ${euro(fee)} servicekost per bestelling (niet per document). Gratis documenten zijn volledig gratis.</p></details>
      <details><summary>Wat als een samenvatting niet klopt met de beschrijving?</summary><p>Vraag binnen 7 dagen een terugbetaling aan vanuit je bibliotheek. We bekijken elke aanvraag persoonlijk.</p></details>
      <details><summary>Wanneer krijg ik mijn geld als verkoper?</summary><p>Verdiensten komen ${s.hold_days ?? 14} dagen na de verkoop vrij (zo kunnen kopers terugbetaling vragen). Daarna vraag je een uitbetaling aan vanaf ${euro(s.payout_min_cents ?? 1000)} op je IBAN.</p></details>
      <details><summary>Mag ik slides of cursussen van mijn prof uploaden?</summary><p>Nee. Upload enkel werk dat je zelf maakte. Kopieën van cursusmateriaal, handboeken of niet-vrijgegeven examens worden verwijderd.</p></details>
    </div>
  </div></section>`);

  $("#hero-search").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = new FormData(e.target).get("q")?.toString().trim();
    go(`#/ontdek${q ? "?q=" + encodeURIComponent(q) : ""}`);
  });

  const { data, error } = await sb.from("documents").select(CARD_COLS).eq("status", "gepubliceerd")
    .order("sales_count", { ascending: false }).order("published_at", { ascending: false }).limit(8);
  const box = $("#popular");
  if (!box) return;
  if (error || !data?.length) {
    mount(box, html`<div class="card flat" style="text-align:center;padding:40px">
      <h3>Wees de eerste verkoper 🎉</h3><p class="muted" style="margin:10px auto 18px;max-width:46ch">Lectio is net gestart. Upload je beste samenvatting en sta bovenaan wanneer studenten beginnen te zoeken.</p>
      <a class="btn btn-primary" href="#/verkopen">${icon("upload")}Upload je samenvatting</a></div>`);
  } else {
    mount(box, html`<div class="doc-grid">${data.map(docCard)}</div>`);
  }
}
