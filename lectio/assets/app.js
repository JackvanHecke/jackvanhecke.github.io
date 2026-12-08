// Lectio — app-shell en router (hash-routes, werkt op GitHub Pages en elk statisch domein)
import { $, $$, cart, errMsg, html, icon, initials, LOGO, mount, setTitle, store, toast } from "./lib.js";
import { loadSession, loadAccount, sb, state } from "./api.js";
import { initI18n, lang, setLang } from "./i18n.js";

const routes = [
  [/^$/, () => import("./views/home.js"), "home"],
  [/^ontdek$/, () => import("./views/browse.js"), "browse"],
  [/^vak\/(\d{1,12})$/, () => import("./views/browse.js"), "course"],
  [/^document\/([0-9a-f-]{36})$/, () => import("./views/document.js"), "document"],
  [/^verkoper\/([a-z0-9_]{3,24})$/, () => import("./views/seller.js"), "seller"],
  [/^login$/, () => import("./views/auth.js"), "login"],
  [/^winkelmand$/, () => import("./views/cart.js"), "cart"],
  [/^bestelling\/([0-9a-f-]{36})$/, () => import("./views/cart.js"), "order"],
  [/^bibliotheek$/, () => import("./views/library.js"), "library", true],
  [/^favorieten$/, () => import("./views/library.js"), "favorites", true],
  [/^lezen\/([0-9a-f-]{36})$/, () => import("./views/reader.js"), "reader", true],
  [/^verkopen$/, () => import("./views/sell.js"), "sell"],
  [/^gezocht$/, () => import("./views/gezocht.js"), "wanted"],
  [/^dashboard$/, () => import("./views/dashboard.js"), "dashboard", true],
  [/^account$/, () => import("./views/account.js"), "account", true],
  [/^admin$/, () => import("./views/admin.js"), "admin", true],
  [/^ai-check$/, () => import("./views/info.js"), "aicheck"],
  [/^hoe-het-werkt$/, () => import("./views/info.js"), "how"],
];

export function parseHash() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
  const [path, qs = ""] = h.split("?");
  return { path: path.replace(/\/$/, ""), query: new URLSearchParams(qs) };
}
export const go = (to) => { if (location.hash === to) route(); else location.hash = to; };

let renderId = 0;
export async function route() {
  const id = ++renderId;
  const { path, query } = parseHash();
  rememberRef(query);
  const app = $("#app");
  const match = routes.find(([re]) => re.test(path));
  if (!match) { setTitle("Niet gevonden"); mount(app, notFound()); return; }
  const [re, load, name, needsAuth] = match;
  const params = path.match(re).slice(1);
  if (needsAuth && !state.user) { go(`#/login?next=${encodeURIComponent("#/" + path + (query.toString() ? "?" + query : ""))}`); return; }
  updateNav(name);
  try {
    const mod = await load();
    if (id !== renderId) return;
    app.setAttribute("aria-busy", "true");
    await mod.render({ app, params, query, name });
    if (id !== renderId) return;
    app.removeAttribute("aria-busy");
    if (!query.has("keep")) window.scrollTo({ top: 0, behavior: "instant" });
    $("#app h1")?.setAttribute("tabindex", "-1");
  } catch (e) {
    if (id !== renderId) return; // een oudere weergave faalde nadat al een nieuwe startte
    console.error(e);
    mount(app, html`<div class="wrap page"><div class="empty"><div class="art">${icon("warn")}</div><h3>Er ging iets mis</h3>
      <p>${errMsg(e)}</p><a class="btn" href="#/">Naar de startpagina</a></div></div>`);
  }
}

// Vriendencode uit een gedeelde link (#/?ref=CODE of #/document/…?ref=CODE) onthouden voor de winkelmand.
// Eigen code of een code die al bewaard is: niets tonen.
function rememberRef(query) {
  const ref = query.get("ref")?.toUpperCase();
  if (!ref || !/^[A-Z0-9]{6,12}$/.test(ref) || store.get("ref") === ref || state.account?.referral_code === ref) return;
  store.set("ref", ref);
  toast("Vriendencode opgeslagen — je krijgt korting bij je eerste aankoop 🎉");
}

function notFound() {
  return html`<div class="wrap page"><div class="empty"><div class="art">${icon("search")}</div>
    <h1 style="font-size:40px">Deze pagina bestaat niet</h1><p>Misschien is de link verouderd of verkeerd getypt.</p>
    <a class="btn btn-primary" href="#/ontdek">Ontdek samenvattingen</a></div></div>`;
}

