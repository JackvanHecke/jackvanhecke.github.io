// Winkelmand + afrekenen + bestellingsstatus. De browser toont een prijsindicatie;
// het definitieve bedrag (korting, servicekost, tegoed) berekent de server in lectio-checkout.
import { $, cart, errMsg, euro, html, icon, mount, priceLabel, setTitle, store, toast } from "../lib.js";
import { CARD_COLS, fn, loadAccount, loadSettings, sb, state } from "../api.js";
import { empty } from "../components.js";
import { go } from "../app.js";

export async function render(ctx) {
  if (ctx.name === "order") return renderOrder(ctx);
  setTitle("Winkelmand");
  const ids = cart.ids();
  const s = await loadSettings();
  if (!ids.length) {
    mount(ctx.app, html`<div class="wrap page">${empty("cart", "Je winkelmand is leeg", "Zoek een samenvatting voor je vakken en voeg ze hier toe.", html`<a class="btn btn-primary" href="#/ontdek">${icon("search")}Ontdek samenvattingen</a>`)}</div>`);
    return;
  }
  const { data: docs } = await sb.from("documents").select(CARD_COLS).in("id", ids);
  const avail = docs || [];
  const gone = ids.filter((id) => !avail.some((d) => d.id === id));
  gone.forEach((id) => cart.remove(id));
  let owned = [];
  if (state.user && avail.length) {
    const { data } = await sb.from("purchases").select("document_id").eq("buyer_id", state.user.id).in("document_id", avail.map((d) => d.id));
    owned = (data || []).map((r) => r.document_id);
    owned.forEach((id) => cart.remove(id));
  }
  const items = avail.filter((d) => !owned.includes(d.id) && d.seller_id !== state.user?.id);
  const subtotal = items.reduce((n, d) => n + d.price_cents, 0);
  const savedCode = store.get("ref") || "";
  const credit = state.account?.credit_cents || 0;

  mount(ctx.app, html`<div class="wrap page">
    <h1 style="font-size:clamp(32px,5vw,52px);margin-bottom:24px">Winkelmand</h1>
    ${owned.length ? html`<div class="notice ok" style="margin-bottom:16px">${icon("check")}<span>${owned.length} document(en) had je al; die staan in je <a href="#/bibliotheek">bibliotheek</a>.</span></div>` : ""}
    <div class="doc-layout">
      <div class="card flat" style="padding:0;overflow:hidden">
        ${items.map((d) => html`<div class="row between" style="padding:16px 20px;border-bottom:1px solid var(--line);gap:14px;flex-wrap:nowrap">
          <a href="#/document/${d.id}" style="text-decoration:none;min-width:0;flex:1"><div class="doc-title" style="font-size:17px">${d.title}</div><div class="doc-meta">${d.course}${d.school_name ? " · " + d.school_name : ""}</div></a>
          <span class="price" style="font-size:19px">${priceLabel(d.price_cents)}</span>
          <button class="icon-btn" data-remove="${d.id}" aria-label="Verwijder ${d.title}">${icon("trash")}</button></div>`)}
        ${!items.length ? html`<p class="muted" style="padding:20px">Niets meer om af te rekenen.</p>` : ""}
      </div>
      <aside class="buy-box"><form class="card stack" id="checkout">
        <h2 class="card-title" style="margin:0">Overzicht</h2>
        <div class="field"><label for="code">Kortingscode of vriendencode</label>
          <div class="input-group"><input class="input" id="code" value="${savedCode}" autocomplete="off" autocapitalize="characters" placeholder="Bv. VRIEND123">
          <button class="btn" type="button" id="check-code">Toepassen</button></div><span class="hint" id="code-msg"></span></div>
        ${credit ? html`<label class="check"><input type="checkbox" id="use-credit" checked> Gebruik je tegoed (${euro(credit)})</label>` : ""}
        <div class="earn-preview">
          <span>Subtotaal</span><b>${euro(subtotal)}</b>
          <span>Korting</span><b id="disc">– ${euro(0)}</b>
          <span>Servicekost</span><b id="fee">${subtotal ? euro(s.service_fee_cents ?? 49) : euro(0)}</b>
          ${credit ? html`<span>Tegoed</span><b id="cred">– ${euro(0)}</b>` : ""}
          <span style="font-weight:700;font-size:17px">Totaal</span><b class="price" style="font-size:26px" id="total">${euro(subtotal + (subtotal ? s.service_fee_cents ?? 49 : 0))}</b>
        </div>
        <label class="check"><input type="checkbox" id="waiver" required>
          <span class="small">Ik wil meteen toegang tot de digitale inhoud en weet dat ik daardoor mijn herroepingsrecht van 14 dagen verlies. Lectio's <a href="./voorwaarden/#garantie" target="_blank" rel="noopener">tevredenheidsgarantie</a> blijft gelden.</span></label>
        <button class="btn btn-primary btn-lg btn-block" type="submit" ${items.length ? "" : "disabled"}>${icon("lock")}${subtotal ? "Veilig betalen" : "Gratis toevoegen"}</button>
        <p class="tiny faint" style="text-align:center">Betaling via Mollie · Bancontact · kaart · Apple Pay · iDEAL</p>
      </form></aside>
    </div></div>`);

  ctx.app.querySelectorAll("[data-remove]").forEach((b) => b.addEventListener("click", () => { cart.remove(b.dataset.remove); go("#/winkelmand"); }));

  let applied = null;
  const recalc = () => {
    let disc = 0;
    if (applied?.valid) {
      const eligible = items.filter((d) => (!applied.document_id || d.id === applied.document_id) && (!applied.seller_id || d.seller_id === applied.seller_id)).reduce((n, d) => n + d.price_cents, 0);
      if (subtotal >= (applied.min_order_cents || 0)) disc = applied.kind === "percent" ? Math.floor(eligible * applied.value / 100) : Math.min(applied.value, eligible);
    }
    const net = Math.max(0, subtotal - disc), fee = net ? (s.service_fee_cents ?? 49) : 0;
    const useCredit = $("#use-credit")?.checked ? Math.min(credit, net + fee) : 0;
    $("#disc").textContent = "– " + euro(disc); $("#fee").textContent = euro(fee);
    if ($("#cred")) $("#cred").textContent = "– " + euro(useCredit);
    $("#total").textContent = euro(net + fee - useCredit);
  };
  const checkCode = async () => {
    const code = $("#code").value.trim().toUpperCase(), msg = $("#code-msg");
    if (!code) { applied = null; msg.textContent = ""; recalc(); return; }
    if (!state.user) { msg.textContent = "Log in om een code te gebruiken."; return; }
    const { data, error } = await sb.rpc("check_code", { p_code: code });
    if (error) { msg.textContent = errMsg(error); return; }
    applied = data; msg.textContent = data.message; msg.style.color = data.valid ? "var(--ok)" : "var(--danger)";
    recalc();
  };
  $("#check-code").addEventListener("click", checkCode);
  $("#use-credit")?.addEventListener("change", recalc);
  if (savedCode && state.user) checkCode();

  $("#checkout").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.user) { go(`#/login?next=${encodeURIComponent("#/winkelmand")}`); return; }
    if (!$("#waiver").checked) { toast("Vink de bevestiging over directe toegang aan.", "error"); $("#waiver").focus(); return; }
    const btn = e.target.querySelector("[type=submit]"); btn.classList.add("is-loading");
    try {
      const res = await fn("lectio-checkout", { document_ids: items.map((d) => d.id), code: $("#code").value.trim() || undefined,
        use_credit: !!$("#use-credit")?.checked, waiver: true, lang: document.documentElement.lang === "en" ? "en" : "nl" });
      store.del("ref");
      if (res.status === "betaald") { cart.clear(); await loadAccount(); go(`#/bestelling/${res.order_id}`); return; }
      if (res.checkout_url && /^https:\/\/(www\.)?mollie\.com\//.test(res.checkout_url)) { location.href = res.checkout_url; return; }
      throw new Error("Kon de betaalpagina niet openen.");
    } catch (err) { btn.classList.remove("is-loading"); toast(errMsg(err), "error"); }
  });
}

