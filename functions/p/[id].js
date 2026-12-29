import { sb } from "../_lib.js";
import { minorDigits } from "../_countries.js";
// Real, shareable product URLs (/p/123): search engines and link previews get the product's own title, photo and price.
const HTML = { "Content-Type": "text/html; charset=utf-8" };
export async function onRequestGet({ request, env, params, waitUntil }) {
  const origin = new URL(request.url).origin, id = Number(params.id), cache = caches.default, key = new Request(origin + "/p/" + id);
  if (id) { const hit = await cache.match(key); if (hit) return hit; }
  const shell = await env.ASSETS.fetch(new Request(origin + "/"));
  if (!id) return new Response(shell.body, { status: 404, headers: HTML });
  const s = sb(env);
  const { data: p } = await s.from("products").select("id,title,description,price_cents,currency,city,images,image_key,attrs,category,subcategory").eq("id", id).maybeSingle();
  if (!p) return new Response(shell.body, { status: 404, headers: HTML });
  const { data: st } = await s.from("products").select("status").eq("id", id).maybeSingle(); // ignored if the column does not exist yet
  if (st?.status === "hidden") return new Response(shell.body, { status: 404, headers: HTML });
  const { data: rv } = await s.from("reviews").select("rating").eq("product_id", id).limit(500);
  const d = minorDigits(p.currency), price = (p.price_cents / 10 ** d).toFixed(d), page = origin + "/p/" + id;
  const img = (p.images && p.images[0]) || p.image_key;
  const image = img ? `${env.SUPABASE_URL}/storage/v1/object/public/photos/${img.split("/").map(encodeURIComponent).join("/")}` : origin + "/og-image.png";
  const money = new Intl.NumberFormat("en", { style: "currency", currency: p.currency }).format(price);
  const title = `${p.title} | Marketplace Plaza`, desc = `${p.title}, ${money}. ${p.description || ""} ${p.city || ""}`.replace(/\s+/g, " ").trim().slice(0, 155);
  const ld = { "@context": "https://schema.org", "@type": "Product", name: p.title, image: [image], description: (p.description || p.title).slice(0, 300), category: p.subcategory || p.category,
    ...(p.attrs?.brand ? { brand: { "@type": "Brand", name: p.attrs.brand } } : {}),
    offers: { "@type": "Offer", url: page, priceCurrency: p.currency, price, availability: st?.status === "sold" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock", itemCondition: p.attrs?.condition && p.attrs.condition !== "New" ? "https://schema.org/UsedCondition" : "https://schema.org/NewCondition" } };
  if (rv?.length) ld.aggregateRating = { "@type": "AggregateRating", ratingValue: (rv.reduce((a, r) => a + r.rating, 0) / rv.length).toFixed(1), reviewCount: rv.length };
  const content = (v) => ({ element(e) { e.setAttribute("content", v); } });
  const out = new HTMLRewriter()
    .on("title", { element(e) { e.setInnerContent(title); } })
    .on('meta[name="description"],meta[property="og:description"]', content(desc))
    .on('meta[property="og:title"]', content(title)).on('meta[property="og:type"]', content("product")).on('meta[property="og:url"]', content(page))
    .on('meta[property="og:image"],meta[name="twitter:image"]', content(image))
    .on('meta[property="og:image:width"],meta[property="og:image:height"]', { element(e) { e.remove(); } })
    .on('link[rel="canonical"]', { element(e) { e.setAttribute("href", page); } })
    .on("head", { element(e) { e.append(`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`, { html: true }); } })
    .transform(new Response(shell.body, { status: 200, headers: { ...HTML, "Cache-Control": "public, max-age=120" } }));
  waitUntil?.(cache.put(key, out.clone()));
  return out;
}
