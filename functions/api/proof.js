import { sb, json, user } from "../_lib.js";
// Buyer uploads a screenshot of the payment receipt. Stored in a PRIVATE bucket.
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Please sign in" }, 401);
  const fd = await request.formData(), f = fd.get("file"), oid = Number(fd.get("order_id")), s = sb(env);
  if (!f || !f.type?.startsWith("image/") || f.size > 700_000) return json({ error: "Upload a screenshot or photo of your receipt (an image under 700 KB)." }, 400);
  const { data: o } = await s.from("orders").select("id,buyer_id,status,proof_key").eq("id", oid).maybeSingle();
  if (!o || o.buyer_id !== uid) return json({ error: "Order not found" }, 404);
  if (!["awaiting_payment", "payment_submitted"].includes(o.status)) return json({ error: "This order is already settled" }, 400);
  const key = `${oid}/${crypto.randomUUID()}.jpg`;
  const { error } = await s.storage.from("proofs").upload(key, await f.arrayBuffer(), { contentType: f.type });
  if (error) return json({ error: "Could not save the receipt. Store owner: run schema.sql, then open Admin > Setup check." }, 500);
  if (o.proof_key) await s.storage.from("proofs").remove([o.proof_key]);
  await s.from("orders").update({ proof_key: key }).eq("id", oid);
  return json({ ok: true });
}
