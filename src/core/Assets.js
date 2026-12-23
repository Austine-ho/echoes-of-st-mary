// 素材載入：Poly Haven 4 通道 PBR（Albedo / Normal / ARM=AO+Roughness+Metal）、GLB 模型、HDRI
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const BASE = import.meta.env.BASE_URL;

// 飯店新加的材質還沒有 KTX2 版本：手機改讀 1k jpg
const NO_KTX = /textures\/(herringbone_parquet|marble_01|wood_floor_worn|floral_jacquard|marble_mosaic_tiles|velour_velvet|worn_tile_floor|oak_veneer_01|long_white_tiles)\//;
export class Assets {
  constructor(renderer, quality, onProgress) {
    this.renderer = renderer;
    this.quality = quality;
    this.manager = new THREE.LoadingManager();
    this.manager.onProgress = (_u, loaded, total) => onProgress?.(loaded / total);
    this.texLoader = new THREE.TextureLoader(this.manager);
    this.gltf = new GLTFLoader(this.manager).setMeshoptDecoder(MeshoptDecoder);
    this.hdr = new HDRLoader(this.manager);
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
      t.mipmaps = k.mipmaps; t.image = k.image; t.format = k.format; t.type = k.type;
      t.minFilter = k.minFilter; t.magFilter = k.magFilter; t.generateMipmaps = false;
      t.colorSpace = k.colorSpace; t.flipY = false; t.needsUpdate = true;
    }, undefined, (e) => console.warn('ktx2 failed', path, e));
    return t;
  }

  tex(path, srgb) {
    const t = this.useKtx2 && path.startsWith('textures/') && !NO_KTX.test(path) ? this.ktx(path.replace(/\.jpg$/, '.ktx2')) : this.texLoader.load(BASE + path);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, this.maxAniso);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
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
  _model(name, dir = this.useKtx2 ? 'props_m' : 'props') {
    return new Promise((res) => {
      this.gltf.load(BASE + `${dir}/${name}.glb`, (g) => {
        g.scene.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true; o.receiveShadow = true;
            if (this.shared?.[o.material?.name]) o.material = this.shared[o.material.name]; // 自製模型用遊戲裡的材質
            else if (o.material) o.material.envMapIntensity = 1;
          }
        });
        this.models[name] = g.scene;
        res(g.scene);
      }, undefined, () => {
        // 手機版模型讀不到就退回原版
        if (dir !== 'props') return this._model(name, 'props').then(res);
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
