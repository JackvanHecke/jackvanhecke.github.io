// Lectio — hulpfuncties. Alle HTML gaat via html`` zodat gebruikersinvoer ALTIJD ge-escaped wordt.

class Raw { constructor(s) { this.s = String(s); } toString() { return this.s; } }
export const raw = (s) => new Raw(s);

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" };
export const esc = (v) => String(v ?? "").replace(/[&<>"'`]/g, (c) => ESC[c]);

function toHtml(v) {
  if (v == null || v === false) return "";
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(toHtml).join("");
  return esc(v);
}
/** Tagged template: waarden worden ge-escaped, tenzij ze met raw() of html`` gemaakt zijn. */
export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => { out += toHtml(v) + strings[i + 1]; });
  return new Raw(out);
}
/** Enkel http(s)- en relatieve URL's toelaten in href/src. */
export const safeUrl = (u) => (/^(https?:\/\/|\/|#|\.\/|mailto:)/i.test(String(u ?? "")) ? String(u) : "#");

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function mount(el, content) { el.innerHTML = toHtml(content); return el; }

// ---------- formattering (nl-BE of en-IE, volgens de gekozen taal) ----------
import { lang, locale, t } from "./i18n.js";
export { lang, t };
const eur = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" });
export const euro = (cents) => eur.format((cents ?? 0) / 100);
export const priceLabel = (cents) => (cents ? euro(cents) : "Gratis");
export const fmtDate = (d, opts = { day: "numeric", month: "short", year: "numeric" }) =>
  d ? new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "nl-BE", opts).format(new Date(d)) : "";
export const fmtNum = (n) => new Intl.NumberFormat(locale).format(n ?? 0);
export const fmtDec = (n, d = 1) => new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(Number(n) || 0);
export function timeAgo(d) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(lang === "en" ? "en" : "nl", { numeric: "auto" });
  if (s < 3600) return rtf.format(-Math.max(1, Math.round(s / 60)), "minute");
  if (s < 86400) return rtf.format(-Math.round(s / 3600), "hour");
  if (s < 2592000) return rtf.format(-Math.round(s / 86400), "day");
  return fmtDate(d);
}
export const initials = (name) => String(name || "?").trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
export const DOC_TYPES = { samenvatting: "Samenvatting", notities: "Notities", oefeningen: "Oefeningen",
  examenvragen: "Examenvragen", oplossingen: "Oplossingen", andere: "Andere" };
