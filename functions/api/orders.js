import { minorDigits } from "../_countries.js";
import { db, json, user, clerkUser, isAdmin } from "../_lib.js";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Sign in first" }, 401);
  const { items } = await request.json();
  if (!Array.isArray(items) || !items.length) return json({ error: "Cart is empty" }, 400);
  const sql = db(env), ids = items.map((i) => Number(i.id));
  // Prices come from the database, never from the browser.
  const rows = await sql`select id,title,price_cents,currency from products where id = any(${ids})`;
  const lines = items.map((i) => { const p = rows.find((r) => r.id === Number(i.id)); return p && { title: p.title, qty: Math.min(Math.max(+i.qty | 0, 1), 20), price_cents: p.price_cents, currency: p.currency }; }).filter(Boolean);
  if (!lines.length) return json({ error: "Those listings are no longer available" }, 400);
  if (new Set(lines.map((l) => l.currency)).size > 1) return json({ error: "Please order items in one currency at a time" }, 400);
  const cur = lines[0].currency, total = lines.reduce((s, l) => s + l.price_cents * l.qty, 0);
  const u = await clerkUser(env, uid), email = u.emailAddresses[0]?.emailAddress;
  await sql`insert into orders(buyer_id,email,items,total_cents,currency) values(${uid},${email},${JSON.stringify(lines)},${total},${cur})`;
  if (email) await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, to: email, subject: "Your Plaza order", html: `<h2>Thanks for your order</h2><ul>${lines.map((l) => `<li>${esc(l.title)} × ${l.qty}</li>`).join("")}</ul><p>Total: ${new Intl.NumberFormat("en", { style: "currency", currency: cur }).format(total / 10 ** minorDigits(cur))}</p>` }),
  });
  return json({ ok: true });
}
export async function onRequestGet({ request, env }) {
  const uid = await user(request, env);
  if (!(await isAdmin(env, uid))) return json({ error: "Admins only" }, 403);
  return json(await db(env)`select id,email,items,total_cents,currency,created_at from orders order by created_at desc limit 100`);
}
