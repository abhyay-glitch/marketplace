import { COUNTRIES, minorDigits } from "../_countries.js";
import { CATALOG, CONDITIONS } from "../_catalog.js";
import { moderateText } from "../_moderate.js";
import { sb, json, user, isAdmin } from "../_lib.js";
const COLS = "id,title,price_cents,category,subcategory,description,image_key,images,attrs,country,city,currency";
export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url), cache = caches.default, key = new Request(url.origin + "/api/products");
  if (!url.searchParams.get("fresh")) { const hit = await cache.match(key); if (hit) return hit; }
  const s = sb(env);
  const [{ data, error }, { data: rv }] = await Promise.all([
    s.from("products").select(COLS).order("created_at", { ascending: false }).limit(200),
    s.from("reviews").select("product_id,rating").limit(5000)]);
  if (error) return json({ error: "Could not load listings: " + error.message }, 500);
  const agg = {};
  for (const r of rv || []) { const a = (agg[r.product_id] ||= { n: 0, t: 0 }); a.n++; a.t += r.rating; }
  const out = data.map((p) => ({ ...p, reviews: agg[p.id]?.n || 0, rating: agg[p.id] ? Math.round((agg[p.id].t / agg[p.id].n) * 10) / 10 : 0 }));
  const res = json(out, 200, { "Cache-Control": "public, max-age=20" });
  waitUntil?.(cache.put(key, res.clone()));
  return res;
}
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in again" }, 401);
  if (!(await isAdmin(env, uid))) return json({ error: "This account is not the store owner. Check ADMIN_EMAILS and that your email is confirmed." }, 403);
  const b = await request.json();
  const title = String(b.title || "").trim().slice(0, 80), cur = COUNTRIES[b.country], cat = CATALOG[b.category];
  if (!cur) return json({ error: "Choose your country" }, 400);
  if (!cat || !cat.sub.includes(b.subcategory)) return json({ error: "Choose a category and sub-category" }, 400);
  const price = Math.round(Number(b.price) * 10 ** minorDigits(cur));
  if (!title || !(price > 0) || price > 2e9) return json({ error: "Check the title and price" }, 400);
  const attrs = {};
  for (const f of cat.fields) {
    const v = String(b.attrs?.[f] || "").trim().slice(0, f === "size" ? 60 : 40);
    if (v && (f !== "condition" || CONDITIONS.includes(v))) attrs[f] = v;
  }
  const city = String(b.city || "").trim().slice(0, 60);
  if (city && !/^[\p{L}\p{M}\s.'’-]{2,60}$/u.test(city)) return json({ error: "The city name looks invalid" }, 400);
  const images = (Array.isArray(b.images) ? b.images : []).slice(0, 10).map((k) => String(k).slice(0, 120));
  if (images.some((k) => !k.startsWith(uid + "/"))) return json({ error: "Invalid photo" }, 400);
  const desc = String(b.description || "").slice(0, 400);
  const m = await moderateText(env, { title, description: desc, extra: `${city} ${Object.values(attrs).join(" ")}` });
  if (!m.ok) return json({ error: m.reason }, 422);
  const { error } = await sb(env).from("products").insert({ title, price_cents: price, category: b.category, subcategory: b.subcategory, description: desc, image_key: images[0] || null, images, attrs, seller_id: uid, country: b.country, city, currency: cur });
  return error ? json({ error: "Could not save the listing: " + error.message }, 500) : json({ ok: true }, 201);
}
export async function onRequestDelete({ request, env }) {
  const uid = await user(request, env);
  if (!(await isAdmin(env, uid))) return json({ error: "Admins only" }, 403);
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!id) return json({ error: "Missing listing id" }, 400);
  const s = sb(env), { data } = await s.from("products").select("image_key,images").eq("id", id).maybeSingle();
  const keys = [...new Set([...(data?.images || []), data?.image_key].filter(Boolean))];
  if (keys.length) await s.storage.from("photos").remove(keys);
  await s.from("products").delete().eq("id", id);
  return json({ ok: true });
}
