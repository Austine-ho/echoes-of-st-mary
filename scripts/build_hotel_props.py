# 飯店自製模型（Poly Haven 沒有的）：鑄鐵浴缸、馬桶、立柱洗手台、宴會椅、宴會圓桌（桌巾用布料模擬）、行李推車
# 用法：blender -b -P scripts/build_hotel_props.py -- assets_src/own [只做某一個]
# 座標用 three.js 的（x 右、y 上、z 前），最後轉成 Blender。材質只放名字 G_xxx，遊戲載入時換成現有的 PBR 材質
import bpy, math, sys, os
from mathutils import Vector
args = sys.argv[sys.argv.index('--') + 1:]
OUT, ONLY = args[0], (args[1] if len(args) > 1 else None)
B = lambda p: (p[0], -p[2], p[1])
TAU = math.tau

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name):
    m = bpy.data.materials.get(name)
    if not m: # 每種材質給不同底色：gltf-transform 會把屬性一樣的材質合併成一個
        m = bpy.data.materials.new(name); m.use_nodes = True; k = sum(ord(c) * (i + 7) for i, c in enumerate(name))
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (k % 97 / 97, k % 53 / 53, k % 31 / 31, 1)
    return m
def obj(name, verts, faces, uvs, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([B(v) for v in verts], [], faces); me.update()
    uv = me.uv_layers.new(name='UVMap')
    for l in me.loops: uv.data[l.index].uv = uvs[l.vertex_index]
    me.materials.append(mat(m))
    for p in me.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    o.select_set(False)
    return o
def ring(cx, y, cz, a, bf, bb=None, n=2.0, seg=40):
    """超橢圓環：a＝半寬、bf＝往前半長、bb＝往後半長、n＝方正程度"""
    bb = bf if bb is None else bb; out = []
    for i in range(seg):
        t = i / seg * TAU; c, s = math.cos(t), math.sin(t)
        x = math.copysign(abs(c) ** (2 / n), c) * a; z = math.copysign(abs(s) ** (2 / n), s) * (bf if s > 0 else bb)
        out.append((cx + x, y, cz + z))
    return out
def smooth_rings(rs, sub=3):
    """環與環之間用 Catmull-Rom 補細，剖面才會是曲線"""
    out = []
    for i in range(len(rs) - 1):
        p0, p1, p2, p3 = rs[max(0, i - 1)], rs[i], rs[i + 1], rs[min(len(rs) - 1, i + 2)]
        for k in range(sub):
            t = k / sub; r = []
            for a, b, c, d in zip(p0, p1, p2, p3):
                r.append(tuple(0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in range(3)))
            out.append(r)
    out.append(rs[-1]); return out
def loft(name, rs, m, cap0=True, cap1=True, loop=False, sub=3, uvs=1.0):
    if sub > 1: rs = smooth_rings(rs + [rs[0]] if loop else rs, sub)
    if loop and sub > 1: rs = rs[:-1]
    seg = len(rs[0]); V, U, F = [], [], []; v = 0
    for j, r in enumerate(rs):
        if j: v += (Vector(r[0]) - Vector(rs[j - 1][0])).length
        per = sum((Vector(r[i]) - Vector(r[i - 1])).length for i in range(seg))
        for i, p in enumerate(r): V.append(p); U.append((abs(i / seg * 2 - 1) * max(per, .4) * uvs, v * uvs))
    J = len(rs)
    for j in range(J if loop else J - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg; c, d = ((j + 1) % J) * seg + (i + 1) % seg, ((j + 1) % J) * seg + i
            F.append((a, b, c, d))
    for on, j in ((cap0, 0), (cap1, J - 1)):
        if on and not loop:
            r = rs[j]; k = len(V); V.append(tuple(sum(p[q] for p in r) / seg for q in range(3))); U.append((0, v * uvs))
            for i in range(seg): F.append((j * seg + i, j * seg + (i + 1) % seg, k))
    return obj(name, V, F, U, m)
def tube(name, pts, r, m, seg=10, closed=False, sub=4):
    P = [Vector(p) for p in pts]
    if sub > 1 and len(P) > 2:
        Q = [];
        for i in range(len(P) - 1):
            p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
            for k in range(sub):
                t = k / sub; Q.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
        P = Q + [P[-1]]
    rs = []; up = None
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        if up is None: up = d.orthogonal().normalized()
        up = (up - d * up.dot(d)).normalized(); s = d.cross(up)
        rs.append([tuple(p + (up * math.cos(k / seg * TAU) + s * math.sin(k / seg * TAU)) * r) for k in range(seg)])
    return loft(name, rs, m, sub=1)
def ball(name, c, r, m, sx=1, sy=1, sz=1):
    return loft(name, [ring(c[0], c[1] + math.sin(a) * r * sy, c[2], max(.0005, math.cos(a) * r * sx), max(.0005, math.cos(a) * r * sz), seg=14) for a in [(-.5 + k / 8) * math.pi for k in range(9)]], m, sub=1)
def pillow(name, cx, cz, y0, y1, a, b, m, n=5, seg=36, e=.022):
    """倒圓角的扁方塊（水箱、椅墊、台面）"""
    h = y1 - y0; e = min(e, h / 2 - .0005)
    return loft(name, [ring(cx, y0, cz, a - e, b - e, n=n, seg=seg), ring(cx, y0 + e * .3, cz, a - e * .3, b - e * .3, n=n, seg=seg), ring(cx, y0 + e, cz, a, b, n=n, seg=seg), ring(cx, y1 - e, cz, a, b, n=n, seg=seg), ring(cx, y1 - e * .3, cz, a - e * .3, b - e * .3, n=n, seg=seg), ring(cx, y1, cz, a - e, b - e, n=n, seg=seg)], m, sub=1)
def turn(o, pivot, rx):
    """繞 three 的 x 軸轉"""
    c, s = math.cos(rx), math.sin(rx)
    for v in o.data.vertices:
        y, z = v.co.z - pivot[1], -v.co.y - pivot[2]
        v.co.z = pivot[1] + y * c - z * s; v.co.y = -(pivot[2] + y * s + z * c)
def cross_tap(p, m):
    ball('knob', (p[0], p[1] + .03, p[2]), .014, m)
    for d in ((1, 0), (0, 1)): tube('h', [(p[0] - d[0] * .032, p[1] + .034, p[2] - d[1] * .032), (p[0] + d[0] * .032, p[1] + .034, p[2] + d[1] * .032)], .006, m, 8)
    tube('st', [p, (p[0], p[1] + .03, p[2])], .011, m, 10)

def hotel_tub():
    R = lambda y, a, b, n=3.2: ring(0, y, 0, a, b, n=n, seg=56); p = 'G_porcelain'
    loft('body', [R(.10, .60, .20), R(.115, .69, .255), R(.18, .755, .30), R(.32, .785, .318), R(.49, .80, .325), R(.535, .815, .332), R(.55, .85, .352), R(.568, .862, .36), R(.585, .85, .352), R(.588, .82, .33), R(.575, .797, .312), R(.53, .785, .303), R(.36, .765, .292), R(.22, .715, .268), R(.155, .62, .215), R(.14, .40, .13)], p, sub=3)
    for sx in (-1, 1):
        for sz in (-1, 1):
            ball('foot', (sx * .60, .035, sz * .20), .035, 'G_rust', 1.1, 1, 1.1)
            tube('leg', [(sx * .60, .05, sz * .20), (sx * .64, .10, sz * .235), (sx * .62, .16, sz * .25)], .024, 'G_rust', 10)
    c = 'G_chrome'
    for sz in (-.09, .09): tube('riser', [(.80, .56, sz), (.80, .68, sz)], .012, c); cross_tap((.80, .68, sz), c)
    tube('bridge', [(.80, .645, -.09), (.80, .645, .09)], .012, c)
    tube('spout', [(.80, .645, 0), (.79, .72, 0), (.74, .745, 0), (.695, .715, 0), (.69, .675, 0)], .014, c, 12)
    loft('drain', [ring(.45, .150, 0, .03, .03, seg=16), ring(.45, .156, 0, .026, .026, seg=16)], c, sub=1)
def hotel_toilet():
    p = 'G_porcelain'; E = lambda y, a, f, b, n=2.25: ring(0, y, .035, a, f, b, n=n, seg=44)
    loft('bowl', [E(0, .115, .17, .20, 2.8), E(.03, .112, .165, .20, 2.8), E(.09, .095, .14, .19), E(.19, .10, .15, .185), E(.28, .15, .215, .185), E(.35, .182, .258, .19), E(.385, .19, .268, .192), E(.398, .182, .26, .186), E(.396, .155, .23, .125), E(.375, .142, .215, .112), E(.28, .112, .16, .09), E(.19, .06, .085, .055), E(.17, .03, .04, .03)], p)
    loft('water', [E(.205, .078, .11, .068), E(.206, .076, .108, .066)], 'G_glassDark', sub=1)
    s = 'G_seat'
    loft('seat', [E(.402, .188, .268, .165), E(.418, .194, .275, .168), E(.428, .182, .262, .16), E(.428, .13, .20, .095), E(.418, .118, .186, .084), E(.402, .122, .19, .088)], s, loop=True, sub=2)
    lid = loft('lid', [E(.43, .184, .262, .16), E(.438, .19, .27, .165), E(.450, .184, .262, .16), E(.455, .12, .18, .10)], s, sub=2); turn(lid, (0, .425, -.128), -1.55)
    for sx in (-.07, .07): tube('hinge', [(sx - .02, .425, -.135), (sx + .02, .425, -.135)], .011, 'G_chrome')
    pillow('tank', 0, -.235, .40, .735, .205, .083, p, 7, 44); pillow('tanklid', 0, -.232, .737, .772, .217, .096, p, 7, 44, .012)
    pillow('neck', 0, -.18, .33, .41, .12, .12, p, 4)
    tube('lever', [(-.13, .68, -.145), (-.13, .68, -.128), (-.07, .672, -.125)], .007, 'G_chrome', 8)
def hotel_sink():
    p = 'G_porcelain'; S = lambda y, a, b, cz, n=3.0: ring(0, y, cz, a, b, n=n, seg=48)
    loft('basin', [S(.62, .10, .085, .16), S(.68, .16, .125, .185), S(.76, .255, .19, .215), S(.82, .285, .215, .228), S(.858, .297, .226, .233), S(.875, .29, .22, .233), S(.878, .272, .204, .235), S(.872, .225, .142, .27, 2.4), S(.85, .212, .132, .27, 2.3), S(.79, .17, .105, .268, 2.2), S(.752, .10, .065, .262, 2), S(.745, .03, .025, .26, 2)], p)
    loft('column', [S(0, .125, .105, .16), S(.035, .122, .102, .16), S(.075, .095, .082, .16), S(.18, .078, .068, .16), S(.45, .074, .064, .16), S(.62, .095, .082, .16), S(.68, .12, .10, .17)], p)
    c = 'G_chrome'
    for sx in (-.10, .10): cross_tap((sx, .875, .085), c)
    tube('spout', [(0, .872, .085), (0, .95, .085), (0, .985, .115), (0, .975, .165), (0, .94, .18)], .012, c, 12)
    loft('drain', [ring(0, .749, .26, .022, .022, seg=16), ring(0, .754, .26, .019, .019, seg=16)], c, sub=1)
def hotel_banquet_chair():
    g, v = 'G_brass', 'G_velvet'; r = .0115
    for sx in (-1, 1):
        x = sx * .185
        tube('front', [(x * 1.03, 0, .205), (x, .22, .195), (x, .435, .185)], r, g, 8, sub=2)
        tube('rear', [(x * 1.03, 0, -.235), (x, .22, -.20), (x, .45, -.185), (x, .70, -.215), (x * .97, .87, -.25)], r, g, 8, sub=3)
        tube('side', [(x, .20, .196), (x, .20, -.203)], .008, g, 8)
        tube('siderail', [(x, .435, .185), (x, .435, -.188)], r, g, 8)
    tube('top', [(-.18, .87, -.25), (-.155, .925, -.262), (-.09, .95, -.268), (0, .957, -.27), (.09, .95, -.268), (.155, .925, -.262), (.18, .87, -.25)], r, g, 8, sub=3)
    tube('ffront', [(-.185, .435, .185), (.185, .435, .185)], r, g, 8); tube('fback', [(-.185, .435, -.188), (.185, .435, -.188)], r, g, 8)
    loft('seat', [ring(0, .43, .0, .19, .195, n=5, seg=32), ring(0, .442, 0, .207, .212, n=5, seg=32), ring(0, .475, 0, .21, .215, n=5, seg=32), ring(0, .495, 0, .195, .20, n=4.5, seg=32), ring(0, .507, 0, .13, .135, n=3, seg=32), ring(0, .511, 0, .05, .05, seg=32)], v, sub=1, uvs=1.5)
    # 靠背軟墊：先躺著做，再立起來
    b = loft('back', [ring(0, -.018, 0, .148, .175, n=4, seg=32), ring(0, -.008, 0, .163, .19, n=4, seg=32), ring(0, .012, 0, .163, .19, n=4, seg=32), ring(0, .024, 0, .145, .17, n=3.6, seg=32), ring(0, .032, 0, .07, .09, n=2.4, seg=32)], v, sub=1, uvs=1.5)
    turn(b, (0, 0, 0), math.pi / 2 - .13)
    for w in b.data.vertices: w.co.z += .735; w.co.y -= -.222
def hotel_banquet_table():
    # 桌巾：圓布鋪在圓桌上，跑布料模擬自然垂下、起皺
    # 六角形同心網格（每圈點數遞增），中心才不會擠成一團皺褶
    R, H, rings = .90, .75, 44; rad = R + H - .035
    V, F, U = [(0, H + .01, 0)], [], [(0, 0)]; start = [0]
    for j in range(1, rings + 1):
        rr = rad * j / rings; start.append(len(V))
        for i in range(6 * j):
            a = i / (6 * j) * TAU; V.append((math.cos(a) * rr, H + .01, math.sin(a) * rr)); U.append((math.cos(a) * rr * 1.1, math.sin(a) * rr * 1.1))
    for j in range(1, rings + 1):
        n0, n1 = max(1, 6 * (j - 1)), 6 * j
        for s_ in range(6):
            for k in range(j):
                o0 = start[j] + (s_ * j + k) % n1; o1 = start[j] + (s_ * j + k + 1) % n1; i0 = start[j - 1] + (s_ * (j - 1) + k) % n0
                F.append((i0, o0, o1))
                if k < j - 1: F.append((i0, o1, start[j - 1] + (s_ * (j - 1) + k + 1) % n0))
    cl = obj('cloth', V, F, U, 'G_tablecloth')
    top = loft('top', [ring(0, H - .04, 0, R, R, seg=96), ring(0, H - .012, 0, R, R, seg=96), ring(0, H, 0, R - .012, R - .012, seg=96)], 'G_wood', sub=1)
    top.modifiers.new('c', 'COLLISION'); top.collision.thickness_outer = .006; top.collision.cloth_friction = 12
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0)); fl = bpy.context.object; fl.modifiers.new('c', 'COLLISION'); fl.collision.thickness_outer = .006
    m = cl.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 10; s.mass = .28; s.tension_stiffness = 25; s.compression_stiffness = 25; s.shear_stiffness = 8; s.bending_stiffness = .35; s.air_damping = 1.2
    m.collision_settings.distance_min = .006; m.collision_settings.collision_quality = 4; m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .006
    m.point_cache.frame_end = 130; sc = bpy.context.scene; sc.frame_end = 130
    for f in range(1, 131): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(cl.evaluated_get(dg)); cl.modifiers.clear(); cl.data = me
    for p in me.polygons: p.use_smooth = True
    bpy.data.objects.remove(fl); top.modifiers.clear()
    bpy.context.view_layer.objects.active = cl; cl.select_set(True); d = cl.modifiers.new('d', 'DECIMATE'); d.ratio = .7; bpy.ops.object.modifier_apply(modifier='d'); cl.select_set(False)
    tube('leg', [(0, 0, 0), (0, H - .03, 0)], .05, 'G_wood', 12)
