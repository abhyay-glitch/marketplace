import { json, user, isAdmin } from "../_lib.js";
export async function onRequestGet({ request, env }) {
  const uid = await user(request, env);
  return json({ signedIn: !!uid, admin: await isAdmin(env, uid) });
}