// ---------- kop, tabbalk, footer ----------
function header() {
  const u = state.account?.profile;
  return html`<a class="skip" href="#app">Naar de inhoud</a>
  <header class="topbar" id="topbar"><div class="wrap topbar-inner">
    <a class="logo" href="#/" aria-label="Lectio, naar de startpagina">${LOGO}<span>Lectio</span></a>
    <nav class="nav" aria-label="Hoofdmenu">
      <a href="#/ontdek" data-nav="browse">Ontdek</a>
      <a href="#/verkopen" data-nav="sell">Verkopen</a>
      <a href="#/gezocht" data-nav="wanted">Gezocht</a>
      ${state.user ? html`<a href="#/bibliotheek" data-nav="library">Bibliotheek</a>` : html`<a href="#/hoe-het-werkt" data-nav="how">Hoe het werkt</a>`}
      ${state.account?.is_admin ? html`<a href="#/admin" data-nav="admin">Beheer</a>` : ""}
    </nav>
    <form class="top-search" role="search" id="top-search">
      ${icon("search")}<label class="sr-only" for="q-top">Zoeken</label>
      <input id="q-top" name="q" type="search" placeholder="Zoek vak, school of onderwerp…" autocomplete="off" enterkeyhint="search">
    </form>
    <div class="top-actions">
      <button class="icon-btn lang-btn" id="lang-btn" type="button" translate="no" lang="${lang === "en" ? "nl" : "en"}" aria-label="${lang === "en" ? "Nederlands" : "English"}" title="${lang === "en" ? "Nederlands" : "English"}">${lang === "en" ? "NL" : "EN"}</button>
      <button class="icon-btn hide-m" id="theme-btn" type="button" aria-label="Wissel licht/donker thema">${icon("moon")}</button>
      <a class="icon-btn" href="#/winkelmand" aria-label="Winkelmand">${icon("cart")}<span class="count" id="cart-count" hidden></span></a>
      ${u ? html`<a class="avatar" href="#/account" aria-label="Mijn account">${initials(u.display_name)}</a>`
          : html`<a class="btn btn-ink btn-sm" href="#/login">Inloggen</a>`}
    </div>
  </div></header>`;
}

function tabbar() {
  return html`<nav class="tabbar" aria-label="Snelmenu">
    <a href="#/" data-nav="home">${icon("home")}<span>Start</span></a>
    <a href="#/ontdek" data-nav="browse">${icon("search")}<span>Zoek</span></a>
    <a href="#/verkopen" class="sell" data-nav="sell"><span class="plus">${icon("plus")}</span><span>Verkoop</span></a>
    <a href="#/bibliotheek" data-nav="library">${icon("book")}<span>Bibliotheek</span></a>
    <a href="${state.user ? "#/account" : "#/login"}" data-nav="account">${icon("user")}<span>${state.user ? "Account" : "Login"}</span></a>
  </nav>`;
}

function footer() {
  const y = new Date().getFullYear();
  return html`<div class="wrap"><div class="footer-grid">
    <div><a class="logo" href="#/">${LOGO}<span>Lectio</span></a>
      <p style="margin-top:12px;max-width:36ch">Samenvattingen van studenten, voor studenten. Eerlijke prijzen, lage commissie en als enige met een AI-transparantiescore op elk document.</p>
      <a class="powered" href="https://javacsoftware.be/javac/" rel="noopener"><b>JAVAC</b> Powered by JAVAC Software</a></div>
    <div><h4>Lectio</h4><ul><li><a href="#/ontdek">Ontdekken</a></li><li><a href="#/verkopen">Verkopen</a></li><li><a href="#/gezocht">Gezocht-bord</a></li><li><a href="#/hoe-het-werkt">Hoe het werkt</a></li><li><a href="#/ai-check">AI-check</a></li></ul></div>
    <div><h4>Account</h4><ul><li><a href="#/bibliotheek">Bibliotheek</a></li><li><a href="#/dashboard">Verkopersdashboard</a></li><li><a href="#/account">Vriendencode</a></li><li><a href="#/favorieten">Favorieten</a></li></ul></div>
    <div><h4>Juridisch</h4><ul><li><a href="${legal("privacy")}">Privacybeleid</a></li><li><a href="${legal("voorwaarden")}">Algemene voorwaarden</a></li><li><a href="${legal("privacy")}#cookies">Cookies</a></li><li><a href="mailto:jackvanhecke1@gmail.com?subject=Lectio">Contact</a></li></ul></div>
  </div>
  <div class="footer-bottom"><span>© ${y} Lectio · een product van JAVAC Software (Jack Van Hecke, België)</span>
    <span class="lang-switch" translate="no"><button type="button" data-lang="nl" aria-pressed="${lang === "nl"}" lang="nl">Nederlands</button> · <button type="button" data-lang="en" aria-pressed="${lang === "en"}" lang="en">English</button></span>
    <span>Veilig betalen met Bancontact, kaart & Apple Pay via Mollie</span></div></div>`;
}