def hotel_bellcart():
    g = 'G_brass'; r = .0155
    pillow('deck', 0, 0, .175, .225, .55, .30, g, 9, 48, .012); pillow('carpet', 0, 0, .222, .238, .53, .28, 'G_velvet', 9, 48, .007)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * .50, sz * .25
            tube('post', [(x, .22, z), (x, .9, z), (x, 1.45, z), (x * .93, 1.68, z * .8), (x * .72, 1.83, z * .42), (x * .42, 1.88, 0)], r, g, 12, sub=5)
            ball('cap', (x, .25, z), .026, g); ball('col', (x, 1.45, z), .022, g)
            tube('fork', [(x * .92, .175, z * .9), (x * .92, .10, z * .9)], .013, 'G_steel')
            loft('wheel', [[(x * .92 + w, .07 + math.sin(k / 20 * TAU) * q, z * .9 + math.cos(k / 20 * TAU) * q) for k in range(20)] for w, q in ((-.018, .055), (-.014, .068), (.014, .068), (.018, .055))], 'G_rubber', sub=1)
    tube('bar', [(-.235, 1.88, 0), (.235, 1.88, 0)], r, g, 12); ball('fin', (0, 1.905, 0), .03, g)
    for sx in (-1, 1): tube('hoop', [(sx * .50, .95, -.25), (sx * .50, .95, .25)], .011, g)

