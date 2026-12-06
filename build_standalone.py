"""Build a single self-contained offline HTML bundle (CDR_IDE_offline.html).

Zero executables, zero external requests, zero Python/server requirements.
Safe to download and open locally via file:// on strict corporate workstations.
"""

import base64
import hashlib
import json
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent


def build_offline_bundle() -> Path:
    html_src = (BASE_DIR / "index.html").read_text(encoding="utf-8")
    css_src = (BASE_DIR / "static" / "style.css").read_text(encoding="utf-8")
    js_src = (BASE_DIR / "static" / "app.js").read_text(encoding="utf-8")
    schema_obj = json.loads((BASE_DIR / "config" / "default_schema.json").read_text(encoding="utf-8"))

    # Escape closing tags safely for inline embedding
    safe_css = css_src.replace("</style>", "<\\/style>")
    safe_js = js_src.replace("</script>", "<\\/script>").replace("\r\n", "\n")
    safe_schema_json = json.dumps(schema_obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")

    # Compute exact CSP SHA-256 hash for the inline script body
    js_hash = base64.b64encode(hashlib.sha256(safe_js.encode("utf-8")).digest()).decode("ascii")
    strict_offline_csp = (
        f"default-src 'none'; "
        f"script-src 'sha256-{js_hash}'; "
        f"style-src 'unsafe-inline'; "
        f"img-src data: blob:; "
        f"connect-src 'none'; "
        f"form-action 'none'; "
        f"base-uri 'none'; "
        f"object-src 'none';"
    )

    # Replace CSP meta tag with offline hash-pinned CSP (connect-src 'none')
    old_csp_prefix = '<meta http-equiv="Content-Security-Policy" content="'
    start_idx = html_src.index(old_csp_prefix) + len(old_csp_prefix)
    end_idx = html_src.index('">', start_idx)
    out_html = html_src[:start_idx] + strict_offline_csp + html_src[end_idx:]

    # Inline stylesheet
    out_html = out_html.replace(
        '<link rel="stylesheet" href="static/style.css">',
        f"<style>\n{safe_css}\n</style>",
    )

    # Inline schema JSON + application script (note type="application/json" is non-executable data)
    out_html = out_html.replace(
        '<script src="static/app.js"></script>',
        f'<script id="cdrEmbeddedSchema" type="application/json">{safe_schema_json}</script>\n  <script>{safe_js}</script>',
    )

    out_path = BASE_DIR / "CDR_IDE_offline.html"
    out_path.write_text(out_html, encoding="utf-8", newline="\n")
    return out_path


if __name__ == "__main__":
    output = build_offline_bundle()
    print(f"Built {output.name} ({output.stat().st_size} bytes)")
