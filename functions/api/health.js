import { sb, json, user, isAdmin } from "../_lib.js";
// Admin-only setup check. Reports what is missing (down to the column), never any secret value.
const NEED = {
  products: "id,title,price_cents,category,subcategory,images,attrs,seller_id,status,city,country,currency",
  orders: "id,seller_id,status,pay_method,pay_ref,delivery_method,delivery_note,proof_key",
  messages: "id,thread_id,buyer_id,seller_id,seller_name,from_admin,read_by_admin,read_by_buyer",
  reviews: "id,product_id,seller_id,rating", sellers: "user_id,shop_name,pay,suspended", admins: "email", feedback: "id", upload_log: "id",
};
export async function onRequestGet({ request, env }) {
  const uid = await user(request, env);
  if (!(await isAdmin(env, uid))) return json({ error: "Admins only" }, 403);
  const s = sb(env), out = { tables: {}, env: {}, storage: null };
  for (const [t, cols] of Object.entries(NEED)) { const { error } = await s.from(t).select(cols).limit(1); out.tables[t] = error ? error.message : "ok"; }
  const { data, error } = await s.storage.getBucket("photos");
  out.storage = error ? error.message : data?.public ? "ok" : "bucket exists but is not public";
  const { data: pb, error: pe } = await s.storage.getBucket("proofs");
  out.proofs = pe ? pe.message : pb?.public ? "bucket is public (it must be private)" : "ok";
  for (const k of ["SUPABASE_URL", "SUPABASE_SERVICE_KEY", "RESEND_API_KEY", "MAIL_FROM"]) out.env[k] = !!env[k];
  out.env["Workers AI binding (AI)"] = !!env.AI;
  return json(out);
}
