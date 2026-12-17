import { COUNTRIES, minorDigits, cleanAddress } from "../_countries.js";
import { moderateText } from "../_moderate.js";
import { sb, json, user, isAdmin } from "../_lib.js";
const CATS = ["Food", "Crafts", "Home", "Fashion", "Services"];
const PUBLIC = "id,title,price_cents,category,description,image_key,country,city,currency";
export async function onRequestGet({ request, env }) {
  const uid = request.headers.get("Authorization") ? await user(request, env) : null;
  const admin = uid && (await isAdmin(env, uid));
  const { data, error } = await sb(env).from("products").select(admin ? PUBLIC + ",address" : PUBLIC).order("created_at", { ascending: false }).limit(200);
  return error ? json({ error: "Could not load listings" }, 500) : json(data);
}
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Sign in first" }, 401);
  if (!(await isAdmin(env, uid))) return json({ error: "Only the store owner can add listings" }, 403);
  const b = await request.json();
  const title = String(b.title || "").trim().slice(0, 80), cur = COUNTRIES[b.country];
  if (!cur) return json({ error: "Choose your country" }, 400);
  const price = Math.round(Number(b.price) * 10 ** minorDigits(cur));
  if (!title || !(price > 0) || price > 2e9 || !CATS.includes(b.category)) return json({ error: "Check the title, price and category" }, 400);
  const desc = String(b.description || "").slice(0, 400), img = b.image_key ? String(b.image_key).slice(0, 120) : null;
  if (img && !img.startsWith(uid + "/")) return json({ error: "Invalid photo" }, 400);
  const ad = cleanAddress(b.country, b.address);
  if (ad.error) return json({ error: ad.error }, 400);
  const m = await moderateText(env, { title, description: desc });
  if (!m.ok) return json({ error: m.reason }, 422);
  const { error } = await sb(env).from("products").insert({ title, price_cents: price, category: b.category, description: desc, image_key: img, seller_id: uid, country: b.country, city: ad.address.city, currency: cur, address: ad.address });
  return error ? json({ error: "Could not save the listing" }, 500) : json({ ok: true }, 201);
}
export async function onRequestDelete({ request, env }) {
  const uid = await user(request, env);
  if (!(await isAdmin(env, uid))) return json({ error: "Admins only" }, 403);
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!id) return json({ error: "Missing listing id" }, 400);
  const s = sb(env), { data } = await s.from("products").select("image_key").eq("id", id).maybeSingle();
  if (data?.image_key) await s.storage.from("photos").remove([data.image_key]);
  await s.from("products").delete().eq("id", id);
  return json({ ok: true });
}
