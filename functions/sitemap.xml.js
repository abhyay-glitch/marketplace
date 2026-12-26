import { sb } from "./_lib.js";
export async function onRequestGet({ request, env }) {
  const o = new URL(request.url).origin;
  const { data } = await sb(env).from("products").select("id,created_at").order("id", { ascending: false }).limit(1000);
  const u = (loc, last) => `<url><loc>${loc}</loc>${last ? `<lastmod>${new Date(last).toISOString().slice(0, 10)}</lastmod>` : ""}</url>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${u(o + "/")}${["privacy", "terms", "returns"].map((x) => u(`${o}/${x}.html`)).join("")}${(data || []).map((p) => u(`${o}/p/${p.id}`, p.created_at)).join("")}</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
