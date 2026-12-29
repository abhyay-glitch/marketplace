import { sb, json, user, isAdmin, who } from "../_lib.js";
import { moderateMessage } from "../_moderate.js";
const n5 = (v) => { v = Math.round(Number(v)); return v >= 1 && v <= 5 ? v : null; };
export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams, s = sb(env);
  if (q.get("mine")) {
    const uid = await user(request, env);
    if (!uid) return json([]);
    const { data } = await s.from("reviews").select("order_id,product_id").eq("buyer_id", uid);
    return json(data || []);
  }
  const pid = Number(q.get("product"));
  if (!pid) return json({ error: "Missing product" }, 400);
  const { data, error } = await s.from("reviews").select("id,rating,quality,communication,delivery,recommend,comment,buyer_name,created_at").eq("product_id", pid).order("created_at", { ascending: false }).limit(50);
  if (error || !data) return json({ summary: { count: 0 }, items: [] });
  const avg = (k) => { const v = data.map((r) => r[k]).filter(Boolean); return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null; };
  const rec = data.filter((r) => r.recommend !== null);
  return json({ summary: { count: data.length, avg: avg("rating"), quality: avg("quality"), communication: avg("communication"), delivery: avg("delivery"),
    recommend: rec.length ? Math.round((rec.filter((r) => r.recommend).length / rec.length) * 100) : null, stars: [5, 4, 3, 2, 1].map((k) => data.filter((r) => r.rating === k).length) }, items: data });
}
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  const b = await request.json(), s = sb(env), rating = n5(b.rating);
  if (!rating) return json({ error: "Choose an overall star rating" }, 400);
  const { data: o } = await s.from("orders").select("id,buyer_id,status,items").eq("id", Number(b.order_id)).maybeSingle();
  if (!o || o.buyer_id !== uid) return json({ error: "Order not found" }, 404);
  if (!["paid", "shipped"].includes(o.status)) return json({ error: "You can review an item after your payment is confirmed." }, 400);
  const pid = Number(b.product_id);
  if (!(o.items || []).some((i) => i.id === pid)) return json({ error: "That item is not in this order" }, 400);
  const comment = String(b.comment || "").trim().slice(0, 600);
  if (comment) { const m = moderateMessage(comment); if (!m.ok) return json({ error: m.reason }, 422); }
  const me = await who(env, uid), p = (me.name || "").trim().split(/\s+/), name = p[0] ? p[0] + (p[1] ? " " + p[1][0] + "." : "") : "Customer";
  const { data: pr } = await s.from("products").select("seller_id").eq("id", pid).maybeSingle();
  const row = { order_id: o.id, product_id: pid, buyer_id: uid, buyer_name: name, rating, quality: n5(b.quality), communication: n5(b.communication), delivery: n5(b.delivery), recommend: typeof b.recommend === "boolean" ? b.recommend : null, comment };
  let { error } = await s.from("reviews").insert({ ...row, seller_id: pr?.seller_id || null });
  if (error && /column|schema cache|PGRST20|42703/i.test(`${error.code} ${error.message}`)) ({ error } = await s.from("reviews").insert(row));
  if (error) return json({ error: error.code === "23505" ? "You already reviewed this item. Thank you!" : "Could not save your review" }, error.code === "23505" ? 409 : 500);
  return json({ ok: true }, 201);
}
export async function onRequestDelete({ request, env }) {
  const uid = await user(request, env);
  if (!(await isAdmin(env, uid))) return json({ error: "Admins only" }, 403);
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!id) return json({ error: "Missing review" }, 400);
  await sb(env).from("reviews").delete().eq("id", id);
  return json({ ok: true });
}