async function renderOrder({ app, params }) {
  setTitle("Bestelling");
  if (!state.user) { go(`#/login?next=${encodeURIComponent("#/bestelling/" + params[0])}`); return; }
  mount(app, html`<div class="wrap page"><div class="auth"><div class="card" id="ord" style="text-align:center"><div class="skeleton" style="height:180px"></div></div></div></div>`);
  let tries = 0;
  const poll = async () => {
    const { data: o } = await sb.from("orders").select("id,status,total_cents,created_at,order_items(title,document_id)").eq("id", params[0]).maybeSingle();
    const box = $("#ord"); if (!box) return;
    if (!o) { mount(box, html`<h2>Bestelling niet gevonden</h2>`); return; }
    if (o.status === "open" && tries++ < 20) {
      mount(box, html`<div class="empty" style="padding:20px"><div class="art">${icon("lock")}</div><h2>Betaling verwerken…</h2><p>Dit duurt meestal enkele seconden.</p></div>`);
      setTimeout(poll, 2500); return;
    }
    if (o.status === "betaald") {
      cart.clear(); loadAccount().catch(() => {});
      mount(box, html`<div class="empty" style="padding:20px"><div class="art" style="background:var(--ok-soft);color:var(--ok)">${icon("check")}</div>
        <h2>Gelukt! 🎉</h2><p>${(o.order_items || []).length} document(en) staan nu in je bibliotheek.${o.total_cents ? " Totaal betaald: " + euro(o.total_cents) + "." : ""}</p>
        <div class="row" style="justify-content:center"><a class="btn btn-primary" href="#/bibliotheek">${icon("book")}Naar mijn bibliotheek</a>
        ${o.order_items?.[0]?.document_id ? html`<a class="btn" href="#/lezen/${o.order_items[0].document_id}">Meteen lezen</a>` : ""}</div>
        <p class="small muted" style="margin-top:12px">Na het lezen kan je een (optionele) review achterlaten — daar help je andere studenten mee.</p></div>`);
    } else {
      mount(box, html`<div class="empty" style="padding:20px"><div class="art" style="background:var(--danger-soft);color:var(--danger)">${icon("close")}</div>
        <h2>${o.status === "open" ? "Nog geen bevestiging" : "Betaling niet gelukt"}</h2><p>${o.status === "open" ? "We hebben nog geen bevestiging van de bank. Vernieuw deze pagina binnen een minuut." : "Er werd niets aangerekend. Gebruikt tegoed staat terug op je account."}</p>
        <a class="btn btn-primary" href="#/winkelmand">Opnieuw proberen</a></div>`);
    }
  };
  poll();
}
