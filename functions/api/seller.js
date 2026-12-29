import { COUNTRIES } from "../_countries.js";
import { moderateMessage } from "../_moderate.js";
import { sb, json, user, isAdmin } from "../_lib.js";
const phone = /^(?:\+?63|0)9\d{9}$/, nameRe = /^[\p{L}\p{M}\s.'’-]{2,60}$/u, shopRe = /^[\p{L}\p{N}\s&'’.\-]{2,40}$/u;
function cleanPay(p) {
  const out = {};
  for (const k of ["gcash", "maya"]) {
    const n = String(p?.[k]?.number || "").replace(/[\s-]/g, ""), nm = String(p?.[k]?.name || "").trim();
    if (n || nm) { if (!phone.test(n) || !nameRe.test(nm)) return { error: `Check your ${k === "gcash" ? "GCash" : "Maya"} name and mobile number (09XXXXXXXXX).` }; out[k] = { name: nm, number: n }; }
  }
  const b = p?.bank;
  if (b && (b.number || b.name || b.bank)) {
    const bank = String(b.bank || "").trim().slice(0, 40), nm = String(b.name || "").trim(), num = String(b.number || "").replace(/[\s-]/g, "");
    if (!bank || !nameRe.test(nm) || !/^\d{6,20}$/.test(num)) return { error: "Check your bank name, account name and account number." };
    out.bank = { bank, name: nm, number: num };
  }
  return Object.keys(out).length ? { pay: out } : { error: "Add at least one way to get paid (GCash, Maya or bank)." };
}
export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams, s = sb(env), id = q.get("id");
  if (id) { // public shop card
    const { data: sp } = await s.from("sellers").select("shop_name,city,country,suspended").eq("user_id", id).maybeSingle();
    const [{ count }, { data: rv }] = await Promise.all([s.from("products").select("id", { count: "exact", head: true }).eq("seller_id", id), s.from("reviews").select("rating").eq("seller_id", id).limit(2000)]);
    if (!sp && !count) return json({ error: "Shop not found" }, 404);
    const n = rv?.length || 0;
    return json({ shop_name: sp?.shop_name || "Marketplace Plaza", city: sp?.city || "", country: sp?.country || "PH", suspended: !!sp?.suspended, reviews: n, rating: n ? Math.round((rv.reduce((a, r) => a + r.rating, 0) / n) * 10) / 10 : 0 });
  }
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  if (q.get("all")) {
    if (!(await isAdmin(env, uid))) return json({ error: "Admins only" }, 403);
    const [{ data: sl }, { data: pr }] = await Promise.all([s.from("sellers").select("user_id,shop_name,city,country,suspended,created_at").order("created_at", { ascending: false }).limit(200), s.from("products").select("seller_id").limit(5000)]);
    const n = {}; for (const p of pr || []) n[p.seller_id] = (n[p.seller_id] || 0) + 1;
    return json((sl || []).map((x) => ({ ...x, items: n[x.user_id] || 0 })));
  }
  const { data } = await s.from("sellers").select("shop_name,city,country,pay,suspended").eq("user_id", uid).maybeSingle();
  return json(data || null);
}
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  const b = await request.json(), s = sb(env), shop = String(b.shop_name || "").trim().replace(/\s+/g, " ");
  if (!shopRe.test(shop)) return json({ error: "Shop name: 2 to 40 letters or numbers." }, 400);
  const mm = moderateMessage(shop);
  if (!mm.ok) return json({ error: mm.reason }, 422);
  if (!COUNTRIES[b.country]) return json({ error: "Choose your country" }, 400);
  const city = String(b.city || "").trim().slice(0, 60);
  if (city && !/^[\p{L}\p{M}\s.'’-]{2,60}$/u.test(city)) return json({ error: "The city name looks invalid" }, 400);
  const { pay, error } = cleanPay(b.pay);
  if (error) return json({ error }, 400);
  const { data: ex } = await s.from("sellers").select("user_id,suspended").eq("user_id", uid).maybeSingle();
  if (!ex && b.agree !== true) return json({ error: "Please accept the Terms for sellers." }, 400);
  if (ex?.suspended) return json({ error: "Your shop is suspended. Please contact support." }, 403);
  const { error: e2 } = await s.from("sellers").upsert({ user_id: uid, shop_name: shop, city, country: b.country, pay, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  return e2 ? json({ error: "Could not save your shop: " + e2.message }, 500) : json({ ok: true });
}
export async function onRequestPatch({ request, env }) { // admin: suspend or restore a shop
  const uid = await user(request, env);
  if (!(await isAdmin(env, uid))) return json({ error: "Admins only" }, 403);
  const b = await request.json();
  if (!b.user_id) return json({ error: "Missing shop" }, 400);
  await sb(env).from("sellers").update({ suspended: !!b.suspended }).eq("user_id", String(b.user_id));
  return json({ ok: true });
}
