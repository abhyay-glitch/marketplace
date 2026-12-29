import { minorDigits } from "../_countries.js";
import { sb, json, user, isAdmin, esc, send, who, adminEmail } from "../_lib.js";
import { payInfo, payHtml } from "../_pay.js";
import { moderateMessage } from "../_moderate.js";
const OPEN = ["awaiting_payment", "payment_submitted"];
const DELN = { pickup: "Pickup", meetup: "Meetup", digital: "Digital delivery", courier: "Courier (arranged in chat)" };
const fmt = (c, cur) => new Intl.NumberFormat("en", { style: "currency", currency: cur }).format(c / 10 ** minorDigits(cur));
const lineText = (l) => `${esc(l.title)}${l.option ? ` (${esc(l.option)})` : ""} × ${l.qty}`;
const colErr = (e) => /column|schema cache|PGRST20|42703|does not exist/i.test(`${e?.code} ${e?.message}`);
// Each seller is paid directly. If a seller has no payment details yet, the store-wide secrets are used as a fallback.
const payFor = (env, sp) => (sp?.pay && Object.keys(sp.pay).length ? sp.pay : payInfo(env));
async function shops(s, ids) {
  ids = [...new Set(ids.filter(Boolean))];
  if (!ids.length) return {};
  const { data } = await s.from("sellers").select("user_id,shop_name,pay").in("user_id", ids);
  return Object.fromEntries((data || []).map((x) => [x.user_id, x]));
}
async function insertOrder(s, row) { // keeps working even if an optional column has not been added yet
  for (const drop of [[], ["delivery_method", "delivery_note"], ["delivery_method", "delivery_note", "seller_id"]]) {
    const r = { ...row }; drop.forEach((k) => delete r[k]);
    const { data, error } = await s.from("orders").insert(r).select("id").single();
    if (!error) return { data };
    if (!colErr(error)) return { error };
  }
  return { error: { message: "the orders table is missing columns" } };
}
async function sellerContact(env, sid) { return sid ? (await who(env, sid)).email : adminEmail(env); }

export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in first" }, 401);
  const { items, delivery } = await request.json();
  if (!Array.isArray(items) || !items.length) return json({ error: "Your cart is empty" }, 400);
  const s = sb(env), ids = items.map((i) => Number(i.id)).filter(Number.isFinite), admin = await isAdmin(env, uid);
  if (!ids.length) return json({ error: "Your cart is empty" }, 400);
  const { count } = await s.from("orders").select("id", { count: "exact", head: true }).eq("buyer_id", uid).in("status", OPEN);
  if ((count || 0) >= 5) return json({ error: "You already have 5 unpaid orders. Please pay them or message the seller first." }, 429);
  const dm = DELN[delivery?.method] ? delivery.method : "pickup", dn = String(delivery?.note || "").trim().slice(0, 200);
  if (dn) { const m = moderateMessage(dn); if (!m.ok) return json({ error: m.reason }, 422); }
  let { data: rows, error: pe } = await s.from("products").select("id,title,price_cents,currency,attrs,seller_id,status").in("id", ids);
  if (pe && colErr(pe)) ({ data: rows } = await s.from("products").select("id,title,price_cents,currency,attrs").in("id", ids));
  const groups = new Map(); let missing = 0;
  for (const i of items) { // prices come from the database, never from the browser
    const p = (rows || []).find((r) => r.id === Number(i.id));
    if (!p || (p.status && p.status !== "active")) { missing++; continue; }
    if (p.seller_id === uid) return json({ error: `"${p.title}" is your own listing. You can't buy your own item.` }, 400);
    const opts = String(p.attrs?.size || "").split(",").map((x) => x.trim()).filter(Boolean), opt = String(i.option || "").trim().slice(0, 40);
    if (opts.length > 1 && !opts.includes(opt)) return json({ error: `Please choose a size for ${p.title}` }, 400);
    const k = p.seller_id || "store";
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push({ id: p.id, title: p.title, option: opts.includes(opt) ? opt : "", qty: Math.min(Math.max(+i.qty | 0, 1), 20), price_cents: p.price_cents, currency: p.currency });
  }
  if (missing) return json({ error: "Some items in your cart are no longer available. Remove them and try again." }, 400);
  if (new Set([...groups.values()].flat().map((l) => l.currency)).size > 1) return json({ error: "Please order items in one currency at a time" }, 400);
  const sm = await shops(s, [...groups.keys()]), { email } = await who(env, uid), made = [], blocks = [];
  for (const [sid, lines] of groups) {
    const cur = lines[0].currency, total = lines.reduce((t, l) => t + l.price_cents * l.qty, 0);
    const { data: row, error } = await insertOrder(s, { buyer_id: uid, seller_id: sid === "store" ? null : sid, email, items: lines, total_cents: total, currency: cur, delivery_method: dm, delivery_note: dn });
    if (error) return json({ error: "Could not place the order. Please try again, or message the seller." + (admin ? " (Admin: " + error.message + ". Run schema.sql, then open Admin > Setup check.)" : "") }, 500);
    const pay = cur === "PHP" ? payFor(env, sm[sid]) : null, name = sm[sid]?.shop_name || "Marketplace Plaza";
    const list = `<ul>${lines.map((l) => `<li>${lineText(l)}</li>`).join("")}</ul><p>Total: ${fmt(total, cur)}</p><p>Delivery: ${DELN[dm]}${dn ? " · " + esc(dn) : ""}</p>`;
    blocks.push(`<h3>Order #${row.id} from ${esc(name)}</h3>${list}${pay ? payHtml(pay, fmt(total, cur)) : "<p>The seller will message you with payment options.</p>"}`);
    made.push({ id: row.id, seller_id: sid === "store" ? null : sid, seller_name: name, total_cents: total, currency: cur, pay });
    const to = await sellerContact(env, sid === "store" ? null : sid);
    if (to) await send(env, to, `New order #${row.id}`, `<h2>New order #${row.id}</h2>${list}<p>Waiting for payment. Open Marketplace Plaza > My shop > Sales.</p>`);
  }
  if (email) await send(env, email, `Your Marketplace Plaza order${made.length > 1 ? "s" : ""}`, `<h2>Thanks for your order</h2>${blocks.join("<hr>")}`);
  return json({ ok: true, orders: made });
}

