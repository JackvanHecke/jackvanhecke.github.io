import { $, t, AI_LABEL, aiChip, cart, dialog, DOC_TYPES, errMsg, fmtDate, gauge, html, icon, initials, LANGS, mount, priceLabel, setTitle, timeAgo, toast, fmtDec, fmtNum } from "../lib.js";
import { CARD_COLS, loadSettings, previewUrl, sb, state } from "../api.js";
import { aiExplainer, docCard, stars } from "../components.js";
import { go } from "../app.js";

export async function render({ app, params }) {
  const id = params[0];
  const { data: d, error } = await sb.from("documents")
    .select(CARD_COLS + ",school_id,description,course_id,program_id,study,word_count,file_ext,file_size,summary,topics,toc,quality_score,ai_report,preview_text,status,status_reason,view_count,created_at")
    .eq("id", id).maybeSingle();
  if (error) throw error;
  if (!d) { mount(app, html`<div class="wrap page"><div class="empty"><div class="art">${icon("file")}</div><h3>Document niet gevonden</h3><p>Het werd misschien verwijderd of verborgen.</p><a class="btn" href="#/ontdek">Verder zoeken</a></div></div>`); return; }
  setTitle(d.title);

  const uid = state.user?.id;
  const [{ data: seller }, { data: reviews }, owned, fav] = await Promise.all([
    sb.from("profiles").select("username,display_name,school,created_at").eq("id", d.seller_id).maybeSingle(),
    sb.from("reviews").select("id,rating,body,created_at,user_id,profiles(display_name,username)").eq("document_id", id).order("created_at", { ascending: false }).limit(30),
    uid ? sb.from("purchases").select("document_id").eq("buyer_id", uid).eq("document_id", id).maybeSingle().then((r) => !!r.data) : false,
    uid ? sb.from("favorites").select("document_id").eq("user_id", uid).eq("document_id", id).maybeSingle().then((r) => !!r.data) : false,
  ]);
  const isSeller = uid && uid === d.seller_id;
  const myReview = (reviews || []).find((r) => r.user_id === uid);
  sb.rpc("record_view", { p_doc: id });

  const rep = d.ai_report || {};
  const lvl = d.ai_level || "laag";
  const warn = lvl === "hoog" || lvl === "gemiddeld" || d.ai_declared;
  const segs = rep.segments || [];
  const previews = d.preview_paths || [];

  mount(app, html`<div class="wrap page">
    <nav class="breadcrumb" aria-label="Kruimelpad"><a href="#/ontdek">Ontdek</a><span>›</span>
      ${d.school_name ? html`<a href="#/ontdek?school=${d.school_id}">${d.school_name}</a><span>›</span>` : ""}
      ${d.course_id ? html`<a href="#/vak/${d.course_id}" translate="no">${d.course}</a>` : html`<span translate="no">${d.course}</span>`}</nav>
    ${d.status !== "gepubliceerd" ? html`<div class="notice warn" style="margin-bottom:18px">${icon("info")}<span>Status: <b>${d.status}</b>${d.status_reason ? " — " + d.status_reason : ""}. Enkel jij${state.account?.is_admin ? " en beheerders" : ""} ziet deze pagina.</span></div>` : ""}
    <div class="doc-layout">
      <article class="stack" style="--gap:24px">
        <div class="row" style="gap:8px"><span class="badge badge-ink">${DOC_TYPES[d.doc_type]}</span>${aiChip(d)}${d.ai_declared ? html`<span class="badge badge-warn">AI-hulp verklaard door verkoper</span>` : ""}</div>
        <h1 translate="no" style="font-size:clamp(30px,4.6vw,52px);margin-top:14px">${d.title}</h1>
        <p class="muted" translate="no">${d.course}${d.school_name ? " · " + d.school_name : ""}${d.study ? " · " + d.study : ""}</p>
        <div class="row" style="gap:16px;margin-top:14px">
          ${d.rating_count ? html`<span class="row" style="gap:6px">${stars(d.rating_avg)}<b>${fmtDec(d.rating_avg)}</b><span class="faint small">(${d.rating_count} reviews)</span></span>` : html`<span class="faint small">Nog geen reviews</span>`}
          <span class="faint small">${d.sales_count} keer gekocht · ${d.view_count} keer bekeken</span>
        </div>

        <dl class="meta-list" style="margin-top:22px">
          <div><dt>Pagina's</dt><dd>${d.pages ?? "–"}</dd></div>
          <div><dt>Woorden</dt><dd>${d.word_count ? fmtNum(d.word_count) : "–"}</dd></div>
          <div><dt>Bestand</dt><dd>${(d.file_ext || "").toUpperCase()}${d.file_size ? " · " + fmtDec(d.file_size / 1048576) + " MB" : ""}</dd></div>
          <div><dt>Taal</dt><dd>${LANGS[d.language] || d.language}</dd></div>
          <div><dt>Academiejaar</dt><dd>${d.academic_year || "–"}</dd></div>
          <div><dt>Kwaliteit</dt><dd>${d.quality_score != null ? d.quality_score + "/100" : "–"}</dd></div>
        </dl>

        ${warn ? html`<div class="ai-warning ${lvl === "hoog" ? "hoog" : ""}" role="note" style="margin-top:22px">${icon("warn")}<div>
          <strong>${lvl === "hoog" ? "Let op: dit document is waarschijnlijk (grotendeels) met AI geschreven" : lvl === "gemiddeld" ? "Dit document is mogelijk deels met AI geschreven" : "De verkoper verklaart dat AI hielp bij dit document"}</strong>
          <span class="small">AI-hulp is toegestaan op Lectio. Controleer de preview en de reviews om te zien of de inhoud bij jouw cursus past.</span></div></div>` : ""}

        <section class="card" style="margin-top:22px" aria-labelledby="ai-h">
          <div class="row between"><h2 id="ai-h" class="card-title" style="margin:0">AI-check</h2><span class="badge">${rep.confidence ? "Zekerheid: " + rep.confidence : "Automatisch"}</span></div>
          ${d.ai_score == null ? html`<p class="muted" style="margin-top:10px">Dit document wordt nog gecontroleerd.</p>` : html`
          <div class="ai-meter" style="margin-top:16px">${gauge(d.ai_score, lvl)}
            <div><h3 style="font-size:22px">${AI_LABEL[lvl]}</h3><p class="muted small" style="margin-top:6px">${rep.verdict || ""}</p>
              ${segs.length > 1 ? html`<div style="margin-top:14px"><div class="tiny faint">AI-score per deel van het document (begin → einde)</div>
                <div class="segbar" aria-label="Score per segment">${segs.map((s) => html`<i class="${s >= 70 ? "h" : s >= 60 ? "m" : ""}" title="${s}/100"></i>`)}</div></div>` : ""}
            </div></div>
          <div class="grid cols-2" style="margin-top:20px;gap:18px">
            ${(rep.ai_signals || []).length ? html`<div><div class="label" style="margin-bottom:8px">AI-signalen</div><ul class="signal-list">${rep.ai_signals.map((s) => html`<li><span><b>${s.label}</b> — ${s.detail}</span></li>`)}</ul></div>` : ""}
            ${(rep.human_signals || []).length ? html`<div><div class="label" style="margin-bottom:8px">Menselijke signalen</div><ul class="signal-list human">${rep.human_signals.map((s) => html`<li><span>${s}</span></li>`)}</ul></div>` : ""}
          </div>
          <div style="margin-top:16px">${aiExplainer()}</div>`}
        </section>

        <section style="margin-top:28px" aria-labelledby="prev-h">
          <h2 id="prev-h" style="font-size:28px;margin-bottom:14px">Voorproefje</h2>
          ${previews.length ? html`<div class="preview-stack">${previews.map((p, i) => html`<div class="preview-page ${!owned && !isSeller && i === previews.length - 1 && previews.length > 1 ? "locked" : ""}"><img src="${previewUrl(p)}" alt="Voorbeeldpagina ${i + 1}" loading="lazy"></div>`)}</div>`
            : d.preview_text ? html`<div class="preview-text" translate="no">${d.preview_text}</div>` : html`<p class="muted">Geen voorbeeld beschikbaar.</p>`}
          ${!owned && !isSeller ? html`<div class="lock-note"><span class="badge badge-ink">${icon("lock")} Koop het document om alles te lezen</span></div>` : ""}
        </section>

        ${d.summary || d.description ? html`<section style="margin-top:32px"><h2 style="font-size:28px;margin-bottom:12px">Over dit document</h2>
          ${d.description ? html`<p style="white-space:pre-line" translate="no">${d.description}</p>` : ""}
          ${d.summary ? html`<div class="panel" style="margin-top:14px"><div class="label">Automatisch gevonden kernzinnen</div><p class="muted small" style="margin-top:6px" translate="no">${d.summary}</p></div>` : ""}</section>` : ""}

        ${(d.topics || []).length ? html`<section style="margin-top:24px"><div class="label" style="margin-bottom:10px">Onderwerpen</div><div class="tag-list" translate="no">${d.topics.map((t) => html`<a class="chip" href="#/ontdek?q=${encodeURIComponent(t)}">${t}</a>`)}</div></section>` : ""}
        ${(d.toc || []).length ? html`<section style="margin-top:28px"><h2 style="font-size:28px;margin-bottom:12px">Inhoudstafel</h2><ul class="toc" translate="no">${d.toc.map((t) => html`<li class="l${t.level}">${t.title}</li>`)}</ul></section>` : ""}

        <section style="margin-top:36px" aria-labelledby="rev-h">
          <div class="row between"><h2 id="rev-h" style="font-size:28px">Reviews</h2>
            ${owned && !isSeller ? html`<button class="btn btn-soft btn-sm" id="write-review">${icon("star")}${myReview ? "Review aanpassen" : "Schrijf een review (optioneel)"}</button>` : ""}</div>
          ${(reviews || []).length ? html`<div>${reviews.map((r) => html`<div class="review"><div class="row between"><div class="row" style="gap:10px"><span class="avatar" style="width:34px;height:34px;font-size:13px">${initials(r.profiles?.display_name)}</span><b>${r.profiles?.display_name || "Student"}</b><span class="badge badge-ok">Geverifieerde koper</span></div><span class="faint tiny">${timeAgo(r.created_at)}</span></div>
              <div style="margin:8px 0 4px">${stars(r.rating)}</div>${r.body ? html`<p class="muted" translate="no">${r.body}</p>` : ""}</div>`)}</div>`
            : html`<p class="muted" style="margin-top:10px">Nog geen reviews. Enkel kopers kunnen een review schrijven, zo blijven ze eerlijk.</p>`}
        </section>
      </article>

      <aside class="buy-box">
        <div class="card stack">
          <div class="row between"><span class="price ${d.price_cents ? "" : "free"}">${priceLabel(d.price_cents)}</span>
            <button class="icon-btn" id="fav" aria-pressed="${fav}" aria-label="${fav ? "Verwijder uit favorieten" : "Bewaar als favoriet"}">${icon(fav ? "heartFill" : "heart")}</button></div>
          ${isSeller ? html`<a class="btn btn-ink btn-lg btn-block" href="#/lezen/${d.id}">${icon("eye")}Open je document</a><a class="btn btn-block" href="#/dashboard">Beheer in je dashboard</a>`
            : owned ? html`<a class="btn btn-primary btn-lg btn-block" href="#/lezen/${d.id}">${icon("book")}Nu lezen</a><p class="small muted" style="text-align:center">Dit document staat in je bibliotheek.</p>`
            : d.status !== "gepubliceerd" ? html`<p class="muted">Niet te koop.</p>`
            : html`<button class="btn btn-primary btn-lg btn-block" id="buy-now">${d.price_cents ? icon("bolt") : icon("download")}${d.price_cents ? "Nu kopen" : "Gratis toevoegen"}</button>
                 <button class="btn btn-block" id="to-cart">${icon("cart")}${cart.has(d.id) ? "In je winkelmand" : "In winkelmand"}</button>
                 <ul class="small muted" style="list-style:none;padding:0;margin:0;display:grid;gap:6px">
                   <li class="row" style="gap:8px">${icon("check")}Meteen lezen op al je toestellen</li>
                   <li class="row" style="gap:8px">${icon("check")}Bancontact, kaart of Apple Pay</li>
                   <li class="row" style="gap:8px">${icon("check")}Klopt het niet? Geld terug binnen 7 dagen</li></ul>`}
          <hr class="divider" style="margin:6px 0">
          ${seller ? html`<a class="seller-card" href="#/verkoper/${seller.username}"><span class="avatar">${initials(seller.display_name)}</span><span><b translate="no">${seller.display_name}</b><br><span class="faint small">@${seller.username} · lid sinds ${fmtDate(seller.created_at, { month: "long", year: "numeric" })}</span></span></a>` : ""}
          <div class="row" style="gap:6px">
            <button class="btn btn-ghost btn-sm" id="share" title="${state.account?.referral_code && !isSeller ? "Je vriend krijgt korting via jouw link" : "Delen"}">${icon("share")}Delen</button>
            ${uid && !isSeller ? html`<button class="btn btn-ghost btn-sm" id="report">${icon("flag")}Melden</button>` : ""}
          </div>
        </div>
      </aside>
    </div>
    <section class="section" style="padding-bottom:0"><h2 style="font-size:30px;margin-bottom:18px">Meer voor ${d.course}</h2><div id="related"></div></section>
  </div>`);

  const needLogin = () => { if (!state.user) { go(`#/login?next=${encodeURIComponent("#/document/" + id)}`); return true; } return false; };
  $("#buy-now")?.addEventListener("click", () => { if (needLogin()) return; cart.add(id); go("#/winkelmand?direct=" + id); });
  $("#to-cart")?.addEventListener("click", (e) => { cart.add(id); e.currentTarget.innerHTML = icon("check") + "In je winkelmand"; toast("Toegevoegd aan je winkelmand"); });
  $("#fav")?.addEventListener("click", async (e) => {
    if (needLogin()) return;
    const btn = e.currentTarget, on = btn.getAttribute("aria-pressed") === "true";
    const r = on ? await sb.from("favorites").delete().eq("user_id", uid).eq("document_id", id) : await sb.from("favorites").insert({ document_id: id });
    if (r.error) return toast(errMsg(r.error), "error");
    btn.setAttribute("aria-pressed", String(!on)); btn.innerHTML = String(icon(on ? "heart" : "heartFill"));
    toast(on ? "Verwijderd uit favorieten" : "Bewaard bij je favorieten");
  });
  // Delen met je eigen vriendencode: je vriend krijgt korting op de eerste aankoop. Op je eigen document niet,
  // want die korting gaat van het deel van de verkoper af.
  $("#share")?.addEventListener("click", async () => {
    const code = !isSeller ? state.account?.referral_code : null;
    const pct = (await loadSettings()).referral_discount_pct ?? 15;
    const url = location.href.split("?")[0] + (code ? `?ref=${code}` : "");
    const text = code ? `${d.title} ${t(`op Lectio. Met mijn link krijg je ${pct}% korting op je eerste aankoop.`)}` : `${d.title} · Lectio`;
    if (navigator.share) { navigator.share({ title: d.title, text, url }).catch(() => {}); }
    else { await navigator.clipboard.writeText(url).catch(() => {}); toast(code ? `Link gekopieerd, met jouw vriendencode (${pct}% korting voor je vriend)` : "Link gekopieerd"); }
  });
  $("#report")?.addEventListener("click", () => reportDialog(id));
  $("#write-review")?.addEventListener("click", () => reviewDialog(id, myReview));

  const { data: rel } = await sb.from("documents").select(CARD_COLS).eq("status", "gepubliceerd").neq("id", id)
    .or(d.course_id ? `course_id.eq.${d.course_id},course.ilike.${d.course.replace(/[,()*%]/g, "")}` : `course.ilike.${d.course.replace(/[,()*%]/g, "")}`)
    .order("sales_count", { ascending: false }).limit(4);
  const relBox = $("#related");
  if (relBox) mount(relBox, rel?.length ? html`<div class="doc-grid">${rel.map(docCard)}</div>` : html`<p class="muted">Nog geen andere documenten voor dit vak. <a href="#/verkopen">Upload de jouwe</a>.</p>`);
}

