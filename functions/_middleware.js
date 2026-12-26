// Makes social-preview tags absolute (needed for link previews). Only runs for "/" (see public/_routes.json).
export async function onRequest({ request, next }) {
  const res = await next();
  try {
    if (new URL(request.url).pathname !== "/") return res;
    if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
    const o = new URL(request.url).origin;
    return new HTMLRewriter()
      .on('meta[property="og:image"],meta[name="twitter:image"]', { element(e) { e.setAttribute("content", o + "/og-image.png"); } })
      .on('meta[property="og:url"]', { element(e) { e.setAttribute("content", o + "/"); } })
      .on('link[rel="canonical"]', { element(e) { e.setAttribute("href", o + "/"); } })
      .transform(res);
  } catch { return res; }
}