def hotel_mattress():
    """地上的舊床墊，床單半滑落到地板（布料模擬）"""
    import random; random.seed(9)
    R = lambda y, a, b: ring(0, y, 0, a, b, n=9, seg=64); m0 = 'G_mattress'
    mt = loft('mattress', [R(0, .425, .925), R(.012, .438, .94), R(.03, .445, .945), R(.11, .445, .945), R(.128, .438, .938), R(.14, .42, .92), R(.142, .22, .55)], m0, sub=1, uvs=1.0)
    nx, nz, w, l = 74, 96, 1.5, 1.95; V, U, F = [], [], []; a = .22; ca, sa = math.cos(a), math.sin(a)
    for j in range(nz + 1):
        for i in range(nx + 1):
            x, z = (i / nx - .5) * w, (j / nz - .5) * l
            y = .30 + .05 * math.sin(x * 9 + z * 3) + .04 * math.sin(z * 7 - x * 4) + random.uniform(-.004, .004)
            V.append((x * ca * .86 + z * sa + .28, y, (-x * sa + z * ca) * .86 + .12)); U.append((x * 1.2, z * 1.2))
    for j in range(nz):
        for i in range(nx): q = j * (nx + 1) + i; F.append((q, q + nx + 1, q + nx + 2, q + 1))
    cl = obj('sheet', V, F, U, 'G_sheet')
    mt.modifiers.new('c', 'COLLISION'); mt.collision.thickness_outer = .006; mt.collision.cloth_friction = 40
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0)); fl = bpy.context.object; fl.modifiers.new('c', 'COLLISION'); fl.collision.thickness_outer = .006; fl.collision.cloth_friction = 40
    m = cl.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 9; s.mass = .25; s.tension_stiffness = 20; s.compression_stiffness = 20; s.shear_stiffness = 6; s.bending_stiffness = .15; s.air_damping = 1.5
    m.collision_settings.distance_min = .006; m.collision_settings.collision_quality = 4; m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .006
    m.point_cache.frame_end = 90; sc = bpy.context.scene; sc.frame_end = 90
    for f in range(1, 91): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(cl.evaluated_get(dg)); cl.modifiers.clear(); cl.data = me
    for p in me.polygons: p.use_smooth = True
    bpy.data.objects.remove(fl); mt.modifiers.clear()
    bpy.context.view_layer.objects.active = cl; cl.select_set(True); d = cl.modifiers.new('d', 'DECIMATE'); d.ratio = .5; bpy.ops.object.modifier_apply(modifier='d'); cl.select_set(False)