export function reviewDialog(id, existing) {
  let rating = existing?.rating || 0;
  return dialog({
    title: existing ? "Review aanpassen" : "Hoe vond je dit document?",
    body: html`<p class="muted small">Optioneel, maar enorm handig voor andere studenten.</p>
      <div class="row" id="rate" role="radiogroup" aria-label="Score" style="gap:4px">${[1, 2, 3, 4, 5].map((i) => html`<button type="button" class="icon-btn" data-r="${i}" role="radio" aria-checked="${i === rating}" aria-label="${i} sterren" style="border:0">${icon("star")}</button>`)}</div>
      <div class="field"><label for="rv-body">Je review (optioneel)</label><textarea class="textarea" id="rv-body" maxlength="1000" placeholder="Wat was goed? Wat miste je?">${existing?.body || ""}</textarea></div>`,
    actions: [{ label: "Later", value: null, cls: "btn-ghost" }, { label: "Plaatsen", cls: "btn-primary", value: (d) => ({ rating, body: d.querySelector("#rv-body").value.trim() }) }],
    onOpen: (d) => {
      const paint = () => d.querySelectorAll("[data-r]").forEach((b) => { b.style.color = Number(b.dataset.r) <= rating ? "#F2A900" : "var(--line-2)"; b.setAttribute("aria-checked", String(Number(b.dataset.r) === rating)); });
      d.querySelectorAll("[data-r]").forEach((b) => b.addEventListener("click", () => { rating = Number(b.dataset.r); paint(); }));
      paint();
    },
  }).then(async (v) => {
    if (!v) return;
    if (!v.rating) { toast("Kies een aantal sterren", "error"); return; }
    const r = existing
      ? await sb.from("reviews").update({ rating: v.rating, body: v.body }).eq("id", existing.id)
      : await sb.from("reviews").insert({ document_id: id, rating: v.rating, body: v.body });
    if (r.error) return toast(errMsg(r.error), "error");
    toast("Bedankt voor je review!");
    if (location.hash.startsWith("#/document/")) go(location.hash);
  });
}

