import { sb, json, user, isAdmin, esc, send, who, adminEmail } from "../_lib.js";
import { moderateMessage } from "../_moderate.js";
const COLS = "id,from_admin,body,listing_id,listing_title,created_at";
// Returns messages of one conversation (optionally only newer than `after`) and marks the other side's messages as read.
async function pull(s, tid, after, readCol, incomingFromAdmin) {
  let q = s.from("messages").select(COLS).eq("thread_id", tid).order("id").limit(300);
  if (after) q = q.gt("id", after);
  const { data } = await q;
  if ((data || []).some((m) => m.from_admin === incomingFromAdmin)) await s.from("messages").update({ [readCol]: true }).eq("thread_id", tid).eq("from_admin", incomingFromAdmin);
  return data || [];
}
export async function onRequestGet({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  const s = sb(env), q = new URL(request.url).searchParams, admin = await isAdmin(env, uid), after = Number(q.get("after")) || 0;
  if (q.get("unread")) {
    let c = s.from("messages").select("id", { count: "exact", head: true }).eq(admin ? "read_by_admin" : "read_by_buyer", false).eq("from_admin", !admin);
    if (!admin) c = c.eq("thread_id", uid);
    const { count } = await c;
    return json({ n: count || 0 });
  }
  if (admin && q.get("threads")) {
    const { data } = await s.from("messages").select("thread_id,buyer_email,buyer_name,body,from_admin,read_by_admin,created_at").order("id", { ascending: false }).limit(500);
    const map = new Map();
    for (const m of data || []) {
      const t = map.get(m.thread_id) || { thread_id: m.thread_id, email: m.buyer_email, name: m.buyer_name, last: m.body, at: m.created_at, unread: 0 };
      if (!m.from_admin && !m.read_by_admin) t.unread++;
      map.set(m.thread_id, t);
    }
    return json([...map.values()]);
  }
  if (admin && q.get("thread")) {
    const tid = q.get("thread"), items = await pull(s, tid, after, "read_by_admin", false);
    const { data: w } = await s.from("messages").select("buyer_email,buyer_name").eq("thread_id", tid).limit(1).maybeSingle();
    return json({ items, who: { name: w?.buyer_name || "", email: w?.buyer_email || "" } });
  }
  return json({ items: await pull(s, uid, after, "read_by_buyer", true) });
}
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  const b = await request.json(), text = String(b.text || "").trim().slice(0, 1000);
  if (!text) return json({ error: "Write a message first" }, 400);
  const m = moderateMessage(text);
  if (!m.ok) return json({ error: m.reason }, 422);
  const s = sb(env), admin = await isAdmin(env, uid);
  const fail = (error) => json({ error: /does not exist|schema cache|PGRST205|42P01/.test(`${error.code} ${error.message}`) ? "Messaging isn't set up yet. Store owner: run schema.sql in Supabase, then open Admin > Setup check." : "Could not send your message" }, 500);
  if (admin && b.thread_id) {
    const { data: last } = await s.from("messages").select("buyer_email,buyer_name").eq("thread_id", String(b.thread_id)).limit(1).maybeSingle();
    if (!last) return json({ error: "Conversation not found" }, 404);
    const { error } = await s.from("messages").insert({ thread_id: String(b.thread_id), sender_id: uid, from_admin: true, body: text, buyer_email: last.buyer_email, buyer_name: last.buyer_name, read_by_admin: true });
    if (error) return fail(error);
    if (last.buyer_email) await send(env, last.buyer_email, "New message from Marketplace Plaza", `<p>${esc(text)}</p><p>Open Marketplace Plaza and tap Messages to reply.</p>`);
    return json({ ok: true }, 201);
  }
  const since = new Date(Date.now() - 3600e3).toISOString();
  const { count } = await s.from("messages").select("id", { count: "exact", head: true }).eq("sender_id", uid).eq("from_admin", false).gte("created_at", since);
  if ((count || 0) >= 30) return json({ error: "You're sending messages too quickly. Please try again later." }, 429);
  const me = await who(env, uid);
  let lid = Number(b.listing_id) || null, title = null;
  if (lid) { const { data } = await s.from("products").select("title").eq("id", lid).maybeSingle(); title = data?.title || null; if (!title) lid = null; }
  const { error } = await s.from("messages").insert({ thread_id: uid, sender_id: uid, body: text, buyer_email: me.email, buyer_name: me.name, listing_id: lid, listing_title: title });
  if (error) return fail(error);
  const a = adminEmail(env);
  if (a) await send(env, a, "New Marketplace Plaza message", `<p><strong>${esc(me.name || me.email)}</strong>${title ? ` (about ${esc(title)})` : ""}:</p><p>${esc(text)}</p>`);
  return json({ ok: true }, 201);
}
