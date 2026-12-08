// Herbruikbare UI-onderdelen
import { aiChip, DOC_TYPES, euro, html, icon, priceLabel, raw, fmtDec } from "./lib.js";
import { previewUrl } from "./api.js";

/** Vaste kleur per vak (zelfde vak = zelfde kleur), zoals boekruggen in een kast. */
export function courseHue(name) {
  let h = 0; for (const ch of String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return "cv" + (h % 8);
}
export function docCard(d) {
  const cover = d.preview_paths?.[0]
    ? html`<img src="${previewUrl(d.preview_paths[0])}" alt="" loading="lazy" decoding="async">`
    : html`<div class="cover-art ${courseHue(d.course)}" aria-hidden="true" translate="no"><span class="cv-school">${d.school_name || "Lectio"}</span><span class="cv-course">${d.course}</span><span class="cv-mark"></span></div>`;
  return html`<a class="doc-card" href="#/document/${d.id}">
    <div class="doc-cover">${cover}<span class="doc-type badge badge-ink">${DOC_TYPES[d.doc_type] || "Document"}</span></div>
    <div class="doc-body">
      <div class="doc-title" translate="no">${d.title}</div>
      <div class="doc-meta" translate="no">${d.course}${d.school_name ? " · " + d.school_name : ""}</div>
      <div class="row" style="gap:6px">${aiChip(d, true)}${d.ai_declared ? html`<span class="badge">AI verklaard</span>` : ""}</div>
      <div class="doc-foot">
        <span class="price ${d.price_cents ? "" : "free"}">${priceLabel(d.price_cents)}</span>
        ${d.rating_count ? html`<span class="rating">${icon("star")}${fmtDec(d.rating_avg)} <span class="faint">(${d.rating_count})</span></span>`
                         : d.pages ? html`<span class="faint tiny">${d.pages} p.</span>` : ""}
      </div>
    </div></a>`;
}

/** Rekenvoorbeeld voor verkopers: prijs en aantal verkopen, met wat er op je rekening komt. */
export function earnCalc(pct) {
  return html`<div class="earn calc" data-pct="${pct}">
    <label class="calc-row"><span class="small">Jouw prijs</span><b class="num" data-out="price">€ 6,99</b>
      <input type="range" min="199" max="1999" step="50" value="699" data-in="price" aria-label="Jouw prijs"></label>
    <label class="calc-row"><span class="small">Verkopen per jaar</span><b class="num" data-out="sales">40</b>
      <input type="range" min="5" max="300" step="5" value="40" data-in="sales" aria-label="Verkopen per jaar"></label>
    <div class="calc-total"><span class="small" style="opacity:.75">Voor jou, op je rekening</span><b class="num" data-out="total">€ 0</b>
      <span class="tiny" style="opacity:.7" data-out="per">€ 0 per verkoop</span></div>
  </div>`;
}
export function bindEarnCalc(root, pct) {
  root.querySelectorAll(".calc").forEach((box) => {
    const $in = (k) => box.querySelector(`[data-in="${k}"]`), out = (k) => box.querySelector(`[data-out="${k}"]`);
    const upd = () => {
      const price = Number($in("price").value), sales = Number($in("sales").value), you = Math.round(price * (100 - pct) / 100);
      out("price").textContent = euro(price); out("sales").textContent = String(sales);
      out("total").textContent = euro(you * sales); out("per").textContent = `${euro(you)} per verkoop`;
    };
    box.addEventListener("input", upd); upd();
  });
}

export const skeletonGrid = (n = 8) =>
  html`<div class="doc-grid">${Array.from({ length: n }, () => html`<div class="skeleton" style="height:330px"></div>`)}</div>`;

export function empty(iconName, title, text, action = "") {
  return html`<div class="empty"><div class="art">${icon(iconName)}</div><h3>${title}</h3><p>${text}</p>${action}</div>`;
}

export function stars(n, size = "") {
  return html`<span class="stars ${size}" aria-label="${n} op 5 sterren">${[1, 2, 3, 4, 5].map((i) =>
    raw(`<svg viewBox="0 0 24 24" class="${i <= Math.round(n) ? "on" : ""}" aria-hidden="true"><path fill="currentColor" d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.5l-5.6 2.9 1.1-6.3L3 9.7l6.2-.9z"/></svg>`))}</span>`;
}

export function aiExplainer() {
  return html`<p class="tiny faint">AI-scores zijn een automatische inschatting op basis van schrijfstijl (zinsritme,
    typische AI-formuleringen, opmaak, eigen notities). Ze zijn geen bewijs. AI-hulp is toegestaan op Lectio; we
    tonen het enkel transparant. <a href="#/ai-check">Hoe werkt de AI-check?</a></p>`;
}
