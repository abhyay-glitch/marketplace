import { sb, json, user, esc, send, who, adminEmail } from "../_lib.js";
import { moderateMessage } from "../_moderate.js";
// Private chats: one conversation per buyer and seller (thread id = "buyerId:sellerId"). Only those two people can read it.
const COLS = "id,from_admin,body,listing_id,listing_title,created_at";
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const TID = new RegExp(`^(${UUID}):(${UUID})$`, "i"), ONE = new RegExp(`^${UUID}$`, "i");
const missing = (e) => /does not exist|schema cache|PGRST20|42P01|42703/.test(`${e?.code} ${e?.message}`);
async function shopName(s, id) { const { data } = await s.from("sellers").select("shop_name").eq("user_id", id).maybeSingle(); return data?.shop_name || "Marketplace Plaza"; }
async function pull(s, tid, after, readCol, incomingFromSeller) {
  let q = s.from("messages").select(COLS).eq("thread_id", tid).order("id").limit(300);
  if (after) q = q.gt("id", after);
  const { data } = await q;
  if ((data || []).some((m) => m.from_admin === incomingFromSeller)) await s.from("messages").update({ [readCol]: true }).eq("thread_id", tid).eq("from_admin", incomingFromSeller);
  return data || [];
}
export async function onRequestGet({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  const s = sb(env), q = new URL(request.url).searchParams, after = Number(q.get("after")) || 0;
  if (q.get("unread")) {
    const [a, b] = await Promise.all([
      s.from("messages").select("id", { count: "exact", head: true }).eq("buyer_id", uid).eq("from_admin", true).eq("read_by_buyer", false),
      s.from("messages").select("id", { count: "exact", head: true }).eq("seller_id", uid).eq("from_admin", false).eq("read_by_admin", false)]);
    return json({ n: (a.count || 0) + (b.count || 0) });
  }
  if (q.get("threads")) {
    const { data, error } = await s.from("messages").select("thread_id,buyer_id,seller_id,buyer_name,buyer_email,seller_name,body,from_admin,read_by_admin,read_by_buyer,created_at").or(`buyer_id.eq.${uid},seller_id.eq.${uid}`).order("id", { ascending: false }).limit(500);
    if (error) return json({ error: missing(error) ? "Messaging isn't set up yet. Store owner: run schema.sql in Supabase, then open Admin > Setup check." : "Could not load messages" }, 500);
    const map = new Map();
    for (const m of data || []) {
      const asBuyer = m.buyer_id === uid;
      const t = map.get(m.thread_id) || { thread_id: m.thread_id, name: asBuyer ? m.seller_name || "Seller" : m.buyer_name || "Buyer", last: m.body, at: m.created_at, unread: 0 };
      if (asBuyer ? m.from_admin && !m.read_by_buyer : !m.from_admin && !m.read_by_admin) t.unread++;
      map.set(m.thread_id, t);
    }
    return json([...map.values()]);
  }
  const tid = q.get("thread") || "", mt = TID.exec(tid);
  if (!mt || (uid !== mt[1] && uid !== mt[2])) return json({ error: "This conversation is not available" }, 403);
  const role = uid === mt[1] ? "buyer" : "seller";
  const items = await pull(s, tid, after, role === "buyer" ? "read_by_buyer" : "read_by_admin", role === "buyer");
  let name;
  if (role === "buyer") name = await shopName(s, mt[2]);
  else { const { data: r } = await s.from("messages").select("buyer_name").eq("thread_id", tid).limit(1).maybeSingle(); name = r?.buyer_name || (await who(env, mt[1])).name || "Buyer"; }
  return json({ items, role, who: { name } });
}
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  const b = await request.json(), text = String(b.text || "").trim().slice(0, 1000);
  if (!text) return json({ error: "Write a message first" }, 400);
  const m = moderateMessage(text);
  if (!m.ok) return json({ error: m.reason }, 422);
  const s = sb(env);
  let tid = String(b.thread_id || ""), bId, sId, role;
  if (tid) {
    const mt = TID.exec(tid);
    if (!mt || (uid !== mt[1] && uid !== mt[2])) return json({ error: "This conversation is not available" }, 403);
    [bId, sId] = [mt[1], mt[2]]; role = uid === bId ? "buyer" : "seller";
  } else {
    sId = String(b.seller_id || "");
    if (!ONE.test(sId)) return json({ error: "Choose a seller to message" }, 400);
    bId = uid; role = "buyer"; tid = `${bId}:${sId}`;
  }
  if (bId === sId) return json({ error: "You can't message yourself." }, 400);
  if (role === "buyer") {
    const { data: sp } = await s.from("sellers").select("suspended").eq("user_id", sId).maybeSingle();
    if (sp?.suspended) return json({ error: "This seller is not available." }, 403);
    if (!sp) { const { data: pr } = await s.from("products").select("id").eq("seller_id", sId).limit(1); if (!pr?.length) return json({ error: "Seller not found" }, 404); }
  } else {
    const { data: ex } = await s.from("messages").select("id").eq("thread_id", tid).limit(1);
    if (!ex?.length) { const { data: od } = await s.from("orders").select("id").eq("buyer_id", bId).eq("seller_id", sId).limit(1); if (!od?.length) return json({ error: "You can only message buyers who wrote to you or ordered from you." }, 403); }
  }
  const since = new Date(Date.now() - 3600e3).toISOString();
  const { count } = await s.from("messages").select("id", { count: "exact", head: true }).eq("sender_id", uid).gte("created_at", since);
  if ((count || 0) >= 40) return json({ error: "You're sending messages too quickly. Please try again later." }, 429);
  const { data: first } = await s.from("messages").select("buyer_name,buyer_email,seller_name").eq("thread_id", tid).limit(1).maybeSingle();
  const bu = role === "buyer" ? await who(env, uid) : { name: first?.buyer_name, email: first?.buyer_email, ...(first ? {} : await who(env, bId)) };
  const sellerName = role === "seller" ? await shopName(s, uid) : first?.seller_name || (await shopName(s, sId));
  const { error } = await s.from("messages").insert({ thread_id: tid, buyer_id: bId, seller_id: sId, sender_id: uid, from_admin: role === "seller", body: text, listing_id: Number(b.listing_id) || null, listing_title: String(b.listing_title || "").slice(0, 120) || null, buyer_name: bu.name || "", buyer_email: bu.email || "", seller_name: sellerName, read_by_admin: role === "seller", read_by_buyer: role === "buyer" });
  if (error) return json({ error: missing(error) ? "Messaging isn't set up yet. Store owner: run schema.sql in Supabase, then open Admin > Setup check." : "Could not send your message" }, 500);
  const to = role === "buyer" ? ((await who(env, sId)).email || adminEmail(env)) : bu.email;
  if (to) await send(env, to, `New message${role === "buyer" ? " from " + (bu.name || "a buyer") : " from " + sellerName}`, `<p>${esc(text)}</p><p>Open Marketplace Plaza and tap Messages to reply.</p>`);
  return json({ ok: true, thread_id: tid }, 201);
}