def bx(x0, x1, y0, y1, z0, z1, m, e=.004, uv=1.0, grain=None):
    """倒角方塊；UV 用公尺，grain='x' 把木紋轉成橫向"""
    e = min(e, (x1 - x0) * .45, (y1 - y0) * .45, (z1 - z0) * .45); lo, hi = (x0, y0, z0), (x1, y1, z1); V, F, U = [], [], []
    def P(sx, sy, sz, ax): # 角落頂點：ax 軸貼到外面，其餘兩軸內縮 e
        s_ = (sx, sy, sz); return tuple((hi[i] if s_[i] > 0 else lo[i]) - (0 if i == ax else s_[i] * e) for i in range(3))
    def face(ps, ax):
        k = len(V); a, b = [(2, 1), (0, 2), (0, 1)][ax]
        for q in ps: V.append(q); u, v = q[a] * uv, q[b] * uv; U.append((v, u) if grain == 'x' else (u, v))
        F.append(tuple(range(k, k + len(ps))))
    I = (-1, 1)
    for ax in range(3):
        o1, o2 = [(1, 2), (0, 2), (0, 1)][ax]
        for s0 in I:
            ps = []
            for c1, c2 in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                t = [0, 0, 0]; t[ax] = s0; t[o1] = c1; t[o2] = c2; ps.append(P(*t, ax))
            face(ps, ax)
        for c1 in I: # 沿 ax 的四條邊
            for c2 in I:
                ps = []
                for a_, w in ((-1, o1), (1, o1), (1, o2), (-1, o2)):
                    t = [0, 0, 0]; t[ax] = a_; t[o1] = c1; t[o2] = c2; q = list(P(*t, w)); q[ax] = (hi[ax] - e) if a_ > 0 else (lo[ax] + e); ps.append(tuple(q))
                face(ps, o1)
    for a_ in I:
        for b_ in I:
            for c_ in I: face([P(a_, b_, c_, k) for k in range(3)], 0)
    me = bpy.data.meshes.new('b'); me.from_pydata([B(v) for v in V], [], F); me.update()
    cx, cy, cz = B(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); C = Vector((cx, cy, cz))
    for q in me.polygons:
        if q.normal.dot(q.center - C) < 0: q.flip()
    l = me.uv_layers.new(name='UVMap')
    for lp in me.loops: l.data[lp.index].uv = U[lp.vertex_index]
    me.materials.append(mat(m)); o = bpy.data.objects.new('b', me); bpy.context.collection.objects.link(o); return o
def caster(x, z, r=.05, m='G_rubber'):
    o = loft('w', [[(x + d, r + math.sin(a) * k, z + math.cos(a) * k) for a in [i / 14 * TAU for i in range(14)]] for d, k in ((-.014, r * .8), (-.012, r), (.012, r), (.014, r * .8))], m, sub=1)
    tube('fork', [(x, r, z), (x, r * 2.3, z + .012)], .011, 'G_steel', 8); return o
def rope(pts, r, m, seg=5): return tube('t', pts, r, m, seg, sub=1)

def hotel_door():
    w, t = 'G_door', .0225
    bx(0, 1, 0, 2.1, -.011, .011, w, .001)
    for x0, x1 in ((0, .115), (.885, 1)): bx(x0, x1, 0, 2.1, -t, t, w, .003)
    for y0, y1 in ((0, .2), (.86, 1.0), (1.62, 1.72), (2.0, 2.1)): bx(.115, .885, y0, y1, -t, t, w, .003, grain='x')
    for y0, y1 in ((.2, .86), (1.0, 1.62)): bx(.455, .545, y0, y1, -t, t, w, .003)
    for x0, x1, y0, y1 in ((.115, .455, .2, .86), (.545, .885, .2, .86), (.115, .455, 1.0, 1.62), (.545, .885, 1.0, 1.62), (.115, .885, 1.72, 2.0)):
        for z in (1, -1): # 四周細線板＋凸起的門心板
            bx(x0 + .035, x1 - .035, y0 + .035, y1 - .035, min(.004 * z, .02 * z), max(.004 * z, .02 * z), w, .013)
            for a, b, c, d in ((x0, x0 + .014, y0, y1), (x1 - .014, x1, y0, y1), (x0, x1, y0, y0 + .014), (x0, x1, y1 - .014, y1)): bx(a, b, c, d, min(.008 * z, .018 * z), max(.008 * z, .018 * z), w, .004)
    b = 'G_brass'
    for z in (1, -1):
        bx(.915, .965, .92, 1.14, min(t * z, (t + .005) * z), max(t * z, (t + .005) * z), b, .002)
        tube('st', [(.94, 1.06, t * z), (.94, 1.06, (t + .045) * z)], .009, b, 10, sub=1); ball('kn', (.94, 1.06, (t + .058) * z), .027, b, 1, 1, .75)
        ball('key', (.94, .965, (t + .005) * z), .008, 'G_rubber', 1, 1.5, .3)
        ball('eye', (.5, 1.67, t * z), .011, b, 1, 1, .5)
    for y in (.25, 1.05, 1.85): tube('hg', [(.004, y - .05, .02), (.004, y + .05, .02)], .008, b, 8, sub=1)

