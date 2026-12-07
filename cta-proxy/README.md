# CTA proxy for the ozymandias.fyi train map

The live map at `docs/cta.html` needs CTA Train Tracker data. The CTA key has to
stay secret, and GitHub Pages only serves public files, so this small Cloudflare
Worker sits in between. It holds the key, asks CTA for train positions at most
every 15 seconds, and hands the result to the map.

## 1. Get a CTA key

Apply at https://www.transitchicago.com/developers/traintracker/ (free).

## 2. Try it on your computer

```bash
cd cta-proxy
cp .dev.vars.example .dev.vars      # then paste your key into .dev.vars
npx wrangler dev
```

Open http://localhost:8787/positions and you should see JSON with trains.

`.dev.vars` is the Worker's version of a `.env` file. It is listed in
`.gitignore`, so it never gets committed.

## 3. Put it online

```bash
npx wrangler login
npx wrangler secret put CTA_TRAIN_KEY   # paste the key when asked
npx wrangler deploy
```

Wrangler prints the Worker's address, for example
`https://cta-loop-proxy.YOUR-NAME.workers.dev`.

## 4. Point the map at it

In `docs/js/cta-config.js` set:

```js
window.CTA_PROXY_URL = "https://cta-loop-proxy.YOUR-NAME.workers.dev/positions";
```

Commit and push. The map switches from DEMO to LIVE.

Never put the key itself in `docs/` — everything in that folder is public.
