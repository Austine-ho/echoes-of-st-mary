// 24 遠處的鬼火：走廊很遠的另一頭閃出一兩點青白色的小火，不到兩秒就滅；玩家靠近或手電筒照到就馬上不見
// 25 具現化的鬼：低機率（大約三分之一的遊戲才會有、而且一局最多一次）。
//    走廊盡頭站著一個看得清楚的女人，站著不動；燈一閃，她就不見了。
import * as THREE from 'three';
import { hauntTex, pick } from './HauntArt.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const chance = (p) => Math.random() < p;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function wispTex() {
  return canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(235,255,255,1)'); gr.addColorStop(0.18, 'rgba(160,240,255,0.9)'); gr.addColorStop(0.45, 'rgba(60,170,220,0.35)'); gr.addColorStop(1, 'rgba(20,90,160,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  });
}

export class Apparitions {
  constructor(H, game) {
    this.H = H; this.g = game;
    this.wispMats = ['wisp_a.png', 'wisp_b.png'].map((n) => new THREE.MeshBasicMaterial({ map: hauntTex(n, wispTex), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.wisps = [];
    this.wispCool = rnd(40, 80); // 第一次鬼火至少開場一陣子之後
    this.wispLeft = Math.round(rnd(3, 6)); // 一局幾次
    // 具現化的鬼：約 1/3 局會有，而且要玩一段時間之後
    this.manifest = chance(0.35) ? { after: rnd(240, 600), floors: new Set([2, 3, 4, 5, 6].filter(() => chance(0.5))) } : null;
    this.t = 0;
  }

  tryWisp() {
    if (this.wispLeft <= 0 || this.wispCool > 0 || !this.H.canFire()) return false;
    const at = this.g.sight.far(12); if (!at) return false;
    const n = chance(0.6) ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const s = rnd(0.26, 0.36), m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), pick(this.wispMats).clone());
      m.position.set(at.x + (i ? rnd(-0.5, 0.5) : 0), at.y + rnd(0.45, 0.95), at.z + (i ? rnd(-0.5, 0.5) : 0)); m.material.opacity = 0; this.g.scene.add(m);
      this.wisps.push({ m, t: -i * rnd(0.15, 0.4), life: rnd(1.1, 1.7), ph: rnd(0, 9), f: this.g.floor });
    }
    this.g.audio.whisperSwell(at);
    this.wispLeft--; this.wispCool = rnd(60, 140);
    this.H.fired(24, [14, 26]);
    return true;
  }

  tryManifest() {
    const M = this.manifest, g = this.g;
    if (!M || this.t < M.after || g.outdoor || !M.floors.has(g.floor) || !this.H.canFire() || g.flash.dead > 0) return false;
    const p = g.sight.far(); if (!p) return false;
    const k = Math.random() < 0.5 ? 0 : 1;
    if (!g.sight.show(p, { name: ['apparition_a.png', 'apparition_b.png'][k], hold: 1.4,
      onSeen: () => { g.audio.heartbeat(3); g.flash.flicker(0.3); }, onGone: () => { g.flash.flicker(1.2); g.audio.sting(1.0); g.controller.impulse(0.6); } })) return false;
    this.manifest = null; // 一局只有一次
    g.audio.tinnitus(2.5);
    this.H.fired(25, [40, 60]);
    return true;
  }

  update(dt, t) {
    const g = this.g, cam = g.camera;
    this.t += dt; this.wispCool -= dt;
    for (let i = this.wisps.length - 1; i >= 0; i--) {
      const w = this.wisps[i]; w.t += dt;
      if (w.t < 0) continue;
      w.m.lookAt(cam.position.x, w.m.position.y, cam.position.z);
      // 靠近、被手電筒照穩了、換樓層：立刻熄掉
      const near = g.sight.dist(w.m.position) < 11 || g.floor !== w.f || (w.t > 0.5 && g.flash.illuminates(w.m.position, 14));
      if (near) w.life = Math.min(w.life, w.t + 0.12);
      const a = Math.min(1, w.t / 0.15) * Math.min(1, (w.life - w.t) / 0.15);
      w.m.material.opacity = Math.max(0, a) * (0.7 + 0.3 * Math.sin(t * 17 + w.ph));
      w.m.scale.set(1, 0.92 + 0.12 * Math.sin(t * 13 + w.ph), 1); // 只有火舌在跳，位置不動
      if (w.t >= w.life) { w.m.removeFromParent(); w.m.geometry.dispose(); w.m.material.dispose(); this.wisps.splice(i, 1); }
    }
  }
  /** 讓鬼火事件可被 RandomHaunts 的隨機輪盤抽到 */
  tries() { return [() => this.tryWisp(), () => this.tryManifest()]; }
}
