#!/usr/bin/env python3
"""Fetch real 2007-era MapleStory (GMS v62) public assets from maplestory.io
and pack them as compact base64 WebP/PNG data URIs into build/assets_bundle.json
for 100% offline/standalone CSP-safe mobile play.
"""
import base64
import io
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from PIL import Image, ImageSequence

BASE_DIR = Path(__file__).resolve().parent.parent
CACHE_DIR = BASE_DIR / ".cache"
OUT_PATH = BASE_DIR / "build" / "assets_bundle.json"

UA = "Mozilla/5.0 (compatible; MapleIL2007AssetPacker/1.0)"
WZ_BASE = "https://maplestory.io/api/wz/GMS/62"
API_BASE = "https://maplestory.io/api/GMS/62"

CACHE_DIR.mkdir(parents=True, exist_ok=True)
OUT_PATH.parent.mkdir(parents=True, exist_ok=True)


def http_get(url: str, retries: int = 3, timeout: int = 20) -> bytes | None:
    key = base64.urlsafe_b64encode(url.encode("utf-8")).decode("ascii")
    if len(key) > 180:
        import hashlib
        key = hashlib.sha256(url.encode("utf-8")).hexdigest()
    cache_file = CACHE_DIR / key
    if cache_file.exists() and cache_file.stat().st_size > 0:
        return cache_file.read_bytes()

    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                if resp.status == 200:
                    data = resp.read()
                    if data:
                        cache_file.write_bytes(data)
                        return data
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if e.code in (429, 500, 502, 503, 504):
                time.sleep(0.8 * (attempt + 1))
                continue
            return None
        except Exception:
            time.sleep(0.8 * (attempt + 1))
    return None


def get_json(url: str, retries: int = 3, timeout: int = 20) -> dict | None:
    raw = http_get(url, retries=retries, timeout=timeout)
    if not raw:
        return None
    try:
        return json.loads(raw.decode("utf-8"))
    except Exception:
        return None


def wz_node(path: str) -> dict | None:
    quoted = "/".join(urllib.parse.quote(seg) for seg in path.split("/"))
    return get_json(f"{WZ_BASE}/{quoted}")


def decode_b64_img(b64_str: str) -> Image.Image | None:
    try:
        raw = base64.b64decode(b64_str)
        return Image.open(io.BytesIO(raw)).convert("RGBA")
    except Exception:
        return None


