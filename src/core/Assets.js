// 素材載入：Poly Haven 4 通道 PBR（Albedo / Normal / ARM=AO+Roughness+Metal）、GLB 模型、HDRI
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

import LO_MODELS from './loModels.json';
import SMALL from './mobileModels.json'; // 手機減面模型（scripts/make_mobile_models.mjs）；值 1＝先放小貼圖，之後補畫質

const BASE = import.meta.env.BASE_URL;
const LO = new Set(LO_MODELS);

// 飯店新加的材質還沒有 KTX2 版本：手機改讀 1k jpg
const NO_KTX = /textures\/(herringbone_parquet|marble_01|wood_floor_worn|floral_jacquard|marble_mosaic_tiles|velour_velvet|worn_tile_floor|oak_veneer_01|long_white_tiles)\//;
// 真實折射玻璃（transmission）會讓整個場景每格多畫一遍：手機改成一般半透明玻璃
function cheapGlass(m) {
  if (!m || !(m.transmission > 0)) return;
  const c = m.color, tint = 1 - Math.min(c.r, c.g, c.b); // 顏色越深的玻璃（酒瓶、紅酒）越不透明
  m.transmission = 0; m.transmissionMap = null; m.thickness = 0; m.thicknessMap = null;
  m.transparent = true; m.opacity = 0.25 + tint * 0.55; m.depthWrite = false; m.needsUpdate = true;
}

export class Assets {
  constructor(renderer, quality, onProgress) {
    this.renderer = renderer;
    this.quality = quality;
    this.manager = new THREE.LoadingManager();
    this.manager.onProgress = (_u, loaded, total) => onProgress?.(loaded / total);
    this.texLoader = new THREE.TextureLoader(this.manager);
    this.gltf = new GLTFLoader(this.manager).setMeshoptDecoder(MeshoptDecoder);
    this.hdr = new HDRLoader(this.manager);
    this.imgLoader = new THREE.ImageLoader();
    this.lazy = !new URLSearchParams(location.search).has('nostream');
    this.materials = {};
    this.models = {};
    this.maxAniso = renderer.capabilities.getMaxAnisotropy();
    // 手機畫質改用 GPU 壓縮貼圖（KTX2）：顯示記憶體約為 JPG/WebP 的 1/4～1/6，手機較不會發燙、卡頓或閃退。
    // 下載量較大，但有離線快取，只有第一次要下載。?jpg 可改回原本的 JPG/WebP 比較。
    this.useKtx2 = quality.tex === '1k' && !new URLSearchParams(location.search).has('jpg');
    if (this.useKtx2) {
      this.ktx2 = new KTX2Loader(this.manager).setTranscoderPath(BASE + 'basis/').detectSupport(renderer);
      this.gltf.setKTX2Loader(this.ktx2);
    }
  }

  /** KTX2 貼圖：先回傳空的壓縮貼圖（版本 0 不會上傳），載入後填入資料，材質的 shader 不必重編 */
  ktx(path) {
    const t = new THREE.CompressedTexture([], 0, 0);
    this.ktx2.load(BASE + path, (k) => {
      if (t.userData.full) return; // 已經換成原本畫質
      t.mipmaps = k.mipmaps; t.image = k.image; t.format = k.format; t.type = k.type;
      t.minFilter = k.minFilter; t.magFilter = k.magFilter; t.generateMipmaps = false;
      t.colorSpace = k.colorSpace; t.flipY = false; t.needsUpdate = true;
    }, undefined, (e) => { console.warn('ktx2 failed', path, e); if (t.userData.hi) this.upgrade([t]); }); // 小尺寸版載不到就直接載原圖
    return t;
  }

