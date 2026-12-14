// 不影響探索的靈異小事件：
//   1 天花板上的人形：走廊前方天花板爬著一個東西，手電筒一照到就消失
//   2 掉落：身旁或身後的天花板板片、病歷夾掉下來（之後留在地上）
//   3 聲響：樓上的腳步、牆裡的抓撓、遠處的八音盒、輪椅滾動、關門聲
//   4 娃娃：轉頭不看時換了位置，越來越靠近，臉也轉向玩家
// 全部沒有碰撞、不擋路，每種事件都有各自的冷卻，也會避開主導演正在演的事件。
import * as THREE from 'three';
import { FH, CEIL } from '../world/BuildKit.js';

const rnd = (a, b) => a + Math.random() * (b - a);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- 模型 ----------
function makeDoll(seed) {
  const g = new THREE.Group();
  const face = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#cdbfae'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(90,70,50,${Math.random() * 0.15})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    // 臉在貼圖中央（球體 u=0.75 朝 +z）
    const fx = w * 0.75;
    for (const dx of [-14, 14]) { c.fillStyle = '#120d0b'; c.beginPath(); c.ellipse(fx + dx, 58, 7, 9, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(fx + dx - 2, 53, 2, 2); }
    c.fillStyle = '#6a1c18'; c.beginPath(); c.ellipse(fx, 84, 5, 3, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(40,30,25,.8)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(fx + 10, 20); c.lineTo(fx + 4, 40); c.lineTo(fx + 12, 52); c.lineTo(fx + 6, 70); c.stroke();
    c.fillStyle = 'rgba(60,40,30,.5)'; c.fillRect(fx - 16, 66, 2, 14);
  });
  const skin = new THREE.MeshStandardMaterial({ map: face, roughness: 0.45 });
  const plain = new THREE.MeshStandardMaterial({ color: 0xbfb2a2, roughness: 0.5 });
  const dress = new THREE.MeshStandardMaterial({ color: seed % 2 ? 0x6b5a5a : 0x8a8676, roughness: 0.95 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x1c1410, roughness: 0.8 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), skin); head.position.y = 0.36; head.rotation.y = -Math.PI / 2;
  const hd = new THREE.Group(); hd.add(head);
  const hr = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair); hr.position.set(0, 0.37, -0.012); hr.rotation.x = -0.35; hd.add(hr);
  g.add(hd); g.userData.head = hd;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 0.2, 14), dress); body.position.y = 0.2; g.add(body);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.12, 4, 8), plain); arm.position.set(s * 0.07, 0.22, 0.02); arm.rotation.z = s * 0.35; arm.rotation.x = -0.4; g.add(arm);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.15, 4, 8), plain); leg.position.set(s * 0.04, 0.04, 0.1); leg.rotation.x = Math.PI / 2 - 0.1; g.add(leg);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

function makeCrawler() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xa49c90, roughness: 0.85 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0xc2bdb2, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x0c0a09, roughness: 0.9, side: THREE.DoubleSide });
  // 肚子貼著天花板（天花板在 y≈+0.2），頭往下垂、身體沿 +z；四肢關節往下凸、手腳撐住天花板
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const bone = (a, b, r, mat = m) => {
    const len = a.distanceTo(b), c = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, len - r * 2), 4, 8), mat);
    c.position.copy(a).add(b).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); g.add(c); return c;
  };
  bone(V(0, 0.06, -0.42), V(0, 0.06, 0.32), 0.16, cloth); // 軀幹
  bone(V(0, 0.0, 0.32), V(0, -0.1, 0.5), 0.05); // 脖子往下彎
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), m); head.scale.set(1, 1.15, 1); head.position.set(0, -0.16, 0.56); g.add(head);
  for (let i = 0; i < 12; i++) { const h = new THREE.Mesh(new THREE.PlaneGeometry(0.05, rnd(0.55, 1.0)), hair); h.geometry.translate(0, -h.geometry.parameters.height / 2, 0); h.position.set((i - 5.5) * 0.02, -0.2, 0.56 + rnd(-0.07, 0.07)); h.rotation.y = rnd(-0.8, 0.8); g.add(h); }
  for (const s of [-1, 1]) {
    // 手：肩 → 手肘（往外往下）→ 手掌（撐住天花板，往前）
    const sh = V(s * 0.17, 0.04, 0.26), el = V(s * 0.52, -0.32, 0.5), ha = V(s * 0.7, 0.17, 0.92);
    bone(sh, el, 0.04); bone(el, ha, 0.033);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.14), m); palm.position.copy(ha); palm.position.y += 0.01; g.add(palm);
    for (let k = 0; k < 4; k++) bone(V(ha.x + (k - 1.5) * 0.022, 0.18, ha.z + 0.06), V(ha.x + (k - 1.5) * 0.03 + s * 0.02, 0.18, ha.z + 0.16 + (k === 1 || k === 2 ? 0.03 : 0)), 0.008);
    // 腳：髖 → 膝蓋（往外往下）→ 腳掌（撐住天花板，往後）
    const hp = V(s * 0.12, 0.04, -0.42), kn = V(s * 0.5, -0.38, -0.55), ft = V(s * 0.58, 0.17, -0.98);
    bone(hp, kn, 0.055); bone(kn, ft, 0.042);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.visible = false;
  return g;
}

