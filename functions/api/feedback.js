import { sb, json, user, isAdmin } from "../_lib.js";
import { moderateMessage } from "../_moderate.js";
const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
export async function onRequestPost({ request, env }) {
  const b = await request.json(), message = String(b.message || "").trim().slice(0, 1000), s = sb(env);
  if (message.length < 5) return json({ error: "Please write a little more (at least 5 characters)." }, 400);
  const m = moderateMessage(message);
  if (!m.ok) return json({ error: m.reason }, 422);
  const ip = await hash((request.headers.get("CF-Connecting-IP") || "x") + (env.SUPABASE_URL || ""));
  const since = new Date(Date.now() - 3600e3).toISOString();
  const { count } = await s.from("feedback").select("id", { count: "exact", head: true }).eq("ip_hash", ip).gte("created_at", since);
  if ((count || 0) >= 5) return json({ error: "Thanks! You've sent several already. Please try again later." }, 429);
  const uid = request.headers.get("Authorization") ? await user(request, env) : null;
  const email = String(b.email || "").trim().slice(0, 120);
  const rating = Math.round(Number(b.rating));
  const { error } = await s.from("feedback").insert({ user_id: uid, email: /^\S+@\S+\.\S+$/.test(email) ? email : null, rating: rating >= 1 && rating <= 5 ? rating : null, message, ip_hash: ip });
  return error ? json({ error: "Could not send feedback right now" }, 500) : json({ ok: true }, 201);
}
export async function onRequestGet({ request, env }) {
  const uid = await user(request, env);
  if (!(await isAdmin(env, uid))) return json({ error: "Admins only" }, 403);
  const { data } = await sb(env).from("feedback").select("id,email,rating,message,created_at").order("id", { ascending: false }).limit(100);
  return json(data || []);
}
