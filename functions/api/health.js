import { sb, json, user, isAdmin } from "../_lib.js";
// Admin-only setup check. Reports what is missing, never any secret value.
export async function onRequestGet({ request, env }) {
  const uid = await user(request, env);
  if (!(await isAdmin(env, uid))) return json({ error: "Admins only" }, 403);
  const s = sb(env), out = { tables: {}, env: {}, storage: null };
  for (const t of ["products", "orders", "messages", "reviews", "feedback"]) {
    const { error } = await s.from(t).select("id").limit(1);
    out.tables[t] = error ? error.message : "ok";
  }
  const { data, error } = await s.storage.getBucket("photos");
  out.storage = error ? error.message : data?.public ? "ok" : "bucket exists but is not public";
  const { data: pb, error: pe } = await s.storage.getBucket("proofs");
  out.proofs = pe ? pe.message : pb?.public ? "bucket is public (it must be private)" : "ok";
  for (const k of ["SUPABASE_URL", "SUPABASE_SERVICE_KEY", "RESEND_API_KEY", "MAIL_FROM", "ADMIN_EMAILS"]) out.env[k] = !!env[k];
  out.env["Payment details (GCash, Maya or bank)"] = !!(env.PAY_GCASH_NUMBER || env.PAY_MAYA_NUMBER || env.PAY_BANK_ACCOUNT_NUMBER);
  out.env["Workers AI binding (AI)"] = !!env.AI;
  return json(out);
}
