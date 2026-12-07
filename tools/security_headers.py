#!/usr/bin/env python3
"""Add or refresh the security meta tags on every page in docs/.

This static host cannot send custom HTTP headers, so the Content Security Policy
goes in a <meta> tag. Inline scripts are allowed by SHA-256 hash, so the
hashes must be recomputed whenever a page's inline script changes:

    python3 tools/security_headers.py

Run it after editing any page (it is safe to run repeatedly).
"""
import base64
import hashlib
import pathlib
import re

DOCS = pathlib.Path(__file__).resolve().parent.parent / "docs"

# Third parties the site actually uses.
GOATCOUNTER = "https://ozymandias.goatcounter.com"
CTA_PROXY = "https://cta-loop-proxy.ozymandias-fyi.workers.dev"
POLICY = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "https://gc.zgo.at"],  # + per-page inline hashes
    "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    "font-src": ["https://fonts.gstatic.com"],
    "img-src": ["'self'", "data:", GOATCOUNTER],
    "connect-src": ["'self'", GOATCOUNTER, CTA_PROXY],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'none'"],
    "upgrade-insecure-requests": [],
}

START = "<!-- security:start -->"
END = "<!-- security:end -->"
INLINE = re.compile(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", re.S)


def policy_for(html):
    hashes = []
    for body in INLINE.findall(html):
        digest = hashlib.sha256(body.encode("utf-8")).digest()
        hashes.append("'sha256-%s'" % base64.b64encode(digest).decode())
    parts = []
    for name, values in POLICY.items():
        vals = list(values)
        if name == "script-src":
            vals += sorted(set(hashes))
        parts.append(" ".join([name] + vals))
    return "; ".join(parts)


def apply(path):
    html = path.read_text(encoding="utf-8")
    html = re.sub(r"[ \t]*" + re.escape(START) + r".*?" + re.escape(END) + r"\n?", "", html, flags=re.S)
    depth = len(path.relative_to(DOCS).parts) - 1
    prefix = "../" * depth
    block = (
        f"{START}\n"
        f'    <meta http-equiv="Content-Security-Policy" content="{policy_for(html)}" />\n'
        f'    <meta name="referrer" content="strict-origin-when-cross-origin" />\n'
        f'    <script src="{prefix}js/guard.js"></script>\n'
        f"    {END}\n"
    )
    m = re.search(r"<meta charset=[^>]*>\s*\n", html, re.I)
    if not m:
        raise SystemExit(f"{path}: no <meta charset> to anchor on")
    html = html[: m.end()] + "    " + block + html[m.end():]
    path.write_text(html, encoding="utf-8")


if __name__ == "__main__":
    pages = sorted(DOCS.rglob("*.html"))
    for p in pages:
        apply(p)
    print(f"updated {len(pages)} pages")
