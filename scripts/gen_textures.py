# 程序生成 PBR 貼圖（以 Poly Haven 貼圖當髒污來源）：
#   checker_vinyl：黑白棋盤格塑膠地磚（30cm，含溝縫、缺角、積水低粗糙度區）
#   ceiling_tiles：60cm 礦纖天花板＋金屬 T 型骨架（水漬、缺板）
# 輸出 public/textures/<name>/{2k,1k}_{albedo,normal,arm}.jpg（arm：R=AO G=Roughness B=Metal）
import numpy as np, os, sys
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'textures')
rng = np.random.default_rng(7)
S = 2048

def load(name, kind, size=S):
    im = Image.open(os.path.join(ROOT, name, f'2k_{kind}.jpg')).convert('RGB').resize((size, size), Image.LANCZOS)
    return np.asarray(im).astype(np.float32) / 255

def noise(size, scale, octaves=4):
    out = np.zeros((size, size), np.float32); amp = 1; tot = 0
    for o in range(octaves):
        n = max(2, int(size / scale * 2 ** o))
        small = rng.random((n, n)).astype(np.float32)
        big = np.asarray(Image.fromarray((small * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)).astype(np.float32) / 255
        out += big * amp; tot += amp; amp *= 0.5
    return out / tot

def height_to_normal(h, strength):
    gy, gx = np.gradient(h)
    n = np.dstack([-gx * strength, gy * strength, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5

def save(name, alb, nrm, arm):
    d = os.path.join(ROOT, name); os.makedirs(d, exist_ok=True)
    for res, tag in ((2048, '2k'), (1024, '1k')):
        for arr, kind in ((alb, 'albedo'), (nrm, 'normal'), (arm, 'arm')):
            im = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8))
            if res != S: im = im.resize((res, res), Image.LANCZOS)
            im.save(os.path.join(d, f'{tag}_{kind}.jpg'), quality=88)
    print('saved', name)

def checker():
    N = 8; T = S // N  # 8×8 塊 = 一次重複 2.4m
    y, x = np.mgrid[0:S, 0:S]
    ti, tj = x // T, y // T
    black = ((ti + tj) % 2).astype(bool)
    lu, lv = (x % T) / T, (y % T) / T
    edge = np.minimum(np.minimum(lu, 1 - lu), np.minimum(lv, 1 - lv)) * T  # 距溝縫像素
    grout = np.clip(1 - edge / 3.0, 0, 1)
    # 每塊色差
    var = rng.normal(0, 0.035, (N, N)).astype(np.float32)[tj, ti]
    white_c = np.array([0.66, 0.66, 0.60], np.float32); black_c = np.array([0.055, 0.06, 0.06], np.float32)
    base = np.where(black[..., None], black_c, white_c) + var[..., None]
    dirt_src = load('concrete_floor_worn_001', 'albedo').mean(axis=2)
    dirt = np.clip((dirt_src - dirt_src.mean()) * 1.6 + 0.5, 0, 1)
    grime = noise(S, 300) * 0.6 + noise(S, 60) * 0.4
    g = np.clip(grime * 1.4 - 0.35, 0, 1)
    alb = base * (0.72 + 0.5 * dirt[..., None]) * (1 - 0.45 * g[..., None])
    alb = alb * (1 - 0.6 * grout[..., None]) + np.array([0.08, 0.075, 0.065]) * 0.6 * grout[..., None]
    # 白磚泛黃、黑磚磨白
    alb = np.where(black[..., None], alb + 0.05 * dirt[..., None], alb * np.array([1.0, 0.97, 0.88]))
    # 缺角：少數磚塊露出水泥
    conc = load('concrete_floor_worn_001', 'albedo') * 0.55
    holes = noise(S, 120) > 0.76
    alb = np.where(holes[..., None], conc, alb)
    # 粗糙度：整體偏亮滑（濕），積水處更低
    wet = np.clip((noise(S, 500, 3) - 0.48) * 4, 0, 1)
    rough = 0.42 + 0.25 * g - 0.3 * wet + 0.35 * grout
    rough = np.where(holes, 0.85, np.clip(rough, 0.06, 1))
    h = -grout * 1.0 + (dirt - 0.5) * 0.15 - holes * 0.6
    h = np.asarray(Image.fromarray(((h - h.min()) / (np.ptp(h) + 1e-6) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
    nrm = height_to_normal(h, 6)
    ao = 1 - 0.35 * grout - 0.25 * holes
    arm = np.dstack([ao, rough, np.zeros_like(rough)])
    save('checker_vinyl', alb, nrm, arm)

def ceiling():
    N = 5; T = S / N  # 5×5 塊 = 一次重複 3m（60cm 天花板）
    y, x = np.mgrid[0:S, 0:S]
    ti, tj = (x * N // S), (y * N // S)
    lu, lv = (x * N / S) % 1, (y * N / S) % 1
    edge = np.minimum(np.minimum(lu, 1 - lu), np.minimum(lv, 1 - lv)) * T
    bar = edge < 7  # T 型骨架
    bevel = np.clip(1 - (edge - 7) / 10, 0, 1) * (~bar)
    plaster = load('white_plaster_rough_01', 'albedo').mean(axis=2)
    pin = noise(S, 6, 2)  # 礦纖小孔
    tile = 0.62 + 0.25 * (plaster - plaster.mean()) - 0.12 * (pin > 0.62)
    var = rng.normal(0, 0.04, (N, N)).astype(np.float32)[tj, ti]
    tile = tile + var
    stain = np.clip((noise(S, 420, 4) - 0.5) * 3.2, 0, 1)
    ring = np.clip(1 - np.abs(noise(S, 420, 4) - 0.62) * 25, 0, 1) * 0.5
    missing = rng.random((N, N)) < 0.09
    miss = missing[tj, ti]
    alb_g = tile * (1 - 0.55 * stain) - ring * 0.25
    alb = np.dstack([alb_g * 1.0, alb_g * 0.98, alb_g * 0.9])
    alb = alb * np.array([1.0, 0.93, 0.78]) ** (stain[..., None] * 2)  # 黃褐水漬
    alb = alb * (1 - 0.3 * bevel[..., None])
    metal = np.array([0.42, 0.42, 0.40])
    alb = np.where(bar[..., None], metal * (0.8 + 0.2 * plaster[..., None]), alb)
    alb = np.where(miss[..., None] & ~bar[..., None], np.array([0.02, 0.02, 0.02]), alb)
    rough = np.where(bar, 0.45, 0.95)
    met = np.where(bar, 0.7, 0.0)
    h = -bevel * 0.6 + bar * 0.3 - (pin > 0.62) * 0.08 - miss * 1.0 * (~bar)
    h = np.asarray(Image.fromarray(((h - h.min()) / (np.ptp(h) + 1e-6) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0))).astype(np.float32) / 255
    nrm = height_to_normal(h, 5)
    ao = 1 - 0.4 * bevel - 0.8 * miss * (~bar)
    arm = np.dstack([ao, rough, met])
    save('ceiling_tiles', alb, nrm, arm)

if 'ceil' not in sys.argv[1:2] or True: pass
def teal():
    # 牆裙：把 peeling_painted_wall 的鮭紅漆改成墨綠藍漆，裂縫與剝落處保留
    a = load('peeling_painted_wall', 'albedo')
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    paint = np.clip((r - (g + b) / 2) * 5 - 0.2, 0, 1)  # 紅漆遮罩
    lum = a.mean(axis=2)
    tealc = np.array([0.16, 0.27, 0.25], np.float32)
    rec = tealc * (lum[..., None] / max(lum[paint > 0.5].mean(), 1e-3))
    plaster = np.dstack([lum * 0.95, lum * 0.97, lum * 0.92])
    alb = rec * paint[..., None] + plaster * (1 - paint[..., None])
    grime = np.clip((noise(S, 260) - 0.45) * 2.2, 0, 1)
    alb = alb * (1 - 0.4 * grime[..., None])
    nrm = load('peeling_painted_wall', 'normal'); arm = load('peeling_painted_wall', 'arm')
    arm[..., 1] = np.clip(arm[..., 1] * 0.8 - 0.1 * paint, 0.2, 1)  # 油漆略亮
    save('peeling_paint_teal', alb, nrm, arm)

def mold():
    # 上半牆：淡灰綠灰泥＋由上往下的黑色黴斑水痕（垂直拉長的噪聲）＋零星剝落
    base = load('white_plaster_rough_01', 'albedo')
    lum = base.mean(axis=2)
    tint = np.array([0.74, 0.77, 0.70], np.float32)
    alb = tint * (0.85 + 0.3 * (lum[..., None] - lum.mean()))
    # 個別水痕：隨機起點往下流、越往下越淡、寬度與濃度不一（可無縫重複）
    st = np.zeros((S, S), np.float32)
    for _ in range(70):
        x0 = rng.integers(0, S); y0 = rng.integers(0, S); L = int(rng.uniform(0.15, 0.7) * S)
        wdt = rng.uniform(2, 16); a0 = rng.uniform(0.25, 0.9)
        ys = np.arange(L)
        xs = x0 + np.cumsum(rng.normal(0, 0.35, L))
        fade = (1 - ys / L) ** 1.5 * a0
        for k in range(0, L, 2):
            yy = (y0 + k) % S; xc = xs[k]
            xr = np.arange(int(xc - wdt * 2), int(xc + wdt * 2) + 1)
            v = np.exp(-((xr - xc) / wdt) ** 2) * fade[k]
            st[yy, xr % S] = np.maximum(st[yy, xr % S], v)
            st[(yy + 1) % S, xr % S] = np.maximum(st[(yy + 1) % S, xr % S], v)
    st = np.asarray(Image.fromarray((st * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32) / 255
    st = st * (0.6 + 0.8 * noise(S, 60, 3))
    blot = np.clip((noise(S, 220, 5) - 0.64) * 3.5, 0, 1)  # 黴斑團
    speck = (noise(S, 8, 2) > 0.7) * blot * 0.6
    dark = np.clip(st * 0.75 + blot * 0.65 + speck, 0, 0.92)
    moldc = np.array([0.06, 0.07, 0.05], np.float32)
    alb = alb * (1 - dark[..., None]) + moldc * dark[..., None]
    alb = alb * (1 - 0.18 * np.clip((noise(S, 400, 3) - 0.5) * 3, 0, 1))[..., None] * np.array([1.0, 0.98, 0.9])  # 黃褐水漬
    # 剝落：沿用 worn_plaster_wall 的剝落遮罩
    w = load('worn_plaster_wall', 'albedo').mean(axis=2)
    peel = np.clip((w.mean() - w) * 6 - 0.4, 0, 1) * np.clip((noise(S, 300, 3) - 0.55) * 5, 0, 1)
    alb = alb * (1 - peel[..., None]) + np.array([0.46, 0.43, 0.38]) * peel[..., None]
    h = lum * 0.3 - peel * 0.5 + dark * 0.05
    nrm = height_to_normal(np.asarray(Image.fromarray((np.clip(h - h.min(), 0, 1) / (np.ptp(h) + 1e-6) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))).astype(np.float32) / 255, 4)
    arm = np.dstack([1 - 0.3 * dark, 0.88 - 0.25 * st, np.zeros_like(lum)])
    save('mold_plaster', alb, nrm, arm)

if len(sys.argv) < 2 or 'mold' in sys.argv: mold()
if len(sys.argv) < 2 or 'teal' in sys.argv: teal()
if len(sys.argv) < 2 or 'checker' in sys.argv: checker()
if len(sys.argv) < 2 or 'ceiling' in sys.argv: ceiling()
