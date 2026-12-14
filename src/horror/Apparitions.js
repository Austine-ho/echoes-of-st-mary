// 24 鬼火：前方暗處浮出 1～3 團青白色的火，忽高忽低飄一陣子就消失（手電筒照到會更快散掉）
// 25 具現化的鬼：極低機率（大約三分之一的遊戲才會有、而且一局最多一次）。
//    走廊盡頭站著一個看得清楚的女人：長髮、蒼白臉、空洞的眼睛、髒污的病人服。
//    她不走路，腳尖離地慢慢飄過來，手電筒開始閃，心跳聲越來越大；
//    靠得夠近（或是你一直盯著她太久）時燈全滅，再亮起來時她已經不見了。
import * as THREE from 'three';
import { hauntTex, pick } from './HauntArt.js';
import { FH } from '../world/BuildKit.js';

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

/** 具現化的鬼（2D 剪影，正面看起來是完整的人） */
function ghostTex() {
  return canvasTex(256, 640, (g, w, h) => {
    const cx = w / 2;
    // 病人服：從肩到小腿，下襬破爛
    const gown = g.createLinearGradient(0, 150, 0, 560);
    gown.addColorStop(0, 'rgba(196,206,202,0.97)'); gown.addColorStop(1, 'rgba(150,160,156,0.9)');
    g.fillStyle = gown; g.beginPath();
    g.moveTo(cx - 52, 160); g.quadraticCurveTo(cx - 70, 300, cx - 62, 540);
    for (let x = cx - 62; x <= cx + 62; x += 12) g.lineTo(x, 540 + (Math.random() * 30 - 8));
    g.quadraticCurveTo(cx + 70, 300, cx + 52, 160); g.closePath(); g.fill();
    // 污漬與血跡
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(${70 + Math.random() * 40},${40 + Math.random() * 20},25,${0.1 + Math.random() * 0.25})`; g.beginPath(); g.ellipse(cx + rnd(-50, 50), rnd(180, 530), rnd(4, 18), rnd(6, 30), rnd(0, 3), 0, 7); g.fill(); }
    g.fillStyle = 'rgba(90,15,12,0.55)'; g.beginPath(); g.ellipse(cx + 14, 300, 16, 46, 0.15, 0, 7); g.fill();
    // 手臂（垂在兩側、很瘦）
    g.strokeStyle = 'rgba(205,210,205,0.95)'; g.lineCap = 'round';
    g.lineWidth = 15; g.beginPath(); g.moveTo(cx - 54, 175); g.quadraticCurveTo(cx - 80, 300, cx - 72, 400); g.stroke();
    g.beginPath(); g.moveTo(cx + 54, 175); g.quadraticCurveTo(cx + 80, 300, cx + 72, 400); g.stroke();
    g.lineWidth = 5; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(cx + s * 72, 400); g.lineTo(cx + s * (68 + k * 4), 432 + k * 3); g.stroke(); }
    // 腳（腳尖往下垂，沒有著地）
    g.lineWidth = 11; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 22, 540); g.lineTo(cx + s * 20, 600); g.lineTo(cx + s * 22, 625); g.stroke(); }
    // 脖子與臉
    g.fillStyle = 'rgba(214,218,212,1)'; g.fillRect(cx - 13, 120, 26, 46);
    g.beginPath(); g.ellipse(cx, 92, 36, 46, 0, 0, 7); g.fill();
    // 眼窩（黑色空洞）、嘴
    g.fillStyle = 'rgba(8,6,6,0.95)';
    g.beginPath(); g.ellipse(cx - 14, 88, 9, 7, 0.1, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx + 14, 88, 9, 7, -0.1, 0, 7); g.fill();
    g.beginPath(); g.ellipse(cx, 120, 7, 11, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(60,20,20,0.6)'; g.fillRect(cx - 16, 95, 3, 22); g.fillRect(cx + 13, 95, 3, 18); // 眼睛流下的痕跡
    // 長黑髮：蓋住半邊臉、垂到胸前
    g.fillStyle = 'rgba(10,9,9,0.97)';
    g.beginPath(); g.moveTo(cx - 44, 90); g.quadraticCurveTo(cx - 40, 30, cx, 36); g.quadraticCurveTo(cx + 44, 30, cx + 46, 90);
    g.lineTo(cx + 50, 300); g.lineTo(cx + 26, 260); g.lineTo(cx + 22, 110); g.quadraticCurveTo(cx - 2, 56, cx - 26, 104); g.lineTo(cx - 30, 280); g.lineTo(cx - 52, 310); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(10,9,9,0.8)'; g.lineWidth = 2;
    for (let i = 0; i < 40; i++) { const x = cx + rnd(-50, 50); g.beginPath(); g.moveTo(x, rnd(60, 120)); g.quadraticCurveTo(x + rnd(-10, 10), 220, x + rnd(-8, 8), rnd(250, 330)); g.stroke(); }
    // 邊緣柔化（像有一點透明）
    g.globalCompositeOperation = 'destination-in';
    const edge = g.createLinearGradient(0, 0, 0, h); edge.addColorStop(0, 'rgba(0,0,0,1)'); edge.addColorStop(0.85, 'rgba(0,0,0,1)'); edge.addColorStop(1, 'rgba(0,0,0,0.2)');
    g.fillStyle = edge; g.fillRect(0, 0, w, h);
  });
}

export class Apparitions {
  constructor(H, game) {
    this.H = H; this.g = game;
    this.wispMats = ['wisp_a.png', 'wisp_b.png'].map((n) => new THREE.MeshBasicMaterial({ map: hauntTex(n, wispTex), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.ghostMaps = ['apparition_a.png', 'apparition_b.png'].map((n) => hauntTex(n, ghostTex));
    this.wisps = [];
    this.wispCool = rnd(40, 80); // 第一次鬼火至少開場一陣子之後
    this.wispLeft = Math.round(rnd(3, 6)); // 一局幾次
    // 具現化的鬼：約 1/3 局會有，而且要玩一段時間之後
    this.manifest = chance(0.35) ? { after: rnd(240, 600), floors: new Set([2, 3, 4, 5, 6].filter(() => chance(0.5))) } : null;
    this.ghost = null; this.t = 0;
  }

  /** 前方視線內、有足夠空間的暗處 */
  spotAhead(min, max) {
    const g = this.g, W = g.world, cam = g.camera, f = new THREE.Vector3();
    cam.getWorldDirection(f); f.y = 0; f.normalize();
    const o = cam.position.clone();
    for (let k = 0; k < 6; k++) {
      const d = f.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), rnd(-0.45, 0.45));
      const free = W.raycast(o, d, max + 1);
      if (free < min + 0.5) continue;
      const r = rnd(min, Math.min(max, free - 0.5));
      return { p: o.clone().addScaledVector(d, r), d, r };
    }
    return null;
  }

  tryWisp() {
    if (this.wispLeft <= 0 || this.wispCool > 0 || !this.H.canFire()) return false;
    const s = this.spotAhead(5, 13); if (!s) return false;
    const floorY = this.g.outdoor ? this.g.controller.pos.y : this.g.floor * FH;
    const n = chance(0.5) ? 1 : Math.round(rnd(2, 3));
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), pick(this.wispMats).clone());
      const c = s.p.clone().add(new THREE.Vector3(rnd(-1.2, 1.2), 0, rnd(-1.2, 1.2))); c.y = floorY + rnd(0.6, 1.6);
      m.position.copy(c); m.material.opacity = 0; this.g.scene.add(m);
      this.wisps.push({ m, c, t: -i * rnd(0.3, 0.9), life: rnd(4, 7.5), ph: rnd(0, 9), drift: new THREE.Vector3(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3)), lit: 0 });
    }
    this.g.audio.whisperSwell(s.p);
    this.wispLeft--; this.wispCool = rnd(60, 140);
    this.H.fired(24, [14, 26]);
    return true;
  }

  tryManifest() {
    const M = this.manifest, g = this.g;
    if (!M || this.ghost || this.t < M.after || g.outdoor || !M.floors.has(g.floor) || !this.H.canFire()) return false;
    if (g.flash.dead > 0) return false;
    const s = this.spotAhead(6, 14); if (!s) return false;
    // 要在走廊上：兩側都有空間不卡牆
    const side = new THREE.Vector3(-s.d.z, 0, s.d.x), at = s.p.clone();
    if (g.world.raycast(at, side, 0.6) < 0.45 || g.world.raycast(at, side.clone().negate(), 0.6) < 0.45) return false;
    this.manifest = null; // 一局只有一次
    const mat = new THREE.MeshBasicMaterial({ map: pick(this.ghostMaps), transparent: true, depthWrite: false, fog: true, opacity: 0, color: 0xa8aeab });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.83, 1.66), mat);
    const pos = s.p.clone(); pos.y = g.floor * FH + 0.83 + 0.22; m.position.copy(pos); g.scene.add(m);
    this.ghost = { m, t: 0, stare: 0, beat: 0, gone: 0 };
    g.audio.tinnitus(2.5);
    this.H.fired(25, [40, 60]);
    return true;
  }

  vanish() {
    const G = this.ghost, g = this.g;
    if (G.gone) return;
    G.gone = G.t;
    g.flash.flicker(1.6);
    g.audio.sting(1.0); g.controller.impulse(0.8);
  }

  update(dt, t) {
    const g = this.g, cam = g.camera;
    this.t += dt; this.wispCool -= dt;
    // 鬼火
    for (let i = this.wisps.length - 1; i >= 0; i--) {
      const w = this.wisps[i]; w.t += dt;
      if (w.t < 0) continue;
      const k = w.t / w.life;
      w.c.addScaledVector(w.drift, dt);
      w.m.position.set(w.c.x + Math.sin(t * 0.9 + w.ph) * 0.35, w.c.y + Math.sin(t * 1.7 + w.ph) * 0.25, w.c.z + Math.cos(t * 0.7 + w.ph) * 0.35);
      w.m.lookAt(cam.position);
      if (g.flash.illuminates(w.m.position, 12)) w.lit += dt;
      if (w.lit > 0.6 && w.life - w.t > 0.8) w.life = w.t + 0.8; // 被手電筒照到就散
      const a = Math.min(1, w.t / 0.8) * Math.min(1, (w.life - w.t) / 0.8);
      w.m.material.opacity = Math.max(0, a) * (0.75 + 0.25 * Math.sin(t * 11 + w.ph));
      w.m.scale.setScalar(0.85 + 0.2 * Math.sin(t * 5 + w.ph));
      if (k >= 1) { w.m.removeFromParent(); w.m.geometry.dispose(); w.m.material.dispose(); this.wisps.splice(i, 1); }
    }
    // 具現化的鬼
    const G = this.ghost;
    if (G) {
      G.t += dt;
      const m = G.m, to = cam.position.clone().sub(m.position); to.y = 0;
      const d = to.length(); to.normalize();
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      if (!G.gone) {
        m.material.opacity = Math.min(0.92, G.t / 1.5);
        // 慢慢飄過來，越近越快一點；上下微微浮動
        const sp = 0.75 + Math.max(0, 6 - d) * 0.1;
        if (G.t > 1.2) m.position.addScaledVector(to, sp * dt);
        m.position.y = g.floor * FH + 1.05 + Math.sin(G.t * 1.3) * 0.05;
        if (this.H.inViewNoRay(m.position, 0.35)) G.stare += dt;
        G.beat -= dt; if (G.beat <= 0) { g.audio.heartbeat(2); G.beat = 1.5; }
        if (d < 5 && Math.random() < dt * 1.5) g.flash.flicker(0.25);
        if (d < 1.6 || G.stare > 9 || G.t > 20 || g.outdoor) this.vanish();
      } else {
        const k = (G.t - G.gone) / 0.35; // 燈一閃就不見
        m.material.opacity = Math.max(0, 0.92 * (1 - k)) * (Math.random() < 0.5 ? 1 : 0.2);
        if (k >= 1) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); this.ghost = null; }
      }
    }
  }
  /** 讓鬼火事件可被 RandomHaunts 的隨機輪盤抽到 */
  tries() { return [() => this.tryWisp(), () => this.tryManifest()]; }
}