def hotel_grille():
    """台灣老式鐵窗花：外凸的鐵窗，正面有捲花與菱形。原點＝窗洞中心貼牆，寬 1.86、高 2.5、凸 0.4（z+）"""
    m, W, H, D = 'G_rust', .93, 1.25, .40
    fr = [(-W, -H, D), (W, -H, D), (W, H, D), (-W, H, D)]
    for i in range(4): rope([fr[i], fr[(i + 1) % 4]], .013, m, 4); rope([(fr[i][0], fr[i][1], 0), fr[i]], .013, m, 4)
    for y in (-.45, .45): rope([(-W, y, 0), (-W, y, D), (W, y, D), (W, y, 0)], .010, m, 4)
    n = 12
    for i in range(1, n):
        x = -W + 2 * W * i / n
        for y0, y1 in ((-H, -.45), (.45, H)): rope([(x, y0, D), (x, y1, D)], .007, m, 4)
        rope([(x, -H, 0), (x, -H, D)], .006, m, 4)
    for s in (-1, 1):
        for i in range(1, 4): rope([(s * W, -H, D * i / 4), (s * W, H, D * i / 4)], .007, m, 4)
    def curl(cx, cy, R, a0, turns, sx): rope([(cx + sx * math.cos(a0 + k / 14 * turns * TAU) * R * (1 - .8 * k / 14), cy + math.sin(a0 + k / 14 * turns * TAU) * R * (1 - .8 * k / 14), D) for k in range(15)], .007, m, 4)
    for c in (-.62, 0, .62):
        rope([(c, -.45, D), (c + .16, 0, D), (c, .45, D), (c - .16, 0, D), (c, -.45, D)], .008, m, 4)
        for sx in (-1, 1):
            for sy in (-1, 1): curl(c + sx * .19, sy * .27, .115, sy * -.4, 1.35, sx)
        curl(c, 0, .085, 0, 1.0, 1)
    for x in (-.31, .31): rope([(x, -.45, D), (x, .45, D)], .007, m, 4)

def hotel_range():
    """中式快炒爐（兩口鍋）＋不鏽鋼背牆、排煙罩。原點＝貼牆地面中心，寬 2.2、深 0.95"""
    s = 'G_stain'; X = 1.1
    bx(-X, X, .12, .76, .02, .88, s, .006); bx(-X + .06, X - .06, 0, .12, .1, .8, 'G_rubber', .003)
    for x in (-.55, .55):
        bx(x - .5, x + .5, .2, .7, .88, .895, s, .004); bx(x - .2, x + .2, .3, .58, .893, .902, 'G_rust', .004)
        for k in (-.36, -.29, .29, .36): tube('kn', [(x + k, .66, .895), (x + k, .66, .93)], .022, 'G_rubber', 12, sub=1)
        R = lambda y, a: ring(x, y, .46, a, a, seg=32)
        loft('well', [R(.80, .36), R(.88, .34), R(.885, .31), R(.80, .285), R(.70, .26)], 'G_rust', cap0=False, sub=1)
        loft('wok', [R(.955, .335), R(.95, .325), R(.86, .27), R(.80, .17), R(.785, .04), R(.79, .02), R(.81, .16), R(.87, .262), R(.955, .32)], 'G_iron', cap0=False, sub=2)
        for sx in (-1, 1): tube('ear', [(x + sx * .325, .945, .40), (x + sx * .385, .965, .42), (x + sx * .385, .965, .50), (x + sx * .325, .945, .52)], .009, 'G_iron', 8)
        tube('tap', [(x + .0, 1.12, .06), (x, 1.16, .14), (x, 1.14, .30), (x, 1.10, .32)], .012, 'G_chrome', 10)
    bx(-X, X, .76, .80, 0, .92, s, .008); bx(-X, X, .80, 1.45, .0, .03, s, .004)
    bx(-X, X, 1.02, 1.05, .03, .2, s, .004)
    # 排煙罩：斜面、濾網、風管
    V = [(-X - .1, 1.95, 0), (X + .1, 1.95, 0), (X + .1, 1.95, 1.1), (-X - .1, 1.95, 1.1), (-X + .3, 2.6, 0), (X - .3, 2.6, 0), (X - .3, 2.6, .45), (-X + .3, 2.6, .45)]
    for f in ((3, 2, 6, 7), (0, 3, 7, 4), (2, 1, 5, 6)):
        q = [V[i] for i in f]; obj('hood', q, [(0, 1, 2, 3)], [(p[0] + p[2], p[1]) for p in q], s, False); obj('hoodi', [(p[0] * .99, p[1] - .012, p[2] * .985) for p in q][::-1], [(0, 1, 2, 3)], [(p[0], p[1]) for p in q], s, False)
    for a in ((-X - .1, X + .1, 1.86, 1.95, 1.08, 1.10), (-X - .1, -X - .08, 1.86, 1.95, 0, 1.1), (X + .08, X + .1, 1.86, 1.95, 0, 1.1)): bx(*a, s, .003)
    for i in range(5): bx(-.98 + i * .4, -.62 + i * .4, 2.05, 2.07, .25, .75, 'G_iron', .004)
    bx(-.3, .3, 2.58, 3.3, .02, .42, s, .006)