export async function onRequestGet({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  const s = sb(env), q = new URL(request.url).searchParams;
  const proofs = async (rows) => { await Promise.all(rows.map(async (r) => { if (r.proof_key) { const { data: u } = await s.storage.from("proofs").createSignedUrl(r.proof_key, 300); r.proof_url = u?.signedUrl || null; } delete r.proof_key; })); return rows; };
  if (q.get("mine")) {
    let { data, error } = await s.from("orders").select("id,seller_id,items,total_cents,currency,status,pay_method,pay_ref,delivery_method,delivery_note,proof_key,created_at").eq("buyer_id", uid).order("created_at", { ascending: false }).limit(50);
    if (error && colErr(error)) ({ data } = await s.from("orders").select("id,items,total_cents,currency,status,pay_method,pay_ref,proof_key,created_at").eq("buyer_id", uid).order("created_at", { ascending: false }).limit(50));
    const sm = await shops(s, (data || []).map((o) => o.seller_id));
    const orders = (data || []).map(({ proof_key, ...o }) => ({ ...o, has_proof: !!proof_key, seller_name: sm[o.seller_id]?.shop_name || "Marketplace Plaza", pay: OPEN.includes(o.status) && o.currency === "PHP" ? payFor(env, sm[o.seller_id]) : null }));
    return json({ orders });
  }
  const admin = await isAdmin(env, uid);
  if (q.get("sales")) {
    let qq = s.from("orders").select("id,buyer_id,seller_id,items,total_cents,currency,status,pay_method,pay_ref,delivery_method,delivery_note,proof_key,created_at").order("created_at", { ascending: false }).limit(100);
    qq = admin ? qq.or(`seller_id.eq.${uid},seller_id.is.null`) : qq.eq("seller_id", uid);
    const { data, error } = await qq;
    return error ? json({ error: "Could not load sales: " + error.message }, 500) : json(await proofs(data || []));
  }
  if (!admin) return json({ error: "Admins only" }, 403);
  const { data } = await s.from("orders").select("id,email,buyer_id,seller_id,items,total_cents,currency,status,pay_method,pay_ref,delivery_method,delivery_note,proof_key,created_at").order("created_at", { ascending: false }).limit(100);
  return json(await proofs(data || []));
}

export async function onRequestPatch({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  const b = await request.json(), id = Number(b.id), s = sb(env);
  if (!id) return json({ error: "Missing order" }, 400);
  let { data: o, error: oe } = await s.from("orders").select("id,buyer_id,seller_id,email,status,total_cents,currency,proof_key").eq("id", id).maybeSingle();
  if (oe && colErr(oe)) ({ data: o } = await s.from("orders").select("id,buyer_id,email,status,total_cents,currency,proof_key").eq("id", id).maybeSingle());
  if (!o) return json({ error: "Order not found" }, 404);
  if (b.status) { // the seller of this order, or an admin
    if (o.seller_id !== uid && !(await isAdmin(env, uid))) return json({ error: "Only the seller can change this order" }, 403);
    if (!["awaiting_payment", "paid", "shipped", "cancelled"].includes(b.status)) return json({ error: "Invalid status" }, 400);
    await s.from("orders").update({ status: b.status }).eq("id", id);
    if (o.email && b.status === "paid") await send(env, o.email, `Payment received for order #${id}`, "<p>The seller received your payment. Thank you! Your order is being prepared.</p>");
    if (o.email && b.status === "shipped") await send(env, o.email, `Order #${id} is ready`, "<p>Your order is on its way or ready for pickup or meetup. Message the seller in Marketplace Plaza if you have questions.</p>");
    return json({ ok: true });
  }
  if (o.buyer_id !== uid) return json({ error: "Order not found" }, 404);
  if (!OPEN.includes(o.status)) return json({ error: "This order is already settled" }, 400);
  const method = ["gcash", "maya", "bank"].includes(b.pay_method) ? b.pay_method : null, ref = String(b.pay_ref || "").trim(), okRef = /^[A-Za-z0-9 -]{6,40}$/.test(ref);
  if (!method) return json({ error: "Choose how you paid" }, 400);
  if (ref && !okRef) return json({ error: "The reference number should be 6 to 40 letters or numbers." }, 400);
  if (!okRef && !o.proof_key) return json({ error: "Enter the reference number or upload a screenshot of your receipt." }, 400);
  await s.from("orders").update({ status: "payment_submitted", pay_method: method, pay_ref: okRef ? ref : null }).eq("id", id);
  const to = await sellerContact(env, o.seller_id);
  if (to) await send(env, to, `Payment submitted for order #${id}`, `<p>Order #${id}: ${esc(method)}, ${okRef ? `reference <strong>${esc(ref)}</strong>` : "receipt screenshot uploaded"}, amount ${fmt(o.total_cents, o.currency)}.</p><p>Check your ${method === "bank" ? "bank" : method === "maya" ? "Maya" : "GCash"} app before marking it paid (My shop > Sales).</p>`);
  return json({ ok: true });
}
