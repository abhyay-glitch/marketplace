import { moderateText } from "../_moderate.js";
import { db, json, user, isAdmin } from "../_lib.js";
const CATS = ["Food", "Crafts", "Home", "Fashion", "Services"];
export async function onRequestGet({ env }) {
  return json(await db(env)`select id,title,price_cents,category,description,image_key from products order by created_at desc limit 200`);
}
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Sign in first" }, 401);
  const b = await request.json();
  const title = String(b.title || "").trim().slice(0, 80), price = Math.round(Number(b.price) * 100);
  if (!title || !(price > 0) || !CATS.includes(b.category)) return json({ error: "Check the title, price and category" }, 400);
  const desc = String(b.description || "").slice(0, 400), img = b.image_key ? String(b.image_key).slice(0, 100) : null;
  const img0 = b.image_key ? String(b.image_key) : null;
  if (img0 && !img0.startsWith(uid + "/")) return json({ error: "Invalid photo" }, 400);
  const m = await moderateText(env, { title, description: desc });
  if (!m.ok) return json({ error: m.reason }, 422);
  await db(env)`insert into products(title,price_cents,category,description,image_key,seller_id) values(${title},${price},${b.category},${desc},${img},${uid})`;
  return json({ ok: true }, 201);
}
export async function onRequestDelete({ request, env }) {
  const uid = await user(request, env);
  if (!(await isAdmin(env, uid))) return json({ error: "Admins only" }, 403);
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!id) return json({ error: "Missing listing id" }, 400);
  await db(env)`delete from products where id=${id}`;
  return json({ ok: true });
}
