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

ALL = dict(hotel_mattress=hotel_mattress, hotel_tub=hotel_tub, hotel_toilet=hotel_toilet, hotel_sink=hotel_sink, hotel_banquet_chair=hotel_banquet_chair, hotel_banquet_table=hotel_banquet_table, hotel_bellcart=hotel_bellcart)
for name, fn in ALL.items():
    if ONLY and name != ONLY: continue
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
