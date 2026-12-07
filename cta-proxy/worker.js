/* Cloudflare Worker: a tiny proxy between ozymandias.fyi and CTA Train Tracker.
   - Keeps the CTA API key secret (it lives in the Worker's secrets, not in the site).
   - Adds the CORS header browsers need.
   - Caches the answer for 15 seconds, so every visitor shares one CTA request.

   Endpoint: GET /positions  -> CTA ttpositions JSON for every L line. */

const ROUTES = "red,blue,brn,g,org,pink,p,y";
const CACHE_SECONDS = 15;
const ALLOWED_ORIGINS = [
  "https://www.ozymandias.fyi",
  "https://ozymandias.fyi",
  "http://localhost:8765"
];

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Vary": "Origin"
  };
}

// Fallback memory cache: the Cache API is not available on *.workers.dev
// addresses, so each Worker instance also remembers the last answer.
let memo = { body: null, t: 0 };

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin") || "";
    const cors = corsHeaders(origin);
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "GET") return new Response("Method not allowed", { status: 405, headers: cors });

    const url = new URL(request.url);
    if (url.pathname !== "/positions") return new Response("Not found", { status: 404, headers: cors });
    if (!env.CTA_TRAIN_KEY) return new Response(JSON.stringify({ error: "CTA_TRAIN_KEY is not set" }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });

    const cache = caches.default;
    const cacheKey = new Request("https://cta-cache.internal/positions");
    let cached = await cache.match(cacheKey);

    if (!cached && memo.body && Date.now() - memo.t < CACHE_SECONDS * 1000) {
      cached = new Response(memo.body, { headers: { "Content-Type": "application/json; charset=utf-8" } });
    }
    if (!cached) {
      const api = "https://lapi.transitchicago.com/api/1.0/ttpositions.aspx?outputType=JSON&rt=" + ROUTES + "&key=" + encodeURIComponent(env.CTA_TRAIN_KEY);
      let body, status;
      try {
        const r = await fetch(api, { cf: { cacheTtl: 0 } });
        body = await r.text();
        status = r.ok ? 200 : 502;
      } catch (e) {
        body = JSON.stringify({ error: "CTA request failed" });
        status = 502;
      }
      cached = new Response(body, {
        status,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=" + CACHE_SECONDS }
      });
      if (status === 200) {
        memo = { body, t: Date.now() };
        ctx.waitUntil(cache.put(cacheKey, cached.clone()));
      }
    }

    const out = new Response(cached.body, cached);
    Object.entries(cors).forEach(([k, v]) => out.headers.set(k, v));
    out.headers.set("Cache-Control", "no-store");
    return out;
  }
};
