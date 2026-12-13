# Blender：建立第一人稱「戴手套的手握手電筒＋袖口」模型，輸出 GLB
# 座標：手電筒沿 Blender +Y（= glTF / three.js 的 -Z，正前方），鏡片中心在原點
# 用法：Blender -b --factory-startup --python scripts/build_hand.py -- <out.glb> [preview.png]
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]; PREVIEW = argv[1] if len(argv) > 1 else None
for o in list(bpy.data.objects): bpy.data.objects.remove(o)

def mat(name, color, rough, metal=0.0, emit=None):
    m = bpy.data.materials.new(name)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 4
    return m

ALU = mat('torch_body', (0.018, 0.018, 0.02), 0.38, 0.85)
KNURL = mat('torch_knurl', (0.012, 0.012, 0.013), 0.55, 0.8)
LENS = mat('torch_lens', (0.9, 0.9, 0.85), 0.05, 0.0, emit=(1.0, 0.95, 0.85))
GLOVE = mat('glove', (0.03, 0.028, 0.026), 0.62)
SLEEVE = mat('sleeve', (0.045, 0.05, 0.04), 0.92)

def lathe(name, profile, m, segs=40):
    """profile：[(y, r), ...] 沿 +Y 旋轉成實體"""
    bm = bmesh.new(); rings = []
    for y, r in profile:
        ring = [bm.verts.new((r * math.cos(2 * math.pi * i / segs), y, r * math.sin(2 * math.pi * i / segs))) for i in range(segs)]
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    return o

# ---- 手電筒（Maglite 風格）----
parts = []
parts.append(lathe('head', [(-0.004, 0.0262), (-0.004, 0.0275), (-0.012, 0.0278), (-0.05, 0.0268), (-0.068, 0.0215), (-0.082, 0.0192)], ALU))
parts.append(lathe('body', [(-0.082, 0.0186), (-0.27, 0.0186), (-0.272, 0.0196), (-0.288, 0.0196), (-0.292, 0.0175)], ALU))
for k in range(16):  # 握把滾花
    y = -0.115 - k * 0.0075
    parts.append(lathe('knurl%d' % k, [(y, 0.0186), (y - 0.002, 0.0194), (y - 0.0045, 0.0194), (y - 0.0065, 0.0186)], KNURL, 24))
lens = lathe('lens', [(-0.0035, 0.0001), (-0.0035, 0.0235), (-0.006, 0.0235), (-0.006, 0.0001)], LENS)
parts.append(lens)

# ---- 手套（metaball 握拳）----
mb = bpy.data.metaballs.new('hand'); mb.resolution = 0.0022; mb.render_resolution = 0.0022; mb.threshold = 0.6
mo = bpy.data.objects.new('hand', mb); bpy.context.collection.objects.link(mo)
def ball(p, r, kind='BALL', size=None):
    e = mb.elements.new(); e.co = Vector(p); e.radius = r; e.type = kind
    if size: e.size_x, e.size_y, e.size_z = size
    return e
R = 0.0186
K = 1.75  # metaball 影響半徑 ≈ 可見半徑 × K（threshold 0.6）
ball((0.034, -0.186, 0.0), 0.028 * K, 'ELLIPSOID', (0.6, 1.2, 1.0))         # 手掌（在手電筒右側）
ball((0.052, -0.224, -0.014), 0.03 * K, 'ELLIPSOID', (0.85, 0.75, 0.85))    # 掌根／腕
for i, y in enumerate((-0.152, -0.172, -0.192, -0.211)):                    # 四指由右下繞到左側
    rr = 0.0098 if i < 3 else 0.0082
    for th in range(-10, -200, -24):
        t = math.radians(th); rad = R + rr * 0.9
        ball((rad * math.cos(t), y, rad * math.sin(t)), rr * K)
for p, r in (((0.03, -0.16, 0.016), 0.0115), ((0.02, -0.147, 0.024), 0.0105), ((0.009, -0.135, 0.026), 0.0095), ((0.0, -0.126, 0.025), 0.0088)):  # 拇指壓在上方
    ball(p, r * K)
bpy.context.view_layer.objects.active = mo; mo.select_set(True)
bpy.ops.object.convert(target='MESH')
hand = bpy.context.view_layer.objects.active; hand.name = 'glove'
hand.data.materials.clear(); hand.data.materials.append(GLOVE)
dec = hand.modifiers.new('dec', 'DECIMATE'); dec.ratio = 0.5
bpy.ops.object.modifier_apply(modifier='dec')
for p in hand.data.polygons: p.use_smooth = True

# ---- 袖口（往右下後方延伸的前臂，帶布料皺褶）----
bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=1, depth=1, end_fill_type='NOTHING')
sl = bpy.context.active_object; sl.name = 'sleeve'
me = sl.data
for v in me.vertices:
    t = v.co.z + 0.5  # 0 = 腕口、1 = 手肘
    r = 0.04 + 0.022 * t
    ang = math.atan2(v.co.y, v.co.x)
    fold = 0.0035 * math.sin(ang * 5 + t * 9) + 0.0025 * math.sin(ang * 11 - t * 17)
    v.co.x, v.co.y, v.co.z = math.cos(ang) * (r + fold), math.sin(ang) * (r + fold) * 0.92, t * 0.34
d = Vector((0.13, -0.32, -0.12)).normalized()
rot = Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
sl.matrix_world = Matrix.Translation((0.062, -0.238, -0.026)) @ rot
sl.data.materials.append(SLEEVE)
for p in me.polygons: p.use_smooth = True
sub = sl.modifiers.new('sub', 'SUBSURF'); sub.levels = 1
bpy.context.view_layer.objects.active = sl; bpy.ops.object.modifier_apply(modifier='sub')

# 合併手電筒零件
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[1]; bpy.ops.object.join(); bpy.context.active_object.name = 'torch'
print('tris', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))

if PREVIEW:
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'CYCLES'
    sc.render.resolution_x, sc.render.resolution_y = 900, 600
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); sc.camera = cam
    cam.location = (-0.16, -0.36, 0.14); cam.data.lens = 35
    cam.rotation_euler = (Vector((0.02, -0.17, 0.0)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    for loc, e in (((0.3, -0.5, 0.4), 30), ((-0.3, -0.3, 0.2), 10)):
        l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'POINT')); l.data.energy = e; l.location = loc; bpy.context.collection.objects.link(l)
    w = bpy.data.worlds.new('w'); sc.world = w; w.node_tree.nodes['Background'].inputs[0].default_value = (0.2, 0.2, 0.22, 1)
    sc.render.filepath = PREVIEW; bpy.ops.render.render(write_still=True)

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True)
print('DONE')
