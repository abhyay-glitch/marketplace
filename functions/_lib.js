import { createClient } from "@supabase/supabase-js";
let client;
export const sb = (env) => client || (client = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }));
export const json = (d, s = 200, h = {}) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json", ...h } });
// Small in-memory caches (per Cloudflare isolate) so each request does not call Supabase Auth again.
const TOK = new Map(), USERS = new Map();
export async function user(request, env) {
  const t = (request.headers.get("Authorization") || "").replace("Bearer ", "");
  if (!t) return null;
  const hit = TOK.get(t);
  if (hit && hit.exp > Date.now()) return hit.id;
  const { data, error } = await sb(env).auth.getUser(t);
  if (error || !data?.user) return null;
  if (TOK.size > 500) TOK.clear();
  if (USERS.size > 500) USERS.clear();
  TOK.set(t, { id: data.user.id, exp: Date.now() + 60_000 });
  USERS.set(data.user.id, data.user);
  return data.user.id;
}
async function getUserObj(env, uid) {
  const c = USERS.get(uid);
  if (c) return c;
  const { data } = await sb(env).auth.admin.getUserById(uid);
  if (data?.user) USERS.set(uid, data.user);
  return data?.user;
}
const ADM = new Map();
export async function isAdmin(env, uid) {
  if (!uid) return false;
  const u = await getUserObj(env, uid);
  if (!u?.email || !u.email_confirmed_at) return false;
  const email = u.email.toLowerCase();
  if ((env.ADMIN_EMAILS || "").toLowerCase().split(",").map((x) => x.trim()).includes(email)) return true;
  const c = ADM.get(email);
  if (c && c.exp > Date.now()) return c.v;
  const { data } = await sb(env).from("admins").select("email").eq("email", email).maybeSingle();
  ADM.set(email, { v: !!data, exp: Date.now() + 60_000 });
  return !!data;
}
export async function who(env, uid) {
  const u = await getUserObj(env, uid);
  return { email: u?.email || "", name: u?.user_metadata?.full_name || "" };
}
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Email problems must never block an order or a message.
export const send = (env, to, subject, html) => fetch("https://api.resend.com/emails", {
  method: "POST", headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify({ from: env.MAIL_FROM, to, subject, html }) }).catch(() => {});
export const adminEmail = (env) => (env.ADMIN_EMAILS || "").split(",")[0]?.trim();
