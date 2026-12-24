// 遊戲主循環與狀態管理（Title / Exploring / Interacting / Ending）
import * as THREE from 'three';
import { wearScene, WEAR_ENV, WEAR_IN } from './core/Wear.js';
import { batchStatic } from './core/StaticBatch.js';
import { ReflectionProbe } from './core/ReflectionProbe.js';
import { getQuality, setQuality, IS_MOBILE } from './core/Quality.js';
import { RealisticRenderer } from './core/RealisticRenderer.js';
import { Assets } from './core/Assets.js';
import { FlashlightRig } from './core/FlashlightRig.js';
import { FirstPersonController } from './core/FirstPersonController.js';
import { SpatialAudioEngine } from './core/SpatialAudioEngine.js';
import { CollisionWorld } from './world/Collision.js';
import { DecalPopulator } from './world/DecalPopulator.js';
import { LEVELS, ROOF } from './world/HospitalBuilder.js';
import { SITE, applySiteText } from './sites.js';
import { DECAL_SITE } from './world/DecalPopulator.js';
import { InteractionManager } from './world/InteractionManager.js';
import { Atmosphere } from './world/Atmosphere.js';
import { FH } from './world/BuildKit.js';
import { makeBasicMats } from './world/ProcProps.js';
import { AmbientOmens } from './horror/AmbientOmens.js';
import { ParanormalDirector, EVENT_NAMES } from './horror/ParanormalDirector.js';
import { RandomHaunts } from './horror/RandomHaunts.js';
import { Sightings } from './horror/Sightings.js';
import { cullEntries, setCulled, AutoRes } from './core/Culling.js';
import { setHauntSite, releaseHauntArt } from './horror/HauntArt.js';
import { HOTEL_EVENT_NAMES } from './horror/HotelHaunts.js';
import { MinimalHUD } from './ui/MinimalHUD.js';
const { NOTES, FINAL_NOTE, OBJECTIVES } = SITE.story;
if (SITE.haunts) setHauntSite(SITE.haunts.alias, SITE.haunts.style);
// 結局畫面的靈異事件清單：飯店的鬼是紅衣新娘，另外加上飯店專屬事件
const ALL_EVENTS = SITE.haunts ? [...EVENT_NAMES.map((n) => n.replace('白衣', '紅衣').replace('白影', '紅影')), ...HOTEL_EVENT_NAMES] : EVENT_NAMES;
import { Tasks } from './world/Tasks.js';

const $ = (id) => document.getElementById(id);
const MODELS = [
  'hand_flashlight', 'wheelchair_01', 'old_bed_frame', 'Television_01', 'metal_office_desk', 'medical_box', 'WetFloorSign_01', 'drawer_cabinet', 'steel_frame_shelves_01', 'industrial_storage_cart',
  'vintage_crutches_01', 'vintage_cabinet_01', 'metal_trash_can', 'cardboard_box_01', 'old_gas_mask', 'clipboard', 'chemistry_set', 'vintage_microscope', 'SchoolChair_01',
  'plastic_monobloc_chair_01', 'ceiling_fan', 'security_camera_01', 'korean_fire_extinguisher_01', 'binder_notebook', 'wooden_crate_01', 'metal_stool_01', 'modular_airduct_rectangular_01',
  'vintage_telephone_wall_clock', 'office_notepads', 'worn_metal_rack', 'wooden_bookshelf_worn', 'rollershutter_door', 'ArmChair_01', 'Barrel_01', 'Barrel_02', 'ClassicNightstand_01',
  'CoffeeTable_01', 'Shelf_01', 'Sofa_01', 'WoodenTable_01', 'bleach_bottle', 'concrete_road_barrier', 'covered_car', 'desk_lamp_arm_01', 'dining_chair_02', 'electric_stove', 'hand_truck',
  'hanging_industrial_lamp', 'industrial_pastic_container', 'industrial_wall_lamp', 'korean_public_payphone_01', 'metal_tool_chest', 'multi_cleaner_5_litre', 'old_tyre', 'painted_wooden_cabinet',
  'painted_wooden_nightstand', 'plastic_broom', 'plastic_crate_01', 'plastic_jerrycan', 'portable_generator', 'power_box_01', 'propane_tank', 'side_table_01', 'standing_chalkboard_01',
  'steel_frame_shelves_02', 'street_rat', 'television_02', 'tool_cart', 'trashbag', 'utility_box_01', 'vintage_microwave', 'vintage_radio_transceiver', 'vintage_suitcase', 'vintage_wooden_drawer_01',
  'wall_clock', 'wooden_ladder',
  // 外場
  'dead_tree_trunk_02', 'dead_tree_trunk', 'shrub_03', 'shrub_04', 'weed_plant_02', 'nettle_plant', 'dry_branches_medium_01', 'large_iron_gate', 'street_lamp_01', 'water_manhole_cover', 'concrete_road_barrier_02', 'tree_stump_01'];

// 開始鍵可以按之前就要有的模型（其餘邊玩邊下載）
const BEFORE_START = new Set(['street_lamp_01', 'hotel_door', 'hotel_grille']);

class Game {
  constructor() {
    this.quality = getQuality();
    this.site = SITE; applySiteText();
    if (SITE.posters) Object.assign(DECAL_SITE, { posters: SITE.posters.list, footer: SITE.posters.footer, cross: SITE.posters.cross });
    document.body.classList.toggle('lowpost', !this.quality.post);
    this.hud = new MinimalHUD(IS_MOBILE, SITE.hud);
    if (IS_MOBILE) { $('hint-desktop').style.display = 'none'; $('hint-mobile').style.display = ''; }
    $('quality').value = this.quality.key; $('p-quality').value = this.quality.key;
    const onQ = (e) => { setQuality(e.target.value); location.reload(); };
    $('quality').onchange = onQ; $('p-quality').onchange = onQ;
    this.R = new RealisticRenderer($('c'), this.quality);
    this.scene = this.R.scene; this.camera = this.R.camera;
    this.audio = new SpatialAudioEngine();
    this.world = new CollisionWorld();
    this.state = 'title'; this.floor = 1; this.found = new Set(); this.flags = {};
    this.load().catch((e) => { console.error(e); this.hud.progress(1, '載入失敗：' + e.message); });
  }