def pot(x, y, z, r, h, m='G_stain', lid=True):
    R = lambda yy, a: ring(x, y + yy, z, a, a, seg=26)
    loft('pot', [R(0, r * .9), R(.012, r), R(h - .01, r), R(h, r + .006), R(h, r - .006), R(.012, r - .008)], m, sub=1)
    for sx in (-1, 1): tube('h', [(x + sx * r, y + h * .72, z - .05), (x + sx * (r + .04), y + h * .72, z - .04), (x + sx * (r + .04), y + h * .72, z + .04), (x + sx * r, y + h * .72, z + .05)], .006, m, 8)
    if lid: loft('lid', [R(h, r + .004), R(h + .012, r), R(h + .035, r * .45), R(h + .038, .02)], m, sub=1); ball('k', (x, y + h + .055, z), .018, 'G_rubber')

def hotel_preptable():
    """不鏽鋼備料台 1.8×0.75，高 0.86：下層板、湯鍋、砧板、菜刀、碗"""
    s = 'G_stain'; bx(-.9, .9, .82, .86, -.375, .375, s, .008); bx(-.88, .88, .78, .82, -.355, .355, s, .003); bx(-.86, .86, .24, .265, -.335, .335, s, .006)
    for x in (-.85, .85):
        for z in (-.325, .325): tube('leg', [(x, .03, z), (x, .8, z)], .019, s, 12, sub=1); tube('ft', [(x, 0, z), (x, .04, z)], .024, 'G_rubber', 12, sub=1)
    pot(-.55, .265, 0, .20, .30); pot(-.08, .265, .04, .16, .22, lid=False); pot(.42, .265, -.05, .22, .34)
    bx(-.02, .46, .86, .895, -.17, .17, 'G_wood', .006); 
    bx(.10, .30, .896, .902, -.06, .035, 'G_chrome', .001); tube('hd', [(.30, .90, -.03), (.43, .905, -.04)], .013, 'G_wood', 8, sub=1)
    for i in range(6): R = lambda y, a: ring(-.62, .86 + i * .017 + y, .08, a, a, seg=22); loft('bowl', [R(0, .035), R(.004, .045), R(.055, .082), R(.056, .078), R(.012, .04)], 'G_porcelain', sub=2)
    for i in range(3): R = lambda y, a: ring(-.40, .86 + i * .014 + y, -.12, a, a, seg=24); loft('dish', [R(0, .07), R(.022, .125), R(.024, .122), R(.008, .068)], 'G_porcelain', sub=1)

def hotel_linen():
    """一疊摺好的床單與毛巾（0.62×0.42）"""
    import random; random.seed(5); y = 0
    for i in range(7):
        h = random.uniform(.045, .065); a, b = .30 - random.random() * .02, .20 - random.random() * .015; cx, cz = random.uniform(-.012, .012), random.uniform(-.012, .012)
        for k in range(3): # 每件摺三層
            q = h / 3; pillow('f', cx, cz + k * .002, y + k * q, y + (k + 1) * q + .003, a, b, 'G_sheet', n=7, seg=36, e=.009)
        y += h

def cloth_drop(name, V, F, U, m, colliders, frames=80, stiff=15, bend=.1, pins=None, dec=.5, thick=.005):
    cl = obj(name, V, F, U, m)
    for c in colliders: c.modifiers.new('c', 'COLLISION'); c.collision.thickness_outer = thick; c.collision.cloth_friction = 45
    md = cl.modifiers.new('cloth', 'CLOTH'); st = md.settings; st.quality = 9; st.mass = .25; st.tension_stiffness = st.compression_stiffness = stiff; st.shear_stiffness = 5; st.bending_stiffness = bend; st.air_damping = 1.5
    md.collision_settings.distance_min = thick; md.collision_settings.collision_quality = 4; md.collision_settings.use_self_collision = True; md.collision_settings.self_distance_min = thick
    md.point_cache.frame_end = frames; sc = bpy.context.scene; sc.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    me = bpy.data.meshes.new_from_object(cl.evaluated_get(bpy.context.evaluated_depsgraph_get())); cl.modifiers.clear(); cl.data = me
    for c in colliders: c.modifiers.clear()
    for p in me.polygons: p.use_smooth = True
    bpy.context.view_layer.objects.active = cl; cl.select_set(True); d = cl.modifiers.new('d', 'DECIMATE'); d.ratio = dec; bpy.ops.object.modifier_apply(modifier='d'); cl.select_set(False); return cl

def hosp_bedding():
    """病床的薄床墊、枕頭、掀開一半的皺床單（原點＝床墊底面中心，頭在 −z，床面離地 0.44）"""
    import random; random.seed(4)
    R = lambda y, a, b: ring(0, y, 0, a, b, n=9, seg=60)
    mt = loft('mt', [R(0, .40, .91), R(.012, .415, .925), R(.03, .42, .93), R(.085, .42, .93), R(.10, .412, .922), R(.108, .39, .90), R(.108, .2, .5)], 'G_mattress', sub=1)
    P_ = lambda y, a, b: ring(.02, .105 + y, -.70, a, b, n=3.4, seg=36)
    pw = loft('pw', [P_(0, .20, .10), P_(.012, .27, .155), P_(.05, .30, .18), P_(.085, .27, .155), P_(.105, .19, .10), P_(.108, .06, .03)], 'G_sheet', sub=2)
    for v in pw.data.vertices: # 頭壓過的凹痕
        d = ((v.co.x - .02) ** 2 / .012 + (-v.co.y + .70) ** 2 / .007); v.co.z -= .035 * math.exp(-d) if v.co.z > .15 else 0; v.co.z += .004 * math.sin(v.co.x * 40 + v.co.y * 25)
    nx, nz, w, l = 70, 78, 1.35, 1.45; V, U, F = [], [], []; a = -.13; ca, sa = math.cos(a), math.sin(a)
    for j in range(nz + 1):
        for i in range(nx + 1):
            x, z = (i / nx - .5) * w, (j / nz - .5) * l; y = .20 + .035 * math.sin(x * 10 + z * 4) + .03 * math.sin(z * 9 - x * 3) + random.uniform(-.003, .003)
            V.append((x * ca * .88 + z * sa + .20, y, (-x * sa + z * ca) * .86 + .30)); U.append((x * 1.2, z * 1.2))
    for j in range(nz):
        for i in range(nx): q = j * (nx + 1) + i; F.append((q, q + nx + 1, q + nx + 2, q + 1))
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, -.435)); fl = bpy.context.object
    cloth_drop('sheet', V, F, U, 'G_sheet', [mt, fl]); bpy.data.objects.remove(fl)