export const legal = (page) => `./${page}/${lang === "en" ? "en/" : ""}`;

function updateNav(name) {
  $$("[data-nav]").forEach((a) => {
    const on = a.dataset.nav === name || (name === "favorites" && a.dataset.nav === "library") ||
      (["dashboard", "account"].includes(name) && a.dataset.nav === "account");
    on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  });
}

export function renderShell() {
  mount($("#header"), header());
  mount($("#tabbar"), tabbar());
  mount($("#footer"), footer());
  updateCartCount();
  $("#top-search")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = new FormData(e.target).get("q")?.toString().trim();
    go(`#/ontdek${q ? "?q=" + encodeURIComponent(q) : ""}`);
  });
  $("#theme-btn")?.addEventListener("click", toggleTheme);
  $("#lang-btn")?.addEventListener("click", () => setLang(lang === "en" ? "nl" : "en"));
  $$("[data-lang]").forEach((b) => b.addEventListener("click", () => { if (b.dataset.lang !== lang) setLang(b.dataset.lang); }));
  updateNav(routes.find(([re]) => re.test(parseHash().path))?.[2]);
}

function updateCartCount() {
  const n = cart.ids().length, el = $("#cart-count");
  if (!el) return;
  el.hidden = !n; el.textContent = String(n);
}

function applyTheme() {
  const t = store.get("theme");
  if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
}
function toggleTheme() {
  const dark = document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  store.set("theme", dark ? "light" : "dark");
  applyTheme();
}

// ---------- start ----------
async function boot() {
  applyTheme();
  await initI18n().catch((e) => console.warn(e));
  // Terug van een inloglink of Google: ?code=… (PKCE) of een fout in ?error= en/of #error=
  const back = new URLSearchParams(location.search);
  const hashErr = /^#error=/.test(location.hash) ? new URLSearchParams(location.hash.slice(1)) : null;
  const hadCode = back.has("code");
  await loadSession().catch((e) => console.warn(e));
  renderShell();
  sb.auth.onAuthStateChange(async (event, session) => {
    if (event === "SIGNED_IN" && session?.user?.id !== state.user?.id) {
      state.session = session; state.user = session.user;
      await loadAccount().catch(console.warn);
      renderShell();
      const next = sessionStorage.getItem("lectio:next");
      sessionStorage.removeItem("lectio:next");
      toast(`Welkom${state.account?.profile ? ", " + state.account.profile.display_name.split(" ")[0] : ""}!`);
      if (next && next.startsWith("#/")) { go(next); return; }
      route();
    } else if (event === "SIGNED_OUT") {
      state.session = state.user = state.account = null;
      renderShell(); route();
    } else if (event === "TOKEN_REFRESHED") {
      state.session = session;
    }
  });
  // Na OAuth of een inloglink staat ?code= in de URL; supabase-js wisselt die in. Ruim de URL op.
  // Een fout staat ook in de hash (#error=…); die mag de router niet als pagina zien.
  const authErr = back.get("error_description") || back.get("error") || hashErr?.get("error_description") || hashErr?.get("error");
  if (authErr) {
    toast(errMsg({ message: authErr }), "error");
    history.replaceState(null, "", location.pathname + "#/login");
  } else if (hadCode && !state.user) {
    toast(errMsg({ message: "code verifier" }), "error");
    history.replaceState(null, "", location.pathname + "#/login");
  } else if (back.has("code")) {
    history.replaceState(null, "", location.pathname + location.hash);
  }
  window.addEventListener("hashchange", route);
  window.addEventListener("cart", updateCartCount);
  window.addEventListener("scroll", () => $("#topbar")?.classList.toggle("scrolled", scrollY > 8), { passive: true });
  await route();
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}
boot();