  async load() {
    performance.setResourceTimingBufferSize?.(1500); // 離線快取要用完整的下載清單（預設只記 250 筆）
    const T0 = performance.now(), lap = (n) => (this.loadT = this.loadT || []).push([n, Math.round(performance.now() - T0)]);
    const A = (this.assets = new Assets(this.R.renderer, this.quality, (v) => !this.loaded && this.hud.progress(v * 0.92, `載入素材 ${Math.round(v * 100)}%`)));
    // 烘焙光照資料一開始就全部並行下載（原本是一層等一層，手機上最慢的一段）
    const bakeP = new URLSearchParams(location.search).has('nobake') || !SITE.bake ? Promise.resolve([])
      : fetch(import.meta.env.BASE_URL + 'baked/manifest.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
        .then((man) => Promise.all(Object.entries(man).map(([f, name]) => this.fetchBake(name).then((d) => [+f, d]).catch((e) => (console.warn('bake skipped', f, e), [+f, null])))));
    // 建築 PBR 材質（Poly Haven 4 通道：Albedo / Normal / AO-Roughness-Metal）
    const kM = (this.kM = {
      wallA: A.pbr('wall_paint_green', { key: 'wallA', color: 0xc4c8c0, repeat: 1.5 }),
      wallB: A.pbr('wall_tile_teal', { key: 'wallB', color: 0xc8cccc, repeat: 2.5, env: 1.4 }),
      wallC: A.pbr('wall_paint_cream', { key: 'wallC', color: 0xc2beb4, repeat: 1.5 }),
      tile: A.pbr('wall_tile_white', { key: 'tile', env: 1.6, color: 0xc8c6c0, repeat: 2 }),
      tileWall: null,
      paper: A.pbr('decrepit_wallpaper', { key: 'paper' }),
      pad: A.pbr('dirty_carpet', { key: 'pad', color: 0xbdb29a, normal: 1.5 }),
      floorLobby: A.pbr('floor_terrazzo', { key: 'floorLobby', env: 1.5, color: 0xb0aca4, repeat: 2.25 }),
      floorLino: A.pbr('floor_checker', { key: 'floorLino', env: 1.0, color: 0xa09d95 }),
      floorTile: A.pbr('floor_tile_ward', { key: 'floorTile', env: 1.3, color: 0xbcb8b0 }),
      floorBath: A.pbr('floor_hex_bath', { key: 'floorBath', env: 1.6, color: 0xb8b6b0, repeat: 2 }),
      floorConc: A.pbr('floor_concrete_garage', { key: 'floorConc', repeat: 0.7 }),
      stair: A.pbr('concrete_floor_worn_001', { key: 'stair', color: 0xa8a49c }),
      roof: A.pbr('concrete_floor_worn_001', { key: 'roof', color: 0x5f5d58 }),
      ceiling: A.pbr('ceiling_tile', { key: 'ceiling', color: 0xc8c6c0, repeat: 2.5 }),
      frame: A.pbr('metal_white_rust', { key: 'frame', color: 0xb8bab6, normal: 0.8 }),
      shutter: A.pbr('painted_metal_shutter', { key: 'shutter', metal: true }),
      rustyK: A.pbr('metal_rust', { key: 'rustyK' }),
      steelShelf: A.pbr('painted_metal_shutter', { key: 'steelShelf', metal: true, color: 0xcfd2d0 }),
      wood: A.pbr('wood_door_paint', { key: 'wood', color: 0xc0c0bc }),
      debris: A.pbr('concrete_debris', { key: 'debris' }),
      ground: A.pbr('floor_concrete_garage', { key: 'ground', color: 0x77746e, repeat: 0.7 }),
      conc: A.pbr('wall_concrete_raw', { key: 'conc', color: 0xa8a59e, repeat: 1.5 }),
      concCeil: A.pbr('concrete_floor_worn_001', { key: 'concCeil', color: 0x6e6c66 }),
      lineW: A.pbr('concrete_floor_worn_001', { key: 'lineW', color: 0xd8d2bc }),
    });
    kM.tileWall = kM.tile;
    if (SITE.Builder.materials) Object.assign(kM, SITE.Builder.materials(A, kM));
    // 磨損種類：建築面 0、金屬 1、油漆木頭 2（其餘道具 3）
    for (const [k, m] of Object.entries(kM)) m.userData.wear = ['frame', 'shutter', 'rustyK', 'steelShelf'].includes(k) ? 1 : k === 'wood' ? 2 : k === 'debris' ? 3 : 0;
    // 道具用（不含頂點色）的材質
    this.M = { door: kM.wood.clone(), rusty: kM.rustyK.clone(), rustyPaint: kM.frame.clone(), wood: kM.wood.clone(), debris: kM.debris.clone(), ceiling: kM.ceiling.clone(), carpet: kM.pad.clone() };
    this.M.door.color = new THREE.Color(0xa9b5ab);
    // 程序道具用的同材質複本（不帶頂點色）
    this.propM = { redPaint: (() => { const m = kM.frame.clone(); m.color.set(0x8e1c14); return m; })(), rusty: this.M.rusty, rustyPaint: this.M.rustyPaint, wood: this.M.wood, debris: this.M.debris, ceiling: this.M.ceiling, ground: kM.ground };
    // 程序道具共用的貼圖（避免純色「程式圖」感）：白漆生鏽金屬、髒污布料
    this.M.paintTex = A.pbr('metal_white_rust', { key: 'propPaint', normal: 0.9 });
    this.M.fabric = A.pbr('fabric_stained', { key: 'propFabric' });
    this.B = makeBasicMats({ rusty: this.M.rusty, carpet: this.M.carpet, paintTex: this.M.paintTex, fabric: this.M.fabric });
    const hdrP = Promise.all([A.hdri('debris_basement_corridor' + (this.quality.tex === '1k' ? '_s' : '')), A.hdri('rogland_moonlit_night')]);
    // 邊玩邊下載（預設）：這裡只先載手電筒與外場樹皮材質，其餘模型建好場景後依樓層下載；?nostream 改回全部先下載
    this.stream = !new URLSearchParams(location.search).has('nostream');
    this.wearLQ = this.quality.key === 'mobile' || this.quality.key === 'low';
    await Promise.all((this.stream ? ['hand_flashlight', 'tree_stump_01'] : MODELS).map((m) => A.model(m)));
    const [envHdr, skyHdr] = await hdrP;
    lap('assets'); this.hud.progress(0.94, '建構' + SITE.name);
    await new Promise((r) => setTimeout(r, 30));
    await this.setupScene(envHdr, skyHdr); lap('build');
    if (A.models.hand_flashlight) this.flash.attachHand(A.models.hand_flashlight);
    for (const [f, d] of await bakeP) if (d) { try { this.applyBake(f, d); } catch (e) { console.warn('bake skipped', f, e); } }
    lap('bake'); wearScene(this.scene, this.wearLQ, [this.flash.hand]);
    this.hud.progress(0.98, '編譯著色器');
    await new Promise((r) => setTimeout(r, 30));
    // 預先編譯所有樓層的 shader，避免進入新樓層時卡頓
    this.groups.forEach((g) => (g.visible = true));
    this.R.renderer.compile(this.scene, this.camera); lap('compile');
    this.captureProbe();
    this.updateVisibility(true); lap('probe');
    this.hud.progress(1, '');
    this.hud.ready();
    $('start').onclick = () => this.start();
    window.__game = this; this.loaded = true;
    if (this.stream) this.streamRest();
    // 把這次載入用到的素材交給離線快取保存（第一次開啟時 SW 尚未接手）
    if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ cache: performance.getEntriesByType('resource').map((e) => e.name) })).catch(() => {});
    if (import.meta.env.DEV) window.__exportFloor = (f) => this.exportFloorForBake(f);
  }

  /** 套用 Blender 烘焙的光照：以烘焙後的網格（含第二組 UV）取代該層的建築網格，材質加上 lightMap */
  async fetchBake(name) {
    const base = import.meta.env.BASE_URL + 'baked/' + name, small = this.quality.tex !== '2k';
    const [info, gltf, lm] = await Promise.all([
      fetch(base + '.json').then((r) => (r.ok ? r.json() : null)),
      this.assets.gltf.loadAsync(base + '.glb'),
      new THREE.TextureLoader().loadAsync(base + (small ? '_lm_1k.jpg' : '_lm.jpg')),
    ]);
    return info ? { info, gltf, lm } : null;
  }
  applyBake(f, { info, gltf, lm }) {
    lm.flipY = false; lm.channel = 1; lm.colorSpace = THREE.SRGBColorSpace;
    const cache = {};
    const matFor = (key) => {
      if (cache[key]) return cache[key];
      const m = this.kM[key].clone();
      if (key === 'frame') { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2; } // 門框跟牆的切面同一平面：固定門框在前，手電筒照才不會閃
      m.lightMap = lm; m.lightMapIntensity = info.scale * (info.boost ?? 1.0) * Math.PI; m.vertexColors = true;
      m.envMapIntensity = (m.envMapIntensity ?? 1) * 0.35;
      return (cache[key] = m);
    };
    const old = this.groups[f].children.filter((o) => o.name.startsWith(`kit|${f}|`));
    let n = 0;
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const key = o.name.replace(/^kit__/, '').split('.')[0].replace(/_\d+$/, '');
      if (!this.kM[key]) { console.warn('bake: unknown', o.name); return; }
      if (!o.geometry.attributes.uv1) { console.warn('bake: no uv1', o.name); return; }
      // meshopt 量化：頂點是正規化整數，縮放放在節點矩陣上，所以沿用節點的世界矩陣
      o.updateWorldMatrix(true, false);
      const mesh = new THREE.Mesh(o.geometry, matFor(key));
      mesh.name = `baked|${f}|${key}`; mesh.castShadow = mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false; mesh.matrix.copy(o.matrixWorld); mesh.matrixWorldNeedsUpdate = true;
      this.groups[f].add(mesh); n++;
    });
    if (n) old.forEach((o) => this.groups[f].remove(o));
    (this.baked = this.baked || {})[f] = { info, n, mats: Object.values(cache) };
    // 走廊濕地板：盒狀投影反射探針
    if (cache.floorLino) {
      const y = f * FH;
      const probe = new ReflectionProbe(this.R.renderer, this.scene, {
        pos: new THREE.Vector3(21, y + 1.4, 10), min: new THREE.Vector3(0, y - 0.05, 8.5), max: new THREE.Vector3(42, y + 3.3, 11.5),
        size: this.quality.tex === '2k' ? 256 : 128,
      });
      cache.floorLino.roughness = 0.35; probe.apply(cache.floorLino, 0.7, 12);
      probe.floor = f; probe.mats = [cache.floorLino];
      (this.probes = this.probes || []).push(probe);
    }
  }

  /** 拍攝反射探針：只顯示該層、關掉手電筒，隱藏使用探針的地板避免回饋迴圈 */
  captureProbe() {
    for (const pr of this.probes || []) this.captureOne(pr);
  }
  captureOne(pr) {
    const vis = this.groups.map((g) => g.visible);
    this.groups.forEach((g, i) => (g.visible = i === pr.floor));
    const hide = [this.flash.cone, this.flash.dust, this.flash.beam, this.flash.glow, this.flash.hand].filter(Boolean);
    this.groups[pr.floor].traverse((o) => { if (o.isMesh && pr.mats.includes(o.material)) hide.push(o); });
    const I = this.flash.spot.intensity, bI = this.flash.bounce.intensity; this.flash.spot.intensity = 0; this.flash.bounce.intensity = 0;
    pr.capture(hide);
    this.flash.spot.intensity = I; this.flash.bounce.intensity = bI;
    this.groups.forEach((g, i) => (g.visible = vis[i]));
    pr.captured = true;
  }

  /** 開發用：把某層的建築網格匯出成 GLB（給 Blender 烘焙光照）＋材質清單 */
  async exportFloorForBake(f) {
    const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
    const root = new THREE.Scene(), mats = {};
    this.groups[f].updateMatrixWorld(true);
    this.groups[f].traverse((o) => {
      if (!o.isMesh || !o.name.startsWith('kit|')) return;
      const key = o.name.split('|')[2], km = this.kM[key];
      const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
      const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: key, vertexColors: true }));
      mesh.name = 'kit__' + key; root.add(mesh);
      mats[key] = { map: km.map?.source?.data?.src || null, color: '#' + km.color.getHexString(), rough: km.roughness };
    });
    // 門片（關閉狀態）與大型道具當遮擋物
    const blk = (o, name) => { const b = new THREE.Box3().setFromObject(o); if (b.isEmpty()) return; const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); const m = new THREE.Mesh(new THREE.BoxGeometry(s.x, s.y, s.z), new THREE.MeshStandardMaterial({ name: 'blocker' })); m.position.copy(c); m.name = name; root.add(m); };
    for (const d of Object.values(this.doors)) if (d.floor === f) blk(d.leaf, 'blk_door');
    const glb = await new GLTFExporter().parseAsync(root, { binary: true });
    const b64 = btoa(new Uint8Array(glb).reduce((a, c) => a + String.fromCharCode(c), ''));
    return { b64, mats, lights: this.bakeLights.filter((l) => l.floor === f) };
  }

  async setupScene(envHdr, skyHdr) {
    const scene = this.scene;
    this.R.setEnvironment(envHdr, 0.3);
    this.skyTex = skyHdr;
    this.R.setBackground(skyHdr, 0.06);
    this.groups = Array.from({ length: LEVELS }, () => { const g = new THREE.Group(); scene.add(g); return g; });
    this.outside = new THREE.Group(); scene.add(this.outside);
    this.hemi = new THREE.HemisphereLight(0x2a3748, 0x0c0a08, 0.25); scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0x8fa6d8, 0.0); this.moon.position.set(-6, 52, -48); scene.add(this.moon);
    this.moon.target.position.set(24, 0, 3); scene.add(this.moon.target);
    { const sc = this.moon.shadow.camera; sc.left = -50; sc.right = 50; sc.top = 50; sc.bottom = -50; sc.near = 10; sc.far = 140; this.moon.shadow.mapSize.set(2048, 2048); this.moon.shadow.bias = -0.0006; this.moon.shadow.normalBias = 0.04; }
    this.moon.castShadow = this.quality.tex === '2k' && this.quality.shadows;
    this.eventLight = new THREE.PointLight(0xcfe0ff, 0, 7, 2); scene.add(this.eventLight);
    this.flash = new FlashlightRig(scene, this.camera, this.quality);
    this.controller = new FirstPersonController(this.camera, this.world, $('c'));
    this.interact = new InteractionManager(this.camera, this.world, this.hud);
    this.interact.onDoor = (d, fast) => this.useDoor(d, fast);
    this.decals = new DecalPopulator();
    const frosted = new THREE.MeshPhysicalMaterial({ color: 0xc9d2cf, roughness: 0.55, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    // 老鏡子：銀層剝落的斑點、邊緣發黑、污垢與裂痕（純反射在室內只會是一片黑）
    const mirrorMat = (() => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
      const rc = document.createElement('canvas'); rc.width = rc.height = 256; const r2 = rc.getContext('2d');
      let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      c.fillStyle = '#9ca2a2'; c.fillRect(0, 0, 256, 256); r2.fillStyle = '#1a1a1a'; r2.fillRect(0, 0, 256, 256);
      // 邊緣銀層氧化
      const gr = c.createRadialGradient(128, 128, 60, 128, 128, 190); gr.addColorStop(0, 'rgba(40,36,30,0)'); gr.addColorStop(1, 'rgba(40,36,30,0.85)'); c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
      const gr2 = r2.createRadialGradient(128, 128, 60, 128, 128, 190); gr2.addColorStop(0, 'rgba(200,200,200,0)'); gr2.addColorStop(1, 'rgba(200,200,200,0.9)'); r2.fillStyle = gr2; r2.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 90; i++) { // 剝落斑點
        const x = rnd() * 256, y = rnd() * 256, rr = 1 + rnd() * rnd() * 16, edge = Math.min(x, y, 256 - x, 256 - y) < 50;
        if (!edge && rnd() < 0.6) continue;
        c.fillStyle = `rgba(${30 + rnd() * 30},${28 + rnd() * 25},${22 + rnd() * 20},${0.6 + rnd() * 0.4})`; c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill();
        r2.fillStyle = '#d0d0d0'; r2.beginPath(); r2.arc(x, y, rr, 0, 7); r2.fill();
      }
      for (let i = 0; i < 1400; i++) { const x = rnd() * 256, y = rnd() * 256; c.fillStyle = `rgba(70,62,50,${rnd() * 0.25})`; c.fillRect(x, y, 1 + rnd() * 3, 1 + rnd() * 3); r2.fillStyle = `rgba(150,150,150,${rnd() * 0.5})`; r2.fillRect(x, y, 2, 2); }
      // 裂痕
      c.strokeStyle = 'rgba(20,18,16,0.8)'; c.lineWidth = 1; r2.strokeStyle = '#ffffff'; r2.lineWidth = 2;
      const cx = 90 + rnd() * 80, cy = 70 + rnd() * 100;
      for (let k = 0; k < 7; k++) { let x = cx, y = cy, a = rnd() * 6.28; c.beginPath(); c.moveTo(x, y); r2.beginPath(); r2.moveTo(x, y); for (let j = 0; j < 8; j++) { a += (rnd() - 0.5) * 0.7; x += Math.cos(a) * 18; y += Math.sin(a) * 18; c.lineTo(x, y); r2.lineTo(x, y); } c.stroke(); r2.stroke(); }
      const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; const rough = new THREE.CanvasTexture(rc);
      const m = new THREE.MeshStandardMaterial({ map, roughnessMap: rough, color: 0xffffff, metalness: 0.85, roughness: 1, envMapIntensity: 2.2 });
      m.userData.noWear = true; return m;
    })();
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xd6ccb2, roughness: 0.92, side: THREE.DoubleSide, emissive: 0x15120c });
    const ctx = {
      assets: this.assets, world: this.world, decals: this.decals, interact: this.interact, groups: this.groups, outside: this.outside,
      M: this.M, B: this.B, frosted, mirrorMat, paperMat, hud: this.hud,
      kitMats: this.kM, // 建築合併網格（頂點色髒污）
      kM: new Proxy(this.kM, { get: (t, k) => this.propM[k] || t[k] }), // 程序道具（無頂點色）
      onEvent: (e) => this.onEvent(e), crawl: (o) => this.crawl(o), climb: (o) => this.climb(o),
    };
    const { anchors, doors, bakeLights } = new SITE.Builder(ctx).build();
    this.bakeLights = bakeLights;
    this.anchors = anchors; this.doors = doors;
    // 邊玩邊下載
    if (this.stream) {
      // 開場站在停車場：開始前只等眼前的路燈與建築上的門窗；其餘由 streamRest 在標題畫面與走向大門時於背景補上
      const first = [this.outside, this.groups[1]].flatMap((g) => this.assets.pendingIn(g)).filter((p) => BEFORE_START.has(p.userData.stream));
      await Promise.all([...new Set(first.map((ph) => ph.userData.stream))].map((n) => this.assets.model(n)));
      for (const ph of first) this.assets.fill(ph);
      this.hud.progress(0.94, '建構' + SITE.name);
    }
    // 不串流（?nostream、烘焙）時，把清單外、建構時才用到的模型一次補齊
    if (!this.stream) {
      const all = [this.outside, ...this.groups].flatMap((g) => this.assets.pendingIn(g));
      await Promise.all([...new Set(all.map((ph) => ph.userData.stream))].map((n) => this.assets.model(n)));
      for (const ph of all) this.assets.fill(ph);
    }
    this.builtKids = new WeakSet([...this.groups, this.outside].flatMap((g) => g.children)); // 建築本身的物件（之後靈異事件加進來的不能合併）
    // 靜態合併小道具（不改畫面，只減少 draw call）；?nobatch 可關閉比較
    if (!new URLSearchParams(location.search).has('nobatch') && !new URLSearchParams(location.search).has('nobake')) {
      const prot = (this.batchProt = [anchors, doors, this.interact.items, bakeLights]);
      const st = [batchStatic(this.groups, prot), batchStatic([this.outside], prot, { cells: true })];
      console.info('static batch', st);
    }
    // 距離剔除：每層把道具中心算好，只畫目前樓層附近的道具；上下層只留樓梯間的
    this.cullList = this.groups.map((g) => this.cullEntries(g));
    this.cullOut = this.cullEntries(this.outside);
    this.cullT = 0;
    this.atmo = new Atmosphere(this, anchors);
    this.sight = new Sightings(this); // 遠處一閃的鬼影（共用）
    this.sight.prepare([['apparition_a.png', 1.68], ['apparition_b.png', 1.68], ...(anchors.hotel ? [['burnt_guest.png', 1.74, 0x9a948e]] : [])]);
    this.director = new ParanormalDirector(this, anchors);
    this.omens = new AmbientOmens(this);
    this.haunts = new RandomHaunts(this, anchors);
    this.tasks = new Tasks(this, anchors.tasks);
    // 互動：病歷、結局、資訊
    for (const it of this.interact.items) {
      if (it.type === 'note') it.action = () => this.readNote(it);
      if (it.type === 'final') it.action = () => this.finalNote(it);
    }
    this.controller.onStep = (run) => {
      const p = this.controller.pos.clone(); p.y += 0.05;
      this.audio.footstep(p, this.atmo.inWater(this.controller.pos, this.floor) ? 'water' : 'concrete', run);
    };
    // 開場：站在鐵門內的停車場，面向整棟醫院
    const sp = anchors.spawn || [17.5, FH - 0.13, -27, Math.PI];
    this.controller.teleport(sp[0], sp[1], sp[2], sp[3]);
    this.bindInput();
  }

  /** 可剔除清單：建築時就有的，加上背景補上的模型與合併網格（靈異事件之後加進來的不碰） */
  cullEntries(g) { return cullEntries(g, (o) => this.builtKids.has(o) || o.name.startsWith('batch|')); }

  /**
   * 邊玩邊下載：開始鍵可以按之後才跑。先讓東西都就位，再補畫質：
   * 1. 模型：出生點附近的室外 → 目前樓層（在室外時是 1F）→ 遠處的室外 → 靈異圖 → 其餘樓層（離玩家近的先）
   * 2. 建築貼圖換成原本畫質：室外 → 各樓層（離玩家近的先）
   * 3. 手機：模型貼圖換成原本畫質，順序同上
   */
  async streamRest() {
    const A = this.assets, t0 = performance.now(), used = new Map();
    this.streamLog = [];
    const log = (f, s, sync = 0) => this.streamLog.push({ f, dl: Math.round(performance.now() - s) - sync, sync, at: Math.round(performance.now() - t0) });
    const models = async (name, group, phs) => {
      const s = performance.now(), names = [...new Set(phs.map((ph) => ph.userData.stream))];
      used.set(group, [...(used.get(group) || []), ...names]);
      await Promise.all(names.map((n) => A.model(n)));
      log(name, s, phs.length ? await this.fillFloor(group, phs) : 0);
    };
    // 每次都挑離玩家目前樓層最近的
    const eachFloor = async (skip, fn) => {
      const left = new Set(this.groups.map((_, f) => f).filter((f) => f !== skip));
      while (left.size) { const f = [...left].sort((a, b) => Math.abs(a - this.floor) - Math.abs(b - this.floor) || b - a)[0]; left.delete(f); await fn(f); }
    };

    const v = new THREE.Vector3(), sp = this.anchors.spawn || [17.5, 0, -27];
    await models('near', this.outside, A.pendingIn(this.outside).filter((ph) => { ph.getWorldPosition(v); return Math.hypot(v.x - sp[0], v.z - sp[2]) < 26; }));
    const here = this.floor;
    await models(here, this.groups[here], A.pendingIn(this.groups[here]));
    await models('far', this.outside, A.pendingIn(this.outside));
    releaseHauntArt();
    await eachFloor(here, (f) => models(f, this.groups[f], A.pendingIn(this.groups[f])));
    await A.warm(this.scene);
    this.modelsDone = true;

    let s = performance.now();
    await A.upgrade(A.loTextures(this.outside)); log('tex out', s);
    await eachFloor(-1, async (f) => { s = performance.now(); await A.upgrade(A.loTextures(this.groups[f])); log('tex ' + f, s); });
    await A.upgrade(A.allLo()); // 沒掛在樓層上的（例如道具備用材質）
    const hi = async (g) => { for (const n of [...BEFORE_START, ...(used.get(g) || [])]) await A.upgradeModel(n); };
    s = performance.now(); await hi(this.outside); log('hi out', s);
    await eachFloor(-1, async (f) => { s = performance.now(); await hi(this.groups[f]); log('hi ' + f, s); });
    this.streamDone = true;
    // 背景下載的模型也交給離線快取
    if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ cache: performance.getEntriesByType('resource').map((e) => e.name) })).catch(() => {});
  }

  /** 把一層下載好的模型放進場景：加磨損 shader、合併靜態網格，背景編譯 shader 後才顯示，避免換樓層時卡頓 */
  async fillFloor(g, phs) {
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    const t0 = performance.now(), f = this.groups.indexOf(g), fresh = [];
    for (const ph of phs) { const c = this.assets.fill(ph); if (c) fresh.push(c); }
    wearScene(g, this.wearLQ);
    const before = new Set(g.children);
    for (const o of g.children) if (o._culled) o._culled = false; // 被剔除的也要能合併
    // 只合併剛放進來的模型；開場後才加進樓層的物件（靈異事件、娃娃等會被程式移動）不能動
    if (this.batchProt) batchStatic([g], this.batchProt, { tops: [...new Set(phs.map((ph) => { let o = ph; while (o.parent && o.parent !== g) o = o.parent; return o; }))].filter((o) => o.parent === g && this.builtKids.has(o)), cells: g === this.outside });
    for (const o of g.children) if (!before.has(o)) fresh.push(o);
    for (const o of fresh) if (o.parent) o.visible = false;
    const ms = Math.round(performance.now() - t0);
    try {
      await Promise.race([this.R.renderer.compileAsync(g, this.camera, this.scene), new Promise((r) => setTimeout(r, 8000))]);
    } catch (e) { console.warn('compile', e); }
    await this.assets.warm(g);
    for (const o of fresh) o.visible = true;
    if (f >= 0) this.cullList[f] = this.cullEntries(g); else this.cullOut = this.cullEntries(g);
    this.cullT = 0;
    return ms;
  }

  bindInput() {
    const c = $('c');
    addEventListener('keydown', (e) => {
      if (this.state === 'title' || this.state === 'ending') return;
      if (e.code === 'KeyE' && !e.repeat) this.pressE();
      if (e.code === 'KeyF' && !e.repeat) this.fDown();
      if (e.code === 'Escape' && this.state === 'playing') this.setPause(true);
    });
    addEventListener('keyup', (e) => { if (e.code === 'KeyF') this.fUp(); });
    c.addEventListener('click', () => { if (this.state === 'playing' && !IS_MOBILE && !this.hud.noteOpen) c.requestPointerLock?.(); });
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && this.state === 'playing' && !IS_MOBILE && !this.hud.noteOpen && !this.controller.script) this.setPause(true);
    });
    const bE = $('btn-e'), bF = $('btn-f');
    bE.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.pressE(); }, { passive: false });
    bF.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.fDown(); }, { passive: false });
    bF.addEventListener('touchend', (e) => { e.preventDefault(); this.fUp(); });
    $('btn-p').addEventListener('click', () => this.setPause(true));
    $('btn-p').addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.setPause(true); }, { passive: false });
    $('note').addEventListener('click', () => this.closeNote());
    $('files-btn').onclick = (e) => { e.stopPropagation(); $('files').classList.toggle('on'); };
    $('resume').onclick = () => { this.setPause(false); if (!IS_MOBILE) c.requestPointerLock?.(); };
    $('restart').onclick = () => location.reload();
    $('again').onclick = () => location.reload();
    $('again-top').onclick = () => location.reload();
    $('sens').oninput = (e) => { const v = +e.target.value; this.controller.lookSens = 0.0022 * v; this.controller.touchSens = 0.0048 * v; };
  }
  fDown() { this.fT = performance.now(); this.focusHold = setTimeout(() => { this.focusing = true; }, 280); }
  fUp() {
    clearTimeout(this.focusHold);
    if (this.focusing) { this.focusing = false; return; }
    if (this.fT) { const on = this.flash.toggle(); this.audio.click(); this.hud.battery(on); }
    this.fT = 0;
  }

  start() {
    this.audio.init();
    this.hud.showGame(); this.state = 'playing'; document.body.classList.add('playing');
    this.controller.enabled = true;
    if (IS_MOBILE) { document.documentElement.requestFullscreen?.().catch(() => {}); screen.orientation?.lock?.('landscape').catch(() => {}); }
    else $('c').requestPointerLock?.();
    this.startTime = performance.now();
    this.hud.objective(OBJECTIVES.outside);
    this.hud.floorLabel(1);
    this.outdoor = true; this.updateVisibility();
    setTimeout(() => this.hud.subtitle('……' + SITE.name + '。', 3), 1200);
    this.audio.setZone(1, true);
  }

  /** 病歷夾：暫停畫面裡重讀撿過的病歷與畫 */
  buildFiles() {
    const box = $('files'); box.innerHTML = '';
    const list = [...NOTES.filter((n) => this.found.has(n.id)), ...(this.tasks?.seenStory || [])];
    $('files-btn').textContent = `${SITE.files}（${this.found.size} / ${NOTES.length}）`;
    if (!list.length) { box.innerHTML = `<div class="empty">還沒有撿到任何${SITE.docs.slice(0, 2)}。</div>`; return; }
    for (const n of list) {
      const b = document.createElement('button'); b.textContent = n.title;
      b.onclick = () => { this.setPause(false); this.hud.showNote(n, n.img ? undefined : this.found.size, NOTES.length); if (document.pointerLockElement) document.exitPointerLock(); this.controller.enabled = false; };
      box.appendChild(b);
    }
  }
  setPause(on) {
    if (this.state !== 'playing' && this.state !== 'paused') return;
    if (on) { this.buildFiles(); $('files').classList.remove('on'); }
    this.state = on ? 'paused' : 'playing'; this.hud.pause(on); this.controller.enabled = !on;
    if (this.audio.ctx) on ? this.audio.ctx.suspend() : this.audio.ctx.resume();
  }

  pressE() {
    if (this.state !== 'playing') return;
    if (this.hud.noteOpen) { this.closeNote(); return; }
    if (this.controller.script || this.tasks?.scare) return;
    const fast = this.controller.run || Math.hypot(this.controller.joy.x, this.controller.joy.y) > 0.9;
    const it = this.interact.current;
    if (it?.cond && !it.cond(this.controller.pos)) return;
    this.interact.trigger(fast);
  }

  useDoor(d, fast) {
    if (d.locked) {
      this.audio.doorRattle(d.center); this.controller.impulse(0.15);
      if (d.needsKey) { this.hud.subtitle(SITE.lockedHint || '鎖住了……院長應該有鑰匙。', 2.6); if (!this.flags.needKey) { this.flags.needKey = true; this.hud.objective(OBJECTIVES.needKey); } }
      else if (d === this.doors.w1chain) this.hud.subtitle('鐵鍊纏死了。', 1.8);
      return;
    }
    if (d.needsKey && !this.flags.roofOpened) { this.flags.roofOpened = true; this.hud.objective(OBJECTIVES.gotKey); }
    const wasOpen = d.open;
    d.toggle(fast);
    if (!wasOpen) { this.audio.doorCreak(d.center, d.metal ? 1.2 : 1.8, fast); this.controller.impulse(0.08); }
    else setTimeout(() => this.audio.doorClose(d.center), fast ? 350 : 800);
  }

  crawl(o) {
    this.audio.cloth();
    this.controller.playScript({ points: o.points, duration: 2.8, heights: o.heights, lookYaw: o.yaw, bobAmp: 0.015, onStep: () => this.audio.cloth(), onDone: () => o.done && this.onEvent(o.done) });
  }
  climb(o) {
    this.controller.playScript({ points: o.points, duration: o.duration, heights: o.heights, lookYaw: o.yaw, bobAmp: 0.03, onStep: () => this.audio.ladderStep(), onDone: () => o.done && this.onEvent(o.done) });
  }

  onEvent(e) {
    if (e === 'crawled' && !this.flags.crawled) { this.flags.crawled = true; this.hud.objective(OBJECTIVES.crawled); }
    if (e === 'blocked') { this.hud.subtitle(this.floor === 1 ? '塌了……只能往下。' : '上不去了。', 2.2); if (this.floor === 1 && !this.flags.goB1) { this.flags.goB1 = true; this.hud.objective(OBJECTIVES.goB1); } }
    if (e === 'corridorBlocked') this.hud.subtitle('過不去……', 1.8);
    if (e === 'frontBoarded') this.hud.subtitle('釘死了……繞過去看看。', 2.4);
    if (e === 'enteredHospital' && !this.flags.entered) { this.flags.entered = true; this.hud.objective(OBJECTIVES.start); }
    if (e === 'gateLocked') this.hud.subtitle('鎖死了。', 1.8);
    if (e === 'shutterStuck') this.hud.subtitle('鏽死了。', 1.8);
    
    if (e === 'crawledB1' && !this.flags.crawledB1) { this.flags.crawledB1 = true; this.hud.objective(OBJECTIVES.garbage); }
    if (e === 'key') { this.tasks.keyTaken(); this.hud.subtitle('拿到頂樓的鑰匙了。', 3); this.hud.objective(OBJECTIVES.gotKey); this.audio.click(); }
    if (e === 'roof') { this.hud.objective(OBJECTIVES.roof); this.hud.subtitle('……風。', 2); }
  }

  readNote(it) {
    const n = NOTES.find((x) => x.id === it.id);
    this.found.add(it.id); this.audio.paper();
    this.hud.showNote(n, this.found.size, NOTES.length);
    if (document.pointerLockElement) document.exitPointerLock();
    this.controller.enabled = false;
  }
  closeNote() {
    if (!this.hud.noteOpen) return;
    this.hud.hideNote(); this.controller.enabled = this.state === 'playing';
    if (!IS_MOBILE && this.state === 'playing') $('c').requestPointerLock?.();
    if (this.pendingEnding) { this.pendingEnding = false; this.ending(); }
    this.tasks?.noteClosed();
  }
  finalNote(it) {
    it.enabled = false; this.audio.paper();
    this.hud.showNote(FINAL_NOTE); this.controller.enabled = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.pendingEnding = true;
  }
  ending() {
    this.state = 'ending'; this.controller.enabled = false;
    this.hud.fade(true);
    setTimeout(() => {
      const s = Math.floor((performance.now() - this.startTime) / 1000);
      this.hud.ending({ time: `${Math.floor(s / 60)} 分 ${s % 60} 秒`, notes: this.found.size, notesTotal: NOTES.length, events: [...this.director.witnessed], allEvents: ALL_EVENTS });
      this.hud.fade(false);
    }, 1600);
  }

  /**
   * 每 0.2 秒決定要畫哪些東西：
   * - 目前樓層：小道具近處才畫；大件遠一點也畫
   * - 上下樓層：只畫樓梯洞口附近的（其他窗戶外觀本來就用暗面代替）
   * - 室外：人在室內時只留建築外殼、地面、大樹；在室外依大小與距離
   */
  cullProps() {
    const cam = this.camera.position, f = this.floor, R = IS_MOBILE ? 15 : 24, far = IS_MOBILE ? 26 : 60, out = this.outdoor;
    for (let i = Math.max(0, f - 1); i <= Math.min(this.groups.length - 1, f + 1); i++) {
      const holes = i === f ? null : this.anchors.holes?.[Math.max(i, f)] || [];
      const open = holes?.filter((h) => cam.x > h[0] - 9 && cam.x < h[1] + 9 && cam.z > h[2] - 9 && cam.z < h[3] + 9);
      for (const it of this.cullList[i]) {
        const d = it.c.distanceTo(cam) - it.r;
        let show = d < (it.small ? R : far);
        if (show && open) show = open.some((h) => it.c.x + it.r > h[0] - 1.5 && it.c.x - it.r < h[1] + 1.5 && it.c.z + it.r > h[2] - 1.5 && it.c.z - it.r < h[3] + 1.5);
        setCulled(it.o, !show);
      }
    }
    const small = f === ROOF ? 30 : out ? (IS_MOBILE ? 32 : 70) : IS_MOBILE ? 9 : 28;
    for (const it of this.cullOut) setCulled(it.o, it.r < 6 && it.c.distanceTo(cam) - it.r > small);
  }

  updateVisibility(force) {
    const f = this.floor;
    this.groups.forEach((g, i) => { g.visible = Math.abs(i - f) <= 1 || (i === ROOF && f >= ROOF - 1); });
    this.outside.visible = f >= 1; // 從樓上窗戶也看得到外場
    const out = this.outdoor && f >= 1 && f < ROOF;
    // 在室外（地面或陽台）：只畫所在樓層，其他樓層由外牆皮與窗內暗面代替
    if (out) this.groups.forEach((g, i) => { g.visible = i === f; });
    const roof = f === ROOF || out;
    this.moon.intensity = out ? 1.5 : roof ? 0.55 : 0.0;
    const inHemi = SITE.light?.hemi ?? 0.25, inEnv = SITE.light?.env ?? 0.3; // 室內底光：各景點可調
    this.hemi.intensity = out ? 0.55 : inHemi;
    // 月光陰影：桌機固定開（避免切換時重編 shader），只在室外更新陰影圖
    this.moon.shadow.autoUpdate = out && this.moon.castShadow;
    this.R.scene.backgroundIntensity = out ? 0.16 : roof ? 0.13 : 0.06;
    this.R.scene.fog.density = out ? 0.02 : roof ? 0.028 : 0.055;
    this.R.scene.environmentIntensity = out ? 0.5 : roof ? 0.45 : inEnv;
    WEAR_ENV.value = out || roof ? 1 : 0.1; // 室內：積水、亮面只反射手電筒，不反射夜空
    // 從室外（或屋頂）看進建築內部時，內部仍用室內的光照（半球光 0.25、環境 0.3、反射 0.1、無月光），開手電筒才看得到
    WEAR_IN.value.set(inHemi / this.hemi.intensity, inEnv / this.R.scene.environmentIntensity, 0.1 / WEAR_ENV.value, this.moon.intensity > 0 ? 0 : 1);
  }

  /** 是否在建築外（地面、陽台、中庭、逃生梯）：各景點的建築可以不是長方形 */
  isOutdoor(p, f) {
    if (f < 1 || f >= ROOF) return false;
    if (this.anchors.inside) return !this.anchors.inside(p.x, p.z, f);
    return p.x < -0.3 || p.x > 48.3 || p.z < -0.3 || p.z > 20.3;
  }

  tick(dt, t) {
    if (this.state === 'playing' || this.state === 'ending') {
      this.controller.update(dt, t);
      const cpos = this.controller.pos, nf = this.anchors.floorAt?.(cpos) ?? Math.max(0, Math.min(ROOF, Math.floor((cpos.y + 0.6) / FH)));
      const cp = this.controller.pos, od = this.isOutdoor(cp, nf);
      if (od !== !!this.outdoor && nf === this.floor) { this.outdoor = od; this.updateVisibility(); this.audio.setZone(nf, od); }
      this.anchors.exterior?.update(dt, this.camera.position, nf);
      if (nf !== this.floor) {
        this.floor = nf; this.outdoor = this.isOutdoor(cp, nf); this.updateVisibility(); this.hud.floorLabel(nf); this.audio.setZone(nf, nf === ROOF || this.outdoor);
        const key = 'fl' + nf;
        if (!this.flags[key] && OBJECTIVES.floors[nf]) { this.flags[key] = true; this.hud.objective(OBJECTIVES.floors[nf]); }
      }
      this.flash.focus += ((this.focusing ? 1 : 0) - this.flash.focus) * (1 - Math.exp(-dt * 6));
      this.flash.update(dt, t, this.controller.bob, this.world);
      // 反彈光距離：使用碰撞世界射線
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.flash.holder.quaternion);
      const hit = this.world.raycast(this.flash.holder.position, dir, 12);
      // 近距離自動壓光（模擬相機自動曝光，避免貼牆時光斑過曝）
      const nearK = THREE.MathUtils.clamp(Math.pow(Math.max(0, hit - 0.2) / 3.4, 1.5), 0.1, 1);
      this.flash.nearK = (this.flash.nearK ?? 1) + (nearK - (this.flash.nearK ?? 1)) * (1 - Math.exp(-dt * 8));
      this.flash.spot.intensity *= this.flash.nearK;
      this.flash.bounce.position.copy(this.flash.holder.position).addScaledVector(dir, Math.max(0.3, hit - 0.35));
      this.flash.bounce.intensity = (this.flash.spot.intensity / this.flash.baseIntensity) * 1.1 * THREE.MathUtils.clamp(2.5 / (hit + 0.4), 0.12, 1.3);
      this.flash.cone.scale.z = THREE.MathUtils.clamp(hit / 6.5, 0.08, 1);
      const it = this.interact.current;
      this.interact.update(dt, this.floor, !!this.controller.script || this.hud.noteOpen);
      if (this.interact.current?.cond && !this.interact.current.cond(this.controller.pos)) this.interact.setCurrent(null);
      this.cullT -= dt; if (this.cullT <= 0) { this.cullT = 0.2; this.cullProps(); }
      this.sight.update(dt, t);
      this.director.update(dt, t);
      this.omens.update(dt);
      this.haunts.update(dt, t);
      this.tasks.update(dt, t);
      this.atmo.update(dt, t, this.floor, this.camera.position);
      this.audio.updateListener(this.camera);
      this.audio.tick(t, this.camera.position);
      // 3F 手術室無影燈事件
      if (this.anchors.orLamp) { const s = this.anchors.lights.find((l) => l.mode === 'orlamp'); this.anchors.orLamp.emissiveIntensity = s?.current ? 3 * s.current : 0; }
      // 最終場景：靠近輪椅時自動淡出提示
    } else if (this.state === 'title') {
      // 標題畫面背景：緩慢環顧大廳
      this.controller.yaw = Math.PI + Math.sin(t * 0.1) * 0.5;
      this.controller.update(dt, t);
      this.flash.update(dt, t, this.controller.bob, this.world);
      this.atmo?.update(dt, t, 1, this.camera.position);
    }
    this.R.render(dt);
  }
}

const game = new Game();
// 離線快取（只在正式版）：第二次開始幾乎不用重新下載素材
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('sw', e)));
const clock = new THREE.Clock();
let t = 0;
function loop() {
  requestAnimationFrame(loop);
  const raw = clock.getDelta(), dt = Math.min(raw, 0.05);
  if (IS_MOBILE && game.state === 'playing' && game.R) (game.autoRes ||= new AutoRes(game.R.renderer, game.quality.pixelRatio)).update(raw);
  t += dt;
  if (game.groups) game.tick(dt, t);
}
loop();