export const LANGS = { nl: "Nederlands", en: "Engels", fr: "Frans", de: "Duits" };
export function currentYear() {
  const d = new Date(); const y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-${y + 1}`;
}
export function debounce(fn, ms = 250) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

// ---------- opslag (veilig, kan falen in privévensters) ----------
export const store = {
  get(k, d = null) { try { const v = localStorage.getItem("lectio:" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("lectio:" + k, JSON.stringify(v)); } catch { /* geen opslag */ } },
  del(k) { try { localStorage.removeItem("lectio:" + k); } catch { /* geen opslag */ } },
};

// ---------- winkelmand (enkel id's; prijzen komen altijd van de server) ----------
const UUID = /^[0-9a-f-]{36}$/i;
export const cart = {
  ids() { return (store.get("cart", []) || []).filter((x) => UUID.test(x)).slice(0, 20); },
  has(id) { return cart.ids().includes(id); },
  add(id) { const s = new Set(cart.ids()); s.add(id); store.set("cart", [...s]); cart.emit(); },
  remove(id) { store.set("cart", cart.ids().filter((x) => x !== id)); cart.emit(); },
  clear() { store.set("cart", []); cart.emit(); },
  emit() { window.dispatchEvent(new CustomEvent("cart")); },
};

// ---------- feedback ----------
export function toast(msg, type = "ok", ms = 3800) {
  let box = $(".toasts");
  if (!box) { box = document.createElement("div"); box.className = "toasts"; box.setAttribute("aria-live", "polite"); document.body.append(box); }
  const t = document.createElement("div");
  t.className = `toast toast-${type}`;
  t.textContent = msg;
  box.append(t);
  setTimeout(() => { t.style.opacity = "0"; t.style.transition = "opacity .3s"; setTimeout(() => t.remove(), 320); }, ms);
}
export function errMsg(e) {
  const m = e?.message || e?.error_description || String(e || "");
  if (/JWT|sessie|session/i.test(m)) return "Je sessie is verlopen. Log opnieuw in.";
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Geen verbinding. Controleer je internet en probeer opnieuw.";
  if (/duplicate key.*username/i.test(m)) return "Die gebruikersnaam is al bezet.";
  if (/violates check constraint/i.test(m)) return "Een van de velden is ongeldig of te lang.";
  // Supabase Auth (inloglink per e-mail)
  if (/Email address .* is invalid|Unable to validate email/i.test(m)) return "Dit e-mailadres lijkt niet te kloppen. Controleer het en probeer opnieuw.";
  if (/rate limit|only request this after|too many/i.test(m)) return "Je vroeg net al een inloglink aan. Wacht een minuut en probeer opnieuw.";
  if (/Signups not allowed/i.test(m)) return "Nieuwe accounts maken kan even niet. Probeer het later opnieuw.";
  if (/Error sending|not authorized/i.test(m)) return "We konden geen e-mail sturen. Probeer het later opnieuw of log in met Google.";
  if (/link is invalid or has expired|otp_expired|token has expired/i.test(m)) return "Deze inloglink is verlopen of al gebruikt. Vraag een nieuwe aan.";
  if (/code verifier|flow state/i.test(m)) return "Inloggen lukte niet. Open de inloglink in dezelfde browser waarin je hem aanvroeg, of vraag een nieuwe aan.";
  return m.replace(/^.*?ERROR:\s*/, "").slice(0, 220) || "Er ging iets mis.";
}
/** Toont een dialoog en geeft een promise terug met de waarde van de gekozen knop. */
export function dialog({ title, body = "", actions = [{ label: "OK", value: true, cls: "btn-primary" }], onOpen } ) {
  return new Promise((resolve) => {
    const d = document.createElement("dialog");
    d.className = "modal";
    mount(d, html`<form method="dialog" class="modal-body">
      <h3>${title}</h3>${body}
      <div class="row" style="justify-content:flex-end;margin-top:8px">${actions.map((a, i) =>
        html`<button class="btn ${a.cls || ""}" value="${i}" ${a.submit === false ? raw('type="button"') : ""}>${a.label}</button>`)}</div>
    </form>`);
    document.body.append(d);
    d.addEventListener("close", () => {
      const a = actions[Number(d.returnValue)];
      resolve(a ? (typeof a.value === "function" ? a.value(d) : a.value) : null);
      d.remove();
    });
    d.showModal();
    onOpen?.(d);
  });
}
export const confirmDialog = (title, text, okLabel = "Bevestigen", danger = false) =>
  dialog({ title, body: html`<p class="muted">${text}</p>`,
    actions: [{ label: "Annuleren", value: false, cls: "btn-ghost" }, { label: okLabel, value: true, cls: danger ? "btn-danger" : "btn-primary" }] });

export function setTitle(s) { document.title = s ? `${t(s)} · Lectio` : t("Lectio — samenvattingen van studenten, met AI-transparantie"); }

// ---------- iconen (lijn, 24px) ----------
const P = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  cart: '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2"/><circle cx="10" cy="20.5" r="1.2"/><circle cx="17" cy="20.5" r="1.2"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  upload: '<path d="M12 16V4m0 0-5 5m5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  star: '<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.5l-5.6 2.9 1.1-6.3L3 9.7l6.2-.9z" fill="currentColor" stroke="none"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  heartFill: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" fill="currentColor"/>',
  warn: '<path d="M12 4 2.5 20h19z"/><path d="M12 10v4.5M12 17.5v.1"/>',
  gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10.5 3 7.8 4.2C6 5 7 8 12 8zm0 0s1.5-5 4.2-3.8C18 5 17 8 12 8z"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
  euro: '<path d="M18 6.5A7 7 0 1 0 18 17.5M4 10h10M4 14h10"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  download: '<path d="M12 4v12m0 0 5-5m-5 5-5-5M4 20h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  filter: '<path d="M3 5h18l-7 8.5V20l-4-2v-4.5z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  flag: '<path d="M5 21V4m0 0h11l-2 4 2 4H5"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-13M9 7V4h6v3"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  zoomIn: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/>',
  zoomOut: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
  inbox: '<path d="M3 13h5l1.5 3h5L16 13h5M5 5h14l2 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.1"/>',
};
export const icon = (name, cls = "") =>
  raw(`<svg class="i ${esc(cls)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ""}</svg>`);

export const GOOGLE_G = raw(`<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`);

export const LOGO = raw(`<svg class="logo-mark" viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="4" width="20" height="25" rx="4" fill="var(--ink)" transform="rotate(-6 13 16)"/><rect x="8" y="3" width="20" height="25" rx="4" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/><path d="M12.5 10h11M12.5 14.5h11M12.5 19h7" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/><path d="M11.5 18.2h10" stroke="var(--mark)" stroke-width="4.5" stroke-linecap="round" opacity=".9"/></svg>`);

// ---------- AI-weergave ----------
export const AI_LABEL = { laag: "Weinig AI-kenmerken", gemiddeld: "Deels AI", hoog: "Waarschijnlijk AI" };
export function aiChip(doc, short = false) {
  if (doc.ai_score == null) return html`<span class="ai-chip ai-none"><span class="dot">?</span>AI nog niet gecontroleerd</span>`;
  const lvl = doc.ai_level || "laag";
  return html`<span class="ai-chip ai-${lvl}" title="AI-score ${doc.ai_score}/100 — ${AI_LABEL[lvl]}"><span class="dot">${lvl === "hoog" ? "!" : lvl === "gemiddeld" ? "~" : "✓"}</span>${short ? `AI ${doc.ai_score}%` : `${AI_LABEL[lvl]} · ${doc.ai_score}%`}</span>`;
}
export function gauge(score, level) {
  const r = 54, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, score ?? 0));
  const color = level === "hoog" ? "var(--danger)" : level === "gemiddeld" ? "var(--warn)" : "var(--ok)";
  return html`<div class="gauge" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="AI-score ${v} op 100">
    ${raw(`<svg viewBox="0 0 132 132"><circle class="track" cx="66" cy="66" r="${r}" fill="none" stroke-width="12"/><circle class="value" cx="66" cy="66" r="${r}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v / 100)}"/></svg>`)}
    <div class="center"><b>${v}</b><span>AI-score</span></div></div>`;
}
