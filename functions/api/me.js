import { sb, json, user, isAdmin, who } from "../_lib.js";
export async function onRequestGet({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ signedIn: false, admin: false, seller: null });
  const [admin, { data: sp }, me] = await Promise.all([isAdmin(env, uid), sb(env).from("sellers").select("shop_name,city,country,suspended").eq("user_id", uid).maybeSingle(), who(env, uid)]);
  return json({ signedIn: true, admin, email: me.email, seller: sp || null });
}
