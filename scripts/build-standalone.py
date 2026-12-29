#!/usr/bin/env python3
"""Assemble src/template.html + build/assets_bundle.json + src/game-data.js + src/game-engine.js
into a single 100% self-contained standalone index.html.
"""
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
tpl = (BASE / "src" / "template.html").read_text(encoding="utf-8")
assets_json = (BASE / "build" / "assets_bundle.json").read_text(encoding="utf-8")
game_data = (BASE / "src" / "game-data.js").read_text(encoding="utf-8")
game_engine = (BASE / "src" / "game-engine.js").read_text(encoding="utf-8")

# Escape closing script tags defensively
assets_json_safe = assets_json.replace("</", "<\\/")
game_data_safe = game_data.replace("</", "<\\/")
game_engine_safe = game_engine.replace("</", "<\\/")

for ph in ("<!-- ASSETS_PLACEHOLDER -->", "<!-- GAME_DATA_PLACEHOLDER -->", "<!-- GAME_ENGINE_PLACEHOLDER -->"):
    if ph not in tpl:
        raise RuntimeError(f"Missing placeholder in template.html: {ph}")

out = tpl.replace("<!-- ASSETS_PLACEHOLDER -->", f"<script>window.__MAPLE_ASSETS__={assets_json_safe};</script>")
out = out.replace("<!-- GAME_DATA_PLACEHOLDER -->", f"<script>\n{game_data_safe}\n</script>")
out = out.replace("<!-- GAME_ENGINE_PLACEHOLDER -->", f"<script>\n{game_engine_safe}\n</script>")

out_path = BASE / "index.html"
out_path.write_text(out, encoding="utf-8")
size_mb = len(out.encode("utf-8")) / (1024 * 1024)
print(f"Built {out_path} ({size_mb:.2f} MB)")
