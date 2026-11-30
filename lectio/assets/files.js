// Bestanden lezen in de browser: PDF (pdf.js) en Word (mammoth), alles lokaal meegeleverd.
let pdfjsP = null;
export async function pdfjs() {
  if (!pdfjsP) {
    pdfjsP = import("../vendor/pdf.min.mjs").then((m) => {
      m.GlobalWorkerOptions.workerSrc = new URL("../vendor/pdf.worker.min.mjs", import.meta.url).href;
      return m;
    });
  }
  return pdfjsP;
}

let mammothP = null;
export function mammoth() {
  if (!mammothP) {
    mammothP = new Promise((resolve, reject) => {
      if (window.mammoth) return resolve(window.mammoth);
      const s = document.createElement("script");
      s.src = new URL("../vendor/mammoth.browser.min.js", import.meta.url).href;
      s.onload = () => resolve(window.mammoth); s.onerror = reject;
      document.head.append(s);
    });
  }
  return mammothP;
}

/** Controleert het echte bestandstype aan de hand van de eerste bytes (niet enkel de extensie). */
export async function sniff(file) {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) return "pdf";
  if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04 && /\.docx$/i.test(file.name)) return "docx";
  return null;
}

/** Maakt tot `n` voorbeeldafbeeldingen (WebP) van de eerste pagina's, met watermerk. */
export async function pdfPreviews(file, n = 3) {
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  const out = [];
  const count = Math.min(n, doc.numPages);
  for (let i = 1; i <= count; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const scale = Math.min(2, 900 / vp.width);
    const v = page.getViewport({ scale });
    const c = document.createElement("canvas");
    c.width = Math.round(v.width); c.height = Math.round(v.height);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: v }).promise;
    watermark(ctx, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/webp", 0.78)) || await new Promise((r) => c.toBlob(r, "image/jpeg", 0.8));
    out.push({ blob, url: URL.createObjectURL(blob), ext: blob.type === "image/webp" ? "webp" : "jpg" });
  }
  return { previews: out, pages: doc.numPages };
}

function watermark(ctx, w, h) {
  ctx.save();
  ctx.globalAlpha = 0.09; ctx.fillStyle = "#14141B";
  ctx.font = `700 ${Math.round(w / 16)}px Inter, sans-serif`;
  ctx.translate(w / 2, h / 2); ctx.rotate(-Math.PI / 6); ctx.textAlign = "center";
  for (let y = -h; y < h; y += w / 4) ctx.fillText("LECTIO · VOORBEELD", 0, y);
  ctx.restore();
}

/** Woorden + eerste tekst uit een Word-bestand (voor de verkoper z'n controle vóór upload). */
export async function docxInfo(file) {
  const m = await mammoth();
  const res = await m.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  const words = res.value.split(/\s+/).filter(Boolean);
  return { words: words.length, pages: Math.max(1, Math.round(words.length / 450)) };
}
