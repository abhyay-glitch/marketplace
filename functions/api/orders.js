import { minorDigits } from "../_countries.js";
import { sb, json, user, isAdmin, esc, send, who, adminEmail } from "../_lib.js";
import { payInfo, payHtml } from "../_pay.js";
import { moderateMessage } from "../_moderate.js";
const OPEN = ["awaiting_payment", "payment_submitted"];
const DELN = { pickup: "Pickup", meetup: "Meetup", digital: "Digital delivery", courier: "Courier (arranged in chat)" };
const fmt = (c, cur) => new Intl.NumberFormat("en", { style: "currency", currency: cur }).format(c / 10 ** minorDigits(cur));
const lineText = (l) => `${esc(l.title)}${l.option ? ` (${esc(l.option)})` : ""} × ${l.qty}`;

export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Sign in first" }, 401);
  const { items, delivery } = await request.json();
  if (!Array.isArray(items) || !items.length) return json({ error: "Cart is empty" }, 400);
  const s = sb(env), ids = items.map((i) => Number(i.id)).filter(Number.isFinite);
  if (!ids.length) return json({ error: "Cart is empty" }, 400);
  const { count } = await s.from("orders").select("id", { count: "exact", head: true }).eq("buyer_id", uid).in("status", OPEN);
  if ((count || 0) >= 5) return json({ error: "You already have 5 unpaid orders. Please pay them or message the store first." }, 429);
  const dm = DELN[delivery?.method] ? delivery.method : "pickup", dn = String(delivery?.note || "").trim().slice(0, 200);
  if (dn) { const m = moderateMessage(dn); if (!m.ok) return json({ error: m.reason }, 422); }
  // Prices come from the database, never from the browser.
  const { data: rows } = await s.from("products").select("id,title,price_cents,currency,attrs").in("id", ids);
  const lines = [];
  for (const i of items) {
    const p = (rows || []).find((r) => r.id === Number(i.id));
    if (!p) continue;
    const opts = String(p.attrs?.size || "").split(",").map((x) => x.trim()).filter(Boolean), opt = String(i.option || "").trim().slice(0, 40);
    if (opts.length > 1 && !opts.includes(opt)) return json({ error: `Please choose a size for ${p.title}` }, 400);
    lines.push({ id: p.id, title: p.title, option: opts.includes(opt) ? opt : "", qty: Math.min(Math.max(+i.qty | 0, 1), 20), price_cents: p.price_cents, currency: p.currency });
  }
  if (!lines.length) return json({ error: "Those listings are no longer available" }, 400);
  if (new Set(lines.map((l) => l.currency)).size > 1) return json({ error: "Please order items in one currency at a time" }, 400);
  const cur = lines[0].currency, total = lines.reduce((t, l) => t + l.price_cents * l.qty, 0), { email } = await who(env, uid);
  const { data: row, error } = await s.from("orders").insert({ buyer_id: uid, email, items: lines, total_cents: total, currency: cur, delivery_method: dm, delivery_note: dn }).select("id").single();
  if (error) return json({ error: "Could not place the order" }, 500);
  const pay = cur === "PHP" ? payInfo(env) : null;
  const list = `<ul>${lines.map((l) => `<li>${lineText(l)}</li>`).join("")}</ul><p>Total: ${fmt(total, cur)}</p><p>Delivery: ${DELN[dm]}${dn ? " · " + esc(dn) : ""}</p>`;
  if (email) await send(env, email, `Your Marketplace Plaza order #${row.id}`, `<h2>Thanks for your order</h2>${list}${pay ? payHtml(pay, fmt(total, cur)) : "<p>The store will message you with payment options.</p>"}`);
  const admin = adminEmail(env);
  if (admin) await send(env, admin, `New order #${row.id}`, `<h2>New order #${row.id}</h2><p>Buyer: ${esc(email || "unknown")}</p>${list}<p>Waiting for payment.</p>`);
  return json({ ok: true, id: row.id, total_cents: total, currency: cur, pay });
}