// ---------- 娃娃的位置（[x, z, 面向]，依序越來越靠近走廊／門口）----------
const DOLLS = [
  { floor: 1, poses: [[9.5, 3.2, 1.0], [12.4, 6.8, 0.4], [15.6, 9.8, 0]] },          // 門診大廳候診區
  { floor: 2, poses: [[3.6, 9.0, -1.2], [10.5, 9.3, -1.4], [19.5, 8.9, -1.6]] },     // 2F 走廊（往東走的路上）
  { floor: 4, poses: [[38.6, 6.6, 2.6], [37.2, 4.9, 2.9], [36.4, 7.9, 3.1]] },       // 4F 嬰兒室
  { floor: 6, poses: [[26.5, 15.5, 0.5], [22.0, 13.2, 0.2], [19.0, 12.0, 0]] },      // 6F 電療室
];

export class AmbientOmens {
  constructor(game) {
    this.g = game; this.t = 0;
    this.soundCool = rnd(25, 40); this.dropCool = rnd(40, 60); this.crawlCool = rnd(50, 80);
    this.crawlDone = new Set(); this.dropDone = new Map(); this.witness = 0;
    this._v = new THREE.Vector3(); this._f = new THREE.Vector3(); this._c = new THREE.Vector3();
    // 娃娃
    this.dolls = DOLLS.map((d, i) => {
      const obj = makeDoll(i); game.groups[d.floor].add(obj);
      const doll = { ...d, obj, step: 0, seen: 0, hidden: 0, moved: 0 };
      this.placeDoll(doll, 0); return doll;
    });
    // 天花板上的東西
    this.crawler = makeCrawler(); game.scene.add(this.crawler); this.crawlCtx = null;
    // 掉落物
    this.falling = [];
    this.tileMat = (game.kM?.ceiling || new THREE.MeshStandardMaterial({ color: 0xcfc8b8 }));
    this.clipMat = new THREE.MeshStandardMaterial({ color: 0x5a4a36, roughness: 0.8 });
  }

  placeDoll(d, i) {
    const [x, z, yaw] = d.poses[i];
    d.obj.position.set(x, d.floor * FH + 0.002, z); d.obj.rotation.y = yaw;
    d.obj.userData.head.rotation.set(0, 0, i === 2 ? 0.35 : 0); // 最後一次頭歪一邊
  }

  /** 物體是否在畫面內（含距離與遮擋檢查） */
  inView(p, maxAng = 0.75) {
    const cam = this.g.camera; this._v.copy(p).sub(cam.position); const dist = this._v.length(); this._v.normalize();
    cam.getWorldDirection(this._f);
    if (this._v.dot(this._f) < Math.cos(maxAng)) return false;
    return this.g.world.raycast(cam.position, this._v, dist) > dist - 0.3;
  }

  busy() { const d = this.g.director; return !!(d?.ghostCtx) || (d?.tvs || []).some((t) => t.state === 'on'); }