def hosp_gurney():
    """推床 0.66×2.0，床面 0.80：管架、剪刀腳、護欄、薄墊、氧氣瓶"""
    s = 'G_stain'
    pillow('pad', 0, 0, .755, .815, .29, .94, 'G_vinyl', n=8, seg=44, e=.02)
    loop = [(-.31, .74, -.98), (.31, .74, -.98), (.31, .74, .98), (-.31, .74, .98)]
    for i in range(4): tube('fr', [loop[i], loop[(i + 1) % 4]], .018, s, 12, sub=1); ball('c', loop[i], .024, 'G_rubber')
    for z in (-.6, -.2, .2, .6): tube('x', [(-.31, .74, z), (.31, .74, z)], .010, s, 8, sub=1)
    bas = [(-.25, .22, -.78), (.25, .22, -.78), (.25, .22, .78), (-.25, .22, .78)]
    for i in range(4): tube('b', [bas[i], bas[(i + 1) % 4]], .016, s, 10, sub=1); caster(bas[i][0], bas[i][2], .075); tube('v', [bas[i], (bas[i][0], .15, bas[i][2])], .013, s, 8, sub=1)
    for sx in (-1, 1):
        for a, b in ((-.70, .55), (.55, -.70)): tube('sc', [(sx * .25, .23, a), (sx * .27, .73, b)], .013, s, 10, sub=1)
        up = sx > 0; y1 = 1.03 if up else .66 # 一側護欄立起、一側放下
        tube('rl', [(sx * .335, .76, -.55), (sx * .335, y1 - .03, -.56), (sx * .335, y1, -.50), (sx * .335, y1, .50), (sx * .335, y1 - .03, .56), (sx * .335, .76, .55)], .011, 'G_chrome', 10, sub=3)
        for z in (-.28, 0, .28): tube('rv', [(sx * .335, .76, z), (sx * .335, y1, z)], .007, 'G_chrome', 8, sub=1)
    tube('push', [(-.24, .76, .98), (-.24, .90, 1.05), (.24, .90, 1.05), (.24, .76, .98)], .013, 'G_chrome', 10)
    tube('cyl', [(-.12, .30, -.45), (-.12, .30, .18)], .055, 'G_paint', 16, sub=1); ball('cy0', (-.12, .30, .18), .055, 'G_paint'); ball('cy1', (-.12, .30, -.45), .055, 'G_paint'); tube('vl', [(-.12, .30, .2), (-.12, .30, .28)], .014, 'G_brass', 8, sub=1)
    bx(-.24, .24, .235, .25, -.76, .76, s, .003)

def hosp_iv():
    """點滴架：五爪輪座、升降旋鈕、四爪鉤、玻璃點滴瓶、滴管"""
    c = 'G_chrome'
    for i in range(5):
        a = i / 5 * TAU; x, z = math.cos(a), math.sin(a); tube('leg', [(x * .02, .13, z * .02), (x * .12, .12, z * .12), (x * .29, .075, z * .29)], .011, c, 8); caster(x * .30, z * .30, .028)
    tube('p0', [(0, .10, 0), (0, 1.15, 0)], .0135, c, 12, sub=1); tube('p1', [(0, 1.1, 0), (0, 1.93, 0)], .009, c, 10, sub=1); tube('cl', [(0, 1.11, 0), (0, 1.18, 0)], .020, 'G_rubber', 12, sub=1); tube('kn', [(0, 1.14, 0), (.045, 1.14, 0)], .008, 'G_rubber', 8, sub=1)
    ball('hub', (0, .13, 0), .03, c)
    for i in range(4):
        a = i / 4 * TAU; x, z = math.cos(a), math.sin(a); tube('hk', [(0, 1.92, 0), (x * .05, 1.95, z * .05), (x * .10, 1.92, z * .10), (x * .125, 1.93, z * .125), (x * .13, 1.96, z * .13)], .0045, c, 6)
    R = lambda y, r: ring(.11, y, 0, r, r, seg=18) # 倒掛的玻璃瓶
    loft('btl', [R(1.84, .012), R(1.835, .036), R(1.82, .042), R(1.68, .042), R(1.655, .030), R(1.64, .016), R(1.615, .015)], 'G_glass', sub=2); tube('cap', [(.11, 1.62, 0), (.11, 1.595, 0)], .018, 'G_rust', 12, sub=1); tube('wr', [(.11, 1.84, 0), (.11, 1.93, 0)], .002, c, 5, sub=1)
    loft('drip', [R(1.52, .005), R(1.515, .011), R(1.46, .011), R(1.45, .004)], 'G_glass', sub=1); tube('t0', [(.11, 1.6, 0), (.11, 1.52, 0)], .0025, 'G_hose', 5, sub=1)
    tube('t1', [(.11, 1.45, 0), (.13, 1.1, .02), (.06, .75, .07), (.03, .5, .05), (.10, .32, .10), (.17, .22, .06)], .0028, 'G_hose', 5, sub=5)

