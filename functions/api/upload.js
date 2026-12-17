import { moderateImage } from "../_moderate.js";
import { sb, json, user, isAdmin } from "../_lib.js";
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Sign in first" }, 401);
  if (!(await isAdmin(env, uid))) return json({ error: "Only the store owner can upload photos" }, 403);
  const f = (await request.formData()).get("file");
  if (!f || !f.type?.startsWith("image/") || f.size > 400_000) return json({ error: "Upload an image under 400 KB" }, 400);
  const m = await moderateImage(env, f);
  if (!m.ok) return json({ error: m.reason }, 422);
  const key = `${uid}/${crypto.randomUUID()}.jpg`;
  const { error } = await sb(env).storage.from("photos").upload(key, await f.arrayBuffer(), { contentType: f.type });
  return error ? json({ error: "Could not save the photo" }, 500) : json({ key });
}
