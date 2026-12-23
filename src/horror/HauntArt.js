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
// 開始鍵可以按之前先不下載（把頻寬留給必要的檔案）；main 載好後呼叫 releaseHauntArt()
let held = [];
export function whenReleased(fn) { if (held) held.push(fn); else fn(); }
export function releaseHauntArt() { const q = held || []; held = null; q.forEach((fn) => fn()); }

/** 景點換圖：例如飯店把白衣病人換成紅衣新娘（main 開場時設定） */
let ALIAS = {};
export const HAUNT_STYLE = { cloth: 'fabric_sheet.jpg', clothColor: 0xf4f3ee, rim: [0.62, 0.72, 0.85], figTint: 0xffffff };
export function setHauntSite(alias = {}, style = {}) { ALIAS = alias; Object.assign(HAUNT_STYLE, style); }

export function hauntTex(name, fallback, opt = {}) {
  name = ALIAS[name] || name;
  const key = name + (opt.repeat ? '|r' : '');
  if (cache.has(key)) return cache.get(key);
  const tex = fallback();
  tex.colorSpace = THREE.SRGBColorSpace;
  if (opt.repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (typeof location === 'undefined' || /[?&]procart\b/.test(location.search)) { cache.set(key, tex); return tex; }
  whenReleased(() => loader.load(BASE + name, (img) => {
    tex.dispose(); // 備用圖若已經上傳過，GPU 上的貼圖尺寸是舊的：先釋放，下一次會用新尺寸重建
    tex.image = img; tex.userData.real = true;
    tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.needsUpdate = true;
  }, undefined, () => {}));
  cache.set(key, tex);
  return tex;
}

/** 隨機挑一張（例如具現化的鬼有兩個版本） */
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
