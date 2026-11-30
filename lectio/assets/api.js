// Lectio — verbinding met Supabase (gedeeld JAVAC-project, schema "lectio").
// De publishable key is publiek bedoeld; alle beveiliging zit in Row Level Security en de Edge Functions.
export const SUPABASE_URL = "https://lpcyhwsxqrcxvttjscrd.supabase.co";
const SUPABASE_KEY = "sb_publishable_fDP00HnZ-cU_t8eziCAzkA_8n0g0DCX";

export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  db: { schema: "lectio" },
  auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true,
          storageKey: "lectio-auth" },
});

export const PREVIEW_BASE = `${SUPABASE_URL}/storage/v1/object/public/lectio-previews/`;
export const previewUrl = (path) => PREVIEW_BASE + path.split("/").map(encodeURIComponent).join("/");

export const state = { session: null, user: null, account: null, settings: null };

export async function loadSession() {
  const { data } = await sb.auth.getSession();
  state.session = data.session;
  state.user = data.session?.user ?? null;
  if (state.user) await loadAccount();
  return state.user;
}

export async function loadAccount() {
  if (!state.user) { state.account = null; return null; }
  const ens = await sb.rpc("ensure_profile");
  if (ens.error) { console.warn(ens.error); }
  const { data, error } = await sb.rpc("my_account");
  if (error) throw error;
  state.account = data;
  return data;
}

export async function loadSettings() {
  if (state.settings) return state.settings;
  const { data } = await sb.rpc("public_stats");
  state.settings = data || {};
  return state.settings;
}

/** Roept een Edge Function aan en geeft de JSON terug of gooit een leesbare fout. */
export async function fn(name, body) {
  const { data, error } = await sb.functions.invoke(name, { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* geen json */ }
    throw new Error(msg);
  }
  return data;
}

export function siteBase() {
  const p = location.pathname.replace(/index\.html$/, "");
  return location.origin + (p.endsWith("/") ? p : p + "/");
}

export async function signInGoogle(next = "#/") {
  sessionStorage.setItem("lectio:next", next);
  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: siteBase(), queryParams: { prompt: "select_account" } },
  });
  if (error) throw error;
}

export async function signInEmail(email, next = "#/") {
  sessionStorage.setItem("lectio:next", next);
  const { error } = await sb.auth.signInWithOtp({
    email, options: { emailRedirectTo: siteBase(), shouldCreateUser: true, data: { app: "lectio" } },
  });
  if (error) throw error;
}

export async function signOut() {
  await sb.auth.signOut();
  state.session = state.user = state.account = null;
}

/** Documentkolommen voor lijsten (geen zware velden). */
export const CARD_COLS = "id,title,course,school_name,doc_type,price_cents,ai_score,ai_level,ai_declared,rating_avg,rating_count,sales_count,pages,preview_paths,language,academic_year,published_at,seller_id";
