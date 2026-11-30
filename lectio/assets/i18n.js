// Lectio — taal (NL/EN). De app is in het Nederlands geschreven; in het Engels vertaalt deze laag
// de interface live (tekst, placeholders, aria-labels) via een woordenboek. Inhoud van gebruikers
// (titels, beschrijvingen, reviews, documenttekst) staat in [translate=no] en blijft onaangeroerd.

const KEY = "lectio:lang";
function pick() {
  try {
    const q = new URLSearchParams(location.search).get("lang") || new URLSearchParams(location.hash.split("?")[1] || "").get("lang");
    if (q === "nl" || q === "en") { localStorage.setItem(KEY, JSON.stringify(q)); return q; }
  } catch { /* geen opslag */ }
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s === "nl" || s === "en") return s; } catch { /* geen opslag */ }
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || "nl"];
  return langs.some((l) => /^nl/i.test(l)) ? "nl" : "en";
}

export const lang = pick();
export const locale = lang === "en" ? "en-IE" : "nl-BE";
document.documentElement.lang = lang === "en" ? "en" : "nl-BE";

export function setLang(l) {
  try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* geen opslag */ }
  const u = new URL(location.href);
  u.searchParams.delete("lang");
  u.hash = u.hash.replace(/([?&])lang=[a-z]{2}&?/, "$1").replace(/[?&]$/, "");
  if (u.search !== location.search) location.replace(u.href);
  else { history.replaceState(null, "", u.href); location.reload(); }
}

let D = null, P = [];
const EN = new Set();
/** Teksten zonder vertaling (handig bij ontwikkelen: window.__i18nMisses). */
export const misses = new Set();

const SKIP = "script,style,textarea,pre,code,[translate=no],[contenteditable]";
const ATTRS = ["placeholder", "aria-label", "title", "alt"];
const SVG = "http://www.w3.org/2000/svg";
const INLINE = new Set(["B", "STRONG", "I", "EM", "A", "SPAN", "MARK", "SMALL", "KBD", "SUB", "SUP", "U", "S", "BR", "ABBR", "TIME", "Q"]);
const NUM = /(^|[^\p{L}\d{])((?:€\s?)?\d+(?:[.,]\d+)*)(?![\p{L}\d}])/gu;
const norm = (s) => s.replace(/\s+/g, " ").trim();

function lookup(k) {
  if (D.has(k)) return D.get(k);
  const nums = [];
  const tk = k.replace(NUM, (_m, a, n) => { nums.push(n); return a + "§"; });
  if (nums.length && D.has(tk)) { let i = 0; return D.get(tk).replace(/§(\d)?/g, (_m, j) => nums[j != null ? +j - 1 : i++] ?? ""); }
  for (const [re, f] of P) { const m = k.match(re); if (m) return typeof f === "function" ? f(m, tr) : k.replace(re, f); }
  return null;
}

/** Vertaalt één tekst; geeft null terug als er geen vertaling is. */
export function tr(s) {
  if (!D) return null;
  const k = norm(String(s ?? ""));
  if (!k || !/\p{L}/u.test(k)) return null;
  let r = lookup(k);
  if (r == null) {
    for (const sep of [" · ", " — ", " – "]) {
      if (!k.includes(sep)) continue;
      const parts = k.split(sep), tp = parts.map((p) => (p.trim() ? lookup(p.trim()) : null));
      if (tp.some((x) => x != null)) { r = parts.map((p, i) => tp[i] ?? p).join(sep); break; }
    }
  }
  if (r == null && !EN.has(k)) misses.add(k);
  return r;
}
/** Vertaal een string uit code (titels, deelteksten). */
export const t = (s) => (D ? tr(s) ?? s : s);

