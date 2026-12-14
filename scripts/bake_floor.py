# Blender 烘焙光照：匯入遊戲匯出的樓層網格 → 佈光 → 產生 Lightmap UV → Cycles 烘焙（直接＋間接漫射）→ 降噪 → 輸出 GLB 與光照貼圖
# 用法：Blender -b --factory-startup --python scripts/bake_floor.py -- <in.glb> <mats.json> <public_dir> <out_dir> <res> <samples> <lights.json> <name>
import bpy, bmesh, sys, json, math, os
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
IN, MATS, PUB, OUT, RES, SPP = argv[0], argv[1], argv[2], argv[3], int(argv[4]), int(argv[5])
os.makedirs(OUT, exist_ok=True)
FH, CEIL = 3.6, 3.3
LIGHTS = json.load(open(argv[6])) if len(argv) > 6 else []
NAME = argv[7] if len(argv) > 7 else 'f2'

def B(x, y, z):
    """three.js 座標 (x, y, z) → Blender (x, -z, y)"""
    return Vector((x, -z, y))

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.import_scene.gltf(filepath=IN)
mats = json.load(open(MATS))

# ---------- 材質：真實貼圖當反彈色 ----------
def setup_mat(m, key):
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs[0], out.inputs[0])
    bsdf.inputs['Roughness'].default_value = 0.85
    info = mats.get(key)
    if info and info.get('map'):
        rel = info['map'].split('://', 1)[-1].split('/', 1)[1]
        img = bpy.data.images.load(os.path.join(PUB, rel))
        tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img
        uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'UVMap'
        nt.links.new(uvn.outputs[0], tex.inputs[0])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1
        c = info['color'].lstrip('#'); rgb = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        mix.inputs['A'].default_value = (*[v ** 2.2 for v in rgb], 1)
        nt.links.new(tex.outputs[0], mix.inputs['B'])
        nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = (0.3, 0.3, 0.3, 1)

kit, blockers = [], []
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    if o.name.startswith('kit__'):
        key = o.name[5:].split('.')[0]
        for slot in o.material_slots:
            slot.material.name = key; setup_mat(slot.material, key)
        o['matkey'] = key
        kit.append(o)
    else:
        blockers.append(o)
gm = bpy.data.materials.new('blocker'); setup_mat(gm, 'blocker')
for o in blockers: o.data.materials.clear(); o.data.materials.append(gm)
print('kit', len(kit), 'blockers', len(blockers))

# ---------- 合併、產生 Lightmap UV ----------
bpy.ops.object.select_all(action='DESELECT')
for o in kit: o.select_set(True)
bpy.context.view_layer.objects.active = kit[0]
bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active; obj.name = 'floor_bake'
# 刪除玩家永遠看不到的面（天花板頂面、地板底面、外牆外側），把光照貼圖空間留給看得到的面
FLOORS = {'floorLino', 'floorConc', 'floorTile', 'floorBath', 'floorLobby'}
bm = bmesh.new(); bm.from_mesh(obj.data)
names = [s.material.name for s in obj.material_slots]
dead = []
for fc in bm.faces:
    mk = names[fc.material_index]; n = fc.normal; c = fc.calc_center_median()
    if mk == 'ceiling' and n.z > 0.5: dead.append(fc)
    elif mk in FLOORS and n.z < -0.5: dead.append(fc)
    elif (c.x < -0.03 and n.x < -0.5) or (c.x > 48.03 and n.x > 0.5) or (c.y > 0.03 and n.y > 0.5) or (c.y < -20.03 and n.y < -0.5): dead.append(fc)
