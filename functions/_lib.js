import { createClient } from "@supabase/supabase-js";
// Server-only client. SUPABASE_SERVICE_KEY never reaches the browser.
export const sb = (env) => createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
export const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json" } });
export async function user(request, env) {
  const t = (request.headers.get("Authorization") || "").replace("Bearer ", "");
  if (!t) return null;
  const { data, error } = await sb(env).auth.getUser(t);
  return error || !data?.user ? null : data.user.id;
}
export async function isAdmin(env, uid) {
  const list = (env.ADMIN_EMAILS || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  if (!uid || !list.length) return false;
  const { data } = await sb(env).auth.admin.getUserById(uid);
  const u = data?.user;
  return !!u?.email && !!u.email_confirmed_at && list.includes(u.email.toLowerCase());
}
