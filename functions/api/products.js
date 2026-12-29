import { COUNTRIES, minorDigits } from "../_countries.js";
import { CATALOG, CONDITIONS } from "../_catalog.js";
import { moderateText } from "../_moderate.js";
import { sb, json, user, isAdmin } from "../_lib.js";
const BASIC = "id,title,price_cents,category,subcategory,description,image_key,images,attrs,country,city,currency";
const FULL = BASIC + ",seller_id,status";
const colErr = (e) => /column|schema cache|PGRST20|42703|does not exist/i.test(`${e?.code} ${e?.message}`);
export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url), s = sb(env);
  if (url.searchParams.get("mine")) {
    const uid = await user(request, env);
    if (!uid) return json({ error: "Please sign in" }, 401);
    const { data, error } = await s.from("products").select(FULL).eq("seller_id", uid).order("created_at", { ascending: false }).limit(200);
    return error ? json({ error: "Could not load your listings: " + error.message }, 500) : json(data);
  }
  const cache = caches.default, key = new Request(url.origin + "/api/products");
  if (!url.searchParams.get("fresh")) { const hit = await cache.match(key); if (hit) return hit; }
  let { data, error } = await s.from("products").select(FULL).order("created_at", { ascending: false }).limit(200);
  if (error && colErr(error)) ({ data, error } = await s.from("products").select(BASIC).order("created_at", { ascending: false }).limit(200));
  if (error) return json({ error: "Could not load listings: " + error.message }, 500);
  data = data.filter((p) => !p.status || p.status === "active");
  const ids = [...new Set(data.map((p) => p.seller_id).filter(Boolean))];
  const [{ data: rv }, { data: sl }] = await Promise.all([s.from("reviews").select("product_id,rating").limit(5000), ids.length ? s.from("sellers").select("user_id,shop_name,suspended").in("user_id", ids) : { data: [] }]);
  const shops = Object.fromEntries((sl || []).map((x) => [x.user_id, x])), agg = {};
  for (const r of rv || []) { const a = (agg[r.product_id] ||= { n: 0, t: 0 }); a.n++; a.t += r.rating; }
  const out = data.filter((p) => !shops[p.seller_id]?.suspended).map((p) => ({ ...p, seller_name: shops[p.seller_id]?.shop_name || "Marketplace Plaza", reviews: agg[p.id]?.n || 0, rating: agg[p.id] ? Math.round((agg[p.id].t / agg[p.id].n) * 10) / 10 : 0 }));
  const res = json(out, 200, { "Cache-Control": "public, max-age=20" });
  waitUntil?.(cache.put(key, res.clone()));
  return res;
}
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in again" }, 401);
  const s = sb(env), { data: sp } = await s.from("sellers").select("suspended").eq("user_id", uid).maybeSingle();
  if (!sp && !(await isAdmin(env, uid))) return json({ error: "Set up your shop first (My shop > Shop profile).", code: "needs_shop" }, 403);
  if (sp?.suspended) return json({ error: "Your shop is suspended. Please contact support." }, 403);
  const since = new Date(Date.now() - 86400e3).toISOString();
  const { count } = await s.from("products").select("id", { count: "exact", head: true }).eq("seller_id", uid).gte("created_at", since);
  if ((count || 0) >= 30) return json({ error: "You reached the limit of 30 new listings per day. Try again tomorrow." }, 429);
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
  const { error } = await s.from("products").insert({ title, price_cents: price, category: b.category, subcategory: b.subcategory, description: desc, image_key: images[0] || null, images, attrs, seller_id: uid, status: "active", country: b.country, city, currency: cur });
  return error ? json({ error: "Could not save the listing: " + error.message }, 500) : json({ ok: true }, 201);
}
export async function onRequestPatch({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  const b = await request.json(), id = Number(b.id), s = sb(env);
  const { data: p } = await s.from("products").select("id,seller_id,currency,title,description").eq("id", id).maybeSingle();
  if (!p) return json({ error: "Listing not found" }, 404);
  if (p.seller_id !== uid && !(await isAdmin(env, uid))) return json({ error: "This is not your listing" }, 403);
  const upd = {};
  if (b.status !== undefined) { if (!["active", "sold", "hidden"].includes(b.status)) return json({ error: "Invalid status" }, 400); upd.status = b.status; }
  if (b.price !== undefined) { const c = Math.round(Number(b.price) * 10 ** minorDigits(p.currency)); if (!(c > 0) || c > 2e9) return json({ error: "Check the price" }, 400); upd.price_cents = c; }
  if (b.title !== undefined) { const t = String(b.title).trim().slice(0, 80); if (t.length < 3) return json({ error: "The title is too short" }, 400); upd.title = t; }
  if (b.description !== undefined) upd.description = String(b.description).slice(0, 400);
  if (upd.title || upd.description !== undefined) { const m = await moderateText(env, { title: upd.title ?? p.title, description: upd.description ?? p.description ?? "" }); if (!m.ok) return json({ error: m.reason }, 422); }
  if (!Object.keys(upd).length) return json({ error: "Nothing to change" }, 400);
  const { error } = await s.from("products").update(upd).eq("id", id);
  return error ? json({ error: "Could not update: " + error.message }, 500) : json({ ok: true });
}
export async function onRequestDelete({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  const id = Number(new URL(request.url).searchParams.get("id")), s = sb(env);
  if (!id) return json({ error: "Missing listing id" }, 400);
  const { data } = await s.from("products").select("seller_id,image_key,images").eq("id", id).maybeSingle();
  if (!data) return json({ error: "Listing not found" }, 404);
  if (data.seller_id !== uid && !(await isAdmin(env, uid))) return json({ error: "This is not your listing" }, 403);
  const keys = [...new Set([...(data.images || []), data.image_key].filter(Boolean))];
  if (keys.length) await s.storage.from("photos").remove(keys);
  await s.from("products").delete().eq("id", id);
  return json({ ok: true });
}
