export async function onRequestGet({ params, env }) {
  const key = [].concat(params.key).map(decodeURIComponent).join("/");
  const o = await env.BUCKET.get(key);
  if (!o) return new Response("Not found", { status: 404 });
  return new Response(o.body, { headers: { "Content-Type": o.httpMetadata?.contentType || "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" } });
}