def hosp_ortable():
    """手術台（台面分四節、立柱、底座、托手板、束帶），頭在 −z，高 0.97"""
    s = 'G_stain'
    for z0, z1, y in ((-1.02, -.74, .015), (-.72, -.12, 0), (-.10, .42, 0), (.44, 1.02, -.012)):
        pillow('pad', 0, (z0 + z1) / 2, .90 + y, .965 + y, .27, (z1 - z0) / 2, 'G_vinyl', n=9, seg=40, e=.02); bx(-.285, .285, .872 + y, .90 + y, z0, z1, s, .004)
    for sx in (-1, 1): tube('rail', [(sx * .305, .885, -.70), (sx * .305, .885, .98)], .009, 'G_chrome', 8, sub=1)
    bx(-.20, .20, .74, .872, -.34, .30, s, .012); pillow('col', 0, -.02, .20, .75, .13, .17, s, n=5, seg=36, e=.02); pillow('skirt', 0, -.02, .10, .24, .17, .21, s, n=5, seg=36, e=.03)
    pillow('base', 0, -.02, .02, .11, .27, .46, 'G_paint', n=6, seg=40, e=.03)
    for x in (-.2, .2):
        for z in (-.36, .32): caster(x, z, .03)
    for k in range(3): bx(.28, .33, .10, .115, -.2 + k * .14, -.12 + k * .14, 'G_rubber', .004)
    pillow('arm', .56, -.42, .915, .96, .25, .075, 'G_vinyl', n=6, seg=28, e=.015); bx(.30, .8, .90, .915, -.46, -.38, s, .003)
    for z in (-.45, .18):
        tube('strap', [(-.30, .885, z), (-.285, .955, z), (-.2, .974, z), (0, .976, z), (.2, .974, z), (.285, .955, z), (.31, .80, z + .01), (.315, .62, z + .03)], .006, 'G_leather', 6); bx(-.05, .0, .972, .986, z - .022, z + .022, 'G_rust', .003)
        for d in (-.018, .018): tube('strap', [(-.285, .955, z + d), (-.2, .972, z + d), (.2, .972, z + d), (.285, .955, z + d)], .006, 'G_leather', 6)

def hosp_orlamp():
    """無影燈的燈罩與懸臂（原點＝天花板；燈頭中心 (0.62,−0.85)，燈片由程式加）"""
    s = 'G_paint'; c = 'G_chrome'
    R = lambda y, r: ring(0, y, 0, r, r, seg=24); loft('cn', [R(0, .13), R(-.02, .13), R(-.07, .06), R(-.09, .035)], s, sub=2)
    tube('p', [(0, -.05, 0), (0, -.52, 0)], .024, c, 12, sub=1); ball('j', (0, -.54, 0), .045, s); tube('a1', [(0, -.54, 0), (.36, -.50, 0)], .022, s, 12, sub=1); ball('j2', (.36, -.50, 0), .038, s); tube('a2', [(.36, -.50, 0), (.62, -.60, 0), (.62, -.66, 0)], .017, c, 10)
    H = lambda y, r: ring(.62, -.85 + y, 0, r, r, seg=44)
    loft('hd', [H(.0, .435), H(.012, .445), H(.03, .44), H(.10, .36), H(.165, .20), H(.185, .07), H(.19, .02)], s, cap0=False, sub=3)
    loft('in', [H(.0, .435), H(.02, .425), H(.022, .30), H(.035, .02)], 'G_stain', cap0=False, sub=1)
    tube('gr', [(.62, -.86, 0), (.62, -.97, 0)], .016, 'G_rubber', 10, sub=1)
    for k in range(3): a = k / 3 * TAU + .4; tube('hd', [(.62 + math.cos(a) * .43, -.84, math.sin(a) * .43), (.62 + math.cos(a + .15) * .50, -.85, math.sin(a + .15) * .50), (.62 + math.cos(a + .35) * .50, -.85, math.sin(a + .35) * .50), (.62 + math.cos(a + .5) * .43, -.84, math.sin(a + .5) * .43)], .009, c, 8)

def hosp_overbed():
    """床上桌 0.85×0.42，高 0.88：圓角桌面、C 型腳、輪子、藥杯與托盤"""
    pillow('top', 0, 0, .852, .878, .425, .21, 'G_laminate', n=8, seg=40, e=.01); tube('rim', ring(0, .865, 0, .428, .213, n=8, seg=40) + [ring(0, .865, 0, .428, .213, n=8, seg=40)[0]], .005, 'G_chrome', 6, sub=1)
    bx(-.40, -.35, .10, .85, -.035, .035, 'G_chrome', .006); bx(-.33, .1, .828, .85, -.02, .02, 'G_steel', .004)
    for z in (-.23, .23): tube('ft', [(-.375, .07, 0), (-.375, .065, z)], .015, 'G_steel', 8, sub=1); tube('ft2', [(-.375, .065, z), (.32, .065, z)], .015, 'G_steel', 8, sub=1); caster(.30, z, .025); caster(-.36, z, .025)
    pillow('tray', .1, .0, .878, .886, .17, .12, 'G_stain', n=5, seg=30, e=.003)
    R = lambda y, r: ring(.18, .886 + y, .03, r, r, seg=18); loft('cup', [R(0, .024), R(.07, .031), R(.07, .028), R(.006, .022)], 'G_porcelain', sub=1)
    R2 = lambda y, r: ring(.05, .886 + y, -.03, r, r, seg=20); loft('bowl', [R2(0, .03), R2(.045, .062), R2(.046, .058), R2(.008, .028)], 'G_porcelain', sub=2)

ALL = dict(hotel_mattress=hotel_mattress, hotel_tub=hotel_tub, hotel_toilet=hotel_toilet, hotel_sink=hotel_sink, hotel_banquet_chair=hotel_banquet_chair, hotel_banquet_table=hotel_banquet_table, hotel_bellcart=hotel_bellcart, hotel_door=hotel_door, hotel_grille=hotel_grille, hotel_range=hotel_range, hotel_preptable=hotel_preptable, hotel_linen=hotel_linen,
           hosp_bedding=hosp_bedding, hosp_gurney=hosp_gurney, hosp_iv=hosp_iv, hosp_ortable=hosp_ortable, hosp_orlamp=hosp_orlamp, hosp_overbed=hosp_overbed)
for name, fn in ALL.items():
    if ONLY and name not in ONLY.split(','): continue
    reset(); fn()
    bpy.ops.object.select_all(action='DESELECT'); groups = {}
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH': groups.setdefault(o.data.materials[0].name, []).append(o)
    for k, os_ in groups.items(): # 同材質合併，減少 draw call
        bpy.ops.object.select_all(action='DESELECT')
        for o in os_: o.select_set(True)
        bpy.context.view_layer.objects.active = os_[0]
        if len(os_) > 1: bpy.ops.object.join()
        bpy.context.object.name = k
    n = sum(len(o.data.vertices) for o in bpy.context.scene.objects if o.type == 'MESH')
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', export_yup=True, export_apply=True)
    print('BUILT', name, n, 'verts')
