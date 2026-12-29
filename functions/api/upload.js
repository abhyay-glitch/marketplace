import { moderateImage } from "../_moderate.js";
import { sb, json, user, isAdmin } from "../_lib.js";
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Sign in first" }, 401);
  const s = sb(env), { data: sp } = await s.from("sellers").select("suspended").eq("user_id", uid).maybeSingle();
  if (!sp && !(await isAdmin(env, uid))) return json({ error: "Set up your shop first (My shop > Shop profile)." }, 403);
  if (sp?.suspended) return json({ error: "Your shop is suspended." }, 403);
  const since = new Date(Date.now() - 3600e3).toISOString();
  const { count } = await s.from("upload_log").select("id", { count: "exact", head: true }).eq("user_id", uid).gte("created_at", since);
  if ((count || 0) >= 60) return json({ error: "Too many photos uploaded this hour. Please try again later." }, 429);
  const f = (await request.formData()).get("file");
  if (!f || !f.type?.startsWith("image/") || f.size > 400_000) return json({ error: "Upload an image under 400 KB" }, 400);
  const m = await moderateImage(env, f);
  if (!m.ok) return json({ error: m.reason }, 422);
  const key = `${uid}/${crypto.randomUUID()}.jpg`;
  const { error } = await sb(env).storage.from("photos").upload(key, await f.arrayBuffer(), { contentType: f.type });
  if (error) return json({ error: "Could not save the photo" }, 500);
  await s.from("upload_log").insert({ user_id: uid });
  return json({ key });
}
