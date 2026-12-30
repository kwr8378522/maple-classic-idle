#!/usr/bin/env python3
"""Rebuild offline from the existing bundle, or use a freshly prepared asset pack."""
import argparse
import base64
import json
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
SOURCE = BASE / "src"
OUT = BASE / "index.html"


def assets():
    pack = BASE / "build" / "assets_bundle.json"
    if pack.exists():
        data = pack.read_text(encoding="utf-8")
    else:
        if not OUT.exists():
            raise SystemExit("Restore index.html or supply build/assets_bundle.json before building.")
        start = "<script>window.__MAPLE_ASSETS__="
        data = OUT.read_text(encoding="utf-8").split(start, 1)[-1].split(";</script>", 1)[0]
    if not {"maps", "mobs", "char", "items"} <= json.loads(data).keys():
        raise ValueError("Incomplete asset bundle")
    return data


def render():
    page = (SOURCE / "template.html").read_text(encoding="utf-8")
    def code(s):
        return "<script>" + s.replace("</", "<\\/") + "</script>"
    styles = "\n".join((SOURCE / name).read_text(encoding="utf-8") for name in ("classic.css", "title.css", "world-chat.css", "leaderboard.css", "market.css", "loot-celebration.css"))
    forest = base64.b64encode((SOURCE / "forest.webp").read_bytes()).decode("ascii")
    styles = styles.replace('url("forest.webp")', f'url("data:image/webp;base64,{forest}")')
    blocks = {"STYLE": "<style>\n" + styles + "</style>",
              "TITLE_SCRIPT": code((SOURCE / "title.js").read_text(encoding="utf-8")),
              "TITLE": (SOURCE / "title.html").read_text(encoding="utf-8"),
              "ASSETS": code("window.__MAPLE_ASSETS__=" + assets() + ";")}
    for name in ("game-data", "game-rules", "quests", "loot", "world-chat", "leaderboard", "market", "loot-celebration", "dojo-appearance", "damage-format", "damage-units", "damage-hd", "damage-classic-units", "damage-spacing", "game-engine"):
        blocks[name.upper().replace("-", "_")] = code("\n" + (SOURCE / (name + ".js")).read_text(encoding="utf-8") + "\n")
    for key, content in blocks.items():
        marker = f"<!-- {key}_PLACEHOLDER -->"
        if page.count(marker) != 1:
            raise ValueError(f"Expected exactly one {marker}")
        page = page.replace(marker, content)
    return page.encode("utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    output = render()
    if args.check:
        if OUT.read_bytes() != output:
            raise SystemExit("index.html is out of date")
    else:
        OUT.write_bytes(output)
    print(f"{OUT.name}  {len(output):,} bytes")
