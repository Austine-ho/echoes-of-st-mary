// 靈體／燭火／布料的寫實貼圖（Gemini 產圖，public/haunts/）。
// 先回傳程式畫的備用貼圖，圖片載入完成後換上；載不到就一直用備用圖。
import * as THREE from 'three';

const BASE = import.meta.env.BASE_URL + 'haunts/';
const cache = new Map();
const loader = new THREE.ImageLoader();

/**
 * name：檔名（含副檔名，例如 'figure_stand.png'）
 * fallback：() => THREE.Texture（程式畫的版本）
 * opt.repeat：布料要重複貼
 */
export function hauntTex(name, fallback, opt = {}) {
  const key = name + (opt.repeat ? '|r' : '');
  if (cache.has(key)) return cache.get(key);
  const tex = fallback();
  tex.colorSpace = THREE.SRGBColorSpace;
  if (opt.repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (typeof location === 'undefined' || /[?&]procart\b/.test(location.search)) { cache.set(key, tex); return tex; }
  loader.load(BASE + name, (img) => {
    tex.image = img; tex.userData.real = true;
    tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.needsUpdate = true;
  }, undefined, () => {});
  cache.set(key, tex);
  return tex;
}

/** 隨機挑一張（例如具現化的鬼有兩個版本） */
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