  /**
   * 貼圖分兩段：開始前只載小尺寸版（lo_*，一張約 5～80 KB），進遊戲後由 upgrade() 換成原本畫質。
   * 換的是同一個 Texture 物件的內容，所以共用它的材質、shader 都不用動。
   */
  tex(path, srgb) {
    const ktx = this.useKtx2 && !NO_KTX.test(path), lo = this.lazy ? path.replace(/\/[12]k_/, '/lo_') : path;
    let t;
    if (ktx) t = this.ktx(lo.replace(/\.jpg$/, '.ktx2'));
    else if (this.lazy) {
      t = new THREE.Texture();
      this.texLoader.load(BASE + lo, (k) => { if (!t.userData.full) { t.image = k.image; t.needsUpdate = true; } }, undefined, () => this.upgrade([t]));
    } else t = this.texLoader.load(BASE + path);
    if (this.lazy) t.userData.hi = ktx ? path.replace(/\.jpg$/, '.ktx2') : path;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, this.maxAniso);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** root 底下的材質裡，還在用小尺寸版的貼圖 */
  loTextures(root) {
    const set = new Set();
    root.traverse((o) => {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m) for (const k of ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap']) if (m[k]?.userData.hi) set.add(m[k]);
      }
    });
    return [...set];
  }
  allLo() { return Object.values(this.materials).flatMap((m) => [m.map, m.normalMap, m.aoMap]).filter((t) => t?.userData.hi); }
  /** 把貼圖換成原本畫質：同時下載 6 張，每一格畫面最多換一張，避免卡頓 */
  async upgrade(list) {
    const q = list.filter((t) => t.userData.hi);
    const one = async (t) => {
      const path = t.userData.hi; delete t.userData.hi;
      try {
        if (path.endsWith('.ktx2')) {
          const k = await this.ktx2.loadAsync(BASE + path);
          await this.swapSlot();
          t.dispose(); // GPU 上的舊貼圖尺寸不同，要先釋放
          t.userData.full = true;
          t.mipmaps = k.mipmaps; t.image = k.image; t.format = k.format; t.type = k.type; t.minFilter = k.minFilter; t.magFilter = k.magFilter;
        } else {
          // 畫面上正在用的：在背景執行緒解碼成 ImageBitmap 再上傳，避免 2K 圖解碼卡住畫面；上傳後就釋放。
          // 還沒用到的：維持一般圖片，等第一次畫到才上傳，不先佔記憶體。
          const live = !!this.renderer.properties.get(t).__webglTexture && 'createImageBitmap' in window;
          if (live) {
            const r = await fetch(BASE + path); if (!r.ok) throw new Error(r.status);
            const bmp = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
            await this.swapSlot();
            t.dispose(); t.userData.full = true; t.image = bmp; t.flipY = false;
            t.onUpdate = () => { t.onUpdate = null; bmp.close(); };
            t.needsUpdate = true; this.renderer.initTexture(t);
            return;
          }
          const img = await this.imgLoader.loadAsync(BASE + path);
          await this.swapSlot();
          t.dispose(); t.userData.full = true; t.image = img;
        }
        t.needsUpdate = true;
      } catch (e) { console.warn('texture upgrade failed', path); } // 載不到就繼續用小尺寸版
    };
    await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) await one(q.shift()); }));
  }
  /** 手機：把先放進場景的小貼圖模型換成原本畫質（幾何相同，只換貼圖內容） */
  async upgradeModel(name) {
    const lo = this.models[name];
    if (!lo?.userData.lo) return;
    delete lo.userData.lo;
    try {
      const { scene } = await this.gltf.loadAsync(BASE + `props_m/${name}.glb`);
      const mats = (r) => { const a = []; r.traverse((o) => { if (o.isMesh) a.push(o.material); }); return a; };
      const A = mats(lo), B = mats(scene), done = new Set();
      for (let i = 0; i < A.length; i++) for (const k of ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) {
        const t = A[i]?.[k], h = B[i]?.[k];
        if (!t?.isCompressedTexture || !h?.isCompressedTexture || done.has(t)) continue;
        done.add(t);
        await this.swapSlot();
        t.dispose();
        t.mipmaps = h.mipmaps; t.image = h.image; t.format = h.format; t.type = h.type; t.needsUpdate = true; this.renderer.initTexture(t);
      }
    } catch (e) { console.warn('model upgrade failed', name); }
  }
  /** 把 root 用到的貼圖一格一張先送進顯示卡：不然走進新房間的那一格會一次送十幾張而頓一下 */
  async warm(root) {
    const set = new Set(); this.warmed ||= new WeakSet();
    root.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) for (const k of ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'lightMap']) { const t = m[k]; if (t && !t.isRenderTargetTexture && !t.isDataTexture && !this.warmed.has(t) && (t.isCompressedTexture || t.image?.width)) set.add(t); } });
    for (const t of set) { this.warmed.add(t); await this.swapSlot(); this.renderer.initTexture(t); }
  }
  /** 排隊：一格畫面給一個換貼圖的名額（分頁在背景時 rAF 會停，用計時器保底） */
  swapSlot() {
    return (this.slot = (this.slot || Promise.resolve()).then(() => new Promise((r) => { const id = setTimeout(r, 100); requestAnimationFrame(() => { clearTimeout(id); r(); }); })));
  }

  /** 建立一個 PBR 材質；Poly Haven 的 arm 貼圖 R=AO G=Roughness B=Metal */
  pbr(name, opts = {}) {
    const r = this.quality.tex;
    const dir = `textures/${name}/${r}_`;
    const m = new THREE.MeshStandardMaterial({
      map: this.tex(dir + 'albedo.jpg', true),
      normalMap: this.tex(dir + 'normal.jpg'),
      aoMap: null,
      roughnessMap: null,
      metalnessMap: null,
      roughness: opts.roughness ?? 1,
      metalness: opts.metalness ?? 0,
      color: opts.color ?? 0xffffff,
      envMapIntensity: opts.env ?? 1,
    });
    const arm = this.tex(dir + 'arm.jpg');
    m.aoMap = arm; m.aoMapIntensity = opts.ao ?? 1;
    m.roughnessMap = arm;
    m.metalnessMap = opts.metal ? arm : null;
    m.normalScale.set(opts.normal ?? 1, opts.normal ?? 1);
    if (opts.repeat) for (const t of [m.map, m.normalMap, arm]) t.repeat.set(opts.repeat, opts.repeat);
    m.name = name;
    this.materials[opts.key || name] = m;
    return m;
  }

  /** 載入模型（同名只下載一次） */
  model(name) {
    this.loading ||= new Map();
    if (!this.loading.has(name)) this.loading.set(name, this._model(name));
    return this.loading.get(name);
  }
  _model(name, dir = this.useKtx2 ? (name in SMALL && (this.lazy || !SMALL[name]) ? 'props_s' : this.lazy && LO.has(name) ? 'props_lo' : 'props_m') : 'props') {
    return new Promise((res) => {
      this.gltf.load(BASE + `${dir}/${name}.glb`, (g) => {
        g.scene.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true; o.receiveShadow = true;
            if (this.shared?.[o.material?.name]) o.material = this.shared[o.material.name]; // 自製模型用遊戲裡的材質
            else if (o.material) o.material.envMapIntensity = 1;
            if (this.useKtx2) cheapGlass(o.material);
          }
        });
        if (dir === 'props_lo' || (dir === 'props_s' && SMALL[name])) g.scene.userData.lo = true;
        this.models[name] = g.scene;
        res(g.scene);
      }, undefined, () => {
        // 手機版模型讀不到就退回原版
        if (dir !== 'props') return this._model(name, dir === 'props_m' ? 'props' : 'props_m').then(res);
        console.warn('model failed', name); res(null);
      });
    });
  }

  hdri(name) {
    return new Promise((res) => this.hdr.load(BASE + `hdri/${name}.hdr`, (t) => { t.mapping = THREE.EquirectangularReflectionMapping; res(t); }, undefined, () => res(null)));
  }

  /** 取模型的複本（共用幾何與材質） */
  // 邊玩邊下載：模型還沒下載時先給一個空的佔位 Group（位置、旋轉、碰撞照常設定），下載後再用 fill() 把模型放進去
  clone(name) {
    const src = this.models[name];
    if (src) return src.clone(true);
    const ph = new THREE.Group();
    ph.userData.stream = name;
    return ph;
  }
  /** 找出 root 底下還在等模型的佔位 */
  pendingIn(root) {
    const a = [];
    root.traverse((o) => { if (o.userData.stream) a.push(o); });
    return a;
  }
  /** 把下載好的模型放進佔位；回傳放進去的模型（下載失敗回傳 null） */
  fill(ph) {
    const name = ph.userData.stream, src = this.models[name];
    delete ph.userData.stream;
    if (!src) return null;
    const c = src.clone(true);
    const sh = ph.userData.shadow;
    if (sh !== undefined) c.traverse((o) => { if (o.isMesh) o.castShadow = sh; });
    ph.add(c);
    return c;
  }
}