function reportDialog(id) {
  const reasons = { auteursrecht: "Schendt auteursrecht (bv. cursus of handboek van de prof)", plagiaat: "Gekopieerd van iemand anders",
    ai_niet_gemeld: "Met AI gemaakt maar niet gemeld", klopt_niet: "Inhoud klopt niet met de beschrijving", ongepast: "Ongepaste inhoud",
    persoonsgegevens: "Bevat persoonsgegevens", andere: "Andere reden" };
  dialog({
    title: "Document melden",
    body: html`<div class="field"><label for="rp-r">Reden</label><select class="select" id="rp-r">${Object.entries(reasons).map(([k, v]) => html`<option value="${k}">${v}</option>`)}</select></div>
      <div class="field"><label for="rp-d">Toelichting (optioneel)</label><textarea class="textarea" id="rp-d" maxlength="1000"></textarea></div>`,
    actions: [{ label: "Annuleren", value: null, cls: "btn-ghost" }, { label: "Melden", cls: "btn-danger", value: (d) => ({ reason: d.querySelector("#rp-r").value, details: d.querySelector("#rp-d").value.trim() }) }],
  }).then(async (v) => {
    if (!v) return;
    const r = await sb.from("reports").insert({ document_id: id, reason: v.reason, details: v.details });
    if (r.error) return toast(/duplicate/.test(r.error.message) ? "Je meldde dit document al." : errMsg(r.error), "error");
    toast("Bedankt, we bekijken je melding.");
  });
}
