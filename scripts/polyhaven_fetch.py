#!/usr/bin/env python3
"""從 Poly Haven（全部 CC0）搜尋與下載 HDRI、PBR 材質、模型。

純 Python 標準庫。需要能連到 api.polyhaven.com 與 dl.polyhaven.org
（雲端沙箱通常被擋，請在使用者電腦上執行，或請使用者手動下載）。

用法:
  python3 polyhaven_fetch.py search hdris --category outdoor --limit 15
  python3 polyhaven_fetch.py search textures --category wood
  python3 polyhaven_fetch.py get kloofendal_48d_partly_cloudy_puresky --res 1k --out public/hdri
  python3 polyhaven_fetch.py get rocky_terrain_02 --res 1k --out public/textures
  python3 polyhaven_fetch.py get <model_id> --res 1k --out public/models    # 下載 glTF + 貼圖

HDRI 預設下載 .hdr（three.js RGBELoader / HDRLoader 可讀）；手機建議 1k，桌機 2k。
材質預設下載 three.js MeshStandardMaterial 需要的 Diffuse / nor_gl / arm（AO-Rough-Metal）。
每次下載都會在 --out 的 CREDITS.md 追加一行出處。
"""
import json
import os
import sys
import urllib.parse
import urllib.request

API = "https://api.polyhaven.com"
UA = {"User-Agent": "web3d-pipeline-skill/1.0 (asset fetch for personal projects)"}
TYPE_NAMES = {0: "hdris", 1: "textures", 2: "models"}
# three.js 用得到的材質貼圖（Poly Haven 檔案鍵名）
TEXTURE_MAPS = ["Diffuse", "nor_gl", "arm"]


def get_json(path):
    req = urllib.request.Request(API + path, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def download(url, dest):
    os.makedirs(os.path.dirname(dest) or ".", exist_ok=True)
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r, open(dest, "wb") as f:
        while True:
            chunk = r.read(1 << 16)
            if not chunk:
                break
            f.write(chunk)
    print(f"  ↓ {os.path.relpath(dest)}  ({os.path.getsize(dest) / 1e6:.2f} MB)")
    return dest


def pick_res(by_res, want):
    if want in by_res:
        return want
    order = ["1k", "2k", "4k", "8k", "16k"]
    avail = [r for r in order if r in by_res] or list(by_res)
    print(f"  （沒有 {want}，改用 {avail[0]}）")
    return avail[0]


def plan_downloads(asset_id, asset_type, files, res, fmt=None):
    """Return [(url, relative_path)] — 與網路無關，方便測試。"""
    out = []
    if asset_type == "hdris":
        r = pick_res(files["hdri"], res)
        f = fmt or "hdr"
        out.append((files["hdri"][r][f]["url"], f"{asset_id}_{r}.{f}"))
    elif asset_type == "textures":
        for key in TEXTURE_MAPS:
            if key not in files:
                continue
            r = pick_res(files[key], res)
            f = fmt or ("jpg" if "jpg" in files[key][r] else next(iter(files[key][r])))
            out.append((files[key][r][f]["url"], f"{asset_id}/{asset_id}_{key}_{r}.{f}"))
    else:  # models → glTF 包含 .bin 與貼圖
        r = pick_res(files["gltf"], res)
        g = files["gltf"][r]["gltf"]
        out.append((g["url"], f"{asset_id}/{os.path.basename(urllib.parse.urlparse(g['url']).path)}"))
        for rel, entry in g.get("include", {}).items():
            out.append((entry["url"], f"{asset_id}/{rel}"))
    return out


def cmd_search(args):
    t = args[0] if args else "hdris"
    q = {"t": t}
    if "--category" in args:
        q["c"] = args[args.index("--category") + 1]
    limit = int(args[args.index("--limit") + 1]) if "--limit" in args else 20
    data = get_json("/assets?" + urllib.parse.urlencode(q))
    items = sorted(data.items(), key=lambda kv: -kv[1].get("download_count", 0))[:limit]
    for aid, info in items:
        cats = ",".join(info.get("categories", [])[:4])
        print(f"{aid:45s} {info.get('name', '')[:30]:30s} [{cats}]")
    print(f"\n共 {len(data)} 筆，顯示下載數前 {len(items)} 筆。預覽：https://polyhaven.com/a/<id>")


def cmd_get(args):
    aid = args[0]
    res = args[args.index("--res") + 1] if "--res" in args else "1k"
    out = args[args.index("--out") + 1] if "--out" in args else "."
    fmt = args[args.index("--format") + 1] if "--format" in args else None
    info = get_json(f"/info/{aid}")
    atype = TYPE_NAMES.get(info.get("type"), "textures")
    files = get_json(f"/files/{aid}")
    print(f"{info.get('name', aid)}  ({atype})")
    saved = [download(url, os.path.join(out, rel)) for url, rel in plan_downloads(aid, atype, files, res, fmt)]
    authors = ", ".join(info.get("authors", {}).keys())
    with open(os.path.join(out, "CREDITS.md"), "a", encoding="utf-8") as f:
        f.write(f"- {info.get('name', aid)} — Poly Haven, CC0, by {authors} — https://polyhaven.com/a/{aid}\n")
    print(json.dumps({"id": aid, "type": atype, "files": [os.path.relpath(p, out) for p in saved]}, ensure_ascii=False))


def main():
    if len(sys.argv) < 2 or sys.argv[1] not in ("search", "get"):
        raise SystemExit(__doc__)
    {"search": cmd_search, "get": cmd_get}[sys.argv[1]](sys.argv[2:])


if __name__ == "__main__":
    main()
