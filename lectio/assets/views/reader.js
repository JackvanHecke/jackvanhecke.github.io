// Lezer: PDF via pdf.js (pagina per pagina, zoom), Word via mammoth → gesaneerde HTML.
import { $, errMsg, html, icon, mount, setTitle, toast } from "../lib.js";
import { fn } from "../api.js";
import { mammoth, pdfjs } from "../files.js";

export async function render({ app, params }) {
  const id = params[0];
  setTitle("Lezen");
  mount(app, html`<div class="reader" role="dialog" aria-label="Documentlezer">
    <div class="reader-bar">
      <a class="icon-btn" href="#/document/${id}" aria-label="Terug">${icon("back")}</a>
      <span class="title" id="r-title">Laden…</span>
      <button class="icon-btn" id="zo" aria-label="Uitzoomen">${icon("zoomOut")}</button>
      <button class="icon-btn" id="zi" aria-label="Inzoomen">${icon("zoomIn")}</button>
      <button class="btn btn-sm btn-ink" id="dl">${icon("download")}<span class="hide-m">Download</span></button>
    </div>
    <div class="reader-body" id="r-body" translate="no"><div class="skeleton" style="max-width:780px;height:70vh;margin:0 auto"></div></div>
  </div>`);
  document.body.style.overflow = "hidden";
  window.addEventListener("hashchange", () => { document.body.style.overflow = ""; }, { once: true });

  let info;
  try { info = await fn("lectio-download", { document_id: id, purpose: "view" }); }
  catch (e) { mount($("#r-body"), html`<div class="empty"><div class="art">${icon("lock")}</div><h3>Geen toegang</h3><p>${errMsg(e)}</p><a class="btn btn-primary" href="#/document/${id}">Naar het document</a></div>`); return; }
  $("#r-title").textContent = info.title;
  setTitle(info.title);
  $("#dl").addEventListener("click", async () => {
    try { const d = await fn("lectio-download", { document_id: id, purpose: "download" }); location.href = d.url; }
    catch (e) { toast(errMsg(e), "error"); }
  });

  const body = $("#r-body");
  const buf = await (await fetch(info.url)).arrayBuffer();
  if (info.ext === "pdf") {
    const lib = await pdfjs();
    const doc = await lib.getDocument({ data: buf, isEvalSupported: false }).promise;
    let zoom = Math.min(1.6, (body.clientWidth - 32) / 612);
    const wrap = document.createElement("div"); wrap.className = "reader-pages"; body.replaceChildren(wrap);
    const canvases = [];
    for (let i = 1; i <= doc.numPages; i++) { const c = document.createElement("canvas"); c.dataset.page = String(i); c.setAttribute("aria-label", `Pagina ${i}`); c.width = 612; c.height = 792; wrap.append(c); canvases.push(c); }
    const rendered = new Map();
    const draw = async (c) => {
      const n = Number(c.dataset.page), key = `${n}@${zoom}`;
      if (rendered.get(n) === key) return; rendered.set(n, key);
      const page = await doc.getPage(n), dpr = Math.min(window.devicePixelRatio || 1, 2);
      const v = page.getViewport({ scale: zoom * dpr });
      c.width = v.width; c.height = v.height; c.style.width = `${v.width / dpr}px`;
      await page.render({ canvasContext: c.getContext("2d"), viewport: v }).promise;
    };
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && draw(e.target)), { root: body, rootMargin: "800px" });
    canvases.forEach((c) => io.observe(c));
    const rezoom = (f) => { zoom = Math.max(0.5, Math.min(3, zoom * f)); canvases.forEach((c) => { const r = c.getBoundingClientRect(); if (r.bottom > -1000 && r.top < innerHeight + 1000) draw(c); }); };
    $("#zi").addEventListener("click", () => rezoom(1.2)); $("#zo").addEventListener("click", () => rezoom(1 / 1.2));
  } else {
    const m = await mammoth();
    const res = await m.convertToHtml({ arrayBuffer: buf });
    const clean = window.DOMPurify.sanitize(res.value, { USE_PROFILES: { html: true }, FORBID_TAGS: ["style", "form", "input", "iframe"], FORBID_ATTR: ["style", "onerror", "onload"] });
    const view = document.createElement("article"); view.className = "docx-view"; view.innerHTML = clean;
    body.replaceChildren(view);
    let size = 17;
    $("#zi").addEventListener("click", () => { size = Math.min(26, size + 1); view.style.fontSize = size + "px"; });
    $("#zo").addEventListener("click", () => { size = Math.max(13, size - 1); view.style.fontSize = size + "px"; });
  }
}