function doText(n) {
  const v = n.nodeValue, r = tr(v);
  if (r != null && r !== norm(v)) n.nodeValue = v.match(/^\s*/)[0] + r + v.match(/\s*$/)[0];
}
function doAttrs(el) {
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v) { const r = tr(v); if (r != null && r !== v) el.setAttribute(a, r); }
  }
}
// Zin met opmaak (bv. "Je houdt <b>80%</b> van elke verkoop") als geheel vertalen, zodat de woordvolgorde klopt.
function doMixed(el) {
  let hasText = false, k = "";
  const els = [];
  for (const c of el.childNodes) {
    if (c.nodeType === 3) { if (c.nodeValue.trim()) hasText = true; k += c.nodeValue; }
    else if (c.nodeType === 1) {
      if (c.namespaceURI === SVG || c.tagName === "IMG") continue;
      if (!INLINE.has(c.tagName)) return false;
      k += `{${els.length}}`; els.push(c);
    }
  }
  if (!hasText || !els.length) return false;
  const r = lookup(norm(k));
  if (r == null) { misses.add(norm(k)); return false; }
  const kids = [...el.childNodes], isPart = (c) => c.nodeType === 3 || els.includes(c);
  const first = kids.findIndex(isPart);
  let last = kids.length - 1; while (last > first && !isPart(kids[last])) last--;
  const anchor = kids[last].nextSibling;
  for (let i = first; i <= last; i++) if (isPart(kids[i])) kids[i].remove();
  const frag = document.createDocumentFragment();
  for (const part of r.split(/(\{\d+\})/)) {
    const m = part.match(/^\{(\d+)\}$/);
    if (m) { if (els[+m[1]]) frag.append(els[+m[1]]); } else if (part) frag.append(document.createTextNode(part));
  }
  el.insertBefore(frag, anchor);
  return true;
}
function doElement(el) {
  // Vaste vertaling voor woorden met meerdere betekenissen: <p data-en="Selling">Verkopen</p>
  if (el.dataset.en != null) { if (el.textContent !== el.dataset.en) el.textContent = el.dataset.en; return; }
  if (!doMixed(el)) for (const c of el.childNodes) if (c.nodeType === 3) doText(c);
  doAttrs(el);
  if (el.tagName === "A") { const h = el.getAttribute("href"); if (h && /^\.\/(privacy|voorwaarden)\/(?!en\/)/.test(h)) el.setAttribute("href", h.replace(/^(\.\/(?:privacy|voorwaarden)\/)/, "$1en/")); }
  if (el.tagName === "INPUT" && /^(submit|button)$/.test(el.type) && el.value) { const r = tr(el.value); if (r) el.value = r; }
}
function translateTree(root) {
  if (root.nodeType !== 1) return;
  if (root.tagName === "TEXTAREA") { doAttrs(root); return; }
  if (root.closest(SKIP)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (n) => {
      if (!n.matches(SKIP)) return NodeFilter.FILTER_ACCEPT;
      if (n.tagName === "TEXTAREA") doAttrs(n); // placeholder wel, inhoud niet
      return NodeFilter.FILTER_REJECT;
    } });
  let n = root;
  do doElement(n); while ((n = w.nextNode()));
}

const obs = new MutationObserver((recs) => {
  for (const r of recs) {
    if (r.type === "childList") {
      for (const n of r.addedNodes) {
        if (n.nodeType === 1) translateTree(n);
        else if (n.nodeType === 3 && n.parentElement && !n.parentElement.closest(SKIP)) { if (!doMixed(n.parentElement)) doText(n); }
      }
    } else if (r.type === "characterData") {
      const p = r.target.parentElement;
      if (p && !p.closest(SKIP)) doText(r.target);
    } else if (r.type === "attributes" && (r.target.tagName === "TEXTAREA" || !r.target.closest(SKIP))) doAttrs(r.target);
  }
  obs.takeRecords(); // onze eigen wijzigingen niet opnieuw verwerken
});

export async function initI18n() {
  if (lang !== "en") return;
  const m = await import("./i18n-en.js?v=3");
  D = new Map(m.TEXT); P = m.PATTERNS;
  for (const v of D.values()) EN.add(norm(v));
  window.__i18nMisses = misses;
  translateTree(document.body);
  obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
