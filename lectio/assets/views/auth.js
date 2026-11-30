import { $, errMsg, GOOGLE_G, html, icon, LOGO, mount, setTitle, toast } from "../lib.js";
import { signInEmail, signInGoogle, state } from "../api.js";
import { go } from "../app.js";

export async function render({ app, query }) {
  setTitle("Inloggen");
  const next = (query.get("next") || "#/").startsWith("#/") ? query.get("next") || "#/" : "#/";
  if (state.user) { go(next); return; }
  mount(app, html`<div class="wrap page"><div class="auth">
    <div class="card">
      <div style="display:grid;justify-items:center;gap:10px;text-align:center">${LOGO}
        <h1 style="font-size:34px">Welkom bij Lectio</h1>
        <p class="muted">Log in om te kopen, te verkopen en je bibliotheek op al je toestellen te openen.</p></div>
      <button class="btn btn-google btn-lg btn-block" id="g">${GOOGLE_G}Doorgaan met Google</button>
      <div class="or">of met een e-maillink</div>
      <form id="mail" class="stack" novalidate>
        <div class="field"><label for="em">E-mailadres</label>
          <input class="input" id="em" type="email" autocomplete="email" inputmode="email" required placeholder="naam@student.kuleuven.be"></div>
        <button class="btn btn-ink btn-block" type="submit">${icon("bolt")}Stuur me een inloglink</button>
      </form>
      <p class="tiny faint" style="text-align:center">Door verder te gaan ga je akkoord met de <a href="./voorwaarden/">algemene voorwaarden</a>
        en het <a href="./privacy/">privacybeleid</a>. Je JAVAC-account werkt ook voor andere JAVAC-apps.</p>
    </div></div></div>`);
  $("#g").addEventListener("click", async (e) => {
    e.currentTarget.classList.add("is-loading");
    try { await signInGoogle(next); } catch (err) { e.currentTarget.classList.remove("is-loading"); toast(errMsg(err), "error"); }
  });
  $("#mail").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = $("#em"), btn = e.target.querySelector("button");
    if (!input.checkValidity()) { input.classList.add("is-invalid"); input.focus(); return; }
    btn.classList.add("is-loading");
    try {
      await signInEmail(input.value.trim(), next);
      mount(e.target, html`<div class="notice ok">${icon("check")}<span>Check je mailbox (${input.value.trim()}) en klik op de link om in te loggen. Kijk ook even bij spam.</span></div>`);
    } catch (err) { btn.classList.remove("is-loading"); toast(errMsg(err), "error"); }
  });
}
