import { minorDigits } from "../_countries.js";
import { sb, json, user, isAdmin } from "../_lib.js";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Email problems must never block an order.
const send = (env, to, subject, html) => fetch("https://api.resend.com/emails", {
  method: "POST", headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify({ from: env.MAIL_FROM, to, subject, html }) }).catch(() => {});
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Sign in first" }, 401);
  const { items } = await request.json();
  if (!Array.isArray(items) || !items.length) return json({ error: "Cart is empty" }, 400);
  const s = sb(env), ids = items.map((i) => Number(i.id)).filter(Number.isFinite);
  if (!ids.length) return json({ error: "Cart is empty" }, 400);
  // Prices come from the database, never from the browser.
  const { data: rows } = await s.from("products").select("id,title,price_cents,currency").in("id", ids);
  const lines = items.map((i) => { const p = (rows || []).find((r) => r.id === Number(i.id)); return p && { title: p.title, qty: Math.min(Math.max(+i.qty | 0, 1), 20), price_cents: p.price_cents, currency: p.currency }; }).filter(Boolean);
  if (!lines.length) return json({ error: "Those listings are no longer available" }, 400);
  if (new Set(lines.map((l) => l.currency)).size > 1) return json({ error: "Please order items in one currency at a time" }, 400);
  const cur = lines[0].currency, total = lines.reduce((t, l) => t + l.price_cents * l.qty, 0);
  const { data } = await s.auth.admin.getUserById(uid), email = data?.user?.email;
  const { error } = await s.from("orders").insert({ buyer_id: uid, email, items: lines, total_cents: total, currency: cur });
  if (error) return json({ error: "Could not place the order" }, 500);
  const money = new Intl.NumberFormat("en", { style: "currency", currency: cur }).format(total / 10 ** minorDigits(cur));
  const list = `<ul>${lines.map((l) => `<li>${esc(l.title)} × ${l.qty}</li>`).join("")}</ul><p>Total: ${money}</p>`;
  const admin = (env.ADMIN_EMAILS || "").split(",")[0]?.trim();
  if (email) await send(env, email, "Your Plaza order", `<h2>Thanks for your order</h2>${list}`);
  if (admin) await send(env, admin, "New Plaza order", `<h2>New order</h2><p>Buyer: ${esc(email || "unknown")}</p>${list}`);
  return json({ ok: true });
}
export async function onRequestGet({ request, env }) {
  const uid = await user(request, env);
  if (!(await isAdmin(env, uid))) return json({ error: "Admins only" }, 403);
  const { data } = await sb(env).from("orders").select("id,email,items,total_cents,currency,created_at").order("created_at", { ascending: false }).limit(100);
  return json(data || []);
}
