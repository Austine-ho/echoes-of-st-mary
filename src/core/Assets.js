// 素材載入：Poly Haven 4 通道 PBR（Albedo / Normal / ARM=AO+Roughness+Metal）、GLB 模型、HDRI
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const BASE = import.meta.env.BASE_URL;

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
  }

  tex(path, srgb) {
    const t = this.texLoader.load(BASE + path);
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

  model(name) {
    return new Promise((res) => {
      this.gltf.load(BASE + `props/${name}.glb`, (g) => {
        g.scene.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true; o.receiveShadow = true;
            if (o.material) o.material.envMapIntensity = 1;
          }
        });
        this.models[name] = g.scene;
        res(g.scene);
      }, undefined, () => { console.warn('model failed', name); res(null); });
    });
  }

  hdri(name) {
    return new Promise((res) => this.hdr.load(BASE + `hdri/${name}.hdr`, (t) => { t.mapping = THREE.EquirectangularReflectionMapping; res(t); }, undefined, () => res(null)));
  }

  /** 取模型的複本（共用幾何與材質） */
  clone(name) {
    const src = this.models[name];
    if (!src) return new THREE.Group();
    return src.clone(true);
  }
}