  update(dt) {
    const g = this.g; if (g.outdoor || g.floor > 6) return;
    this.t += dt; this.soundCool -= dt; this.dropCool -= dt; this.crawlCool -= dt;
    const floor = g.floor, p = g.controller.pos, cam = g.camera;
    cam.getWorldDirection(this._f); this._f.y = 0; this._f.normalize();

    // ---- 娃娃 ----
    for (const d of this.dolls) {
      if (d.floor !== floor || d.step >= d.poses.length - 1) continue;
      const hp = this._c.copy(d.obj.position); hp.y += 0.35;
      const dist = hp.distanceTo(cam.position), vis = dist < 14 && this.inView(hp, 0.85);
      if (vis) { d.seen += dt; d.hidden = 0; } else d.hidden += dt;
      // 看過它（≥ 0.6 秒），之後轉開視線 2.5 秒以上，而且人還在附近 → 換位置
      if (d.seen > 0.6 && d.hidden > 2.5 && dist < 16 && !this.busy()) {
        d.step++; this.placeDoll(d, d.step);
        // 臉轉向玩家
        d.obj.rotation.y = Math.atan2(p.x - d.obj.position.x, p.z - d.obj.position.z);
        d.seen = 0; d.hidden = 0; this.witness++;
        if (g.audio.ctx) this.porcelain(d.obj.position);
      }
    }

    // ---- 天花板上的東西（2F～6F 走廊）----
    if (this.crawlCtx) this.updateCrawler(dt);
    else if (this.crawlCool <= 0 && floor >= 2 && floor <= 6 && !this.crawlDone.has(floor) && !this.busy() && p.z > 8.6 && p.z < 11.4 && Math.abs(this._f.x) > 0.85) {
      const dir = Math.sign(this._f.x), d = rnd(7, 10), x = p.x + dir * d;
      if (x > 2 && x < 40) {
        const pos = new THREE.Vector3(x, floor * FH + CEIL - 0.2, 10 + rnd(-0.4, 0.4));
        const to = pos.clone().sub(cam.position), len = to.length();
        if (g.world.raycast(cam.position, to.normalize(), len) > len - 0.4) {
          this.crawlDone.add(floor); this.crawler.position.copy(pos); this.crawler.rotation.set(0, dir > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
          this.crawler.visible = true; this.crawlCtx = { t: 0, lit: 0, dir, gone: false };
        }
      }
      this.crawlCool = 6;
    }

    // ---- 掉落 ----
    for (const f of this.falling) this.stepFall(f, dt);
    if (this.dropCool <= 0 && floor <= 6 && (this.dropDone.get(floor) || 0) < 2 && !this.busy()) {
      this.dropCool = 1.2; // 找不到合適位置就稍後再試
      // 側後方 2.5～5.5 m
      const ang = Math.atan2(this._f.x, this._f.z) + Math.PI + rnd(-1.1, 1.1), r = rnd(2.5, 5.5);
      const x = p.x + Math.sin(ang) * r, z = p.z + Math.cos(ang) * r, gy = g.world.groundAt(x, z, floor * FH + 0.4, 0.6);
      if (gy != null && Math.abs(gy - floor * FH) < 0.1) {
        const top = new THREE.Vector3(x, floor * FH + CEIL - 0.08, z), down = new THREE.Vector3(0, -1, 0);
        const clear = g.world.raycast(top, down, CEIL) > CEIL - 0.3;
        const to = top.clone().sub(p).setY(0); const blocked = g.world.raycast(new THREE.Vector3(p.x, floor * FH + 1.2, p.z), to.clone().normalize(), to.length()) < to.length() - 0.2;
        if (clear && !blocked) { this.drop(top, floor, gy); this.dropDone.set(floor, (this.dropDone.get(floor) || 0) + 1); this.dropCool = rnd(70, 110); }
      }
    }

    // ---- 聲響 ----
    if (this.soundCool <= 0 && !this.busy() && g.audio.ctx) { this.sound(floor, p); this.soundCool = rnd(30, 55); }
  }

  updateCrawler(dt) {
    const g = this.g, c = this.crawlCtx, cr = this.crawler; c.t += dt;
    const center = this._c.copy(cr.position); center.y -= 0.15;
    const lit = g.flash.illuminates(center, 16) && this.inView(center, 1.2);
    if (lit) c.lit += dt;
    if (!c.gone && (c.lit > 0.22 || c.t > 4.5)) {
      c.gone = true; c.goneT = 0;
      if (c.lit > 0.22) { g.flash.flicker(0.35); g.audio.sting(0.45); g.controller.impulse(0.2); this.scuttle(cr.position); this.witness++; }
    }
    if (c.gone) {
      c.goneT += dt;
      cr.position.x += c.dir * dt * 9; // 一瞬間往黑暗裡竄走
      if (c.goneT > 0.12) { cr.visible = false; this.crawlCtx = null; this.crawlCool = rnd(70, 110); }
    }
  }

  drop(top, floor, gy) {
    const tile = Math.random() < 0.7;
    const geo = tile ? new THREE.BoxGeometry(0.6, 0.015, 0.6) : new THREE.BoxGeometry(0.23, 0.012, 0.32);
    const m = new THREE.Mesh(geo, tile ? this.tileMat : this.clipMat); m.castShadow = true; m.receiveShadow = true;
    m.position.copy(top); m.rotation.set(rnd(-0.2, 0.2), rnd(0, 6), rnd(-0.2, 0.2));
    this.g.scene.add(m);
    this.falling.push({ m, v: 0, spin: new THREE.Vector3(rnd(-3, 3), rnd(-2, 2), rnd(-3, 3)), gy: gy + (tile ? 0.012 : 0.008), tile, bounced: 0, floor });
    // 掉之前先有一點碎屑聲
    const a = this.g.audio; if (a.ctx) { const out = a.spatial(top, { ref: 2, wet: 1.4 }), t = a.ctx.currentTime; for (let i = 0; i < 4; i++) a.burst(out, t + i * 0.06, 0.05, 0.12, 'highpass', 3500); }
  }

  stepFall(f, dt) {
    if (f.done) return;
    f.v -= 9.8 * dt; f.m.position.y += f.v * dt;
    f.m.rotation.x += f.spin.x * dt; f.m.rotation.z += f.spin.z * dt; f.m.rotation.y += f.spin.y * dt;
    if (f.m.position.y <= f.gy) {
      f.m.position.y = f.gy;
      if (f.bounced === 0) this.thud(f.m.position, f.tile);
      if (f.bounced < 1 && Math.abs(f.v) > 2) { f.v = -f.v * 0.18; f.bounced++; f.spin.multiplyScalar(0.3); }
      else { f.done = true; f.m.rotation.x = rnd(-0.06, 0.06); f.m.rotation.z = rnd(-0.06, 0.06); this.g.groups[f.floor].attach(f.m); }
    }
  }

  // ---------- 聲音（全部程序合成）----------
  thud(pos, big) {
    const a = this.g.audio; if (!a.ctx) return;
    const out = a.spatial(pos, { ref: 2.5, wet: 1.6 }), t = a.ctx.currentTime;
    a.burst(out, t, big ? 0.22 : 0.08, big ? 0.9 : 0.5, 'lowpass', big ? 1200 : 2600);
    a.tone(out, big ? 70 : 140, t, 0.18, big ? 0.6 : 0.25, 'sine', 40);
    if (big) for (let i = 0; i < 6; i++) a.burst(out, t + 0.06 + Math.random() * 0.4, 0.04, 0.12, 'highpass', 4000);
  }
  porcelain(pos) {
    const a = this.g.audio, out = a.spatial(pos, { ref: 1.5, wet: 1.5 }), t = a.ctx.currentTime;
    a.burst(out, t, 0.03, 0.25, 'bandpass', 3200, 3); a.tone(out, 2650, t, 0.25, 0.05, 'sine'); a.tone(out, 4100, t + 0.01, 0.18, 0.03, 'sine');
  }
  scuttle(pos) {
    const a = this.g.audio, out = a.spatial(pos, { ref: 2, wet: 1.2 }), t = a.ctx.currentTime;
    for (let i = 0; i < 9; i++) a.burst(out, t + i * 0.045 + Math.random() * 0.02, 0.035, 0.35, 'bandpass', 1400 + Math.random() * 1200, 1.5);
  }
  sound(floor, p) {
    const a = this.g.audio, t = a.ctx.currentTime;
    const kinds = ['above', 'scratch', 'musicbox', 'roll', 'door', 'breath'];
    const k = kinds[Math.floor(Math.random() * kinds.length)];
    const behind = (r) => { const ang = Math.atan2(this._f.x, this._f.z) + Math.PI + rnd(-0.9, 0.9); return new THREE.Vector3(p.x + Math.sin(ang) * r, floor * FH + 1.4, p.z + Math.cos(ang) * r); };
    if (k === 'above' && floor < 7) { // 樓上有人慢慢走過
      const x0 = p.x + rnd(-3, 3), z0 = p.z + rnd(-3, 3), dir = Math.random() < 0.5 ? 1 : -1;
      for (let i = 0; i < 6; i++) setTimeout(() => a.footstep(new THREE.Vector3(x0 + dir * i * 0.7, (floor + 1) * FH, z0), 'concrete', false), i * 720 + Math.random() * 80);
    } else if (k === 'scratch') { // 牆裡的抓撓
      const pos = behind(2.2), out = a.spatial(pos, { ref: 1.5, wet: 0.8 });
      for (let i = 0; i < 7; i++) a.burst(out, t + i * 0.32 + Math.random() * 0.08, 0.22, 0.16, 'bandpass', 2200 + Math.random() * 900, 2);
    } else if (k === 'musicbox') { // 遠處的八音盒，走音、越來越慢
      const pos = behind(9), out = a.spatial(pos, { ref: 3, wet: 2.2 });
      const notes = [1046, 1318, 1568, 1318, 1174, 987, 1046, 784];
      notes.forEach((f, i) => { const tt = t + i * (0.36 + i * 0.05); a.tone(out, f * (1 - i * 0.004), tt, 0.9, 0.07, 'sine'); a.tone(out, f * 2.01, tt, 0.4, 0.015, 'sine'); });
    } else if (k === 'roll') { const pos = behind(7); a.rollLoop(pos, 2.6); }
    else if (k === 'door') { const pos = behind(10); a.doorClose(pos); }
    else { a.whisperSwell(behind(1.6)); }
  }
}