def img_to_uri(img: Image.Image, fmt: str = "WEBP", quality: int = 76) -> str:
    buf = io.BytesIO()
    if fmt == "PNG":
        img.save(buf, format="PNG", optimize=True)
        mime = "image/png"
    else:
        img.save(buf, format="WEBP", quality=quality, method=4)
        mime = "image/webp"
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def pack_sheet_from_frames(
    frames: list[tuple[Image.Image, int, int, int]],
    max_dim: int = 200,
    max_frames: int = 8,
    quality: int = 76,
    anchor: str = "origin",
) -> dict | None:
    """Pack list of (img, ox, oy, delay_ms) into horizontal RGBA WebP sprite sheet."""
    if not frames:
        return None
    if len(frames) > max_frames:
        idxs = [round(i * (len(frames) - 1) / (max_frames - 1)) for i in range(max_frames)]
        frames = [frames[i] for i in idxs]

    if anchor == "origin":
        min_x = min(-ox for _, ox, _, _ in frames)
        min_y = min(-oy for _, _, oy, _ in frames)
        max_x = max(img.width - ox for img, ox, _, _ in frames)
        max_y = max(img.height - oy for img, _, oy, _ in frames)
        fw = max(1, max_x - min_x)
        fh = max(1, max_y - min_y)
        anchor_x = -min_x
        anchor_y = -min_y
        placements = [(-ox - min_x, -oy - min_y) for _, ox, oy, _ in frames]
    elif anchor == "char_feet":
        cropped_frames = []
        foot_xs = []
        for img, _, _, delay in frames:
            bb = img.getbbox()
            if bb:
                cropped = img.crop((0, 0, img.width, bb[3]))
                strip_top = max(0, cropped.height - 10)
                sbb = cropped.crop((0, strip_top, cropped.width, cropped.height)).getbbox()
                foot_x = (sbb[0] + sbb[2]) // 2 if sbb else (bb[0] + bb[2]) // 2
            else:
                cropped = img
                foot_x = img.width // 2
            cropped_frames.append((cropped, foot_x, cropped.height, delay))
            foot_xs.append(foot_x)
        frames = cropped_frames
        min_x = min(-fx for fx in foot_xs)
        max_x = max(img.width - fx for (img, _, _, _), fx in zip(frames, foot_xs))
        fw = max(1, max_x - min_x)
        fh = max(img.height for img, _, _, _ in frames)
        anchor_x = -min_x
        anchor_y = fh
        placements = [(-fx - min_x, fh - img.height) for (img, _, _, _), fx in zip(frames, foot_xs)]
    elif anchor == "mob_ground":
        gaps = [img.height - img.getbbox()[3] for img, _, _, _ in frames if img.getbbox()]
        min_gap = min(gaps) if gaps else 0
        if min_gap > 0:
            frames = [
                (img.crop((0, 0, img.width, max(1, img.height - min_gap))), ox, max(1, img.height - min_gap), delay)
                for img, ox, _, delay in frames
            ]
        fw = max(img.width for img, _, _, _ in frames)
        fh = max(img.height for img, _, _, _ in frames)
        anchor_x = fw // 2
        anchor_y = fh
        placements = [((fw - img.width) // 2, fh - img.height) for img, _, _, _ in frames]
    elif anchor == "bottom":
        fw = max(img.width for img, _, _, _ in frames)
        fh = max(img.height for img, _, _, _ in frames)
        anchor_x = fw // 2
        anchor_y = fh
        placements = [((fw - img.width) // 2, fh - img.height) for img, _, _, _ in frames]
    else:
        fw = max(img.width for img, _, _, _ in frames)
        fh = max(img.height for img, _, _, _ in frames)
        anchor_x = fw // 2
        anchor_y = fh // 2
        placements = [((fw - img.width) // 2, (fh - img.height) // 2) for img, _, _, _ in frames]

    scale = 1.0
    if max(fw, fh) > max_dim:
        scale = max_dim / max(fw, fh)

    sf_w = max(1, round(fw * scale))
    sf_h = max(1, round(fh * scale))
    n = len(frames)
    sheet = Image.new("RGBA", (sf_w * n, sf_h), (0, 0, 0, 0))
    delays = []
    for i, ((img, _, _, delay), (px, py)) in enumerate(zip(frames, placements)):
        canvas = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
        canvas.alpha_composite(img, (px, py))
        if scale < 1.0:
            canvas = canvas.resize((sf_w, sf_h), Image.Resampling.LANCZOS)
        sheet.paste(canvas, (i * sf_w, 0))
        delays.append(max(40, int(delay or 90)))

    ay_out = sf_h if anchor in ("char_feet", "mob_ground", "bottom") else round(anchor_y * scale)
    return {
        "src": img_to_uri(sheet, "WEBP", quality=quality),
        "fw": sf_w,
        "fh": sf_h,
        "frames": n,
        "ax": round(anchor_x * scale),
        "ay": ay_out,
        "delays": delays,
        "natScale": round(1.0 / scale, 3),
    }


def fetch_wz_canvas(path: str) -> tuple[Image.Image, int, int, int] | None:
    node = wz_node(path)
    if not node:
        return None
    val = node.get("value")
    if not isinstance(val, str) or len(val) < 40:
        return None
    img = decode_b64_img(val)
    if not img:
        return None
    ox, oy, delay = img.width // 2, img.height, 90
    children = node.get("children") or []
    if "origin" in children:
        onode = wz_node(f"{path}/origin")
        if onode and isinstance(onode.get("value"), dict):
            ox = int(onode["value"].get("x", ox))
            oy = int(onode["value"].get("y", oy))
    if "delay" in children:
        dnode = wz_node(f"{path}/delay")
        if dnode and isinstance(dnode.get("value"), (int, float)):
            delay = int(dnode["value"])
    return (img, ox, oy, delay)


def fetch_wz_anim_sheet(path: str, max_dim: int = 190, max_frames: int = 7, quality: int = 74) -> dict | None:
    node = wz_node(path)
    if not node:
        return None
    children = node.get("children") or []
    digit_keys = sorted([c for c in children if c.isdigit()], key=int)
    if not digit_keys:
        return None
    if len(digit_keys) > max_frames:
        idxs = [round(i * (len(digit_keys) - 1) / (max_frames - 1)) for i in range(max_frames)]
        digit_keys = [digit_keys[i] for i in idxs]
    frames = []
    for k in digit_keys:
        f = fetch_wz_canvas(f"{path}/{k}")
        if f:
            frames.append(f)
    return pack_sheet_from_frames(frames, max_dim=max_dim, max_frames=max_frames, quality=quality, anchor="origin")


def fetch_damage_skin() -> dict:
    print("[1/7] Fetching classic 2007 damage numbers...")
    out = {}
    sets = {
        "NoRed0": [str(i) for i in range(10)] + ["Miss"],
        "NoRed1": [str(i) for i in range(10)],
        "NoCri0": [str(i) for i in range(10)],
        "NoCri1": [str(i) for i in range(10)] + ["effect"],
        "NoViolet0": [str(i) for i in range(10)],
        "NoViolet1": [str(i) for i in range(10)],
    }
    tasks = {}
    with ThreadPoolExecutor(max_workers=8) as ex:
        for sname, keys in sets.items():
            out[sname] = {}
            for k in keys:
                fut = ex.submit(fetch_wz_canvas, f"Effect/BasicEff.img/{sname}/{k}")
                tasks[fut] = (sname, k)
        for fut in as_completed(tasks):
            sname, k = tasks[fut]
            res = fut.result()
            if res:
                img, ox, oy, _ = res
                out[sname][k] = {
                    "src": img_to_uri(img, "PNG"),
                    "w": img.width,
                    "h": img.height,
                    "ox": ox,
                    "oy": oy,
                }
    print(f"  -> Damage sets loaded: { {k: len(v) for k, v in out.items()} }")
    return out


def fetch_effects() -> dict:
    print("[2/8] Fetching LevelUp, JobChanged, Teleport, Meso coins...")
    out = {}
    lu = fetch_wz_anim_sheet("Effect/BasicEff.img/LevelUp", max_dim=128, max_frames=5, quality=58)
    if lu:
        out["levelUp"] = lu
    jc = fetch_wz_anim_sheet("Effect/BasicEff.img/JobChanged", max_dim=128, max_frames=5, quality=58)
    if jc:
        out["jobChanged"] = jc
    tp = fetch_wz_anim_sheet("Effect/BasicEff.img/Teleport", max_dim=90, max_frames=4, quality=58)
    if tp:
        out["teleport"] = tp
    for tier in range(4):
        mid = f"0900000{tier}"
        frames = []
        for fi in range(3):
            c = fetch_wz_canvas(f"Item/Special/0900.img/{mid}/iconRaw/{fi}")
            if c:
                frames.append((c[0], c[0].width // 2, c[0].height, 120))
        if frames:
            sheet = pack_sheet_from_frames(frames, max_dim=32, max_frames=3, quality=72, anchor="bottom")
            if sheet:
                out[f"meso_{tier}"] = sheet
    print(f"  -> Effects loaded: {list(out.keys())}")
    return out


SKILL_SPECS = {
    # Beginner (000)
    "0001000": ("000", []),
    # 1st job: Rogue (400)
    "4000000": ("400", []),
    "4000001": ("400", []),
    "4001003": ("400", ["effect"]),
    "4001344": ("400", ["effect", "hit"]),
    # 2nd job: Assassin (410)
    "4100000": ("410", []),
    "4100001": ("410", []),
    "4101003": ("410", ["effect"]),
    "4101004": ("410", ["effect"]),
    "4101005": ("410", ["effect"]),
    # 3rd job: Hermit (411)
    "4110000": ("411", []),
    "4111001": ("411", ["effect"]),
    "4111002": ("411", ["effect"]),
    "4111003": ("411", ["effect"]),
    "4111005": ("411", ["effect", "ball"]),
    "4111006": ("411", []),
    # 4th job: Night Lord (412)
    "4121000": ("412", ["effect"]),
    "4120002": ("412", []),
    "4121003": ("412", ["effect", "ball", "hit"]),
    "4121004": ("412", ["effect"]),
    "4120005": ("412", []),
    "4121007": ("412", ["effect", "hit"]),
}


def fetch_one_skill(sid: str, job: str, parts: list[str]) -> tuple[str, dict]:
    entry = {}
    base = f"Skill/{job}.img/skill/{sid}"
    icon_node = wz_node(f"{base}/icon")
    if icon_node and isinstance(icon_node.get("value"), str):
        img = decode_b64_img(icon_node["value"])
        if img:
            entry["icon"] = img_to_uri(img, "PNG")

    for part in parts:
        if part == "hit":
            hnode = wz_node(f"{base}/hit")
            if hnode:
                ch = hnode.get("children") or []
                if "0" in ch:
                    sub = wz_node(f"{base}/hit/0")
                    sub_ch = (sub or {}).get("children") or []
                    if any(c.isdigit() for c in sub_ch):
                        sheet = fetch_wz_anim_sheet(f"{base}/hit/0", max_dim=100, max_frames=4, quality=56)
                    else:
                        sheet = fetch_wz_anim_sheet(f"{base}/hit", max_dim=100, max_frames=4, quality=56)
                    if sheet:
                        entry["hit"] = sheet
        elif part == "ball":
            sheet = fetch_wz_anim_sheet(f"{base}/ball", max_dim=88, max_frames=4, quality=62)
            if sheet:
                entry["ball"] = sheet
        elif part == "effect":
            md = 112 if sid in ("4111002", "4121000", "4121004", "4121007") else 104
            sheet = fetch_wz_anim_sheet(f"{base}/effect", max_dim=md, max_frames=4, quality=56)
            if sheet:
                entry["effect"] = sheet
    return sid, entry


def fetch_skills() -> dict:
    print("[3/11] Fetching all 2007 Thief/Night Lord skill icons & compact VFX...")
    out = {}
    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = [ex.submit(fetch_one_skill, sid, job, parts) for sid, (job, parts) in SKILL_SPECS.items()]
        for fut in as_completed(futs):
            sid, entry = fut.result()
            out[sid] = entry
    icons = sum(1 for v in out.values() if "icon" in v)
    vfx = sum(len(v) - (1 if "icon" in v else 0) for v in out.values())
    print(f"  -> Skills loaded: {icons} icons, {vfx} VFX sheets")
    return out


CHAR_LOADOUTS = {
    "job0_sword": [2000, 12000, 20000, 30000, 1040002, 1060002, 1072001, 1302000],
    "job0_axe":   [2000, 12000, 20000, 30000, 1040002, 1060002, 1072001, 1312004],
    "job1":       [2000, 12000, 20000, 30000, 1002109, 1050100, 1072001, 1472000],
    "job2":       [2000, 12000, 20000, 30000, 1002026, 1050018, 1072001, 1082149, 1472030],
    "job3":       [2000, 12000, 20000, 30000, 1002357, 1050064, 1072001, 1082149, 1102041, 1472029],
    "job4":       [2000, 12000, 20000, 30000, 1002357, 1050092, 1072001, 1082149, 1102084, 1472052],
}
CHAR_ANIMS_DEFAULT = {
    "stand1": (2, 420),
    "swingO1": (3, 130),
}
CHAR_ANIMS_BEGINNER = {
    "stand1": (2, 420),
    "walk1": (3, 150),
    "swingO1": (3, 130),
}


CHAR_NAVELS = {
    ("stand1", 0): (-8, -21),
    ("stand1", 1): (-7, -20),
    ("walk1", 0):  (-6, -20),
    ("walk1", 1):  (-6, -20),
    ("walk1", 2):  (-6, -20),
    ("swingO1", 0): (-1, -16),
    ("swingO1", 1): (-8, -20),
    ("swingO1", 2): (-29, -17),
}


def fetch_char_url(items: list[int], anim: str, frame: int) -> bytes | None:
    enc = urllib.parse.quote(
        ",".join(json.dumps({"itemId": i, "version": "62"}, separators=(",", ":")) for i in items)
    )
    return http_get(f"https://maplestory.io/api/character/{enc}/{anim}/{frame}?renderMode=3")


def fetch_characters() -> dict:
    print("[4/10] Fetching evolving 2007 Beginner (sword/axe) & Magician sprites...")
    out = {}
    for job_key, items in CHAR_LOADOUTS.items():
        out[job_key] = {}
        active_items = list(items)
        if not fetch_char_url(active_items, "stand1", 0):
            fallback = [i for i in active_items if i not in (1102015, 1002357)]
            if fetch_char_url(fallback, "stand1", 0):
                active_items = fallback
            else:
                active_items = [2000, 12000, 20000, 30000, 1050023, 1372005]
        anims = CHAR_ANIMS_BEGINNER if job_key in ("job0_sword", "job0_axe") else CHAR_ANIMS_DEFAULT
        for anim, (count, delay) in anims.items():
            frames = []
            for fi in range(count):
                raw = fetch_char_url(active_items, anim, fi)
                if raw:
                    try:
                        im = Image.open(io.BytesIO(raw)).convert("RGBA")
                        nx, ny = CHAR_NAVELS.get((anim, fi), (-8, -21))
                        bb = im.getbbox()
                        if bb:
                            cropped = im.crop(bb)
                            ox = (im.width // 2) - nx - bb[0]
                            oy = (im.height // 2) - ny + 2 - bb[1]
                            frames.append((cropped, ox, oy, delay))
                        else:
                            frames.append((im, im.width // 2, im.height, delay))
                    except Exception:
                        pass
            if frames:
                sheet = pack_sheet_from_frames(frames, max_dim=112, max_frames=3, quality=66, anchor="origin")
                if sheet:
                    out[job_key][anim] = sheet
        print(f"  -> {job_key}: {list(out[job_key].keys())}")
    return out


MOB_IDS = [
    # Stage 1: Henesys Hunting Ground I (Lv.1~15)
    100100, 100101, 130101, 210100, 1210102, 1110100,
    # Stage 2: Ant Tunnel I (Lv.18~28)
    2110200, 2230101,
    # Stage 3: Land of Wild Boar (Lv.25~35)
    2230102, 3210100, 3220000,
    # Stage 4: Lost Time <2> (Lv.38~50)
    4230113, 4230114, 4230115,
    # Stage 5: Forest of Dead Trees I (Lv.55~65)
    5130107, 6300005,
    # Stage 6: Ice Valley I (Lv.60~78)
    5100000, 5130104, 6130103, 6230200, 6300000, 7130102,
    # Stage 7: Twisted Time (Lv.85~100)
    7130010, 7160000, 8141000, 8141100, 8150000,
    # Stage 8: Dragon Forest I (Lv.97~110)
    8150300, 8150301, 8180000, 8180001,
    # Stage 9: Nest of a Dead Dragon (Lv.110~140)
    8190003, 8190004, 8800000,
]
BOSS_MOBS = {3220000, 6130101, 6300000, 6300005, 7130102, 8150000, 8180000, 8180001, 8800000}
FLYING_MOBS = {8150000, 8150300, 8150301}


def gif_to_sheet(raw: bytes, max_dim: int, max_frames: int, quality: int, anchor: str = "mob_ground") -> dict | None:
    try:
        im = Image.open(io.BytesIO(raw))
        frames = []
        for fr in ImageSequence.Iterator(im):
            delay = fr.info.get("duration", 110) or 110
            rgba = fr.convert("RGBA")
            frames.append((rgba, rgba.width // 2, rgba.height, delay))
        if not frames:
            return None
        return pack_sheet_from_frames(frames, max_dim=max_dim, max_frames=max_frames, quality=quality, anchor=anchor)
    except Exception:
        return None


def fetch_one_mob(mid: int) -> tuple[str, dict]:
    is_boss = mid in BOSS_MOBS
    mob_anchor = "bottom" if mid in FLYING_MOBS else "mob_ground"
    max_dim = 114 if is_boss else 72
    entry = {}
    stand_raw = http_get(f"{API_BASE}/mob/{mid}/render/stand")
    if stand_raw:
        s = gif_to_sheet(stand_raw, max_dim=max_dim, max_frames=3, quality=54, anchor=mob_anchor)
        if s:
            entry["stand"] = s
    move_raw = http_get(f"{API_BASE}/mob/{mid}/render/move")
    if move_raw:
        s = gif_to_sheet(move_raw, max_dim=max_dim, max_frames=3, quality=52, anchor=mob_anchor)
        if s:
            entry["move"] = s
    hit_raw = http_get(f"{API_BASE}/mob/{mid}/render/hit1")
    if hit_raw:
        s = gif_to_sheet(hit_raw, max_dim=max_dim, max_frames=1, quality=54, anchor=mob_anchor)
        if s:
            entry["hit1"] = s
    return str(mid), entry


def fetch_mobs() -> dict:
    print(f"[5/8] Fetching {len(MOB_IDS)} classic 2007 mobs & bosses...")
    out = {}
    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = [ex.submit(fetch_one_mob, m) for m in MOB_IDS]
        for fut in as_completed(futs):
            k, v = fut.result()
            if v:
                out[k] = v
    print(f"  -> Mobs loaded: {len(out)}/{len(MOB_IDS)}")
    return out


NATIVE_MAP_W = 840
NATIVE_MAP_H = 300
NATIVE_GROUND_Y = 254

# Exact 1:1 image-space (cx, surface_y, sky_top_rgb, sky_bot_rgb) anchors verified on maps_check.png
MAP_SPECS = [
    (104040000, "Henesys HG I",    1120, 1340, (92, 192, 255),  (212, 242, 255)),
    (105050000, "Ant Tunnel I",    1710, 1368, (34, 24, 18),    (16, 11, 8)),
    (101040001, "Wild Boar",       1562,  898, (96, 148, 206),  (228, 196, 158)),
    (220050200, "Lost Time <2>",    933, 1150, (18, 12, 46),    (34, 20, 68)),
    (211041100, "Dead Trees I",    2848,  702, (52, 70, 102),   (152, 174, 204)),
    (211040100, "Ice Valley I",     565, 2171, (74, 128, 188),  (206, 228, 250)),
    (220060301, "Twisted Time",     899, 1982, (20, 24, 64),    (62, 54, 124)),
    (240030100, "Dragon Forest I", 1805, 1650, (68, 156, 186),  (182, 228, 202)),
    (240040510, "Dragon Nest",      854, 1064, (22, 46, 76),    (72, 118, 156)),
]


def make_sky_gradient(w: int, h: int, top_rgb: tuple[int, int, int], bot_rgb: tuple[int, int, int]) -> Image.Image:
    grad = Image.new("RGBA", (w, h))
    px = grad.load()
    for y in range(h):
        t = y / max(1, h - 1)
        r = round(top_rgb[0] + (bot_rgb[0] - top_rgb[0]) * t)
        g = round(top_rgb[1] + (bot_rgb[1] - top_rgb[1]) * t)
        b = round(top_rgb[2] + (bot_rgb[2] - top_rgb[2]) * t)
        for x in range(w):
            px[x, y] = (r, g, b, 255)
    return grad


def fetch_one_map(mid: int, label: str, cx: int, py: int, top_rgb, bot_rgb) -> tuple[str, dict | None, Image.Image | None]:
    raw = http_get(f"{API_BASE}/map/{mid}/render", timeout=30)
    if not raw:
        return str(mid), None, None
    try:
        im = Image.open(io.BytesIO(raw)).convert("RGBA")
        w = min(NATIVE_MAP_W, im.width)
        h = min(NATIVE_MAP_H, im.height)
        left = max(0, min(im.width - w, cx - w // 2))
        top = max(0, min(im.height - h, py - NATIVE_GROUND_Y))
        fg = im.crop((left, top, left + w, top + h))
        bg = make_sky_gradient(w, h, top_rgb, bot_rgb)
        bg.alpha_composite(fg)
        composited = bg.convert("RGB")
        actual_gy = py - top
        actual_gy = max(120, min(h - 14, actual_gy))
        entry = {
            "src": img_to_uri(composited, "WEBP", quality=54),
            "w": w,
            "h": h,
            "gy": int(actual_gy),
        }
        return str(mid), entry, composited
    except Exception:
        return str(mid), None, None


def fetch_maps(char_bundle: dict | None = None) -> dict:
    from PIL import ImageDraw
    print("[6/10] Cropping 9 classic maps at TRUE 1:1 native scale + biome skies...")
    sample_sprite = None
    sample_ax = 0
    sample_ay = 0
    if char_bundle:
        stand_info = (char_bundle.get("job1") or char_bundle.get("job0_sword") or {}).get("stand1")
        if stand_info and stand_info.get("src"):
            raw_b64 = stand_info["src"].split(",", 1)[1]
            sheet_img = decode_b64_img(raw_b64)
            if sheet_img:
                fw = stand_info["fw"]
                fh = stand_info["fh"]
                nat = stand_info.get("natScale", 1.0)
                fr0 = sheet_img.crop((0, 0, fw, fh))
                nw = max(1, round(fw * nat))
                nh = max(1, round(fh * nat))
                sample_sprite = fr0.resize((nw, nh), Image.Resampling.NEAREST)
                sample_ax = round(stand_info["ax"] * nat)
                sample_ay = round(stand_info["ay"] * nat)

    out = {}
    sheet_imgs = []
    for mid, label, cx, py, top_rgb, bot_rgb in MAP_SPECS:
        k, entry, cropped = fetch_one_map(mid, label, cx, py, top_rgb, bot_rgb)
        if entry and cropped:
            out[k] = entry
            ann = cropped.convert("RGBA")
            draw = ImageDraw.Draw(ann)
            gy = entry["gy"]
            # Bright red ground line
            draw.line([(0, gy), (ann.width, gy)], fill=(255, 40, 40, 220), width=1)
            # Composite actual job1 character sprite standing directly on (190, gy)
            if sample_sprite is not None:
                ann.alpha_composite(sample_sprite, (190 - sample_ax, gy - sample_ay + 1))
            else:
                draw.rectangle([168, gy - 72, 212, gy], outline=(0, 255, 255), width=2)
            # Label banner
            draw.rectangle([6, 6, 265, 28], fill=(0, 0, 0, 220))
            draw.text((12, 10), f"{mid} {label} gy={gy}", fill=(255, 230, 120))
            sheet_imgs.append(ann.convert("RGB").resize((420, 150), Image.Resampling.LANCZOS))
    if sheet_imgs:
        cols, rows = 3, 3
        contact = Image.new("RGB", (420 * cols, 150 * rows), (15, 23, 42))
        for idx, tile in enumerate(sheet_imgs[:9]):
            r, c = divmod(idx, cols)
            contact.paste(tile, (c * 420, r * 150))
        check_path = BASE_DIR / "build" / "maps_check.png"
        contact.save(check_path, format="PNG")
        print(f"  -> Contact sheet saved: {check_path}")
    print(f"  -> Maps loaded: {len(out)}/{len(MAP_SPECS)}")
    return out


NPC_IDS = [1052001, 2020011, 2081400]
STAR_IDS = [2070000, 2070001, 2070002, 2070010, 2070003, 2070004, 2070005, 2070006, 2070007, 2070016, 2070018]
ITEM_IDS = [
    # Beginner Weapons
    1302000, 1312004,
    # Claws (147xxxx)
    1472000, 1472007, 1472030, 1472032, 1472021, 1472055,
    1472029, 1472031, 1472033, 1472053, 1472052,
    # Hats, Overalls, Capes, Gloves
    1002109, 1002026, 1002357,
    1050100, 1050018, 1050064, 1050092,
    1102041, 1102084, 1082149,
    # Throwing Stars (0207xxxx)
    2070000, 2070001, 2070002, 2070010, 2070003, 2070004,
    2070005, 2070006, 2070007, 2070016, 2070018,
    # Potions & Etc
    2000003, 2000005, 2000006,
]


def fetch_star_bullets() -> dict:
    print("[7b/11] Fetching real spinning throwing star bullet sprites...")
    out = {}
    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = {
            ex.submit(fetch_wz_anim_sheet, f"Item/Consume/0207.img/0{sid}/bullet", 48, 4, 72): str(sid)
            for sid in STAR_IDS
        }
        for fut in as_completed(futs):
            sid = futs[fut]
            sheet = fut.result()
            if sheet:
                out[sid] = sheet
    print(f"  -> Star bullets loaded: {len(out)}/{len(STAR_IDS)}")
    return out


def fetch_npcs_and_items() -> tuple[dict, dict]:
    print("[7/11] Fetching NPC portraits & classic item icons...")
    npcs = {}
    items = {}
    with ThreadPoolExecutor(max_workers=8) as ex:
        nfuts = {ex.submit(http_get, f"{API_BASE}/npc/{nid}/render/stand"): nid for nid in NPC_IDS}
        ifuts = {ex.submit(http_get, f"{API_BASE}/item/{iid}/icon"): iid for iid in ITEM_IDS}
        for fut in as_completed(nfuts):
            nid = nfuts[fut]
            raw = fut.result()
            if raw:
                try:
                    im = Image.open(io.BytesIO(raw)).convert("RGBA")
                    npcs[str(nid)] = img_to_uri(im, "PNG")
                except Exception:
                    pass
        for fut in as_completed(ifuts):
            iid = ifuts[fut]
            raw = fut.result()
            if raw:
                try:
                    im = Image.open(io.BytesIO(raw)).convert("RGBA")
                    items[str(iid)] = img_to_uri(im, "PNG")
                except Exception:
                    pass
    print(f"  -> NPCs: {len(npcs)}/{len(NPC_IDS)}, Items: {len(items)}/{len(ITEM_IDS)}")
    return npcs, items


# Exact 1:1 GMS v62 backgroundMusic tracks matched to each hunting ground
BGM_SPECS = [
    ("henesys_hg", [("Bgm01/CavaBien", "Cava Bien (헤네시스 사냥터)")]),
    ("ant_tunnel", [("Bgm01/AncientMove", "Ancient Move (개미굴)")]),
    ("wild_boar", [("Bgm00/Nightmare", "Nightmare (와일드보어의 땅)")]),
    ("lost_time", [("Bgm07/WhereverYouAre", "Wherever You Are (잃어버린 시간)")]),
    ("ice_valley", [
        ("Bgm04/WarmRegard", "Warm Regard (얼음골짜기)"),
        ("Bgm03/SnowyVillage", "Snowy Village (엘나스)"),
    ]),
    ("dead_trees", [("Bgm05/WolfWood", "Wolf Wood (죽은 나무의 숲)")]),
    ("twisted_time", [("Bgm09/FairyTalediffvers", "Fairy Tale (뒤틀린 시간)")]),
    ("dragon_forest", [("Bgm14/DragonLoad", "Dragon Load (용의 숲)")]),
    ("dragon_nest", [("Bgm14/DragonNest", "Dragon Nest (남겨진 용의 둥지)")]),
    ("boss", [("Bgm06/FinalFight", "Final Fight (보스전)")]),
]


def fetch_bgm() -> dict:
    import subprocess
    import tempfile

    print("[8/10] Fetching & transcoding all 10 EXACT 2007 MapleStory BGMs...")
    out = {}
    for key, candidates in BGM_SPECS:
        for song_path, title in candidates:
            raw = http_get(f"{API_BASE}/music/{song_path}", retries=3, timeout=60)
            if not raw or len(raw) < 10000:
                continue
            try:
                with tempfile.NamedTemporaryFile(suffix=".mp3", delete=True) as fin, \
                     tempfile.NamedTemporaryFile(suffix=".mp3", delete=True) as fout:
                    fin.write(raw)
                    fin.flush()
                    cmd = [
                        "ffmpeg", "-y", "-loglevel", "error",
                        "-i", fin.name,
                        "-t", "20", "-vn",
                        "-ac", "1", "-ar", "22050", "-b:a", "20k",
                        "-af", "afade=t=in:st=0:d=0.5,afade=t=out:st=18.8:d=1.2",
                        fout.name,
                    ]
                    res = subprocess.run(cmd, check=False, timeout=45)
                    if res.returncode == 0:
                        mp3_bytes = Path(fout.name).read_bytes()
                        if len(mp3_bytes) > 5000:
                            out[key] = {
                                "title": title,
                                "b64": base64.b64encode(mp3_bytes).decode("ascii"),
                            }
                            print(f"  -> BGM {key}: {title} ({len(mp3_bytes)/1024:.1f} KB mp3)")
                            break
            except Exception as e:
                print(f"  -> BGM {key} transcode err ({song_path}): {e}")
        if key not in out:
            print(f"  -> WARN: BGM {key} unavailable")
    print(f"  -> BGM loaded: {len(out)}/{len(BGM_SPECS)}")
    return out


SFX_SPECS = [
    ("swordSwing", "Sound/Weapon.img/swordS/Attack", 0.6),
    ("axeSwing", "Sound/Weapon.img/mace/Attack", 0.6),
    ("s_0001000", "Sound/Skill.img/0001000/Use", 0.9),
    ("s_4001003", "Sound/Skill.img/4001003/Use", 1.8),
    ("s_4001344", "Sound/Skill.img/4001344/Use", 1.0),
    ("s_4101003", "Sound/Skill.img/4101003/Use", 1.8),
    ("s_4101004", "Sound/Skill.img/4101004/Use", 1.8),
    ("s_4101005", "Sound/Skill.img/4101005/use", 1.4),
    ("s_4111001", "Sound/Skill.img/4111001/Use", 1.8),
    ("s_4111002", "Sound/Skill.img/4111002/Use", 2.0),
    ("s_4111003", "Sound/Skill.img/4111003/Use", 1.6),
    ("s_4111005", "Sound/Skill.img/4111005/Use", 1.4),
    ("s_4111006", "Sound/Skill.img/4111006/Use", 1.2),
    ("s_4121000", "Sound/Skill.img/4121000/Use", 2.0),
    ("s_4121003", "Sound/Skill.img/4121003/Use", 1.6),
    ("s_4121003_hit", "Sound/Skill.img/4121003/Hit", 1.2),
    ("s_4121004", "Sound/Skill.img/4121004/Use", 1.8),
    ("s_4121007", "Sound/Skill.img/4121007/Use", 1.2),
    ("s_4121007_hit", "Sound/Skill.img/4121007/Hit", 1.0),
    ("levelUp", "Sound/Game.img/LevelUp", 2.6),
    ("jobUp", "Sound/Game.img/JobChanged", 2.6),
    ("meso", "Sound/Game.img/PickUpItem", 1.2),
    ("scrollOk", "Sound/Game.img/EnchantSuccess", 2.1),
    ("scrollFail", "Sound/Game.img/EnchantFailure", 2.3),
    ("mobHit", "Sound/Mob.img/1210102/Damage", 0.5),
    ("click", "Sound/UI.img/BtMouseClick", 0.4),
]


def fetch_one_sfx(key: str, wz_path: str, max_dur: float) -> tuple[str, str | None, str]:
    import subprocess
    import tempfile

    node = wz_node(wz_path)
    if not node or not isinstance(node.get("value"), str):
        return key, None, "missing WZ node"
    try:
        raw = base64.b64decode(node["value"])
    except Exception as e:
        return key, None, f"b64 err: {e}"

    sync_idx = None
    for i in range(min(180, len(raw) - 1)):
        if raw[i] == 0xFF and (raw[i + 1] & 0xE0) == 0xE0:
            sync_idx = i
            break
    if sync_idx is None:
        return key, None, "no MP3 sync header"
    mp3_bytes = raw[sync_idx:]

    try:
        with tempfile.NamedTemporaryFile(suffix=".mp3", delete=True) as fin, \
             tempfile.NamedTemporaryFile(suffix=".mp3", delete=True) as fout:
            fin.write(mp3_bytes)
            fin.flush()
            probe = subprocess.run(
                [
                    "ffprobe", "-v", "error",
                    "-show_entries", "format=duration",
                    "-of", "default=noprint_wrappers=1:nokey=1",
                    fin.name,
                ],
                capture_output=True, text=True, check=False, timeout=15,
            )
            dur = float((probe.stdout or "").strip() or "0")
            if probe.returncode != 0 or dur <= 0.05:
                return key, None, f"ffprobe failed rc={probe.returncode} dur={dur}"
            if dur <= max_dur:
                final_bytes = mp3_bytes
                tag = f"raw {dur:.2f}s"
            else:
                fade_start = max(0.05, max_dur - 0.22)
                cmd = [
                    "ffmpeg", "-y", "-loglevel", "error",
                    "-i", fin.name,
                    "-t", f"{max_dur:.2f}", "-vn",
                    "-ac", "1", "-ar", "22050", "-b:a", "24k",
                    "-af", f"afade=t=out:st={fade_start:.2f}:d=0.22",
                    fout.name,
                ]
                res = subprocess.run(cmd, check=False, timeout=20)
                if res.returncode != 0:
                    return key, None, f"ffmpeg trim rc={res.returncode}"
                final_bytes = Path(fout.name).read_bytes()
                tag = f"trim {dur:.2f}->{max_dur:.2f}s"
            return key, base64.b64encode(final_bytes).decode("ascii"), f"{tag} ({len(final_bytes)} B)"
    except Exception as e:
        return key, None, f"err: {e}"


def fetch_sfx() -> dict:
    print(f"[9/10] Fetching {len(SFX_SPECS)} real 2007 MapleStory WZ SFX...")
    out = {}
    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = {ex.submit(fetch_one_sfx, k, p, d): k for k, p, d in SFX_SPECS}
        for fut in as_completed(futs):
            k, b64, msg = fut.result()
            if b64:
                out[k] = b64
            else:
                print(f"  -> WARN SFX {k}: {msg}")
    ordered = {k: out[k] for k, _, _ in SFX_SPECS if k in out}
    total_b64 = sum(len(v) for v in ordered.values()) / 1024
    print(f"  -> SFX loaded: {len(ordered)}/{len(SFX_SPECS)} ({total_b64:.1f} KB b64)")
    return ordered


def fetch_ui_assets() -> dict:
    print("[10/10] Fetching 2007 StatusBar LevelNo pixel digits & EXP graduation...")
    level_no = {}
    for d in range(10):
        node = wz_node(f"UI/Basic.img/LevelNo/{d}")
        if node and isinstance(node.get("value"), str):
            img = decode_b64_img(node["value"])
            if img:
                level_no[str(d)] = img_to_uri(img, "PNG")
    out = {"levelNo": level_no}
    gnode = wz_node("UI/StatusBar.img/gauge/graduation")
    if gnode and isinstance(gnode.get("value"), str):
        gimg = decode_b64_img(gnode["value"])
        if gimg:
            out["expGrad"] = img_to_uri(gimg, "PNG")
    print(f"  -> UI LevelNo: {len(level_no)}/10, expGrad={'ok' if 'expGrad' in out else 'missing'}")
    return out


def extract_wz_mp3(wz_path: str) -> bytes:
    node = wz_node(wz_path)
    if not node or not isinstance(node.get("value"), str):
        raise RuntimeError(f"Missing WZ audio node: {wz_path}")
    raw = base64.b64decode(node["value"])
    for i in range(min(240, len(raw) - 1)):
        if raw[i] == 0xFF and (raw[i + 1] & 0xE0) == 0xE0:
            return raw[i:]
    raise RuntimeError(f"No MP3 sync header in {wz_path}")


def transcode_mp3(mp3_bytes: bytes, args: list[str], timeout: int = 60) -> bytes:
    import subprocess
    import tempfile

    with tempfile.NamedTemporaryFile(suffix=".mp3", delete=True) as fin, \
         tempfile.NamedTemporaryFile(suffix=".mp3", delete=True) as fout:
        fin.write(mp3_bytes)
        fin.flush()
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", fin.name, *args, fout.name]
        res = subprocess.run(cmd, check=False, timeout=timeout)
        if res.returncode != 0:
            raise RuntimeError(f"ffmpeg failed rc={res.returncode}: {cmd}")
        return Path(fout.name).read_bytes()


def fetch_logo_assets() -> tuple[dict, dict]:
    print("[11/12] Fetching original 2007 Wizet & Nexon logo assets...")

    def load_wz_frame(idx: int) -> tuple[int, Image.Image]:
        node = wz_node(f"UI/Logo.img/Wizet/{idx}")
        if not node or not isinstance(node.get("value"), str):
            raise RuntimeError(f"Missing Wizet frame {idx}")
        img = decode_b64_img(node["value"])
        if not img:
            raise RuntimeError(f"Failed to decode Wizet frame {idx}")
        return idx, img

    with ThreadPoolExecutor(max_workers=8) as ex:
        raw_frames = sorted(ex.map(load_wz_frame, range(62)), key=lambda item: item[0])

    crop_box = (28, 68, 548, 416)  # 520x348 from 550x420
    scale = 0.8
    fw, fh = round(520 * scale), round(348 * scale)  # 416x278
    cols = 8
    rows = (len(raw_frames) + cols - 1) // cols
    sheet = Image.new("RGB", (fw * cols, fh * rows), (255, 255, 255))
    for k, (_, img) in enumerate(raw_frames):
        bg = Image.new("RGBA", img.size, (255, 255, 255, 255))
        bg.alpha_composite(img)
        frame = bg.convert("RGB").crop(crop_box).resize((fw, fh), Image.Resampling.LANCZOS)
        sheet.paste(frame, ((k % cols) * fw, (k // cols) * fh))
    wz_buf = io.BytesIO()
    sheet.save(wz_buf, format="WEBP", quality=82, method=6)
    wz_b64 = base64.b64encode(wz_buf.getvalue()).decode("ascii")
    wizet_logo = {
        "src": f"data:image/webp;base64,{wz_b64}",
        "fw": fw,
        "fh": fh,
        "cols": cols,
        "frames": len(raw_frames),
        "delay": 80,
        "logoCx": 293.6,
        "logoCy": 196.0,
        "logoW": 228.8,
        "logoH": 158.4,
        "staticFrame": 30,
    }
    print(f"  -> Wizet sheet: {sheet.size}, {len(wz_buf.getvalue())/1024:.1f} KB WebP")

    nx_node = wz_node("UI/Logo.img/Nexon/0")
    if not nx_node or not isinstance(nx_node.get("value"), str):
        raise RuntimeError("Missing UI/Logo.img/Nexon/0")
    nx_img = decode_b64_img(nx_node["value"])
    if not nx_img:
        raise RuntimeError("Failed to decode Nexon logo")
    nx_bg = Image.new("RGBA", nx_img.size, (255, 255, 255, 255))
    nx_bg.alpha_composite(nx_img)
    nx_crop = nx_bg.convert("RGB").crop((236, 164, 564, 424))  # 328x260 from 800x600
    nx_buf = io.BytesIO()
    nx_crop.save(nx_buf, format="WEBP", lossless=True, method=6)
    nx_b64 = base64.b64encode(nx_buf.getvalue()).decode("ascii")
    nexon_logo = {
        "src": f"data:image/webp;base64,{nx_b64}",
        "w": nx_crop.width,
        "h": nx_crop.height,
    }
    print(f"  -> Nexon logo: {nx_crop.size}, {len(nx_buf.getvalue())/1024:.1f} KB lossless WebP")
    return wizet_logo, nexon_logo


def fetch_title_audio() -> tuple[str, str, dict]:
    print("[12/12] Fetching original 2007 WzLogo, NxLogo & Title BGM...")
    wz_raw = extract_wz_mp3("Sound/BgmUI.img/WzLogo")
    wz_bytes = transcode_mp3(
        wz_raw,
        ["-t", "5.4", "-vn", "-ac", "2", "-ar", "44100", "-b:a", "64k", "-af", "afade=t=out:st=4.95:d=0.45"],
    )
    print(f"  -> sfx.wzLogo: {len(wz_bytes)/1024:.1f} KB mp3")

    nx_bytes = extract_wz_mp3("Sound/BgmUI.img/NxLogo")
    print(f"  -> sfx.nxLogo: {len(nx_bytes)/1024:.1f} KB mp3 (raw)")

    title_raw = extract_wz_mp3("Sound/BgmUI.img/Title")
    title_bytes = transcode_mp3(
        title_raw,
        ["-t", "79.2", "-vn", "-ac", "2", "-ar", "22050", "-b:a", "48k", "-af", "afade=t=in:st=0:d=0.05,afade=t=out:st=78.0:d=1.2"],
    )
    print(f"  -> bgm.title: {len(title_bytes)/1024:.1f} KB mp3")
    title_entry = {
        "title": "Title (메이플스토리 오리지널 타이틀)",
        "b64": base64.b64encode(title_bytes).decode("ascii"),
    }
    return (
        base64.b64encode(wz_bytes).decode("ascii"),
        base64.b64encode(nx_bytes).decode("ascii"),
        title_entry,
    )


def patch_title_bundle():
    t0 = time.time()
    index_path = BASE_DIR / "index.html"
    if not index_path.exists():
        raise SystemExit("index.html not found; cannot patch existing bundle.")
    text = index_path.read_text(encoding="utf-8")
    marker = "<script>window.__MAPLE_ASSETS__="
    raw_json = text.split(marker, 1)[1].split(";</script>", 1)[0]
    bundle = json.loads(raw_json)

    wizet_logo, nexon_logo = fetch_logo_assets()
    wz_b64, nx_b64, title_entry = fetch_title_audio()

    bundle.setdefault("ui", {})["wizetLogo"] = wizet_logo
    bundle["ui"]["nexonLogo"] = nexon_logo
    bundle.setdefault("sfx", {})["wzLogo"] = wz_b64
    bundle["sfx"]["nxLogo"] = nx_b64
    # Keep existing keys (notably "henesys_hg") first in bgm dict order.
    bgm = bundle.setdefault("bgm", {})
    bgm["title"] = title_entry

    payload = json.dumps(bundle, separators=(",", ":"))
    OUT_PATH.write_text(payload, encoding="utf-8")
    size_mb = len(payload.encode("utf-8")) / (1024 * 1024)
    print(f"\nPATCHED in {time.time() - t0:.1f}s -> {OUT_PATH} ({size_mb:.2f} MB)")


def main():
    if "--patch-title" in sys.argv[1:]:
        patch_title_bundle()
        return
    t0 = time.time()
    bundle = {
        "damage": fetch_damage_skin(),
        "effects": fetch_effects(),
        "skills": fetch_skills(),
        "char": fetch_characters(),
        "mobs": fetch_mobs(),
    }
    bundle["maps"] = fetch_maps(bundle["char"])
    npcs, items = fetch_npcs_and_items()
    bundle["npcs"] = npcs
    bundle["items"] = items
    bundle["stars"] = fetch_star_bullets()
    bundle["bgm"] = fetch_bgm()
    bundle["sfx"] = fetch_sfx()
    bundle["ui"] = fetch_ui_assets()
    wizet_logo, nexon_logo = fetch_logo_assets()
    wz_b64, nx_b64, title_entry = fetch_title_audio()
    bundle["ui"]["wizetLogo"] = wizet_logo
    bundle["ui"]["nexonLogo"] = nexon_logo
    bundle["sfx"]["wzLogo"] = wz_b64
    bundle["sfx"]["nxLogo"] = nx_b64
    bundle["bgm"]["title"] = title_entry

    payload = json.dumps(bundle, separators=(",", ":"))
    OUT_PATH.write_text(payload, encoding="utf-8")
    size_mb = len(payload.encode("utf-8")) / (1024 * 1024)
    print(f"\nDONE in {time.time() - t0:.1f}s -> {OUT_PATH} ({size_mb:.2f} MB)")
    for k, v in bundle.items():
        print(f"   {k}: {len(json.dumps(v))/1024:.1f} KB")


if __name__ == "__main__":
    main()
