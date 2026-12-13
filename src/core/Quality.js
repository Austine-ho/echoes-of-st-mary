// 硬體畫質分級：桌機「極致寫實」、行動裝置「流暢」
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const isSmall = Math.min(screen.width, screen.height) < 820;
export const IS_MOBILE = isTouch && isSmall || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

const PRESETS = {
  ultra: { name: '極致寫實', tex: '2k', pixelRatio: Math.min(devicePixelRatio, 1.5), post: true, ao: true, shadows: true, shadowSize: 1024, reflector: true, dust: 900, bloom: true },
  high: { name: '高畫質', tex: '2k', pixelRatio: Math.min(devicePixelRatio, 1.25), post: true, ao: false, shadows: true, shadowSize: 1024, reflector: false, dust: 600, bloom: true },
  mobile: { name: '流暢（手機）', tex: '1k', pixelRatio: Math.min(devicePixelRatio, 1.5), post: false, ao: false, shadows: true, shadowSize: 512, reflector: false, dust: 300, bloom: false },
};

export function getQuality() {
  const saved = localStorage.getItem('esm-quality');
  const key = PRESETS[saved] ? saved : IS_MOBILE ? 'mobile' : 'ultra';
  return { key, ...PRESETS[key] };
}
export function setQuality(key) { localStorage.setItem('esm-quality', key); }
export const QUALITY_KEYS = Object.keys(PRESETS).map((k) => ({ key: k, name: PRESETS[k].name }));
