/* CTA map settings. This is the address of the Cloudflare Worker in /cta-proxy,
   which holds the CTA API key. Never put the key itself here: this file is public.
   Set to "" to run the map in demo mode. */
window.CTA_PROXY_URL = "https://cta-loop-proxy.ozymandias-fyi.workers.dev/positions";