export async function onRequestGet({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  const s = sb(env);
  if (new URL(request.url).searchParams.get("mine")) {
    const { data } = await s.from("orders").select("id,items,total_cents,currency,status,pay_method,pay_ref,delivery_method,delivery_note,proof_key,created_at").eq("buyer_id", uid).order("created_at", { ascending: false }).limit(50);
    const orders = (data || []).map(({ proof_key, ...o }) => ({ ...o, has_proof: !!proof_key }));
    const open = orders.some((o) => OPEN.includes(o.status) && o.currency === "PHP");
    return json({ orders, pay: open ? payInfo(env) : null });
  }
  if (!(await isAdmin(env, uid))) return json({ error: "Admins only" }, 403);
  const { data } = await s.from("orders").select("id,email,items,total_cents,currency,status,pay_method,pay_ref,delivery_method,delivery_note,proof_key,created_at").order("created_at", { ascending: false }).limit(100);
  const rows = data || [];
  // Receipts are private: the owner gets a link that expires in 5 minutes.
  await Promise.all(rows.map(async (r) => {
    if (r.proof_key) { const { data: u } = await s.storage.from("proofs").createSignedUrl(r.proof_key, 300); r.proof_url = u?.signedUrl || null; }
    delete r.proof_key;
  }));
  return json(rows);
}

export async function onRequestPatch({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  const b = await request.json(), id = Number(b.id), s = sb(env);
  if (!id) return json({ error: "Missing order" }, 400);
  const { data: o } = await s.from("orders").select("id,buyer_id,email,status,total_cents,currency,proof_key").eq("id", id).maybeSingle();
  if (!o) return json({ error: "Order not found" }, 404);
  if (b.status) { // store owner
    if (!(await isAdmin(env, uid))) return json({ error: "Admins only" }, 403);
    if (!["awaiting_payment", "paid", "shipped", "cancelled"].includes(b.status)) return json({ error: "Invalid status" }, 400);
    await s.from("orders").update({ status: b.status }).eq("id", id);
    if (o.email && b.status === "paid") await send(env, o.email, `Payment received for order #${id}`, "<p>We received your payment. Thank you! We are preparing your order.</p>");
    if (o.email && b.status === "shipped") await send(env, o.email, `Order #${id} is ready`, "<p>Your order is on its way or ready for pickup or meetup. Message us in Marketplace Plaza if you have questions.</p>");
    return json({ ok: true });
  }
  if (o.buyer_id !== uid) return json({ error: "Order not found" }, 404);
  if (!OPEN.includes(o.status)) return json({ error: "This order is already settled" }, 400);
  const method = ["gcash", "maya", "bank"].includes(b.pay_method) ? b.pay_method : null, ref = String(b.pay_ref || "").trim(), okRef = /^[A-Za-z0-9 -]{6,40}$/.test(ref);
  if (!method) return json({ error: "Choose how you paid" }, 400);
  if (ref && !okRef) return json({ error: "The reference number should be 6 to 40 letters or numbers." }, 400);
  if (!okRef && !o.proof_key) return json({ error: "Enter the reference number or upload a screenshot of your receipt." }, 400);
  await s.from("orders").update({ status: "payment_submitted", pay_method: method, pay_ref: okRef ? ref : null }).eq("id", id);
  const admin = adminEmail(env);
  if (admin) await send(env, admin, `Payment submitted for order #${id}`, `<p>Order #${id}: ${esc(method)}, ${okRef ? `reference <strong>${esc(ref)}</strong>` : "receipt screenshot uploaded"}, amount ${fmt(o.total_cents, o.currency)}.</p><p>Check your ${method === "bank" ? "bank" : method === "maya" ? "Maya" : "GCash"} app before marking it paid.</p>`);
  return json({ ok: true });
}
