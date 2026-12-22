"""Gemini 產的靈體圖 → 遊戲用貼圖（public/haunts/）。
用法：python3 tools/haunt_art.py <解壓後的資料夾（內有 glow/ cut/ tex/）> public/haunts
- glow/*.png：黑底發光 → 亮度轉透明（顏色除以 alpha 還原），裁掉空白邊、縮到指定大小
- cut/*.png：綠幕 → 色鍵去背＋去綠邊，裁邊、縮圖
- tex/*.jpg：縮圖存 JPEG
"""
import sys, os
import numpy as np
from PIL import Image

SIZE = {  # 輸出最長邊
    'figure_stand': 512, 'figure_walk': 512, 'figure_blur': 384, 'wisp_a': 256, 'wisp_b': 256,
    'candle_flame': 128, 'smoke': 256, 'apparition_a': 768, 'apparition_b': 768, 'crawler': 512,
    'bride_figure_stand': 512, 'bride_figure_walk': 512, 'bride_figure_blur': 384, 'red_veil': 256,
    'bride_a': 768, 'bride_b': 768, 'bride_crawler': 512, 'bride_hanging': 768, 'bride_bed_a': 768, 'bride_bed_b': 768,
    'bride_mirror': 384, 'burnt_guest': 512, 'handprints': 512, 'red_shoes': 384,
    'fabric_red': 512, 'tub_hair': 512, 'wedding_photo': 256,
    'fabric_quilt': 512, 'fabric_gown': 512, 'fabric_sheet': 512, 'fabric_curtain': 512, 'memorial_photo': 256,
}


def fit(im, name, pad=6):
    # 裁到主體再補回原圖比例（遊戲裡的面片比例固定：人形 1:2、鬼火 1:1），主體置中、貼齊上下
    ar = im.width / im.height
    a = np.asarray(im)[:, :, 3]
    ys, xs = np.nonzero(a > 10)
    if len(xs):
        x0, x1, y0, y1 = xs.min() - pad, xs.max() + pad, ys.min() - pad, ys.max() + pad
        w, h = x1 - x0, y1 - y0
        if w / h < ar: w2 = h * ar; x0 -= (w2 - w) / 2; x1 = x0 + w2
        else: h2 = w / ar; y0 -= (h2 - h) / 2; y1 = y0 + h2
        im = im.crop((round(x0), round(y0), round(x1), round(y1)))  # 超出原圖的部分是透明
    s = SIZE.get(name, 512) / max(im.size)
    if s < 1: im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    return im


def glow(path):
    rgb = np.asarray(Image.open(path).convert('RGB')).astype(np.float32) / 255
    floor = np.percentile(rgb.max(2), 2)  # 黑底不一定是純 0
    a = np.clip((rgb.max(2) - floor - 0.02) / (1 - floor - 0.02), 0, 1)
    col = np.clip(rgb / np.maximum(a[..., None], 1e-3), 0, 1)
    out = np.dstack([col, a]) * 255
    return Image.fromarray(out.astype(np.uint8), 'RGBA')


def chroma(path):
    rgb = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    green = g - np.maximum(r, b)  # 越綠越大
    a = np.clip(1 - (green - 25) / 70, 0, 1)
    # 去綠溢色：綠色不超過紅藍較大者
    rgb[..., 1] = np.minimum(g, np.maximum(r, b) + 6)
    out = np.dstack([rgb, a * 255])
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')


def main(src, dst):
    os.makedirs(dst, exist_ok=True)
    done = []
    for root, _, files in os.walk(src):
        for f in sorted(files):
            if f.startswith('.'): continue
            p, name = os.path.join(root, f), os.path.splitext(f)[0]
            kind = os.path.basename(root)
            if kind == 'glow': im = fit(glow(p), name); im.save(os.path.join(dst, name + '.png'), optimize=True)
            elif kind == 'cut': im = fit(chroma(p), name); im.save(os.path.join(dst, name + '.png'), optimize=True)
            elif kind == 'tex':
                im = Image.open(p).convert('RGB'); s = SIZE.get(name, 512) / max(im.size)
                if s < 1: im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
                im.save(os.path.join(dst, name + '.jpg'), quality=84)
            else: continue
            done.append(f'{kind}/{name} {im.size}')
    print('\n'.join(done)); print(len(done), 'files')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