print('removed faces', len(dead), 'of', len(bm.faces))
bmesh.ops.delete(bm, geom=dead, context='FACES'); bm.to_mesh(obj.data); bm.free()
lm = obj.data.uv_layers.new(name='Lightmap'); obj.data.uv_layers.active = lm
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0025, area_weight=0.0, correct_aspect=True, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- 燈光 ----------
def area(name, loc, size, power, color, rot=(0, 0, 0)):
    d = bpy.data.lights.new(name, 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = size; d.energy = power; d.color = color
    o = bpy.data.objects.new(name, d); o.location = loc; o.rotation_euler = rot; bpy.context.collection.objects.link(o); return o
def point(name, loc, power, color, r=0.05):
    d = bpy.data.lights.new(name, 'POINT'); d.energy = power; d.color = color; d.shadow_soft_size = r
    o = bpy.data.objects.new(name, d); o.location = loc; bpy.context.collection.objects.link(o); return o
# 燈位由遊戲的 HospitalBuilder 記錄並隨樓層匯出（亮著的日光燈、安全門燈、消防栓、販賣機…）
for i, L in enumerate(LIGHTS):
    loc = B(*L['p'])
    if L['kind'] == 'area':
        dv = L.get('dir', [0, -1, 0]); rot = B(*dv).normalized().to_track_quat('-Z', 'Y').to_euler()
        area('a%d' % i, loc, (L['size'], L['size']), L['power'], tuple(L['color']), rot)
    else:
        point('p%d' % i, loc, L['power'], tuple(L['color']))
print('lights', len(LIGHTS))
# 月光：方向與遊戲 moon 方向一致（從 (-30,60,-40) 照向原點）
sun = bpy.data.lights.new('moon', 'SUN'); sun.energy = 0.16; sun.color = (0.55, 0.66, 1.0); sun.angle = math.radians(1.5)
so = bpy.data.objects.new('moon', sun); bpy.context.collection.objects.link(so)
d = (-B(-30, 60, -40)).normalized(); so.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
w = bpy.data.worlds.new('w'); w.use_nodes = True; bpy.context.scene.world = w
w.node_tree.nodes['Background'].inputs[0].default_value = (0.012, 0.016, 0.026, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1

# ---------- 烘焙 ----------
sc = bpy.context.scene; sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for dv in prefs.devices: dv.use = True
    sc.cycles.device = 'GPU'
except Exception as e: print('GPU fail', e)
sc.cycles.samples = SPP; sc.cycles.use_denoising = False
sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 5
img = bpy.data.images.new('lightmap', RES, RES, float_buffer=True)
for slot in obj.material_slots:
    nt = slot.material.node_tree
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = img
    u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = 'Lightmap'; nt.links.new(u.outputs[0], n.inputs[0])
    nt.nodes.active = n
bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); bpy.context.view_layer.objects.active = obj
import time; t0 = time.time()
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, margin_type='EXTEND', use_clear=True)
print('bake seconds', round(time.time() - t0))
raw = os.path.join(OUT, 'lm_raw.exr'); img.filepath_raw = raw; img.file_format = 'OPEN_EXR'; img.save()

# ---------- 降噪（合成器 Denoise 節點；失敗則跳過）----------
den = None
try:
    tree = bpy.data.node_groups.new('den', 'CompositorNodeTree')
    sc.compositing_node_group = tree
    inode = tree.nodes.new('CompositorNodeImage'); inode.image = img
    dn = tree.nodes.new('CompositorNodeDenoise')
    tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    go = tree.nodes.new('NodeGroupOutput')
    tree.links.new(inode.outputs[0], dn.inputs[0]); tree.links.new(dn.outputs[0], go.inputs[0])
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.render.resolution_x = sc.render.resolution_y = RES; sc.render.resolution_percentage = 100
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); sc.camera = cam
    sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.filepath = os.path.join(OUT, 'lm_den.exr')
    bpy.ops.render.render(write_still=True)
    den = bpy.data.images.load(os.path.join(OUT, 'lm_den.exr'))
    print('denoised ok')
except Exception as e:
    print('denoise failed:', e)
src = den or img
px = np.array(src.pixels[:], dtype=np.float32).reshape(RES, RES, 4)[..., :3]
# 降噪會把島嶼外背景也算進去，保留原始烘焙的覆蓋範圍
lum = px.mean(axis=2)
k = float(np.percentile(lum[lum > 1e-5], 99.7)) * 1.15
enc = np.clip(px / k, 0, 1) ** (1 / 2.2)
out = bpy.data.images.new('lm8', RES, RES, alpha=False)
o4 = np.ones((RES, RES, 4), dtype=np.float32); o4[..., :3] = enc
out.pixels = o4.ravel(); out.filepath_raw = os.path.join(OUT, 'lightmap.png'); out.file_format = 'PNG'; out.save()
json.dump({'scale': k, 'gamma': 2.2, 'res': RES, 'spp': SPP}, open(os.path.join(OUT, 'lightmap.json'), 'w'))
print('scale k', k)

# ---------- 匯出 GLB（依材質拆回多個物件）----------
for o in list(bpy.data.objects):
    if o != obj: bpy.data.objects.remove(o)
for slot in obj.material_slots:
    nt = slot.material.node_tree
    for n in list(nt.nodes):
        if n.type == 'TEX_IMAGE' and n.image == img: nt.nodes.remove(n)
bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); bpy.context.view_layer.objects.active = obj
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
for o in bpy.data.objects:
    o.name = 'kit__' + o.material_slots[0].material.name
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, NAME + '_baked.glb'), export_format='GLB', export_materials='PLACEHOLDER',
                          export_texcoords=True, export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_yup=True)
print('DONE')
