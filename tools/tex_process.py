"""Gemini 產的無縫 albedo → 遊戲用 PBR 組（albedo / normal / arm）。
用法：python3 tools/tex_process.py <解壓後的 textures 資料夾> public/textures
法線由亮度當高度圖（Sobel，環繞取樣保持無縫）；粗糙度由亮度與參數推算；AO 由模糊高度差推算。
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter

# 名稱: (法線強度, 粗糙度基準, 粗糙度隨暗部增加量, 金屬度)
P = {
    'wall_tile_teal': (2.5, 0.38, 0.5, 0), 'wall_tile_white': (2.5, 0.32, 0.5, 0),
    'wall_paint_green': (3.0, 0.78, 0.2, 0), 'wall_paint_cream': (3.0, 0.8, 0.18, 0), 'wall_paint_blue': (3.0, 0.78, 0.2, 0),
    'wall_concrete_raw': (2.2, 0.88, 0.1, 0),
    'floor_tile_ward': (2.0, 0.55, 0.35, 0), 'floor_checker': (1.6, 0.5, 0.35, 0), 'floor_hex_bath': (2.5, 0.42, 0.45, 0),
    'floor_terrazzo': (1.4, 0.45, 0.35, 0), 'floor_concrete_garage': (2.0, 0.75, 0.2, 0),
    'ceiling_tile': (2.8, 0.92, 0.05, 0), 'metal_white_rust': (3.0, 0.6, 0.35, 0), 'metal_rust': (3.5, 0.82, 0.15, 0),
    'wood_door_paint': (3.0, 0.75, 0.2, 0), 'fabric_stained': (1.5, 0.95, 0.0, 0),
}

def roll_sobel(h):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 2 + (np.roll(np.roll(h, -1, 1), 1, 0) - np.roll(np.roll(h, 1, 1), 1, 0)) + (np.roll(np.roll(h, -1, 1), -1, 0) - np.roll(np.roll(h, 1, 1), -1, 0))
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 2 + (np.roll(np.roll(h, -1, 0), 1, 1) - np.roll(np.roll(h, 1, 0), 1, 1)) + (np.roll(np.roll(h, -1, 0), -1, 1) - np.roll(np.roll(h, 1, 0), -1, 1))
    return dx / 8, dy / 8

def wrap_blur(img, r):
    w, h = img.size
    big = Image.new(img.mode, (w * 3, h * 3))
    for i in range(3):
        for j in range(3): big.paste(img, (i * w, j * h))
    return big.filter(ImageFilter.GaussianBlur(r)).crop((w, h, 2 * w, 2 * h))

def process(src, out_root, name):
    s, r0, rk, met = P[name]
    a = Image.open(src).convert('RGB').resize((1024, 1024), Image.LANCZOS)
    lum = np.asarray(a.convert('L'), dtype=np.float32) / 255
    # 高度：細節（原亮度）＋大形（模糊）混合
    low = np.asarray(wrap_blur(a.convert('L'), 6), dtype=np.float32) / 255
    h = lum * 0.6 + low * 0.4
    dx, dy = roll_sobel(h)
    n = np.stack([-dx * s * 10, dy * s * 10, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    nrm = Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8))
    big = np.asarray(wrap_blur(a.convert('L'), 18), dtype=np.float32) / 255
    ao = np.clip(1 - np.maximum(0, big - h) * 3.0, 0.35, 1)
    rough = np.clip(r0 + rk * (1 - lum) + (lum - low) * -0.3, 0.05, 1)
    arm = Image.fromarray((np.stack([ao, rough, np.full_like(h, met)], -1) * 255).astype(np.uint8))
    d = os.path.join(out_root, name); os.makedirs(d, exist_ok=True)
    for res, size in (('2k', 1024), ('1k', 512)):
        for kind, im in (('albedo', a), ('normal', nrm), ('arm', arm)):
            im.resize((size, size), Image.LANCZOS).save(os.path.join(d, f'{res}_{kind}.jpg'), quality=86 if kind != 'normal' else 92)
    print('ok', name)

if __name__ == '__main__':
    src_dir, out = sys.argv[1], sys.argv[2]
    for f in sorted(os.listdir(src_dir)):
        nm = os.path.splitext(f)[0]
        if nm in P: process(os.path.join(src_dir, f), out, nm)
