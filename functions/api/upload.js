import { moderateImage } from "../_moderate.js";
import { json, user, isAdmin } from "../_lib.js";
export async function onRequestPost({ request, env }) {
  const uid = await user(request, env);
  if (!uid) return json({ error: "Sign in first" }, 401);
  if (!(await isAdmin(env, uid))) return json({ error: "Only the store owner can upload photos" }, 403);
  const f = (await request.formData()).get("file");
  if (!f || !f.type?.startsWith("image/") || f.size > 2_000_000) return json({ error: "Upload an image under 2 MB" }, 400);
  const m = await moderateImage(env, f);
  if (!m.ok) return json({ error: m.reason }, 422);
  const key = `${uid}/${crypto.randomUUID()}`;
  await env.BUCKET.put(key, f.stream(), { httpMetadata: { contentType: f.type } });
  return json({ key });
}
